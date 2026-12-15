// ─────────────────────────────────────────────────────────────
// rocket3d.ts
// The glass rocket for the ride to the workspace (see warp.ts).
//
// Made like the head on the homepage: it has no colour of its own.
// It BENDS whatever is behind it (the night sky and stars),
// and catches an oily rainbow sheen at its edges, like a soap bubble.
//
//   preloadRocket()      — fetch the model early (it's small, ~85 KB)
//   createRocketScene()  — a see-through 3D layer on top of the page;
//                          call .update(...) each frame to place it
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const MODEL_URL = '/models/rocket.glb'

let loading: Promise<THREE.BufferGeometry | null> | null = null

// Load the model once, and tidy it up:
// one piece, centred, 1 unit long, nose pointing straight up (+Y).
export function preloadRocket() {
  if (loading) return loading
  loading = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(MODEL_URL)
    .then((gltf) => {
      gltf.scene.updateMatrixWorld(true)
      const parts: THREE.BufferGeometry[] = []
      gltf.scene.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (!mesh.isMesh) return
        const part = new THREE.BufferGeometry()
        // the file stores points as compact whole numbers; turn them into
        // plain decimals first, or moving them into place would squash them
        const packed = mesh.geometry.attributes.position
        const points = new Float32Array(packed.count * 3)
        for (let i = 0; i < packed.count; i++) {
          points[i * 3] = packed.getX(i)
          points[i * 3 + 1] = packed.getY(i)
          points[i * 3 + 2] = packed.getZ(i)
        }
        part.setAttribute('position', new THREE.BufferAttribute(points, 3))
        if (mesh.geometry.index) part.setIndex(mesh.geometry.index.clone())
        part.applyMatrix4(mesh.matrixWorld)
        parts.push(part.index ? part.toNonIndexed() : part)
      })
      if (!parts.length) return null
      const geometry = mergeGeometries(parts)!
      straightenUp(geometry)
      geometry.computeVertexNormals()
      return geometry
    })
    .catch(() => null) // no rocket? the ride still works, just without it
  return loading
}

// The model comes tilted. Find its long direction (the body), turn that
// to point up, and make sure the nose (the thin end) is the top, not the fins.
function straightenUp(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox()
  geometry.translate(...geometry.boundingBox!.getCenter(new THREE.Vector3()).negate().toArray())
  const pos = geometry.attributes.position
  const p = new THREE.Vector3()

  // the long direction: keep nudging a guess towards where the points spread most
  let axis = new THREE.Vector3(1, 1, 1).normalize()
  for (let round = 0; round < 12; round++) {
    const next = new THREE.Vector3()
    for (let i = 0; i < pos.count; i += 3) {
      p.fromBufferAttribute(pos, i)
      next.addScaledVector(p, p.dot(axis))
    }
    axis = next.normalize()
  }
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, new THREE.Vector3(0, 1, 0)))

  // nose up: the fins make the bottom end wider than the nose end
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  const height = box.max.y - box.min.y
  let topWidth = 0, bottomWidth = 0
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    const across = Math.hypot(p.x, p.z)
    if (p.y > box.max.y - height * 0.2) topWidth = Math.max(topWidth, across)
    if (p.y < box.min.y + height * 0.2) bottomWidth = Math.max(bottomWidth, across)
  }
  if (topWidth > bottomWidth) geometry.rotateZ(Math.PI)

  geometry.computeBoundingBox()
  const center = geometry.boundingBox!.getCenter(new THREE.Vector3())
  geometry.translate(-center.x, -center.y, -center.z)
  const size = geometry.boundingBox!.getSize(new THREE.Vector3())
  geometry.scale(1 / size.y, 1 / size.y, 1 / size.y)
}

const glassVertex = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = viewPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewPos;
  }
