// ─────────────────────────────────────────────────────────────
// Loader.tsx
// A quick, small 1 → 100 count in the middle of a chalky screen.
//
// The count climbs with time, but can't pass 90 until your
// handwriting and fonts have actually loaded. Then it hits 100,
// pauses a beat, and the screen slides up to reveal the liquid.
// ─────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react'
import { isChalk } from '../paint/palette'
import { heroReady, readyFraction } from '../paint/ready'

const MIN_DURATION = 1200 // ms: quick, but long enough to see the count
const HOLD_AT_100 = 250   // ms: a tiny pause at 100 before the reveal
const CURTAIN_TIME = 900  // ms: must match the CSS transition

// Which look the loader uses:
//   'light' = chalky off-white board, dark number (contrast with the black hero)
//   'oil'   = same chalk-black as the hero: white numbers, and 100 shimmers like the oil
// Try both with ?loader=light or ?loader=oil in the URL.
// It follows the background automatically (chalk background → light loader).
const LOADER_STYLE: 'light' | 'oil' = isChalk ? 'light' : 'oil'
const styleFromUrl = new URLSearchParams(window.location.search).get('loader')
const loaderStyle = styleFromUrl === 'oil' || styleFromUrl === 'light' ? styleFromUrl : LOADER_STYLE

// Arty + tech: the digits alternate between two fonts on purpose.
//   1st digit = handwritten, Homemade Apple (the artist)
//   2nd digit = Linux terminal      (the engineer)
//   3rd digit = handwritten again ... and so on.
// So "42" is a hand-drawn 4 next to a terminal 2. Same pattern every time.
const HANDWRITTEN = "'Homemade Apple', cursive"
const TERMINAL = "'VT323', monospace"

function fontForPosition(position: number) {
  return position % 2 === 0 ? HANDWRITTEN : TERMINAL
}

// Never wait longer than this, even if something is slow or broken.
const MAX_WAIT = 20000 // ms

// Everything the hero needs before it looks right: fonts, plus the hero's
// own checklist (liquid drawing, name ready, head model loaded + warmed up).
function loadAssets() {
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, MAX_WAIT))
  return Promise.all([document.fonts.ready, Promise.race([heroReady, timeout])])
}

export function Loader({ onFinished }: { onFinished: () => void }) {
  const [count, setCount] = useState(1)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    let assetsReady = false
    let shown = 1
    let frameId = 0
    const start = performance.now()

    loadAssets().then(() => {
      assetsReady = true
    })

    document.body.style.overflow = 'hidden' // no scrolling while loading

    function tick() {
      const timeProgress = Math.min((performance.now() - start) / MIN_DURATION, 1)

      // How far the count may go:
      //   • up to 60 by time alone
      //   • up to 96 as the hero's parts get ready (liquid, name, head)
      //   • 100 only when everything is truly ready
      const ceiling = assetsReady ? 100 : 60 + Math.round(readyFraction() * 36)
      const target = Math.max(1, Math.min(ceiling, Math.round(timeProgress * 100)))

      // Step toward the target: never backwards, never wild jumps.
      if (shown < target) shown += Math.max(1, Math.round((target - shown) * 0.2))
      if (shown > 100) shown = 100
      setCount(shown)

      if (shown === 100 && timeProgress === 1) {
        setTimeout(() => setLeaving(true), HOLD_AT_100)
        setTimeout(() => {
          document.body.style.overflow = ''
          onFinished()
        }, HOLD_AT_100 + CURTAIN_TIME)
        return
      }
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frameId)
      document.body.style.overflow = ''
    }
  }, [onFinished])

  return (
    <div className={`loader loader--${loaderStyle} ${leaving ? 'loader--leaving' : ''}`} role="status" aria-label="Loading">
      {/* White while counting: handwritten + terminal digits, side by side.
          A blinking terminal cursor sits at the end.
          At 100 the whole thing turns into the oil rainbow. */}
      <p className={`loader__count ${count === 100 ? 'loader__count--done' : ''}`} aria-hidden="true">
        {String(count)
          .split('')
          .map((digit, position) => (
            <span
              key={position}
              className={`loader__digit ${position % 2 === 0 ? 'loader__digit--hand' : 'loader__digit--terminal'}`}
              style={{ fontFamily: fontForPosition(position) }}
            >
              {digit}
            </span>
          ))}
        <span className="loader__cursor loader__digit--terminal" style={{ fontFamily: TERMINAL }}>_</span>
      </p>
    </div>
  )
}
