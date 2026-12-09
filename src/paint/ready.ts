// ─────────────────────────────────────────────────────────────
// ready.ts
// A tiny "is everything ready?" checklist shared by the hero and
// the loader. The loader won't lift until every part is ticked off,
// so the first thing you see is already alive, not a frozen frame.
// ─────────────────────────────────────────────────────────────

const parts = ['liquid', 'name', 'head'] as const
type Part = (typeof parts)[number]

const done = new Set<Part>()
let resolveAll: () => void
export const heroReady = new Promise<void>((resolve) => (resolveAll = resolve))

// Tick a part off the checklist.
export function markReady(part: Part) {
  done.add(part)
  if (done.size === parts.length) resolveAll()
}

// 0..1: how much of the checklist is done (the loader uses this).
export function readyFraction() {
  return done.size / parts.length
}

// ── A second signal: "the head has finished forming" ──────────
// The terminal intro waits for this before it starts typing.
let resolveHeadFormed: () => void
export const headFormed = new Promise<void>((resolve) => (resolveHeadFormed = resolve))
export function markHeadFormed() {
  resolveHeadFormed()
}
