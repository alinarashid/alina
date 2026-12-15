// ─────────────────────────────────────────────────────────────
// warp.ts
// The rocket ride between the portfolio and the workspace.
//
//   warpTo(url)  — on the portfolio: a little rocket rumbles, then blasts
//                  off to the right while the stars stretch into streaks
//                  and race past faster and faster… flash… new page.
//   The landing on the workspace side is in workspace.html (inline script).
//
// Plain canvas + a small inline SVG rocket; no libraries.
// People who prefer reduced motion skip the ride and just go.
// ─────────────────────────────────────────────────────────────

const FLAG = 'alina-warp' // remembers "came by rocket" for the next page
const COLORS = ['#ffffff', '#ffd6e8', '#d9ccff', '#c9f1f4', '#fff1c9']
const SPACE = '#0b0a1a'

type Star = { x: number; y: number; depth: number; color: string }

function makeCanvas(z: number) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: String(z), pointerEvents: 'none' })
  const ratio = Math.min(window.devicePixelRatio, 2)
  canvas.width = window.innerWidth * ratio
  canvas.height = window.innerHeight * ratio
  const ctx = canvas.getContext('2d')!
  ctx.scale(ratio, ratio)
  document.body.append(canvas)
  return { canvas, ctx, w: window.innerWidth, h: window.innerHeight }
}

function makeStars(w: number, h: number, count = 420): Star[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    depth: 0.2 + Math.random() * 0.8, // near stars move faster
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }))
}

