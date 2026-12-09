// ─────────────────────────────────────────────────────────────
// nameTexture.ts
// Draws your name onto an invisible 2D canvas, the same size as
// the screen. The shader uses that drawing as a "texture" (a
// picture it can read from) so the name can dissolve.
//
// Two styles (set in palette.ts):
//   handwriting → draws your PNG
//   font        → types your name in a big bold font
// ─────────────────────────────────────────────────────────────

import { nameArt } from './palette'

export async function drawNameCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')
  if (!context) return canvas

  try {
    if (nameArt.style === 'font') {
      await drawFontName(context, width, height)
    } else {
      await drawHandwrittenName(context, width, height)
    }
  } catch {
    // If anything fails to load, the liquid still shows. No crash.
  }

  return canvas
}

// ── Style 1: your handwriting PNG ──────────────────────────────

let cachedImage: Promise<HTMLImageElement> | null = null

function loadNameImage() {
  if (!cachedImage) {
    cachedImage = new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = nameArt.image
    })
  }
  return cachedImage
}

async function drawHandwrittenName(context: CanvasRenderingContext2D, width: number, height: number) {
  const image = await loadNameImage()

  // A set share of the screen width, but shrink it if too tall (phones).
  let drawWidth = width * nameArt.widthOfScreen
  let drawHeight = drawWidth * (image.height / image.width)
  const maxHeight = height * nameArt.maxHeightOfScreen
  if (drawHeight > maxHeight) {
    drawHeight = maxHeight
    drawWidth = drawHeight * (image.width / image.height)
  }

  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
}

// ── Style 2: a big bold font ───────────────────────────────────

async function drawFontName(context: CanvasRenderingContext2D, width: number, height: number) {
  // Wait for the font file, or the canvas would use a fallback font.
  await document.fonts.load(`${nameArt.fontWeight} 100px "${nameArt.font}"`)

  // Make the letters wide ("expanded"), like Propagande's wordmark.
  // (Browsers that don't support this just use normal width.)
  if ('fontStretch' in context) {
    ;(context as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = 'expanded'
  }

  // Measure at 100px, then scale so the word spans the chosen width.
  context.font = `${nameArt.fontWeight} 100px "${nameArt.font}", sans-serif`
  const widthAt100 = context.measureText(nameArt.text).width
  const fontSize = (100 * width * nameArt.fontWidthOfScreen) / widthAt100

  context.font = `${nameArt.fontWeight} ${fontSize}px "${nameArt.font}", sans-serif`
  context.fillStyle = 'white' // the shader only reads "is there ink here?"
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(nameArt.text, width / 2, height / 2)
}
