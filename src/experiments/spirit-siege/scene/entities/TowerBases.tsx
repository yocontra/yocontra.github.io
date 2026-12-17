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
