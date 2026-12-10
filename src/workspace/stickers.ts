// ─────────────────────────────────────────────────────────────
// stickers.ts
// Cute stickers stuck on the TV, drawn in code (our own designs):
//   404 Error · > git it girl · DOING MY BEST star · aquarius baby
//   a tiny chick with a knife · a cat with a pink bow
//
// Each one is painted on a canvas, given a white die-cut border and a
// soft shadow, then put on a flat square in 3D (see placeStickers).
// To add one: write a draw function below and add it to STICKERS.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'

type Draw = (ctx: CanvasRenderingContext2D) => void
type StickerArt = { width: number; height: number; draw: Draw }

// ── The sticker designs (drawn in a canvas of width × height px) ──

const error404: StickerArt = {
  width: 420, height: 130,
  draw(ctx) {
    roundRect(ctx, 20, 20, 380, 90, 26, '#111114')
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    // Shrink the text if needed so it (and the cursor) always fit the pill.
    let size = 66
    do {
      ctx.font = `${size}px VT323, ui-monospace, monospace`
      size -= 2
    } while (ctx.measureText('404 Error').width > 260 && size > 20)
    const textWidth = ctx.measureText('404 Error').width
    ctx.fillText('404 Error', 52, 68)
    ctx.fillRect(52 + textWidth + 14, 46, 20, 40) // the cursor block, right after the text
  },
}

const gitItGirl: StickerArt = {
  width: 460, height: 120,
  draw(ctx) {
    roundRect(ctx, 16, 16, 428, 88, 10, '#111114')
    roundRect(ctx, 26, 26, 408, 68, 4, '#ec9cc6')
    // A pixel "›" prompt
    ctx.fillStyle = '#111114'
    for (const [x, y] of [[54, 42], [62, 50], [70, 58], [62, 66], [54, 74]]) ctx.fillRect(x, y, 8, 8)
    ctx.font = '600 50px Georgia, "Times New Roman", serif'
    ctx.textBaseline = 'middle'
    ctx.fillText('git it girl', 104, 62)
  },
}

const doingMyBest: StickerArt = {
  width: 300, height: 290,
  draw(ctx) {
    const star = (r1: number, r2: number) => {
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? r2 : r1
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2
        ctx.lineTo(150 + Math.cos(a) * r, 152 + Math.sin(a) * r)
      }
      ctx.closePath()
    }
    star(128, 56)
    ctx.fillStyle = '#c9952a' // gold stitched edge
    ctx.fill()
    star(116, 50)
    const fill = ctx.createRadialGradient(130, 120, 10, 150, 150, 140)
    fill.addColorStop(0, '#ffd84a')
    fill.addColorStop(1, '#f2b81e')
    ctx.fillStyle = fill
    ctx.fill()
    // Embroidery texture: tiny stitches, kept inside the star
    ctx.save()
    star(116, 50)
    ctx.clip()
    ctx.strokeStyle = 'rgba(180,120,10,0.25)'
    for (let i = 0; i < 260; i++) {
      const x = 40 + ((i * 37) % 220), y = 40 + ((i * 53) % 220)
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y + 2); ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = '#ef6f8a'
    ctx.font = '800 30px "Inter Tight", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('DOING', 150, 136)
    ctx.fillText('MY', 150, 168)
    ctx.fillText('BEST', 150, 200)
  },
}

const aquariusBaby: StickerArt = {
  width: 420, height: 260,
  draw(ctx) {
    ctx.textAlign = 'center'
    ctx.font = '84px "Bagel Fat One", "Inter Tight", system-ui, sans-serif'
    // Layered shadows for the retro bubbly look
    for (const [dx, color] of [[8, '#a8dcd6'], [4, '#5fbab0']] as const) {
      ctx.fillStyle = color
      ctx.fillText('aquarius', 210 + dx, 110 + dx)
    }
    ctx.fillStyle = '#2e9a93'
    ctx.fillText('aquarius', 210, 110)
    for (const [dx, color] of [[8, '#b9b2ea'], [4, '#7c70d4']] as const) {
      ctx.fillStyle = color
      ctx.fillText('baby', 220 + dx, 200 + dx)
    }
    ctx.fillStyle = '#463ca8'
    ctx.fillText('baby', 220, 200)
    // A little constellation with sparkles
    const stars: [number, number][] = [[300, 40], [250, 95], [190, 130], [260, 160], [320, 205]]
    ctx.strokeStyle = 'rgba(160,110,255,0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    stars.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    for (const [x, y] of stars) sparkle(ctx, x, y, 14, '#a877ff')
  },
}

