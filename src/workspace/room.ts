// ─────────────────────────────────────────────────────────────
// room.ts
// Alina's real desk corner, at night, rebuilt out of simple shapes
// (boxes, cylinders, spheres): no 3D model files. Toy-like on purpose.
//
// Layout (seen from the doorway, like the photo):
//   back wall:   lilac sticky notes, a 3×3 polaroid grid, the white desk
//                (monitor, laptop, keyboard, mushroom lamp, candle, books,
//                pen cup, Pringles…), the green rolling cart, the chair
//   right wall:  the window with white blinds, fairy lights along the top
//                and down the corner
//
// Every clickable object is a THREE.Group with userData.item set to a
// key from items.ts. Units are roughly meters.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { buildRug, fuzzyCarpet } from './rug'

// Colors, all in one place so the mood is easy to tweak.
export const COLORS = {
  wall: '#d9d3dc',        // white walls, a little lilac at night
  wallSide: '#cfc8d3',
  ceiling: '#c9c2cc',
  carpet: '#56473f',
  deskWhite: '#f4f2f0',
  black: '#1c1c20',
  cork: '#b08a63',
  sage: '#9db39a',        // the lamp base and the cart
  cartGreen: '#8e9c78',
  lilac: '#c9a6e8',       // sticky notes
  pink: '#e86a9a',
  pringles: '#d63a2f',
  olive: '#5c6b46',       // the comforter
  blanket: '#f3e4e6',
  warmLight: '#ffc46b',   // fairy lights, lamp, candle
}

export const ROOM = { width: 4.3, depth: 3.0, height: 3.4 } // just the workspace: snug, like a diorama inside the TV
const BACK_Z = -ROOM.depth / 2  // the wall with the desk
const RIGHT_X = 4.5             // the wall with the window (everything is placed relative to this corner)
const LEFT_X = RIGHT_X - ROOM.width
export const ROOM_CENTER_X = (LEFT_X + RIGHT_X) / 2 // the TV is centered on this
const DESK_TOP = 0.95           // height of the desk surface
const DESK = { left: 1.75, right: 4.42, depth: 0.78 } // runs right up to the window wall
const deskZ = BACK_Z + DESK.depth / 2 // middle of the desk, front to back

// ── Small helpers ─────────────────────────────────────────────
function solid(geometry: THREE.BufferGeometry, color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }))
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
const box = (w: number, h: number, d: number, color: string, extra = {}) => solid(new THREE.BoxGeometry(w, h, d), color, extra)
const cylinder = (rTop: number, rBottom: number, h: number, color: string, segments = 20, extra = {}) =>
  solid(new THREE.CylinderGeometry(rTop, rBottom, h, segments), color, extra)
const sphere = (r: number, color: string, extra = {}) => solid(new THREE.SphereGeometry(r, 16, 12), color, extra)

// A glowing thing (bulbs, screens, flames): ignores the lights, always bright.
function glow(geometry: THREE.BufferGeometry, color: string) {
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }))
}

// A clickable group: everything inside it belongs to one item from items.ts.
function clickable(key: string) {
  const group = new THREE.Group()
  group.userData.item = key
  return group
}

// Draw on a small canvas and use it as a texture (screens, notes, photos).
function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Repeatable "random" numbers, so the room looks the same every visit.
let seed = 7
const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280

export type Room = {
  root: THREE.Group
  clickables: THREE.Group[]
  // Things that animate or switch on/off, handed back to main.ts:
  lampLight: THREE.PointLight
  lampGlow: THREE.MeshBasicMaterial
  candleLight: THREE.PointLight
  candleFlame: THREE.Mesh
  fairyLights: THREE.PointLight[]
  fairyBulbs: THREE.MeshBasicMaterial
  screenLight: THREE.PointLight
  screenMaterial: THREE.ShaderMaterial
  setClock: (time: Date, colonOn: boolean) => void
  // Where the camera goes to look at each item.
  views: Record<string, { position: THREE.Vector3; target: THREE.Vector3 }>
}

