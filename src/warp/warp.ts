// ─────────────────────────────────────────────────────────────
// warp.ts
// The ride from the portfolio into the workspace.
//
//   1. A black hole opens on the left and the whole page gets sucked
//      into it: the colours swirl, shrink and drain away.
//   2. The hole drifts to the middle of the screen. The glass rocket
//      (rocket3d.ts) flies past us, straight into it…
//   3. …spinning around itself as it goes in.
//   4. The hole swallows the screen, black, and the workspace page opens.
//      (Space opening up on the other side is in workspace.html.)
//
// People who prefer reduced motion skip the ride and just go.
// ─────────────────────────────────────────────────────────────

import { createRocketScene, preloadRocket } from './rocket3d'

const FLAG = 'alina-warp' // remembers "came by rocket" for the next page
const SPACE = '#0b0a1a'   // the night sky colour, same as the workspace
const STAR_COLORS = ['#ffffff', '#ffd6e8', '#d9ccff', '#c9f1f4', '#fff1c9']
const RING_COLORS = ['rgba(246,167,200,', 'rgba(201,166,232,', 'rgba(143,211,220,', 'rgba(255,214,170,'] // pink, lilac, aqua, peach

// The ride, in milliseconds:
const SUCK_END = 1150      // 0 → 1150: the page swirls into the hole
const STARS_IN = 850       // stars appear as the page disappears
const HOLE_MOVE = [1150, 1700] // the hole drifts to the centre
const ROCKET_IN = 1350     // the rocket appears near us…
const SPIN_START = 2050    // …flies straight, then starts spinning around itself
const ROCKET_GONE = 2750   // …and it's gone into the hole
const SWALLOW = [2650, 3100] // the hole grows until the whole screen is black
const END = 3150           // next page

// Little helpers for timing curves
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const between = (ms: number, [from, to]: number[]) => clamp((ms - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x) // ease in and out
const easeIn = (x: number) => x * x * x             // slow start, then fast

// Get the rocket model while the visitor is still looking around,
// so it's ready the moment they swipe.
export function getRocketReady() {
  const later = (window as any).requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500))
  later(() => preloadRocket())
}

type Star = { angle: number; distance: number; size: number; color: string; twinkle: number }

