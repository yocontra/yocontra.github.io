import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useEffect, useMemo, useRef } from 'react'
import { Color, type InstancedMesh, type Mesh, type MeshBasicMaterial, Object3D } from 'three'
import type { BellWaveState, SparkParticle } from '../../types.ts'
import { createBellSonarTexture } from '../textures/signage.ts'

export const MAX_SPARKS = 144

const _sparkDummy = new Object3D()
const _sparkColor = new Color()

function hideSparkAt(mesh: InstancedMesh, index: number): void {
  _sparkDummy.position.set(0, -50, 0)
  _sparkDummy.scale.set(0, 0, 0)
  _sparkDummy.updateMatrix()
  mesh.setMatrixAt(index, _sparkDummy.matrix)
}

function hasAnyActiveSpark(list: SparkParticle[]): boolean {
  for (let i = 0; i < MAX_SPARKS; i++) {
    if (list[i]?.active) {
      return true
    }
  }
  return false
}

function advanceSparkParticle(
  mesh: InstancedMesh,
  index: number,
  p: SparkParticle | undefined,
  dt: number,
): boolean {
  if (!p?.active) {
    hideSparkAt(mesh, index)
    return false
  }
  if (dt > 0) {
    p.life -= dt
    if (p.life <= 0) {
      p.active = false
      hideSparkAt(mesh, index)
      return false
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    p.vy -= 3.1 * dt
  }
  const ratio = Math.max(0, p.life / p.maxLife)
  const s = p.size * ratio
  _sparkDummy.position.set(p.x, p.y, p.z)
  _sparkDummy.rotation.set(ratio * 5, ratio * 7, 0)
  _sparkDummy.scale.set(s, s, s)
  _sparkDummy.updateMatrix()
  mesh.setMatrixAt(index, _sparkDummy.matrix)
  _sparkColor.set(p.colorHex)
  mesh.setColorAt(index, _sparkColor)
  return true
}

function SparkBurstSystemInner({
  sparksRef,
  paused,
}: {
  sparksRef: RefObject<SparkParticle[]>
  paused: boolean
}) {
  const meshRef = useRef<InstancedMesh>(null)
  const hadActiveRef = useRef(true)

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) {
      return
    }
    const dt = paused ? 0 : Math.min(delta, 0.05)
    const list = sparksRef.current

    if (!(hasAnyActiveSpark(list) || hadActiveRef.current)) {
      return
    }

    let stillActive = false
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (advanceSparkParticle(mesh, i, list[i], dt)) {
        stillActive = true
      }
    }

    hadActiveRef.current = stillActive
    mesh.instanceMatrix.needsUpdate = true
    if (stillActive && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_SPARKS]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#d8d0c4"
        emissive="#d97706"
        emissiveIntensity={1.1}
        roughness={0.25}
      />
    </instancedMesh>
  )
}

/** Instanced 3D sparkle burst pool driven imperatively inside useFrame (skips GPU upload when idle). */
export const SparkBurstSystem = React.memo(SparkBurstSystemInner)

function BellSonarWaveInner({ bellWaveRef }: { bellWaveRef: RefObject<BellWaveState> }) {
  const ringRef = useRef<Mesh>(null)
  const matRef = useRef<MeshBasicMaterial>(null)
  const sonarTex = useMemo(() => createBellSonarTexture(), [])

  useEffect(() => () => sonarTex.dispose(), [sonarTex])

  useFrame((_, delta) => {
    const w = bellWaveRef.current
    const mesh = ringRef.current
    const mat = matRef.current
    if (!(mesh && mat)) {
      return
    }
    if (!w.active) {
      mesh.visible = false
      return
    }
    w.progress += Math.min(delta, 0.05) * 1.85
    if (w.progress >= 1) {
      w.active = false
      mesh.visible = false
      return
    }
    mesh.visible = true
    mesh.position.set(w.x, 0.072, w.z)
    const diameter = 1.6 + w.progress * 23.0
    mesh.scale.set(diameter, diameter, 1)
    mesh.rotation.z = w.progress * 1.4
    mat.opacity = (1 - w.progress) * 0.92
  })

  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={matRef} map={sonarTex} transparent opacity={0.9} depthWrite={false} />
    </mesh>
  )
}

/** Hand-painted Expanding Spectral Bell Rune-Wave pulse on the floorboards. */
export const BellSonarWave = React.memo(BellSonarWaveInner)
