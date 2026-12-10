// ─────────────────────────────────────────────────────────────
// tv.ts
// The retro TV that the whole room lives inside. Zoom out of the
// room and you see this: a warm-gray CRT with a thick bezel, the room
// glowing in the screen, a front panel with vents, three green power
// lights, a knob and buttons, the name engraved under the screen,
// gold stars on top, and neon signs on the side.
//
// The screen opening is exactly the size of the room's open front,
// so the room sits inside like a diorama.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { placeStickers, STICKERS } from './stickers'

const SHELL = '#bdb8ae'      // warm gray plastic
const SHELL_DARK = '#9d988e'
const T = 0.45               // how thick the TV's walls are
const DECK = 1.2             // height of the front panel below the screen
const LIP = 0.35             // how far the bezel sticks out past the screen

type Size = { width: number; height: number; depth: number }

function plastic(color = SHELL) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
}

function rounded(w: number, h: number, d: number, color = SHELL, radius = 0.12) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), plastic(color))
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// A neon tube along a list of points (y, z on the TV's side), glowing.
function neon(points: [number, number][], color: string, closed = true) {
  const path = new THREE.CatmullRomCurve3(points.map(([y, z]) => new THREE.Vector3(0, y, z)), closed, 'catmullrom', 0.1)
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(path, 120, 0.035, 8, closed),
    new THREE.MeshBasicMaterial({ color, toneMapped: false }),
  )
  return tube
}

// A five-pointed star outline, as points.
function starPoints(cy: number, cz: number, outer: number, inner: number): [number, number][] {
  const points: [number, number][] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    points.push([cy + Math.sin(a) * r, cz + Math.cos(a) * r])
  }
  return points
}

export const LED_ON = '#8dffa8'
export const LED_OFF = '#2f3a31'

