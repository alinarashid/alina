// ─────────────────────────────────────────────────────────────
// stickers.ts
// Cute stickers stuck on the TV, drawn in code (our own designs):
//   404 Error · > git it girl · DOING MY BEST star · aquarius baby
//   a tiny chick with a knife · a cat with a pink bow
//   + batch 2: women in tech · pixel cat · bedazzled CD · bubble star ·
//     embroidered patches (daisy, denim flower & star, clover, evil eye,
//     cherries, orange, Sweetie, BE NICE, butterfly, cowgirl hat, beaded star)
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


// ── Batch 2: a sticker-bomb mix (still our own drawings) ─────
// "women in tech", a pixel cat, a bedazzled CD, a glassy bubble star,
// and a bunch of embroidered iron-on patches (see `patch` below).

const womenInTech: StickerArt = {
  width: 440, height: 300,
  draw(ctx) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    const line = (text: string, y: number, size: number, face: string, inline: string) => {
      ctx.font = `900 ${size}px "Inter Tight", system-ui, sans-serif`
      // a lilac drop shadow block, then the letters, then a thin inline
      ctx.fillStyle = '#b9a3d6'
      ctx.fillText(text, 226, y + 6)
      ctx.fillStyle = face
      ctx.fillText(text, 220, y)
      ctx.strokeStyle = inline
      ctx.lineWidth = 3
      ctx.strokeText(text, 220, y)
    }
    line('WOMEN', 60, 112, '#f4e2fb', '#cbb0e6')
    line('IN', 158, 84, '#e8dcef', '#9b8aa8')
    line('TECH', 244, 98, '#cfc6d6', '#8b7c97')
  },
}

// A happy pixel cat, sitting, eyes shut in a smile. One letter = one pixel.
// Only the left half is written out; it's mirrored to make the right half.
const PIXEL_CAT_LEFT = [
  '.kk.....',
  'kpk.....',
  'kppk....',
  'koopkkkk',
  'kooooooo',
  'kooooooo',
  'kooooooo',
  'kooooooo',
  'kooooccp',
  'koooccck',
  '.koooccc',
  '.koooccc',
  'kooccccc',
  'kooccccc',
  'kooccccc',
  '.kkkkkkk',
]
const PIXEL_CAT = PIXEL_CAT_LEFT.map((half) => half + [...half].reverse().join(''))
const pixelCat: StickerArt = {
  width: 340, height: 340,
  draw(ctx) {
    const colors: Record<string, string> = { k: '#1d1a1c', o: '#f0b46a', c: '#fbecd9', p: '#f6a0c0' }
    const size = 20
    PIXEL_CAT.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        const color = colors[row[x]]
        if (color) { ctx.fillStyle = color; ctx.fillRect(10 + x * size, 10 + y * size, size, size) }
      }
    })
    // shut, smiling eyes and rosy cheeks drawn on top
    // eyes: little ^ ^ shapes (happy, shut)
    ctx.fillStyle = '#1d1a1c'
    for (const [x, y] of [[3, 7], [4, 6], [5, 7], [10, 7], [11, 6], [12, 7]]) ctx.fillRect(10 + x * size, 10 + y * size, size, size)
    ctx.fillStyle = '#f6a0c0'
    ctx.fillRect(10 + 2 * size, 10 + 8 * size, size, size)
    ctx.fillRect(10 + 13 * size, 10 + 8 * size, size, size)
  },
}

