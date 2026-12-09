import {
  Color,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import {
  type AcidPoolItem,
  type BeamItem,
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_RINGS,
  type ParticleItem,
  type ProjectileItem,
  type ShockRingItem,
  type SimulationState,
} from '../simulation/types.ts'
import type { PoolVisualRefs } from './sceneTypes.ts'

const _dummyObj = new Object3D()
const _tmpColor = new Color()
const _vecA = new Vector3()
const _vecB = new Vector3()
const _upVec = new Vector3(0, 1, 0)
const _quat = new Quaternion()

/** Pre-initializes particle InstancedMesh matrices & instanceColor once on mount. */
export function initParticleInstancedMesh(mesh: InstancedMesh | null): void {
  if (!mesh) {
    return
  }
  _tmpColor.set('#ffffff')
  for (let i = 0; i < MAX_PARTICLES; i++) {
    _dummyObj.position.set(0, -100, 0)
    _dummyObj.scale.setScalar(0.001)
    _dummyObj.updateMatrix()
    mesh.setMatrixAt(i, _dummyObj.matrix)
    mesh.setColorAt(i, _tmpColor)
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true
  }
}

function updateParticleMatrices(
  partPool: readonly ParticleItem[],
  mesh: InstancedMesh,
  params: { dt: number; gravity: number; scaleMult: number; minY: number; onlyActive: boolean },
): void {
  let anyMoved = false
  let anyColor = false
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const pt = partPool[i]
    if (!pt?.active) {
      continue
    }
    anyMoved = true
    pt.life -= params.dt
    if (pt.life <= 0) {
      pt.active = false
      _dummyObj.position.set(0, -100, 0)
      _dummyObj.scale.setScalar(0.001)
    } else {
      pt.x += pt.vx * params.dt
      pt.y += pt.vy * params.dt
      pt.z += pt.vz * params.dt
      pt.vy -= params.gravity * params.dt
      const k = Math.max(0.01, pt.life / pt.maxLife)
      _dummyObj.position.set(pt.x, Math.max(params.minY, pt.y), pt.z)
      _dummyObj.scale.setScalar(Math.max(0.005, pt.size * k * params.scaleMult))
      _tmpColor.set(pt.color)
      mesh.setColorAt(i, _tmpColor)
      anyColor = true
    }
    _dummyObj.updateMatrix()
    mesh.setMatrixAt(i, _dummyObj.matrix)
  }
  if (!params.onlyActive || anyMoved) {
    mesh.instanceMatrix.needsUpdate = true
  }
  if (anyColor && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true
  }
}

export function syncActiveParticles(
  particles: readonly ParticleItem[],
  mesh: InstancedMesh | null,
  rawDt: number,
): void {
  if (!mesh) {
    return
  }
  updateParticleMatrices(particles, mesh, {
    dt: rawDt,
    gravity: 5.8,
    scaleMult: 1.0,
    minY: 0.05,
    onlyActive: true,
  })
}

export function syncActiveBeams(
  beams: readonly BeamItem[],
  beamRefs: (Mesh | null)[],
  rawDt: number,
): void {
  for (let i = 0; i < MAX_BEAMS; i++) {
    const b = beams[i]
    const m = beamRefs[i]
    if (!(b && m)) {
      continue
    }
    if (!b.active) {
      m.visible = false
      continue
    }
    b.life -= rawDt
    if (b.life <= 0) {
      b.active = false
      m.visible = false
      continue
    }
    m.visible = true
    _vecA.set(b.ax, b.ay, b.az)
    _vecB.set(b.bx, b.by, b.bz)
    const len = _vecA.distanceTo(_vecB)
    if (len > 0.002) {
      m.position.copy(_vecA).lerp(_vecB, 0.5)
      _vecB.sub(_vecA).divideScalar(len)
      _quat.setFromUnitVectors(_upVec, _vecB)
      m.quaternion.copy(_quat)
      m.scale.set(1, Math.max(0.1, len), 1)
    } else {
      m.visible = false
    }
    const mat = m.material as MeshBasicMaterial
    mat.color.set(b.color)
    mat.opacity = b.life / b.maxLife
  }
}

