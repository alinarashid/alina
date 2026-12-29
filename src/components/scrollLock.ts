// ─────────────────────────────────────────────────────────────
// scrollLock.ts
// Freezes the page so it can't be scrolled at all (used by the loader).
//
//   • CSS: html and body can't overflow (styles.css, html.scroll-locked)
//   • wheel + touch: blocked here too, because iPhone Safari ignores
//     "overflow: hidden" and lets you drag the page anyway
//   • keyboard: space, arrows, Page Up/Down, Home and End are blocked
//   • anything else that moves the page (a project inside a frame can pull
//     it down by focusing its own text box, Lunna does): put back at the top
//
// lockScrolling() gives back a function that unlocks everything again.
// ─────────────────────────────────────────────────────────────

const SCROLL_KEYS = [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']

export function lockScrolling() {
  const html = document.documentElement
  const block = (event: Event) => { if (event.cancelable) event.preventDefault() }
  const stayAtTop = () => { if (window.scrollY !== 0) window.scrollTo(0, 0) }
  const blockKeys = (event: KeyboardEvent) => { if (SCROLL_KEYS.includes(event.key)) event.preventDefault() }

  html.classList.add('scroll-locked')
  history.scrollRestoration = 'manual' // a reload starts at the top, not halfway down
  stayAtTop()
  // passive: false = "we really might cancel this", or preventDefault would be ignored
  window.addEventListener('wheel', block, { passive: false })
  window.addEventListener('touchmove', block, { passive: false })
  window.addEventListener('keydown', blockKeys)
  window.addEventListener('scroll', stayAtTop)

  return function unlock() {
    html.classList.remove('scroll-locked')
    window.removeEventListener('wheel', block)
    window.removeEventListener('touchmove', block)
    window.removeEventListener('keydown', blockKeys)
    window.removeEventListener('scroll', stayAtTop)
    history.scrollRestoration = 'auto'
    // came here with a link like /#work? go there now that the page can move
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }
}