const gemCD: StickerArt = {
  width: 360, height: 360,
  draw(ctx) {
    const cx = 180, cy = 180
    // Silver disc with a rainbow sheen (a conic gradient spins the colors round)
    ctx.beginPath(); ctx.arc(cx, cy, 170, 0, Math.PI * 2)
    ctx.fillStyle = '#cfd2d8'; ctx.fill()
    const sheen = ctx.createConicGradient(0.6, cx, cy)
    ;['#f3f3f5', '#ffd6ec', '#fff3b8', '#c9f3e8', '#d6dcff', '#f3f3f5', '#e2e4ea', '#ffe0f0', '#d8fff4', '#f3f3f5']
      .forEach((c, i, all) => sheen.addColorStop(i / (all.length - 1), c))
    ctx.globalAlpha = 0.85
    ctx.fillStyle = sheen; ctx.fill()
    ctx.globalAlpha = 1
    ctx.lineWidth = 3; ctx.strokeStyle = '#a9adb6'; ctx.stroke()
    // The clear middle ring and the hole
    ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.fillStyle = '#e9ebee'; ctx.fill()
    ctx.strokeStyle = '#9fa3ab'; ctx.lineWidth = 6; ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill()
    ctx.strokeStyle = '#c3c6cc'; ctx.lineWidth = 2; ctx.stroke()
    // Rhinestones glued round it
    const gems: [string, string][] = [
      ['flower', '#ec2f84'], ['heart', '#7b2fc9'], ['star', '#2fc6b4'], ['flower', '#f6b3c8'], ['flower', '#ff7a12'],
      ['heart', '#7b2fc9'], ['star', '#2fc6b4'], ['heart', '#e2246c'], ['flower', '#ff7a12'], ['heart', '#e2246c'],
      ['flower', '#ec2f84'], ['star', '#2fc6b4'], ['flower', '#f6b3c8'], ['flower', '#ec2f84'], ['flower', '#ff7a12'],
    ]
    gems.forEach(([shape, color], i) => {
      const a = (i / gems.length) * Math.PI * 2
      const r = i % 2 ? 125 : 95
      gem(ctx, shape, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 17, color)
    })
  },
}

const bubbleStar: StickerArt = {
  width: 300, height: 290,
  draw(ctx) {
    const path = () => puffyStar(ctx, 150, 152, 130, 64)
    // Glassy body: pale gold in the middle, cool lilac-blue at the edges
    path()
    const body = ctx.createRadialGradient(140, 150, 10, 150, 150, 140)
    body.addColorStop(0, '#f2efc4')
    body.addColorStop(0.55, '#d9d7b4')
    body.addColorStop(1, '#b8c0d8')
    ctx.fillStyle = body; ctx.fill()
    // Iridescent rim
    ctx.lineWidth = 8
    const rim = ctx.createLinearGradient(20, 20, 280, 280)
    rim.addColorStop(0, '#c9d7ff'); rim.addColorStop(0.5, '#f6d6ff'); rim.addColorStop(1, '#d4fff0')
    ctx.strokeStyle = rim; ctx.stroke()
    // Shine: soft blobs and a bright streak
    ctx.save(); path(); ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.beginPath(); ctx.ellipse(120, 95, 46, 16, -0.6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.beginPath(); ctx.ellipse(190, 205, 40, 12, -0.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(190,240,200,0.35)'
    ctx.beginPath(); ctx.ellipse(150, 160, 60, 22, 0.3, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  },
}

// ── Embroidered patches ──
const heartPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
  ctx.beginPath()
  ctx.moveTo(cx, cy + s * 0.9)
  ctx.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.95, cy - s * 0.95, cx, cy - s * 0.35)
  ctx.bezierCurveTo(cx + s * 0.95, cy - s * 0.95, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9)
  ctx.closePath()
}
const flowerPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, petals: number, depth = 0.22) => {
  ctx.beginPath()
  for (let i = 0; i <= 200; i++) {
    const t = (i / 200) * Math.PI * 2
    const rr = r * (1 - depth + depth * Math.abs(Math.cos((t * petals) / 2)))
    ctx.lineTo(cx + Math.cos(t - Math.PI / 2) * rr, cy + Math.sin(t - Math.PI / 2) * rr)
  }
  ctx.closePath()
}
const starPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r1: number, r2: number, points = 5) => {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? r2 : r1
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  ctx.closePath()
}

