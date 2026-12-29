// ─────────────────────────────────────────────────────────────
// SwipeHint.tsx
// The slim label on the right edge of the screen: "swipe ← to my workspace".
// Always there, on every part of the page, so people know they can swipe.
// Clicking it starts the same rocket ride as swiping.
//
// It's placed straight into <body> (a "portal"), because the ride slides
// the rest of the page away, and that would drag the label along with it.
// ─────────────────────────────────────────────────────────────

import { createPortal } from 'react-dom'
import { startRide, WORKSPACE_URL } from './WarpButton'

export function SwipeHint() {
  return createPortal(
    <a className="swipe-hint" href={WORKSPACE_URL} onClick={startRide}>
      <span className="swipe-hint__text">swipe</span>
      <span className="swipe-hint__arrow" aria-hidden="true">←</span>
      <span className="swipe-hint__text">to my workspace</span>
    </a>,
    document.body,
  )
}
