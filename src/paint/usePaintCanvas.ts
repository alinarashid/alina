// ─────────────────────────────────────────────────────────────
// usePaintCanvas.ts
// A React hook that fills a container with the living liquid.
// Uses three.js (a library that makes WebGL much easier).
//
// It makes its OWN <canvas> each time and removes it on cleanup.
// Why: in dev mode React mounts components twice on purpose (StrictMode),
// and two three.js renderers sharing one canvas fight over it and the
// drawing silently freezes. A fresh canvas per mount avoids that.
//
// In order:
//   1. Make a three.js renderer, scene and camera
//   2. Add the background: one rectangle running our liquid shader
//   3. Add the head (it loads in the background and appears later)
//   4. Draw your name into a texture the shader can read
//   5. Every frame: update time, mouse, melt and head, then draw
//   6. Be polite: pause off-screen, respect reduced motion, clean up
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { backgroundVertex, backgroundFragment } from './shaders'
import { paintColors, paintSettings, hexToRgb, isChalk, GALLERY_WHITE } from './palette'
import { drawNameCanvas } from './nameTexture'
import { createHead } from './head'
import { markReady, heroReady, markHeadFormed } from './ready'

const color = (hex: string) => new THREE.Vector3(...hexToRgb(hex))

export function usePaintCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const canvas = document.createElement('canvas')
    canvas.className = 'hero__paint'
    canvas.setAttribute('aria-hidden', 'true')
    container.appendChild(canvas)

    // ── 1. Renderer, scene, camera ─────────────────────────
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    } catch {
      canvas.remove()
      return // no WebGL: the CSS background shows instead
    }
    // Our shaders pick exact colors themselves, so tell three.js not to adjust them.
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace

    const scene = new THREE.Scene()
    // Same camera as the old portfolio, so the head is the same size.
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.z = 5

    // ── Shader inputs ("uniforms"), shared by background AND head ──
    // Both materials hold these exact objects, so they always agree.
    const uniforms: Record<string, THREE.IUniform> = {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.55) },
      uGrainSeed: { value: 0.5 },
      uGrain: { value: paintSettings.grain },
      uZoom: { value: paintSettings.zoom },
      uCursorPull: { value: paintSettings.cursorPull },
      uIridescence: { value: paintSettings.iridescence },
      uOilBands: { value: paintSettings.oilBands },
      uChalk: { value: paintSettings.chalk },
      uLight: { value: isChalk ? 1 : 0 },
      uDiveColor: { value: color(GALLERY_WHITE) },
      uSweep: { value: 0 },
      uSweepFade: { value: 0 },
      uBase: { value: color(paintColors.base) },
      uMain: { value: color(paintColors.main) },
      uSoft: { value: color(paintColors.soft) },
      uPeak: { value: color(paintColors.peak) },
      uAccent: { value: color(paintColors.accent) },
      // background only:
      uMelt: { value: 0 },
      uName: { value: null },
      uNameColor: { value: color(paintColors.name) },
      // head only:
      uHeadAppear: { value: 0 },
      // the scroll dive (both):
      uDive: { value: 0 },
    }

    // ── 2. The background rectangle ────────────────────────
    const backgroundMaterial = new THREE.ShaderMaterial({
      vertexShader: backgroundVertex,
      fragmentShader: backgroundFragment,
      uniforms,
      depthTest: false,
      depthWrite: false,
    })
    const background = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backgroundMaterial)
    background.frustumCulled = false
    background.renderOrder = -1 // always drawn first, behind the head
    scene.add(background)

    // ── 3. The head ────────────────────────────────────────
    // When the model arrives, "warm it up": make the graphics card prepare
    // its shader now (while the loader is still up), so it never stutters
    // later. Then tick it off the ready checklist.
    let disposed = false // set on cleanup, so late callbacks don't touch a dead renderer
    const head = createHead(scene, uniforms, (mesh) => {
      if (disposed) return
      if (mesh) {
        mesh.visible = true
        renderer.compile(scene, camera)
        mesh.visible = false
      }
      afterFrames(2, () => markReady('head'))
    })

    // Runs something after N frames have actually been drawn.
    function afterFrames(count: number, callback: () => void) {
      if (count <= 0) return callback()
      requestAnimationFrame(() => afterFrames(count - 1, callback))
    }

    // ── 4. The name texture ────────────────────────────────
    let nameTexture: THREE.CanvasTexture | null = null
    async function updateNameTexture() {
      if (!canvas) return
      const picture = await drawNameCanvas(canvas.width, canvas.height)
      if (disposed) return
      nameTexture?.dispose()
      nameTexture = new THREE.CanvasTexture(picture)
      nameTexture.minFilter = THREE.LinearFilter // screen-sized, no mipmaps needed
      uniforms.uName.value = nameTexture
      drawFrame() // show it right away, even when paused
      markReady('name')
    }

    // ── Keep the canvas sharp at any size ──────────────────
    function resize() {
      if (!canvas) return
      const pixelRatio = Math.min(window.devicePixelRatio, 1.5) // sharp, without cooking the laptop
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
      camera.aspect = canvas.clientWidth / canvas.clientHeight
      camera.updateProjectionMatrix()
      const size = renderer.getDrawingBufferSize(new THREE.Vector2())
      uniforms.uResolution.value.copy(size)
      updateNameTexture()
    }

    // ── The cursor, the melt, and the head's entrance ──────
    // meltTarget = how much you've interacted (goes up as you move)
    // melt       = what the shader shows; glides toward meltTarget, so it fades SLOWLY
    // headAppear = 0 until the name is nearly gone, then morphs in to 1
    const mouse = { targetX: 0.5, targetY: 0.55, smoothX: 0.5, smoothY: 0.55 }
    let meltTarget = 0
    let melt = 0
    let headAppear = 0
    let headProgress = 0 // 0..1 through the entrance, in real time

    // ── The scroll dive ─────────────────────────────────────
    // The hero lives inside a tall section (.hero-scroll). While you scroll
    // through it, the hero stays pinned and `dive` goes 0 → 1.
    // `dive` is smoothed, so mouse-wheel jumps don't make it jerk.
    const scrollSection = container.closest('.hero-scroll') as HTMLElement | null
    let dive = 0

    function scrollProgress() {
      if (!scrollSection) return 0
      const box = scrollSection.getBoundingClientRect()
      const scrollable = box.height - window.innerHeight
      return scrollable > 0 ? Math.min(Math.max(-box.top / scrollable, 0), 1) : 0
    }

    // If you haven't moved the mouse for a while, the name dissolves by itself,
    // so every visitor gets to see the head and the intro.
    let idleTimer = window.setTimeout(() => (meltTarget = 1), paintSettings.autoDissolveAfter * 1000)
    let hasPointer = false

    // Preview shortcut: add ?head to the URL to skip the name and watch the
    // head form right after the loader lifts.
    if (new URLSearchParams(window.location.search).has('head')) {
      heroReady.then(() => setTimeout(() => (meltTarget = melt = 1), 900))
    }

    function onPointerMove(event: PointerEvent) {
      if (!canvas || sweepStart) return // mid-swipe to the workspace: the swipe is in charge
      const box = canvas.getBoundingClientRect()
      const x = (event.clientX - box.left) / box.width
      const y = 1 - (event.clientY - box.top) / box.height // flip: WebGL's y goes up

      // The first event is the mouse arriving on the page, not a stir.
      if (!hasPointer) {
        hasPointer = true
        mouse.targetX = mouse.smoothX = x
        mouse.targetY = mouse.smoothY = y
        return
      }

      const distance = Math.hypot(x - mouse.targetX, y - mouse.targetY)
      meltTarget = Math.min(meltTarget + distance * paintSettings.meltSpeed, 1)

      // They're interacting: restart the "idle" countdown.
      clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => (meltTarget = 1), paintSettings.autoDissolveAfter * 1000)
      mouse.targetX = x
      mouse.targetY = y
    }

    // The swipe to the workspace (src/warp/warp.ts asks for it): drag the
    // liquid to the left over `duration` ms, like your hand pulling it.
    let sweepStart = 0
    let sweepDuration = 1
    function onLiquidSweep(event: Event) {
      sweepStart = performance.now()
      sweepDuration = (event as CustomEvent<{ duration: number }>).detail?.duration ?? 2500
      meltTarget = 1          // whatever's left of your name goes with it
    }
    window.addEventListener('liquid-sweep', onLiquidSweep)
    // Came back with the browser's Back button: pour the liquid back in
    function onLiquidReset() {
      sweepStart = 0
      uniforms.uSweep.value = 0
      uniforms.uSweepFade.value = 0
      mouse.targetX = 0.5
    }
    window.addEventListener('liquid-reset', onLiquidReset)

    // ── 5. The animation loop ──────────────────────────────
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const startTime = performance.now()

    // The liquid's own clock. Instead of using real time directly, we add up
    // small steps, so we can speed it up for the entrance and slow it back down
    // smoothly (no jumps).
    let liquidTime = 0
    let lastFrameTime = performance.now()
    let revealTime = Infinity // set once everything is ready (the curtain lifts then)
    heroReady.then(() => (revealTime = performance.now()))

    // People with "reduced motion" on don't get the melt animation, so they'd
    // never reach the head or the intro. Show them the intro right away.
    if (reducedMotion) heroReady.then(() => markHeadFormed())
    let frameId = 0
    let isVisible = true

    function drawFrame() {
      if (disposed) return
      const now = performance.now()
      const seconds = (now - startTime) / 1000
      const step = Math.min((now - lastFrameTime) / 1000, 0.1) // seconds since last frame (capped, so tab-switches don't jump)
      lastFrameTime = now

      // Entrance surge: right after the reveal the oil swirls faster,
      // then eases back to normal (exponential settle, ~2 seconds).
      const sinceReveal = Math.max(0, (now - revealTime) / 1000)
      const surge = 1 + paintSettings.entranceBoost * Math.exp(-sinceReveal / 1.2)
      liquidTime += step * paintSettings.speed * (now >= revealTime ? surge : 1)

      mouse.smoothX += (mouse.targetX - mouse.smoothX) * 0.045 // same glide as the old site
      mouse.smoothY += (mouse.targetY - mouse.smoothY) * 0.045

      // Scroll progress → dive (smoothed). Scrolling also finishes the
      // name + head right away, so nobody dives into an empty screen.
      const targetDive = scrollProgress()
      dive += (targetDive - dive) * (reducedMotion ? 1 : 0.12)
      if (targetDive > 0.02) meltTarget = 1
      document.documentElement.style.setProperty('--dive', dive.toFixed(3)) // lets CSS fade the text

      // The camera flies toward the top of the head and into it.
      // (Eased: slow start, fast finish, like falling in.) Reduced motion: no fly-through.
      const fly = reducedMotion ? 0 : dive * dive * dive
      camera.position.set(0, fly * 0.75, 5 - fly * 4.75)
      camera.lookAt(0, fly * 0.6, 0)
      uniforms.uDive.value = dive

      // The melt glides gently... but once you've stirred enough (target = 1),
      // the last bit finishes briskly instead of crawling for ~7 seconds.
      const meltGlide = meltTarget >= 1 ? 0.03 : paintSettings.meltSmoothness
      melt += (meltTarget - melt) * meltGlide
      if (paintSettings.comesBack) meltTarget *= paintSettings.reformSpeed

      // The head's entrance runs on a real clock (not a slow glide), so it's
      // quick and finishes cleanly. It starts while the last bits of your name
      // are still dissolving, so one flows into the other.
      if (melt > paintSettings.headStartsAt) {
        headProgress = Math.min(headProgress + step / paintSettings.headFormSeconds, 1)
      } else if (paintSettings.comesBack) {
        headProgress = Math.max(headProgress - step / paintSettings.headFormSeconds, 0)
      }
      // Ease in and out (slow start, quick middle, soft landing).
      headAppear = reducedMotion
        ? (headProgress > 0 ? 1 : 0)
        : headProgress < 0.5
          ? 4 * headProgress ** 3
          : 1 - (-2 * headProgress + 2) ** 3 / 2

      if (sweepStart) {
        const k = Math.min(1, (now - sweepStart) / sweepDuration)
        const ease = (x: number) => x * x * (3 - 2 * x)
        const part = (from: number, to: number) => ease(Math.min(1, Math.max(0, (k - from) / (to - from))))
        // 1) first the head melts back into the liquid (its entrance, in reverse),
        //    and nothing else moves yet…
        headAppear *= 1 - part(0, 0.3)
        // 2) …once it's gone, the liquid gets dragged left (and leans left,
        //    as if the cursor pulled it there)…
        uniforms.uSweep.value = part(0.36, 1)
        if (k > 0.36) { mouse.targetX = -0.4; mouse.targetY = 0.5 }
        // 3) …and the background colour follows, slowly
        uniforms.uSweepFade.value = part(0.58, 1)
      }

      uniforms.uTime.value = reducedMotion ? 0 : liquidTime
      uniforms.uMouse.value.set(mouse.smoothX, mouse.smoothY)
      uniforms.uMelt.value = reducedMotion ? 0 : melt
      uniforms.uHeadAppear.value = headAppear
      if (headAppear >= 0.98) markHeadFormed() // tells the terminal intro to start typing
      uniforms.uGrainSeed.value = reducedMotion ? 0.5 : seconds % 1

      head.update({
        mouseX: mouse.smoothX,
        mouseY: mouse.smoothY,
        seconds,
        appear: headAppear,
        dive: reducedMotion ? 0 : dive,
        reducedMotion,
      })

      renderer.render(scene, camera)
    }

    function loop() {
      drawFrame()
      if (isVisible && !document.hidden) frameId = requestAnimationFrame(loop)
    }

    function restart() {
      if (reducedMotion || !isVisible || document.hidden) return
      cancelAnimationFrame(frameId)
      loop()
    }

    // Prepare the background shader right away, draw a few real frames,
    // and only then tell the loader the liquid is ready.
    renderer.compile(scene, camera)
    resize()
    // Re-measure whenever the canvas itself changes size. (Not the window's
    // "resize": iPhone Safari settles the page size late without telling us,
    // which left the head squashed.)
    const sizeWatcher = new ResizeObserver(resize)
    sizeWatcher.observe(canvas)
    window.addEventListener('pointermove', onPointerMove)
    // Reduced motion has no animation loop, so redraw on scroll instead.
    const onScroll = () => reducedMotion && drawFrame()
    window.addEventListener('scroll', onScroll, { passive: true })
    if (reducedMotion) drawFrame()
    else loop()
    afterFrames(3, () => markReady('liquid'))

    // ── 6. Be polite ───────────────────────────────────────
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting
      restart()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', restart)

    return () => {
      disposed = true
      cancelAnimationFrame(frameId)
      observer.disconnect()
      sizeWatcher.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('liquid-sweep', onLiquidSweep)
      window.removeEventListener('liquid-reset', onLiquidReset)
      clearTimeout(idleTimer)
      document.removeEventListener('visibilitychange', restart)
      head.dispose()
      nameTexture?.dispose()
      backgroundMaterial.dispose()
      background.geometry.dispose()
      renderer.dispose()
      renderer.forceContextLoss() // fully release the graphics card for this canvas
      canvas.remove()
    }
  }, [])

  return containerRef
}
