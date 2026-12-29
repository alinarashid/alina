/// <reference types="vite/client" />
// ─────────────────────────────────────────────────────────────
// room.ts
// Alina's real desk corner, at night, rebuilt out of simple shapes
// (boxes, cylinders, spheres): no 3D model files. Toy-like on purpose.
//
// Layout (seen from the doorway, like the photo):
//   back wall:   a cork board, a 3×3 polaroid grid, the white desk
//                (monitor, laptop, keyboard, mushroom lamp, candle, books,
//                pen cup, Pringles…), the green rolling cart, the chair
//   right wall:  the window with white blinds, fairy lights along the top
//                and down the corner
//
// Every clickable object is a THREE.Group with userData.item set to a
// key from items.ts. Units are roughly meters.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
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
  lilac: '#c9a6e8',
  pink: '#e86a9a',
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
// Soft, rounded "clay" shapes for the cozy little objects (lamp, mug, clock, turntable, armchair)
const soft = (w: number, h: number, d: number, radius: number, color: string, extra = {}) =>
  solid(new RoundedBoxGeometry(w, h, d, 4, radius), color, { roughness: 0.65, ...extra })
// A shape spun around the y axis from a side outline (like a pottery wheel)
const lathe = (points: [number, number][], color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  solid(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 32), color, { roughness: 0.6, ...extra })
// A soft tube along a path of points (lamp arms)
const tube = (points: [number, number, number][], radius: number, color: string) =>
  solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 20, radius, 12), color, { roughness: 0.6 })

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
  deskLampLight: THREE.PointLight
  deskLampGlow: THREE.MeshBasicMaterial
  toggleBlinds: () => void
  setRecordPlaying: (on: boolean) => void
  tick: (time: number, still: boolean, camera?: THREE.Camera) => void // little animations: tea steam, spinning record, sparkles, blinds
  // Where the camera goes to look at each item.
  views: Record<string, { position: THREE.Vector3; target: THREE.Vector3 }>
}

