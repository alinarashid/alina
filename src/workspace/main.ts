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
//
// The room itself is built in room.ts; the card texts are in items.ts.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildRoom, ROOM, ROOM_CENTER_X } from './room'
import { buildTV } from './tv'
import { items } from './items'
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
  position: new THREE.Vector3(-0.9, 2.4, 7.3), // front-left: straight into the desk corner, neon side showing
  target: new THREE.Vector3(2.55, 1.05, 0.3),
}

// Camera rules for each view: how far you can zoom and turn.
const INSIDE_LIMITS = { minDistance: 1.6, maxDistance: 5.1, minAzimuth: -1.0, maxAzimuth: -0.05, minPolar: 0.75, maxPolar: 1.5 }
const OUTSIDE_LIMITS = { minDistance: 6.0, maxDistance: 15, minAzimuth: -1.0, maxAzimuth: 1.0, minPolar: 0.9, maxPolar: 1.62 }
// Zoom past these distances to switch views.
const GO_OUTSIDE_AT = 4.85 // zooming out inside the room, past this → out through the screen
const GO_INSIDE_AT = 6.4 // zooming in from outside, closer than this → back into the room

async function start() {
  // Sticky notes, labels and stickers use special fonts: wait for them,
  // or the canvas would draw them in a fallback font.
  await Promise.race([
    Promise.all([
      document.fonts.load('30px "Homemade Apple"'),
      document.fonts.load('66px VT323'),               // 404 sticker
      document.fonts.load('800 30px "Inter Tight"'),   // DOING MY BEST
      document.fonts.load('84px "Bagel Fat One"'),     // aquarius baby
    ]),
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
  scene.background = new THREE.Color('#2b2531') // a dim mauve room around the TV
  scene.fog = new THREE.Fog('#2b2531', 28, 60)

  // On tall screens (phones), widen the view so the whole corner still fits:
  // keep the side-to-side view about the same as on a laptop, within limits.
  const fovFor = (aspect: number) => {
    const sideToSide = THREE.MathUtils.degToRad(62)
    const tall = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(sideToSide / 2) / aspect))
    return THREE.MathUtils.clamp(tall, 42, 78)
  }
  const camera = new THREE.PerspectiveCamera(fovFor(window.innerWidth / window.innerHeight), window.innerWidth / window.innerHeight, 0.05, 50)
  camera.position.copy(HOME_VIEW.position)

  // ── Lights: it's night. A dim lilac fill, the rest comes from the room
  // itself (fairy lights, mushroom lamp, candle, screens: see room.ts).
  scene.add(new THREE.HemisphereLight('#c9bce0', '#3a3036', 1.0))

  // ── The room ────────────────────────────────────────────────
  const room = buildRoom()
  scene.add(room.root)

  // ── The TV the room lives in, sitting on a surface ──────────
  const { tv, bottom } = buildTV(ROOM)
  tv.position.x = ROOM_CENTER_X // the screen lines up with the room's open front
  scene.add(tv)
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: '#7d5b88', roughness: 0.85 }),
  )
  surface.rotation.x = -Math.PI / 2
  surface.position.y = bottom
  surface.receiveShadow = true
  scene.add(surface)
  // A soft light from the front-left for the outside of the TV
  const keyLight = new THREE.DirectionalLight('#ffe6f3', 0.55)
  keyLight.position.set(-8, 10, 14)
  scene.add(keyLight)

  // ── Looking around (drag / pinch / scroll) ──────────────────
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(HOME_VIEW.target)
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
  let where: 'inside' | 'outside' = 'inside'
  applyLimits(INSIDE_LIMITS)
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
  let openKey: string | null = null

  function openItem(key: string) {
    const item = items[key]
    if (!item) return
    openKey = key
    cardTitle.textContent = item.title
    cardText.textContent = item.text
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

  window.addEventListener('pointermove', (event) => {
    if (openKey) return
    const group = pick(event.clientX, event.clientY)
    if (group !== hovered) {
      if (hovered) setGlow(hovered, false)
      if (group) setGlow(group, true)
      hovered = group
    }
    document.body.style.cursor = group ? 'pointer' : ''
    tooltip.hidden = !group
    if (group) {
      tooltip.textContent = items[group.userData.item]?.hint ?? ''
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
    const group = pick(event.clientX, event.clientY)
    if (!group) return
    const key = group.userData.item as string
    if (key === 'lamp') toggleLamp()
    if (key === 'candle') toggleCandle()
    if (key === 'lights') toggleFairy()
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

  // ── Every frame ─────────────────────────────────────────────
  const clock = new THREE.Clock()
  let lastClockKey = '' // only redraw the clock face when it actually changes
  renderer.setAnimationLoop(() => {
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
      else if (where === 'outside' && distance < GO_INSIDE_AT) goInside()
    }
    controls.update()

    room.screenMaterial.uniforms.uTime.value = time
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

    renderer.render(scene, camera)
  })

  document.body.classList.add('ready')
}

start()