const daisyPatch: StickerArt = {
  width: 260, height: 260,
  draw(ctx) {
    patch(ctx, () => flowerPath(ctx, 130, 130, 118, 8, 0.3), '#f7b8d4', '#e98fb8')
    ctx.strokeStyle = 'rgba(214,110,160,0.55)'; ctx.lineWidth = 3
    for (let i = 0; i < 8; i++) { // petal seams
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8 - Math.PI / 2
      ctx.beginPath(); ctx.moveTo(130 + Math.cos(a) * 40, 130 + Math.sin(a) * 40); ctx.lineTo(130 + Math.cos(a) * 92, 130 + Math.sin(a) * 92); ctx.stroke()
    }
    patch(ctx, () => { ctx.beginPath(); ctx.arc(130, 130, 34, 0, Math.PI * 2) }, '#ffe14a', '#f2c414', 6)
  },
}

const denimFlower: StickerArt = {
  width: 260, height: 260,
  draw(ctx) {
    patch(ctx, () => flowerPath(ctx, 130, 130, 120, 6, 0.32), '#5a74a8', '#f3a8c6', 14, true)
    patch(ctx, () => { ctx.beginPath(); ctx.arc(130, 130, 38, 0, Math.PI * 2) }, '#eef2fb', '#d5ddef', 4)
  },
}

const denimStar: StickerArt = {
  width: 280, height: 270,
  draw(ctx) {
    patch(ctx, () => starPath(ctx, 140, 145, 130, 58), '#6e9cc8', '#5d89b4', 6, true)
  },
}

const clover: StickerArt = {
  width: 240, height: 280,
  draw(ctx) {
    ctx.strokeStyle = '#6aa86a'; ctx.lineWidth = 12; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(120, 140); ctx.quadraticCurveTo(130, 220, 170, 262); ctx.stroke()
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4
      const x = 120 + Math.cos(a) * 52, y = 120 + Math.sin(a) * 52
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2)
      patch(ctx, () => heartPath(ctx, 0, 0, 50), '#93c98d', '#6aa86a', 6)
      ctx.restore()
    }
  },
}

const evilEye: StickerArt = {
  width: 260, height: 260,
  draw(ctx) {
    const ring = (r: number, fill: string, edge: string) =>
      patch(ctx, () => { ctx.beginPath(); ctx.arc(130, 130, r, 0, Math.PI * 2) }, fill, edge, 6)
    ring(122, '#1f3f9a', '#183479')
    ring(84, '#f4f6fb', '#dfe4f0')
    ring(56, '#3aa0c8', '#2b86aa')
    ring(26, '#16161a', '#16161a')
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.beginPath(); ctx.arc(140, 118, 8, 0, Math.PI * 2); ctx.fill()
  },
}

const cherryHeart: StickerArt = {
  width: 280, height: 260,
  draw(ctx) {
    patch(ctx, () => heartPath(ctx, 140, 125, 140), '#f6928a', '#e0473e', 14)
    // stems + leaf
    ctx.strokeStyle = '#3f8f3a'; ctx.lineWidth = 7; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(105, 175); ctx.quadraticCurveTo(120, 110, 150, 80); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(175, 172); ctx.quadraticCurveTo(160, 115, 150, 80); ctx.stroke()
    ctx.fillStyle = '#4fae46'
    ctx.beginPath(); ctx.ellipse(178, 78, 34, 13, -0.35, 0, Math.PI * 2); ctx.fill()
    for (const x of [100, 178]) {
      patch(ctx, () => { ctx.beginPath(); ctx.arc(x, 190, 32, 0, Math.PI * 2) }, '#d3242c', '#a5161d', 5)
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - 11, 178, 7, 0, Math.PI * 2); ctx.fill()
    }
  },
}

const orangeSlice: StickerArt = {
  width: 220, height: 220,
  draw(ctx) {
    patch(ctx, () => { ctx.beginPath(); ctx.arc(110, 110, 102, 0, Math.PI * 2) }, '#fbe3a6', '#f08a12', 14)
    ctx.fillStyle = '#f9a21b'
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2 + 0.06, a1 = ((i + 1) / 8) * Math.PI * 2 - 0.06
      ctx.beginPath(); ctx.moveTo(110, 110); ctx.arc(110, 110, 78, a0, a1); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = '#fff4d6'
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8
      ctx.beginPath(); ctx.ellipse(110 + Math.cos(a) * 46, 110 + Math.sin(a) * 46, 8, 4, a, 0, Math.PI * 2); ctx.fill()
    }
  },
}