export async function warpTo(url: string) {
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
  const small = Math.min(w, h)
  const START = { x: w * 0.16, y: h * 0.5 }  // where the hole opens (left side)
  const CENTRE = { x: w * 0.5, y: h * 0.5 }

  // ── 1. The page gets sucked in (CSS moves the real page) ───────
  const page = document.getElementById('root')!
  const box = page.getBoundingClientRect()
  const behind = { html: document.documentElement.style.background, body: document.body.style.background }
  document.documentElement.style.background = SPACE // what's left behind is space
  document.body.style.background = SPACE
  document.body.style.overflow = 'hidden'
  document.body.style.cursor = 'none'
  page.style.transformOrigin = `${START.x - box.left}px ${START.y - box.top}px` // the hole, in page terms
  page.style.transition = `transform ${SUCK_END}ms cubic-bezier(0.55, 0, 0.85, 0.25), filter ${SUCK_END}ms ease-in`
  page.getBoundingClientRect() // (lets the browser notice the starting point first)
  page.style.transform = 'rotate(-320deg) scale(0.002)'
  page.style.filter = 'saturate(1.6) blur(3px) brightness(0.6)'

  // ── The sky: stars and the black hole (2D canvas) ─────────────
  const sky = document.createElement('canvas')
  sky.setAttribute('aria-hidden', 'true')
  Object.assign(sky.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '10000', pointerEvents: 'none' })
  const ratio = Math.min(window.devicePixelRatio, 2)
  sky.width = w * ratio
  sky.height = h * ratio
  const ctx = sky.getContext('2d')!
  ctx.scale(ratio, ratio)
  document.body.append(sky)

  const diagonal = Math.hypot(w, h)
  const stars: Star[] = Array.from({ length: 360 }, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: 40 + Math.random() * diagonal,
    size: 0.5 + Math.random() * 1.4,
    color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
    twinkle: Math.random() * 10,
  }))

  function drawSky(ms: number, dt: number) {
    const move = smooth(between(ms, HOLE_MOVE))
    const hx = START.x + (CENTRE.x - START.x) * move
    const hy = START.y + (CENTRE.y - START.y) * move
    const opening = smooth(clamp(ms / 450))
    const swallow = easeIn(between(ms, SWALLOW))
    const radius = small * (0.07 + 0.03 * move) * opening + swallow * diagonal
    const pull = 1 + easeIn(between(ms, [ROCKET_IN, ROCKET_GONE])) * 6 // everything gets pulled in faster near the end

    // dark space fades in behind the shrinking page
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = SPACE
    ctx.globalAlpha = smooth(between(ms, [350, SUCK_END]))
    ctx.fillRect(0, 0, w, h)

    // stars slowly swirl and spiral into the hole
    const starsAlpha = between(ms, [STARS_IN, STARS_IN + 500])
    if (starsAlpha > 0) {
      for (const star of stars) {
        star.angle += (dt * 0.6 * pull * 60) / Math.max(star.distance, 30)
        star.distance -= dt * 14 * pull
        if (star.distance < radius * 0.9) { star.distance = diagonal * (0.6 + Math.random() * 0.5); star.angle = Math.random() * Math.PI * 2 }
        ctx.globalAlpha = starsAlpha * (0.55 + 0.45 * Math.sin(ms / 300 + star.twinkle))
        ctx.fillStyle = star.color
        ctx.beginPath()
        ctx.arc(hx + Math.cos(star.angle) * star.distance, hy + Math.sin(star.angle) * star.distance, star.size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    if (radius < 0.5) { ctx.globalAlpha = 1; return }

    // the glowing swirl around the hole (accretion disk)
    ctx.globalCompositeOperation = 'lighter'
    const glow = ctx.createRadialGradient(hx, hy, radius * 0.9, hx, hy, radius * 3.2)
    glow.addColorStop(0, 'rgba(246,167,200,0.55)')
    glow.addColorStop(0.35, 'rgba(201,166,232,0.22)')
    glow.addColorStop(1, 'rgba(143,211,220,0)')
    ctx.globalAlpha = opening * (1 - swallow)
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(hx, hy, radius * 3.2, 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 26; i++) {
      const r = radius * (1.15 + (i % 9) * 0.2)
      const start = (ms / 1000) * (2.6 - (i % 9) * 0.2) * pull + i * 2.4
      ctx.strokeStyle = RING_COLORS[i % RING_COLORS.length] + (0.5 - (i % 9) * 0.04) + ')'
      ctx.lineWidth = 1 + (i % 3)
      ctx.beginPath()
      ctx.ellipse(hx, hy, r, r * 0.92, 0, start, start + 0.7 + (i % 4) * 0.35)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'

    // the hole itself, with a thin bright edge (the "photon ring")
    ctx.globalAlpha = 1
    ctx.fillStyle = '#000000'
    ctx.beginPath()
    ctx.arc(hx, hy, radius, 0, Math.PI * 2)
    ctx.fill()
    const flare = 1 + Math.sin(between(ms, [ROCKET_GONE - 150, ROCKET_GONE + 250]) * Math.PI) * 2.5 // flares as the rocket goes in
    ctx.strokeStyle = 'rgba(255,240,248,0.9)'
    ctx.lineWidth = 1.5 * flare
    ctx.shadowColor = 'rgba(246,167,200,0.9)'
    ctx.shadowBlur = 14 * flare
    ctx.globalAlpha = opening * (1 - swallow)
    ctx.beginPath()
    ctx.arc(hx, hy, radius * 1.02, 0, Math.PI * 2)
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }

  // ── The glass rocket (3D, on top) ─────────────────────────────
  let rocket: ReturnType<typeof createRocketScene> | null = null
  rocketModel.then((geometry) => { if (geometry && !gone) rocket = createRocketScene(geometry, sky) })

  const start = performance.now()
  let last = start
  let gone = false
  function frame(now: number) {
    const ms = now - start
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    drawSky(ms, dt)
    if (rocket) {
      const flight = between(ms, [ROCKET_IN, ROCKET_GONE])
      rocket.update({
        seconds: ms / 1000,
        progress: 0.15 * flight + 0.85 * easeIn(flight), // steady at first, then pulled in hard
        turns: easeIn(between(ms, [SPIN_START, ROCKET_GONE])) * 2.75,
        alpha: between(ms, [ROCKET_IN, ROCKET_IN + 220]) * (1 - between(ms, [ROCKET_GONE - 120, ROCKET_GONE])),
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
    document.documentElement.style.background = behind.html
    document.body.style.background = behind.body
    document.body.style.overflow = ''
    document.body.style.cursor = ''
    delete document.documentElement.dataset.warping
  }, { once: true })
}

// The landing (space opening up on the workspace) lives in an inline
// script at the top of workspace.html, so it starts on the very first frame.
