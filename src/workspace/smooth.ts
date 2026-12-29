// ─────────────────────────────────────────────────────────────
// smooth.ts
// Little helpers that keep the page moving while heavy things load.
//
// The browser can only do one thing at a time: if we build the whole room
// in one go, the stars freeze mid-landing. So we do a bit, let the browser
// draw a frame, do a bit more, and so on.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'

// Wait until the browser has drawn the next frame.
export function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve))
    setTimeout(resolve, 250) // background tabs don't draw frames: carry on anyway
  })
}

// Run something that's written in steps (a function* that says `yield`
// between them), with one drawn frame after each step.
export async function runInSteps<Result>(steps: Generator<void, Result, void>) {
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
    await nextFrame()
  }
}

// Have the graphics card prepare its programs (shaders) in the background,
// and wait until they're all ready. Drawing before that would freeze the page.
export async function prepareShaders(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  renderer.compile(scene, camera)
  const programs = () => (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[]
  while (!programs().every((program) => program.isReady())) await nextFrame()
}

// Show an object a few pieces per frame. The first time a piece is drawn it
// has to be copied to the graphics card, which is slow for all of them at once.
export async function revealGradually(object: THREE.Object3D, piecesPerFrame = 10) {
  const pieces: THREE.Object3D[] = []
  object.traverse((child) => { if ((child as THREE.Mesh).isMesh && child.visible) pieces.push(child) })
  pieces.forEach((piece) => (piece.visible = false))
  object.visible = true // (its lights are on from here)
  for (let i = 0; i < pieces.length; i += piecesPerFrame) {
    pieces.slice(i, i + piecesPerFrame).forEach((piece) => (piece.visible = true))
    await nextFrame()
  }
}
