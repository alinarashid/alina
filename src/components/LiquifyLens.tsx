// ─────────────────────────────────────────────────────────────
// LiquifyLens.tsx
// Your custom cursor from the old portfolio: a small glass bubble
// that follows the mouse and SWIRLS + MAGNIFIES whatever is under
// it, with a thin rainbow fringe at the edge (like a real lens).
//
// How it works, in plain words:
//   • An SVG filter can push pixels around using a "displacement
//     map": an image whose colors say "move this pixel this far".
//   • We draw those maps once, in JavaScript (buildMaps).
//   • A round <div> with `backdrop-filter: url(#filter)` applies
//     the filter to whatever is BEHIND it, and that div follows the mouse.
//
// Touch screens and people with "reduced motion" keep the normal cursor.
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react'

const RADIUS = 48 // lens size in pixels (radius)
const SIZE = RADIUS * 2

// The lens grows a little over links and buttons, since there's no arrow
// cursor to tell you something is clickable.
const HOVER_RADIUS = Math.round(RADIUS * 1.18)
const HOVER_SIZE = HOVER_RADIUS * 2
const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"]'

const SWIRL = 1.1   // how much it twists what's underneath
const MAG = 0.35    // how much it magnifies
const CHROMA = 1.2  // how strong the rainbow edge is
const FILTER_ID = 'liquify-lens'

type LensMaps = { urls: string[]; scale: number; size: number }

/**
 * Builds the three displacement maps (one each for red, green and blue,
 * so each color can be shifted slightly differently = the rainbow edge).
 * Each pixel's color encodes how far to move the pixel at that spot.
 */
function buildMaps(radius: number): LensMaps {
  const size = radius * 2
  const moves = new Float32Array(size * size * 6) // x,y for red, green, blue
  let biggestMove = 0

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = x + 0.5 - radius
      const dy = y + 0.5 - radius
      const distance = Math.hypot(dx, dy)

      let baseX = 0
      let baseY = 0
      let fringeX = 0
      let fringeY = 0

      if (distance < radius) {
        // 1 in the middle, 0 at the rim: effects fade out at the edge,
        // so the lens blends into the page with no hard seam.
        const t = 1 - distance / radius
        const falloff = t * t

        // Swirl: rotate the pixel around the center.
        const angle = SWIRL * falloff
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const rotatedX = dx * cos - dy * sin
        const rotatedY = dx * sin + dy * cos

        // Magnify: pull samples toward the center.
        const shrink = 1 / (1 + MAG * falloff)
        baseX = rotatedX * shrink - dx
        baseY = rotatedY * shrink - dy

        // Rainbow fringe: red reads a bit outward, blue a bit inward.
        if (distance > 1e-4) {
          const amount = CHROMA * (1 - falloff)
          fringeX = (dx / distance) * amount
          fringeY = (dy / distance) * amount
        }
      }

      moves[i * 6 + 0] = baseX + fringeX // red
      moves[i * 6 + 1] = baseY + fringeY
      moves[i * 6 + 2] = baseX // green
      moves[i * 6 + 3] = baseY
      moves[i * 6 + 4] = baseX - fringeX // blue
      moves[i * 6 + 5] = baseY - fringeY

      for (let k = 0; k < 6; k++) {
        biggestMove = Math.max(biggestMove, Math.abs(moves[i * 6 + k]))
      }
    }
  }

  // The SVG filter reads colors 0..1 as moves of -scale/2..+scale/2,
  // so the scale must cover the biggest move we made.
  const scale = Math.max(2, Math.ceil(biggestMove * 2) + 1)

  // Paint each color's moves into an image the SVG filter can use.
  const urls = [0, 1, 2].map((channel) => {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')!
    const image = context.createImageData(size, size)
    for (let i = 0; i < size * size; i++) {
      const moveX = moves[i * 6 + channel * 2]
      const moveY = moves[i * 6 + channel * 2 + 1]
      image.data[i * 4] = Math.round(255 * (moveX / scale + 0.5)) // red channel = x move
      image.data[i * 4 + 1] = Math.round(255 * (moveY / scale + 0.5)) // green channel = y move
      image.data[i * 4 + 2] = 128
      image.data[i * 4 + 3] = 255
    }
    context.putImageData(image, 0, 0)
    return canvas.toDataURL()
  })

  return { urls, scale, size }
}

