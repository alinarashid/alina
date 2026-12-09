// ─────────────────────────────────────────────────────────────
// projects.ts
// Everything the gallery shows lives here. Add, remove, reorder,
// or rewrite freely: the gallery builds itself from this list.
//
// Each project = one framed piece on the wall, with a museum label.
//   medium → the "materials" line on the label (like "oil on canvas")
//   accent → the color of its frame art and spotlight
//   links  → leave any out if it doesn't exist yet
// ─────────────────────────────────────────────────────────────

export type Category = { id: string; label: string }

export const categories: Category[] = [
  { id: 'creative', label: 'Creative' },
  { id: 'ai', label: 'AI' },
  { id: 'fullstack', label: 'Full-stack' },
  { id: 'java', label: 'Java' },
  { id: 'workbench', label: 'Workbench' },
]

export type Project = {
  title: string
  category: string // one of the category ids above
  year: string
  medium: string
  blurb: string
  accent: string
  links?: { live?: string; code?: string; npm?: string }
  status?: string // e.g. "Building · Dec 14–20" for workbench pieces
}

export const projects: Project[] = [
  // ── Creative ──
  {
    title: 'Aurora',
    category: 'creative',
    year: '2026',
    medium: 'TypeScript, Web Audio, your microphone',
    blurb: 'An audio-reactive lamp. Turns your voice or a song into a smooth, color-shifting glow.',
    accent: '#ff5fa2',
    links: { code: 'https://github.com/alinarashid/aurora' },
  },
  {
    title: 'Travel Log',
    category: 'creative',
    year: '2026',
    medium: 'React, SVG maps, sound',
    blurb: 'A clickable world map of memories: polaroid stacks, an airplane cursor, and a song for every country.',
    accent: '#44e0d2',
  },
  {
    title: 'HabibVerse',
    category: 'creative',
    year: '2024',
    medium: 'Multiplayer game, character design',
    blurb: 'A whimsical multiplayer version of campus life, built to help students feel less alone. I led the design.',
    accent: '#ffb347',
    links: { code: 'https://github.com/alinarashid/Final-Year-Project-HabibVerse' },
  },

  // ── AI ──
  {
    title: 'EDGAR MCP',
    category: 'ai',
    year: '2026',
    medium: 'TypeScript, Model Context Protocol, SEC data',
    blurb: 'Gives AI assistants live access to public company filings, and refuses to guess when a company name is ambiguous.',
    accent: '#c6f36b',
    links: {
      npm: 'https://www.npmjs.com/package/@alinarashid/edgar-mcp',
      code: 'https://github.com/alinarashid/edgar-mcp',
    },
  },
  {
    title: 'Lunna',
    category: 'ai',
    year: '2026',
    medium: 'JavaScript, AI, a little moonlight',
    blurb: 'An AI-powered Pomodoro study buddy that keeps you focused, and kind to yourself.',
    accent: '#7a6bff',
    links: { live: 'https://lunna-lac.vercel.app', code: 'https://github.com/alinarashid/lunna' },
  },
  {
    title: 'EventConnect',
    category: 'ai',
    year: '2026',
    medium: 'TypeScript, AI matching, built in one day',
    blurb: 'An event networking concept: finds the people worth meeting and writes the first line for you.',
    accent: '#ff8f6b',
    links: {
      live: 'https://event-connect-demo-lovable.lovable.app',
      code: 'https://github.com/alinarashid/event-connect',
    },
  },

  // ── Full-stack ──
  {
    title: 'LeadMap',
    category: 'fullstack',
    year: '2026',
    medium: 'React, Leaflet maps, React Query',
    blurb: 'Finds local businesses with no website, shows them on a map, and exports them as a lead list.',
    accent: '#5fd3ff',
  },

  // ── Java ──
  {
    title: 'Toasty',
    category: 'java',
    year: '2026',
    medium: 'Java 17, object-oriented design',
    blurb: 'A point-of-sale app for a made-to-order food shop: sizes, toppings, extras, and a saved receipt.',
    accent: '#ffd23f',
    links: { code: 'https://github.com/alinarashid/toasty' },
  },
  {
    title: 'Accounting Ledger',
    category: 'java',
    year: '2026',
    medium: 'Java, CSV files, command line',
    blurb: 'Tracks deposits and payments in a CSV ledger, with reports and search right in the terminal.',
    accent: '#b8e6c9',
    links: { code: 'https://github.com/alinarashid/accounting-ledger' },
  },

  // ── On the workbench ──
  {
    title: 'Taste',
    category: 'workbench',
    year: '2026',
    medium: 'CLIP in the browser, color science',
    blurb: 'Drop in images you love. Get your aesthetic DNA, and a design system to match.',
    accent: '#f2b8d4',
    status: 'Building · Dec 14–20',
  },
  {
    title: 'Market Symphony',
    category: 'workbench',
    year: '2026',
    medium: 'Live market data, Web Audio',
    blurb: 'Hear the stock market live. Price is pitch, volume is loudness, volatility is texture.',
    accent: '#f5e08c',
    status: 'Up next · Dec 21–27',
  },
  {
    title: 'Air',
    category: 'workbench',
    year: '2026',
    medium: 'Hand tracking, three.js',
    blurb: 'Grab, pinch and throw a floating 3D gallery with your bare hands, right in the browser.',
    accent: '#a8d8f0',
    status: 'Up next · Dec 28–Jan 3',
  },
]
