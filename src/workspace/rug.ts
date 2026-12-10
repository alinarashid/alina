// ─────────────────────────────────────────────────────────────
// rug.ts
// The soft stuff on the floor, drawn in code:
//   • fuzzyCarpet(): wall-to-wall carpet texture, lots of tiny fibers
//   • buildRug():    a Pakistani/Persian-style rug: cream field, green
//                    corners, a layered medallion, a pink floral border,
//                    little flower sprigs everywhere, and fringe
//
// No image files: everything is painted on canvases, so it stays light.
// Change RUG_COLORS to restyle the rug.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'

const RUG_COLORS = {
  field: '#ebe5d3',     // the cream middle
  green: '#a9c45a',     // corners and medallion
  greenDark: '#6f9a3c',
  teal: '#2f7a78',
  pink: '#e5739b',
  pinkSoft: '#f1b6c8',
  lilac: '#b79ad8',
  border: '#f4e6e4',    // the pale band with flowers
  fringe: '#f3efe4',
}

// Repeatable "random", so the rug looks the same every visit.
function seeded(seed: number) {
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280
}

// Sprinkle thousands of tiny strokes over a canvas: the "fuzzy" wool look.
function fibers(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, strength: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    const light = random() > 0.5
    ctx.strokeStyle = light ? `rgba(255,255,255,${random() * strength})` : `rgba(0,0,0,${random() * strength})`
    ctx.lineWidth = 1
    const x = random() * w
    const y = random() * h
    const angle = random() * Math.PI * 2
    const len = 1.5 + random() * 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
    ctx.stroke()
  }
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// ── Wall-to-wall carpet ───────────────────────────────────────
export function fuzzyCarpet(color: string) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, size, size)
  fibers(ctx, size, size, 9000, 0.22, seeded(11))
  const map = toTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(10, 8)
  // The same fibers as a bump map: makes the surface look soft and piled.
  const bump = map.clone()
  bump.colorSpace = THREE.NoColorSpace
  bump.needsUpdate = true
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: 1 })
}

// ── A small flower: a few round petals around a center ────────
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string, middle: string) {
  ctx.fillStyle = petal
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = middle
  ctx.beginPath()
  ctx.arc(x, y, r * 0.6, 0, Math.PI * 2)
  ctx.fill()
}

