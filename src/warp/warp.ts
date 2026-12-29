// ─────────────────────────────────────────────────────────────
// warp.ts
// The rocket ride from the portfolio to the workspace.
//
//   1. The head melts back into the liquid. Then the liquid gets dragged
//      to the left, like your hand pulling it
//      (src/paint: the shader smears it into streaks). The colours drain
//      away to the left and the black stays behind.
//   2. Stars twinkle in. The glass rocket (rocket3d.ts) glides in,
//      sways gently…
//   3. …and blasts off to the right. The stars stretch into streaks,
//      faster and faster: we're zooming into space…
//   4. …and land on the workspace (the landing is in workspace.html).
//
// People who prefer reduced motion skip the ride and just go.
// ─────────────────────────────────────────────────────────────

import { createRocketScene, preloadRocket } from './rocket3d'
import { paintColors } from '../paint/palette'

const FLAG = 'alina-warp' // remembers "came by rocket" for the next page
const SPACE = paintColors.base // the night sky = the homepage's background colour (the liquid's deep water)
const COLORS = ['#ffffff', '#ffd6e8', '#d9ccff', '#c9f1f4', '#fff1c9']

// The ride, in milliseconds:
const MORPH_END = 4900   // 0 → 4900: the head melts into the liquid, then the liquid is dragged left and the colours drain into black
const STARS_IN = 4700    // stars twinkle in on the black
const GLIDE_START = 5200 // the rocket glides in from the left…
const SWAY = 6200        // …sways in place, rumbling…
const BLAST = 7400       // …and blasts off to the right
const END = 8500         // full warp → next page
const CRUISE = 9000      // star speed at the hand-off (the landing starts at this speed)

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x) // ease in and out
const easeIn = (x: number) => x * x * x             // slow start, then really fast

// Get the rocket model while the visitor is still looking around,
// so it's ready the moment they swipe.
export function getRocketReady() {
  const later = (window as any).requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500))
  later(() => preloadRocket())
}

// Download the next page and everything it needs (its code and styles) during
// the ride. The browser keeps the files, so the next page opens straight away.
async function fetchAhead(url: string) {
  try {
    const html = await (await fetch(url)).text()
    const page = new DOMParser().parseFromString(html, 'text/html')
    page.querySelectorAll('script[src], link[rel="modulepreload"], link[rel="stylesheet"]').forEach((el) => {
      const file = el.getAttribute('src') ?? el.getAttribute('href')
      if (file) fetch(file).catch(() => {}) // no luck? the next page just loads it itself
    })
  } catch { /* offline or blocked: the ride still works */ }
}

type Star = { x: number; y: number; depth: number; color: string }

