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
  MAX_PARTICLES,
  type ParticleItem,
  type ProjectileItem,
  type ShockRingItem,
  type SimulationState,
  SOUL_LIFE,
  type SoulItem,
} from '../simulation/types.ts'
import { CROWDS, crowdShare } from './crowd.ts'
import type { BeamVisualSlot, PoolVisualRefs } from './sceneTypes.ts'

const [_dummyObj, _tmpColor, _quat] = [new Object3D(), new Color(), new Quaternion()]
/** Kept apart from `_dummyObj`: a soul turns, and particles never reset a rotation. */
const _soul = new Object3D()
const [_vecA, _vecB, _upVec] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)]

export function initParticleInstancedMesh(mesh: InstancedMesh | null): void {
  if (!mesh) {
    return
  }
  _tmpColor.set('#ffffff')
  _dummyObj.position.set(0, -100, 0)
  _dummyObj.scale.setScalar(0.001)
  _dummyObj.updateMatrix()
  for (let i = 0; i < MAX_PARTICLES; i++) {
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
  p: { dt: number; gravity: number; scaleMult: number; minY: number; onlyActive: boolean },
): void {
  let [anyMoved, anyColor] = [false, false]
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const pt = partPool[i]
    if (!pt?.active) {
      continue
    }
    anyMoved = true
    pt.life -= p.dt
    if (pt.life <= 0) {
      pt.active = false
      _dummyObj.position.set(0, -100, 0)
      _dummyObj.scale.setScalar(0.001)
    } else {
      pt.x += pt.vx * p.dt
      pt.y += pt.vy * p.dt
      pt.z += pt.vz * p.dt
      pt.vy -= p.gravity * p.dt
      _dummyObj.position.set(pt.x, Math.max(p.minY, pt.y), pt.z)
      _dummyObj.scale.setScalar(
        Math.max(
          0.005,
          pt.size *
            Math.max(0.01, pt.life / pt.maxLife) *
            p.scaleMult *
            Math.sqrt(crowdShare(partPool, i, CROWDS.sparks)),
        ),
      )
      mesh.setColorAt(i, _tmpColor.set(pt.color))
      anyColor = true
    }
    _dummyObj.updateMatrix()
    mesh.setMatrixAt(i, _dummyObj.matrix)
  }
  if (!p.onlyActive || anyMoved) {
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
  if (mesh) {
    updateParticleMatrices(particles, mesh, {
      dt: rawDt,
      gravity: 5.8,
      scaleMult: 1,
      minY: 0.05,
      onlyActive: true,
    })
  }
}

function stepActivePool<T extends { active: boolean; life: number }>(
  items: readonly T[],
  refs: (Mesh | null)[],
  rawDt: number,
  draw: (item: T, mesh: Mesh, idx: number) => void,
): void {
  for (let i = 0; i < items.length; i++) {
    const [item, m] = [items[i], refs[i]]
    if (!(item && m)) {
      continue
    }
    if (!item.active) {
      m.visible = false
      continue
    }
    item.life -= rawDt
    if (item.life <= 0) {
      item.active = false
      m.visible = false
    } else {
      m.visible = true
      draw(item, m, i)
    }
  }
}

export function syncActiveBeams(
  beams: readonly BeamItem[],
  beamSlots: readonly BeamVisualSlot[],
  rawDt: number,
): void {
  for (let i = 0; i < beams.length; i++) {
    const [b, slot] = [beams[i], beamSlots[i]]
    const grp = slot?.group
    if (!(b && grp)) {
      continue
    }
    if (!b.active) {
      grp.visible = false
      continue
    }
    b.life -= rawDt
    if (b.life <= 0) {
      b.active = false
      grp.visible = false
      continue
    }
    _vecA.set(b.ax, b.ay, b.az)
    _vecB.set(b.bx, b.by, b.bz)
    const len = _vecA.distanceTo(_vecB)
    if (len > 0.002) {
      grp.visible = true
      grp.position.copy(_vecA).lerp(_vecB, 0.5)
      grp.quaternion.copy(_quat.setFromUnitVectors(_upVec, _vecB.sub(_vecA).divideScalar(len)))
      grp.scale.set(1, Math.max(0.1, len), 1)
    } else {
      grp.visible = false
      continue
    }
    const alpha = b.life / b.maxLife
    if (slot.coreMat) {
      slot.coreMat.color.set('#ffffff')
      slot.coreMat.opacity = Math.min(1, alpha * 1.15)
    }
    if (slot.glowMat) {
      slot.glowMat.color.set(b.color)
      slot.glowMat.opacity = alpha * 0.88
    }
  }
}

export function syncActiveRings(
  rings: readonly ShockRingItem[],
  ringRefs: (Mesh | null)[],
  rawDt: number,
  elevation = { yBase: 0.195, yStep: 0.003 },
): void {
  stepActivePool(rings, ringRefs, rawDt, (r, m, i) => {
    const progress = 1 - r.life / r.maxLife
    const currR = r.maxRadius * (0.28 + progress * 0.82)
    m.position.set(r.x, elevation.yBase + i * elevation.yStep, r.z)
    m.rotation.z = progress * 1.45 + i * 0.8
    m.scale.set(currR, currR, 1)
    const mat = m.material as MeshBasicMaterial
    mat.color.set(r.color)
    mat.opacity = (1 - progress) * 0.92 * crowdShare(rings, i, CROWDS.rings)
  })
}

/** A quick lift, then a drift, thinning as it goes. Additive, so dark is gone. */
export function syncSouls(
  souls: readonly SoulItem[],
  mesh: InstancedMesh | null,
  rawDt: number,
): void {
  if (!mesh) {
    return
  }
  let drawn = 0
  for (const soul of souls) {
    soul.life -= rawDt
    soul.active = soul.life > 0
  }
  for (const [i, soul] of souls.entries()) {
    if (!soul.active) {
      continue
    }
    const left = Math.min(1, soul.life / SOUL_LIFE)
    const u = 1 - left
    const rise = 1 - left * left
    const thin = soul.scale * (1 - u * u) * (1 - 0.45 * u)
    _soul.position.set(soul.x, soul.y + 0.15 + rise * 2.7, soul.z)
    _soul.rotation.set(0, soul.yaw + u * u * 4.6, 0)
    _soul.scale.set(thin, soul.scale * (1 + 0.75 * rise), thin)
    _soul.updateMatrix()
    mesh.setMatrixAt(drawn, _soul.matrix)
    const light = left * crowdShare(souls, i, CROWDS.souls)
    mesh.setColorAt(drawn, _tmpColor.setRGB(0.3 * light, 0.68 * light, 0.62 * light))
    drawn += 1
  }
  mesh.count = drawn
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true
  }
}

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
  const [grp, slot] = [refs.projGroupRefs.current[idx], refs.projSlotRefs.current[idx]]
  if (!grp) {
    return
  }
  grp.visible = true
  grp.position.set(p.x, p.y, p.z)
  grp.scale.setScalar(p.size)
  if (p.type === 'alch') {
    grp.rotation.set(p.t * Math.PI * 5, p.t * Math.PI * 3, 0)
  } else {
    _vecA.set(p.x - prev.x, p.y - prev.y, p.z - prev.z)
    if (_vecA.lengthSq() > 0.000_01) {
      grp.quaternion.copy(_quat.setFromUnitVectors(_upVec, _vecA.normalize()))
    }
  }
  if (!slot) {
    return
  }
  const [isSun, isAlch] = [p.type === 'sun', p.type === 'alch']
  if (slot.fireGroup) {
    slot.fireGroup.visible = !(isSun || isAlch)
    if (slot.fireGroup.visible) {
      slot.fireGroup.rotation.y = p.traveled * 3.2
    }
  }
  if (slot.sunGroup) {
    slot.sunGroup.visible = isSun
    if (isSun) {
      slot.sunGroup.rotation.y = p.traveled * 4.5
    }
  }
  if (slot.alchGroup) {
    slot.alchGroup.visible = isAlch
  }
  if (isAlch) {
    slot.alchLiquidMat?.color.set(p.color)
    slot.alchGlowMat?.color.set(p.coreColor)
  } else if (isSun) {
    slot.sunCoreMat?.color.set(p.coreColor)
    slot.sunGlowMat?.color.set(p.color)
  } else {
    slot.fireCoreMat?.color.set(p.coreColor)
    slot.fireShellMat?.color.set(p.color)
    slot.fireTailMat?.color.set(p.color)
  }
}

export function syncAcidPoolMeshTransform(
  pl: AcidPoolItem,
  idx: number,
  mesh: Mesh | null | undefined,
  { elapsed, share }: { elapsed: number; share: number },
): void {
  if (!mesh) {
    return
  }
  mesh.visible = true
  const pulse = 1 + Math.sin(elapsed * 4.5 + idx) * 0.04
  mesh.position.set(pl.x, 0.112 + idx * 0.0025, pl.z)
  mesh.rotation.z = elapsed * 0.25 + idx
  mesh.scale.set(pl.radius * 2 * pulse, pl.radius * 2 * pulse, 1)
  const mat = mesh.material as MeshBasicMaterial
  mat.color.set(pl.color)
  mat.opacity = Math.min(1, pl.life / 0.8) * 0.84 * share
}
