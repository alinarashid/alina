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
  fairySparkles: THREE.Group
  toggleBlinds: () => void
  tick: (time: number, still: boolean) => void // little animations: tea steam, spinning record, sparkles, blinds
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

  // ── Fairy lights (clickable): draped in swags along the top of the window
  // wall, with strands hanging down between the hooks. Each bulb sparkles.
  const fairy = clickable('lights')
  const fairyBulbs = new THREE.MeshBasicMaterial({ color: '#ffbf5a', toneMapped: false }) // warm, always glowing
  const bulbGeometry = new THREE.SphereGeometry(0.026, 12, 10)
  const wireMaterial = new THREE.MeshStandardMaterial({ color: '#6f7a5e', roughness: 0.6 })
  const STRING_Y = ROOM.height - 0.18
  const STRING_X = RIGHT_X - 0.035
  const hooks = [BACK_Z + 0.05, BACK_Z + 0.5, BACK_Z + 1.0, BACK_Z + 1.5, BACK_Z + 2.0, BACK_Z + 2.5]
  const bulbSpots: THREE.Vector3[] = []
  // Swags: the wire droops between each pair of hooks (a soft U shape)
  for (let h = 0; h < hooks.length - 1; h++) {
    const points: THREE.Vector3[] = []
    for (let k = 0; k <= 12; k++) {
      const t = k / 12
      const z = hooks[h] + (hooks[h + 1] - hooks[h]) * t
      points.push(new THREE.Vector3(STRING_X, STRING_Y - Math.sin(t * Math.PI) * 0.16, z))
    }
    fairy.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.004, 5), wireMaterial))
    for (const t of [0.2, 0.4, 0.6, 0.8]) bulbSpots.push(points[Math.round(t * 12)].clone())
  }
  // Strands hanging straight down from each hook, a little shorter over the window
  const dropLengths = [1.0, 0.45, 0.3, 0.38, 0.32, 0.6]
  hooks.forEach((z, h) => {
    const length = dropLengths[h]
    const top = new THREE.Vector3(STRING_X, STRING_Y, z)
    const bottom = new THREE.Vector3(STRING_X - 0.005, STRING_Y - length, z + 0.01)
    fairy.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(top, bottom), 4, 0.0035, 5), wireMaterial))
    for (let d = 0.12; d <= length + 0.001; d += 0.12) bulbSpots.push(new THREE.Vector3(STRING_X - 0.004, STRING_Y - d, z + 0.008))
    const hook = sphere(0.012, '#d8d4cc')
    hook.position.copy(top)
    fairy.add(hook)
  })
  // Bulbs + a soft star-shaped sparkle on each (sprites always face the camera)
  const sparkleTexture = canvasTexture(64, 64, (ctx) => {
    const glowGradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    glowGradient.addColorStop(0, 'rgba(255,240,200,1)')
    glowGradient.addColorStop(0.25, 'rgba(255,200,120,0.45)')
    glowGradient.addColorStop(1, 'rgba(255,180,90,0)')
    ctx.fillStyle = glowGradient
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = 'rgba(255,250,230,0.9)' // the four-point twinkle
    ctx.beginPath()
    ctx.moveTo(32, 2); ctx.lineTo(35, 29); ctx.lineTo(62, 32); ctx.lineTo(35, 35)
    ctx.lineTo(32, 62); ctx.lineTo(29, 35); ctx.lineTo(2, 32); ctx.lineTo(29, 29)
    ctx.closePath(); ctx.fill()
  })
  const fairySparkles = new THREE.Group()
  fairy.add(fairySparkles)
  bulbSpots.forEach((spot, i) => {
    const bulb = new THREE.Mesh(bulbGeometry, fairyBulbs)
    bulb.position.copy(spot)
    fairy.add(bulb)
    const sparkle = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkleTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    sparkle.position.copy(spot)
    sparkle.scale.setScalar(0.12)
    sparkle.userData.phase = random() * Math.PI * 2 // each bulb twinkles at its own moment
    sparkle.userData.speed = 1.5 + random() * 2.5
    fairySparkles.add(sparkle)
  })
  // A few real lights along the string, so the walls glow warm
  const fairyLights: THREE.PointLight[] = []
  for (const [y, z] of [[ROOM.height - 0.4, BACK_Z + 0.6], [ROOM.height - 0.4, BACK_Z + 2.1]]) {
    const light = new THREE.PointLight(COLORS.warmLight, 0.6, 4, 1.4)
    light.position.set(RIGHT_X - 0.7, y - 0.2, z)
    fairy.add(light)
    fairyLights.push(light)
  }
  add(fairy)

  // ── Cork board (clickable): soft pin board with a light wood frame ──
  const corkBoard = clickable('board')
  const BOARD = { x: 0.95, y: 2.2, width: 1.2, height: 0.8 }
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
  // A few things pinned up (placeholders: swap for your own later)
  const pinned: { w: number; h: number; dx: number; dy: number; tilt: number; color: string; pin: string; draw?: (ctx: CanvasRenderingContext2D) => void }[] = [
    { w: 0.26, h: 0.18, dx: -0.36, dy: 0.15, tilt: -0.06, color: '#fbf6ee', pin: '#f06a8f', draw: (ctx) => {
      ctx.fillStyle = '#4a3a55'; ctx.font = '22px "Homemade Apple", cursive'; ctx.fillText('ship it ♡', 14, 52)
      ctx.fillRect(14, 72, 150, 2); ctx.fillRect(14, 92, 110, 2)
    } },
    { w: 0.18, h: 0.22, dx: -0.06, dy: 0.12, tilt: 0.05, color: '#f7f5f1', pin: '#7fb8f0', draw: (ctx) => {
      ctx.fillStyle = '#7d8a9a'; ctx.fillRect(12, 12, 104, 110)                                // a little photo
      ctx.fillStyle = '#f6c37a'; ctx.beginPath(); ctx.arc(80, 45, 14, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#5b6b4d'; ctx.beginPath(); ctx.moveTo(12, 122); ctx.lineTo(60, 70); ctx.lineTo(116, 122); ctx.fill()
    } },
    { w: 0.22, h: 0.12, dx: 0.3, dy: 0.2, tilt: 0.08, color: '#f6d8e6', pin: '#f5c64e', draw: (ctx) => {
      ctx.fillStyle = '#b4416f'; ctx.font = 'bold 18px ui-monospace, Menlo, monospace'; ctx.fillText('ADMIT ONE', 18, 44)
      ctx.setLineDash([4, 4]); ctx.strokeStyle = '#b4416f'; ctx.strokeRect(6, 6, 140, 68)
    } },
    { w: 0.2, h: 0.2, dx: 0.32, dy: -0.15, tilt: -0.05, color: '#e3e9f7', pin: '#8fc98a', draw: (ctx) => {
      ctx.fillStyle = '#3d4a6b'; ctx.font = '17px "Homemade Apple", cursive'
      ;['to learn:', '- shaders', '- rust?'].forEach((line, i) => ctx.fillText(line, 12, 38 + i * 30))
    } },
    { w: 0.3, h: 0.16, dx: -0.3, dy: -0.18, tilt: 0.03, color: '#fff7d6', pin: '#c9a6e8', draw: (ctx) => {
      ctx.fillStyle = '#6b5a2e'; ctx.font = '20px "Homemade Apple", cursive'; ctx.fillText('breathe. chai. code.', 12, 56)
    } },
  ]
  pinned.forEach((item, i) => {
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(item.w, item.h),
      new THREE.MeshStandardMaterial({
        roughness: 0.85,
        map: canvasTexture(Math.round(item.w * 640), Math.round(item.h * 640), (ctx) => {
          ctx.fillStyle = item.color
          ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
          item.draw?.(ctx)
        }),
      }),
    )
    paper.position.set(BOARD.x + item.dx, BOARD.y + item.dy, BACK_Z + 0.037 + i * 0.0006)
    paper.rotation.z = item.tilt
    corkBoard.add(paper)
    const pin = sphere(0.016, item.pin, { roughness: 0.3 })
    pin.position.set(BOARD.x + item.dx - Math.sin(item.tilt) * item.h * 0.4, BOARD.y + item.dy + Math.cos(item.tilt) * item.h * 0.4, BACK_Z + 0.05)
    corkBoard.add(pin)
  })
  add(corkBoard)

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
  // Steam: soft see-through puffs that rise and fade (moved in tick)
  const steamMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false })
  const steam = [0, 1, 2, 3, 4].map((i) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), steamMaterial.clone())
    puff.userData.offset = i / 5
    tea.add(puff)
    return puff
  })
  tea.position.set(2.45, onDesk + 0.009, deskZ + 0.22)
  tea.rotation.y = 0.6
  add(tea)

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
  deskLamp.rotation.y = Math.PI - 0.35 // facing into the desk
  add(deskLamp)

  // Pink pen cup with pens, little white card holder (back of the desk, by the laptop)
  const penCup = cylinder(0.045, 0.045, 0.12, COLORS.pink, 20, { roughness: 0.6 })
  penCup.position.set(2.66, onDesk + 0.06, BACK_Z + 0.14)
  root.add(penCup)
  ;['#c6f36b', '#1c1c20', '#7aa7ff', '#f5c96b'].forEach((color, i) => {
    const pen = cylinder(0.007, 0.007, 0.17, color, 6)
    pen.position.set(2.66 + (i - 1.5) * 0.015, onDesk + 0.12, BACK_Z + 0.14 + (i % 2) * 0.012)
    pen.rotation.z = (i - 1.5) * 0.12
    root.add(pen)
  })
  const holder = box(0.09, 0.09, 0.07, '#f4f2f0', { roughness: 0.4 })
  holder.position.set(2.82, onDesk + 0.045, BACK_Z + 0.13)
  root.add(holder)

  // ── Books (clickable): standing in a neat row against the wall, spines out,
  // held up by a bookend. (Spine labels come later: see `spines`.)
  const books = clickable('books')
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
  // On top: a soft pink alarm clock (real time) and a little purple record player
  const cartTop = 0.81 // y of the cart's top board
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
  const carry = solid(new THREE.TorusGeometry(0.065, 0.01, 8, 24, Math.PI), '#5d6274', { roughness: 0.5 })
  carry.position.y = 0.14
  alarm.add(carry)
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

  const turntable = new THREE.Group()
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
  turntable.add((() => {
    const arm = tube([[0.085, 0.066, -0.07], [0.085, 0.07, 0.0], [0.05, 0.062, 0.04]], 0.006, '#e8634f')
    return arm
  })())
  const tonearmHead = soft(0.022, 0.012, 0.03, 0.005, '#e8634f')
  tonearmHead.position.set(0.045, 0.06, 0.045)
  turntable.add(tonearmHead)
  const dial = cylinder(0.016, 0.016, 0.012, '#f5a640', 16)
  dial.position.set(0.085, 0.05, 0.07)
  turntable.add(dial)
  turntable.position.set(0.1, cartTop, 0.04)
  turntable.rotation.y = -0.15
  cart.add(turntable)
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
  // The blanket: over the top of the right arm, hanging down the outside, with a fringe
  const CREAM = '#efe4cf'
  const throwTop = soft(0.2, 0.03, 0.34, 0.014, CREAM, { roughness: 0.95 })
  throwTop.position.set(0.31, 0.535, 0.06)
  armchair.add(throwTop)
  const throwSide = soft(0.03, 0.24, 0.34, 0.014, CREAM, { roughness: 0.95 })
  throwSide.position.set(0.39, 0.42, 0.06)
  armchair.add(throwSide)
  for (let i = 0; i < 7; i++) {
    const tassel = cylinder(0.011, 0.008, 0.06, CREAM, 6, { roughness: 0.95 })
    tassel.position.set(0.395, 0.27, -0.09 + i * 0.05)
    armchair.add(tassel)
  }
  armchair.position.set(0.72, 0, 0.55)
  armchair.rotation.y = 0.55 // turned a little toward the desk
  add(armchair)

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
    candle: { position: v(1.85, 1.4, deskZ + 0.95), target: v(2.02, 1.05, deskZ + 0.15) },
    books: { position: v(2.25, 1.4, deskZ + 0.95), target: v(2.25, 1.08, BACK_Z + 0.1) },
    polaroids: { position: v(2.05, 2.15, BACK_Z + 1.3), target: v(2.05, 2.15, BACK_Z) },
    board: { position: v(0.95, 2.2, BACK_Z + 1.5), target: v(0.95, 2.2, BACK_Z) },
    blinds: { position: v(2.9, 1.9, BACK_Z + 1.6), target: v(RIGHT_X, 1.95, BACK_Z + 1.05) },
    cart: { position: v(0.75, 1.3, BACK_Z + 1.8), target: v(1.3, 0.6, BACK_Z + 0.35) },
    lights: { position: v(1.6, 2.2, 1.2), target: v(RIGHT_X, 2.9, BACK_Z + 0.9) },
    tea: { position: v(2.2, 1.35, deskZ + 0.85), target: v(2.45, 1.0, deskZ + 0.2) },
    desklamp: { position: v(2.2, 1.55, deskZ + 0.95), target: v(1.95, 1.2, BACK_Z + 0.2) },
    armchair: { position: v(1.9, 1.35, 1.6), target: v(0.72, 0.45, 0.55) },
  }

  // Little animations, called every frame from main.ts
  let lastTime = 0
  function tick(time: number, still: boolean) {
    const dt = Math.min(0.05, time - lastTime)
    lastTime = time
    // Blinds glide toward open/closed (instantly for reduced motion)
    if (blindsOpen !== blindsGoal) {
      blindsOpen = still ? blindsGoal : blindsOpen + Math.sign(blindsGoal - blindsOpen) * Math.min(Math.abs(blindsGoal - blindsOpen), dt / 1.2)
      const eased = blindsOpen * blindsOpen * (3 - 2 * blindsOpen)
      layoutBlinds(eased)
      moon.intensity = 0.8 + eased * 2.2
    }
    if (still) return
    // Fairy light sparkle: each bulb flares now and then
    fairySparkles.children.forEach((sparkle) => {
      const wave = Math.max(0, Math.sin(time * sparkle.userData.speed + sparkle.userData.phase))
      sparkle.scale.setScalar(0.09 + Math.pow(wave, 6) * 0.13)
    })
    record.rotation.y = -time * 1.2 // the record turns slowly
    for (const puff of steam) {
      const t = (time * 0.35 + puff.userData.offset) % 1 // 0 → 1, then starts again
      puff.position.set(Math.sin(t * 6 + puff.userData.offset * 9) * 0.012, 0.11 + t * 0.16, Math.cos(t * 5) * 0.006)
      puff.scale.setScalar(0.7 + t * 1.6)
      ;(puff.material as THREE.MeshBasicMaterial).opacity = 0.28 * Math.sin(t * Math.PI)
    }
  }

  return {
    root, clickables, lampLight, lampGlow, candleLight, candleFlame,
    fairyLights, fairyBulbs, screenLight, screenMaterial, setClock, views,
    deskLampLight, deskLampGlow, tick, fairySparkles, toggleBlinds,
  }
}
