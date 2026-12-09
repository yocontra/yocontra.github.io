import { useMemo } from 'react'
import type { CanvasTexture, MeshStandardMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { IRON_COLOR } from './HauntedHouseDetails.tsx'

export function FoundationAndWalls({
  sidingTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
}: {
  sidingTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const pilasters: [number, number, number][] = [
    [-2.1, 2.26, 1.7],
    [2.1, 2.26, 1.7],
    [-2.1, 2.26, -1.7],
    [2.1, 2.26, -1.7],
  ]

  return (
    <>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.48, 0.56, 3.68]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.58, 0.1, 3.78]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color="#788296" roughness={0.82} />
      </mesh>
      {[-2.25, 2.25].map((vx) => (
        <group
          key={`cv-${vx}`}
          position={[vx, 0.28, -0.35]}
          rotation={[0, vx < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
        >
          <mesh>
            <boxGeometry args={[0.64, 0.3, 0.04]} />
            <meshStandardMaterial color="#09070f" roughness={0.95} />
          </mesh>
          {[-0.18, 0, 0.18].map((bx) => (
            <mesh key={`cb-${bx}`} position={[bx, 0, 0.02]}>
              <cylinderGeometry args={[0.015, 0.015, 0.28, 6]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 2.26, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.24, 3.32, 3.44]} />
        <meshStandardMaterial map={sidingTex} roughness={0.84} />
      </mesh>
      {pilasters.map((p) => (
        <mesh key={`cp-${p[0]}-${p[2]}`} position={p} castShadow>
          <boxGeometry args={[0.18, 3.34, 0.18]} />
          <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
        </mesh>
      ))}
      <mesh position={[0, 2.32, 0]} castShadow>
        <boxGeometry args={[4.42, 0.14, 3.62]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 3.98, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.64, 0.16, 3.84]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.68} />
      </mesh>
      {[-1.7, -0.85, 0, 0.85, 1.7].map((bx) => (
        <group key={`eb-${bx}`}>
          <mesh position={[bx, 3.84, 1.82]} castShadow>
            <boxGeometry args={[0.12, 0.16, 0.18]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
          </mesh>
          <mesh position={[bx, 3.84, -1.82]} castShadow>
            <boxGeometry args={[0.12, 0.16, 0.18]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <group position={[0, 0, 1.73]}>
        <mesh position={[0, 1.32, -0.02]} castShadow>
          <boxGeometry args={[1.08, 1.44, 0.1]} />
          <meshStandardMaterial color="#181426" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.28, 0.03]}>
          <boxGeometry args={[0.92, 1.34, 0.08]} />
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.04}
            color="#5c3a28"
            roughness={0.8}
          />
        </mesh>
        <mesh position={[0, 1.28, 0.075]}>
          <boxGeometry args={[0.03, 1.32, 0.02]} />
          <meshStandardMaterial color={IRON_COLOR} metalness={0.75} roughness={0.35} />
        </mesh>
        {[0.96, 1.56].map((hy) => (
          <group key={`dh-${hy}`}>
            <mesh position={[-0.36, hy, 0.076]}>
              <boxGeometry args={[0.2, 0.045, 0.02]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.78} roughness={0.32} />
            </mesh>
            <mesh position={[0.36, hy, 0.076]}>
              <boxGeometry args={[0.2, 0.045, 0.02]} />
              <meshStandardMaterial color={IRON_COLOR} metalness={0.78} roughness={0.32} />
            </mesh>
          </group>
        ))}
        {[-0.14, 0.14].map((kx) => (
          <mesh key={`dk-${kx}`} position={[kx, 1.28, 0.095]}>
            <torusGeometry args={[0.048, 0.014, 8, 14]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
          </mesh>
        ))}
        <mesh position={[0, 1.98, 0.035]}>
          <boxGeometry args={[0.78, 0.16, 0.04]} />
          <meshStandardMaterial
            ref={registerMats[14]}
            map={stainedGlassTex}
            emissiveMap={stainedGlassTex}
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.45 * windowBoost}
          />
        </mesh>
        <mesh
          geometry={assets.gothicWindowHoodGeom}
          position={[0, 2.04, 0.06]}
          scale={[1.45, 0.65, 1.1]}
          castShadow
        >
          <meshStandardMaterial color={trimColor} roughness={0.62} />
        </mesh>
      </group>
    </>
  )
}
