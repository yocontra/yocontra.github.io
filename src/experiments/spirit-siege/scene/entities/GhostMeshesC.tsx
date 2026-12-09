import { memo, useMemo } from 'react'
import { DoubleSide } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import type { GhostMeshProps } from './ghostMotion.ts'

const EYE_PAIR = [
  { id: 'l', sign: -1 },
  { id: 'r', sign: 1 },
] as const

const HORSE_LEGS = [
  { id: 'fl', pos: [-0.22, 0.48, -0.44] as [number, number, number] },
  { id: 'fr', pos: [0.22, 0.48, -0.44] as [number, number, number] },
  { id: 'bl', pos: [-0.22, 0.48, 0.44] as [number, number, number] },
  { id: 'br', pos: [0.22, 0.48, 0.44] as [number, number, number] },
] as const

const SHROUD_MAT = { side: DoubleSide, transparent: true } as const
const METAL_MAT = { metalness: 0.76, roughness: 0.34 } as const

function SplitGhostMeshImpl({ bodyColor, emissiveColor, opacity, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mat = {
    map: assets.ghostClothTex,
    color: bodyColor,
    emissive: emissiveColor,
    emissiveIntensity: 1.2,
    roughness: 0.3,
    side: DoubleSide,
    transparent: true,
    opacity,
  }
  return (
    <group>
      <group ref={rigRefs.twinARef} position={[-0.28, 0.06, 0]}>
        <mesh geometry={assets.fastWispGeom} scale={0.78} castShadow>
          <meshStandardMaterial {...mat} />
        </mesh>
        {EYE_PAIR.map((s) => (
          <mesh key={`ta-${s.id}`} position={[s.sign * 0.08, 0.86, -0.25]}>
            <sphereGeometry args={[0.052, 8, 8]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))}
        <mesh position={[0, 0.75, -0.25]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.065, 0.016, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      </group>
      <group ref={rigRefs.twinBRef} position={[0.28, 0.12, 0]}>
        <mesh geometry={assets.fastWispGeom} scale={0.72} castShadow>
          <meshStandardMaterial {...mat} />
        </mesh>
        {EYE_PAIR.map((s) => (
          <mesh key={`tb-${s.id}`} position={[s.sign * 0.08, 0.8, -0.23]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))}
        <mesh position={[0, 0.68, -0.23]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      </group>
      <mesh ref={rigRefs.tetherRef} geometry={assets.twinTetherGeom} position={[0, 0.86, 0]}>
        <meshStandardMaterial
          color="#ecfccb"
          emissive="#a3e635"
          emissiveIntensity={2.0}
          transparent
          opacity={0.92}
        />
      </mesh>
    </group>
  )
}

export const SplitGhostMesh = memo(SplitGhostMeshImpl)

function WraithKnightGhostMeshImpl({ opacity, isHitFlash, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const steedMat = {
    map: assets.ghostClothTex,
    emissive: '#4f46e5',
    emissiveIntensity: 0.8,
    transparent: true,
    opacity,
  }
  return (
    <group>
      <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.32, 0.78, 8, 14]} />
        <meshStandardMaterial
          {...steedMat}
          color={isHitFlash ? '#ffffff' : '#2e296e'}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[0, 0.98, -0.48]} rotation={[0.3, 0, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.31, 0.36, 10]} />
        <meshStandardMaterial map={assets.metalTex} color="#475569" {...METAL_MAT} />
      </mesh>
      <mesh
        geometry={assets.ghostTailCurveGeom}
        position={[0, 0.28, 0.56]}
        scale={[0.9, 0.9, 0.85]}
      >
        <meshStandardMaterial
          color="#67e8f9"
          emissive="#0ea5e9"
          emissiveIntensity={1.5}
          transparent
          opacity={opacity * 0.9}
        />
      </mesh>
      <mesh position={[0, 1.28, -0.48]} rotation={[-0.44, 0, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 0.58, 10]} />
        <meshStandardMaterial {...steedMat} color="#2e296e" />
      </mesh>
      <mesh position={[0, 1.52, -0.76]} rotation={[Math.PI / 2 + 0.32, 0, 0]} castShadow>
        <capsuleGeometry args={[0.15, 0.28, 6, 10]} />
        <meshStandardMaterial
          {...steedMat}
          color="#3b3696"
          emissive="#6366f1"
          emissiveIntensity={0.95}
        />
      </mesh>
      {EYE_PAIR.map((s) => (
        <group key={`he-${s.id}`}>
          <mesh position={[s.sign * 0.1, 1.72, -0.64]} rotation={[-0.2, 0, -s.sign * 0.2]}>
            <coneGeometry args={[0.045, 0.16, 6]} />
            <meshStandardMaterial color="#3b3696" emissive="#6366f1" emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[s.sign * 0.115, 1.55, -0.94]}>
            <sphereGeometry args={[0.048, 8, 8]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      ))}
      <mesh
        geometry={assets.ghostSheetGeom}
        position={[0, 1.04, 0.14]}
        scale={[0.72, 0.64, 0.72]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.bossMantleTex}
          color="#4338ca"
          emissive="#6366f1"
          emissiveIntensity={0.85}
          opacity={opacity}
          {...SHROUD_MAT}
        />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 2.22, 0.14]}>
        <mesh geometry={assets.victorianLanternGeom} scale={0.76}>
          <meshStandardMaterial color="#bae6fd" emissive="#0ea5e9" emissiveIntensity={2.4} />
        </mesh>
      </group>
      {HORSE_LEGS.map((hl) => (
        <group key={hl.id} position={hl.pos}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.068, 0.055, 0.46, 8]} />
            <meshStandardMaterial color="#2e296e" emissive="#4f46e5" emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.058, 0.08, 0.14, 8]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={2.0} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export const WraithKnightGhostMesh = memo(WraithKnightGhostMeshImpl)
