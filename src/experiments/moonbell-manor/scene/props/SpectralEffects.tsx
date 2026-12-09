import { useFrame } from '@react-three/fiber'
import type React from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import type { EctoplasmSpill, SpectralRiftEffect } from '../../types.ts'
import { createEctoplasmShaderMaterial, createRiftVortexShaderMaterial } from '../shaders.ts'

const RIFT_SHARD_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2)

/** Bubbling custom-GLSL bioluminescent Ectoplasm puddle (slows walking; Dash, Act/Cleanse, or Bell cleanses!). */
export function EctoplasmSpillMesh({
  spill,
  targeted = false,
}: {
  spill: EctoplasmSpill
  targeted?: boolean
  key?: React.Key
}) {
  const groupRef = useRef<Group>(null)
  const bubbleARef = useRef<Mesh>(null)
  const bubbleBRef = useRef<Mesh>(null)
  const ectoMat = useMemo(() => createEctoplasmShaderMaterial(spill.id * 1.73), [spill.id])

  useEffect(() => () => ectoMat.dispose(), [ectoMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + spill.id * 1.3
    ectoMat.uniforms.uTime.value = clock.getElapsedTime()
    ectoMat.uniforms.uTargeted.value = targeted ? 1.0 : 0.0
    if (groupRef.current) {
      const grow = Math.min(1, spill.age * 3.8)
      const pulse = 1 + Math.sin(t * 3.2) * 0.04
      groupRef.current.scale.set(grow * pulse, 1, grow * (2 - pulse))
    }
    if (bubbleARef.current) {
      const pA = (t * 0.85) % 1
      bubbleARef.current.position.y = 0.05 + pA * 0.24
      bubbleARef.current.scale.setScalar(Math.sin(pA * Math.PI) * 0.125)
    }
    if (bubbleBRef.current) {
      const pB = (t * 0.72 + 0.5) % 1
      bubbleBRef.current.position.y = 0.05 + pB * 0.22
      bubbleBRef.current.scale.setScalar(Math.sin(pB * Math.PI) * 0.1)
    }
  })

  const poolSize = spill.radius * 2.55

  return (
    <group ref={groupRef} position={[spill.x, 0.052, spill.z]}>
      <mesh rotation={[-Math.PI / 2, 0, spill.id * 1.1]} renderOrder={4} material={ectoMat}>
        <planeGeometry args={[poolSize, poolSize]} />
      </mesh>
      <mesh ref={bubbleARef} position={[-0.22, 0.08, 0.14]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#a7f3d0"
          emissive="#34d399"
          emissiveIntensity={1.1}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh ref={bubbleBRef} position={[0.26, 0.08, -0.18]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#a7f3d0"
          emissive="#34d399"
          emissiveIntensity={1.1}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  )
}

function computeRiftOpenFactor(u: number): number {
  if (u < 0.22) {
    return 1 - (1 - u / 0.22) ** 3
  }
  if (u > 0.72) {
    return Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2)
  }
  return 1
}

/**
 * Dramatic 3D Spectral Rift Portal / Doorway Vortex / Ascension Beam!
 * Tears open cleanly, swirls with counter-rotating arcane rings & shards, and snaps shut.
 */
export function SpectralRiftPortalMesh({ rift }: { rift: SpectralRiftEffect; key?: React.Key }) {
  const rootRef = useRef<Group>(null)
  const ringARef = useRef<Mesh>(null)
  const ringBRef = useRef<Mesh>(null)
  const shardsRef = useRef<Group>(null)
  const vortexMat = useMemo(() => createRiftVortexShaderMaterial(rift.color), [rift.color])

  useEffect(() => () => vortexMat.dispose(), [vortexMat])

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) {
      return
    }
    const t = clock.getElapsedTime()
    vortexMat.uniforms.uTime.value = t
    const u = Math.min(1, Math.max(0, rift.age / Math.max(0.1, rift.duration)))
    const open = computeRiftOpenFactor(u)

    if (rift.kind === 'rift') {
      const sx = open * (0.68 + Math.sin(t * 9) * 0.04)
      const sy = Math.min(1, open * 1.35)
      g.scale.set(sx, sy, sx)
    } else if (rift.kind === 'ascend') {
      const rise = u * 1.6
      g.position.set(rift.x, rift.y + rise * 0.4, rift.z)
      g.scale.set(open, 0.4 + open * 1.2, open)
    } else {
      g.scale.set(open, 1, open)
    }

    if (ringARef.current) {
      ringARef.current.rotation.z = t * 3.2
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 2.4
      if (rift.kind === 'ascend') {
        ringBRef.current.position.y = 0.25 + u * 2.1
      }
    }
    if (shardsRef.current) {
      shardsRef.current.rotation.z = t * 2.1
    }
  })

  if (rift.kind === 'rift') {
    return (
      <group ref={rootRef} position={[rift.x, rift.y, rift.z]} rotation={[0, rift.yaw, 0]}>
        <mesh scale={[0.62, 1.26, 1]} material={vortexMat}>
          <circleGeometry args={[0.92, 28]} />
        </mesh>
        <mesh ref={ringARef} scale={[0.62, 1.26, 1]}>
          <torusGeometry args={[0.92, 0.055, 10, 32]} />
          <meshStandardMaterial
            color={rift.color}
            emissive={rift.color}
            emissiveIntensity={1.7}
            roughness={0.2}
          />
        </mesh>
        <mesh ref={ringBRef} scale={[0.78, 1.38, 1]}>
          <ringGeometry args={[0.88, 0.96, 28]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.55}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <group ref={shardsRef}>
          {RIFT_SHARD_ANGLES.map((a) => (
            <mesh
              key={`shard-${a.toFixed(3)}`}
              position={[Math.cos(a) * 0.66, Math.sin(a) * 1.2, 0.04]}
              rotation={[0, 0, a]}
            >
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial
                color={rift.color}
                emissive={rift.color}
                emissiveIntensity={1.8}
              />
            </mesh>
          ))}
        </group>
      </group>
    )
  }

  if (rift.kind === 'ascend') {
    return (
      <group ref={rootRef} position={[rift.x, rift.y, rift.z]}>
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.42, 0.72, 2.8, 20, 1, true]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.22}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={ringARef} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.78, 28]} />
          <meshBasicMaterial
            color={rift.color}
            transparent
            opacity={0.8}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={ringBRef} position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.035, 8, 24]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.65} />
        </mesh>
      </group>
    )
  }

  return (
    <group ref={rootRef} position={[rift.x, rift.y + 0.072, rift.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={6} material={vortexMat}>
        <circleGeometry args={[0.96, 28]} />
      </mesh>
      <mesh ref={ringARef} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.68, 0.94, 28]} />
        <meshBasicMaterial
          color={rift.color}
          transparent
          opacity={0.8}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ringBRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.48, 24]} />
        <meshBasicMaterial
          color={rift.color}
          transparent
          opacity={0.65}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