export function syncActiveRings(
  rings: readonly ShockRingItem[],
  ringRefs: (Mesh | null)[],
  rawDt: number,
  elevation = { yBase: 0.195, yStep: 0.003 },
): void {
  for (let i = 0; i < MAX_RINGS; i++) {
    const r = rings[i]
    const m = ringRefs[i]
    if (!(r && m)) {
      continue
    }
    if (!r.active) {
      m.visible = false
      continue
    }
    r.life -= rawDt
    if (r.life <= 0) {
      r.active = false
      m.visible = false
      continue
    }
    m.visible = true
    const progress = 1 - r.life / r.maxLife
    const currR = r.maxRadius * (0.28 + progress * 0.82)
    m.position.set(r.x, elevation.yBase + i * elevation.yStep, r.z)
    m.rotation.z = progress * 1.45 + i * 0.8
    m.scale.set(currR, currR, 1)
    const mat = m.material as MeshBasicMaterial
    mat.color.set(r.color)
    mat.opacity = (1 - progress) * 0.92
  }
}

/** Keeps golden manor upgrade burst particles & shock rings animating smoothly during the live House Showcase. */
export function syncShowcasePoolVisuals(
  sim: SimulationState,
  refs: PoolVisualRefs,
  delta: number,
): void {
  const showDt = Math.min(delta, 0.06)
  if (refs.particleMeshRef.current) {
    updateParticleMatrices(sim.particles, refs.particleMeshRef.current, {
      dt: showDt,
      gravity: 4.2,
      scaleMult: 1.25,
      minY: 0.08,
      onlyActive: false,
    })
  }
  syncActiveRings(sim.rings, refs.ringMeshRefs.current, showDt, { yBase: 0.22, yStep: 0 })
}

export function syncProjectileMeshTransform(
  p: ProjectileItem,
  idx: number,
  prev: { x: number; y: number; z: number },
  refs: PoolVisualRefs,
): void {
  const grp = refs.projGroupRefs.current[idx]
  if (!grp) {
    return
  }
  grp.visible = true
  grp.position.set(p.x, p.y, p.z)
  grp.scale.setScalar(p.size)
  _vecA.set(p.x - prev.x, p.y - prev.y, p.z - prev.z)
  if (_vecA.lengthSq() > 0.000_01) {
    _vecA.normalize()
    _quat.setFromUnitVectors(_upVec, _vecA)
    grp.quaternion.copy(_quat)
  }
  const coreMat = refs.projCoreMatRefs.current[idx]
  const shellMat = refs.projShellMatRefs.current[idx]
  const tailMat = refs.projTailMatRefs.current[idx]
  if (coreMat) {
    coreMat.color.set(p.coreColor)
  }
  if (shellMat) {
    shellMat.color.set(p.color)
  }
  if (tailMat) {
    tailMat.color.set(p.color)
  }
}

export function syncAcidPoolMeshTransform(
  pl: AcidPoolItem,
  idx: number,
  mesh: Mesh | null | undefined,
  elapsed: number,
): void {
  if (!mesh) {
    return
  }
  mesh.visible = true
  const fade = Math.min(1, pl.life / 0.8)
  const pulse = 1 + Math.sin(elapsed * 4.5 + idx) * 0.04
  mesh.position.set(pl.x, 0.112 + idx * 0.0025, pl.z)
  mesh.rotation.z = elapsed * 0.25 + idx
  mesh.scale.set(pl.radius * 2 * pulse, pl.radius * 2 * pulse, 1)
  const mat = mesh.material as MeshBasicMaterial
  mat.color.set(pl.color)
  mat.opacity = fade * 0.84
}
