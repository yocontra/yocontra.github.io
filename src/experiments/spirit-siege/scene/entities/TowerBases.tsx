import type { RefObject } from 'react'
import { memo } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import type { Vec3 } from '../../../shared/scene/meshParts.tsx'
import type { TowerBranch, TowerType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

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

const STAR_PIP_SLOTS = [0, 1, 2, 3, 4] as const
const FLAT_ROT = [-P.HPI, 0, 0] as const

function getFireOffset(level: number, branch: TowerBranch, shotIndex: number): Vec3 {
  if (branch === 'coin_flame') {
    return [0, 1.17, 1.03]
  }
  if (level === 1) {
    return [0, 1.13, 0.86]
  }
  const sy = 1.08 + (level - 2) * 0.08
  return [
    shotIndex % 2 === 0 ? -0.2 : 0.2,
    1.06 + 0.58 * sy * Math.sin(0.12),
    0.28 + 0.58 * sy * Math.cos(0.12),
  ]
}

function getLocalMuzzleOffsets(
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
  shotIndex: number,
): Vec3 {
  if (type === 'fire') {
    return getFireOffset(level, branch, shotIndex)
  }
  if (type === 'ice') {
    return branch === 'weak_ice' ? [0, 1.88, 1.06] : [0, level >= 2 ? 1.94 : 0.72, 0.52]
  }
  if (type === 'zap') {
    return branch === 'boss_beam'
      ? [0, 1.52, 1.45 + (level - 3) * 0.18]
      : [0, level <= 2 ? 2.53 : 3.33 + (level - 3) * 0.3, 0]
  }
  if (type === 'sun') {
    return [0, 1.36, 0.78]
  }
  if (type === 'sniper') {
    const rapid = branch === 'rapid_shot'
    const len = rapid ? 1.15 + (level - 3) * 0.16 : 1.45 + (level - 1) * 0.14
    return [0, rapid ? 2.34 : 2.36, (rapid ? 0.88 : 0.96) + len * 0.5]
  }
  const [cScale, scaleY] = [1.18 + (level - 1) * 0.06, 0.78 + (level - 1) * 0.06]
  return [
    0,
    0.46 + 0.78 * cScale + 0.58 * scaleY * Math.sin(0.42),
    0.36 + 0.58 * scaleY * Math.cos(0.42),
  ]
}

export function getTowerMuzzleWorldPos(p: {
  readonly towerPos: Vec3
  readonly type: TowerType
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly branch: TowerBranch
  readonly aimYaw: number
  readonly shotIndex?: number
}): [number, number, number] {
  const [sinY, cosY] = [Math.sin(p.aimYaw), Math.cos(p.aimYaw)]
  const [r, u, f] = getLocalMuzzleOffsets(p.type, p.level, p.branch, p.shotIndex ?? 0)
  return [
    p.towerPos[0] + sinY * f + cosY * r,
    p.towerPos[1] + u,
    p.towerPos[2] + cosY * f - sinY * r,
  ]
}

export const SpokedCannonWheel = memo(function SpokedCannonWheelImpl({
  position,
  radius = 0.25,
}: {
  position: Vec3
  radius?: number
}) {
  return (
    <group position={position} rotation={[0, P.HPI, 0]}>
      {P.x`
        t ${radius},0.036,8,18 | - | ir:c=#343d52,m=.62,r=.42 | - | 1
        t ${radius * 0.84},0.028,6,16 | - | wd:r=.88
        ${P.rN(4, (_, ang) => `b ${radius * 1.65},0.036,0.04 | - | wd:r=.88 | 0,0,${ang * 0.5}`)}
        c 0.075,0.085,0.14,10 | - | br:r=.32,m=.74 | ${P.HPI},0,0
      `}
    </group>
  )
})

export const TowerFoundationRings = memo(function TowerFoundationRingsImpl(props: {
  towerId: string
  type: TowerType
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  isSelected: boolean
  isBoosted: boolean
  runeBaseRef: RefObject<Mesh | null>
  sunAuraMeshRef: RefObject<Mesh | null>
}) {
  const { towerId, type, level, branch, isSelected, isBoosted, runeBaseRef, sunAuraMeshRef } = props
  const a = getSharedModelAssets()
  const runeTex =
    (
      {
        fire: a.fireRuneTex,
        ice: a.iceRuneTex,
        sniper: a.iceRuneTex,
        zap: a.zapRuneTex,
      } as Partial<Record<TowerType, typeof a.sunRuneTex>>
    )[type] ?? a.sunRuneTex
  const runeSize = 2.45 + (level - 1) * 0.14
  const sunAuraY = 0.102 + ((towerId.codePointAt(towerId.length - 1) ?? 0) % 7) * 0.002
  return (
    <>
      <P.Sh r={1.18} y={0.025} op={0.44} segs={22} />
      {isBoosted || isSelected
        ? P.x`
            ${isBoosted && `br 1,1.22,24 | 0,0.15,0 | #fde047,op=.9,ds | ${-P.HPI},0,0`}
            ${isSelected && `br 1.04,1.24,28 | 0,0.18,0 | #ffffff,op=.95,ds | ${-P.HPI},0,0`}
          `
        : null}
      <mesh ref={runeBaseRef} position={[0, 0.042, 0]} rotation={FLAT_ROT} raycast={() => null}>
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
          rotation={FLAT_ROT}
          raycast={() => null}
        >
          <planeGeometry args={[11.4, 11.4]} />
          <meshBasicMaterial
            map={a.sunAuraTex}
            color={branch === 'war_brew' ? '#86efac' : '#fef08a'}
            transparent
            opacity={0.76}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
    </>
  )
})
