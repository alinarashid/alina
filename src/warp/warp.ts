// ─────────────────────────────────────────────────────────────
// warp.ts
// The rocket ride from the portfolio to the workspace.
//
//   1. The page's colours sweep away to the left, and black comes in
//      behind them from the right, until it's all night sky.
//   2. Stars twinkle in. The glass rocket (rocket3d.ts) glides in,
//      sways gently, rumbling…
//   3. …and blasts off to the right. The stars stretch into streaks,
//      faster and faster: we're zooming into space…
//   4. …and land on the workspace (the landing is in workspace.html).
//
// People who prefer reduced motion skip the ride and just go.
// ─────────────────────────────────────────────────────────────

import { createRocketScene, preloadRocket } from './rocket3d'

const FLAG = 'alina-warp' // remembers "came by rocket" for the next page
const SPACE = '#0b0a1a'   // the night sky colour, same as the workspace
const COLORS = ['#ffffff', '#ffd6e8', '#d9ccff', '#c9f1f4', '#fff1c9']

// The ride, in milliseconds:
const SWEEP_END = 1000   // 0 → 1000: colours sweep left, black comes in
const STARS_IN = 750     // stars twinkle in as it gets dark
const GLIDE_START = 1050 // the rocket glides in from the left…
const SWAY = 1600        // …sways in place, rumbling…
const BLAST = 2300       // …and blasts off to the right
const END = 3050         // full warp → next page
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
  try { sessionStorage.setItem(FLAG, '1') } catch { /* private mode: no landing effect, that's fine */ }
  // start fetching the next page now, so it's ready when we arrive
  const prefetch = document.createElement('link')
  prefetch.rel = 'prefetch'
  prefetch.href = url
  document.head.append(prefetch)
  const rocketModel = preloadRocket()

  const w = window.innerWidth
  const h = window.innerHeight

  // ── 1. The colours sweep to the left (CSS moves the real page) ──
  const page = document.getElementById('root')!
  const box = page.getBoundingClientRect()
  const before = { html: document.documentElement.style.background, body: document.body.style.background }
  document.documentElement.style.background = SPACE // what's left behind is night sky
  document.body.style.background = SPACE
  document.body.style.overflow = 'hidden'
  page.style.transformOrigin = `0px ${h / 2 - box.top}px` // pivot on the middle of the screen, left edge
  page.style.transition = `transform ${SWEEP_END}ms cubic-bezier(0.6, 0, 0.85, 0.35), filter ${SWEEP_END}ms ease-in`
  page.getBoundingClientRect() // (lets the browser notice the starting point first)
  page.style.transform = 'translateX(-95vw) skewX(18deg) scaleX(1.8)' // smeared and stretched as it goes
  page.style.filter = 'blur(10px) saturate(1.5) brightness(0.55)'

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

    // the black comes in from the right, chasing the colours to the left
    const sweep = easeIn(clamp(ms / SWEEP_END))
    const edge = w * 1.4 - sweep * w * 2.0 // where the black begins (moves right → past the left edge)
    const soft = w * 0.45                  // a soft, wide edge
    const wipe = ctx.createLinearGradient(edge, 0, edge + soft, 0)
    wipe.addColorStop(0, 'rgba(11,10,26,0)')
    wipe.addColorStop(1, 'rgba(11,10,26,1)')
    ctx.fillStyle = wipe
    ctx.fillRect(0, 0, w, h)

    // stars: twinkle in, drift, then streak past faster and faster after blast-off
    const speed = 60 + easeIn(clamp((ms - BLAST) / (END - BLAST - 100))) * (CRUISE - 60)
    drawStars(ctx, stars, w, h, speed, dt, clamp((ms - STARS_IN) / 500))

    // a soft pink-white flash right at blast-off, fading back into streaking space
    const f = (ms - BLAST - 40) / 550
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
      else x = rest + Math.pow((ms - BLAST) / (END - BLAST - 200), 2.4) * w * 1.1
      const rumble = ms > SWAY - 200 && ms < BLAST ? (Math.random() - 0.5) * 4 : 0
      const swaying = ms < BLAST ? 1 : Math.max(0, 1 - (ms - BLAST) / 300) // straightens out to blast off
      rocket.update({
        x: x + rumble,
        y: h / 2 + Math.sin(ms / 380) * 10 * swaying + rumble,
        pitch: Math.sin(ms / 420) * 0.12 * swaying,           // nose bobbing up and down
        spin: Math.sin(ms / 650) * 0.5 * swaying + Math.max(0, ms - BLAST) / 120, // rocking, then a spin as it zooms off
        flame: ms < BLAST ? 1 + clamp((ms - SWAY) / 600) * 0.6 : 2.4,           // flame grows as it powers up
        alpha: clamp((ms - GLIDE_START) / 200),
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
    Object.assign(page.style, { transform: '', filter: '', transition: '', transformOrigin: '' })
    document.documentElement.style.background = before.html
    document.body.style.background = before.body
    document.body.style.overflow = ''
    delete document.documentElement.dataset.warping
  }, { once: true })
}

// The landing (streaks slowing down into the workspace) lives in an inline
// script at the top of workspace.html, so it starts on the very first frame.