// Builds the room in steps: every `yield` is a tiny pause where the browser can
// draw a frame, so the rocket's landing stays smooth (see smooth.ts).
export function* buildRoom(): Generator<void, Room, void> {
  const root = new THREE.Group()
  const clickables: THREE.Group[] = []
  const add = (group: THREE.Group) => { clickables.push(group); root.add(group); return group }

  // ── Carpet, walls, ceiling ──────────────────────────────────
  // Soft, fuzzy wall-to-wall carpet (fiber texture from rug.ts)
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(ROOM.width, 0.1, ROOM.depth), fuzzyCarpet(COLORS.carpet))
  carpet.position.set(ROOM_CENTER_X, -0.05, 0)
  carpet.receiveShadow = true
  root.add(carpet)

  yield
  // The rug: Pakistani-style, under the chair, in front of the desk
  const rug = buildRug(2.6, 1.8)
  rug.position.set(2.75, 0, BACK_Z + 1.75)
  rug.rotation.y = 0.03
  root.add(rug)

  yield
  // The walls touch the inside of the TV exactly. This tells the graphics card to
  // draw the wall on top, or the two flicker through each other as tan squares.
  const onTop = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }
  const backWall = box(ROOM.width, ROOM.height, 0.1, COLORS.wall, onTop)
  backWall.position.set(ROOM_CENTER_X, ROOM.height / 2, BACK_Z - 0.05)
  root.add(backWall)

  const rightWall = box(0.1, ROOM.height, ROOM.depth, COLORS.wallSide, onTop)
  rightWall.position.set(RIGHT_X + 0.05, ROOM.height / 2, 0)
  root.add(rightWall)

  // The left wall closes the room (it's the inside of the TV's left side).
  const leftWall = box(0.1, ROOM.height, ROOM.depth, COLORS.wallSide, onTop)
  leftWall.position.set(LEFT_X - 0.05, ROOM.height / 2, 0)
  root.add(leftWall)

  const ceiling = box(ROOM.width, 0.1, ROOM.depth, COLORS.ceiling, onTop)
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

  yield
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
  // Blinds (clickable): white slats hanging from the headrail on two ladder
  // cords. Click to pull them up (they stack under the headrail) or let them down.
  const blinds = clickable('blinds')
  const railTop = win.y + win.height / 2 + 0.1         // top of the headrail, tight under the ceiling trim
  const headrail = box(0.08, 0.07, win.width + 0.08, '#f3f1ee', { roughness: 0.5 })
  headrail.position.set(RIGHT_X - 0.04, railTop - 0.035, win.z) // pressed right up against the wall
  blinds.add(headrail)
  for (const dz of [-1, 1]) { // little mounting brackets at the ends
    const bracket = box(0.04, 0.08, 0.025, '#e6e3de')
    bracket.position.set(RIGHT_X - 0.02, railTop - 0.035, win.z + dz * (win.width / 2 + 0.05))
    blinds.add(bracket)
  }
  const SLAT_GAP = 0.05                                  // spacing when they're down
  const STACK_GAP = 0.011                                // spacing when pulled up
  const slatCount = Math.floor((win.height - 0.04) / SLAT_GAP)
  const slats: THREE.Mesh[] = []
  for (let i = 0; i < slatCount; i++) {
    const slat = box(0.012, 0.052, win.width - 0.02, '#f6f4f1', { roughness: 0.55 })
    slat.position.set(RIGHT_X - 0.05, 0, win.z)
    blinds.add(slat)
    slats.push(slat)
  }
  const bottomRail = box(0.03, 0.025, win.width - 0.02, '#eeebe6', { roughness: 0.5 })
  bottomRail.position.set(RIGHT_X - 0.05, 0, win.z)
  blinds.add(bottomRail)
  // Ladder cords: two thin strings from the headrail down to the bottom rail
  const cords = [-0.4, 0.4].map((dz) => {
    const cord = box(0.004, 1, 0.004, '#dcd8d2')
    cord.position.set(RIGHT_X - 0.05, 0, win.z + dz * win.width)
    blinds.add(cord)
    return cord
  })
  // Pull cord with a little bead, hanging at the front end
  const pull = box(0.004, 1, 0.004, '#dcd8d2')
  pull.position.set(RIGHT_X - 0.075, 0, win.z + win.width / 2 - 0.06)
  blinds.add(pull)
  const bead = sphere(0.014, '#f2b8d4')
  bead.position.set(RIGHT_X - 0.075, 0, win.z + win.width / 2 - 0.06)
  blinds.add(bead)
  add(blinds)

  // open: 0 = down, 1 = pulled all the way up. Called every frame while moving.
  let blindsOpen = 0
  let blindsGoal = 0
  function layoutBlinds(open: number) {
    const top = railTop - 0.07                          // just under the headrail: no gap
    let y = top - 0.026
    slats.forEach((slat) => {
      slat.position.y = y
      slat.rotation.z = 0.25 + open * (Math.PI / 2 - 0.25) // tilted when down, lying flat when stacked
      y -= SLAT_GAP + (STACK_GAP - SLAT_GAP) * open
    })
    bottomRail.position.y = y - 0.005
    const cordLength = top - bottomRail.position.y
    cords.forEach((cord) => { cord.scale.y = cordLength; cord.position.y = top - cordLength / 2 })
    const pullLength = 0.55 + open * (win.height - 0.6)  // the pull cord gets longer as the blinds go up
    pull.scale.y = pullLength
    pull.position.y = top - pullLength / 2
    bead.position.y = top - pullLength
  }
  layoutBlinds(0)
  function toggleBlinds() { blindsGoal = blindsGoal ? 0 : 1 }
  const sill = box(0.18, 0.05, win.width + 0.25, '#ecebee')
  sill.position.set(RIGHT_X - 0.09, win.y - win.height / 2 - 0.04, win.z)
  root.add(sill)
  // A faint cool moonlight coming in through the blinds
  const moon = new THREE.PointLight('#8ea2ff', 0.8, 4, 2) // brighter when the blinds are up (see tick)
  moon.position.set(RIGHT_X - 0.4, win.y, win.z)
  root.add(moon)

  yield
  // ── Fairy lights (clickable): looped all the way around the ceiling in
  // soft swags (left wall → back wall → window wall), like a cute border.
  const fairy = clickable('lights')
  const fairyBulbs = new THREE.MeshBasicMaterial({ color: '#ffbf5a', toneMapped: false }) // warm, always glowing
  const bulbGeometry = new THREE.SphereGeometry(0.026, 12, 10)
  const wireMaterial = new THREE.MeshStandardMaterial({ color: '#6f7a5e', roughness: 0.6 })
  const STRING_Y = ROOM.height - 0.1
  const IN = 0.035 // how far off the wall the string hangs
  const FRONT_Z = ROOM.depth / 2 - 0.08
  // The corners the string runs through, in order
  const corners = [
    new THREE.Vector3(LEFT_X + IN, STRING_Y, FRONT_Z),
    new THREE.Vector3(LEFT_X + IN, STRING_Y, BACK_Z + IN),
    new THREE.Vector3(RIGHT_X - IN, STRING_Y, BACK_Z + IN),
    new THREE.Vector3(RIGHT_X - IN, STRING_Y, FRONT_Z),
  ]
  for (let c = 0; c < corners.length - 1; c++) {
    const from = corners[c], to = corners[c + 1]
    const spans = Math.max(1, Math.round(from.distanceTo(to) / 0.5)) // a hook about every half meter
    for (let sIndex = 0; sIndex < spans; sIndex++) {
      const points: THREE.Vector3[] = []
      for (let k = 0; k <= 10; k++) {
        const t = (sIndex + k / 10) / spans
        const point = from.clone().lerp(to, t)
        point.y -= Math.sin((k / 10) * Math.PI) * 0.1 // the droop between two hooks
        points.push(point)
      }
      fairy.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.004, 5), wireMaterial))
      for (const k of [2, 4, 6, 8]) {
        const bulb = new THREE.Mesh(bulbGeometry, fairyBulbs)
        bulb.position.copy(points[k])
        bulb.position.y -= 0.02 // bulbs hang just under the wire
        fairy.add(bulb)
      }
      const hook = sphere(0.012, '#d8d4cc')
      hook.position.copy(points[0])
      fairy.add(hook)
    }
  }
  // A few real lights along the string, so the walls glow warm
  const fairyLights: THREE.PointLight[] = []
  for (const [x, z] of [[LEFT_X + 0.6, BACK_Z + 0.6], [ROOM_CENTER_X + 0.6, BACK_Z + 0.5], [RIGHT_X - 0.6, BACK_Z + 1.8]]) {
    const light = new THREE.PointLight(COLORS.warmLight, 0.5, 3.5, 1.4)
    light.position.set(x, ROOM.height - 0.45, z)
    fairy.add(light)
    fairyLights.push(light)
  }
  add(fairy)

  // Real photos live in public/workspace/photos/ (small jpgs)
  const photoLoader = new THREE.TextureLoader()
  const PHOTO_DIR = import.meta.env.BASE_URL + 'workspace/photos/'
  function photoMaterial(file: string) {
    const texture = photoLoader.load(PHOTO_DIR + file + '.jpg')
    texture.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45 })
  }

  yield
  // ── Cork board (clickable): my "builder" board, with photos from demos,
  // hackathons and presentations pinned up, plus a couple of notes ──
  const corkBoard = clickable('board')
  const BOARD = { x: 1.0, y: 2.2, width: 1.5, height: 0.95 } // big enough for photos + notes
  const cork = new THREE.Mesh(
    new RoundedBoxGeometry(BOARD.width, BOARD.height, 0.03, 3, 0.01),
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTexture(512, 340, (ctx) => {
        ctx.fillStyle = '#c99a66' // cork: warm tan with darker and lighter specks
        ctx.fillRect(0, 0, 512, 340)
        for (let i = 0; i < 5000; i++) {
          const light = random() > 0.5
          ctx.fillStyle = light ? 'rgba(236,196,146,0.55)' : 'rgba(120,80,45,0.45)'
          ctx.fillRect(random() * 512, random() * 340, 1 + random() * 2.5, 1 + random() * 2)
        }
      }),
    }),
  )
  cork.position.set(BOARD.x, BOARD.y, BACK_Z + 0.02)
  corkBoard.add(cork)
  // Frame: four soft wooden bars
  const frameColor = '#e2c9a3'
  for (const [w, h, dx, dy] of [
    [BOARD.width + 0.08, 0.04, 0, BOARD.height / 2 + 0.02], [BOARD.width + 0.08, 0.04, 0, -BOARD.height / 2 - 0.02],
    [0.04, BOARD.height, -BOARD.width / 2 - 0.02, 0], [0.04, BOARD.height, BOARD.width / 2 + 0.02, 0],
  ]) {
    const bar = solid(new RoundedBoxGeometry(w, h, 0.05, 3, 0.015), frameColor, { roughness: 0.6 })
    bar.position.set(BOARD.x + dx, BOARD.y + dy, BACK_Z + 0.027)
    corkBoard.add(bar)
  }
  // Pinned photos: [file, width, height, x, y, tilt, pin color, white border?]
  const boardPhotos: [string, number, number, number, number, number, string, boolean][] = [
    ['shebuilds-strip', 0.12, 0.37, 0.36, 2.24, -0.04, '#f06a8f', false], // a photobooth strip has its own border
    ['hackathon', 0.27, 0.18, 0.62, 2.51, 0.03, '#7fb8f0', true],
    ['habibverse-demo', 0.27, 0.18, 0.62, 1.9, -0.03, '#f5c64e', true],
    ['presenting', 0.18, 0.21, 0.92, 2.49, -0.04, '#8fc98a', true],
    ['group', 0.27, 0.18, 0.95, 1.89, 0.025, '#c9a6e8', true],
  ]
  boardPhotos.forEach(([file, w, h, x, y, tilt, pinColor, border], i) => {
    const print = new THREE.Group()
    if (border) {
      const paper = box(w, h, 0.003, '#fbf8f3', { roughness: 0.6 })
      paper.castShadow = false
      print.add(paper)
    }
    const inset = border ? 0.014 : 0
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(w - inset * 2, h - inset * 2), photoMaterial(file))
    photo.position.z = 0.002
    print.add(photo)
    print.position.set(x, y, BACK_Z + 0.037 + i * 0.0006)
    print.rotation.z = tilt
    corkBoard.add(print)
    const pin = sphere(0.016, pinColor, { roughness: 0.3 })
    pin.position.set(x - Math.sin(tilt) * h * 0.42, y + Math.cos(tilt) * h * 0.42, BACK_Z + 0.052)
    corkBoard.add(pin)
  })
  yield
  // ── Scrapbook notes with little positive messages (all drawn in code) ──
  // Each note is one see-through canvas: torn or ruled paper plus its clip,
  // pin, stars, tape or gingham, drawn together so they sit flat on the cork.
  const PX = 1000 // canvas pixels per meter
  type Paper = 'torn-lined' | 'grid' | 'notepad' | 'envelope' | 'white-lined'
  type Extra = 'gold-clip' | 'pink-clip' | 'red-pin' | 'denim-stars' | 'silver-star' | 'gingham' | 'washi' | 'gold-star'
  const notes: { paper: Paper; w: number; h: number; x: number; y: number; tilt: number; lines: string[]; size?: number; extras: Extra[] }[] = [
    { paper: 'torn-lined', w: 0.27, h: 0.2, x: 1.26, y: 2.49, tilt: -0.04, lines: ['done is better', 'than perfect ♡'], extras: ['gold-clip', 'denim-stars'] },
    { paper: 'notepad', w: 0.2, h: 0.29, x: 1.58, y: 2.44, tilt: 0.04, lines: ['today:', '☑ show up', '☐ make something', '☐ drink my chai', '☐ be kind to me'], size: 15, extras: [] },
    { paper: 'grid', w: 0.21, h: 0.22, x: 1.23, y: 2.17, tilt: 0.03, lines: ['to learn:', '- shaders', '- rust?', '- everything'], size: 16, extras: ['red-pin'] },
    { paper: 'white-lined', w: 0.3, h: 0.11, x: 0.83, y: 2.2, tilt: -0.02, lines: ['proud of how far you’ve come'], size: 15, extras: ['washi'] },
    { paper: 'torn-lined', w: 0.24, h: 0.19, x: 1.6, y: 2.05, tilt: -0.05, lines: ['progress,', 'not perfection'], extras: ['pink-clip', 'silver-star'] },
    { paper: 'envelope', w: 0.26, h: 0.17, x: 1.27, y: 1.86, tilt: 0.04, lines: ['you got this ✿'], size: 20, extras: ['gold-star'] },
    { paper: 'torn-lined', w: 0.2, h: 0.15, x: 1.58, y: 1.83, tilt: 0.06, lines: ['breathe.', 'chai. code.'], extras: ['gingham', 'red-pin'] },
  ]
  // jagged torn edge along a line from (x1,y1) to (x2,y2)
  function tornEdge(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, rough: number) {
    const steps = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 7))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const nx = -(y2 - y1), ny = x2 - x1, len = Math.hypot(nx, ny) || 1
      const j = (random() - 0.5) * rough
      ctx.lineTo(x1 + (x2 - x1) * t + (nx / len) * j, y1 + (y2 - y1) * t + (ny / len) * j)
    }
  }
  function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, turn = 0) {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = turn + (i / 10) * Math.PI * 2 - Math.PI / 2
      const rr = i % 2 ? r * 0.48 : r
      ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
    }
    ctx.closePath()
  }
  function binderClip(ctx: CanvasRenderingContext2D, cx: number, top: number, w: number, colors: [string, string]) {
    const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0)
    g.addColorStop(0, colors[1]); g.addColorStop(0.5, colors[0]); g.addColorStop(1, colors[1])
    ctx.strokeStyle = colors[1]; ctx.lineWidth = 4
    ctx.beginPath(); ctx.ellipse(cx - w * 0.22, top + 6, w * 0.12, 14, 0, Math.PI, 0); ctx.stroke() // the two wire handles
    ctx.beginPath(); ctx.ellipse(cx + w * 0.22, top + 6, w * 0.12, 14, 0, Math.PI, 0); ctx.stroke()
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(cx - w * 0.38, top + 8); ctx.lineTo(cx + w * 0.38, top + 8); ctx.lineTo(cx + w / 2, top + 38); ctx.lineTo(cx - w / 2, top + 38); ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(cx - w * 0.4, top + 14, w * 0.8, 4)
  }
  function pushPin(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const g = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 15)
    g.addColorStop(0, '#ff8a8a'); g.addColorStop(1, '#b3202a')
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(x + 4, y + 5, 14, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill()
  }
  notes.forEach((note, n) => {
    const pad = 46 // room around the paper for clips and stars that stick out
    const pw = note.w * PX, ph = note.h * PX
    const texture = canvasTexture(Math.round(pw + pad * 2), Math.round(ph + pad * 2), (ctx) => {
      const x0 = pad, y0 = pad
      ctx.save()
      // soft shadow under the paper
      ctx.shadowColor = 'rgba(60,40,20,0.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3
      if (note.extras.includes('gingham')) { // a gingham scrap tucked behind
        ctx.save(); ctx.translate(x0 - 18, y0 + 20); ctx.rotate(-0.08)
        ctx.fillStyle = '#fbf3ef'; ctx.fillRect(0, 0, pw * 0.6, ph * 0.9)
        ctx.fillStyle = 'rgba(200,40,45,0.45)'
        for (let k = 0; k < pw * 0.6; k += 16) ctx.fillRect(k, 0, 8, ph * 0.9)
        for (let k = 0; k < ph * 0.9; k += 16) ctx.fillRect(0, k, pw * 0.6, 8)
        ctx.restore()
      }
      // the paper itself
      ctx.beginPath()
      if (note.paper === 'torn-lined' || note.paper === 'white-lined') {
        ctx.moveTo(x0, y0)
        tornEdge(ctx, x0, y0, x0 + pw, y0, note.paper === 'torn-lined' ? 7 : 3)
        tornEdge(ctx, x0 + pw, y0, x0 + pw, y0 + ph, 5)
        tornEdge(ctx, x0 + pw, y0 + ph, x0, y0 + ph, note.paper === 'torn-lined' ? 9 : 3)
        ctx.closePath()
      } else if (note.paper === 'grid') {
        ctx.roundRect(x0, y0, pw, ph, 18)
      } else if (note.paper === 'notepad') {
        ctx.roundRect(x0, y0, pw, ph, 14)
      } else { // envelope: kraft back with a cream card in front
        ctx.save(); ctx.fillStyle = '#c79f6e'
        ctx.beginPath(); ctx.moveTo(x0 + 10, y0 + ph * 0.25); ctx.lineTo(x0 + pw * 0.55, y0 - 22); ctx.lineTo(x0 + pw - 6, y0 + ph * 0.3); ctx.lineTo(x0 + pw - 6, y0 + ph - 6); ctx.lineTo(x0 + 10, y0 + ph - 6); ctx.closePath(); ctx.fill()
        ctx.restore()
        ctx.rect(x0 + 18, y0 + 18, pw - 36, ph - 30)
      }
      ctx.fillStyle = { 'torn-lined': '#efe6d2', 'white-lined': '#fbfbf8', grid: '#f2ebe0', notepad: '#fbe7b4', envelope: '#f3e8d2' }[note.paper]
      ctx.fill()
      ctx.restore()
      // ruled lines / grid
      ctx.save(); ctx.clip()
      if (note.paper === 'torn-lined' || note.paper === 'white-lined') {
        ctx.strokeStyle = note.paper === 'torn-lined' ? 'rgba(120,130,170,0.45)' : 'rgba(150,150,160,0.5)'; ctx.lineWidth = 1.5
        for (let ly = y0 + 34; ly < y0 + ph - 8; ly += 22) { ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x0 + pw, ly); ctx.stroke() }
        if (note.paper === 'torn-lined') {
          ctx.strokeStyle = 'rgba(200,90,90,0.5)'; ctx.beginPath(); ctx.moveTo(x0 + 34, y0); ctx.lineTo(x0 + 34, y0 + ph); ctx.stroke() // margin
          ctx.fillStyle = '#c9a77c' // binder holes show the cork through
          for (let hy = y0 + 30; hy < y0 + ph - 20; hy += 44) { ctx.beginPath(); ctx.arc(x0 + 15, hy, 5, 0, Math.PI * 2); ctx.fill() }
        }
      } else if (note.paper === 'grid') {
        ctx.strokeStyle = 'rgba(80,80,70,0.55)'; ctx.lineWidth = 2
        for (let gx = x0 + 24; gx < x0 + pw; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y0 + ph); ctx.stroke() }
        for (let gy = y0 + 24; gy < y0 + ph; gy += 34) { ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + pw, gy); ctx.stroke() }
      } else if (note.paper === 'notepad') {
        ctx.strokeStyle = 'rgba(210,170,90,0.55)'; ctx.lineWidth = 1.5
        for (let ly = y0 + 60; ly < y0 + ph - 10; ly += 26) { ctx.beginPath(); ctx.moveTo(x0 + 12, ly); ctx.lineTo(x0 + pw - 12, ly); ctx.stroke() }
      }
      ctx.restore()
      if (note.paper === 'notepad') { // ring hooks along the top
        ctx.strokeStyle = '#c99a52'; ctx.lineWidth = 6; ctx.lineCap = 'round'
        for (let k = 0; k < 4; k++) { const hx = x0 + pw * (0.17 + k * 0.22); ctx.beginPath(); ctx.arc(hx, y0 + 6, 11, Math.PI * 0.9, Math.PI * 2.4); ctx.stroke() }
      }
      // the message, handwritten
      const size = note.size ?? 18
      ctx.fillStyle = '#4a3a55'
      ctx.font = `${size}px "Homemade Apple", cursive`
      ctx.textAlign = note.paper === 'envelope' || note.paper === 'white-lined' ? 'center' : 'left'
      const textX = ctx.textAlign === 'center' ? x0 + pw / 2 : x0 + (note.paper === 'torn-lined' ? 44 : 18)
      const lineGap = note.paper === 'notepad' ? 26 : 22 * (size / 18) + 6
      const firstY = note.paper === 'notepad' ? y0 + 54 : note.paper === 'envelope' ? y0 + ph * 0.6 : note.paper === 'white-lined' ? y0 + ph * 0.62 : y0 + 30 + size
      note.lines.forEach((line, i) => ctx.fillText(line, textX, firstY + i * lineGap))
      // little extras
      for (const extra of note.extras) {
        if (extra === 'gold-clip') binderClip(ctx, x0 + pw * 0.6, y0 - 30, pw * 0.42, ['#f3d27a', '#b88a2e'])
        if (extra === 'pink-clip') binderClip(ctx, x0 + pw * 0.8, y0 - 30, pw * 0.3, ['#f2c3d8', '#c98aa8'])
        if (extra === 'red-pin') pushPin(ctx, x0 + pw * 0.5, y0 + 14)
        if (extra === 'washi') {
          ctx.fillStyle = 'rgba(143,201,138,0.75)'; ctx.save(); ctx.translate(x0 + 6, y0 + 4); ctx.rotate(-0.5); ctx.fillRect(-26, -10, 60, 22); ctx.restore()
          ctx.fillStyle = 'rgba(143,201,138,0.75)'; ctx.save(); ctx.translate(x0 + pw - 6, y0 + 4); ctx.rotate(0.5); ctx.fillRect(-34, -10, 60, 22); ctx.restore()
        }
        if (extra === 'denim-stars') {
          for (const [sx, sy, r, turn, c] of [[x0 - 8, y0 + 40, 26, -0.2, '#7d9cc4'], [x0 + pw - 8, y0 + ph - 26, 34, 0.3, '#4f6f9e']] as const) {
            star(ctx, sx, sy, r, turn); ctx.fillStyle = c; ctx.fill()
            ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2
            star(ctx, sx, sy, r * 0.8, turn); ctx.stroke(); ctx.restore()
          }
        }
        if (extra === 'silver-star' || extra === 'gold-star') {
          const [sx, sy] = extra === 'silver-star' ? [x0 + 8, y0 + ph - 10] : [x0 + pw - 16, y0 + 10]
          const g = ctx.createRadialGradient(sx - 6, sy - 8, 2, sx, sy, 26)
          if (extra === 'silver-star') { g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c7ccd6'); g.addColorStop(1, '#7e8594') }
          else { g.addColorStop(0, '#fff3b8'); g.addColorStop(0.5, '#f2c64e'); g.addColorStop(1, '#b88a2e') }
          ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = extra === 'silver-star' ? '#aab0bc' : '#d9a93a'
          star(ctx, sx, sy, 24, 0.2); ctx.stroke(); ctx.fillStyle = g; ctx.fill() // the thick stroke rounds the points: a puffy sticker
        }
      }
    })
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(note.w + (pad * 2) / PX, note.h + (pad * 2) / PX),
      new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.85, alphaTest: 0.02 }),
    )
    mesh.position.set(note.x, note.y, BACK_Z + 0.037 + (n + 6) * 0.0006)
    mesh.rotation.z = note.tilt
    corkBoard.add(mesh)
  })
  add(corkBoard)

  yield
  // ── Photo wall (clickable): real photos printed as instax-style polaroids
  // — travel, my cat, food, and two of my projects on screen. The photos
  // themselves have an instax film look baked in (soft, faded, a little grain).
  const polaroids = clickable('polaroids')
  // [file, 'P'ortrait or 'L'andscape, x, y, tilt]
  const photoWall: [string, 'P' | 'L', number, number, number][] = [
    ['golden-gate', 'L', 1.93, 2.48, -0.04],
    ['mountain', 'P', 2.16, 2.46, 0.03],
    ['cat', 'L', 2.39, 2.49, -0.02],
    ['toasty-code', 'P', 2.62, 2.47, 0.04],
    ['budget-app', 'P', 2.02, 2.17, -0.03],
    ['plane', 'P', 2.22, 2.16, 0.02],
    ['pizza', 'P', 2.42, 2.18, -0.04],
    ['cat-upside-down', 'P', 2.63, 2.17, 0.03],
  ]
  const photoViews: Room['views'] = {} // filled in below: one camera spot per photo
  photoWall.forEach(([file, shape, x, y, tilt], i) => {
    const print = clickable('photo:' + file) // each print opens on its own, with a caption (items.ts)
    const [cardW, cardH, photoW, photoH, photoY] = shape === 'P'
      ? [0.15, 0.2, 0.12, 0.14, 0.02]    // tall instax: wider white strip at the bottom
      : [0.21, 0.165, 0.18, 0.12, 0.012] // wide instax
    const card = box(cardW, cardH, 0.004, '#f7f5f1', { roughness: 0.6 })
    card.castShadow = false
    print.add(card)
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(photoW, photoH), photoMaterial(file))
    photo.position.set(0, photoY, 0.0025)
    print.add(photo)
    print.position.set(x, y, BACK_Z + 0.004 + i * 0.0004) // a hair apart so overlaps don't flicker
    print.rotation.z = tilt
    polaroids.add(print)
    photoViews['photo:' + file] = {
      position: new THREE.Vector3(x - 0.05, y + 0.02, BACK_Z + 0.75),
      target: new THREE.Vector3(x, y, BACK_Z),
    }
  })
  // a little washi tape strip on a couple of them
  for (const [x, y, tilt] of [[1.9, 2.57, 0.3], [2.62, 2.58, -0.25], [2.22, 2.27, 0.2]]) {
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.02), new THREE.MeshStandardMaterial({ color: '#f6c6d8', transparent: true, opacity: 0.85, roughness: 0.7 }))
    tape.position.set(x, y, BACK_Z + 0.009)
    tape.rotation.z = tilt
    polaroids.add(tape)
  }
  add(polaroids)

  yield
  // ── Wall decor: framed prints and a real-month calendar (our own drawings) ──
  // A canvas picture behind glass in a thin frame, hung on a wall.
  function framedPrint(w: number, h: number, frameColor: string, draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void) {
    const group = new THREE.Group()
    const frame = soft(w + 0.04, h + 0.04, 0.025, 0.008, frameColor, { roughness: 0.5 })
    group.add(frame)
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ roughness: 0.35, map: canvasTexture(Math.round(w * 1400), Math.round(h * 1400), (ctx) => draw(ctx, ctx.canvas.width, ctx.canvas.height)) }),
    )
    art.position.z = 0.0135
    group.add(art)
    return group
  }

  // "good things happen here": pink with a dotted sage border, above the monitor
  const goodThings = framedPrint(0.44, 0.32, '#f3ede4', (ctx, cw, ch) => {
    ctx.fillStyle = '#fbeee6'; ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#f4b8c4'
    ctx.beginPath(); ctx.roundRect(cw * 0.09, ch * 0.12, cw * 0.82, ch * 0.76, 26); ctx.fill()
    ctx.fillStyle = '#8fa88a' // little dots all the way round
    for (let i = 0; i < 26; i++) {
      const t = i / 26
      for (const [x, y] of [[cw * (0.05 + t * 0.9), ch * 0.05], [cw * (0.05 + t * 0.9), ch * 0.95]]) { ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill() }
      if (i < 18) for (const [x, y] of [[cw * 0.035, ch * (0.1 + (i / 18) * 0.8)], [cw * 0.965, ch * (0.1 + (i / 18) * 0.8)]]) { ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill() }
    }
    ctx.fillStyle = '#d9412f'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `${ch * 0.17}px Pacifico, cursive`
    ctx.fillText('good things', cw / 2, ch * 0.4)
    ctx.fillText('happen here', cw / 2, ch * 0.62)
    ctx.font = `${ch * 0.09}px sans-serif`
    ctx.fillText('♡', cw * 0.83, ch * 0.78)
  })
  goodThings.position.set(3.62, 2.3, BACK_Z + 0.015)
  goodThings.rotation.z = -0.015
  add(goodThings)

  // Gratitude print: sage with a cream arch, on the wall above the armchair
  const grateful = framedPrint(0.3, 0.42, '#e2c9a3', (ctx, cw, ch) => {
    for (let x = 0; x < cw; x += 16) { ctx.fillStyle = (x / 16) % 2 ? '#eef0ea' : '#dfe6dc'; ctx.fillRect(x, 0, 16, ch) } // soft stripes
    ctx.fillStyle = '#9db592' // an arch window shape
    ctx.beginPath()
    ctx.moveTo(cw * 0.14, ch * 0.88); ctx.lineTo(cw * 0.14, ch * 0.42)
    ctx.arc(cw / 2, ch * 0.42, cw * 0.36, Math.PI, 0); ctx.lineTo(cw * 0.86, ch * 0.88); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#fbe9ec'
    ctx.beginPath()
    ctx.moveTo(cw * 0.2, ch * 0.84); ctx.lineTo(cw * 0.2, ch * 0.43)
    ctx.arc(cw / 2, ch * 0.43, cw * 0.3, Math.PI, 0); ctx.lineTo(cw * 0.8, ch * 0.84); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#c8473a'
    ctx.textAlign = 'center'
    ctx.font = `${cw * 0.072}px "Homemade Apple", cursive`
    ;['grateful for', 'small things,', 'big things,', '& everything', 'in between.'].forEach((line, i) => ctx.fillText(line, cw / 2, ch * (0.36 + i * 0.1)))
  })
  grateful.rotation.y = Math.PI / 2 // facing into the room from the left wall
  grateful.position.set(LEFT_X + 0.015, 1.5, 0.55)
  add(grateful)

  // Hanging calendar: a cute picture on top, this month's days below, today circled.
  // drawCalendar paints the page for a given day; tick() calls it again when the date changes
  let now = new Date()
  const drawCalendar = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#fbf6ee'; ctx.fillRect(0, 0, 420, 600)
    // the picture: a steaming chai cup and a little flower sprig on pink stripes
    for (let x = 0; x < 420; x += 28) { ctx.fillStyle = (x / 28) % 2 ? '#f8d7df' : '#fbe9ec'; ctx.fillRect(x, 24, 28, 236) }
    ctx.fillStyle = '#f1ddb8'
    ctx.beginPath(); ctx.roundRect(130, 120, 130, 110, [0, 0, 40, 40]); ctx.fill()
    ctx.lineWidth = 14; ctx.strokeStyle = '#f1ddb8'
    ctx.beginPath(); ctx.arc(268, 170, 26, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    ctx.fillStyle = '#b07a4f'; ctx.beginPath(); ctx.ellipse(195, 124, 60, 10, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    for (const x of [170, 200, 230]) { ctx.beginPath(); ctx.moveTo(x, 104); ctx.bezierCurveTo(x - 14, 84, x + 14, 70, x, 50); ctx.stroke() }
    ctx.fillStyle = '#e8634f'; ctx.font = '34px sans-serif'; ctx.fillText('♡', 300, 92)
    ctx.strokeStyle = '#6fa05e'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(70, 235); ctx.quadraticCurveTo(76, 170, 96, 130); ctx.stroke()
    for (const [x, y, c] of [[96, 126, '#f5c64e'], [78, 160, '#f2a3c8'], [86, 196, '#7aa7ff']] as const) {
      ctx.fillStyle = c; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 0, Math.PI * 2); ctx.fill() }
    }
    // month name + the grid of days (Monday first)
    const monthName = now.toLocaleString('en-US', { month: 'long' }).toUpperCase()
    ctx.fillStyle = '#d9412f'; ctx.font = '700 34px "Inter Tight", system-ui, sans-serif'; ctx.textAlign = 'left'
    ctx.fillText(monthName, 28, 312)
    ctx.textAlign = 'right'; ctx.fillText(String(now.getFullYear()), 392, 312)
    ctx.textAlign = 'center'; ctx.font = '700 18px "Inter Tight", system-ui, sans-serif'; ctx.fillStyle = '#8a6f74'
    ;['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => ctx.fillText(d, 50 + i * 53, 352))
    const firstDay = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    ctx.font = '600 20px "Inter Tight", system-ui, sans-serif'
    for (let day = 1; day <= daysInMonth; day++) {
      const cell = firstDay + day - 1
      const x = 50 + (cell % 7) * 53, y = 392 + Math.floor(cell / 7) * 40
      if (day === now.getDate()) { // today, circled in red pen
        ctx.strokeStyle = '#d9412f'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.ellipse(x, y - 7, 21, 17, -0.2, 0, Math.PI * 2); ctx.stroke()
      }
      ctx.fillStyle = '#4a3a3f'
      ctx.fillText(String(day), x, y)
    }
  }
  const calendarTexture = canvasTexture(420, 600, drawCalendar)
  let calendarDay = now.toDateString()
  function refreshCalendar() {
    const today = new Date()
    if (today.toDateString() === calendarDay) return // same day: nothing to redraw
    now = today
    calendarDay = today.toDateString()
    const ctx = (calendarTexture.image as HTMLCanvasElement).getContext('2d')!
    ctx.clearRect(0, 0, 420, 600)
    drawCalendar(ctx)
    calendarTexture.needsUpdate = true
  }
  const calendar = new THREE.Group()
  const calendarPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), new THREE.MeshStandardMaterial({ map: calendarTexture, roughness: 0.8 }))
  calendar.add(calendarPaper)
  for (let k = 0; k < 9; k++) { // the wire binding along the top
    const loop = solid(new THREE.TorusGeometry(0.008, 0.0016, 6, 12), '#b9bcc4', { metalness: 0.6, roughness: 0.3 })
    loop.position.set(-0.1 + k * 0.025, 0.2, 0.002)
    loop.rotation.y = Math.PI / 2
    calendar.add(loop)
  }
  const nail = sphere(0.008, '#d8d4cc')
  nail.position.set(0, 0.235, 0.004)
  calendar.add(nail)
  for (const side of [-1, 1]) { // the little string from the binding up to the nail
    const string = box(0.0015, 0.05, 0.0015, '#d9cfc4')
    string.position.set(side * 0.025, 0.215, 0.004)
    string.rotation.z = side * 0.9
    calendar.add(string)
  }
  calendar.position.set(3.0, 2.28, BACK_Z + 0.006)
  calendar.rotation.z = 0.02
  add(calendar)

  yield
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

  yield
  // ── Soft dark-brown tech: curved monitor, compact keyboard, laptop ──
  const TECH = '#3b302b'        // warm dark brown body
  const KEY_LIGHT = '#d9cfc4'   // beige keys
  const KEY_DARK = '#a59789'    // taupe modifier keys

  // Curved monitor (clickable): shows the site's homepage; clicking it
  // takes you back to the website (see main.ts).
  const monitor = clickable('monitor')
  const homepage = canvasTexture(1024, 440, (ctx) => {
    // Transparent canvas: only the words. The shader paints the oil slick under them.
    ctx.fillStyle = '#f3efe6'
    ctx.font = '700 15px "Inter Tight", system-ui, sans-serif'
    ctx.fillText('SOFTWARE ENGINEER & CREATIVE TECHNOLOGIST', 34, 44)
    ctx.fillText('BUILDING THINGS YOU CAN PLAY WITH.', 34, 64)
    ctx.textAlign = 'right'
    ctx.fillText('GITHUB   LINKEDIN   MEDIUM   EMAIL', 990, 44)
    ctx.fillText('SEE THE WORK', 990, 410)
    ctx.fillRect(990 - ctx.measureText('SEE THE WORK').width, 415, ctx.measureText('SEE THE WORK').width, 2)
    ctx.textAlign = 'left'
    ctx.font = '900 30px "Inter Tight", system-ui, sans-serif'
    ctx.fillText('ALINA', 34, 412)
    ctx.textAlign = 'center'
    ctx.globalAlpha = 0.7
    ctx.font = '500 14px "Inter Tight", system-ui, sans-serif'
    ctx.fillText('(SCROLL)', 512, 410)
    ctx.globalAlpha = 1
    ctx.font = '96px "Homemade Apple", cursive' // the big handwritten name in the middle
    ctx.fillText('Alina', 512, 250)
  })
  homepage.wrapS = THREE.RepeatWrapping
  const screenMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, // the curved screen is seen from its inside
    uniforms: { uTime: { value: 0 }, uWords: { value: homepage } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform sampler2D uWords;
      // The homepage: slow swirling rainbow bands on near-black (the oil hero) + its text.
      void main() {
        vec2 p = vUv * vec2(4.0, 2.0);
        float t = uTime * 0.15;
        float swirl = sin(p.x * 1.7 + sin(p.y * 2.3 + t) * 1.5 + t) + sin(p.y * 1.3 - t * 0.7);
        vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (swirl * 0.35 + vec3(0.0, 0.33, 0.67)));
        float film = smoothstep(0.2, 1.0, abs(sin(swirl * 2.0)));
        vec3 color = mix(vec3(0.04, 0.04, 0.05), rainbow * 0.6, film * 0.55);
        vec4 words = texture2D(uWords, vec2(1.0 - vUv.x, vUv.y)); // seen from inside the curve, so flip
        gl_FragColor = vec4(mix(color, words.rgb, words.a), 1.0);
      }
    `,
  })
  const curve = 0.5                   // how much of a circle (radians) the screen wraps
  const radius = 1.0 / curve
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.5, 40, 1, true, Math.PI - curve / 2, curve),
    screenMaterial,
  )
  screen.position.z = radius - 0.02
  monitor.add(screen)
  // Bezel: a thick, soft-edged curved slab behind the screen (an arc shape, extruded upward)
  const arc = new THREE.Shape()
  const span = curve / 2 + 0.002, inner = radius + 0.012, outer = radius + 0.032 // a slim body, only a thin border shows
  for (let k = 0; k <= 30; k++) {
    const a = Math.PI - span + (2 * span * k) / 30
    k === 0 ? arc.moveTo(inner * Math.sin(a), -inner * Math.cos(a)) : arc.lineTo(inner * Math.sin(a), -inner * Math.cos(a))
  }
  for (let k = 30; k >= 0; k--) {
    const a = Math.PI - span + (2 * span * k) / 30
    arc.lineTo(outer * Math.sin(a), -outer * Math.cos(a))
  }
  const bezelGeometry = new THREE.ExtrudeGeometry(arc, { depth: 0.5, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 4, curveSegments: 4 })
  bezelGeometry.rotateX(-Math.PI / 2)
  const bezel = solid(bezelGeometry, TECH, { roughness: 0.55 })
  bezel.position.set(0, -0.25, radius - 0.02)
  monitor.add(bezel)
  const neck = soft(0.12, 0.3, 0.02, 0.009, TECH, { roughness: 0.5 })
  neck.position.set(0, -0.36, -0.07)
  neck.rotation.x = -0.12
  monitor.add(neck)
  const stand = soft(0.34, 0.016, 0.2, 0.008, TECH, { roughness: 0.5 })
  stand.position.set(0, -0.502, -0.04)
  monitor.add(stand)
  monitor.position.set(3.62, onDesk + 0.51, BACK_Z + 0.2)
  monitor.rotation.y = -0.08
  const screenLight = new THREE.PointLight('#c9b8ff', 1.0, 2.2, 2)
  screenLight.position.set(0, 0, 0.35)
  monitor.add(screenLight)
  add(monitor)

  // Rows of soft keys, drawn as one "instanced" mesh per color (fast), with
  // their letters printed on a see-through sheet lying on top of the keys.
  // Returns the group plus its width and depth, so the case can fit around it.
  function keyRows(rows: number[][], labels: string[][], keySize: number, gap: number, dark: (row: number, col: number, count: number) => boolean) {
    const light: THREE.Matrix4[] = [], darkKeys: THREE.Matrix4[] = []
    const width = Math.max(...rows.map((row) => row.reduce((sum, w) => sum + w * keySize + gap, -gap)))
    const depth = rows.length * (keySize + gap) - gap
    const keyHeight = keySize * 0.35 // low-profile keys
    const PX = 2400 // canvas pixels per meter for the legends
    const legends = document.createElement('canvas')
    legends.width = Math.ceil(width * PX)
    legends.height = Math.ceil(depth * PX)
    const ctx = legends.getContext('2d')!
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    rows.forEach((row, r) => {
      let x = -width / 2
      const z = -depth / 2 + keySize / 2 + r * (keySize + gap)
      row.forEach((w, c) => {
        const keyWidth = w * keySize + (w - 1) * gap
        const matrix = new THREE.Matrix4().compose(
          new THREE.Vector3(x + keyWidth / 2, 0, z),
          new THREE.Quaternion(),
          new THREE.Vector3(keyWidth / keySize, 1, 1),
        )
        const isDark = dark(r, c, row.length)
        ;(isDark ? darkKeys : light).push(matrix)
        const label = labels[r]?.[c] ?? ''
        if (label) {
          ctx.fillStyle = isDark ? '#f3ece4' : '#5a4a40'
          ctx.font = `600 ${label.length > 2 ? 15 : 22}px "Inter Tight", system-ui, sans-serif`
          ctx.fillText(label, (x + keyWidth / 2 + width / 2) * PX, (z + depth / 2) * PX)
        }
        x += keyWidth + gap
      })
    })
    const group = new THREE.Group()
    const geometry = new RoundedBoxGeometry(keySize, keyHeight, keySize, 2, keySize * 0.22)
    for (const [list, color] of [[light, KEY_LIGHT], [darkKeys, KEY_DARK]] as const) {
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), list.length)
      list.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.castShadow = true
      group.add(mesh)
    }
    const legendTexture = new THREE.CanvasTexture(legends)
    legendTexture.colorSpace = THREE.SRGBColorSpace
    legendTexture.anisotropy = 4
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ map: legendTexture, transparent: true, roughness: 0.6, depthWrite: false }))
    sheet.rotation.x = -Math.PI / 2
    sheet.position.y = keyHeight / 2 + 0.0004
    group.add(sheet)
    return { group, width, depth }
  }
  // A compact 75% layout: widths in "keys" (1 = a normal key)
  const layout = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, 1],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1, 1],
    [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
  ]
  const labels = [
    ['esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'del', 'home'],
    ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\', 'pgup'],
    ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return', 'pgdn'],
    ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift', '↑', 'end'],
    ['ctrl', 'opt', 'cmd', '', 'cmd', 'fn', 'ctrl', '←', '↓', '→'],
  ]
  const modifier = (r: number, c: number, count: number) =>
    c === 0 || c >= count - (r === 4 ? 6 : 1) || (r === 0 && c === count - 2) || (r === 4 && c < 3)

  // Keyboard
  const keyboard = new THREE.Group()
  const keyboardKeys = keyRows(layout, labels, 0.026, 0.004, modifier)
  const keyboardCase = soft(keyboardKeys.width + 0.024, 0.02, keyboardKeys.depth + 0.024, 0.008, TECH, { roughness: 0.5 }) // keys + a thin rim all round
  keyboardCase.position.y = 0.01
  keyboard.add(keyboardCase)
  keyboardKeys.group.position.y = 0.02 + 0.003 // just sitting on the case
  keyboard.add(keyboardKeys.group)
  keyboard.position.set(3.6, onDesk, deskZ + 0.0)
  keyboard.rotation.x = 0.03 // a gentle typing tilt
  root.add(keyboard)
  // Mouse: a soft dome with two buttons (split down the middle) and a scroll wheel
  const mouse = new THREE.Group()
  const mouseShape = new THREE.SphereGeometry(0.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2) // top half of a ball
  // The button lines are drawn onto the shell: one down the middle of the front
  // (between left and right click) and one across where the buttons end.
  // (u = around the mouse, 0.75 is the front; v = from the top down to the edge)
  const mouseSkin = canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = '#3b302b'
    ctx.fillRect(0, 0, 256, 128)
    ctx.strokeStyle = '#1c1512'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(192, 34); ctx.lineTo(192, 128); ctx.stroke()   // middle seam
    ctx.beginPath(); ctx.moveTo(128, 34); ctx.lineTo(256, 34); ctx.stroke()    // end of the buttons
  })
  const mouseBody = solid(mouseShape, '#ffffff', { roughness: 0.6, map: mouseSkin })
  mouseBody.scale.set(0.62, 0.42, 1.05)
  mouse.add(mouseBody)
  const mouseBase = cylinder(0.05, 0.05, 0.004, '#2a221e', 32)
  mouseBase.scale.set(0.62, 1, 1.05)
  mouseBase.position.y = 0.002
  mouse.add(mouseBase)
  const wheel = cylinder(0.0055, 0.0055, 0.004, '#d9cfc4', 16, { roughness: 0.5 })
  wheel.rotation.z = Math.PI / 2 // rolls front to back
  wheel.position.set(0, 0.0185, -0.014)
  mouse.add(wheel)
  mouse.position.set(4.0, onDesk, deskZ + 0.12)
  mouse.rotation.y = -0.12
  root.add(mouse)

  yield
  // ── Laptop (clickable): open, showing a terminal ────────────
  const laptop = clickable('laptop')
  const base = soft(0.46, 0.013, 0.32, 0.006, TECH, { roughness: 0.5 })
  base.position.y = 0.0065
  laptop.add(base)
  const laptopKeys = keyRows(
    layout.slice(0, 4).concat([[1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25]]),
    labels.slice(0, 4).concat([['fn', 'ctrl', 'opt', '', 'cmd', 'opt', '←']]),
    0.02, 0.003, modifier,
  )
  laptopKeys.group.position.set(0, 0.013 + 0.0005, -0.055) // fits inside the base
  laptop.add(laptopKeys.group)
  const trackpad = soft(0.15, 0.004, 0.08, 0.003, '#4a3d37', { roughness: 0.4 })
  trackpad.position.set(0, 0.0135, 0.105)
  laptop.add(trackpad)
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
  const lidBack = soft(0.46, 0.3, 0.009, 0.006, TECH, { roughness: 0.5 }) // slim lid, thin bezel
  lidBack.position.y = 0.15
  lid.add(lidBack)
  const laptopScreen = glow(new THREE.PlaneGeometry(0.43, 0.27), '#ffffff')
  ;(laptopScreen.material as THREE.MeshBasicMaterial).map = screenTexture
  laptopScreen.position.set(0, 0.152, 0.005)
  lid.add(laptopScreen)
  lid.position.set(0, 0.012, -0.158)
  lid.rotation.x = -0.28
  laptop.add(lid)
  laptop.position.set(2.82, onDesk, deskZ + 0.13) // left of the monitor, clear of it
  laptop.rotation.y = 0.2
  add(laptop)

  yield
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

  // Pink flower coaster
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

  yield
  // ── Tea (clickable): a soft cream mug of chai on the flower coaster, steaming ──
  const tea = clickable('tea')
  const mug = lathe([[0, 0], [0.05, 0], [0.057, 0.01], [0.058, 0.1], [0.054, 0.108], [0.047, 0.106], [0.046, 0.095], [0.045, 0.012], [0, 0.012]], '#f1ddb8', { side: THREE.DoubleSide })
  tea.add(mug)
  const chai = cylinder(0.046, 0.046, 0.004, '#b07a4f', 24, { roughness: 0.25 })
  chai.position.y = 0.088
  tea.add(chai)
  const handle = solid(new THREE.TorusGeometry(0.03, 0.011, 10, 20, Math.PI), '#f1ddb8', { roughness: 0.6 })
  handle.rotation.z = -Math.PI / 2
  handle.position.set(0.055, 0.055, 0)
  tea.add(handle)
  // Steam: three soft, wavy wisps rising out of the mug. Each wisp is a thin
  // see-through strip; a shader bends it and fades its ends, and it turns
  // to face the camera every frame (see tick).
  const steamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv; vSeed = aSeed;
        vec3 p = position;
        // sway more the higher it goes, like warm air
        p.x += sin(uv.y * 5.0 - uTime * 1.6 + aSeed * 6.0) * 0.018 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float center = 0.5 + sin(vUv.y * 7.0 - uTime * 2.0 + vSeed * 4.0) * 0.12;
        float width = mix(0.08, 0.28, vUv.y);                        // thin at the cup, wider as it rises
        float wisp = smoothstep(width, 0.0, abs(vUv.x - center));
        float fade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.45, vUv.y); // soft at both ends
        float flicker = 0.75 + 0.25 * sin(uTime * 1.3 + vSeed * 10.0 + vUv.y * 3.0);
        gl_FragColor = vec4(1.0, 1.0, 1.0, wisp * fade * flicker * 0.65);
      }
    `,
  })
  const steam = new THREE.Group()
  ;[[-0.012, 0.0], [0.014, 0.4], [0.0, 0.8]].forEach(([dx, seed]) => {
    const geometry = new THREE.PlaneGeometry(0.06, 0.2, 1, 16)
    geometry.translate(dx, 0.1, 0)
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Array(geometry.attributes.position.count).fill(seed), 1))
    steam.add(new THREE.Mesh(geometry, steamMaterial))
  })
  steam.position.y = 0.1
  tea.add(steam)
  tea.position.set(2.45, onDesk + 0.009, deskZ + 0.22)
  tea.rotation.y = 0.6
  add(tea)

  yield
  // ── Pink desk lamp (clickable): a second, bendy lamp, switches on and off ──
  const deskLamp = clickable('desklamp')
  const LAMP_PINK = '#f2a3a8'
  const lampFoot = lathe([[0, 0], [0.095, 0], [0.105, 0.012], [0.105, 0.03], [0.095, 0.045], [0, 0.045]], LAMP_PINK)
  deskLamp.add(lampFoot)
  const footKnob = cylinder(0.014, 0.016, 0.03, LAMP_PINK, 14)
  footKnob.position.set(0.05, 0.055, 0.045)
  deskLamp.add(footKnob)
  deskLamp.add(tube([[0, 0.04, 0], [0.01, 0.15, 0], [0.04, 0.3, 0]], 0.014, LAMP_PINK)) // lower arm, a gentle curve
  const elbow = cylinder(0.03, 0.03, 0.04, LAMP_PINK, 20)
  elbow.rotation.x = Math.PI / 2
  elbow.position.set(0.04, 0.3, 0)
  deskLamp.add(elbow)
  const elbowCap = cylinder(0.018, 0.018, 0.045, '#f6bcc0', 16)
  elbowCap.rotation.x = Math.PI / 2
  elbowCap.position.set(0.04, 0.3, 0)
  deskLamp.add(elbowCap)
  deskLamp.add(tube([[0.04, 0.3, 0], [-0.05, 0.37, 0], [-0.12, 0.41, 0]], 0.012, LAMP_PINK)) // upper arm
  // The shade: a rounded bell, hanging from its top and tipped toward the desk
  const shade = new THREE.Group()
  const bell = lathe([[0.1, -0.2], [0.098, -0.18], [0.085, -0.14], [0.066, -0.1], [0.05, -0.07], [0.048, -0.03], [0.04, -0.008], [0, 0]], LAMP_PINK, { side: THREE.DoubleSide })
  shade.add(bell)
  const rim = solid(new THREE.TorusGeometry(0.098, 0.008, 8, 32), LAMP_PINK)
  rim.rotation.x = Math.PI / 2
  rim.position.y = -0.2
  shade.add(rim)
  const deskLampGlow = new THREE.MeshBasicMaterial({ color: '#ffe9a8' })
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), deskLampGlow)
  bulb.position.y = -0.15
  shade.add(bulb)
  const deskLampLight = new THREE.PointLight('#ffc98a', 3, 2.2, 1.8)
  deskLampLight.position.y = -0.2
  shade.add(deskLampLight)
  shade.position.set(-0.12, 0.43, 0)
  shade.rotation.z = -0.75 // opening points down and to the left, toward the books and the candle
  deskLamp.add(shade)
  deskLamp.position.set(1.9, onDesk, BACK_Z + 0.17) // left end of the desk
  deskLamp.rotation.y = 2.0 // shade faces the front of the desk, clear of the books
  add(deskLamp)

  // Pink pen cup with pens, little white card holder (back of the desk, by the laptop)
  const penCup = new THREE.Group()
  const cupBody = lathe([[0, 0], [0.042, 0], [0.046, 0.006], [0.046, 0.11], [0.042, 0.115], [0.038, 0.11], [0.038, 0.008], [0, 0.008]], COLORS.pink, { side: THREE.DoubleSide })
  penCup.add(cupBody)
  // Pens and pencils standing in the cup, each leaning outward a little, like a bouquet
  ;['#c6f36b', '#1c1c20', '#7aa7ff', '#f5c96b', '#f06a8f', '#ffffff', '#c9a6e8'].forEach((color, i, all) => {
    const angle = (i / all.length) * Math.PI * 2
    const lean = 0.08 + (i % 3) * 0.05 // small enough to stay inside the cup's walls
    const length = 0.15 + (i % 2) * 0.03
    const pen = new THREE.Group()
    const shaft = cylinder(0.006, 0.006, length, color, 8, { roughness: 0.5 })
    shaft.position.y = length / 2
    pen.add(shaft)
    const tip = cylinder(0.0065, 0.0065, 0.012, i % 2 ? '#2a2a2e' : '#f3e1c6', 8)
    tip.position.y = length + 0.006
    pen.add(tip)
    pen.position.set(Math.cos(angle) * 0.012, 0.009, Math.sin(angle) * 0.012) // feet near the middle...
    pen.rotation.set(Math.sin(angle) * lean, 0, -Math.cos(angle) * lean)    // ...tops tipped outward
    penCup.add(pen)
  })
  penCup.position.set(2.66, onDesk, BACK_Z + 0.14)
  root.add(penCup)
  const holder = new THREE.Group()
  holder.add(lathe([[0, 0], [0.036, 0], [0.04, 0.006], [0.04, 0.09], [0.036, 0.095], [0.032, 0.09], [0.032, 0.008], [0, 0.008]], '#f4efe8', { side: THREE.DoubleSide }))
  // a few things standing in it: two paintbrushes and a little ruler
  ;[['#c9a27a', 0.16, 0.1, 0.3], ['#e8634f', 0.14, -0.12, 1.8]].forEach(([color, length, lean, turn]) => {
    const brush = new THREE.Group()
    const handle = cylinder(0.005, 0.0035, length as number, color as string, 8)
    handle.position.y = (length as number) / 2
    brush.add(handle)
    const ferrule = cylinder(0.0045, 0.0045, 0.014, '#c9ccd2', 8, { metalness: 0.6, roughness: 0.3 })
    ferrule.position.y = (length as number) + 0.007
    brush.add(ferrule)
    const bristles = cylinder(0.004, 0.0015, 0.016, '#2a221e', 8)
    bristles.position.y = (length as number) + 0.022
    brush.add(bristles)
    brush.position.set(Math.cos(turn as number) * 0.01, 0.008, Math.sin(turn as number) * 0.01)
    brush.rotation.set(Math.sin(turn as number) * (lean as number), 0, -Math.cos(turn as number) * (lean as number))
    holder.add(brush)
  })
  const ruler = soft(0.022, 0.15, 0.003, 0.001, '#f5c96b', { roughness: 0.5 })
  ruler.position.set(-0.008, 0.08, 0.008)
  ruler.rotation.z = 0.12
  holder.add(ruler)
  holder.position.set(2.78, onDesk, BACK_Z + 0.12)
  root.add(holder)

  yield
  // ── Books (clickable): standing in a neat row against the wall, spines out,
  // held up by a bookend. (Spine labels come later: see `spines`.)
  const books = new THREE.Group() // not clickable yet: it gets a card once the book titles are in (was clickable('books'))
  const spines: { color: string; thickness: number; height: number }[] = [
    { color: '#7aa7ff', thickness: 0.045, height: 0.25 },
    { color: '#e88aa6', thickness: 0.06, height: 0.23 },
    { color: '#c9a6e8', thickness: 0.04, height: 0.27 },
    { color: '#f5c96b', thickness: 0.055, height: 0.22 },
    { color: '#8fbf9a', thickness: 0.05, height: 0.26 },
    { color: '#f0a07a', thickness: 0.042, height: 0.24 },
  ]
  let bookX = 2.07
  for (const spine of spines) {
    const book = solid(new RoundedBoxGeometry(spine.thickness, spine.height, 0.17, 2, 0.006), spine.color, { roughness: 0.7 })
    book.position.set(bookX + spine.thickness / 2, onDesk + spine.height / 2, BACK_Z + 0.11)
    books.add(book)
    bookX += spine.thickness + 0.004
  }
  const bookend = solid(new RoundedBoxGeometry(0.02, 0.17, 0.12, 2, 0.006), '#f3efe9', { roughness: 0.5 })
  bookend.position.set(bookX + 0.01, onDesk + 0.085, BACK_Z + 0.11)
  books.add(bookend)
  const bookendFoot = solid(new RoundedBoxGeometry(0.06, 0.012, 0.12, 2, 0.004), '#f3efe9', { roughness: 0.5 })
  bookendFoot.position.set(bookX - 0.01, onDesk + 0.006, BACK_Z + 0.11)
  books.add(bookendFoot)
  add(books)
  const stackY = onDesk // the candle now sits right on the desk

  yield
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
  candle.position.set(2.02, stackY, deskZ + 0.2)
  add(candle)

  yield
  // ── Sage rolling cart (clickable), left of the desk: three deep, soft trays
  // on round tube frames, with a handle at each end and little castors.
  const cart = clickable('cart')
  const SAGE = '#8fa88a'
  const cartW = 0.5, cartD = 0.36
  const trayY = [0.14, 0.44, 0.74]   // height of each tray's floor
  const TRAY_DEPTH = 0.1
  for (const y of trayY) {
    const floor = soft(cartW, 0.014, cartD, 0.006, SAGE, { roughness: 0.45 })
    floor.position.y = y
    cart.add(floor)
    // Walls with a rolled (rounded) top lip
    for (const [w, d, x, z] of [[cartW, 0.012, 0, cartD / 2], [cartW, 0.012, 0, -cartD / 2], [0.012, cartD, cartW / 2, 0], [0.012, cartD, -cartW / 2, 0]]) {
      const wall = soft(w, TRAY_DEPTH, d, 0.005, SAGE, { roughness: 0.45 })
      wall.position.set(x, y + TRAY_DEPTH / 2, z)
      cart.add(wall)
    }
    for (const [length, x, z, turn] of [[cartW, 0, cartD / 2, 0], [cartW, 0, -cartD / 2, 0], [cartD, cartW / 2, 0, 1], [cartD, -cartW / 2, 0, 1]]) {
      const lip = cylinder(0.011, 0.011, length + 0.01, SAGE, 12, { roughness: 0.4 })
      lip.rotation.z = Math.PI / 2
      if (turn) lip.rotation.y = Math.PI / 2
      lip.position.set(x, y + TRAY_DEPTH, z)
      cart.add(lip)
    }
  }
  // Side frames: two upright tubes at each end, joined by a curved handle on top
  for (const side of [-1, 1]) {
    const x = side * (cartW / 2 + 0.012)
    for (const z of [-cartD / 2 + 0.05, cartD / 2 - 0.05]) {
      const post = cylinder(0.011, 0.011, 0.8, SAGE, 12, { roughness: 0.4 })
      post.position.set(x, 0.07 + 0.4, z)
      cart.add(post)
    }
    const handle = solid(new THREE.TorusGeometry((cartD - 0.1) / 2, 0.011, 10, 24, Math.PI), SAGE, { roughness: 0.4 })
    handle.rotation.y = Math.PI / 2
    handle.position.set(x, 0.87, 0)
    cart.add(handle)
  }
  // Castors
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const swivel = cylinder(0.014, 0.014, 0.03, '#2d2d30', 10)
    swivel.position.set((x * (cartW - 0.06)) / 2, 0.1, (z * (cartD - 0.06)) / 2)
    cart.add(swivel)
    const wheel = cylinder(0.035, 0.035, 0.025, '#2d2d30', 16, { roughness: 0.4 })
    wheel.rotation.x = Math.PI / 2
    wheel.position.set((x * (cartW - 0.06)) / 2, 0.035, (z * (cartD - 0.06)) / 2)
    cart.add(wheel)
  }
  // On top: a soft pink alarm clock (real time) and a little purple record player
  // A wooden slab resting on the top tray, so the clock and record player sit up high
  const slab = soft(cartW - 0.005, 0.024, cartD + 0.02, 0.008, '#c9a27a', { roughness: 0.55 })
  slab.position.y = trayY[2] + TRAY_DEPTH + 0.023
  cart.add(slab)
  const cartTop = slab.position.y + 0.012 // top of the slab
  const alarm = new THREE.Group()
  const alarmBody = soft(0.2, 0.12, 0.07, 0.03, '#ec8a9c')
  alarmBody.position.y = 0.075
  alarm.add(alarmBody)
  for (const x of [-0.065, 0.065]) {
    const foot = soft(0.035, 0.03, 0.04, 0.01, '#5d6274')
    foot.position.set(x, 0.015, 0)
    alarm.add(foot)
    const bell = sphere(0.024, '#f5c64e', { roughness: 0.4 })
    bell.scale.set(1, 0.7, 1)
    bell.position.set(x * 0.95, 0.137, 0)
    alarm.add(bell)
  }
  // The clock face shows the visitor's real time (main.ts redraws it):
  // chunky seven-segment digits on a soft white screen.
  const clockCanvas = document.createElement('canvas')
  clockCanvas.width = 256
  clockCanvas.height = 144
  const clockTexture = new THREE.CanvasTexture(clockCanvas)
  clockTexture.colorSpace = THREE.SRGBColorSpace
  const SEGMENTS: Record<string, string> = { // which of the 7 bars light up: a b c d e f g
    '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  }
  function digit(ctx: CanvasRenderingContext2D, char: string, x: number, y: number) {
    const w = 34, h = 64, t = 8 // digit width, height, bar thickness
    const bars: Record<string, [number, number, number, number]> = {
      a: [x + t / 2, y, w - t, t], g: [x + t / 2, y + h / 2 - t / 2, w - t, t], d: [x + t / 2, y + h - t, w - t, t],
      f: [x, y + t / 2, t, h / 2 - t / 2], b: [x + w - t, y + t / 2, t, h / 2 - t / 2],
      e: [x, y + h / 2, t, h / 2 - t / 2], c: [x + w - t, y + h / 2, t, h / 2 - t / 2],
    }
    for (const [name, [bx, by, bw, bh]] of Object.entries(bars)) {
      ctx.fillStyle = SEGMENTS[char]?.includes(name) ? '#4a3346' : 'rgba(74,51,70,0.07)' // faint "off" bars, like a real LCD
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 3); ctx.fill()
    }
  }
  function setClock(time: Date, colonOn: boolean) {
    const ctx = clockCanvas.getContext('2d')!
    ctx.clearRect(0, 0, 256, 144)
    ctx.fillStyle = '#f7f3f2'
    ctx.beginPath(); ctx.roundRect(4, 4, 248, 136, 26); ctx.fill()
    const hh = String(time.getHours() % 12 || 12).padStart(2, ' ') // 12-hour, like the real one
    const mm = String(time.getMinutes()).padStart(2, '0')
    ctx.save(); ctx.transform(1, 0, -0.08, 1, 6, 0) // a slight lean, like LCD digits
    ;[hh[0], hh[1], mm[0], mm[1]].forEach((c, i) => digit(ctx, c, 30 + i * 46 + (i > 1 ? 22 : 0), 40))
    if (colonOn) {
      ctx.fillStyle = '#4a3346'
      ctx.fillRect(126, 56, 8, 8); ctx.fillRect(126, 84, 8, 8)
    }
    ctx.restore()
    ctx.fillStyle = '#9a8296'
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(time.getHours() < 12 ? 'AM' : 'PM', 232, 128)
    clockTexture.needsUpdate = true
  }
  setClock(new Date(), true)
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.093), new THREE.MeshBasicMaterial({ map: clockTexture, transparent: true }))
  clockFace.position.set(0, 0.075, 0.0355)
  alarm.add(clockFace)
  alarm.position.set(-0.11, cartTop, -0.06)
  alarm.rotation.y = 0.35
  cart.add(alarm)

  // Record player (clickable): plays music (see music.ts); the arm swings on and the record spins
  const turntable = clickable('record')
  const deck = soft(0.24, 0.045, 0.22, 0.02, '#8f7ae8')
  deck.position.y = 0.0225
  turntable.add(deck)
  const record = new THREE.Group() // spins (see tick)
  const vinyl = cylinder(0.085, 0.085, 0.008, '#2a2830', 40, { roughness: 0.35 })
  record.add(vinyl)
  const label = cylinder(0.03, 0.03, 0.01, '#f5a640', 24)
  record.add(label)
  const spindle = sphere(0.007, '#e8634f')
  spindle.position.y = 0.007
  record.add(spindle)
  record.position.set(-0.025, 0.05, 0)
  turntable.add(record)
  const armBase = cylinder(0.014, 0.016, 0.02, '#e8634f', 14)
  armBase.position.set(0.085, 0.055, -0.07)
  turntable.add(armBase)
  // The tonearm turns around its base: resting off the record, or swung onto it
  const tonearm = new THREE.Group()
  tonearm.position.set(0.085, 0, -0.07)
  tonearm.add(tube([[0, 0.066, 0], [0, 0.07, 0.07], [-0.035, 0.062, 0.11]], 0.006, '#e8634f'))
  const tonearmHead = soft(0.022, 0.012, 0.03, 0.005, '#e8634f')
  tonearmHead.position.set(-0.04, 0.06, 0.115)
  tonearm.add(tonearmHead)
  const ARM_REST = 0.25, ARM_PLAYING = -0.2 // off to the side / on the outer grooves
  tonearm.rotation.y = ARM_REST
  turntable.add(tonearm)
  const dial = cylinder(0.016, 0.016, 0.012, '#f5a640', 16)
  dial.position.set(0.085, 0.05, 0.07)
  turntable.add(dial)
  turntable.position.set(0.1, cartTop, 0.04)
  turntable.rotation.y = -0.15
  cart.add(turntable)
  // Middle tray: a jar of colored pencils, a paint palette, a trailing plant
  const pencilJar = cylinder(0.05, 0.05, 0.1, '#e9efe9', 20, { roughness: 0.15, transparent: true, opacity: 0.55 })
  pencilJar.position.set(-0.15, trayY[1] + 0.057, 0.02)
  cart.add(pencilJar)
  ;['#e8634f', '#f5a640', '#f5d34e', '#8fc98a', '#7aa7ff', '#c9a6e8', '#f2a3c8', '#3b302b', '#ffffff'].forEach((color, i) => {
    const angle = (i / 9) * Math.PI * 2
    const pencil = cylinder(0.006, 0.006, 0.17, color, 6)
    pencil.position.set(-0.15 + Math.cos(angle) * 0.025, trayY[1] + 0.1, 0.02 + Math.sin(angle) * 0.025)
    pencil.rotation.set(Math.sin(angle) * 0.18, 0, -Math.cos(angle) * 0.18)
    cart.add(pencil)
  })
  const palette = soft(0.2, 0.025, 0.12, 0.008, '#f4f0ea', { roughness: 0.5 })
  palette.position.set(0.06, trayY[1] + 0.02, 0.04)
  palette.rotation.y = 0.1
  cart.add(palette)
  ;['#e8634f', '#f5a640', '#f5d34e', '#8fc98a', '#7aa7ff', '#c9a6e8'].forEach((color, i) => {
    const pan = soft(0.026, 0.008, 0.04, 0.003, color, { roughness: 0.6 })
    pan.position.set(0.06 - 0.075 + i * 0.03, trayY[1] + 0.035, 0.04 - Math.sin(0.1) * (i * 0.03 - 0.075))
    pan.rotation.y = 0.1
    cart.add(pan)
  })
  // A woven planter in the front corner, with the plant growing out of it:
  // vines rise from the soil, arch over the tray's lip and hang down the front.
  const weave = canvasTexture(128, 64, (ctx) => {
    ctx.fillStyle = '#d7b98e'; ctx.fillRect(0, 0, 128, 64)
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#c4a073' : '#e3c9a2'
      ctx.fillRect(x * 8, y * 8, 8, 8)
    }
  })
  const planterAt = new THREE.Vector3(0.16, trayY[1] + 0.007, 0.07)
  const planter = solid(new THREE.CylinderGeometry(0.06, 0.05, 0.085, 20, 1, true), '#d7b98e', { roughness: 0.9, map: weave, side: THREE.DoubleSide })
  planter.position.set(planterAt.x, planterAt.y + 0.0425, planterAt.z)
  cart.add(planter)
  const planterRim = solid(new THREE.TorusGeometry(0.06, 0.006, 6, 24), '#c4a073', { roughness: 0.9 })
  planterRim.rotation.x = Math.PI / 2
  planterRim.position.set(planterAt.x, planterAt.y + 0.085, planterAt.z)
  cart.add(planterRim)
  const soil = cylinder(0.056, 0.056, 0.006, '#5a3f2c', 20, { roughness: 1 })
  soil.position.set(planterAt.x, planterAt.y + 0.075, planterAt.z)
  cart.add(soil)
  const vineMaterial = new THREE.MeshStandardMaterial({ color: '#5f8f4e', roughness: 0.7 })
  const leafMaterial = new THREE.MeshStandardMaterial({ color: '#6fa05e', roughness: 0.6, side: THREE.DoubleSide })
  const leafShape = new THREE.Shape() // a little heart-shaped leaf
  leafShape.moveTo(0, 0)
  leafShape.bezierCurveTo(0.014, 0.004, 0.02, 0.022, 0, 0.036)
  leafShape.bezierCurveTo(-0.02, 0.022, -0.014, 0.004, 0, 0)
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 6)
  const soilTop = planterAt.y + 0.08
  const lipY = trayY[1] + TRAY_DEPTH + 0.015
  ;[-1.3, -0.95, -0.6, -0.25, 0.1, 0.4, 0.7, 1.0, 1.35].forEach((dir, vine) => {
    // where this vine goes: up out of the soil, over the lip, then down
    const out = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)) // outward, mostly toward the front
    const toEdge = Math.min(0.2, (cartD / 2 - planterAt.z) / Math.max(0.3, out.z) + 0.01)
    const hang = 0.06 + (vine % 4) * 0.05
    const points = [
      new THREE.Vector3(planterAt.x, soilTop, planterAt.z),
      new THREE.Vector3(planterAt.x + out.x * 0.03, soilTop + 0.045, planterAt.z + out.z * 0.03),
      new THREE.Vector3(planterAt.x + out.x * toEdge * 0.7, lipY + 0.02, planterAt.z + out.z * toEdge * 0.7),
      new THREE.Vector3(planterAt.x + out.x * (toEdge + 0.02), lipY - 0.01, planterAt.z + out.z * (toEdge + 0.02)),
      new THREE.Vector3(planterAt.x + out.x * (toEdge + 0.035), lipY - hang, planterAt.z + out.z * (toEdge + 0.035)),
    ]
    const path = new THREE.CatmullRomCurve3(points)
    cart.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.0022, 5), vineMaterial))
    for (let k = 1; k <= 14; k++) {
      const t = k / 15
      const leaf = new THREE.Mesh(leafGeometry, leafMaterial)
      leaf.position.copy(path.getPointAt(t))
      leaf.rotation.set(random() * 0.8 - 0.4 + (t > 0.6 ? 1.2 : 0), dir + (k % 2 ? 0.9 : -0.9), random() * 0.6 - 0.3)
      leaf.castShadow = true
      cart.add(leaf)
    }
  })
  // A bushy crown of leaves right on top of the soil, so the planter looks full
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4
    const r = 0.01 + (i % 5) * 0.011
    const leaf = new THREE.Mesh(leafGeometry, leafMaterial)
    leaf.scale.setScalar(1.15 + (i % 3) * 0.2)
    leaf.position.set(planterAt.x + Math.cos(a) * r, soilTop + 0.012 + (i % 4) * 0.012, planterAt.z + Math.sin(a) * r)
    leaf.rotation.set(-0.5 - (i % 3) * 0.3, -Math.PI / 2 - a, 0, 'YXZ') // tipped outward from the middle
    leaf.castShadow = true
    cart.add(leaf)
  }
  // Bottom tray: sketchbooks and a little woven basket
  ;[['#f2b8d4', 0.012], ['#8fc0c8', 0.024], ['#f6efe2', 0.012]].forEach(([color, h], i) => {
    const book = soft(0.24, h as number, 0.17, 0.004, color as string, { roughness: 0.7 })
    book.position.set(-0.08, trayY[0] + 0.012 + [0.006, 0.024, 0.042][i], 0.0)
    book.rotation.y = (i - 1) * 0.08
    cart.add(book)
  })
  const box2 = soft(0.13, 0.07, 0.11, 0.01, '#f6d8e6', { roughness: 0.6 }) // a little pink box of washi tape
  box2.position.set(0.15, trayY[0] + 0.043, 0.0)
  cart.add(box2)
  cart.position.set(1.3, 0, BACK_Z + 0.35)
  add(cart)

  yield
  // ── Armchair (clickable): soft blue, with a cream blanket over the arm ──
  const armchair = clickable('armchair')
  const BLUE = '#5f8cc0'
  const BLUE_DARK = '#557fb0'
  for (const [x, z] of [[-0.27, -0.24], [0.27, -0.24], [-0.27, 0.26], [0.27, 0.26]]) {
    const foot = cylinder(0.032, 0.022, 0.09, '#a87442', 12, { roughness: 0.5 })
    foot.position.set(x, 0.045, z)
    armchair.add(foot)
  }
  const chairBase = soft(0.66, 0.2, 0.62, 0.07, BLUE_DARK)
  chairBase.position.set(0, 0.19, 0.01)
  armchair.add(chairBase)
  const cushion = soft(0.44, 0.11, 0.5, 0.05, BLUE)
  cushion.position.set(0, 0.34, 0.04)
  armchair.add(cushion)
  const back = soft(0.68, 0.5, 0.17, 0.08, BLUE)
  back.position.set(0, 0.5, -0.23)
  armchair.add(back)
  for (const side of [-1, 1]) {
    const arm = soft(0.15, 0.32, 0.62, 0.07, BLUE)
    arm.position.set(side * 0.3, 0.37, 0.01)
    armchair.add(arm)
  }
  // A plump cushion leaning against the back
  const cushionShape = new RoundedBoxGeometry(0.3, 0.3, 0.11, 6, 0.05)
  const pos = cushionShape.attributes.position
  for (let i = 0; i < pos.count; i++) { // puff the middle out, pinch the corners in: a real pillow shape
    const x = pos.getX(i) / 0.15, y = pos.getY(i) / 0.15
    const puff = (1 - x * x) * (1 - y * y)
    pos.setZ(i, pos.getZ(i) * (0.35 + puff * 1.1))
  }
  cushionShape.computeVertexNormals()
  const pillow = solid(cushionShape, '#f4c7cf', { roughness: 0.85 })
  pillow.position.set(0, 0.55, -0.05) // centered on the seat, leaning back
  pillow.rotation.set(-0.28, 0, 0)
  armchair.add(pillow)
  armchair.position.set(0.72, 0, 0.55)
  armchair.rotation.y = 0.55 // turned a little toward the desk
  add(armchair)

  yield
  // ── Office chair: soft and rounded, backrest reclined a little ──
  const chair = new THREE.Group()
  const CHAIR = '#2b2a30'
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const spoke = soft(0.32, 0.035, 0.05, 0.016, COLORS.black, { roughness: 0.5 })
    spoke.position.set(Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16)
    spoke.rotation.y = -a
    chair.add(spoke)
    const caster = sphere(0.035, COLORS.black)
    caster.position.set(Math.cos(a) * 0.32, 0.035, Math.sin(a) * 0.32)
    chair.add(caster)
  }
  const post = cylinder(0.025, 0.025, 0.35, '#3a3a40', 12, { metalness: 0.4, roughness: 0.4 })
  post.position.y = 0.27
  chair.add(post)
  const seat = soft(0.5, 0.09, 0.48, 0.045, CHAIR, { roughness: 0.75 })
  seat.position.y = 0.485
  chair.add(seat)
  // The backrest pivots at its bottom edge so it leans back (away from the desk)
  const backPivot = new THREE.Group()
  backPivot.position.set(0, 0.54, 0.22)
  backPivot.rotation.x = 0.2
  const backrest = soft(0.46, 0.6, 0.07, 0.035, CHAIR, { roughness: 0.75 })
  backrest.position.set(0, 0.33, 0.02)
  backPivot.add(backrest)
  const backSpine = soft(0.06, 0.12, 0.04, 0.015, COLORS.black, { roughness: 0.5 }) // the bracket joining back and seat
  backSpine.position.set(0, 0.02, 0.03)
  backPivot.add(backSpine)
  chair.add(backPivot)
  for (const x of [-0.27, 0.27]) {
    const armPost = soft(0.035, 0.2, 0.045, 0.014, COLORS.black, { roughness: 0.5 })
    armPost.position.set(x, 0.6, 0.06)
    chair.add(armPost)
    const armPad = soft(0.075, 0.035, 0.25, 0.016, CHAIR, { roughness: 0.7 })
    armPad.position.set(x, 0.71, 0.02)
    chair.add(armPad)
  }
  chair.position.set(3.2, 0, deskZ + 0.85)
  chair.rotation.y = -0.4
  root.add(chair)

  yield
  // ── A big indoor plant in the back corner, next to the cart ──
  const floorPlant = new THREE.Group()
  const bigPot = lathe([[0, 0], [0.12, 0], [0.135, 0.02], [0.15, 0.25], [0.155, 0.27], [0.14, 0.275], [0.135, 0.255], [0, 0.255]], '#e9ddd0', { roughness: 0.55 })
  floorPlant.add(bigPot)
  const dirt = cylinder(0.135, 0.135, 0.01, '#5a3f2c', 24, { roughness: 1 })
  dirt.position.y = 0.262 // sits just above the pot's inner floor
  floorPlant.add(dirt)
  // Big leaves on long stems, arching out like a fountain. Each leaf is a
  // soft, pointed oval, folded a little along its middle vein and drooping
  // toward its tip; its texture draws the vein and side veins.
  const leafTexture = canvasTexture(128, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 0)
    g.addColorStop(0, '#3f7a3d'); g.addColorStop(0.5, '#5b9a52'); g.addColorStop(1, '#3f7a3d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 256)
    ctx.strokeStyle = 'rgba(200,230,170,0.75)'
    ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(64, 256); ctx.lineTo(64, 0); ctx.stroke() // middle vein
    ctx.lineWidth = 1.5
    ctx.strokeStyle = 'rgba(200,230,170,0.35)'
    for (let y = 230; y > 20; y -= 24) { // side veins
      ctx.beginPath(); ctx.moveTo(64, y); ctx.quadraticCurveTo(88, y - 14, 124, y - 34); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(64, y); ctx.quadraticCurveTo(40, y - 14, 4, y - 34); ctx.stroke()
    }
  })
  const bigLeafMaterial = new THREE.MeshStandardMaterial({ map: leafTexture, roughness: 0.5, side: THREE.DoubleSide })
  const stemMaterial = new THREE.MeshStandardMaterial({ color: '#5f8f4e', roughness: 0.7 })
  function makeLeaf(length: number, width: number, droop: number) {
    const N = 14
    const positions: number[] = [], uvs: number[] = [], index: number[] = []
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const half = width * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.75) / 2 // round base, pointed tip
      const y = -droop * t * t * length            // drooping toward the tip
      const z = t * length
      const fold = half * 0.35                      // edges lift a little: a soft V along the vein
      positions.push(-half, y + fold, z, 0, y, z, half, y + fold, z)
      uvs.push(0, t, 0.5, t, 1, t)
      if (i < N) {
        const a = i * 3
        index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    return geometry
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4                                   // spread around the pot (golden-angle steps)
    const ring = i / 13                                 // 0 = middle (tall, upright) → 1 = outside (low, arching)
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const height = 0.95 - ring * 0.4 + ((i * 7) % 3) * 0.04
    const reach = 0.04 + ring * 0.2
    const tip = new THREE.Vector3(out.x * reach, height, out.z * reach)
    const stem = new THREE.CatmullRomCurve3([
      new THREE.Vector3(out.x * 0.015, 0.26, out.z * 0.015),
      new THREE.Vector3(out.x * reach * 0.3, 0.26 + (height - 0.26) * 0.6, out.z * reach * 0.3),
      tip,
    ])
    floorPlant.add(new THREE.Mesh(new THREE.TubeGeometry(stem, 12, 0.006, 5), stemMaterial))
    const length = 0.26 + (1 - ring) * 0.06
    const leaf = new THREE.Mesh(makeLeaf(length, length * 0.48, 0.25 + ring * 0.35), bigLeafMaterial)
    leaf.position.copy(tip)
    const rise = 1.1 - ring * 0.9                       // inner leaves point up, outer ones lean out
    leaf.lookAt(tip.clone().add(out.clone().multiplyScalar(Math.cos(rise))).add(new THREE.Vector3(0, Math.sin(rise), 0)))
    leaf.castShadow = true
    floorPlant.add(leaf)
  }
  floorPlant.position.set(0.55, 0, BACK_Z + 0.33)
  root.add(floorPlant)

  yield
  // ── Camera spots for each item (position, and what to look at) ──
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const views: Room['views'] = {
    laptop: { position: v(2.7, 1.4, deskZ + 1.05), target: v(2.85, 1.08, deskZ + 0.02) },
    monitor: { position: v(3.4, 1.6, deskZ + 1.5), target: v(3.62, 1.45, BACK_Z) },
    lamp: { position: v(3.5, 1.55, deskZ + 1.1), target: v(4.2, 1.2, BACK_Z + 0.5) },
    candle: { position: v(1.85, 1.4, deskZ + 0.95), target: v(2.02, 1.05, deskZ + 0.15) },
    books: { position: v(2.25, 1.4, deskZ + 0.95), target: v(2.25, 1.08, BACK_Z + 0.1) },
    polaroids: { position: v(2.26, 2.3, BACK_Z + 1.25), target: v(2.26, 2.3, BACK_Z) },
    board: { position: v(1.0, 2.2, BACK_Z + 1.7), target: v(1.0, 2.2, BACK_Z) },
    ...photoViews,
    blinds: { position: v(2.9, 1.9, BACK_Z + 1.6), target: v(RIGHT_X, 1.95, BACK_Z + 1.05) },
    cart: { position: v(0.85, 1.35, BACK_Z + 1.75), target: v(1.3, 0.6, BACK_Z + 0.35) },
    website: { position: v(3.6, 1.46, BACK_Z + 0.6), target: v(3.62, 1.46, BACK_Z + 0.2) }, // right up to the monitor
    lights: { position: v(1.6, 2.2, 1.2), target: v(RIGHT_X, 2.9, BACK_Z + 0.9) },
    tea: { position: v(2.2, 1.35, deskZ + 0.85), target: v(2.45, 1.0, deskZ + 0.2) },
    desklamp: { position: v(2.2, 1.55, deskZ + 0.95), target: v(1.95, 1.2, BACK_Z + 0.2) },
    armchair: { position: v(1.9, 1.35, 1.6), target: v(0.72, 0.45, 0.55) },
  }

  // Little animations, called every frame from main.ts
  let lastTime = 0
  let lastCalendarCheck = -Infinity
  let recordPlaying = false
  let recordSpeed = 0
  function setRecordPlaying(on: boolean) { recordPlaying = on }
  function tick(time: number, still: boolean, camera?: THREE.Camera) {
    const dt = Math.min(0.05, time - lastTime)
    lastTime = time
    // Once every 30 seconds, check whether it's a new day (e.g. past midnight) and flip the calendar
    if (time - lastCalendarCheck > 30) { lastCalendarCheck = time; refreshCalendar() }
    // Blinds glide toward open/closed (instantly for reduced motion)
    if (blindsOpen !== blindsGoal) {
      blindsOpen = still ? blindsGoal : blindsOpen + Math.sign(blindsGoal - blindsOpen) * Math.min(Math.abs(blindsGoal - blindsOpen), dt / 1.2)
      const eased = blindsOpen * blindsOpen * (3 - 2 * blindsOpen)
      layoutBlinds(eased)
      moon.intensity = 0.8 + eased * 2.2
    }
    if (still) return
    // Record player: the arm swings to its spot, the record spins up or slows down
    tonearm.rotation.y += ((recordPlaying ? ARM_PLAYING : ARM_REST) - tonearm.rotation.y) * Math.min(1, dt * 3)
    recordSpeed += ((recordPlaying ? 3.5 : 0) - recordSpeed) * Math.min(1, dt * 1.5)
    record.rotation.y -= recordSpeed * dt
    steamMaterial.uniforms.uTime.value = time
    // the wisps always turn to face you (only around the up axis)
    if (camera) {
      const here = steam.getWorldPosition(new THREE.Vector3())
      const parentTurn = tea.rotation.y
      steam.rotation.y = Math.atan2(camera.position.x - here.x, camera.position.z - here.z) - parentTurn
    }
  }

  return {
    root, clickables, lampLight, lampGlow, candleLight, candleFlame,
    fairyLights, fairyBulbs, screenLight, screenMaterial, setClock, views,
    deskLampLight, deskLampGlow, tick, toggleBlinds, setRecordPlaying,
  }
}