// Moving right = stars rush left, with streaks trailing behind them (to the right)
function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], w: number, h: number, speed: number, dt: number, fade: number) {
  for (const star of stars) {
    star.x -= speed * star.depth * dt
    const tail = Math.max(1.5, speed * star.depth * 0.045)
    if (star.x + tail < 0) { star.x = w + Math.random() * w * 0.3; star.y = Math.random() * h }
    if (fade <= 0) continue
    ctx.strokeStyle = star.color
    ctx.globalAlpha = (0.35 + star.depth * 0.65) * fade
    ctx.lineWidth = 0.6 + star.depth * 1.6
    ctx.beginPath()
    ctx.moveTo(star.x, star.y)
    ctx.lineTo(star.x + tail, star.y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export function warpTo(url: string) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { window.location.href = url; return }
  if (document.documentElement.dataset.warping) return // already on our way
  document.documentElement.dataset.warping = '1'
  // the workspace lands in this same sky colour
  try { sessionStorage.setItem(FLAG, SPACE) } catch { /* private mode: no landing effect, that's fine */ }
  fetchAhead(url) // start downloading the next page now, so it's ready when we arrive
  const rocketModel = preloadRocket()

  const w = window.innerWidth
  const h = window.innerHeight

  // ── 1. Drag the liquid to the left ────────────────────────────
  const page = document.getElementById('root')!
  const before = { html: document.documentElement.style.background, body: document.body.style.background }
  document.documentElement.style.background = SPACE
  document.body.style.background = SPACE
  document.body.style.overflow = 'hidden'
  document.documentElement.classList.add('warp-swiping') // the words on top fade out (styles.css)
  let pageRide: Animation | null = null
  const onTheLiquid = window.scrollY < h * 0.6 // still on the homepage's liquid (not down in the gallery)
  if (onTheLiquid) {
    window.dispatchEvent(new CustomEvent('liquid-sweep', { detail: { duration: MORPH_END - 100 } }))
  } else {
    // in the gallery there's no liquid to drag: the page itself slides off to the left
    pageRide = page.animate([
      { transform: 'translateX(0)', opacity: 1 },
      { transform: 'translateX(-60vw)', opacity: 0 },
    ], { duration: MORPH_END - 400, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' })
  }

  // ── The sky (2D canvas): the black coming in, stars, the flash ──
  const sky = document.createElement('canvas')
  sky.setAttribute('aria-hidden', 'true')
  Object.assign(sky.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '10000', pointerEvents: 'none' })
  const ratio = Math.min(window.devicePixelRatio, 2)
  sky.width = w * ratio
  sky.height = h * ratio
  const ctx = sky.getContext('2d')!
  ctx.scale(ratio, ratio)
  document.body.append(sky)

  const stars: Star[] = Array.from({ length: 420 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    depth: 0.2 + Math.random() * 0.8, // near stars move faster
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }))

  // ── The glass rocket (3D, on top) ─────────────────────────────
  let rocket: ReturnType<typeof createRocketScene> | null = null
  let gone = false
  rocketModel.then((geometry) => { if (geometry && !gone) rocket = createRocketScene(geometry, sky) })

  const start = performance.now()
  let last = start
  function frame(now: number) {
    const ms = now - start
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    ctx.clearRect(0, 0, w, h)

    // the night sky settles in as the colours die out (so it's truly black after)
    ctx.fillStyle = SPACE
    ctx.globalAlpha = smooth(clamp((ms - (MORPH_END - 500)) / 500)) // only right at the end
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1

    // stars: twinkle in, drift, then streak past faster and faster after blast-off
    const speed = 60 + easeIn(clamp((ms - BLAST) / (END - BLAST - 100))) * (CRUISE - 60)
    drawStars(ctx, stars, w, h, speed, dt, clamp((ms - STARS_IN) / 500))

    // a soft pink-white flash right at blast-off, fading back into streaking space
    const f = (ms - BLAST - 60) / 750
    if (f > 0 && f < 1) {
      ctx.fillStyle = '#fff4fa'
      ctx.globalAlpha = Math.sin(f * Math.PI) * 0.8
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
    }

    // the rocket: glides in, sways in place, then blasts off to the right
    if (rocket) {
      const rest = w * 0.32
      let x: number
      if (ms < SWAY) x = -w * 0.25 + (rest + w * 0.25) * (1 - Math.pow(1 - clamp((ms - GLIDE_START) / (SWAY - GLIDE_START)), 3))
      else if (ms < BLAST) x = rest
      else x = rest + Math.pow((ms - BLAST) / (END - BLAST - 300), 2.4) * w * 1.1
      const rumble = ms > SWAY - 200 && ms < BLAST ? (Math.random() - 0.5) * 4 : 0
      const swaying = ms < BLAST ? 1 : Math.max(0, 1 - (ms - BLAST) / 300) // straightens out to blast off
      rocket.update({
        x: x + rumble,
        y: h / 2 + Math.sin(ms / 520) * 12 * swaying + rumble,
        pitch: Math.sin(ms / 560) * 0.12 * swaying,           // nose bobbing up and down
        spin: Math.sin(ms / 850) * 0.5 * swaying + Math.max(0, ms - BLAST) / 160, // rocking, then a spin as it zooms off
        alpha: clamp((ms - GLIDE_START) / 300),
        seconds: ms / 1000,
      })
    }

    if (ms >= END && !gone) { gone = true; window.location.href = url; return }
    if (!gone) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  // if the visitor comes Back to this page later, put everything back
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return
    sky.remove()
    rocket?.dispose()
    pageRide?.cancel()
    document.documentElement.classList.remove('warp-swiping')
    document.documentElement.style.background = before.html
    document.body.style.background = before.body
    document.body.style.overflow = ''
    delete document.documentElement.dataset.warping
    window.dispatchEvent(new Event('liquid-reset')) // src/paint/usePaintCanvas.ts
  }, { once: true })
}

// The landing (streaks slowing down into the workspace) lives in an inline
// script at the top of workspace.html, so it starts on the very first frame.
