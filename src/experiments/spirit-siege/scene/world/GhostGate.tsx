import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Mesh } from 'three'
import { MathUtils } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { createSpectralPortalShaderMaterial } from '../shaders/ShaderMaterials.tsx'

/** Grand Gothic Cemetery Gatehouse Portal with swung-open wrought-iron gates & lanterns. */
export function GhostGate({
  position,
  rotY,
  waveActive,
}: {
  position: [number, number, number]
  rotY: number
  waveActive: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const portalRef = useRef<Mesh>(null)
  const outerRingRef = useRef<Mesh>(null)
  const innerRingRef = useRef<Mesh>(null)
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
      {[-1.48, 1.48].map((px) => (
        <group key={`gp-${px}`} position={[px, 0, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.5, 0.96]} />
            <meshStandardMaterial
              map={assets.mossStoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#7c8799"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 2.6, 0.7]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#94a3b8"
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0, 3.12, 0]} castShadow>
            <boxGeometry args={[0.88, 0.22, 0.88]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#94a3b8" roughness={0.8} />
          </mesh>
          <mesh geometry={assets.cauldronGeom} position={[0, 3.22, 0]} scale={0.55} castShadow>
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#2d3345"
              metalness={0.64}
              roughness={0.4}
            />
          </mesh>
          <mesh geometry={assets.flameGeom} position={[0, 3.55, 0]} scale={0.95}>
            <meshStandardMaterial
              color={waveActive ? '#67e8f9' : '#a5b4fc'}
              emissive={waveActive ? '#06b6d4' : '#6366f1'}
              emissiveIntensity={2.2}
            />
          </mesh>
        </group>
      ))}

      {[-1, 1].map((side) => (
        <group key={`gd-${side}`} position={[side * 1.12, 0, 0.22]} rotation={[0, side * -0.58, 0]}>
          <mesh position={[-side * 0.45, 0.55, 0]}>
            <boxGeometry args={[0.9, 0.08, 0.06]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232838"
              metalness={0.75}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[-side * 0.45, 1.75, 0]}>
            <boxGeometry args={[0.9, 0.08, 0.06]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232838"
              metalness={0.75}
              roughness={0.35}
            />
          </mesh>
          {[0.15, 0.42, 0.68].map((bar) => (
            <mesh key={`gb-${side}-${bar}`} position={[-side * bar, 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.036, 1.85, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#2b3144"
                metalness={0.78}
                roughness={0.32}
              />
            </mesh>
          ))}
        </group>
      ))}

      <mesh position={[0, 2.95, 0]} castShadow>
        <boxGeometry args={[3.2, 0.28, 0.34]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#2b3144"
          metalness={0.7}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 2.68, 0]}>
        <torusGeometry args={[1.38, 0.12, 8, 22, Math.PI]} />
        <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.8} />
      </mesh>
      {[-0.9, -0.45, 0, 0.45, 0.9].map((sx) => (
        <mesh key={`sp-${sx}`} position={[sx, 3.3 + (1 - Math.abs(sx)) * 0.24, 0]} castShadow>
          <coneGeometry args={[0.075, 0.46, 4]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#232838"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
      ))}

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
