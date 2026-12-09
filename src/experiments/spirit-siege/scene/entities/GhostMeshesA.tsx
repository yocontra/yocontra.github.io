import { memo, type RefObject, useMemo } from 'react'
import { DoubleSide, type Group } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import type { GhostMeshProps } from './ghostMotion.ts'

const EYE_PAIR = [
  { id: 'l', sign: -1 },
  { id: 'r', sign: 1 },
] as const

const HEAVY_SHACKLE_SIDES = [-0.78, 0.78] as const
const MAT_ARMOR = { metalness: 0.65, roughness: 0.4 } as const
const MAT_IRON = { metalness: 0.72, roughness: 0.34 } as const

function GhostArmsPair({
  armLRef,
  armRRef,
  pos,
  rot,
  capsule,
  mat,
}: {
  armLRef: RefObject<Group | null>
  armRRef: RefObject<Group | null>
  pos: [number, number, number]
  rot: [number, number, number]
  capsule: [number, number]
  mat: {
    color: string
    emissive: string
    emissiveIntensity: number
    transparent: boolean
    opacity: number
  }
}) {
  return (
    <>
      <group ref={armLRef} position={[-pos[0], pos[1], pos[2]]}>
        <mesh rotation={[rot[0], rot[1], rot[2]]}>
          <capsuleGeometry args={[capsule[0], capsule[1], 6, 8]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
      <group ref={armRRef} position={[pos[0], pos[1], pos[2]]}>
        <mesh rotation={[rot[0], rot[1], -rot[2]]}>
          <capsuleGeometry args={[capsule[0], capsule[1], 6, 8]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
    </>
  )
}

function FastGhostMeshImpl({ bodyColor, emissiveColor, opacity, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mat = {
    color: bodyColor,
    emissive: emissiveColor,
    emissiveIntensity: 1.2,
    transparent: true,
    opacity,
  }
  return (
    <group>
      <mesh geometry={assets.fastWispGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          {...mat}
          emissiveIntensity={1.25}
          roughness={0.3}
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={opacity * 0.9} />
      </mesh>
      <group ref={rigRefs.tailOrShawlRef}>
        <mesh geometry={assets.ghostTailCurveGeom}>
          <meshStandardMaterial
            {...mat}
            emissiveIntensity={1.25}
            roughness={0.3}
            opacity={opacity * 0.88}
          />
        </mesh>
      </group>
      {EYE_PAIR.map((s) => (
        <mesh
          key={`fm-${s.id}`}
          position={[s.sign * 0.28, 1.2, 0.18]}
          rotation={[0.55, -s.sign * 0.32, -s.sign * 0.65]}
        >
          <coneGeometry args={[0.1, 0.48, 10]} />
          <meshStandardMaterial {...mat} opacity={opacity * 0.85} />
        </mesh>
      ))}
      <GhostArmsPair
        armLRef={rigRefs.armLRef}
        armRRef={rigRefs.armRRef}
        pos={[0.35, 0.92, -0.12]}
        rot={[0.45, 0, 0.28]}
        capsule={[0.055, 0.22]}
        mat={mat}
      />
      {EYE_PAIR.map((s) => (
        <group key={`fe-${s.id}`}>
          <mesh position={[s.sign * 0.12, 1.07, -0.34]} rotation={[0, 0, s.sign * 0.25]}>
            <sphereGeometry args={[0.072, 10, 10]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[s.sign * 0.12 + 0.01, 1.09, -0.4]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.9, -0.35]} scale={[0.75, 1.2, 0.6]}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
    </group>
  )
}

export const FastGhostMesh = memo(FastGhostMeshImpl)

function LanternGhostMeshImpl({ bodyColor, emissiveColor, opacity, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mat = {
    color: bodyColor,
    emissive: emissiveColor,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity,
  }
  return (
    <group>
      <mesh geometry={assets.ghostSheetGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          {...mat}
          emissiveIntensity={0.98}
          roughness={0.38}
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.96, 0]} castShadow>
        <cylinderGeometry args={[0.39, 0.56, 0.28, 16, 1, true]} />
        <meshStandardMaterial
          map={assets.velvetTex}
          color="#0c6b52"
          emissive="#047857"
          emissiveIntensity={0.45}
          roughness={0.8}
          side={DoubleSide}
          transparent
          opacity={opacity}
        />
      </mesh>
      <group ref={rigRefs.headRef} position={[0, 1.24, 0]}>
        <mesh
          geometry={assets.ghostTopHatGeom}
          position={[0, 0.28, 0.02]}
          rotation={[-0.1, 0, 0.14]}
          castShadow
        >
          <meshStandardMaterial
            map={assets.velvetTex}
            color="#262b3d"
            roughness={0.82}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0.02, 0.36, 0.02]} rotation={[Math.PI / 2 - 0.1, 0.14, 0]}>
          <torusGeometry args={[0.21, 0.024, 8, 18]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.72} roughness={0.32} />
        </mesh>
        {EYE_PAIR.map((s) => (
          <group key={`le-${s.id}`}>
            <mesh position={[s.sign * 0.12, 0.02, -0.36]}>
              <sphereGeometry args={[0.072, 10, 10]} />
              <meshBasicMaterial color="#022c22" />
            </mesh>
            <mesh position={[s.sign * 0.12, 0.02, -0.415]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={rigRefs.armLRef} position={[-0.36, 1.0, -0.14]}>
        <mesh position={[0, -0.12, -0.1]} rotation={[0.75, 0, 0.32]}>
          <capsuleGeometry args={[0.075, 0.28, 6, 10]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
      <group ref={rigRefs.armRRef} position={[0.38, 1.0, -0.16]}>
        <mesh position={[0, -0.04, -0.14]} rotation={[1.05, 0, -0.18]}>
          <capsuleGeometry args={[0.075, 0.3, 6, 10]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh geometry={assets.lanternCrookGeom} position={[0.08, 0.06, -0.26]} castShadow>
          <meshStandardMaterial color="#273142" metalness={0.62} roughness={0.42} />
        </mesh>
        <group ref={rigRefs.propPendulumRef} position={[0.08, 0.6, -0.6]}>
          <mesh geometry={assets.victorianLanternGeom} position={[0, -0.22, 0]} scale={0.92}>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={2.2}
              roughness={0.28}
            />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export const LanternGhostMesh = memo(LanternGhostMeshImpl)

function HeavyGhostMeshImpl({ bodyColor, emissiveColor, opacity, rigRefs }: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group>
      <mesh geometry={assets.ghostSheetGeom} scale={[0.92, 0.92, 0.92]} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          color={bodyColor}
          emissive={emissiveColor}
          emissiveIntensity={0.92}
          roughness={0.46}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh
        geometry={assets.knightArmorCuirassGeom}
        position={[0, 0.7, 0]}
        scale={[1.14, 1.06, 1.14]}
        castShadow
      >
        <meshStandardMaterial map={assets.metalTex} color="#475569" {...MAT_ARMOR} />
      </mesh>
      <mesh position={[0, 1.22, -0.5]}>
        <octahedronGeometry args={[0.13, 1]} />
        <meshStandardMaterial color="#fef08a" emissive="#ef4444" emissiveIntensity={2.2} />
      </mesh>
      <group ref={rigRefs.armLRef} position={[-0.56, 1.32, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.25, 14, 12]} />
          <meshStandardMaterial map={assets.metalTex} color="#64748b" {...MAT_ARMOR} />
        </mesh>
        <mesh position={[-0.06, -0.32, -0.14]} rotation={[0.45, 0, 0.14]} castShadow>
          <capsuleGeometry args={[0.11, 0.34, 6, 10]} />
          <meshStandardMaterial map={assets.metalTex} color="#334155" {...MAT_ARMOR} />
        </mesh>
      </group>
      <group ref={rigRefs.armRRef} position={[0.56, 1.32, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.25, 14, 12]} />
          <meshStandardMaterial map={assets.metalTex} color="#64748b" {...MAT_ARMOR} />
        </mesh>
        <mesh position={[0.06, -0.3, -0.16]} rotation={[0.65, 0, -0.14]} castShadow>
          <capsuleGeometry args={[0.11, 0.34, 6, 10]} />
          <meshStandardMaterial map={assets.metalTex} color="#334155" {...MAT_ARMOR} />
        </mesh>
        <mesh position={[0.08, -0.38, -0.32]} castShadow>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshStandardMaterial map={assets.metalTex} color="#475569" {...MAT_IRON} />
        </mesh>
        <group ref={rigRefs.propPendulumRef} position={[0.08, -0.38, -0.32]}>
          <mesh geometry={assets.shackleChainGeom} scale={[1, 0.76, 1]} castShadow>
            <meshStandardMaterial map={assets.metalTex} color="#475569" {...MAT_IRON} />
          </mesh>
          <group position={[0.02, -0.56, -0.1]}>
            <mesh castShadow>
              <sphereGeometry args={[0.18, 12, 10]} />
              <meshStandardMaterial map={assets.metalTex} color="#334155" {...MAT_IRON} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.2, 0.032, 8, 14]} />
              <meshStandardMaterial color="#f87171" emissive="#ef4444" emissiveIntensity={1.8} />
            </mesh>
          </group>
        </group>
      </group>
      <group ref={rigRefs.headRef} position={[0, 1.56, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.35, 0.48, 14]} />
          <meshStandardMaterial map={assets.metalTex} color="#334155" {...MAT_IRON} />
        </mesh>
        <mesh position={[0, 0.38, 0]} castShadow>
          <sphereGeometry args={[0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial map={assets.metalTex} color="#334155" {...MAT_IRON} />
        </mesh>
        <mesh geometry={assets.knightHornLGeom} position={[0, -1.5, 0]} castShadow>
          <meshStandardMaterial map={assets.boneTex} roughness={0.48} metalness={0} />
        </mesh>
        <mesh geometry={assets.knightHornRGeom} position={[0, -1.5, 0]} castShadow>
          <meshStandardMaterial map={assets.boneTex} roughness={0.48} metalness={0} />
        </mesh>
        {EYE_PAIR.map((s) => (
          <mesh
            key={`he-${s.id}`}
            position={[s.sign * 0.12, 0.14, -0.355]}
            rotation={[0, 0, s.sign * 0.18]}
          >
            <boxGeometry args={[0.13, 0.055, 0.05]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        ))}
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        <mesh rotation={[Math.PI / 2.2, 0.25, 0]}>
          <torusGeometry args={[0.78, 0.065, 10, 22]} />
          <meshStandardMaterial map={assets.metalTex} {...MAT_IRON} />
        </mesh>
        {HEAVY_SHACKLE_SIDES.map((sx) => (
          <mesh key={sx < 0 ? 'shk-l' : 'shk-r'} position={[sx, 0, 0]}>
            <dodecahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#f87171" emissive="#ef4444" emissiveIntensity={1.7} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export const HeavyGhostMesh = memo(HeavyGhostMeshImpl)

function SneakyGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  isHidden,
  rigRefs,
}: GhostMeshProps) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mat = {
    color: bodyColor,
    emissive: emissiveColor,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity,
  }
  return (
    <group>
      <mesh geometry={assets.sneakyCloakGeom} castShadow>
        <meshStandardMaterial
          map={assets.ghostClothTex}
          {...mat}
          emissiveIntensity={isHidden ? 0.5 : 1.2}
          roughness={0.38}
          side={DoubleSide}
        />
      </mesh>
      <group ref={rigRefs.headRef} position={[0, 1.24, -0.02]}>
        <mesh position={[0, 0.02, -0.16]} rotation={[0.25, 0, 0]}>
          <torusGeometry args={[0.25, 0.085, 10, 18]} />
          <meshStandardMaterial
            color="#2e1065"
            emissive="#6d28d9"
            emissiveIntensity={0.65}
            transparent
            opacity={opacity}
          />
        </mesh>
        <mesh
          geometry={assets.porcelainMaskGeom}
          position={[0, -0.02, -0.17]}
          rotation={[0, Math.PI, 0]}
        >
          <meshStandardMaterial
            map={assets.porcelainTex}
            color="#ffffff"
            roughness={0.28}
            metalness={0.06}
            transparent
            opacity={Math.min(1, opacity + 0.06)}
          />
        </mesh>
        {EYE_PAIR.map((s) => (
          <group key={`se-${s.id}`}>
            <mesh position={[s.sign * 0.08, 0.03, -0.37]} rotation={[0, 0, -s.sign * 0.22]}>
              <boxGeometry args={[0.09, 0.04, 0.04]} />
              <meshBasicMaterial color="#1e1b4b" />
            </mesh>
            <mesh position={[s.sign * 0.08, 0.03, -0.395]}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshBasicMaterial color="#f0abfc" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.09, -0.36]}>
          <torusGeometry args={[0.055, 0.015, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#1e1b4b" />
        </mesh>
      </group>
      <GhostArmsPair
        armLRef={rigRefs.armLRef}
        armRRef={rigRefs.armRRef}
        pos={[0.3, 0.96, -0.18]}
        rot={[0.9, 0, 0.25]}
        capsule={[0.055, 0.3]}
        mat={mat}
      />
      <group ref={rigRefs.tailOrShawlRef} position={[0, 1.15, 0.16]}>
        {EYE_PAIR.map((s) => (
          <mesh
            key={`sh-${s.id}`}
            geometry={assets.shawlRibbonGeom}
            position={[s.sign * 0.18, s.sign > 0 ? -0.04 : 0, 0]}
            rotation={[0, s.sign * 0.18, 0]}
          >
            <meshStandardMaterial
              color="#c4b5fd"
              emissive="#7c3aed"
              emissiveIntensity={1.1}
              transparent
              opacity={opacity * 0.72}
            />
          </mesh>
        ))}
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        <mesh rotation={[Math.PI / 2.1, 0.2, 0]}>
          <torusGeometry args={[0.6, 0.032, 8, 22]} />
          <meshStandardMaterial
            color="#d8b4fe"
            emissive="#a855f7"
            emissiveIntensity={1.6}
            transparent
            opacity={opacity}
          />
        </mesh>
      </group>
    </group>
  )
}

export const SneakyGhostMesh = memo(SneakyGhostMeshImpl)
