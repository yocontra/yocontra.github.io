import type { RefObject } from 'react'
import type { Group } from 'three'
import { DoubleSide } from 'three'
import type { HomeUpgradesState } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { IRON_COLOR } from './HauntedHouseDetails.tsx'

export function HouseUpgradesDecor({
  upgrades,
  centuryCrown,
  centuryHaloRef,
}: {
  upgrades: HomeUpgradesState
  centuryCrown: boolean
  centuryHaloRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt(
      `stm=bk:c=#2e6b3f,r=.85,b=0 | i78=ir:c=${IRON_COLOR},m=.78,r=.34 | i82=ir:c=${IRON_COLOR},m=.82,r=.3 | pst=ir:c=${IRON_COLOR},m=.76,r=.34 | lan=#fef08a,e=#f59e0b,ei=${1.65 + upgrades.porch_lamps * 0.4},r=.28`,
    ),
    pmk: {
      map: a.pumpkinTex,
      bumpMap: a.pumpkinBump,
      bumpScale: 0.05,
      emissive: '#ea580c',
      emissiveIntensity: 0.85,
      roughness: 0.6,
    },
  }
  return (
    <>
      {upgrades.sturdy_roof >= 1 ? (
        <mesh position={[0, 6.62, 0]} castShadow>
          <octahedronGeometry args={[0.32 + upgrades.sturdy_roof * 0.06, 0]} />
          <meshStandardMaterial
            map={a.brassTex}
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={2.1}
          />
        </mesh>
      ) : null}
      {centuryCrown ? (
        <group ref={centuryHaloRef} position={[0, 7.42, 0]} raycast={() => null}>
          {P.x`
            o 0.42,0 | - | #fffbeb,e=#fbbf24,ei=2.5,m=.4,r=.18
            t 1.18,0.055,8,28 | - | br:c=#fef08a,e=#d97706,ei=1.45,m=.88,r=.2 | ${P.HPI},0,0
            t 0.88,0.04,8,24 | - | #a7f3d0,e=#34d399,ei=1.85,m=.6,r=.22 | 0.62,0.4,0
            ${P.rN(8, (_, ang, c, s) => `n 0.075,0.34,4 | ${c * 1.38},0,${s * 1.38} | #fef9c3,e=#f59e0b,ei=2.1 | 0,${-ang},${-P.HPI}`)}
          `}
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.45, 0.14, 4.2, 12, 1, true]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.13}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ) : null}
      {P.SIGNS.map((s) => (
        <group key={s} position={[s * 0.94, 0.64, 3.04]} scale={0.86}>
          {P.m(m)`
            g ${a.pumpkinGeom} | - | pmk | - | 1
            g ${a.pumpkinStemGeom} | - | stm
          `}
        </group>
      ))}
      {P.m(m)`
        ${upgrades.sturdy_roof >= 1 && `t 0.52,0.05,6,16 | 0,6.62,0 | br:e=#f59e0b,ei=1.5,r=1 | ${P.HPI},0,0`}
        ${P.sF((s) => [
          `bb 0.05,0.05,0.034 | ${s * 0.87},0.67,3.26 | #fef08a`,
          `bb 0.05,0.05,0.034 | ${s * 1.01},0.67,3.26 | #fef08a`,
          `bb 0.14,0.04,0.034 | ${s * 0.94},0.59,3.26 | #fef08a`,
          `b 0.05,0.05,0.14 | ${s * 0.74},1.78,2.71 | i78`,
          `b 0.16,0.24,0.16 | ${s * 0.74},1.72,2.8 | lan`,
          ...P.q(
            (qx, qz) =>
              `b 0.024,0.26,0.024 | ${s * 0.74 + qx * 0.085},1.72,${2.8 + qz * 0.085} | i82`,
          ),
          `n 0.16,0.12,4 | ${s * 0.74},1.89,2.8 | i82 | 0,${Math.PI / 4},0`,
          `b 0.18,0.04,0.18 | ${s * 0.74},1.57,2.8 | i82`,
        ])}
        ${
          upgrades.porch_lamps >= 1 &&
          P.sF((s) => [
            `c 0.12,0.18,0.32,8 | ${s * 1.65},0.16,3.16 | st:r=.86 | - | 1`,
            `c 0.05,0.08,1.72,10 | ${s * 1.65},1.05,3.16 | pst | - | 1`,
            `s 0.18,14,12 | ${s * 1.65},2.02,3.16 | #fef3c7,e=#fb923c,ei=1.9,r=.25`,
            `t 0.19,0.02,6,16 | ${s * 1.65},2.02,3.16 | br:r=.26,m=.84 | ${P.HPI},0,0`,
            `n 0.09,0.14,8 | ${s * 1.65},2.21,3.16 | i82`,
          ])
        }
      `}
    </>
  )
}