export function LiquifyLens() {
  const lensRef = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [maps, setMaps] = useState<{ base: LensMaps; hover: LensMaps } | null>(null)

  // Only on devices with a real mouse, and only if motion is welcome.
  useEffect(() => {
    const mouse = window.matchMedia('(pointer: fine)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setEnabled(mouse.matches && !reduced.matches)
    update()
    mouse.addEventListener('change', update)
    reduced.addEventListener('change', update)
    return () => {
      mouse.removeEventListener('change', update)
      reduced.removeEventListener('change', update)
    }
  }, [])

  // While the lens is on, IT is the cursor, so hide the normal arrow.
  useEffect(() => {
    document.documentElement.classList.toggle('lens-active', enabled)
    return () => document.documentElement.classList.remove('lens-active')
  }, [enabled])

  // Build the maps once.
  useEffect(() => {
    if (enabled && !maps) setMaps({ base: buildMaps(RADIUS), hover: buildMaps(HOVER_RADIUS) })
  }, [enabled, maps])

  // Follow the mouse (smoothly), fade in/out, grow over links.
  useEffect(() => {
    if (!enabled || !maps) return
    const lens = lensRef.current
    if (!lens) return

    const target = { x: innerWidth / 2, y: innerHeight / 2 }
    const smooth = { x: target.x, y: target.y }
    let opacity = 0
    let wantedOpacity = 0
    let hasPointer = false
    let frame = 0
    let overInteractive = false

    const draw = () => {
      smooth.x += (target.x - smooth.x) * 0.14 // glide 14% of the way each frame
      smooth.y += (target.y - smooth.y) * 0.14
      opacity += (wantedOpacity - opacity) * 0.12

      // Fully faded out: stop animating until the mouse comes back.
      if (wantedOpacity === 0 && opacity < 0.012) {
        lens.style.opacity = '0'
        frame = 0
        return
      }

      const r = overInteractive ? HOVER_RADIUS : RADIUS
      lens.style.opacity = opacity.toFixed(3)
      lens.style.transform = `translate3d(${smooth.x - r}px, ${smooth.y - r}px, 0)`
      frame = requestAnimationFrame(draw)
    }

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const onMove = (event: PointerEvent) => {
      target.x = event.clientX
      target.y = event.clientY

      // Over a link or button? Swap to the bigger lens (size + its own map).
      const hit = document.elementFromPoint(event.clientX, event.clientY)
      const isInteractive = !!hit?.closest(INTERACTIVE)
      if (isInteractive !== overInteractive) {
        overInteractive = isInteractive
        const size = isInteractive ? HOVER_SIZE : SIZE
        const filter = `url(#${isInteractive ? `${FILTER_ID}-hover` : FILTER_ID})`
        lens.style.width = `${size}px`
        lens.style.height = `${size}px`
        lens.style.backdropFilter = filter
        lens.style.setProperty('-webkit-backdrop-filter', filter)
      }

      // First move: jump straight to the mouse instead of gliding from the center.
      if (!hasPointer) {
        hasPointer = true
        smooth.x = target.x
        smooth.y = target.y
      }
      wantedOpacity = 1
      wake()
    }

    const onLeave = () => {
      wantedOpacity = 0
      wake()
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
    }
  }, [enabled, maps])

  if (!enabled || !maps) return null

  return (
    <div className="lens-layer" aria-hidden="true">
      {/* The SVG filters: one for the normal lens, one for the bigger hover lens. */}
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        {[
          { id: FILTER_ID, m: maps.base },
          { id: `${FILTER_ID}-hover`, m: maps.hover },
        ].map(({ id, m }) => (
          <filter key={id} id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            {/* Load the three maps... */}
            <feImage href={m.urls[0]} x="0" y="0" width={m.size} height={m.size} result="mapRed" />
            <feImage href={m.urls[1]} x="0" y="0" width={m.size} height={m.size} result="mapGreen" />
            <feImage href={m.urls[2]} x="0" y="0" width={m.size} height={m.size} result="mapBlue" />

            {/* ...push the background's pixels around with each one... */}
            <feDisplacementMap in="SourceGraphic" in2="mapRed" scale={m.scale} xChannelSelector="R" yChannelSelector="G" result="movedRed" />
            <feDisplacementMap in="SourceGraphic" in2="mapGreen" scale={m.scale} xChannelSelector="R" yChannelSelector="G" result="movedGreen" />
            <feDisplacementMap in="SourceGraphic" in2="mapBlue" scale={m.scale} xChannelSelector="R" yChannelSelector="G" result="movedBlue" />

            {/* ...keep only red from the first, green from the second, blue from the third... */}
            <feColorMatrix in="movedRed" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="onlyRed" />
            <feColorMatrix in="movedGreen" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="onlyGreen" />
            <feColorMatrix in="movedBlue" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="onlyBlue" />

            {/* ...and add them back together. Slightly different moves per color = rainbow edge. */}
            <feComposite in="onlyRed" in2="onlyGreen" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="redGreen" />
            <feComposite in="redGreen" in2="onlyBlue" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" />
          </filter>
        ))}
      </svg>

      {/* The glass bubble itself. */}
      <div
        ref={lensRef}
        className="lens"
        style={{
          width: SIZE,
          height: SIZE,
          backdropFilter: `url(#${FILTER_ID})`,
          WebkitBackdropFilter: `url(#${FILTER_ID})`,
        }}
      />
    </div>
  )
}
