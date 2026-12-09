// ─────────────────────────────────────────────────────────────
// ContactLinks.tsx
// A row of your links (GitHub, LinkedIn, ...). The list itself
// lives in src/content/contact.ts. Pass a className to style it
// differently in each spot.
// ─────────────────────────────────────────────────────────────

import { contactLinks } from '../content/contact'

export function ContactLinks({ className = '' }: { className?: string }) {
  return (
    <ul className={`contact ${className}`}>
      {contactLinks.map((link) => (
        <li key={link.label}>
          <a
            href={link.href}
            {...(link.external ? { target: '_blank', rel: 'noreferrer' } : {})}
          >
            {link.label}
            {link.external && <span aria-hidden="true"> ↗</span>}
          </a>
        </li>
      ))}
    </ul>
  )
}