export function buildTV(room: Size) {
  const tv = new THREE.Group()
  const { width: W, height: H, depth: D } = room
  const front = D / 2 + LIP          // z of the TV's front face
  const back = -D / 2 - 0.1 - T      // z of the TV's back panel (behind the room's back wall)
  const depth = front - back
  const midZ = (front + back) / 2
  const bottom = -0.1 - DECK         // y of the very bottom of the TV
  const top = H + T                  // y of the very top

  // ── The shell: top, sides, front panel block, back ──────────
  const roof = rounded(W + 2 * T, T, depth)
  roof.position.set(0, H + T / 2, midZ)
  tv.add(roof)
  for (const side of [-1, 1]) {
    const wall = rounded(T, top - bottom, depth)
    wall.position.set(side * (W / 2 + T / 2), (top + bottom) / 2, midZ)
    tv.add(wall)
  }
  const deck = rounded(W + 0.02, DECK, depth)
  deck.position.set(0, bottom + DECK / 2, midZ)
  tv.add(deck)
  const backPanel = rounded(W + 2 * T, top - bottom, T)
  backPanel.position.set(0, (top + bottom) / 2, back + T / 2)
  tv.add(backPanel)
  // The CRT bulge on the back, like old TVs had
  const bulge = rounded(W * 0.78, (top - bottom) * 0.78, 2.2, SHELL_DARK, 0.4)
  bulge.position.set(0, (top + bottom) / 2, back - 1.0)
  tv.add(bulge)

  // A thin darker lip just inside the screen opening, so the screen reads as recessed.
  const lipMaterial = plastic('#8f8a81')
  for (const [w, h, x, y] of [[W, 0.06, 0, H - 0.03], [W, 0.06, 0, 0.03], [0.06, H, -W / 2 + 0.03, H / 2], [0.06, H, W / 2 - 0.03, H / 2]]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w, h, LIP), lipMaterial)
    edge.position.set(x, y, D / 2 + LIP / 2)
    tv.add(edge)
  }

  const face = front + 0.005 // z just in front of the front panel

  // ── The name, engraved under the screen ─────────────────────
  const nameCanvas = document.createElement('canvas')
  nameCanvas.width = 512
  nameCanvas.height = 128
  const nameCtx = nameCanvas.getContext('2d')!
  nameCtx.fillStyle = 'rgba(70,66,60,0.85)'
  nameCtx.font = '64px "Homemade Apple", cursive'
  nameCtx.textAlign = 'center'
  nameCtx.fillText('alina', 256, 86)
  const nameTexture = new THREE.CanvasTexture(nameCanvas)
  nameTexture.colorSpace = THREE.SRGBColorSpace
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.33),
    new THREE.MeshStandardMaterial({ map: nameTexture, transparent: true, roughness: 0.6 }),
  )
  name.position.set(0, -0.33, face)
  tv.add(name)

  // ── Front panel details ─────────────────────────────────────
  const dark = new THREE.MeshStandardMaterial({ color: '#4a4741', roughness: 0.7 })
  const slot = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.04), dark)
  slot.position.set(-0.9, -0.7, face)
  tv.add(slot)
  const slot2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.04), dark)
  slot2.position.set(-1.0, -0.95, face)
  tv.add(slot2)

  // Three green power lights
  const ledMaterial = new THREE.MeshBasicMaterial({ color: LED_OFF, toneMapped: false }) // off until the TV is on
  for (let i = 0; i < 3; i++) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), ledMaterial)
    led.position.set(-1.9 + i * 0.2, -1.12, face)
    tv.add(led)
  }
  const ledGlow = new THREE.PointLight('#8dffa8', 0.6, 1.5, 2)
  ledGlow.visible = false
  ledGlow.position.set(-1.7, -1.12, face + 0.3)
  tv.add(ledGlow)

  // A little 2×2 button pad
  for (const [x, y] of [[0.5, -0.62], [0.76, -0.62], [0.5, -0.88], [0.76, -0.88]]) {
    const button = rounded(0.2, 0.2, 0.08, '#cfcac1', 0.03)
    button.position.set(x, y, face + 0.02)
    tv.add(button)
  }

  // The red power button. It sits in a group so it can be pushed in
  // (main.ts moves powerButton.position.z) and clicked (userData.power).
  const powerButton = new THREE.Group()
  powerButton.userData.power = true
  tv.add(powerButton)
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 32), new THREE.MeshStandardMaterial({ color: '#a8352c', roughness: 0.4 }))
  knob.rotation.x = Math.PI / 2
  knob.position.set(1.62, -0.72, face + 0.06)
  knob.castShadow = true
  powerButton.add(knob)
  const knobMark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.02), new THREE.MeshStandardMaterial({ color: '#f3e3d0' }))
  knobMark.position.set(1.62, -0.63, face + 0.14)
  powerButton.add(knobMark)

  // Speaker grille: rows of little holes
  const grille = document.createElement('canvas')
  grille.width = 256
  grille.height = 44
  const g = grille.getContext('2d')!
  g.fillStyle = '#4a4741'
  for (let row = 0; row < 2; row++) { // two rows of holes
    for (let col = 0; col < 14; col++) {
      g.beginPath()
      g.arc(12 + col * 17.5 + (row % 2) * 8, 12 + row * 20, 4.5, 0, Math.PI * 2)
      g.fill()
    }
  }
  const grilleTexture = new THREE.CanvasTexture(grille)
  grilleTexture.colorSpace = THREE.SRGBColorSpace
  const speaker = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.3 * 44 / 64),
    new THREE.MeshStandardMaterial({ map: grilleTexture, transparent: true, roughness: 0.7 }),
  )
  speaker.position.set(1.05, -1.07, face) // top row stays where it was
  tv.add(speaker)

  // ── Three gold stars on the top bezel ───────────────────────
  const starShape = new THREE.Shape()
  starPoints(0, 0, 0.22, 0.09).forEach(([y, x], i) => (i === 0 ? starShape.moveTo(x, y) : starShape.lineTo(x, y)))
  starShape.closePath()
  const starGeometry = new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: false })
  const gold = new THREE.MeshStandardMaterial({ color: '#c9a52c', roughness: 0.35, metalness: 0.3 })
  ;[0.45, 1.0, 1.55].forEach((x, i) => {
    const star = new THREE.Mesh(starGeometry, gold)
    const size = i === 1 ? 1.25 : 0.95
    star.scale.setScalar(size)
    star.position.set(x, H + T / 2 + (i === 1 ? 0.02 : -0.02), face)
    star.rotation.z = (i - 1) * 0.15
    tv.add(star)
  })

  // ── Neon signs on the left side of the TV ───────────────────
  // (the side you see from the front-left, where the camera sits)
  const sideX = -(W / 2 + T + 0.02)
  const signs = new THREE.Group()
  signs.position.x = sideX
  // A lilac star
  const star = neon(starPoints(2.9, 0.4, 0.75, 0.32), '#c9a6ff')
  signs.add(star)
  // A pink </> for the developer
  const pink = '#ff8fc8'
  // Seen from the left side, the front of the TV (+z) is on your right, so the
  // text reads from back (-z) to front (+z).
  signs.add(neon([[1.45, -0.35], [1.05, -0.85], [0.65, -0.35]], pink, false)) // <
  signs.add(neon([[1.5, 0.55], [0.6, 0.15]], pink, false))                    // /
  signs.add(neon([[1.45, 1.0], [1.05, 1.5], [0.65, 1.0]], pink, false))       // >
  // Real light from the signs, so the side panel glows
  const lilacGlow = new THREE.PointLight('#c9a6ff', 3, 3, 2)
  lilacGlow.position.set(-0.5, 2.9, 0.4)
  signs.add(lilacGlow)
  const pinkGlow = new THREE.PointLight(pink, 3, 3, 2)
  pinkGlow.position.set(-0.5, 1.05, 0.35)
  signs.add(pinkGlow)
  tv.add(signs)

  // ── Stickers! (designs in stickers.ts) ──────────────────────
  const onFront = face + 0.006
  const onLeft = -(W / 2 + T) - 0.006
  const onRight = W / 2 + T + 0.006
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  tv.add(placeStickers([
    // Front: on the bezel corners and the panel, like real stuck-on stickers
    { art: STICKERS.doingMyBest, width: 1.0, position: v(-W / 2 - 0.05, H + 0.12, onFront + 0.002), side: 'front', tilt: 0.25 },
    { art: STICKERS.gitItGirl, width: 1.35, position: v(-0.85, H + 0.2, onFront), side: 'front', tilt: -0.04 },
    { art: STICKERS.error404, width: 1.05, position: v(1.2, -0.27, onFront), side: 'front', tilt: 0.06 },
    { art: STICKERS.knifeChick, width: 0.85, position: v(W / 2 - 0.02, -0.02, onFront + 0.002), side: 'front', tilt: -0.12 },
    // Left side, under the neon signs
    { art: STICKERS.bowCat, width: 1.25, position: v(onLeft, -0.62, 0.95), side: 'left', tilt: 0.12 },
    // Right side (drag the TV around to see it)
    { art: STICKERS.aquariusBaby, width: 2.0, position: v(onRight, 2.6, 0.0), side: 'right', tilt: -0.08 },

    // ── Batch 2, sprinkled here and there ──
    // Front bezel and panel
    { art: STICKERS.pixelCat, width: 0.72, position: v(W / 2 + 0.12, H + 0.12, onFront + 0.002), side: 'front', tilt: 0.14 },
    { art: STICKERS.evilEye, width: 0.52, position: v(-W / 2 - 0.22, 1.75, onFront), side: 'front', tilt: 0 },
    { art: STICKERS.cherryHeart, width: 0.72, position: v(-W / 2 - 0.12, 0.12, onFront + 0.002), side: 'front', tilt: -0.2 },
    { art: STICKERS.denimStar, width: 0.56, position: v(W / 2 + 0.22, 2.45, onFront), side: 'front', tilt: 0.18 },
    { art: STICKERS.daisyPatch, width: 0.52, position: v(W / 2 + 0.22, 1.45, onFront), side: 'front', tilt: 0 },
    { art: STICKERS.clover, width: 0.5, position: v(-1.95, -0.42, onFront), side: 'front', tilt: -0.25 },
    { art: STICKERS.beNice, width: 0.5, position: v(0.15, -1.0, onFront), side: 'front', tilt: 0.12 },
    { art: STICKERS.orangeSlice, width: 0.44, position: v(2.2, -1.05, onFront), side: 'front', tilt: 0 },
    // Left side, around the neon
    { art: STICKERS.womenInTech, width: 1.35, position: v(onLeft, 3.2, -1.35), side: 'left', tilt: 0.06 },
    { art: STICKERS.gemCD, width: 1.1, position: v(onLeft, 1.75, -1.45), side: 'left', tilt: 0 },
    { art: STICKERS.sweetie, width: 1.1, position: v(onLeft, -0.55, -1.45), side: 'left', tilt: 0.1 },
    { art: STICKERS.bubbleStar, width: 0.85, position: v(onLeft, -0.45, -0.5), side: 'left', tilt: -0.2 },
    // Right side
    { art: STICKERS.butterflyPatch, width: 1.55, position: v(onRight, 0.9, -1.1), side: 'right', tilt: 0.12 },
    { art: STICKERS.cowgirlHat, width: 1.5, position: v(onRight, 0.75, 1.0), side: 'right', tilt: -0.1 },
    { art: STICKERS.beadedStar, width: 1.0, position: v(onRight, 3.35, 1.35), side: 'right', tilt: 0.2 },
    { art: STICKERS.denimFlower, width: 0.95, position: v(onRight, 3.35, -1.5), side: 'right', tilt: 0 },
    { art: STICKERS.bubbleStar, width: 0.75, position: v(onRight, -0.55, 0.0), side: 'right', tilt: 0.3 },
  ]))

  // ── The screen glass ────────────────────────────────────────
  // One flat sheet across the screen opening. A shader draws it:
  //   uPower 0 → switched off: dark grey-green glass with a glare streak
  //   uStatic 1 → snowy static, scanlines and a rolling band
  //   uReveal 0→1 → the glass fades away and the room shows through
  // After it's on, only a faint glare stays (uGlare), so it still reads as a screen.
  const screenMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uStatic: { value: 0 },
      uReveal: { value: 0 },
      uGlare: { value: 1 },
      uAspect: { value: W / H },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime, uStatic, uReveal, uGlare, uAspect;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 c = vUv - 0.5;
        c.x *= uAspect;
        float edge = length(c * vec2(0.8, 1.0));          // 0 in the middle, bigger at the corners
        // Switched-off glass: dark grey-green, a touch lighter in the middle
        vec3 glass = mix(vec3(0.16, 0.19, 0.18), vec3(0.04, 0.05, 0.05), smoothstep(0.1, 0.95, edge));
        // Glare: a big soft diagonal streak + a thin one, and a bright top-left corner
        float d = vUv.x * 0.9 + vUv.y;                       // diagonal coordinate
        float glare = smoothstep(0.16, 0.0, abs(d - 1.45)) * 0.32 + smoothstep(0.035, 0.0, abs(d - 1.2)) * 0.22;
        glare += smoothstep(0.55, 0.0, length(vUv - vec2(0.12, 0.9))) * 0.22;
        // Static: blocky snow that changes every frame, scanlines, a rolling band
        vec2 cell = floor(vUv * vec2(260.0, 170.0));
        float snow = hash(cell + floor(uTime * 30.0) * 17.0);
        float scan = 0.82 + 0.18 * sin(vUv.y * 600.0);
        float band = smoothstep(0.12, 0.0, abs(fract(vUv.y - uTime * 0.6) - 0.5)) * 0.35;
        vec3 noise = vec3(snow * scan + band) * vec3(0.92, 0.97, 1.0);
        vec3 color = mix(glass, noise, uStatic);
        // Reveal: the glass fades to see-through, glare fades to a hint
        float alpha = 1.0 - uReveal;
        float glareLeft = mix(1.0, 0.35, uReveal) * uGlare;
        color += vec3(glare) * glareLeft;
        alpha = max(alpha, glare * glareLeft);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), screenMaterial)
  screen.position.set(0, H / 2, D / 2 + LIP - 0.02)
  screen.renderOrder = 10 // drawn after the room so it sits on top
  tv.add(screen)

  return { tv, bottom, front, powerButton, screenMaterial, ledMaterial, ledGlow }
}
