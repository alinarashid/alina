// ─────────────────────────────────────────────────────────────
// palette.ts
// All the "knobs" for the hero live here, so you can tweak the
// look without touching the shader code.
// ─────────────────────────────────────────────────────────────

// The liquid's palettes. Each one has 5 roles:
//   base   = the deep water (darkest, most of the screen)
//   main   = the widest band of color, the dominant one
//   soft   = the lighter highlights
//   peak   = the brightest tips of the swirls
//   accent = a rare pop that rides the strongest swirls
// plus `name`: the color of your handwriting.
export const palettes = {
  midnightBloom: { base: '#04060b', main: '#1b3a6b', soft: '#f2b8d4', peak: '#f5e08c', accent: '#e07a6b', name: '#f5efe6' },
  redSilk:       { base: '#0a0506', main: '#6b0f1a', soft: '#e63946', peak: '#ffd6c9', accent: '#f4a261', name: '#fff4ec' },
  truckArt:      { base: '#070a14', main: '#0b6e6e', soft: '#e0267d', peak: '#f6a800', accent: '#12b5cb', name: '#fff6e0' },
  flowerField:   { base: '#0b0a12', main: '#3a6bff', soft: '#c9b8f2', peak: '#ffd23f', accent: '#f2b8d4', name: '#fffaf0' },
  winterBreeze:  { base: '#05080c', main: '#23415a', soft: '#a8d8f0', peak: '#f5efe6', accent: '#e07a6b', name: '#f5efe6' },
  auroraNight:   { base: '#03060a', main: '#0e4d4a', soft: '#6ee7b7', peak: '#e0f2fe', accent: '#c084fc', name: '#f0fdf9' },
  goldenDusk:    { base: '#0c0706', main: '#7a2e1c', soft: '#f4a261', peak: '#ffe8a3', accent: '#e63946', name: '#fff4e6' },
  // Chalk white: like oil on a white dish. Name in charcoal ink so it shows.
  chalkWhite:    { base: '#ece8e0', main: '#dcd7ce', soft: '#bdb8b0', peak: '#fbfaf7', accent: '#a9a3c4', name: '#18181b' },
  oilSlick:      { base: '#070709', main: '#1a1a24', soft: '#6b6b80', peak: '#e8e8f0', accent: '#9aa0b8', name: '#efece6' }, // name = chalk white
}

export type PaletteName = keyof typeof palettes

// The palette the site uses. Change this one word to switch the whole look.
// ── Background: black oil or chalk white? ───────────────────
// 'dark'  = black oil slick (the original)
// 'chalk' = chalk-white background, charcoal name, pastel oil sheen
// Flip it here, or try ?bg=chalk / ?bg=dark in the URL.
const BACKGROUND: 'dark' | 'chalk' = 'dark'
const bgFromUrl = new URLSearchParams(window.location.search).get('bg')
export const theme: 'dark' | 'chalk' = bgFromUrl === 'chalk' || bgFromUrl === 'dark' ? bgFromUrl : BACKGROUND
export const isChalk = theme === 'chalk'

// The gallery's wall color. The dive into the head fades into this,
// so it must match --ink inside .gallery in styles.css.
export const GALLERY_WHITE = '#ece8e0'
// Tell the CSS which look we're in (it swaps its colors to match).
document.documentElement.dataset.theme = theme

const chosenPalette: PaletteName = isChalk ? 'chalkWhite' : 'oilSlick'

// While you're deciding: add ?palette=truckArt (any name above) to the URL
// to try one without editing code. Delete this later if you want.
const fromUrl = new URLSearchParams(window.location.search).get('palette') as PaletteName | null
export const paintColors = palettes[fromUrl && fromUrl in palettes ? fromUrl : chosenPalette]

// Oil-on-water shimmer (thin-film rainbow). Try ?oil=0.6 in the URL.
const oilFromUrl = new URLSearchParams(window.location.search).get('oil')
const chalkFromUrl = new URLSearchParams(window.location.search).get('chalk')

export const paintSettings = {
  // 0 = just the palette colors, 1 = full rainbow oil sheen.
  iridescence: oilFromUrl !== null ? Number(oilFromUrl) : 1,
  // How many rainbow bands. More = finer, more "oily" rings.
  oilBands: 2.2,

  // Chalk dust on the black (it doesn't move, it's the "board"). 0 = smooth black.
  chalk: chalkFromUrl !== null ? Number(chalkFromUrl) : 0.14,

  speed: 0.12,        // how fast the liquid drifts all the time
  // Entrance: when the curtain lifts, the oil swirls this many times faster,
  // then settles back to normal over ~2 seconds. Makes the reveal feel alive.
  entranceBoost: 4,
  zoom: 2.2,          // how big the swirls are. Bigger = smaller swirls
  cursorPull: 0.9,    // how much the liquid leans toward the cursor
  grain: 0.07,        // film grain. Propagande-style grit. 0 = clean
  meltSpeed: 0.6,      // how much moving it takes to dissolve your name. Lower = takes longer
  meltSmoothness: 0.008, // how gently it fades (smaller = slower, softer fade)
  comesBack: false,   // false = once it's gone, it stays gone (until the page reloads)
  reformSpeed: 0.985, // only used if comesBack is true

  // The 3D head's entrance: it morphs up out of the liquid as your name finishes.
  headStartsAt: 0.8,       // start forming when the name is this melted (0..1), so they overlap
  headFormSeconds: 1.4,    // how long the morph takes. Quick and smooth.

  // No mouse movement for this many seconds? The name dissolves on its own.
  autoDissolveAfter: 6,
}

// Your name: two looks to compare.
//   'handwriting' = your Procreate PNG (Dry Ink)
//   'font'        = a big, bold grotesk wordmark (Propagande-style)
// Try both live with ?name=handwriting or ?name=font in the URL.
const NAME_STYLE: 'handwriting' | 'font' = 'handwriting'
const nameFromUrl = new URLSearchParams(window.location.search).get('name')

export const nameArt = {
  style: nameFromUrl === 'font' || nameFromUrl === 'handwriting' ? nameFromUrl : NAME_STYLE,

  // Handwriting settings
  image: '/name.png',
  widthOfScreen: 0.62, // how wide your name is, as a fraction of the screen width
  maxHeightOfScreen: 0.4, // ...but never taller than this (for tall phone screens)

  // Font settings
  // Propagande uses "Lay" (a paid font). Archivo Expanded is a free lookalike.
  text: 'ALINA RASHID',
  font: 'Archivo Variable',
  fontWeight: 800,
  fontWidthOfScreen: 0.92, // the wordmark spans almost edge to edge, like Propagande
}

// "#e07a6b" -> [0.88, 0.48, 0.42]
export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16)
  const red = (value >> 16) & 255
  const green = (value >> 8) & 255
  const blue = value & 255
  return [red / 255, green / 255, blue / 255]
}
