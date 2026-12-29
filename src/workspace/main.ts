// ─────────────────────────────────────────────────────────────
// main.ts: the workspace page (workspace.html)
//
//   • drag to look around the room, scroll / pinch to zoom
//   • zoom all the way out: the camera glides out through the screen and
//     you see the whole retro TV the room lives in (zoom in to go back)
//   • hover an object: it glows and its name shows by the cursor
//   • click it: the camera flies over and a little card opens
//   • Esc, the × or "Back to the room" flies back out
//   • the lamp, the candle and the fairy lights switch on and off
//   • the page opens on the whole TV, switched off. Press the red button:
//     static, then the room appears on the screen
//
// The room itself is built in room.ts; the card texts are in items.ts.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildRoom, ROOM, ROOM_CENTER_X, type Room } from './room'
import { buildTV, LED_ON, LED_OFF } from './tv'
import { createRecordPlayer } from './music'
import { buildSpace } from './space'
import { runIntro } from './intro'
import { items } from './items'
import { nextFrame, prepareShaders, revealGradually, runInSteps } from './smooth'
import './workspace.css'

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Where the camera starts: from the doorway, looking into the desk corner
// (the same angle as the photo of the real room).
const HOME_VIEW = {
  position: new THREE.Vector3(0.95, 1.8, 2.0), // just at the front of the screen
  target: new THREE.Vector3(2.95, 1.25, -1.2),
}

// Zoomed all the way out: in front of the TV, seeing the whole thing.
const OUTSIDE_VIEW = {
  position: new THREE.Vector3(-2.9, 3.2, 11.3), // front-left: straight into the desk corner, neon side showing
  target: new THREE.Vector3(2.55, 1.05, 0.3),
}

// Camera rules for each view: how far you can zoom and turn.
const INSIDE_LIMITS = { minDistance: 1.6, maxDistance: 5.1, minAzimuth: -1.0, maxAzimuth: -0.05, minPolar: 0.75, maxPolar: 1.5 }
const OUTSIDE_LIMITS = { minDistance: 6.0, maxDistance: 15, minAzimuth: -1.0, maxAzimuth: 1.0, minPolar: 0.9, maxPolar: 1.62 }
// Zoom past these distances to switch views.
const GO_OUTSIDE_AT = 4.85 // zooming out inside the room, past this → out through the screen
const GO_INSIDE_AT = 6.4 // zooming in from outside, closer than this → back into the room

// The fonts come from a stylesheet that loads in the background (workspace.html).
// Wait for it first, or the browser doesn't know these fonts exist yet.
async function loadFonts() {
  const link = document.querySelector<HTMLLinkElement>('#fonts')
  if (link && link.media !== 'all') {
    await new Promise((resolve) => { link.addEventListener('load', resolve); link.addEventListener('error', resolve) })
  }
  await Promise.all([
    document.fonts.load('30px "Homemade Apple"'),
    document.fonts.load('66px VT323'),               // 404 sticker
    document.fonts.load('800 30px "Inter Tight"'),   // DOING MY BEST
    document.fonts.load('84px "Bagel Fat One"'),     // aquarius baby
    document.fonts.load('84px Pacifico'),            // Sweetie patch
  ])
}