const sweetie: StickerArt = {
  width: 420, height: 210,
  draw(ctx) {
    patch(ctx, () => { ctx.beginPath(); ctx.ellipse(210, 105, 196, 92, -0.12, 0, Math.PI * 2) }, '#f9cfd8', '#f0322c', 14)
    ctx.save(); ctx.translate(210, 108); ctx.rotate(-0.12)
    ctx.font = '84px Pacifico, "Brush Script MT", cursive'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ef2b2b'
    ctx.fillText('Sweetie', 0, 0)
    ctx.restore()
  },
}

const beNice: StickerArt = {
  width: 260, height: 260,
  draw(ctx) {
    patch(ctx, () => { ctx.beginPath(); ctx.arc(130, 130, 122, 0, Math.PI * 2) }, '#fbd3dc', '#e3262d', 14)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#d81f26'
    ctx.font = '900 92px Georgia, "Times New Roman", serif'
    ctx.fillText('BE', 130, 108)
    ctx.font = '800 48px Georgia, "Times New Roman", serif'
    ctx.fillText('NICE', 130, 172)
  },
}

const butterflyPatch: StickerArt = {
  width: 380, height: 280,
  draw(ctx) {
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(190, 140); ctx.scale(side, 1)
      patch(ctx, () => { ctx.beginPath(); ctx.moveTo(6, -10); ctx.bezierCurveTo(60, -140, 190, -120, 170, -40); ctx.bezierCurveTo(160, 0, 80, 10, 10, 6); ctx.closePath() }, '#f7b4cf', '#e48ab0', 7)
      patch(ctx, () => { ctx.beginPath(); ctx.moveTo(8, 12); ctx.bezierCurveTo(80, 10, 150, 50, 120, 110); ctx.bezierCurveTo(90, 140, 30, 90, 8, 30); ctx.closePath() }, '#f9c6da', '#e48ab0', 7)
      // little embroidered spots
      for (const [x, y, c] of [[110, -70, '#d6f08c'], [140, -55, '#bfe6ff'], [70, 50, '#d6f08c'], [95, 75, '#bfe6ff'], [80, -40, '#fff3a6']] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, 11, 7, 0.5, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }
    patch(ctx, () => { ctx.beginPath(); ctx.ellipse(190, 150, 11, 62, 0, 0, Math.PI * 2) }, '#e88db3', '#c76a93', 4)
    ctx.strokeStyle = '#c76a93'; ctx.lineWidth = 4; ctx.lineCap = 'round'
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(190, 92); ctx.quadraticCurveTo(190 + side * 14, 60, 190 + side * 32, 50); ctx.stroke() }
  },
}

const cowgirlHat: StickerArt = {
  width: 400, height: 230,
  draw(ctx) {
    const hat = () => {
      ctx.beginPath()
      ctx.moveTo(20, 150)
      ctx.quadraticCurveTo(60, 200, 200, 196)          // brim, bottom
      ctx.quadraticCurveTo(350, 196, 382, 120)
      ctx.quadraticCurveTo(330, 150, 290, 130)
      ctx.bezierCurveTo(300, 40, 250, 14, 215, 40)      // crown, right
      ctx.quadraticCurveTo(195, 55, 175, 38)
      ctx.bezierCurveTo(130, 14, 95, 60, 110, 132)      // crown, left
      ctx.quadraticCurveTo(60, 150, 20, 150)
      ctx.closePath()
    }
    patch(ctx, hat, '#c2185b', '#f07aa8', 12)
    // glitter
    ctx.save(); hat(); ctx.clip()
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(255,160,200,0.5)' : 'rgba(255,255,255,0.45)'
      ctx.fillRect((i * 73) % 400, (i * 151) % 230, 2.5, 2.5)
    }
    ctx.restore()
    // band
    ctx.strokeStyle = '#f07aa8'; ctx.lineWidth = 6
    ctx.beginPath(); ctx.moveTo(112, 128); ctx.quadraticCurveTo(200, 150, 290, 128); ctx.stroke()
    for (const [x, y] of [[150, 80], [205, 100], [250, 70], [80, 170], [150, 178], [240, 178], [320, 160], [190, 60]]) sparkle(ctx, x, y, 11, '#ffffff')
  },
}

