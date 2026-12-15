// ─────────────────────────────────────────────────────────────
// warp.ts
// The rocket ride from the portfolio to the workspace.
//
//   1. The page drifts gently to the left. The head and words melt away,
//      so you only see the colours… and then the colours slowly morph
//      out into black, and the black stays for a moment.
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
const MELT = 1300        // 0 → 1300: drifting left, head and words melt into just colours
const MORPH_END = 2900   // 1300 → 2900: the colours slowly morph out into black
const STARS_IN = 2700    // stars twinkle in on the black
const GLIDE_START = 3200 // the rocket glides in from the left…
const SWAY = 4200        // …sways in place, rumbling…
const BLAST = 5400       // …and blasts off to the right
const END = 6500         // full warp → next page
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

  // ── 1. Drift left, melt, morph into black (moves the real page) ──
  const page = document.getElementById('root')!
  const box = page.getBoundingClientRect()
  const before = { html: document.documentElement.style.background, body: document.body.style.background }
  document.documentElement.style.background = '#000000' // what the page leaves behind as it drifts: plain black
  document.body.style.background = '#000000'
  document.body.style.overflow = 'hidden'
  page.style.transformOrigin = `${w / 2 - box.left}px ${h / 2 - box.top}px` // the middle of the screen
  const melted = MELT / MORPH_END
  const pageRide = page.animate([
    { offset: 0, transform: 'translateX(0) scale(1)', filter: 'blur(0px) saturate(1) brightness(1) hue-rotate(0deg)' },
    // the head and words blur away: just the colours are left
    { offset: melted, transform: 'translateX(-16vw) scale(1.06)', filter: 'blur(22px) saturate(1.35) brightness(0.95) hue-rotate(0deg)', easing: 'ease-in-out' },
    // the colours keep drifting and slowly morph, shifting hue as they fade…
    { offset: melted + (1 - melted) * 0.6, transform: 'translateX(-27vw) scale(1.16)', filter: 'blur(36px) saturate(1.1) brightness(0.55) hue-rotate(30deg)', easing: 'ease-in' },
    // …out into black
    { offset: 1, transform: 'translateX(-34vw) scale(1.25)', filter: 'blur(48px) saturate(0.7) brightness(0) hue-rotate(50deg)' },
  ], { duration: MORPH_END, fill: 'forwards' })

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
        flame: ms < BLAST ? 1 + clamp((ms - SWAY) / 900) * 0.6 : 2.4,           // flame grows as it powers up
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
    pageRide.cancel()
    page.style.transformOrigin = ''
    document.documentElement.style.background = before.html
    document.body.style.background = before.body
    document.body.style.overflow = ''
    delete document.documentElement.dataset.warping
  }, { once: true })
}

// The landing (streaks slowing down into the workspace) lives in an inline
// script at the top of workspace.html, so it starts on the very first frame.