export function buildRoom(): Room {
  const root = new THREE.Group()
  const clickables: THREE.Group[] = []
  const add = (group: THREE.Group) => { clickables.push(group); root.add(group); return group }

  // ── Carpet, walls, ceiling ──────────────────────────────────
  // Soft, fuzzy wall-to-wall carpet (fiber texture from rug.ts)
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(ROOM.width, 0.1, ROOM.depth), fuzzyCarpet(COLORS.carpet))
  carpet.position.set(ROOM_CENTER_X, -0.05, 0)
  carpet.receiveShadow = true
  root.add(carpet)

  // The rug: Pakistani-style, under the chair, in front of the desk
  const rug = buildRug(2.6, 1.8)
  rug.position.set(2.75, 0, BACK_Z + 1.75)
  rug.rotation.y = 0.03
  root.add(rug)

  const backWall = box(ROOM.width, ROOM.height, 0.1, COLORS.wall)
  backWall.position.set(ROOM_CENTER_X, ROOM.height / 2, BACK_Z - 0.05)
  root.add(backWall)

  const rightWall = box(0.1, ROOM.height, ROOM.depth, COLORS.wallSide)
  rightWall.position.set(RIGHT_X + 0.05, ROOM.height / 2, 0)
  root.add(rightWall)

  // The left wall closes the room (it's the inside of the TV's left side).
  const leftWall = box(0.1, ROOM.height, ROOM.depth, COLORS.wallSide)
  leftWall.position.set(LEFT_X - 0.05, ROOM.height / 2, 0)
  root.add(leftWall)

  const ceiling = box(ROOM.width, 0.1, ROOM.depth, COLORS.ceiling)
  ceiling.position.set(ROOM_CENTER_X, ROOM.height + 0.05, 0)
  root.add(ceiling)
  const vent = box(0.5, 0.02, 0.35, '#e8e6ea')
  vent.position.set(ROOM_CENTER_X, ROOM.height - 0.01, BACK_Z + 1.6)
  root.add(vent)

  // White baseboards
  const baseBack = box(ROOM.width, 0.1, 0.03, '#ecebee')
  baseBack.position.set(ROOM_CENTER_X, 0.05, BACK_Z + 0.015)
  root.add(baseBack)
  const baseRight = box(0.03, 0.1, ROOM.depth, '#ecebee')
  baseRight.position.set(RIGHT_X - 0.015, 0.05, 0)
  root.add(baseRight)

  // ── Window with white blinds, on the right wall ─────────────
  const win = { z: BACK_Z + 1.05, y: 1.98, width: 1.4, height: 1.8 } // starts just past the corner, sill at desk height // width runs along the wall
  const night = glow(new THREE.PlaneGeometry(win.width, win.height), '#ffffff')
  ;(night.material as THREE.MeshBasicMaterial).map = canvasTexture(256, 320, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 320)
    sky.addColorStop(0, '#0b1020')
    sky.addColorStop(1, '#1d2440')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 256, 320)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + random() * 0.6})`
      ctx.fillRect(random() * 256, random() * 220, 1.5, 1.5)
    }
    ctx.fillStyle = '#f6f1d8' // a little moon
    ctx.beginPath(); ctx.arc(190, 70, 14, 0, Math.PI * 2); ctx.fill()
  })
  night.rotation.y = -Math.PI / 2
  night.position.set(RIGHT_X - 0.01, win.y, win.z)
  root.add(night)
  // Blinds: thin white slats, tilted a little, with a gap at the bottom
  const slats = Math.floor((win.height - 0.22) / 0.05)
  for (let i = 0; i < slats; i++) {
    const slat = box(0.012, 0.05, win.width - 0.04, '#f6f4f1', { roughness: 0.55 })
    slat.position.set(RIGHT_X - 0.07, win.y + win.height / 2 - 0.08 - i * 0.05, win.z)
    slat.rotation.z = 0.25 // tilted just enough to let a little night through
    root.add(slat)
  }
  const headrail = box(0.1, 0.09, win.width + 0.08, '#f3f1ee')
  headrail.position.set(RIGHT_X - 0.07, win.y + win.height / 2 + 0.03, win.z)
  root.add(headrail)
  const sill = box(0.18, 0.05, win.width + 0.25, '#ecebee')
  sill.position.set(RIGHT_X - 0.09, win.y - win.height / 2 - 0.04, win.z)
  root.add(sill)
  // A faint cool moonlight coming in through the blinds
  const moon = new THREE.PointLight('#8ea2ff', 0.8, 4, 2)
  moon.position.set(RIGHT_X - 0.4, win.y, win.z)
  root.add(moon)

  // ── Fairy lights (clickable): along the top of the window wall + down the corner ──
  const fairy = clickable('lights')
  const fairyBulbs = new THREE.MeshBasicMaterial({ color: '#ffbf5a', toneMapped: false }) // warm, always glowing
  const bulbGeometry = new THREE.SphereGeometry(0.042, 12, 10)
  const fairyPath: THREE.Vector3[] = []
  // Down the corner (from the ceiling to just above the monitor)
  for (let y = ROOM.height - 0.25; y > 1.95; y -= 0.17) fairyPath.push(new THREE.Vector3(RIGHT_X - 0.06, y, BACK_Z + 0.06))
  // Along the top of the right wall, sagging a little between hooks
  for (let z = BACK_Z + 0.06; z < ROOM.depth / 2; z += 0.19) {
    const sag = Math.abs(Math.sin(((z - BACK_Z) / 1.6) * Math.PI)) * 0.08
    fairyPath.push(new THREE.Vector3(RIGHT_X - 0.06, ROOM.height - 0.25 - sag, z))
  }
  for (const point of fairyPath) {
    const bulb = new THREE.Mesh(bulbGeometry, fairyBulbs)
    bulb.position.copy(point)
    fairy.add(bulb)
  }
  const wire = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(fairyPath),
    new THREE.LineBasicMaterial({ color: '#8a8478' }),
  )
  fairy.add(wire)
  // A few real lights along the string, so the walls glow warm
  const fairyLights: THREE.PointLight[] = []
  for (const [y, z] of [[ROOM.height - 0.4, BACK_Z + 0.5], [ROOM.height - 0.4, BACK_Z + 2.2]]) {
    const light = new THREE.PointLight(COLORS.warmLight, 0.6, 4, 1.4)
    light.position.set(RIGHT_X - 0.7, y - 0.2, z)
    fairy.add(light)
    fairyLights.push(light)
  }
  add(fairy)

  // ── Sticky notes (clickable): lilac, 5 in a row + 1 on top ──
  const notes = clickable('notes')
  const noteWords = ['plants', 'ship it', 'left-handed', 'chai', 'learn', 'breathe']
  const notePositions: [number, number][] = [[0.35, 2.15], [0.65, 2.15], [0.95, 2.15], [0.95, 2.47], [1.25, 2.15], [1.55, 2.15]]
  notePositions.forEach(([x, y], i) => {
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.24),
      new THREE.MeshStandardMaterial({
        roughness: 0.9,
        map: canvasTexture(128, 128, (ctx) => {
          ctx.fillStyle = COLORS.lilac
          ctx.fillRect(0, 0, 128, 128)
          ctx.fillStyle = 'rgba(40,30,60,0.75)'
          ctx.font = '17px "Homemade Apple", cursive'
          ctx.fillText(noteWords[i], 10, 44)
          ctx.fillRect(10, 64, 80 + random() * 20, 2) // scribbled lines
          ctx.fillRect(10, 84, 60 + random() * 30, 2)
        }),
      }),
    )
    note.position.set(x, y, BACK_Z + 0.006 + i * 0.0005)
    note.rotation.z = (random() - 0.5) * 0.08
    notes.add(note)
  })
  add(notes)

  // ── Polaroid grid (clickable): 3×3 instax prints ────────────
  const polaroids = clickable('polaroids')
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 1.85 + col * 0.2
      const y = 2.4 - row * 0.25
      const card = box(0.14, 0.2, 0.004, '#f7f5f1', { roughness: 0.6 })
      card.position.set(x, y, BACK_Z + 0.004)
      card.castShadow = false
      polaroids.add(card)
      // The photo: a placeholder in black & white, like the real ones
      const shade = 40 + Math.floor(random() * 80)
      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.13),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(`rgb(${shade},${shade},${shade})`), roughness: 0.5 }),
      )
      photo.position.set(x, y + 0.02, BACK_Z + 0.007)
      polaroids.add(photo)
    }
  }
  add(polaroids)

  // ── The desk: white, glossy, with solid side panels ────────
  const deskWidth = DESK.right - DESK.left
  const deskX = (DESK.left + DESK.right) / 2
  const desk = new THREE.Group()
  const top = box(deskWidth, 0.05, DESK.depth, COLORS.deskWhite, { roughness: 0.18 })
  top.position.y = DESK_TOP - 0.025
  desk.add(top)
  for (const x of [-deskWidth / 2 + 0.025, deskWidth / 2 - 0.025]) {
    const side = box(0.05, DESK_TOP - 0.05, DESK.depth, COLORS.deskWhite, { roughness: 0.25 })
    side.position.set(x, (DESK_TOP - 0.05) / 2, 0)
    desk.add(side)
  }
  const modesty = box(deskWidth - 0.1, 0.3, 0.02, COLORS.deskWhite, { roughness: 0.25 })
  modesty.position.set(0, DESK_TOP - 0.2, -DESK.depth / 2 + 0.05)
  desk.add(modesty)
  desk.position.set(deskX, 0, deskZ)
  root.add(desk)

  const onDesk = DESK_TOP // y of things sitting on the desk

  // Cork desk mat
  const mat = box(1.15, 0.006, 0.42, COLORS.cork, { roughness: 1 })
  mat.position.set(3.2, onDesk + 0.003, deskZ + 0.12)
  root.add(mat)

  // ── Curved monitor (clickable): showing the oil-slick colors ──
  const monitor = clickable('monitor')
  const screenMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, // the curved screen is seen from its inside
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      // Slow swirling rainbow bands on near-black, like the site's oil hero.
      void main() {
        vec2 p = vUv * vec2(4.0, 2.0);
        float t = uTime * 0.15;
        float swirl = sin(p.x * 1.7 + sin(p.y * 2.3 + t) * 1.5 + t) + sin(p.y * 1.3 - t * 0.7);
        vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (swirl * 0.35 + vec3(0.0, 0.33, 0.67)));
        float film = smoothstep(0.2, 1.0, abs(sin(swirl * 2.0)));
        gl_FragColor = vec4(mix(vec3(0.04, 0.04, 0.05), rainbow * 0.85, film * 0.7), 1.0);
      }
    `,
  })
  // A gently curved screen: a thin slice of a big cylinder
  const curve = 0.5 // how much of a circle (radians) the screen wraps
  const radius = 1.15 / curve
  const screenShape = new THREE.CylinderGeometry(radius, radius, 0.48, 32, 1, true, Math.PI - curve / 2, curve)
  const screen = new THREE.Mesh(screenShape, screenMaterial)
  screen.position.z = radius - 0.02
  monitor.add(screen)
  const bezel = solid(new THREE.CylinderGeometry(radius + 0.015, radius + 0.015, 0.52, 32, 1, true, Math.PI - curve / 2 - 0.01, curve + 0.02), COLORS.black, { side: THREE.DoubleSide })
  bezel.position.z = radius - 0.02
  monitor.add(bezel)
  const neck = box(0.06, 0.3, 0.05, COLORS.black)
  neck.position.set(0, -0.36, -0.04)
  monitor.add(neck)
  const foot = box(0.3, 0.015, 0.2, COLORS.black)
  foot.position.set(0, -0.505, -0.01)
  monitor.add(foot)
  monitor.position.set(3.55, onDesk + 0.51, BACK_Z + 0.2)
  monitor.rotation.y = -0.08
  const screenLight = new THREE.PointLight('#a9b8ff', 1.2, 2.2, 2)
  screenLight.position.set(0, 0, 0.35)
  monitor.add(screenLight)
  add(monitor)

  // Keyboard + mouse
  const keyboard = box(0.62, 0.025, 0.17, COLORS.black, { roughness: 0.6 })
  keyboard.position.set(3.55, onDesk + 0.013, deskZ + 0.0)
  root.add(keyboard)
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 14; c++) {
      const key = box(0.032, 0.012, 0.03, '#2c2c31', { roughness: 0.5 })
      key.position.set(3.55 - 0.27 + c * 0.0415, onDesk + 0.03, deskZ - 0.06 + r * 0.04)
      key.castShadow = false
      root.add(key)
    }
  }
  const mouse = sphere(0.045, COLORS.black, { roughness: 0.4 })
  mouse.scale.set(0.8, 0.45, 1.2)
  mouse.position.set(3.98, onDesk + 0.02, deskZ + 0.14)
  root.add(mouse)

  // ── Laptop (clickable): open, showing a terminal ────────────
  const laptop = clickable('laptop')
  const base = box(0.5, 0.018, 0.35, '#3a3a40', { roughness: 0.35, metalness: 0.4 })
  laptop.add(base)
  const screenTexture = canvasTexture(512, 320, (ctx) => {
    ctx.fillStyle = '#0b0c0a'
    ctx.fillRect(0, 0, 512, 320)
    ctx.font = '24px ui-monospace, Menlo, monospace'
    const lines: [string, string][] = [
      ['#c6f36b', 'alina@studio:~$ ls ./workbench'],
      ['#e9efe0', 'taste/  market-symphony/  air/'],
      ['#e9efe0', ''],
      ['#c6f36b', 'alina@studio:~$ ./build --cozy'],
      ['#f2d6ff', '✓ making something you can'],
      ['#f2d6ff', '  play with…'],
    ]
    lines.forEach(([color, text], i) => { ctx.fillStyle = color; ctx.fillText(text, 20, 44 + i * 42) })
    ctx.fillStyle = '#c6f36b'
    ctx.fillRect(20, 44 + 6 * 42 - 20, 13, 24)
  })
  const lid = new THREE.Group()
  const lidBack = box(0.5, 0.33, 0.012, '#3a3a40', { roughness: 0.35, metalness: 0.4 })
  lidBack.position.y = 0.165
  lid.add(lidBack)
  const laptopScreen = glow(new THREE.PlaneGeometry(0.46, 0.29), '#ffffff')
  ;(laptopScreen.material as THREE.MeshBasicMaterial).map = screenTexture
  laptopScreen.position.set(0, 0.165, 0.007)
  lid.add(laptopScreen)
  lid.position.set(0, 0.009, -0.17)
  lid.rotation.x = -0.28
  laptop.add(lid)
  laptop.position.set(2.95, onDesk + 0.012, deskZ + 0.1)
  laptop.rotation.y = 0.15
  add(laptop)

  // ── Mushroom lamp (clickable): switches on and off ──────────
  const lamp = clickable('lamp')
  const lampBase = cylinder(0.07, 0.08, 0.16, COLORS.sage, 24, { roughness: 0.5 })
  lampBase.position.y = 0.08
  lamp.add(lampBase)
  const stem = cylinder(0.012, 0.012, 0.14, '#d8b56a', 10, { metalness: 0.6, roughness: 0.3 })
  stem.position.y = 0.23
  lamp.add(stem)
  const lampGlow = new THREE.MeshBasicMaterial({ color: '#fff1d6' })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lampGlow)
  dome.position.y = 0.29
  lamp.add(dome)
  const lampLight = new THREE.PointLight('#ffd08a', 5, 4.5, 1.6)
  lampLight.position.y = 0.3
  lampLight.castShadow = true
  lampLight.shadow.mapSize.set(512, 512)
  lampLight.shadow.bias = -0.003
  lamp.add(lampLight)
  lamp.position.set(4.2, onDesk, BACK_Z + 0.42)
  add(lamp)

  // Little green tin, pink flower coaster
  const tin = cylinder(0.06, 0.06, 0.03, '#8fbf9a', 20, { metalness: 0.3, roughness: 0.4 })
  tin.position.set(4.05, onDesk + 0.015, deskZ + 0.26)
  root.add(tin)
  const coaster = new THREE.Group()
  for (let i = 0; i < 8; i++) {
    const petal = cylinder(0.035, 0.035, 0.008, '#f0835a', 12)
    const a = (i / 8) * Math.PI * 2
    petal.position.set(Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045)
    coaster.add(petal)
  }
  const middle = cylinder(0.045, 0.045, 0.009, '#f7a06d', 16)
  coaster.add(middle)
  coaster.position.set(2.45, onDesk + 0.005, deskZ + 0.22)
  root.add(coaster)

  // Pringles, pink pen cup with pens, little white card holder
  const pringles = cylinder(0.05, 0.05, 0.27, COLORS.pringles, 20, { roughness: 0.5 })
  pringles.position.set(1.9, onDesk + 0.135, BACK_Z + 0.16)
  root.add(pringles)
  const lidTop = cylinder(0.052, 0.052, 0.015, '#f2f2f2', 20)
  lidTop.position.set(1.9, onDesk + 0.275, BACK_Z + 0.16)
  root.add(lidTop)
  const penCup = cylinder(0.045, 0.045, 0.12, COLORS.pink, 20, { roughness: 0.6 })
  penCup.position.set(2.12, onDesk + 0.06, BACK_Z + 0.16)
  root.add(penCup)
  ;['#c6f36b', '#1c1c20', '#7aa7ff', '#f5c96b'].forEach((color, i) => {
    const pen = cylinder(0.007, 0.007, 0.17, color, 6)
    pen.position.set(2.12 + (i - 1.5) * 0.015, onDesk + 0.12, BACK_Z + 0.16 + (i % 2) * 0.012)
    pen.rotation.z = (i - 1.5) * 0.12
    root.add(pen)
  })
  const holder = box(0.09, 0.09, 0.07, '#f4f2f0', { roughness: 0.4 })
  holder.position.set(2.3, onDesk + 0.045, BACK_Z + 0.17)
  root.add(holder)

  // ── Books (clickable): a little stack on the desk + two leaning ones ──
  const books = clickable('books')
  const bookColors = ['#7aa7ff', '#e88aa6', '#c9a6e8', '#f5c96b', '#5c6b46']
  let stackY = onDesk
  ;[0.26, 0.24, 0.22].forEach((w, i) => {
    const h = 0.035 + random() * 0.015
    const book = box(w, h, w * 0.72, bookColors[i], { roughness: 0.7 })
    book.position.set(2.05, stackY + h / 2, deskZ + 0.15)
    book.rotation.y = (random() - 0.5) * 0.4
    books.add(book)
    // Pages showing on the side
    const pages = box(w - 0.015, h - 0.012, w * 0.72 - 0.01, '#f3ecdc')
    pages.position.copy(book.position)
    pages.position.x += 0.006
    pages.rotation.y = book.rotation.y
    books.add(pages)
    stackY += h
  })
  ;[0, 1].forEach((i) => {
    const book = box(0.035, 0.24, 0.17, bookColors[3 + i], { roughness: 0.7 })
    book.position.set(2.5 + i * 0.04, onDesk + 0.12, BACK_Z + 0.12)
    book.rotation.z = -0.18 - i * 0.02
    books.add(book)
  })
  add(books)

  // ── Candle (clickable): in a glass jar on the book stack, flickering ──
  const candle = clickable('candle')
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.1, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#f6d7e0', transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide }),
  )
  jar.position.y = 0.05
  candle.add(jar)
  const wax = cylinder(0.046, 0.046, 0.07, '#fbe9d7', 20, { roughness: 0.6 })
  wax.position.y = 0.035
  candle.add(wax)
  const wick = cylinder(0.003, 0.003, 0.02, '#2b2b30', 6)
  wick.position.y = 0.08
  candle.add(wick)
  const candleFlame = glow(new THREE.SphereGeometry(0.014, 10, 8), '#ffd27a')
  candleFlame.scale.set(1, 2.1, 1)
  candleFlame.position.y = 0.105
  candle.add(candleFlame)
  const candleLight = new THREE.PointLight('#ff9a3c', 2, 2.2, 2)
  candleLight.position.y = 0.16
  candle.add(candleLight)
  candle.position.set(2.05, stackY, deskZ + 0.15)
  add(candle)

  // ── Green rolling cart (clickable), left of the desk ────────
  const cart = clickable('cart')
  const cartW = 0.45, cartD = 0.36
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = cylinder(0.012, 0.012, 0.74, COLORS.cartGreen, 8, { roughness: 0.5 })
    leg.position.set((x * cartW) / 2, 0.42, (z * cartD) / 2)
    cart.add(leg)
    const wheel = sphere(0.03, '#3a3a3e')
    wheel.position.set((x * cartW) / 2, 0.03, (z * cartD) / 2)
    cart.add(wheel)
  }
  for (const y of [0.12, 0.42, 0.72]) {
    const floor = box(cartW, 0.015, cartD, COLORS.cartGreen, { roughness: 0.5 })
    floor.position.y = y
    cart.add(floor)
    for (const [w, d, x, z] of [[cartW, 0.01, 0, cartD / 2], [cartW, 0.01, 0, -cartD / 2], [0.01, cartD, cartW / 2, 0], [0.01, cartD, -cartW / 2, 0]]) {
      const rim = box(w, 0.08, d, COLORS.cartGreen, { roughness: 0.5 })
      rim.position.set(x, y + 0.04, z)
      cart.add(rim)
    }
  }
  const board = box(cartW + 0.02, 0.02, cartD + 0.02, '#c9a77c')
  board.position.y = 0.8
  cart.add(board)
  // On top: digital clock, tablet, AirPods
  const clock = box(0.17, 0.11, 0.05, COLORS.black, { roughness: 0.4 })
  clock.position.set(-0.1, 0.865, -0.08)
  cart.add(clock)
  // The clock face shows the visitor's real time (main.ts redraws it).
  const clockCanvas = document.createElement('canvas')
  clockCanvas.width = 128
  clockCanvas.height = 64
  const clockTexture = new THREE.CanvasTexture(clockCanvas)
  clockTexture.colorSpace = THREE.SRGBColorSpace
  function setClock(time: Date, colonOn: boolean) {
    const ctx = clockCanvas.getContext('2d')!
    ctx.fillStyle = '#d8dcd2'
    ctx.fillRect(0, 0, 128, 64)
    ctx.fillStyle = '#1c1c20'
    ctx.font = 'bold 34px ui-monospace, Menlo, monospace'
    ctx.textAlign = 'center'
    const hours = time.getHours() % 12 || 12 // 12-hour, like the real one
    const minutes = String(time.getMinutes()).padStart(2, '0')
    ctx.fillText(`${hours}${colonOn ? ':' : ' '}${minutes}`, 64, 44)
    ctx.font = 'bold 11px ui-monospace, Menlo, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(time.getHours() < 12 ? 'AM' : 'PM', 122, 58)
    clockTexture.needsUpdate = true
  }
  setClock(new Date(), true)
  const clockFace = glow(new THREE.PlaneGeometry(0.15, 0.08), '#ffffff')
  ;(clockFace.material as THREE.MeshBasicMaterial).map = clockTexture
  clockFace.position.set(-0.1, 0.865, -0.054)
  cart.add(clockFace)
  const tablet = box(0.3, 0.012, 0.22, '#8c8c92', { metalness: 0.4, roughness: 0.4 })
  tablet.position.set(0.02, 0.816, 0.05)
  cart.add(tablet)
  const airpods = box(0.05, 0.022, 0.045, '#fafafa', { roughness: 0.3 })
  airpods.position.set(0.15, 0.833, 0.03)
  cart.add(airpods)
  // In the tiers: claw clips, a snack bag, folded clothes
  ;['#f2b8d4', '#c6f36b', '#e9d8c8'].forEach((color, i) => {
    const clip = sphere(0.04, color, { roughness: 0.4 })
    clip.scale.set(1.3, 0.6, 0.7)
    clip.position.set(-0.12 + i * 0.12, 0.46, 0.05)
    cart.add(clip)
  })
  const snack = box(0.18, 0.12, 0.06, '#f5c96b')
  snack.position.set(0.08, 0.5, -0.08)
  snack.rotation.z = 0.3
  cart.add(snack)
  const clothes = box(0.38, 0.1, 0.3, '#efe4e2')
  clothes.position.y = 0.18
  cart.add(clothes)
  cart.position.set(1.3, 0, BACK_Z + 0.35)
  add(cart)

  // ── Black office chair ──────────────────────────────────────
  const chair = new THREE.Group()
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const spoke = box(0.32, 0.035, 0.05, COLORS.black)
    spoke.position.set(Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16)
    spoke.rotation.y = -a
    chair.add(spoke)
    const caster = sphere(0.035, COLORS.black)
    caster.position.set(Math.cos(a) * 0.32, 0.035, Math.sin(a) * 0.32)
    chair.add(caster)
  }
  const post = cylinder(0.025, 0.025, 0.35, '#2a2a2e', 10, { metalness: 0.5 })
  post.position.y = 0.27
  chair.add(post)
  const seat = box(0.5, 0.08, 0.48, COLORS.black, { roughness: 0.6 })
  seat.position.y = 0.48
  chair.add(seat)
  const backrest = box(0.46, 0.62, 0.05, '#232328', { roughness: 0.9 })
  backrest.position.set(0, 0.88, 0.26)
  backrest.rotation.x = -0.12
  chair.add(backrest)
  for (const x of [-0.27, 0.27]) {
    const armPost = box(0.03, 0.2, 0.04, COLORS.black)
    armPost.position.set(x, 0.6, 0.06)
    chair.add(armPost)
    const armPad = box(0.07, 0.025, 0.24, COLORS.black)
    armPad.position.set(x, 0.71, 0.02)
    chair.add(armPad)
  }
  chair.position.set(3.2, 0, deskZ + 0.85)
  chair.rotation.y = -0.4
  root.add(chair)


  // ── Camera spots for each item (position, and what to look at) ──
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const views: Room['views'] = {
    laptop: { position: v(2.8, 1.4, deskZ + 1.05), target: v(2.98, 1.1, deskZ) },
    monitor: { position: v(3.3, 1.6, deskZ + 1.5), target: v(3.55, 1.45, BACK_Z) },
    lamp: { position: v(3.5, 1.55, deskZ + 1.1), target: v(4.2, 1.2, BACK_Z + 0.5) },
    candle: { position: v(1.8, 1.4, deskZ + 0.95), target: v(2.05, 1.08, deskZ + 0.1) },
    books: { position: v(1.8, 1.45, deskZ + 1.0), target: v(2.2, 1.05, deskZ) },
    polaroids: { position: v(2.05, 2.15, BACK_Z + 1.3), target: v(2.05, 2.15, BACK_Z) },
    notes: { position: v(0.95, 2.25, BACK_Z + 1.4), target: v(0.95, 2.25, BACK_Z) },
    cart: { position: v(0.75, 1.3, BACK_Z + 1.8), target: v(1.3, 0.6, BACK_Z + 0.35) },
    lights: { position: v(1.6, 2.2, 1.2), target: v(RIGHT_X, 2.9, BACK_Z + 0.9) },
  }

  return {
    root, clickables, lampLight, lampGlow, candleLight, candleFlame,
    fairyLights, fairyBulbs, screenLight, screenMaterial, setClock, views,
  }
}
