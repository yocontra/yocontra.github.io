import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Mesh } from 'three'
import { MathUtils } from 'three'
import { GlbModel } from '../assets/glbModels.ts'
import { createSpectralPortalShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { GroundLightPool, VolumetricFlame } from './FlameEffects.tsx'

export function GhostGate({
  position,
  rotY,
  waveActive,
}: {
  position: [number, number, number]
  rotY: number
  waveActive: boolean
}) {
  const [portalRef, outerRingRef, innerRingRef] = [
    useRef<Mesh>(null),
    useRef<Mesh>(null),
    useRef<Mesh>(null),
  ]
  const portalMat = useMemo(() => createSpectralPortalShaderMaterial(), [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    portalMat.uniforms.uTime.value = t
    portalMat.uniforms.uActive.value = MathUtils.lerp(
      portalMat.uniforms.uActive.value,
      waveActive ? 1.0 : 0.0,
      0.08,
    )
    if (portalRef.current) {
      const s = (waveActive ? 1.06 : 0.94) + Math.sin(t * 4.2) * 0.04
      portalRef.current.scale.set(s, s, 1)
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * (waveActive ? 2.4 : 0.9)
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -t * (waveActive ? 3.4 : 1.4)
    }
  })

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <GlbModel stem="portal-gate" castShadow receiveShadow disableRaycast />
      <GlbModel stem="portal-flames" castShadow={false} receiveShadow={false} disableRaycast />
      <VolumetricFlame
        position={[-1.48, 3.48, 0]}
        scale={waveActive ? 1.18 : 0.96}
        palette="spectral"
        phase={0.4}
        intensity={1.15}
      />
      <VolumetricFlame
        position={[1.48, 3.48, 0]}
        scale={waveActive ? 1.18 : 0.96}
        palette="spectral"
        phase={2.9}
        intensity={1.15}
      />
      <GroundLightPool position={[0, 0, 0.85]} scale={waveActive ? 1.15 : 0.92} arcane />
      <mesh ref={portalRef} position={[0, 1.55, 0]} material={portalMat}>
        <planeGeometry args={[2.5, 2.5]} />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 1.55, 0.05]}>
        <torusGeometry args={[1.18, 0.08, 8, 28]} />
        <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.15} />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 1.55, 0.08]}>
        <torusGeometry args={[0.78, 0.055, 6, 6]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={1.05} />
      </mesh>
      <pointLight
        position={[0, 1.8, 0.6]}
        color={waveActive ? '#38bdf8' : '#818cf8'}
        intensity={waveActive ? 6.2 : 3.2}
        distance={7.5}
        decay={2.0}
        castShadow={false}
      />
    </group>
  )
}