`

const glassFragment = /* glsl */ `
  uniform sampler2D uBackdrop;  // what's behind the rocket (the sky and stars)
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uAlpha;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(-vViewPos);
    float facing = abs(dot(N, V));
    float edge = pow(1.0 - facing, 2.4); // 1 at the outline, 0 facing us

    // Bend what's behind: read the backdrop from a spot pushed along the surface
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 bentUv = uv + N.xy * (0.025 + edge * 0.07);
    vec3 behind = texture2D(uBackdrop, bentUv).rgb;

    // Oily rainbow sheen, in the site's pastels, sliding as it turns
    vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + facing * 1.4 + uTime * 0.25 + vViewPos.y * 0.6));
    vec3 sheen = mix(rainbow, vec3(1.0, 0.86, 0.94), 0.35);
    float rim = smoothstep(0.12, 0.9, edge);
    float body = pow(1.0 - facing, 1.2) * 0.4 + 0.06;

    // A soft glint, like light on glass
    vec3 L = normalize(vec3(-0.4, 0.8, 0.6));
    float glint = pow(max(dot(reflect(-L, N), V), 0.0), 48.0) * 0.9;

    vec3 color = behind * 1.05 + 0.03 + sheen * (rim * 0.95 + body) + glint;
    gl_FragColor = vec4(color, uAlpha * (0.55 + rim * 0.45 + glint));
  }
`

// A small glowing flame at the tail (a soft dot that flickers)
function makeFlame() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  glow.addColorStop(0, 'rgba(255,250,230,1)')
  glow.addColorStop(0.25, 'rgba(255,190,150,0.9)')
  glow.addColorStop(0.6, 'rgba(246,167,200,0.35)')
  glow.addColorStop(1, 'rgba(201,166,232,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  const material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
  return new THREE.Sprite(material)
}

export function createRocketScene(geometry: THREE.BufferGeometry, backdrop: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '10001', pointerEvents: 'none' })
  document.body.append(canvas)

  const w = window.innerWidth
  const h = window.innerHeight
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(w, h, false)
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100)
  camera.position.set(0, 0, 5)
  // how many 3D units one screen pixel is, on the rocket's plane
  const unitsPerPixel = (2 * 5 * Math.tan(THREE.MathUtils.degToRad(20))) / h

  const backdropTexture = new THREE.CanvasTexture(backdrop)
  const size = renderer.getDrawingBufferSize(new THREE.Vector2())
  const material = new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: {
      uBackdrop: { value: backdropTexture },
      uResolution: { value: size },
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
    transparent: true,
  })

  // Seen from the side, nose pointing right (the way it flies).
  //   flight: where it is + nose tilting up/down (the sway)
  //   roll:   turning around its own long axis
  const flight = new THREE.Group()
  const roll = new THREE.Group()
  roll.rotation.z = -Math.PI / 2 // the model points up; tip it over to point right
  const tilt = new THREE.Group()
  tilt.add(new THREE.Mesh(geometry, material))
  const flame = makeFlame()
  flame.position.y = -0.58 // the tail
  tilt.add(flame)
  roll.add(tilt)
  flight.add(roll)
  flight.rotation.y = -0.35 // nose turned slightly away from us: a 3/4 view, so it looks 3D
  scene.add(flight)

  const PORTHOLE_TOWARDS_US = -1.4 // turn the rocket around itself so its round window faces us
  const LENGTH_PX = Math.min(260, w * 0.3) // how long the rocket looks on screen

  function update(options: {
    x: number      // where its centre is on screen, in pixels
    y: number
    pitch: number  // nose up (+) / down (−), radians
    spin: number   // turn around its own long axis, radians
    flame: number  // 1 = normal, bigger = blasting off
    alpha: number
    seconds: number
  }) {
    flight.position.set((options.x - w / 2) * unitsPerPixel, -(options.y - h / 2) * unitsPerPixel, 0)
    flight.rotation.z = options.pitch
    flight.scale.setScalar(LENGTH_PX * unitsPerPixel)
    tilt.rotation.y = PORTHOLE_TOWARDS_US + options.spin
    flame.scale.setScalar((0.32 + Math.random() * 0.1) * options.flame)
    material.uniforms.uTime.value = options.seconds
    material.uniforms.uAlpha.value = options.alpha
    flame.material.opacity = options.alpha
    backdropTexture.needsUpdate = true // the sky behind is moving, so refresh it
    renderer.render(scene, camera)
  }

  function dispose() {
    renderer.dispose()
    material.dispose()
    backdropTexture.dispose()
    canvas.remove()
  }

  return { update, dispose }
}
