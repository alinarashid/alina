// ─────────────────────────────────────────────────────────────
// swipe.ts
// Swipe LEFT anywhere on the portfolio → rocket ride to the workspace.
//
//   • Trackpad / mouse: a clear sideways scroll (two fingers sliding left).
//     Normal up/down scrolling never counts, even if it drifts a little.
//   • Phones: a quick finger swipe from right to left.
//
// Sideways scrollers on the page (like the gallery tabs on phones) keep
// working normally: swipes that start inside them are ignored.
// ─────────────────────────────────────────────────────────────

import { warpTo } from './warp'

const WHEEL_DISTANCE = 240 // how far you have to swipe on a trackpad
const TOUCH_DISTANCE = 90  // how far a finger has to travel on a phone
const PAUSE_RESET_MS = 350 // stop swiping for this long and the count starts over

// Is this element (or one around it) something that scrolls sideways itself?
function insideSideScroller(target: EventTarget | null) {
  let el = target instanceof Element ? target : null
  while (el && el !== document.body) {
    const overflowX = getComputedStyle(el).overflowX
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth) return true
    el = el.parentElement
  }
  return false
}

export function enableSwipeToWarp(url: string) {
  let launched = false
  const launch = () => {
    if (launched) return
    launched = true
    warpTo(url)
  }

  // Trackpad: add up the sideways movement while it's clearly sideways
  let total = 0
  let lastWheel = 0
  const onWheel = (event: WheelEvent) => {
    const now = performance.now()
    if (now - lastWheel > PAUSE_RESET_MS) total = 0
    lastWheel = now
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.5
    if (!sideways || insideSideScroller(event.target)) { total = 0; return }
    total += event.deltaX // positive = fingers moving left
    if (total > WHEEL_DISTANCE) launch()
  }

  // Phone: remember where the finger started, check where it ended
  let start: { x: number; y: number; time: number } | null = null
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0]
    start = event.touches.length === 1 && !insideSideScroller(event.target)
      ? { x: touch.clientX, y: touch.clientY, time: performance.now() }
      : null
  }
  const onTouchEnd = (event: TouchEvent) => {
    if (!start) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    const quick = performance.now() - start.time < 700
    start = null
    if (quick && dx < -TOUCH_DISTANCE && Math.abs(dx) > Math.abs(dy) * 2) launch()
  }

  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  return () => {
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('touchstart', onTouchStart)
    window.removeEventListener('touchend', onTouchEnd)
  }
}
