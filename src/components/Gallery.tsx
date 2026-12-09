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
import { TypedWelcome } from './TypedWelcome'
import { categories, projects } from '../content/projects'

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

          {projects.map((project, index) => (
            <article
              key={project.title}
              className="piece"
              data-category={project.category}
              style={{ '--accent': project.accent } as React.CSSProperties}
            >
              {/* The framed artwork (a placeholder until we add real screenshots/videos) */}
              <div className="piece__frame">
                <div className="piece__art" aria-hidden="true">
                  <span>{project.title.charAt(0)}</span>
                </div>
              </div>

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

          {/* The last stop: how to reach you. */}
          <div className="gallery__end">
            <p>That's the hall, for now. More on the workbench soon.</p>
            <p className="gallery__end-title">Say hi.</p>
            <ContactLinks className="contact--big" />
          </div>
        </div>

        {/* Your links, at the right end of the top bar */}
        <ContactLinks className="contact--bar" />

        {/* Back home */}
        <button type="button" className="gallery__home" onClick={goHome}>
          ALINA
        </button>
      </div>
    </section>
  )
}
