// ─────────────────────────────────────────────────────────────
// projects.ts
// Everything the gallery shows lives here. Add, remove, reorder,
// or rewrite freely: the gallery builds itself from this list.
//
// Each project = one framed piece on the wall, with a museum label.
//   medium → the "materials" line on the label (like "oil on canvas")
//   accent → the color of its frame art and spotlight
//   links  → leave any out if it doesn't exist yet
//   preview → a page to show live inside the frame (see Aurora)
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
  // A web page shown LIVE inside the frame (instead of placeholder art).
  // Clicking the frame opens links.live, so people can try it for real.
  preview?: string
  // Optional: render the preview at this width (in px) and shrink it to fit
  // the frame, like a miniature screen. Use it for full desktop apps that
  // would otherwise squeeze into their phone layout. Leave out for art pieces.
  previewWidth?: number
  // Optional: pictures that slowly crossfade in the frame (for projects
  // that can't run live). Clicking the frame opens links.live or links.code.
  slides?: string[]
  status?: string // e.g. "Building · Dec 14–20" for workbench pieces
}

// Where the "More on GitHub" button on the workbench list goes.
export const githubProfile = 'https://github.com/alinarashid'

// Projects in the 'workbench' category are shown as a list (not frames),
// since they're still being built. Give them a status like "Building · Dec 14–20".
export const projects: Project[] = [
  // ── Creative ──
  {
    title: 'Bloom',
    category: 'creative',
    year: '2026',
    medium: 'three.js, Blender, JavaScript',
    blurb: 'Hangman, but every right letter opens a 3D flower a little more. Guess the word and it bursts into bloom.',
    accent: '#c084fc',
    // Bloom lives inside this site, in public/projects/bloom/
    links: { live: '/projects/bloom/index.html', code: 'https://github.com/alinarashid/bloom' },
    preview: '/projects/bloom/index.html?embed', // ?embed = no game UI, the flower opens and closes on a loop
  },
  {
    title: 'Aurora',
    category: 'creative',
    year: '2026',
    medium: 'TypeScript, Web Audio, your microphone',
    blurb: 'An audio-reactive lamp. Turns your voice or a song into a smooth, color-shifting glow.',
    accent: '#ff5fa2',
    // The web version of Aurora lives inside this site, in public/projects/aurora/
    links: { live: '/projects/aurora/index.html', code: 'https://github.com/alinarashid/aurora' },
    // ?embed = just the glowing orb; moving the mouse over it makes it react like sound
    preview: '/projects/aurora/index.html?embed',
  },
  {
    title: 'Travel Log',
    category: 'creative',
    year: '2026',
    medium: 'React, SVG maps, sound',
    blurb: 'A clickable world map of memories: polaroid stacks, an airplane cursor, and a song for every country.',
    accent: '#44e0d2',
    // Lives inside this site, in public/projects/travel-log/ (built from ~/react-travel-log)
    links: { live: '/projects/travel-log/index.html' },
    preview: '/projects/travel-log/index.html?embed', // ?embed = tours the scrapbooks by itself, no music
    previewWidth: 760, // drawn like a small laptop window, so the scrapbook pages keep their layout
  },
  {
    title: 'HabibVerse',
    category: 'creative',
    year: '2024',
    medium: 'Unity, C#, multiplayer, level design',
    blurb: 'A cozy multiplayer version of my university campus, made to help students feel less alone. I came up with the idea, pitched it, and designed the campus levels.',
    accent: '#ffb347',
    links: { code: 'https://github.com/alinarashid/Final-Year-Project-HabibVerse' },
    // Poster, then the slimes, then the levels I designed (files in public/projects/habibverse/)
    slides: ['poster', 'slimes', 'library', 'courts', 'classroom'].map((name) => `/projects/habibverse/${name}.jpg`),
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
    // A terminal replay of a real session (public/projects/edgar/index.html)
    preview: '/projects/edgar/index.html',
  },
  {
    title: 'Lunna',
    category: 'ai',
    year: '2026',
    medium: 'JavaScript, AI, a little moonlight',
    blurb: 'An AI-powered Pomodoro study buddy that keeps you focused, and kind to yourself.',
    accent: '#7a6bff',
    links: { live: 'https://lunna-lac.vercel.app', code: 'https://github.com/alinarashid/lunna' },
    preview: 'https://lunna-lac.vercel.app', // the real app, live from Vercel
    previewWidth: 1100, // shown as a mini desktop screen, not the phone layout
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
    // A real recorded session, replayed in a terminal (public/projects/toasty/session.cast)
    preview: '/projects/vendor/asciinema/replay.html?cast=/projects/toasty/session.cast',
  },
  {
    title: 'Accounting Ledger',
    category: 'java',
    year: '2026',
    medium: 'Java, CSV files, command line',
    blurb: 'Tracks deposits and payments in a CSV ledger, with reports and search right in the terminal.',
    accent: '#b8e6c9',
    links: { code: 'https://github.com/alinarashid/accounting-ledger' },
    // A real recorded session, replayed in a terminal (public/projects/ledger/session.cast)
    preview: '/projects/vendor/asciinema/replay.html?cast=/projects/ledger/session.cast',
  },

  // ── On the workbench ──
  {
    title: 'EventConnect',
    category: 'workbench',
    year: '2026',
    medium: 'TypeScript, AI matching, built in one day',
    blurb: 'An event networking concept: finds the people worth meeting and writes the first line for you.',
    accent: '#ff8f6b',
    status: 'Prototype',
    links: {
      live: 'https://event-connect-demo-lovable.lovable.app',
      code: 'https://github.com/alinarashid/event-connect',
    },
  },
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

// Finished work hangs in frames; the workbench gets its own list at the end.
export const framedProjects = projects.filter((project) => project.category !== 'workbench')
export const workbench = projects.filter((project) => project.category === 'workbench')
