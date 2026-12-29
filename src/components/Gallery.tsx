// ─────────────────────────────────────────────────────────────
// Gallery.tsx
// The walk-through "inside the brain": scroll DOWN, walk RIGHT.
//
// How the sideways walk works:
//   • The section is made exactly as tall as the hall is wide
//     (minus one screen), so every pixel you scroll down = one
//     pixel you walk right.
//   • Inside it, the hall is pinned (position: sticky) and slides
//     left as you scroll.
//
// Also:
//   • Category buttons at the top walk you to that part of the hall
//   • "ALINA" bottom-left takes you back home
//   • Each piece "comes alive" as it reaches the middle (--focus)
//   • On phones: a normal vertical list instead (sideways scroll is
//     awkward with thumbs)
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react'
import { ContactLinks } from './ContactLinks'
import { WarpButton } from './WarpButton'
import { TypedWelcome } from './TypedWelcome'
import { categories, framedProjects, githubProfile, workbench } from '../content/projects'
import { markGalleryItem } from '../paint/ready'

export function Gallery() {
  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(categories[0].id)
  const [arrived, setArrived] = useState(false) // true once you've reached the gallery

  useEffect(() => {
    const section = sectionRef.current
    const track = trackRef.current
    if (!section || !track) return

    const phone = window.matchMedia('(max-width: 760px)')
    let walkLength = 0 // how far the hall can slide, in pixels
    let frame = 0

    // Size the section so scrolling down maps 1:1 to walking right.
    function measure() {
      if (!section || !track) return
      if (phone.matches) {
        section.style.height = ''
        track.style.transform = ''
        return
      }
      walkLength = Math.max(track.scrollWidth - window.innerWidth, 0)
      section.style.height = `${walkLength + window.innerHeight}px`
      update()
    }

    // Slide the hall, light up the pieces, and track the active category.
    function update() {
      frame = 0
      if (!section || !track || phone.matches) return

      const top = section.getBoundingClientRect().top

      // Arriving: the gallery sits right under the end of the dive, so the
      // bar and the first pieces fade in the moment the screen turns white,
      // instead of a blank white screen scrolling up first.
      // --arrive: 0 = still diving, 1 = fully here.
      const arrive = 1 - Math.min(Math.max(top / (window.innerHeight * 0.3), 0), 1)
      section.style.setProperty('--arrive', arrive.toFixed(3))
      section.classList.toggle('gallery--away', arrive < 0.05) // don't block the head's cursor
      if (arrive > 0.95) setArrived(true) // start typing the welcome (just once)

      const walked = Math.min(Math.max(-top, 0), walkLength)
      track.style.transform = `translate3d(${-walked}px, 0, 0)`

      const middle = window.innerWidth / 2
      let current = categories[0].id
      track.querySelectorAll<HTMLElement>('.piece').forEach((piece) => {
        // --focus: 1 when the piece is in the middle of the screen, 0 far away.
        const center = piece.offsetLeft - walked + piece.offsetWidth / 2
        const focus = Math.max(0, 1 - Math.abs(center - middle) / (window.innerWidth * 0.6))
        piece.style.setProperty('--focus', focus.toFixed(3))

        // The active category = the last one whose first piece we've reached.
        if (piece.offsetLeft - walked < window.innerWidth * 0.55) current = piece.dataset.category!
      })
      setActive(current)
    }

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update) // at most once per frame
    }

    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    phone.addEventListener('change', measure)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      phone.removeEventListener('change', measure)
    }
  }, [])

  // A live project can grab the keyboard as it loads (Lunna's chat box does).
  // Take it straight back, so space and the arrow keys keep moving THIS page.
  useEffect(() => {
    const takeFocusBack = () => {
      // a moment later, because the browser fires "blur" before it updates activeElement
      setTimeout(() => {
        const focused = document.activeElement
        if (focused?.classList.contains('piece__live')) (focused as HTMLElement).blur()
      })
    }
    window.addEventListener('blur', takeFocusBack) // "blur" = the focus went into a frame
    return () => window.removeEventListener('blur', takeFocusBack)
  }, [])

  // Walk to the first piece of a category (centered on screen).
  function walkTo(categoryId: string) {
    const section = sectionRef.current
    const piece = trackRef.current?.querySelector<HTMLElement>(`.piece[data-category="${categoryId}"]`)
    if (!section || !piece) return

    if (window.matchMedia('(max-width: 760px)').matches) {
      piece.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const sectionTop = section.getBoundingClientRect().top + window.scrollY
    const centered = piece.offsetLeft - (window.innerWidth - piece.offsetWidth) / 2
    window.scrollTo({ top: sectionTop + Math.max(centered, 0), behavior: 'smooth' })
  }

  // The live preview can't feel the mouse itself (the link covers it), so
  // pass the cursor position in (0..1 across the frame). Aurora uses it to
  // react like it's hearing sound; projects that don't listen just ignore it.
  function sendPointerToPreview(event: React.PointerEvent<HTMLAnchorElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const preview = event.currentTarget.querySelector('iframe')
    preview?.contentWindow?.postMessage(
      { type: 'pointer', x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height },
      '*',
    )
  }

  function goHome() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <section id="work" ref={sectionRef} className="gallery" aria-label="Work">
      <div className="gallery__room">
        {/* Category buttons */}
        <nav className="gallery__nav" aria-label="Project types">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`gallery__tab ${active === category.id ? 'gallery__tab--active' : ''}`}
              aria-current={active === category.id ? 'true' : undefined}
              onClick={() => walkTo(category.id)}
            >
              {category.label}
            </button>
          ))}
        </nav>

        {/* The hall: every project, left to right */}
        <div ref={trackRef} className="gallery__track">
          <TypedWelcome start={arrived} />

          {framedProjects.map((project, index) => (
            <article
              key={project.title}
              className="piece"
              data-category={project.category}
              style={{ '--accent': project.accent } as React.CSSProperties}
            >
              {project.preview ? (
                // The project itself, running live inside the frame.
                // The whole frame is a link: click it to open and try it for real.
                <a
                  className="piece__frame piece__frame--live"
                  href={project.links?.live ?? project.links?.code ?? project.preview}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={project.links?.live ? `Open ${project.title} live and try it` : `See ${project.title}`}
                  onPointerMove={sendPointerToPreview}
                >
                  <LivePreview src={project.preview} title={project.title} width={project.previewWidth} />
                  <span className="piece__try" aria-hidden="true">
                    {project.links?.live ? 'Click to try it ↗' : 'See it on GitHub ↗'}
                  </span>
                </a>
              ) : project.slides ? (
                // Pictures crossfading in the frame; click to see the project.
                <a
                  className="piece__frame piece__frame--live"
                  href={project.links?.live ?? project.links?.code}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`See ${project.title}`}
                >
                  <Slideshow slides={project.slides} title={project.title} />
                  <span className="piece__try" aria-hidden="true">
                    {project.links?.live ? 'Click to try it ↗' : 'See it on GitHub ↗'}
                  </span>
                </a>
              ) : (
                // The framed artwork (a placeholder until we add real screenshots/videos)
                <div className="piece__frame">
                  <div className="piece__art" aria-hidden="true">
                    <span>{project.title.charAt(0)}</span>
                  </div>
                </div>
              )}

              {/* The museum wall label */}
              <div className="piece__label">
                <p className="piece__number">{String(index + 1).padStart(2, '0')}</p>
                <h3 className="piece__title">
                  {project.title}, <span>{project.year}</span>
                </h3>
                <p className="piece__medium">{project.medium}</p>
                {project.status && <p className="piece__status">{project.status}</p>}
                <p className="piece__blurb">{project.blurb}</p>
                {project.links && (
                  <p className="piece__links">
                    {project.links.live && <a href={project.links.live} target="_blank" rel="noreferrer">Live ↗</a>}
                    {project.links.npm && <a href={project.links.npm} target="_blank" rel="noreferrer">npm ↗</a>}
                    {project.links.code && <a href={project.links.code} target="_blank" rel="noreferrer">Code ↗</a>}
                  </p>
                )}
              </div>
            </article>
          ))}

          {/* The workbench: what's being built right now, as a terminal-style list */}
          {workbench.length > 0 && (
            <section className="piece workbench" data-category="workbench" aria-label="On the workbench">
              <p className="workbench__prompt">
                <span className="terminal__user">alina@studio</span>:<span className="terminal__path">~/workbench</span>$ ls
              </p>
              <ul className="workbench__list">
                {workbench.map((project) => (
                  <li key={project.title} style={{ '--accent': project.accent } as React.CSSProperties}>
                    <p className="workbench__name">
                      {project.title.toLowerCase().replace(/\s+/g, '-')}/
                      {project.status && <span className="workbench__status">{project.status}</span>}
                    </p>
                    <p className="workbench__blurb">{project.blurb}</p>
                    <p className="workbench__medium">{project.medium}</p>
                    {project.links && (
                      <p className="workbench__links">
                        {project.links.live && (
                          <a href={project.links.live} target="_blank" rel="noreferrer">Live ↗</a>
                        )}
                        {project.links.code && (
                          <a href={project.links.code} target="_blank" rel="noreferrer">Code ↗</a>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <a className="workbench__more" href={githubProfile} target="_blank" rel="noreferrer">
                More on GitHub ↗
              </a>
            </section>
          )}

          {/* The last stop: how to reach you. */}
          <div className="gallery__end">
            <p>That's the hall, for now.</p>
            <p className="gallery__end-title">Say hi.</p>
            <ContactLinks className="contact--big" />
            <p className="gallery__end-warp">or come see where I make things (swipe left, or tap):</p>
            <WarpButton className="warp-button--big" />
          </div>
        </div>

        {/* Your links, at the right end of the top bar */}
        <ContactLinks className="contact--bar" />

        {/* Bottom-right: the rocket ride to the 3D workspace */}
        <div className="gallery__warp">
          <WarpButton />
          <span className="warp-hint">or swipe ←</span>
        </div>

        {/* Back home */}
        <button type="button" className="gallery__home" onClick={goHome}>
          ALINA
        </button>
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// A project running live inside its frame.
// With a width, the page is drawn at that size (like a laptop screen)
// and shrunk to fit the frame, so desktop apps keep their desktop layout.
// ─────────────────────────────────────────────────────────────
function LivePreview({ src, title, width }: { src: string; title: string; width?: number }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const box = boxRef.current
    if (!box || !width) return
    // Re-measure whenever the frame changes size (window resizes etc.).
    const observer = new ResizeObserver(() => setScale(box.clientWidth / width))
    observer.observe(box)
    return () => observer.disconnect()
  }, [width])

  const sizing = width
    ? { width, height: width * 1.25, transform: `scale(${scale})`, transformOrigin: '0 0' } // 1.25 = the frame's 4:5 shape
    : undefined

  return (
    <div ref={boxRef} className="piece__live-box">
      <iframe
        className="piece__live"
        src={src}
        title={`${title}, running live`}
        loading="eager" // load right away: the loader waits for every frame
        onLoad={() => markGalleryItem(src)}
        tabIndex={-1}
        aria-hidden="true"
        // inert = you can't click or tab into the page inside by accident
        {...{ inert: '' }}
        style={sizing}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Pictures that slowly crossfade, one after another, on a loop.
// ─────────────────────────────────────────────────────────────
const SLIDE_SECONDS = 3.5 // how long each picture stays

function Slideshow({ slides, title }: { slides: string[]; title: string }) {
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return // just the first picture
    const timer = window.setInterval(() => setShown((i) => (i + 1) % slides.length), SLIDE_SECONDS * 1000)
    return () => clearInterval(timer)
  }, [slides.length])

  return (
    <div className="piece__slides">
      {slides.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === 0 ? title : ''}
          onLoad={() => markGalleryItem(src)}
          onError={() => markGalleryItem(src)} // a missing picture shouldn't hold up the loader
          className={i === shown ? 'is-shown' : ''}
        />
      ))}
    </div>
  )
}

