import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Mesh } from 'three'
import { MathUtils } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { createSpectralPortalShaderMaterial } from '../shaders/ShaderMaterials.tsx'

export function GhostGate({
  position,
  rotY,
  waveActive,
}: {
  position: [number, number, number]
  rotY: number
  waveActive: boolean
}) {
  const assets = getSharedModelAssets()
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

  const m = P.mt('rl=ir:c=#232838,m=.75,r=.35 | br=ir:c=#2b3144,m=.78,r=.32')
  const fl = `${waveActive ? '#67e8f9' : '#a5b4fc'},e=${waveActive ? '#06b6d4' : '#6366f1'},ei=2.2`
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {P.m(m)`
        ${P.sF((s) => [
          `b 0.96,0.5,0.96 | ${s * 1.48},0.25,0 | moss:c=#7c8799,r=.88 | - | 3`,
          `b 0.7,2.6,0.7 | ${s * 1.48},1.75,0 | stB:c=#94a3b8,r=.84 | - | 3`,
          `b 0.88,0.22,0.88 | ${s * 1.48},3.12,0 | pl:c=#94a3b8,r=.8 | - | 1`,
          P.t`g ${assets.cauldronGeom} | ${s * 1.48},3.22,0 | ir:c=#2d3345,m=.64,r=.4 | - | 1 | 0.55`,
          P.t`g ${assets.flameGeom} | ${s * 1.48},3.55,0 | ${fl} | - | - | 0.95`,
        ])}
        b 3.2,0.28,0.34 | 0,2.95,0 | ir:c=#2b3144,m=.7,r=.38 | - | 1
        ${[-0.9, -0.45, 0, 0.45, 0.9].map((sx) => `n 0.075,0.46,4 | ${sx},${3.3 + (1 - Math.abs(sx)) * 0.24},0 | ir:c=#232838,m=.8,r=.3 | - | 1`)}
      `}
      {P.SIGNS.map((side) => (
        <group key={`gd-${side}`} position={[side * 1.12, 0, 0.22]} rotation={[0, side * -0.58, 0]}>
          {P.m(m)`
            b 0.9,0.08,0.06 | ${-side * 0.45},0.55,0 | rl
            b 0.9,0.08,0.06 | ${-side * 0.45},1.75,0 | rl
            ${[0.15, 0.42, 0.68].map((bar) => `c 0.032,0.036,1.85,6 | ${-side * bar},1.2,0 | br | - | 1`)}
          `}
        </group>
      ))}
      <mesh position={[0, 2.68, 0]}>
        <torusGeometry args={[1.38, 0.12, 8, 22, Math.PI]} />
        <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.8} />
      </mesh>
      <mesh ref={portalRef} position={[0, 1.55, 0]} material={portalMat}>
        <planeGeometry args={[2.5, 2.5]} />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 1.55, 0.05]}>
        <torusGeometry args={[1.18, 0.08, 8, 28]} />
        <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={2.0} />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 1.55, 0.08]}>
        <torusGeometry args={[0.78, 0.055, 6, 6]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={1.9} />
      </mesh>
      <pointLight
        position={[0, 1.8, 0.6]}
        color={waveActive ? '#38bdf8' : '#818cf8'}
        intensity={waveActive ? 16 : 8}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
}