// The order things happen in, so nothing ever freezes:
//   1. the welcome text starts, and the stars slow down and land
//   2. space and the TV (switched off) fade in
//   3. the room gets built behind the dark screen, a little per frame
//   4. pressing the red button shows static until the room is ready
async function start() {
  // The welcome screen types itself out right away, while the rest loads behind it
  let introOpen = true
  runIntro(() => {
    introOpen = false // the TV glides back to the middle (see shiftTV)
    document.querySelector<HTMLCanvasElement>('#room')?.focus()
  })
  // Page is styled and the welcome screen is up: if you came by rocket,
  // the stars can slow down and land now (see the script in workspace.html)
  window.dispatchEvent(new Event('workspace-ready'))

  // Sticky notes, labels and stickers use special fonts: wait for them,
  // or the canvas would draw them in a fallback font.
  await Promise.race([
    loadFonts(),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])

  // ── Renderer, scene, camera ─────────────────────────────────
  const canvas = document.querySelector<HTMLCanvasElement>('#room')!
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.25

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0b0a1a') // deep space (the sky dome in space.ts paints over this)
  const { space, tick: tickSpace } = buildSpace()
  scene.add(space)

  // On tall screens (phones), widen the view so the whole corner still fits:
  // keep the side-to-side view about the same as on a laptop, within limits.
  const fovFor = (aspect: number) => {
    const sideToSide = THREE.MathUtils.degToRad(62)
    const tall = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(sideToSide / 2) / aspect))
    return THREE.MathUtils.clamp(tall, 42, 78)
  }
  const camera = new THREE.PerspectiveCamera(fovFor(window.innerWidth / window.innerHeight), window.innerWidth / window.innerHeight, 0.05, 50)
  camera.position.copy(OUTSIDE_VIEW.position) // start looking at the TV (it's off)

  // ── Lights: it's night. A dim lilac fill, the rest comes from the room
  // itself (fairy lights, mushroom lamp, candle, screens: see room.ts).
  scene.add(new THREE.HemisphereLight('#c9bce0', '#3a3036', 1.0))

  // ── The room ────────────────────────────────────────────────
  // Built at the very end of start(), piece by piece. Until roomReady is
  // true, don't touch `room`: it isn't there yet.
  let room!: Room
  let roomReady = false
  // Eight dark stand-ins for the room's lights (one casts shadows, like the
  // mushroom lamp). Everything's shader depends on HOW MANY lights there are, so
  // with these the TV doesn't have to switch over when the real lights arrive.
  // (Added a light to the room? Make this match, or there's a small hiccup.)
  const standInLights = Array.from({ length: 8 }, (_, i) => {
    const light = new THREE.PointLight('#000000', 0)
    light.castShadow = i === 0
    return light
  })
  scene.add(...standInLights)

  // ── The TV the room lives in, floating in space ─────────────
  await nextFrame() // a breather, so the landing stars keep moving
  const { tv, bottom, powerButton, screenMaterial, ledMaterial, ledGlow } = buildTV(ROOM)
  await nextFrame()
  tv.position.x = ROOM_CENTER_X // the screen lines up with the room's open front
  scene.add(tv)
  void bottom // (the TV used to sit on a surface at this height; now it floats)
  // A soft light from the front-left for the outside of the TV
  const keyLight = new THREE.DirectionalLight('#ffe6f3', 0.55)
  keyLight.position.set(-8, 10, 14)
  scene.add(keyLight)
  // and a dimmer pink fill from the right, so the right side's stickers show
  const fillLight = new THREE.DirectionalLight('#ffd9ec', 0.35)
  fillLight.position.set(12, 6, 2)
  scene.add(fillLight)

  // ── Looking around (drag / pinch / scroll) ──────────────────
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(OUTSIDE_VIEW.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.enablePan = false
  function applyLimits(limits: typeof INSIDE_LIMITS | null) {
    // null = no limits (while the camera is flying somewhere)
    controls.minDistance = limits ? limits.minDistance : 0
    controls.maxDistance = limits ? limits.maxDistance : Infinity
    controls.minAzimuthAngle = limits ? limits.minAzimuth : -Infinity
    controls.maxAzimuthAngle = limits ? limits.maxAzimuth : Infinity
    controls.minPolarAngle = limits ? limits.minPolar : 0
    controls.maxPolarAngle = limits ? limits.maxPolar : Math.PI
  }
  let where: 'inside' | 'outside' = 'outside'
  document.body.classList.add('outside', 'tv-off')
  applyLimits(OUTSIDE_LIMITS)
  controls.update()

  // ── Flying the camera to an object and back ─────────────────
  type Flight = { fromPos: THREE.Vector3; fromTarget: THREE.Vector3; toPos: THREE.Vector3; toTarget: THREE.Vector3; t: number; seconds: number; then?: () => void }
  let flight: Flight | null = null
  function flyTo(view: { position: THREE.Vector3; target: THREE.Vector3 }, seconds = 1.1, then?: () => void) {
    applyLimits(null) // no limits mid-flight, or the camera would get yanked
    flight = {
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: view.position.clone(),
      toTarget: view.target.clone(),
      t: reducedMotion ? 1 : 0,
      seconds,
      then,
    }
  }

  // Out through the screen, and back in.
  function goOutside() {
    where = 'outside'
    document.body.classList.add('outside')
    flyTo(OUTSIDE_VIEW, 1.8, () => applyLimits(OUTSIDE_LIMITS))
  }
  function goInside(view = HOME_VIEW) {
    where = 'inside'
    document.body.classList.remove('outside')
    flyTo(view, 1.6, () => applyLimits(INSIDE_LIMITS))
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

  // ── The card that opens for each object ─────────────────────
  const card = document.querySelector<HTMLElement>('#card')!
  const cardTitle = card.querySelector<HTMLElement>('.card__title')!
  const cardText = card.querySelector<HTMLElement>('.card__text')!
  const cardLink = card.querySelector<HTMLAnchorElement>('.card__link')!
  const cardPhoto = card.querySelector<HTMLImageElement>('.card__photo')!
  let openKey: string | null = null

  function openItem(key: string) {
    const item = items[key]
    if (!item) return
    openKey = key
    cardTitle.textContent = item.title
    cardText.textContent = item.text
    cardPhoto.hidden = !item.photo
    if (item.photo) {
      cardPhoto.src = import.meta.env.BASE_URL + 'workspace/photos/' + item.photo + '.jpg'
      cardPhoto.alt = item.title
    }
    cardLink.hidden = !item.link
    if (item.link) {
      cardLink.textContent = `${item.link.label} ↗`
      cardLink.href = item.link.href
    }
    card.classList.add('card--open')
    document.body.classList.add('focused')
    controls.enabled = false
    where = 'inside'
    document.body.classList.remove('outside')
    if (room.views[key]) flyTo(room.views[key])
  }

  function closeItem() {
    if (!openKey) return
    openKey = null
    card.classList.remove('card--open')
    document.body.classList.remove('focused')
    controls.enabled = true
    goInside()
  }

  card.querySelector('.card__close')!.addEventListener('click', closeItem)
  card.querySelector('.card__back')!.addEventListener('click', closeItem)
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeItem() })

  // ── Things that switch on and off ───────────────────────────
  let lampOn = true
  let candleLit = true
  let fairyOn = true
  let deskLampOn = true
  function toggleLamp() {
    lampOn = !lampOn
    room.lampLight.visible = lampOn
    room.lampGlow.color.set(lampOn ? '#fff1d6' : '#8d8a84')
  }
  function toggleCandle() {
    candleLit = !candleLit
    room.candleLight.visible = candleLit
    room.candleFlame.visible = candleLit
  }
  function toggleFairy() {
    fairyOn = !fairyOn
    room.fairyLights.forEach((light) => (light.visible = fairyOn))
    room.fairyBulbs.color.set(fairyOn ? '#ffbf5a' : '#8a8478')
  }

  // ── The TV's power button ───────────────────────────────────
  // off → (press) → static → room. Press again (from outside) to switch off.
  type Power = 'off' | 'static' | 'revealing' | 'on'
  let power: Power = 'off'
  let powerT = 0        // seconds since the current step started
  let pressT = 1        // button push animation, 0→1
  const buttonRestZ = powerButton.position.z
  const STATIC_SECONDS = reducedMotion ? 0 : 1.1
  const REVEAL_SECONDS = reducedMotion ? 0.2 : 0.7

  function pressPower() {
    pressT = 0
    if (power === 'off') {
      power = 'static'
      powerT = 0
      setLeds(true)
    } else if (power === 'on' && where === 'outside') {
      power = 'off'
      screenMaterial.uniforms.uReveal.value = 0
      screenMaterial.uniforms.uStatic.value = 0
      setLeds(false)
      document.body.classList.add('tv-off')
    }
  }
  function setLeds(on: boolean) {
    ledMaterial.color.set(on ? LED_ON : LED_OFF)
    ledGlow.intensity = on ? 0.6 : 0
  }
  // Runs every frame: moves the button and steps through static → room.
  function updatePower(dt: number) {
    dt = Math.min(dt, 1 / 20) // a slow frame shouldn't skip the static
    pressT = Math.min(1, pressT + dt / 0.28)
    powerButton.position.z = buttonRestZ - Math.sin(pressT * Math.PI) * 0.09 // in and back out
    powerT += dt
    const u = screenMaterial.uniforms
    if (power === 'static') {
      u.uStatic.value = 1
      // (room still building? then the static just goes on a bit longer)
      if (powerT >= STATIC_SECONDS && roomReady) { power = 'revealing'; powerT = 0 }
    } else if (power === 'revealing') {
      const k = Math.min(1, powerT / REVEAL_SECONDS)
      u.uReveal.value = k
      u.uStatic.value = 1 - k
      if (k >= 1) {
        power = 'on'
        document.body.classList.remove('tv-off')
      }
    }
    // Once on: keep the faint glare when looking at the TV, hide it inside the room.
    const glareGoal = where === 'outside' ? 1 : 0
    u.uGlare.value += (glareGoal - u.uGlare.value) * Math.min(1, dt * 4)
  }

  // The monitor shows the homepage: clicking it flies you into the screen
  // and then takes you back to the website.
  function goToWebsite() {
    if (hovered) setGlow(hovered, false)
    hovered = null
    tooltip.hidden = true
    controls.enabled = false
    document.body.classList.add('leaving')
    flyTo(room.views.website, reducedMotion ? 0.2 : 1.2, () => { window.location.href = '/' })
  }

  const recordPlayer = createRecordPlayer()

  function toggleDeskLamp() {
    deskLampOn = !deskLampOn
    room.deskLampLight.visible = deskLampOn
    room.deskLampGlow.color.set(deskLampOn ? '#ffe9a8' : '#c9b9a6')
  }

  // ── Hover and click (raycasting: "which object is under the mouse?") ──
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const tooltip = document.querySelector<HTMLElement>('#tooltip')!
  let hovered: THREE.Group | null = null

  // Which clickable group (if any) does this mesh belong to?
  function clickableOf(object: THREE.Object3D | null): THREE.Group | null {
    while (object) {
      if (object.userData.item) return object as THREE.Group
      object = object.parent
    }
    return null
  }

  // Glow: tint every part of the hovered object a little.
  function setGlow(group: THREE.Group, on: boolean) {
    group.traverse((child) => {
      const mesh = child as THREE.Mesh
      const material = mesh.material as THREE.MeshStandardMaterial | undefined
      if (!material || !('emissive' in material)) return
      if (on) {
        material.userData.emissiveBefore ??= material.emissive.clone()
        material.userData.intensityBefore ??= material.emissiveIntensity
        if (!material.emissiveMap) {
          material.emissive.set('#ffd6a0')
          material.emissiveIntensity = 0.35
        }
      } else if (material.userData.emissiveBefore) {
        material.emissive.copy(material.userData.emissiveBefore)
        material.emissiveIntensity = material.userData.intensityBefore
      }
    })
  }

  function pick(clientX: number, clientY: number) {
    pointer.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObjects(room.clickables, true)[0]
    return hit ? clickableOf(hit.object) : null
  }

  function overPowerButton(clientX: number, clientY: number) {
    if (where !== 'outside') return false
    pointer.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObject(powerButton, true).length > 0
  }

  window.addEventListener('pointermove', (event) => {
    if (openKey) return
    if (overPowerButton(event.clientX, event.clientY)) {
      if (hovered) setGlow(hovered, false)
      hovered = null
      document.body.style.cursor = 'pointer'
      tooltip.hidden = false
      tooltip.textContent = power === 'off' ? 'turn it on' : 'turn it off'
      tooltip.style.transform = `translate(${event.clientX + 16}px, ${event.clientY + 16}px)`
      return
    }
    // While the TV is off, the room behind the glass isn't clickable.
    const group = power === 'on' ? pick(event.clientX, event.clientY) : null
    if (group !== hovered) {
      if (hovered) setGlow(hovered, false)
      if (group) setGlow(group, true)
      hovered = group
    }
    document.body.style.cursor = group ? 'pointer' : ''
    tooltip.hidden = !group
    if (group) {
      tooltip.textContent = group.userData.item === 'record' && recordPlayer.playing
        ? 'stop the music ■'
        : items[group.userData.item]?.hint ?? ''
      tooltip.style.transform = `translate(${event.clientX + 16}px, ${event.clientY + 16}px)`
    }
  })

  // A click is a press + release without much dragging (dragging = looking around).
  let downAt: { x: number; y: number } | null = null
  renderer.domElement.addEventListener('pointerdown', (event) => { downAt = { x: event.clientX, y: event.clientY } })
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!downAt || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 6) return
    downAt = null
    if (openKey) return
    if (overPowerButton(event.clientX, event.clientY)) { pressPower(); return }
    if (power !== 'on') return
    const group = pick(event.clientX, event.clientY)
    if (!group) return
    const key = group.userData.item as string
    if (key === 'monitor') { goToWebsite(); return }
    if (key === 'record') { // music on/off, no card, the camera stays put
      room.setRecordPlaying(recordPlayer.toggle())
      tooltip.textContent = recordPlayer.playing ? 'stop the music ■' : 'play some music ♪'
      return
    }
    if (key === 'lamp') toggleLamp()
    if (key === 'candle') toggleCandle()
    if (key === 'lights') toggleFairy()
    if (key === 'desklamp') toggleDeskLamp()
    if (key === 'blinds') room.toggleBlinds()
    if (hovered) setGlow(hovered, false)
    hovered = null
    tooltip.hidden = true
    openItem(key)
  })

  // ── Resize ──────────────────────────────────────────────────
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.fov = fovFor(camera.aspect)
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  // ── Room for the welcome text ───────────────────────────────
  // While it's open (on wide screens), the picture sits a little to the right,
  // so the text on the left doesn't cover the TV. Then it glides to the middle.
  const introShift = () => (introOpen && window.innerWidth > 760 ? 0.1 : 0) // part of the screen's width
  let shift = introShift()
  function shiftTV(dt: number) {
    const goal = introShift()
    if (shift === goal && goal === 0) return // nothing to do any more
    shift = reducedMotion || Math.abs(goal - shift) < 0.0005 ? goal : shift + (goal - shift) * Math.min(1, dt * 4)
    const w = window.innerWidth, h = window.innerHeight
    if (shift) camera.setViewOffset(w, h, -shift * w, 0, w, h)
    else camera.clearViewOffset()
  }

  // ── Every frame ─────────────────────────────────────────────
  const clock = new THREE.Clock()
  let lastClockKey = '' // only redraw the clock face when it actually changes
  function drawFrame() {
    const dt = clock.getDelta()
    const time = clock.elapsedTime

    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.seconds)
      const k = ease(flight.t)
      camera.position.lerpVectors(flight.fromPos, flight.toPos, k)
      controls.target.lerpVectors(flight.fromTarget, flight.toTarget, k)
      if (flight.t >= 1) {
        const then = flight.then
        flight = null
        then?.()
      }
    } else if (!openKey) {
      // Zoomed far enough? Switch between the room and the whole-TV view.
      const distance = controls.getDistance()
      if (where === 'inside' && distance > GO_OUTSIDE_AT) goOutside()
      else if (where === 'outside' && distance < GO_INSIDE_AT && power === 'on') goInside()
    }
    controls.update()

    shiftTV(dt)
    screenMaterial.uniforms.uTime.value = time
    updatePower(dt)
    if (roomReady) animateRoom(time)
    tickSpace(time, dt, camera, reducedMotion) // the sky follows the camera and drifts
    renderer.render(scene, camera)
  }

  function animateRoom(time: number) {
    room.screenMaterial.uniforms.uTime.value = time
    room.tick(time, reducedMotion, camera)
    // The cart clock: the visitor's real time, colon blinking once a second.
    const now = new Date()
    const colonOn = reducedMotion || now.getMilliseconds() < 500
    const clockKey = `${now.getHours()}:${now.getMinutes()}:${colonOn}`
    if (clockKey !== lastClockKey) {
      room.setClock(now, colonOn)
      lastClockKey = clockKey
    }
    if (!reducedMotion) {
      // Candle: a flame that wobbles and a light that flickers.
      const flicker = Math.sin(time * 11) * 0.5 + Math.sin(time * 23.7) * 0.3 + Math.sin(time * 5.3) * 0.2
      room.candleLight.intensity = 2 + flicker * 0.45
      room.candleFlame.scale.set(1 + flicker * 0.08, 2.1 + flicker * 0.25, 1 + flicker * 0.08)
      room.candleFlame.position.x = Math.sin(time * 3.1) * 0.003
      // Fairy lights: a slow, gentle breathing.
      if (fairyOn) room.fairyLights.forEach((light, i) => (light.intensity = 2.2 + Math.sin(time * 1.3 + i) * 0.3))
    }
  }

  // ── Go! First space and the TV… ─────────────────────────────
  await prepareShaders(renderer, scene, camera)
  tv.visible = false
  renderer.setAnimationLoop(drawFrame)
  await revealGradually(tv, 6)
  document.body.classList.add('ready') // the picture fades in

  // ── …then the room, hidden behind the switched-off screen ───
  room = await runInSteps(buildRoom())
  // Prepare its shaders with the real lights in place, then put the stand-ins
  // back until that's done. (All before the next frame, so you never see it.)
  scene.add(room.root)
  scene.remove(...standInLights)
  const preparing = prepareShaders(renderer, scene, camera)
  scene.remove(room.root)
  scene.add(...standInLights)
  await preparing
  scene.remove(...standInLights)
  scene.add(room.root)
  await revealGradually(room.root)
  roomReady = true
}

start()
