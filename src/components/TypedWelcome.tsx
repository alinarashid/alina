// ─────────────────────────────────────────────────────────────
// TypedWelcome.tsx
// The gallery's "Welcome inside." line, typed out Linux-style
// (same feel as the intro terminal), once you arrive in the gallery.
//
//   • the title types first, then the line under it
//   • a blinking block cursor follows the typing and stays at the end
//
// Edit TITLE / SUBTITLE below to change what it says.
// ─────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react'

const TITLE = 'Welcome inside.'
const SUBTITLE = "Walk right to see what I've made →"

const TYPE_SPEED = 45     // ms per character
const START_DELAY = 300   // ms after you arrive
const PAUSE_BETWEEN = 350 // ms between the two lines

export function TypedWelcome({ start }: { start: boolean }) {
  // How many characters of the whole thing are typed so far.
  const [typed, setTyped] = useState(0)
  const total = TITLE.length + SUBTITLE.length

  useEffect(() => {
    if (!start) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTyped(total) // no animation: show it all at once
      return
    }
    if (typed >= total) return
    const delay = typed === 0 ? START_DELAY : typed === TITLE.length ? PAUSE_BETWEEN : TYPE_SPEED
    const timer = window.setTimeout(() => setTyped(typed + 1), delay)
    return () => clearTimeout(timer)
  }, [start, typed, total])

  const title = TITLE.slice(0, typed)
  const subtitle = SUBTITLE.slice(0, Math.max(typed - TITLE.length, 0))
  const onTitle = typed < TITLE.length // where the cursor sits

  return (
    <p className="gallery__welcome">
      {/* The full text, for screen readers (the typing is just for show). */}
      <span className="visually-hidden">{TITLE} {SUBTITLE}</span>

      <span aria-hidden="true" className="gallery__welcome-title">
        {title}
        {start && onTitle && <span className="terminal__cursor" />}
      </span>
      <span aria-hidden="true" className="gallery__welcome-sub">
        {subtitle}
        {start && !onTitle && <span className="terminal__cursor" />}
      </span>
    </p>
  )
}