// The same sprig, but with a fixed color and size (for the symmetrical field).
function sprigAt(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.strokeStyle = RUG_COLORS.teal
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(10, -10, 22, -4)
  ctx.stroke()
  ctx.fillStyle = RUG_COLORS.greenDark
  for (const t of [6, 13]) {
    ctx.beginPath()
    ctx.ellipse(t, -6, 5, 2.4, -0.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(t + 2, 1, 4.5, 2.2, 0.6, 0, Math.PI * 2) // a leaf on the other side too
    ctx.fill()
  }
  flower(ctx, 24, -4, 5, color, '#f7f0e1')
  ctx.restore()
}

// A scalloped diamond: the layered shapes of the medallion.
function scallopDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string, bumps = 10) {
  ctx.fillStyle = color
  ctx.beginPath()
  const points = 4 * bumps * 12 // plenty of points, so the scallops come out round
  for (let i = 0; i <= points; i++) {
    const t = (i / points) * Math.PI * 2
    // A diamond (|x| + |y| = 1) with little scallops along its edge.
    const dx = Math.cos(t), dy = Math.sin(t)
    const k = 1 / (Math.abs(dx) + Math.abs(dy))
    const scallop = 1 + 0.045 * Math.abs(Math.sin(t * bumps * 2)) // soft rounded lobes
    const x = cx + dx * k * rx * scallop
    const y = cy + dy * k * ry * scallop
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

// ── The rug ───────────────────────────────────────────────────
export function buildRug(width = 2.6, depth = 1.8) {
  const random = seeded(29)
  const W = 1024, H = Math.round(1024 * (depth / width))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Outer pale band with a row of flowers, framed by teal lines.
  ctx.fillStyle = RUG_COLORS.border
  ctx.fillRect(0, 0, W, H)
  const band = 70
  ctx.strokeStyle = RUG_COLORS.teal
  ctx.lineWidth = 5
  ctx.strokeRect(10, 10, W - 20, H - 20)
  ctx.lineWidth = 3
  ctx.strokeRect(band, band, W - 2 * band, H - 2 * band)
  // Border flowers: evenly spaced, colors mirrored from the middle of each side.
  const flowerColors = [RUG_COLORS.pink, RUG_COLORS.lilac, RUG_COLORS.green, RUG_COLORS.pinkSoft]
  const across = Math.round((W - 80) / 44)
  for (let i = 0; i <= across; i++) {
    const x = 40 + (i * (W - 80)) / across
    const color = flowerColors[Math.abs(i - across / 2) % 4 | 0]
    flower(ctx, x, 40, 9, color, '#fff6e8')
    flower(ctx, x, H - 40, 9, color, '#fff6e8')
  }
  const down = Math.round((H - 80) / 44)
  for (let i = 1; i < down; i++) {
    const y = 40 + (i * (H - 80)) / down
    const color = flowerColors[Math.abs(i - down / 2) % 4 | 0]
    flower(ctx, 40, y, 9, color, '#fff6e8')
    flower(ctx, W - 40, y, 9, color, '#fff6e8')
  }

  // A thin green border inside, then the cream field.
  ctx.fillStyle = RUG_COLORS.green
  ctx.fillRect(band + 4, band + 4, W - 2 * band - 8, H - 2 * band - 8)
  const inner = band + 18
  ctx.fillStyle = RUG_COLORS.field
  ctx.fillRect(inner, inner, W - 2 * inner, H - 2 * inner)

  const cx = W / 2, cy = H / 2 // the middle of the rug

  // Green corners (quarter scallops), like the photo.
  for (const [x, y] of [[inner, inner], [W - inner, inner], [inner, H - inner], [W - inner, H - inner]]) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(inner, inner, W - 2 * inner, H - 2 * inner)
    ctx.clip()
    scallopDiamond(ctx, x, y, 190, 150, RUG_COLORS.green, 6)
    scallopDiamond(ctx, x, y, 130, 102, RUG_COLORS.pinkSoft, 5)
    scallopDiamond(ctx, x, y, 80, 63, RUG_COLORS.teal, 4)
    // A flower sitting just inside each corner piece
    const fx = x + (x < cx ? 1 : -1) * 92
    const fy = y + (y < cy ? 1 : -1) * 72
    flower(ctx, fx, fy, 10, RUG_COLORS.pink, '#fff6e8')
    ctx.restore()
  }

  // The field pattern: sprigs on a neat staggered grid in ONE quarter of the
  // rug, then mirrored left↔right and top↔bottom, so it's perfectly symmetrical.
  const quarter = document.createElement('canvas')
  quarter.width = Math.ceil(cx)
  quarter.height = Math.ceil(cy)
  const q = quarter.getContext('2d')!
  const sprigColors = [RUG_COLORS.pink, RUG_COLORS.lilac, RUG_COLORS.teal, RUG_COLORS.pinkSoft]
  const step = 58
  let row = 0
  for (let y = inner + 30; y < cy - 10; y += step * 0.75, row++) {
    let col = 0
    for (let x = inner + 30 + (row % 2) * (step / 2); x < cx - 10; x += step, col++) {
      const inMedallion = Math.abs(x - cx) / 320 + Math.abs(y - cy) / 225 < 1
      const inCorner = Math.abs(x - inner) / 200 + Math.abs(y - inner) / 160 < 1
      if (inMedallion || inCorner) continue
      // Each sprig leans toward the middle of the rug, so the pattern flows inward.
      const angle = Math.atan2(cy - y, cx - x) - 0.4
      sprigAt(q, x, y, angle, sprigColors[(row + col) % 4])
    }
  }
  // Paint the quarter four times: as is, flipped across, flipped down, both.
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.save()
    ctx.translate(sx === 1 ? 0 : W, sy === 1 ? 0 : H)
    ctx.scale(sx, sy)
    ctx.drawImage(quarter, 0, 0)
    ctx.restore()
  }

  // The medallion: layered scalloped diamonds and a teal rosette.
  scallopDiamond(ctx, cx, cy, 290, 200, '#e2dccb', 9)
  scallopDiamond(ctx, cx, cy, 230, 160, RUG_COLORS.green, 8)
  scallopDiamond(ctx, cx, cy, 160, 112, '#f7f1e3', 7)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    flower(ctx, cx + Math.cos(a) * 120, cy + Math.sin(a) * 84, 7, i % 2 ? RUG_COLORS.pink : RUG_COLORS.lilac, '#fff6e8')
  }
  ctx.fillStyle = RUG_COLORS.teal
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    ctx.beginPath()
    ctx.ellipse(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42, 30, 14, a, 0, Math.PI * 2)
    ctx.fill()
  }
  flower(ctx, cx, cy, 20, RUG_COLORS.pink, '#fff6e8')
  // Two small pendants above and below the medallion
  for (const dy of [-1, 1]) {
    scallopDiamond(ctx, cx, cy + dy * 245, 46, 34, RUG_COLORS.teal, 5)
    flower(ctx, cx, cy + dy * 245, 9, RUG_COLORS.pinkSoft, '#fff6e8')
  }

  // Wool: fibers over everything, and a soft worn look.
  fibers(ctx, W, H, 60000, 0.16, random)

  const map = toTexture(canvas)
  const bump = map.clone()
  bump.colorSpace = THREE.NoColorSpace
  bump.needsUpdate = true

  const rug = new THREE.Group()
  // The rug itself: a very thin slab with the pattern on top.
  const top = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.8, roughness: 1 })
  const edge = new THREE.MeshStandardMaterial({ color: RUG_COLORS.border, roughness: 1 })
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, depth), [edge, edge, top, edge, edge, edge])
  slab.position.y = 0.009
  slab.receiveShadow = true
  rug.add(slab)

  // Fringe: little tassels along both short ends.
  const fringeMaterial = new THREE.MeshStandardMaterial({ color: RUG_COLORS.fringe, roughness: 1 })
  const tassel = new THREE.BoxGeometry(0.07, 0.006, 0.012)
  for (const side of [-1, 1]) {
    for (let z = -depth / 2 + 0.03; z < depth / 2; z += 0.035) {
      const strand = new THREE.Mesh(tassel, fringeMaterial)
      strand.position.set(side * (width / 2 + 0.03), 0.004, z)
      strand.rotation.y = (random() - 0.5) * 0.3
      strand.receiveShadow = true
      rug.add(strand)
    }
  }
  return rug
}
