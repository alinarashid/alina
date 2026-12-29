// ─────────────────────────────────────────────────────────────
// head.ts
// The 3D head from your old portfolio. It has no color of its own:
// its shader just BENDS the liquid around its shape (see shaders.ts),
// so it looks like it's made of the oil.
//
// It appears (slowly) only after your name has fully dissolved,
// and it turns to look at your cursor, lagging a little behind,
// like a heavy thing floating in liquid.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { headVertex, headFragment } from './shaders'

const MODEL_URL = '/models/head.glb'

// The model file is compressed (16 MB → 2.5 MB): points and normals are stored
// as small whole numbers. Turn them back into plain decimals, so we can move
// and scale them below.
function unpack(packed: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const values = new Float32Array(packed.count * 3)
  for (let i = 0; i < packed.count; i++) {
    values[i * 3] = packed.getX(i)
    values[i * 3 + 1] = packed.getY(i)
    values[i * 3 + 2] = packed.getZ(i)
  }
  return new THREE.BufferAttribute(values, 3)
}

// Size and place: centered on screen, where your name was.
const SCALE = 1.868
const POSITION = new THREE.Vector3(0, -0.03, 0)

// Looking at the cursor. Small angles on purpose: the model is a
// bust, so the shoulders turn with the head. Too much looks broken.
const MAX_YAW = 0.26     // left/right
const MAX_PITCH = 0.16   // up/down (smaller: the neck cut shows fast)
const TURN_LAG = 0.05    // slower than the liquid's own glide, so it feels heavy

// Scrolling dives INTO the head: it tilts forward this much (radians, ~57°).
const DIVE_TILT = 1.0

// A slow idle drift, so it's never perfectly still.
const IDLE_AMOUNT = 0.03
const IDLE_PERIOD = 8.0  // seconds

export function createHead(
  scene: THREE.Scene,
  sharedUniforms: Record<string, THREE.IUniform>,
  onLoaded: (mesh: THREE.Mesh | null) => void, // told when the model is in (null if it failed)
) {
  const group = new THREE.Group() // carries the rotation
  group.position.copy(POSITION)
  scene.add(group)

  const material = new THREE.ShaderMaterial({
    vertexShader: headVertex,
    fragmentShader: headFragment,
    uniforms: sharedUniforms, // the SAME objects as the background: same time, mouse, colors
    transparent: true,        // so it can fade in
    depthWrite: true,
    depthTest: true,
  })

  let mesh: THREE.Mesh | null = null
  let yaw = 0
  let pitch = 0

  // Load the model in the background. The loader screen waits for it.
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(MODEL_URL, (gltf) => {
    let geometry: THREE.BufferGeometry | null = null
    gltf.scene.traverse((child) => {
      if (!geometry && (child as THREE.Mesh).isMesh) geometry = (child as THREE.Mesh).geometry
    })
    if (!geometry) return onLoaded(null)

    // Center the model and make it exactly 1 unit tall, so SCALE is predictable.
    const geo = (geometry as THREE.BufferGeometry).clone()
    geo.setAttribute('position', unpack(geo.attributes.position))
    if (geo.attributes.normal) geo.setAttribute('normal', unpack(geo.attributes.normal))
    geo.computeBoundingBox()
    const size = geo.boundingBox!.getSize(new THREE.Vector3())
    const center = geo.boundingBox!.getCenter(new THREE.Vector3())
    geo.translate(-center.x, -center.y, -center.z)
    const fit = size.y > 0 ? 1 / size.y : 1
    geo.scale(fit, fit, fit)
    // The model already has smooth normals (surface directions), so we only
    // compute them if they're missing. Recomputing 335k points is slow.
    if (!geo.attributes.normal) geo.computeVertexNormals()

    mesh = new THREE.Mesh(geo, material)
    mesh.scale.setScalar(SCALE)
    mesh.frustumCulled = false
    mesh.visible = false
    group.add(mesh)
    onLoaded(mesh)
  }, undefined, () => onLoaded(null)) // if loading fails, don't hold the site hostage

  // Called every frame by the paint loop.
  function update(options: {
    mouseX: number
    mouseY: number
    seconds: number
    appear: number
    dive: number // 0..1: how far we've scrolled "into the head"
    reducedMotion: boolean
  }) {
    if (!mesh) return
    mesh.visible = options.appear > 0.001 // don't draw it at all until it starts appearing

    // Mouse is 0..1; turn it into -1..1 (center = 0).
    const mx = Math.max(-1, Math.min(1, options.mouseX * 2 - 1))
    const my = Math.max(-1, Math.min(1, options.mouseY * 2 - 1))

    // Turn toward the cursor, gliding (lagging) behind it.
    const ease = options.reducedMotion ? 1 : TURN_LAG
    yaw += (mx * MAX_YAW - yaw) * ease
    pitch += (-my * MAX_PITCH - pitch) * ease // cursor up = look up

    // Idle drift on two different rhythms, so it never visibly repeats.
    let idleYaw = 0
    let idlePitch = 0
    if (!options.reducedMotion) {
      const TAU = Math.PI * 2
      idleYaw = Math.sin((options.seconds * TAU) / IDLE_PERIOD) * IDLE_AMOUNT
      idlePitch = Math.sin((options.seconds * TAU) / (IDLE_PERIOD * 1.618) + 1.7) * IDLE_AMOUNT
    }

    // While diving, the head bows forward more and more (showing the top of
    // the head to the camera), and stops following the cursor.
    const follow = 1 - options.dive
    group.rotation.y = (yaw + idleYaw) * follow
    group.rotation.x = (pitch + idlePitch) * follow + options.dive * DIVE_TILT
  }

  function dispose() {
    material.dispose()
    mesh?.geometry.dispose()
  }

  return { update, dispose }
}
