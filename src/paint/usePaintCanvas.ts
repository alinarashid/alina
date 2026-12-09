// ─────────────────────────────────────────────────────────────
// usePaintCanvas.ts
// A React hook that turns a <canvas> into the living liquid.
//
// In order:
//   1. Set up WebGL (the browser's graphics-card API)
//   2. Compile our shaders into a "program"
//   3. Draw one rectangle covering the canvas
//   4. Draw your name into a texture the shader can read
//   5. Every frame: send time, mouse and "melt" to the shader, draw
//   6. Be polite: pause off-screen, respect reduced motion, clean up
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef } from 'react'
import { vertexShader, fragmentShader } from './shaders'
import { paintColors, paintSettings, hexToRgb } from './palette'
import { drawNameCanvas } from './nameTexture'

export function usePaintCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // ── 1. Get WebGL ───────────────────────────────────────
    const gl = canvas.getContext('webgl')
    if (!gl) return // very old browser: the CSS background shows instead

    // ── 2. Build the shader program ────────────────────────
    const program = createProgram(gl, vertexShader, fragmentShader)
    if (!program) return
    gl.useProgram(program)

    // ── 3. One rectangle (two triangles) covering the screen ─
    const corners = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW)
    const positionLocation = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(positionLocation)
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

    // ── Shader inputs ("uniforms") ─────────────────────────
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const u = {
      resolution: uniform('uResolution'),
      time: uniform('uTime'),
      mouse: uniform('uMouse'),
      melt: uniform('uMelt'),
      grainSeed: uniform('uGrainSeed'),
    }

    // These never change, so we send them once.
    gl.uniform3fv(uniform('uBase'), hexToRgb(paintColors.base))
    gl.uniform3fv(uniform('uMain'), hexToRgb(paintColors.main))
    gl.uniform3fv(uniform('uSoft'), hexToRgb(paintColors.soft))
    gl.uniform3fv(uniform('uPeak'), hexToRgb(paintColors.peak))
    gl.uniform3fv(uniform('uAccent'), hexToRgb(paintColors.accent))
    gl.uniform3fv(uniform('uNameColor'), hexToRgb(paintColors.name))
    gl.uniform1f(uniform('uGrain'), paintSettings.grain)
    gl.uniform1f(uniform('uZoom'), paintSettings.zoom)
    gl.uniform1f(uniform('uCursorPull'), paintSettings.cursorPull)
    gl.uniform1f(uniform('uIridescence'), paintSettings.iridescence)
    gl.uniform1f(uniform('uOilBands'), paintSettings.oilBands)
    gl.uniform1f(uniform('uChalk'), paintSettings.chalk)

    // ── 4. The name texture ────────────────────────────────
    const nameTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, nameTexture)
    // Screen-sized pictures aren't powers of two, so WebGL needs these settings.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true) // canvas y goes down, WebGL y goes up
    gl.uniform1i(uniform('uName'), 0)

    async function updateNameTexture() {
      if (!canvas || !gl) return
      const picture = await drawNameCanvas(canvas.width, canvas.height)
      gl.bindTexture(gl.TEXTURE_2D, nameTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      drawFrame() // show it right away, even when paused
    }

    // ── Keep the canvas sharp at any size ──────────────────
    // Pixel ratio capped at 1.5: sharp, without cooking the laptop.
    function resize() {
      if (!canvas || !gl) return
      const pixelRatio = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.floor(canvas.clientWidth * pixelRatio)
      canvas.height = Math.floor(canvas.clientHeight * pixelRatio)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.resolution, canvas.width, canvas.height)
      updateNameTexture() // redraw the name at the new size
    }

    // ── The cursor and the melt ────────────────────────────
    // target = where the mouse really is
    // smooth = where the shader thinks it is (glides, like liquid)
    // meltTarget = how much you've interacted (goes up as you move)
    // melt       = what the shader shows; it glides toward meltTarget,
    //              so even a quick flick fades the name SLOWLY
    const mouse = { targetX: 0.5, targetY: 0.55, smoothX: 0.5, smoothY: 0.55 }
    let meltTarget = 0
    let melt = 0
    let hasPointer = false // the first event only tells us WHERE the mouse is

    function onPointerMove(event: PointerEvent) {
      if (!canvas) return
      const box = canvas.getBoundingClientRect()
      const x = (event.clientX - box.left) / box.width
      const y = 1 - (event.clientY - box.top) / box.height // flip: WebGL's y goes up

      // The very first event is the mouse "arriving" on the page, not a stir,
      // so it shouldn't start melting your name. Just remember the position.
      if (!hasPointer) {
        hasPointer = true
        mouse.targetX = mouse.smoothX = x
        mouse.targetY = mouse.smoothY = y
        return
      }

      const distance = Math.hypot(x - mouse.targetX, y - mouse.targetY)
      meltTarget = Math.min(meltTarget + distance * paintSettings.meltSpeed, 1)

      mouse.targetX = x
      mouse.targetY = y
    }

    // ── 5. The animation loop ──────────────────────────────
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const startTime = performance.now()
    let frameId = 0
    let isVisible = true

    function drawFrame() {
      if (!gl) return
      const seconds = (performance.now() - startTime) / 1000

      mouse.smoothX += (mouse.targetX - mouse.smoothX) * 0.045 // same glide as the old site
      mouse.smoothY += (mouse.targetY - mouse.smoothY) * 0.045
      // Glide the visible melt toward the target: a slow, soft disappearance.
      melt += (meltTarget - melt) * paintSettings.meltSmoothness
      // Only if comesBack is on does the name return when you stop.
      if (paintSettings.comesBack) meltTarget *= paintSettings.reformSpeed

      gl.uniform1f(u.time, reducedMotion ? 0 : seconds * paintSettings.speed)
      gl.uniform2f(u.mouse, mouse.smoothX, mouse.smoothY)
      gl.uniform1f(u.melt, reducedMotion ? 0 : melt)
      gl.uniform1f(u.grainSeed, reducedMotion ? 0.5 : (seconds % 1000) % 1)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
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

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove)
    if (reducedMotion) drawFrame()
    else loop()

    // ── 6. Be polite ───────────────────────────────────────
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting
      restart()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', restart)

    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('visibilitychange', restart)
      gl.deleteTexture(nameTexture)
      gl.deleteProgram(program)
      gl.deleteBuffer(buffer)
    }
  }, [])

  return canvasRef
}

// ─────────────────────────────────────────────────────────────
// Helpers: turn shader text into a program the GPU can run.
// Shader mistakes show up in the browser console with the line.
// ─────────────────────────────────────────────────────────────

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader error:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)
  if (!vertex || !fragment) return null
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program error:', gl.getProgramInfoLog(program))
    return null
  }
  return program
}
