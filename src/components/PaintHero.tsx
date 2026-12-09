// ─────────────────────────────────────────────────────────────
// PaintHero.tsx
// The first screen.
//   • Background: the living liquid (WebGL canvas)
//   • Your name: painted INSIDE the liquid by the shader, so it can melt
//   • Corners: small, sharp text, studio-poster style
// ─────────────────────────────────────────────────────────────

import { usePaintCanvas } from '../paint/usePaintCanvas'
import { ContactLinks } from './ContactLinks'
import { TerminalIntro } from './TerminalIntro'

export function PaintHero() {
  const paintRef = usePaintCanvas()

  return (
    // The tall wrapper gives us room to scroll; the hero inside stays pinned
    // (position: sticky) while the scroll drives the dive into the head.
    <div className="hero-scroll">
    <section className="hero">
      {/* The liquid + your name + the head (the hook puts a <canvas> in here).
          Decoration, so screen readers skip it... */}
      <div ref={paintRef} className="hero__paint" aria-hidden="true" />

      {/* ...and get the real heading here instead (invisible on screen). */}
      <h1 className="visually-hidden">Alina Rashid</h1>

      {/* Types itself out once the head has formed. */}
      <TerminalIntro />

      <p className="hero__intro">
        Software engineer &amp; creative technologist
        <br />
        Building things you can play with.
      </p>

      {/* GitHub, LinkedIn, ... top-right (edit them in src/content/contact.ts). */}
      <ContactLinks className="hero__links" />

      {/* Your name in the corner, bold poster style. */}
      <p className="hero__mark" aria-hidden="true">Alina</p>

      <p className="hero__scroll">(Scroll)</p>

      <a className="hero__cta" href="#work">
        See the work
      </a>
    </section>
    </div>
  )
}
