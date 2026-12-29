// ─────────────────────────────────────────────────────────────
// WarpButton.tsx
// "visit my work·space 🚀": takes a rocket ride (src/warp/warp.ts)
// to the 3D workspace page.
// ─────────────────────────────────────────────────────────────

import { warpTo } from '../warp/warp'

export const WORKSPACE_URL = '/workspace.html'

// Click → rocket ride. (Also used by the "swipe ←" label, SwipeHint.tsx)
export function startRide(event: React.MouseEvent) {
  // let cmd/ctrl-click open a new tab like a normal link
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
  event.preventDefault()
  warpTo(WORKSPACE_URL)
}

export function WarpButton({ className = '' }: { className?: string }) {
  return (
    <a
      className={`warp-button ${className}`}
      href={WORKSPACE_URL}
      onClick={startRide}
    >
      visit my work·space <span aria-hidden="true">🚀</span>
    </a>
  )
}
