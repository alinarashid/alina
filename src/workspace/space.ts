// ─────────────────────────────────────────────────────────────
// space.ts
// The TV floats in a soft, pastel outer space:
//   • a night-sky dome with pink, lilac and teal nebula clouds
//   • twinkling stars
//   • a ringed planet and a little moon in the distance
//   • now and then, a shooting star
// It all follows the camera (so it always looks infinitely far away)
// and drifts very slowly, which makes the TV feel like it's floating.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'

const SKY_RADIUS = 44 // stays inside the camera's far limit (50)

export function buildSpace() {
  const space = new THREE.Group()
  const drift = new THREE.Group() // everything that slowly turns
  space.add(drift)

  // ── The sky dome: deep night blue → plum, with soft nebula clouds ──
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      // small value-noise + fbm, for cloudy nebula shapes
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n = mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        return n;
      }
      float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec3 d = normalize(vDir);
        // base: deep navy at the top, warm plum toward the horizon
        vec3 col = mix(vec3(0.10, 0.08, 0.20), vec3(0.03, 0.03, 0.09), smoothstep(-0.2, 0.9, d.y));
        // nebula clouds in three pastel colors, drifting very slowly
        float t = uTime * 0.01;
        float pink = smoothstep(0.52, 0.85, fbm(d * 2.2 + vec3(t, 0.0, 0.0)));
        float teal = smoothstep(0.55, 0.88, fbm(d * 2.6 + vec3(5.3, 1.7, -t)));
        float lilac = smoothstep(0.5, 0.82, fbm(d * 1.6 + vec3(-3.1, t, 2.2)));
        col += vec3(0.85, 0.42, 0.62) * pink * 0.45;
        col += vec3(0.30, 0.72, 0.78) * teal * 0.32;
        col += vec3(0.62, 0.52, 0.92) * lilac * 0.35;
        // a faint milky band across the sky
        float band = exp(-pow(d.y * 2.6 - d.x * 0.8, 2.0) * 3.0);
        col += vec3(0.55, 0.5, 0.75) * band * 0.12 * (0.6 + 0.4 * fbm(d * 6.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  drift.add(new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 32), skyMaterial))

  // ── Stars: little points that twinkle at their own pace ──
  const STAR_COUNT = 1800
  const positions = new Float32Array(STAR_COUNT * 3)
  const sizes = new Float32Array(STAR_COUNT)
  const phases = new Float32Array(STAR_COUNT)
  const tints = new Float32Array(STAR_COUNT * 3)
  const palette = [[1, 1, 1], [1, 0.85, 0.92], [0.85, 0.92, 1], [1, 0.95, 0.8]]
  for (let i = 0; i < STAR_COUNT; i++) {
    const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize()
    const r = SKY_RADIUS * (0.86 + Math.random() * 0.1)
    positions.set([dir.x * r, dir.y * r, dir.z * r], i * 3)
    sizes[i] = Math.random() < 0.06 ? 3.2 + Math.random() * 2 : 1 + Math.random() * 1.6 // a few big bright ones
    phases[i] = Math.random() * Math.PI * 2
    tints.set(palette[Math.floor(Math.random() * palette.length)], i * 3)
  }
  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  starGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  starGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  starGeometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 3))
  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aPhase; attribute vec3 aTint;
      uniform float uTime; uniform float uPixelRatio;
      varying float vGlow; varying vec3 vTint;
      void main() {
        vTint = aTint;
        vGlow = 0.55 + 0.45 * sin(uTime * (0.8 + fract(aPhase) * 1.6) + aPhase);
        gl_PointSize = aSize * uPixelRatio * (0.8 + vGlow * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow; varying vec3 vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vTint, soft * vGlow);
      }
    `,
  })
  drift.add(new THREE.Points(starGeometry, starMaterial))

  // ── A pastel ringed planet, far behind the TV ──
  const planetTexture = (() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const bands = ['#f6c7c7', '#f2b3c2', '#f7d9c4', '#e9b6d6', '#f4c9b0', '#f0bfd2', '#f9e0cc']
    for (let y = 0; y < 128; y += 8) { // soft horizontal stripes, like a gas giant
      ctx.fillStyle = bands[(y / 8) % bands.length]
      ctx.fillRect(0, y, 256, 8 + Math.sin(y) * 3)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  })()
  const planet = new THREE.Group()
  const planetBody = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 48, 32),
    new THREE.MeshStandardMaterial({ map: planetTexture, roughness: 0.9, emissive: '#7a4868', emissiveIntensity: 0.55, fog: false }),
  )
  planet.add(planetBody)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 6.2, 64),
    new THREE.MeshStandardMaterial({ color: '#f8e3c8', roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.7, emissive: '#6a4a40', emissiveIntensity: 0.4, fog: false }),
  )
  ring.rotation.set(Math.PI / 2 - 0.35, 0.2, 0)
  planet.add(ring)
  planet.position.set(24.8, -0.4, -23.2) // upper right of the opening view (measured from the camera)
  planet.rotation.z = 0.25
  drift.add(planet)

  // ── A little lilac moon with soft craters ──
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 32, 24),
    new THREE.MeshStandardMaterial({
      roughness: 1,
      emissive: '#5a5080',
      emissiveIntensity: 0.6,
      fog: false,
      map: (() => {
        const canvas = document.createElement('canvas')
        canvas.width = 128
        canvas.height = 64
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = '#d9d2f0'
        ctx.fillRect(0, 0, 128, 64)
        for (let i = 0; i < 26; i++) {
          ctx.fillStyle = 'rgba(150,135,200,0.45)'
          ctx.beginPath(); ctx.arc(Math.random() * 128, Math.random() * 64, 2 + Math.random() * 6, 0, Math.PI * 2); ctx.fill()
        }
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
      })(),
    }),
  )
  moon.position.set(2.1, 1.1, -33.9) // upper left of the opening view
  drift.add(moon)


  // ── Shooting star: a short bright streak, every so often ──
  const streakMaterial = new THREE.MeshBasicMaterial({ color: '#fff6e8', transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.05), streakMaterial)
  space.add(streak)
  let nextShootingStar = 4
  const shot = { start: -10, from: new THREE.Vector3(), dir: new THREE.Vector3() }

  // Called every frame: follow the camera, drift, twinkle
  function tick(time: number, dt: number, camera: THREE.Camera, still: boolean) {
    space.position.copy(camera.position) // always infinitely far away
    skyMaterial.uniforms.uTime.value = time
    starMaterial.uniforms.uTime.value = still ? 0 : time
    if (still) return
    drift.rotation.y += dt * 0.006 // the whole sky turns, very slowly
    planetBody.rotation.y += dt * 0.05
    // shooting star
    if (time > nextShootingStar) {
      nextShootingStar = time + 7 + Math.random() * 9
      shot.start = time
      shot.from.set(-12 + Math.random() * 24, 10 + Math.random() * 8, -30)
      shot.dir.set(1, -0.35 - Math.random() * 0.2, 0).normalize()
    }
    const t = (time - shot.start) / 1.1 // lasts about a second
    if (t >= 0 && t <= 1) {
      streak.position.copy(shot.from).addScaledVector(shot.dir, t * 18)
      streak.lookAt(camera.position) // face the camera, then tilt along its path
      streak.rotateZ(Math.atan2(shot.dir.y, shot.dir.x))
      streakMaterial.opacity = Math.sin(t * Math.PI) * 0.9
    } else {
      streakMaterial.opacity = 0
    }
  }

  return { space, tick }
}