// Moving right = stars rush left, with streaks trailing behind them (to the right)
// fade: 0 = invisible, 1 = fully bright (used to let the stars twinkle in)
function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], w: number, h: number, speed: number, dt: number, fade = 1) {
  for (const star of stars) {
    star.x -= speed * star.depth * dt
    const tail = Math.max(1.5, speed * star.depth * 0.045)
    if (star.x + tail < 0) { star.x = w + Math.random() * w * 0.3; star.y = Math.random() * h }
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

// A cute rocket, pointing right, with a flickering flame (our own drawing)
const ROCKET_SVG = `
<svg viewBox="0 0 220 120" width="220" height="120" xmlns="http://www.w3.org/2000/svg">
  <g class="warp-flame">
    <ellipse cx="40" cy="60" rx="38" ry="15" fill="#ffb36b"/>
    <ellipse cx="50" cy="60" rx="24" ry="9" fill="#fff1a8"/>
  </g>
  <path d="M70 34 L52 14 L92 30 Z" fill="#c9a6e8"/>
  <path d="M70 86 L52 106 L92 90 Z" fill="#c9a6e8"/>
  <path d="M62 38 H150 C182 38 204 50 212 60 C204 70 182 82 150 82 H62 C56 82 54 76 54 60 C54 44 56 38 62 38 Z" fill="#fbf6ee"/>
  <path d="M168 40 C190 44 205 52 212 60 C205 68 190 76 168 80 C174 68 174 52 168 40 Z" fill="#f6a7c8"/>
  <circle cx="128" cy="60" r="15" fill="#8fd3dc" stroke="#c9a6e8" stroke-width="6"/>
  <circle cx="123" cy="55" r="4" fill="#ffffff" opacity="0.8"/>
  <rect x="80" y="54" width="22" height="12" rx="6" fill="#f6a7c8"/>
</svg>`

function addRocketStyles() {
  if (document.getElementById('warp-styles')) return
  const style = document.createElement('style')
  style.id = 'warp-styles'
  style.textContent = `
    .warp-rocket { position: fixed; top: 50%; left: 0; z-index: 10001; pointer-events: none; transform: translate(-260px, -50%); }
    .warp-flame { transform-origin: 78px 60px; animation: warp-flicker 0.08s infinite alternate; }
    @keyframes warp-flicker { from { transform: scaleX(0.85); } to { transform: scaleX(1.25); } }
  `
  document.head.append(style)
}

const ease = (t: number) => t * t * t // slow start, then really fast

export function warpTo(url: string) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { window.location.href = url; return }
  try { sessionStorage.setItem(FLAG, '1') } catch { /* private mode: no landing effect, that's fine */ }
  // start fetching the next page now, so it's ready when we arrive
  const prefetch = document.createElement('link')
  prefetch.rel = 'prefetch'
  prefetch.href = url
  document.head.append(prefetch)

  addRocketStyles()
  const { canvas, ctx, w, h } = makeCanvas(10000)
  const stars = makeStars(w, h)
  const rocket = document.createElement('div')
  rocket.className = 'warp-rocket'
  rocket.innerHTML = ROCKET_SVG
  document.body.append(rocket)
  document.body.style.overflow = 'hidden'

  // The ride, in milliseconds:
  const FADE_END = 900     // 0 → 900: the page's colours melt into black
  const STARS_IN = 700     // stars start to twinkle in as it gets dark
  const GLIDE_START = 1000 // then the rocket glides in from the left…
  const RUMBLE = 1500      // …rumbles in place…
  const BLAST = 2100       // …and blasts off to the right
  const END = 2850         // full warp → next page

  // 1) the colours drain out of the page while it dims (CSS does this part)
  const page = document.getElementById('root')
  if (page) {
    page.style.transition = `filter ${FADE_END}ms ease-in-out`
    page.style.filter = 'saturate(0) brightness(0.25)'
  }

  const smooth = (x: number) => x * x * (3 - 2 * x) // gentle ease in and out
  const clamp = (x: number) => Math.min(1, Math.max(0, x))
  const start = performance.now()
  let last = start
  let gone = false
  function frame(now: number) {
    const ms = now - start
    const dt = (now - last) / 1000
    last = now
    ctx.clearRect(0, 0, w, h)
    // the dark sky slowly covers the (now grey) page
    ctx.fillStyle = SPACE
    ctx.globalAlpha = smooth(clamp(ms / FADE_END))
    ctx.fillRect(0, 0, w, h)
    // 2) stars: fade in drifting, then streak past faster and faster after blast-off
    const speed = 60 + ease(clamp((ms - BLAST) / (END - BLAST - 100))) * 8940 // ends at 9000, the landing's cruise speed
    drawStars(ctx, stars, w, h, speed, dt, clamp((ms - STARS_IN) / 500))
    // 3) the rocket: glides in, rumbles, then blasts off to the right
    const shake = ms < BLAST ? (Math.random() - 0.5) * 6 * clamp((ms - GLIDE_START) / 600) : (Math.random() - 0.5) * 3
    let x: number
    if (ms < GLIDE_START) x = -260                                                          // waiting off-screen
    else if (ms < RUMBLE) x = -260 + (w * 0.28 + 260) * (1 - Math.pow(1 - (ms - GLIDE_START) / (RUMBLE - GLIDE_START), 3))
    else if (ms < BLAST) x = w * 0.28
    else x = w * 0.28 + Math.pow((ms - BLAST) / (END - BLAST - 150), 2.4) * (w * 0.9)
    rocket.style.transform = `translate(${x + shake}px, calc(-50% + ${shake}px))`
    // 4) a soft pink-white flash right at blast-off, fading back into streaking
    //    space, so the hand-off to the workspace (same dark sky) is seamless
    const f = (ms - BLAST - 50) / 550
    const flash = f > 0 && f < 1 ? Math.sin(f * Math.PI) * 0.85 : 0
    if (flash > 0) {
      ctx.fillStyle = '#fff4fa'
      ctx.globalAlpha = flash
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
    }
    if (ms >= END && !gone) { gone = true; window.location.href = url; return }
    if (!gone) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  // if the visitor comes Back to this page later, don't leave the overlay up
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) { canvas.remove(); rocket.remove(); document.body.style.overflow = ''; if (page) { page.style.filter = ''; page.style.transition = '' } }
  }, { once: true })
}

// The landing (streaks slowing down on the workspace) lives in an inline
// script at the top of workspace.html, so it starts on the very first frame.
