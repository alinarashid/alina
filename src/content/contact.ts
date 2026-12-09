// ─────────────────────────────────────────────────────────────
// contact.ts
// Your links, in one place. They show up in three spots:
//   • top-right corner of the hero
//   • right end of the gallery's top bar
//   • the "say hi" stop at the end of the gallery walk
//
// Leave href empty ('') to hide a link until you have it.
// ─────────────────────────────────────────────────────────────

export type ContactLink = {
  label: string
  href: string
  external?: boolean // opens in a new tab
}

const EMAIL = 'alinarashid.dev@gmail.com'
const MEDIUM = 'https://medium.com/@alinarashid.dev'
const RESUME = '' // ← drop your PDF in /public (e.g. public/alina-rashid-resume.pdf) and put '/alina-rashid-resume.pdf' here

export const contactLinks: ContactLink[] = [
  { label: 'GitHub', href: 'https://github.com/alinarashid', external: true },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/rashid-alina/', external: true },
  { label: 'Medium', href: MEDIUM, external: true },
  { label: 'Email', href: EMAIL ? `mailto:${EMAIL}` : '' },
  { label: 'Résumé', href: RESUME, external: true },
].filter((link) => link.href !== '')