const knifeChick: StickerArt = {
  width: 300, height: 300,
  draw(ctx) {
    // Body: a fluffy round chick
    const body = ctx.createRadialGradient(140, 120, 20, 150, 160, 130)
    body.addColorStop(0, '#fff6c2')
    body.addColorStop(1, '#f3dc7a')
    ctx.fillStyle = body
    ctx.beginPath(); ctx.ellipse(150, 160, 110, 118, 0, 0, Math.PI * 2); ctx.fill()
    // Fluff
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(150 + Math.cos(a) * 104, 160 + Math.sin(a) * 112)
      ctx.lineTo(150 + Math.cos(a) * 114, 160 + Math.sin(a) * 122)
      ctx.stroke()
    }
    // Wings
    ctx.fillStyle = '#f0d36a'
    ctx.beginPath(); ctx.ellipse(254, 170, 22, 46, -0.3, 0, Math.PI * 2); ctx.fill()
    // The other wing, holding a tiny knife (pink handle, pale blue blade) in front
    ctx.fillStyle = '#f0d36a'
    ctx.beginPath(); ctx.ellipse(58, 196, 24, 40, 0.5, 0, Math.PI * 2); ctx.fill()
    ctx.save()
    ctx.translate(66, 200)
    ctx.rotate(-0.45)
    roundRect(ctx, -30, -11, 44, 22, 10, '#f29ac0')
    ctx.fillStyle = '#b9d2ea'
    ctx.beginPath()
    ctx.moveTo(12, -11); ctx.quadraticCurveTo(96, -28, 112, 4); ctx.quadraticCurveTo(64, 13, 12, 11)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.6)' // a shine on the blade
    ctx.fillRect(30, -9, 50, 4)
    ctx.restore()
    // Face: dot eyes and an orange beak
    ctx.fillStyle = '#1c1c20'
    ctx.beginPath(); ctx.arc(112, 116, 8, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(190, 112, 8, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f39a3d'
    ctx.beginPath(); ctx.ellipse(152, 138, 30, 14, 0, 0, Math.PI * 2); ctx.fill()
    // Little feet
    ctx.fillStyle = '#f0b33c'
    ctx.beginPath(); ctx.ellipse(122, 274, 18, 8, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(178, 274, 18, 8, 0, 0, Math.PI * 2); ctx.fill()
  },
}

const bowCat: StickerArt = {
  width: 320, height: 300,
  draw(ctx) {
    // Ears
    ctx.fillStyle = '#b7b4b9'
    ctx.beginPath(); ctx.moveTo(80, 90); ctx.lineTo(96, 20); ctx.lineTo(140, 66); ctx.fill()
    ctx.beginPath(); ctx.moveTo(240, 90); ctx.lineTo(224, 20); ctx.lineTo(180, 66); ctx.fill()
    ctx.fillStyle = '#f2c4d2'
    ctx.beginPath(); ctx.moveTo(96, 80); ctx.lineTo(102, 40); ctx.lineTo(128, 68); ctx.fill()
    ctx.beginPath(); ctx.moveTo(224, 80); ctx.lineTo(218, 40); ctx.lineTo(192, 68); ctx.fill()
    // Fluffy face: gray on top, white below
    ctx.fillStyle = '#c9c6cc'
    ctx.beginPath(); ctx.ellipse(160, 150, 110, 104, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#fbfaf9'
    ctx.beginPath(); ctx.ellipse(160, 178, 92, 80, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(160, 70); ctx.lineTo(140, 150); ctx.lineTo(180, 150); ctx.fill()
    // Big shiny eyes
    for (const x of [118, 202]) {
      ctx.fillStyle = '#16161a'
      ctx.beginPath(); ctx.arc(x, 140, 24, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath(); ctx.arc(x - 8, 131, 7, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(x + 7, 148, 3, 0, Math.PI * 2); ctx.fill()
    }
    // Pink nose and a little mouth
    ctx.fillStyle = '#f19bb4'
    ctx.beginPath(); ctx.ellipse(160, 176, 14, 10, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#6b5f66'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(160, 186); ctx.quadraticCurveTo(150, 200, 140, 194); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(160, 186); ctx.quadraticCurveTo(170, 200, 180, 194); ctx.stroke()
    // Pink whiskers, drawn on like doodles
    ctx.strokeStyle = '#f39cbf'
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    for (const [y1, y2] of [[166, 150], [182, 182], [198, 214]]) {
      ctx.beginPath(); ctx.moveTo(84, y1); ctx.lineTo(20, y2); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(236, y1); ctx.lineTo(300, y2); ctx.stroke()
    }
    // The bow
    ctx.fillStyle = '#ef7aa6'
    ctx.beginPath(); ctx.moveTo(92, 70); ctx.lineTo(56, 50); ctx.lineTo(60, 92); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(92, 70); ctx.lineTo(126, 46); ctx.lineTo(126, 92); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#d95b8b'
    ctx.beginPath(); ctx.arc(92, 70, 11, 0, Math.PI * 2); ctx.fill()
  },
}

// ── Small drawing helpers ─────────────────────────────────────
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * 0.25 : r
    const a = (i / 8) * Math.PI * 2
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
}

// ── Turn a design into a die-cut sticker texture ─────────────
// Draws the art, then a thick white outline around its shape (like a
// die-cut vinyl sticker), plus a soft shadow under it.
function stickerTexture(art: StickerArt) {
  const pad = 24
  const W = art.width + pad * 2, H = art.height + pad * 2

  const artCanvas = document.createElement('canvas')
  artCanvas.width = W
  artCanvas.height = H
  const a = artCanvas.getContext('2d')!
  a.translate(pad, pad)
  art.draw(a)

  // Silhouette of the art, filled white
  const white = document.createElement('canvas')
  white.width = W
  white.height = H
  const w = white.getContext('2d')!
  w.drawImage(artCanvas, 0, 0)
  w.globalCompositeOperation = 'source-in'
  w.fillStyle = '#ffffff'
  w.fillRect(0, 0, W, H)

  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const o = out.getContext('2d')!
  // Soft shadow, then the white border (silhouette stamped in a circle), then the art
  o.filter = 'blur(6px)'
  o.globalAlpha = 0.35
  o.drawImage(white, 3, 6)
  o.filter = 'none'
  o.globalAlpha = 1
  o.globalCompositeOperation = 'source-over'
  // Shadow canvas copy was white; tint it dark
  o.globalCompositeOperation = 'source-in'
  o.fillStyle = 'rgba(40,30,40,0.6)'
  o.fillRect(0, 0, W, H)
  o.globalCompositeOperation = 'source-over'
  const border = 14
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2
    o.drawImage(white, Math.cos(t) * border, Math.sin(t) * border)
  }
  o.drawImage(artCanvas, 0, 0)

  const texture = new THREE.CanvasTexture(out)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { texture, aspect: W / H }
}

// ── Put stickers on the TV ────────────────────────────────────
export const STICKERS = { error404, gitItGirl, doingMyBest, aquariusBaby, knifeChick, bowCat }

export type Placement = {
  art: StickerArt
  width: number           // size in the 3D world
  position: THREE.Vector3
  side: 'front' | 'left' | 'right'
  tilt: number            // little playful rotation, in radians
}

export function placeStickers(placements: Placement[]) {
  const group = new THREE.Group()
  for (const { art, width, position, side, tilt } of placements) {
    const { texture, aspect } = stickerTexture(art)
    const sticker = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width / aspect),
      new THREE.MeshStandardMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.05,
        roughness: 0.35, // a little vinyl shine
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
    sticker.position.copy(position)
    if (side === 'left') sticker.rotation.y = -Math.PI / 2
    if (side === 'right') sticker.rotation.y = Math.PI / 2
    sticker.rotateZ(tilt)
    group.add(sticker)
  }
  return group
}
