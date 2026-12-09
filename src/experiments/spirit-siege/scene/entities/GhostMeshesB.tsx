import { memo, useMemo } from 'react'
import { DoubleSide } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import type { GhostMeshProps } from './ghostMotion.ts'

const EYE_PAIR = [
  { id: 'l', sign: -1 },
  { id: 'r', sign: 1 },
] as const

const TRI_INDICES = [0, 1, 2] as const
const QUAD_INDICES = [0, 1, 2, 3] as const
const SHIP_WINDOWS = [-0.32, 0, 0.32] as const
const SHIP_PORTS = [
  { id: 'fwd', z: -0.55, x: 0.8 },
  { id: 'mid', z: 0.0, x: 0.87 },
  { id: 'aft', z: 0.55, x: 0.81 },
] as const
const SHROUD_MAT = { side: DoubleSide, transparent: true } as const
const METAL_MAT = { metalness: 0.76, roughness: 0.34 } as const

function getArmorTint(isHitFlash: boolean, isWeak: boolean): string {
  if (isHitFlash) {
    return '#ffffff'
  }
  if (isWeak) {
    return '#67e8f9'
  }
  return '#e2e8f0'
}

function IronGhostMeshImpl({ opacity, isHidden, isHitFlash, isWeak, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.ironHelmGeom} castShadow>
        <meshStandardMaterial
          map={assets.ironFurnaceTex}
          color={getArmorTint(isHitFlash, isWeak)}
          {...METAL_MAT}
          transparent={isHidden}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, 1.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.048, 8, 18]} />
        <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh position={[0, 1.72, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.15, 0.24, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh position={[0, 1.06, -0.44]}>
        <boxGeometry args={[0.38, 0.11, 0.06]} />
        <meshBasicMaterial color="#1e293b" />
      </mesh>
      {EYE_PAIR.map((s) => (
        <mesh key={`ie-${s.id}`} position={[s.sign * 0.1, 1.06, -0.475]}>
          <boxGeometry args={[0.11, 0.055, 0.03]} />
          <meshBasicMaterial color="#fb923c" />
        </mesh>
      ))}
      <group ref={rigRefs.ornamentRef} position={[0, 0.72, 0]}>
        {TRI_INDICES.map((k) => {
          const a = (k * Math.PI * 2) / 3
          return (
            <mesh
              key={`ip-${k}`}
              position={[Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62]}
              rotation={[0, -a, 0]}
            >
              <boxGeometry args={[0.1, 0.34, 0.24]} />
              <meshStandardMaterial map={assets.metalTex} color="#64748b" {...METAL_MAT} />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}

export const IronGhostMesh = memo(IronGhostMeshImpl)

function RegenGhostMeshImpl({ bodyColor, emissiveColor, isHidden, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.ghostSheetGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          color={bodyColor}
          emissive={emissiveColor}
          emissiveIntensity={0.82}
          roughness={0.34}
          transparent
          depthWrite={false}
          opacity={isHidden ? 0.18 : 0.62}
        />
      </mesh>
      <mesh ref={rigRefs.heartRef} geometry={assets.heartCoreGeom} position={[0, 1.02, -0.05]}>
        <meshStandardMaterial
          color="#4ade80"
          emissive="#22c55e"
          emissiveIntensity={2.2}
          roughness={0.22}
        />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 1.0, 0]}>
        {TRI_INDICES.map((k) => {
          const a = (k * Math.PI * 2) / 3
          return (
            <mesh
              key={`hm-${k}`}
              position={[Math.cos(a) * 0.6, Math.sin(k * 2) * 0.2, Math.sin(a) * 0.6]}
            >
              <octahedronGeometry args={[0.095, 0]} />
              <meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={2.0} />
            </mesh>
          )
        })}
      </group>
      {EYE_PAIR.map((s) => (
        <mesh key={`re-${s.id}`} position={[s.sign * 0.12, 1.24, -0.365]}>
          <sphereGeometry args={[0.068, 8, 8]} />
          <meshBasicMaterial color="#dcfce7" />
        </mesh>
      ))}
    </group>
  )
}

export const RegenGhostMesh = memo(RegenGhostMeshImpl)

function ShipGhostMeshImpl({ isHitFlash, hpRatio, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  let hullColor = '#1e3a4c'
  if (isHitFlash) {
    hullColor = '#ffffff'
  } else if (hpRatio < 0.45) {
    hullColor = '#7f1d1d'
  }
  return (
    <group>
      <mesh geometry={assets.shipHullGeom} castShadow receiveShadow>
        <meshStandardMaterial
          map={assets.woodTex}
          color={hullColor}
          emissive={hpRatio < 0.45 ? '#991b1b' : '#0d9488'}
          emissiveIntensity={hpRatio < 0.45 ? 0.55 : 0.45}
          roughness={0.72}
        />
      </mesh>
      <mesh position={[0, 1.28, 0.92]} castShadow>
        <boxGeometry args={[1.1, 0.72, 0.86]} />
        <meshStandardMaterial map={assets.woodTex} color="#1e293b" roughness={0.78} />
      </mesh>
      {SHIP_WINDOWS.map((wx) => (
        <mesh key={`scw-${wx}`} position={[wx, 1.32, 1.36]}>
          <boxGeometry args={[0.2, 0.28, 0.04]} />
          <meshBasicMaterial color="#5eead4" />
        </mesh>
      ))}
      {EYE_PAIR.map((side) =>
        SHIP_PORTS.map((pt) => (
          <group key={`cp-${side.id}-${pt.id}`} position={[side.sign * pt.x, 0.76, pt.z]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.055, 0.07, 0.16, 8]} />
              <meshStandardMaterial map={assets.wroughtIronTex} color="#1e293b" {...METAL_MAT} />
            </mesh>
            <mesh position={[side.sign * 0.085, 0, 0]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshBasicMaterial color="#fde047" />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 1.85, -0.05]} castShadow>
        <cylinderGeometry args={[0.075, 0.11, 2.35, 10]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 2.55, -0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.048, 0.052, 1.75, 8]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 2.95, -0.05]}>
        <cylinderGeometry args={[0.22, 0.16, 0.24, 10]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <mesh
        ref={rigRefs.sailRef}
        geometry={assets.shipSailGeom}
        position={[0, 1.85, -0.14]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.shipSailTex}
          emissiveMap={assets.shipSailTex}
          color={hpRatio < 0.45 ? '#fda4af' : '#ccfbf1'}
          emissive={hpRatio < 0.45 ? '#e11d48' : '#14b8a6'}
          emissiveIntensity={0.95}
          roughness={0.42}
          opacity={0.9}
          {...SHROUD_MAT}
        />
      </mesh>
      <mesh position={[0, 1.05, -1.72]} rotation={[Math.PI / 2 - 0.3, 0, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.07, 1.0, 8]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
      </mesh>
      <group ref={rigRefs.propPendulumRef} position={[0, 1.18, -2.14]}>
        <mesh geometry={assets.victorianLanternGeom} position={[0, -0.2, 0]} scale={0.95}>
          <meshStandardMaterial color="#fef08a" emissive="#2dd4bf" emissiveIntensity={2.4} />
        </mesh>
      </group>
    </group>
  )
}

export const ShipGhostMesh = memo(ShipGhostMeshImpl)

function EmberGhostMeshImpl({ opacity, isHitFlash, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.ghostSheetGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          color={isHitFlash ? '#ffffff' : '#ea580c'}
          emissive="#f97316"
          emissiveIntensity={1.45}
          roughness={0.34}
          opacity={opacity}
          {...SHROUD_MAT}
        />
      </mesh>
      <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.055, 8, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.36} />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 1.56, 0]}>
        {QUAD_INDICES.map((k) => {
          const a = (k * Math.PI) / 2
          return (
            <mesh
              key={`em-${k}`}
              geometry={assets.flameGeom}
              position={[Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34]}
              scale={0.75}
            >
              <meshStandardMaterial color="#fef08a" emissive="#f97316" emissiveIntensity={2.3} />
            </mesh>
          )
        })}
      </group>
      {EYE_PAIR.map((s) => (
        <mesh key={`ee-${s.id}`} position={[s.sign * 0.12, 1.24, -0.365]}>
          <sphereGeometry args={[0.072, 8, 8]} />
          <meshBasicMaterial color="#fef9c3" />
        </mesh>
      ))}
    </group>
  )
}

export const EmberGhostMesh = memo(EmberGhostMeshImpl)

function FrostGhostMeshImpl({ opacity, isHitFlash, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.sneakyCloakGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          color={isHitFlash ? '#ffffff' : '#bae6fd'}
          emissive="#0ea5e9"
          emissiveIntensity={1.15}
          roughness={0.22}
          opacity={opacity}
          {...SHROUD_MAT}
        />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 1.15, 0]}>
        {QUAD_INDICES.map((k) => {
          const a = (k * Math.PI) / 2
          return (
            <mesh
              key={`fr-${k}`}
              position={[Math.cos(a) * 0.56, 0.05, Math.sin(a) * 0.56]}
              rotation={[0.2, a, 0]}
            >
              <octahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color="#f0f9ff" emissive="#38bdf8" emissiveIntensity={1.8} />
            </mesh>
          )
        })}
      </group>
      <group position={[0, 1.56, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.032, 6, 16]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.6} />
        </mesh>
        {QUAD_INDICES.map((tk) => {
          const ta = (tk * Math.PI) / 2
          return (
            <mesh key={`ft-${tk}`} position={[Math.cos(ta) * 0.19, 0.14, Math.sin(ta) * 0.19]}>
              <coneGeometry args={[0.055, 0.28, 5]} />
              <meshStandardMaterial color="#f0f9ff" emissive="#7dd3fc" emissiveIntensity={1.7} />
            </mesh>
          )
        })}
      </group>
      {EYE_PAIR.map((s) => (
        <mesh key={`fre-${s.id}`} position={[s.sign * 0.1, 1.24, -0.285]}>
          <sphereGeometry args={[0.064, 8, 8]} />
          <meshBasicMaterial color="#0c4a6e" />
        </mesh>
      ))}
    </group>
  )
}

export const FrostGhostMesh = memo(FrostGhostMeshImpl)

function PorcelainGhostMeshImpl({
  opacity,
  isHidden,
  isHitFlash,
  hpRatio,
  rigRefs,
}: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  let color = '#ffffff'
  if (!isHitFlash && hpRatio < 0.55) {
    color = '#e9d5ff'
  }
  return (
    <group>
      <mesh geometry={assets.ironHelmGeom} scale={[1.08, 1.06, 1.08]} castShadow>
        <meshStandardMaterial
          map={assets.porcelainTex}
          color={color}
          emissive={hpRatio < 0.55 ? '#9333ea' : '#7c3aed'}
          emissiveIntensity={hpRatio < 0.55 ? 0.9 : 0.22}
          roughness={0.22}
          metalness={0.12}
          transparent={isHidden}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, 1.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.51, 0.055, 8, 20]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.24} />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        <mesh rotation={[Math.PI / 2.2, 0.3, 0]}>
          <torusGeometry args={[0.68, 0.04, 8, 22]} />
          <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={1.8} />
        </mesh>
      </group>
      {EYE_PAIR.map((s) => (
        <mesh key={`pe-${s.id}`} position={[s.sign * 0.13, 1.12, -0.485]}>
          <boxGeometry args={[0.13, 0.06, 0.04]} />
          <meshBasicMaterial color="#6b21a8" />
        </mesh>
      ))}
    </group>
  )
}

export const PorcelainGhostMesh = memo(PorcelainGhostMeshImpl)
