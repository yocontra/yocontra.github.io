import { memo, useMemo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import type { GhostMeshProps } from './ghostMotion.ts'

const SIDE_PAIR = [
  { id: 'l', sign: -1 },
  { id: 'r', sign: 1 },
] as const

const DREAD_RIBS = [
  { id: 'fwd', rz: -0.85, k: 0.895 },
  { id: 'mid', rz: 0, k: 1.005 },
  { id: 'aft', rz: 0.85, k: 0.895 },
] as const

const DREAD_WINDOWS = [-0.45, 0, 0.45] as const

function DreadnoughtGhostMeshImpl({ isHitFlash, hpRatio, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  let hullColor = '#991b1b'
  if (isHitFlash) {
    hullColor = '#ffffff'
  } else if (hpRatio < 0.45) {
    hullColor = '#ef4444'
  }

  return (
    <group>
      <mesh position={[0, 1.85, 0]} scale={[0.92, 0.82, 1.75]} castShadow>
        <sphereGeometry args={[1.05, 18, 14]} />
        <meshStandardMaterial
          map={assets.bossMantleTex}
          color={hullColor}
          emissive="#7f1d1d"
          emissiveIntensity={0.55}
          metalness={0.52}
          roughness={0.38}
        />
      </mesh>
      {DREAD_RIBS.map((rib) => (
        <mesh key={rib.id} position={[0, 1.85, rib.rz]} scale={[0.97 * rib.k, 0.868 * rib.k, 1]}>
          <torusGeometry args={[1.0, 0.068, 8, 24]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
        </mesh>
      ))}
      {SIDE_PAIR.map((s) => (
        <mesh key={`ds-${s.id}`} position={[s.sign * 0.36, 1.04, 0]}>
          <boxGeometry args={[0.07, 0.34, 1.1]} />
          <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[0.88, 0.56, 1.65]} />
        <meshStandardMaterial
          map={assets.metalTex}
          color="#334155"
          metalness={0.78}
          roughness={0.34}
        />
      </mesh>
      {DREAD_WINDOWS.map((wz) => (
        <group key={`dw-${wz}`}>
          <mesh position={[-0.46, 0.82, wz]}>
            <boxGeometry args={[0.04, 0.2, 0.24]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0.46, 0.82, wz]}>
            <boxGeometry args={[0.04, 0.2, 0.24]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.85, -1.96]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.42, 0.62, 8]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.85, 1.84]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.24, 0.24, 10]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 1.85, 1.96]}>
        <mesh>
          <boxGeometry args={[1.35, 0.14, 0.08]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[1.35, 0.14, 0.08]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
      {SIDE_PAIR.map((s) => (
        <mesh key={`dfin-${s.id}`} position={[s.sign * 1.02, 1.85, 0.65]} castShadow>
          <boxGeometry args={[0.62, 0.08, 0.92]} />
          <meshStandardMaterial
            map={assets.metalTex}
            color="#7f1d1d"
            metalness={0.7}
            roughness={0.35}
          />
        </mesh>
      ))}
    </group>
  )
}

export const DreadnoughtGhostMesh = memo(DreadnoughtGhostMeshImpl)
