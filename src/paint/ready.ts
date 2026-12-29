// ─────────────────────────────────────────────────────────────
// ready.ts
// A tiny "is everything ready?" checklist shared by the hero, the
// gallery and the loader. The loader won't lift until every part is
// ticked off, so the first thing you see is already alive, not a
// frozen frame, and nothing is still popping in while you scroll.
// ─────────────────────────────────────────────────────────────

import { framedProjects } from '../content/projects'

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

// ── The gallery's part: every picture and every live project frame ──
const waitingFor = new Set(framedProjects.flatMap((project) => (project.preview ? [project.preview] : project.slides ?? [])))
const galleryTotal = waitingFor.size
let resolveGallery: () => void
export const galleryReady = new Promise<void>((resolve) => (resolveGallery = resolve))
if (galleryTotal === 0) resolveGallery!() // nothing to wait for

// Gallery.tsx calls this when a picture or frame has loaded (or failed:
// one broken picture shouldn't keep everybody waiting).
export function markGalleryItem(src: string) {
  waitingFor.delete(src)
  if (waitingFor.size === 0) resolveGallery()
}

// 0..1: how much of everything is done (the loader uses this).
export function readyFraction() {
  return (done.size + galleryTotal - waitingFor.size) / (parts.length + galleryTotal)
}

// ── A second signal: "the head has finished forming" ──────────
// The terminal intro waits for this before it starts typing.
let resolveHeadFormed: () => void
export const headFormed = new Promise<void>((resolve) => (resolveHeadFormed = resolve))
export function markHeadFormed() {
  resolveHeadFormed()
}