const beadedStar: StickerArt = {
  width: 300, height: 300,
  draw(ctx) {
    starPath(ctx, 150, 150, 142, 44, 8)
    ctx.fillStyle = '#8d8f96'; ctx.fill()
    ctx.save(); starPath(ctx, 150, 150, 142, 44, 8); ctx.clip()
    // bugle beads: little silver dashes pointing outwards
    for (let i = 0; i < 260; i++) {
      const a = (i * 2.39996) % (Math.PI * 2)
      const r = 8 + ((i * 37) % 130)
      const x = 150 + Math.cos(a) * r, y = 150 + Math.sin(a) * r
      ctx.strokeStyle = i % 2 ? '#e8eaef' : '#b7bac2'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); ctx.stroke()
    }
    ctx.restore()
    // rhinestones in the middle
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      const x = 150 + Math.cos(a) * (i ? 22 : 0), y = 150 + Math.sin(a) * (i ? 22 : 0)
      const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 9)
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#a9b6c9')
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill()
    }
  },
}

// An embroidered patch: fill the shape, add thread texture, then a thick
// satin-stitched edge. `denim` gives it a woven denim look + a dashed stitch.
function patch(ctx: CanvasRenderingContext2D, path: () => void, fill: string, edge: string, edgeWidth = 10, denim = false) {
  path()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.save()
  path()
  ctx.clip()
  // thread texture: lots of tiny parallel stitches
  ctx.lineWidth = 1.5
  for (let i = 0; i < 900; i++) {
    const x = (i * 47) % 420, y = (i * 89) % 320
    ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)'
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (denim ? 3 : 7), y + (denim ? 3 : -3)); ctx.stroke()
  }
  ctx.restore()
  if (denim) {
    // white running stitch just inside the edge: a thick dashed white line,
    // then most of it painted over again, leaving thin dashes
    ctx.save(); path(); ctx.clip()
    path()
    ctx.lineWidth = edgeWidth * 2.9
    ctx.setLineDash([12, 8])
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineWidth = edgeWidth * 2.3
    ctx.strokeStyle = fill
    ctx.stroke()
    ctx.restore()
  }
  path()
  ctx.lineJoin = 'round'
  ctx.lineWidth = edgeWidth
  ctx.strokeStyle = edge
  ctx.stroke()
  // satin sheen on the edge
  ctx.setLineDash([2, 3])
  ctx.lineWidth = edgeWidth * 0.7
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.stroke()
  ctx.setLineDash([])
}

// A puffy (rounded) star outline
function puffyStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r1: number, r2: number) {
  ctx.beginPath()
  const pts: [number, number][] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? r2 : r1
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  // round every corner by curving through midpoints
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number]
  const start = mid(pts[9], pts[0])
  ctx.moveTo(start[0], start[1])
  for (let i = 0; i < 10; i++) {
    const p = pts[i], m = mid(p, pts[(i + 1) % 10])
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1])
  }
  ctx.closePath()
}

// A faceted rhinestone: flower, heart or star
function gem(ctx: CanvasRenderingContext2D, shape: string, x: number, y: number, r: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  if (shape === 'flower') flowerPath(ctx, 0, 0, r, 5, 0.45)
  else if (shape === 'heart') heartPath(ctx, 0, 0, r)
  else starPath(ctx, 0, 0, r, r * 0.45)
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.35, color)
  g.addColorStop(1, color)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.stroke()
  // facet lines
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke() }
  ctx.restore()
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
export const STICKERS = {
  error404, gitItGirl, doingMyBest, aquariusBaby, knifeChick, bowCat,
  womenInTech, pixelCat, gemCD, bubbleStar,
  daisyPatch, denimFlower, denimStar, clover, evilEye, cherryHeart, orangeSlice,
  sweetie, beNice, butterflyPatch, cowgirlHat, beadedStar,
}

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
