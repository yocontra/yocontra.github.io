import type { RefObject } from 'react'
import { memo, useMemo } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import type { TowerBranch, TowerType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'

export interface TowerAnimState {
  aimYaw: number
  recoil: number
  shotCount?: number
}

export interface TowerAnimRefs {
  turretRef: RefObject<Group | null>
  recoilBarrelRef: RefObject<Group | null>
  muzzleFlashRef: RefObject<Mesh | null>
  spinARef: RefObject<Group | null>
  spinBRef: RefObject<Group | null>
  swingBellRef: RefObject<Group | null>
  clockHandsRef: RefObject<Group | null>
}

export interface TowerBodyProps {
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  animRefs: TowerAnimRefs
}

export const MAT_BRASS = { metalness: 0.84, roughness: 0.24 } as const
export const MAT_IRON = { metalness: 0.78, roughness: 0.34 } as const
export const MAT_METAL = { metalness: 0.72, roughness: 0.34 } as const
export const MAT_WOOD = { roughness: 0.82 } as const
export const MAT_STONE = { roughness: 0.86 } as const
export const MAT_SLATE = { bumpScale: 0.04, roughness: 0.62, metalness: 0.18 } as const

const STAR_PIP_SLOTS = [0, 1, 2, 3, 4] as const
const WHEEL_SPOKE_ANGLES = [
  { id: 'sp-0', ang: 0 },
  { id: 'sp-45', ang: Math.PI / 4 },
  { id: 'sp-90', ang: Math.PI / 2 },
  { id: 'sp-135', ang: (3 * Math.PI) / 4 },
] as const

function getFireMuzzleOffsets(
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
  shotIndex: number,
): [number, number, number] {
  if (branch === 'coin_flame') {
    return [0, 1.17, 1.03]
  }
  if (level === 1) {
    return [0, 1.13, 0.86]
  }
  const scaleY = 1.08 + (level - 2) * 0.08
  const right = shotIndex % 2 === 0 ? -0.2 : 0.2
  return [
    right,
    0.28 + 0.68 + 0.1 + 0.58 * scaleY * Math.sin(0.12),
    0.28 + 0.58 * scaleY * Math.cos(0.12),
  ]
}

function getLocalMuzzleOffsets(
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
  shotIndex: number,
): [number, number, number] {
  switch (type) {
    case 'fire':
      return getFireMuzzleOffsets(level, branch, shotIndex)
    case 'ice':
      if (branch === 'weak_ice') {
        return [0, 1.88, 1.06]
      }
      return [0, level >= 2 ? 1.94 : 0.72, 0.52]
    case 'zap':
      if (branch === 'boss_beam') {
        return [0, 1.52, 1.45 + (level - 3) * 0.18]
      }
      if (level <= 2) {
        return [0, 2.53, 0]
      }
      return [0, 1.35 + 1.82 + (level - 3) * 0.3 + 0.16, 0]
    case 'sun':
      return [0, 1.36, 0.78]
    case 'sniper': {
      if (branch === 'rapid_shot') {
        const len = 1.15 + (level - 3) * 0.16
        return [0, 2.34, 0.88 + len * 0.5]
      }
      const len = 1.45 + (level - 1) * 0.14
      return [0, 2.36, 0.96 + len * 0.5]
    }
    default: {
      const cScale = 1.18 + (level - 1) * 0.06
      const turretY = 0.34 + 0.78 * cScale
      const scaleY = 0.78 + (level - 1) * 0.06
      return [
        0,
        turretY + 0.12 + 0.58 * scaleY * Math.sin(0.42),
        0.36 + 0.58 * scaleY * Math.cos(0.42),
      ]
    }
  }
}

export interface TowerMuzzleParams {
  readonly towerPos: [number, number, number]
  readonly type: TowerType
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly branch: TowerBranch
  readonly aimYaw: number
  readonly shotIndex?: number
}

/**
 * Returns the EXACT world-space emitter / muzzle point [x, y, z] matching each 3D tower model's
 * visual barrel tip, bell chamber, plasma terminal orb, parabolic focus crystal, rifle muzzle,
 * or alchemist mortar spout across all 6 tower types, Levels 1–5, and both Level-3 branches!
 */
export function getTowerMuzzleWorldPos({
  towerPos,
  type,
  level,
  branch,
  aimYaw,
  shotIndex = 0,
}: TowerMuzzleParams): [number, number, number] {
  const sinY = Math.sin(aimYaw)
  const cosY = Math.cos(aimYaw)
  const [localRight, localUp, localFwd] = getLocalMuzzleOffsets(type, level, branch, shotIndex)

  return [
    towerPos[0] + sinY * localFwd + cosY * localRight,
    towerPos[1] + localUp,
    towerPos[2] + cosY * localFwd - sinY * localRight,
  ]
}

/** Real 8-spoke wooden-and-iron artillery wheel for Fire Cannon. */
export function SpokedCannonWheel({
  position,
  radius = 0.25,
}: {
  position: [number, number, number]
  radius?: number
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      <mesh castShadow>
        <torusGeometry args={[radius, 0.036, 8, 18]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#343d52"
          metalness={0.62}
          roughness={0.42}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[radius * 0.84, 0.028, 6, 16]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.88} metalness={0} />
      </mesh>
      {WHEEL_SPOKE_ANGLES.map((sp) => (
        <mesh key={sp.id} rotation={[0, 0, sp.ang]}>
          <boxGeometry args={[radius * 1.65, 0.036, 0.04]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.88} metalness={0} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.085, 0.14, 10]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.74} roughness={0.32} />
      </mesh>
    </group>
  )
}

function getRuneTexForTower(type: TowerType) {
  const assets = getSharedModelAssets()
  if (type === 'fire') {
    return assets.fireRuneTex
  }
  if (type === 'ice' || type === 'sniper') {
    return assets.iceRuneTex
  }
  if (type === 'zap') {
    return assets.zapRuneTex
  }
  return assets.sunRuneTex
}

function TowerFoundationRingsImpl({
  towerId,
  type,
  level,
  branch,
  isSelected,
  isBoosted,
  runeBaseRef,
  sunAuraMeshRef,
}: {
  towerId: string
  type: TowerType
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  isSelected: boolean
  isBoosted: boolean
  runeBaseRef: RefObject<Mesh | null>
  sunAuraMeshRef: RefObject<Mesh | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const runeTex = getRuneTexForTower(type)
  const runeSize = 2.45 + (level - 1) * 0.14
  const lastCharCode = towerId.codePointAt(towerId.length - 1) ?? 0
  const sunAuraY = 0.102 + (lastCharCode % 7) * 0.002

  return (
    <>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.18, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>

      <mesh
        ref={runeBaseRef}
        position={[0, 0.042, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[runeSize, runeSize]} />
        <meshBasicMaterial
          map={runeTex}
          transparent
          opacity={Math.min(0.95, 0.52 + level * 0.09 + (isBoosted ? 0.2 : 0))}
          depthWrite={false}
        />
      </mesh>

      <group position={[0, 0.24, 0.96]}>
        {STAR_PIP_SLOTS.slice(0, level).map((slot) => (
          <mesh key={`lv-${slot}`} position={[(slot - (level - 1) * 0.5) * 0.2, 0, 0]}>
            <octahedronGeometry args={[0.075, 0]} />
            <meshBasicMaterial color={level === 5 ? '#fde047' : '#e0f2fe'} />
          </mesh>
        ))}
      </group>

      {branch === 'team_light' || branch === 'war_brew' ? (
        <mesh
          ref={sunAuraMeshRef}
          position={[0, sunAuraY, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <planeGeometry args={[11.4, 11.4]} />
          <meshBasicMaterial
            map={assets.sunAuraTex}
            color={branch === 'war_brew' ? '#86efac' : '#fef08a'}
            transparent
            opacity={0.76}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}

      {isBoosted ? (
        <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.0, 1.22, 24]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.9} side={DoubleSide} />
        </mesh>
      ) : null}

      {isSelected ? (
        <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.04, 1.24, 28]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} side={DoubleSide} />
        </mesh>
      ) : null}
    </>
  )
}

export const TowerFoundationRings = memo(TowerFoundationRingsImpl)
