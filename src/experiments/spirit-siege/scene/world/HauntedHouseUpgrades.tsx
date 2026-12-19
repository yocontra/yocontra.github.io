import type { RefObject } from 'react'
import type { Group } from 'three'
import { DoubleSide } from 'three'
import type { HomeUpgradesState } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { IRON_COLOR } from './HauntedHouseDetails.tsx'

const FRONT_WINDOW_SILLS: readonly [number, number, number][] = [
  [-1.26, 0.9, 1.84],
  [1.26, 0.9, 1.84],
  [-1.26, 2.66, 1.84],
  [0, 2.66, 1.84],
  [1.26, 2.66, 1.84],
]

const FRONT_WINDOW_ARCHES: readonly [number, number, number][] = [
  [-1.26, 1.86, 1.82],
  [1.26, 1.86, 1.82],
  [-1.26, 3.66, 1.82],
  [0, 3.66, 1.82],
  [1.26, 3.66, 1.82],
]

const CANDLE_DX = [-0.14, 0, 0.14] as const
const CHIME_X = [-1.38, 0, 1.38] as const

function buildUpgradeParts(upgrades: HomeUpgradesState) {
  return [
    upgrades.sturdy_roof >= 2 &&
      P.qF((sx, sz) => [
        `t 0.11,0.02,6,12 | ${sx * 1.34},6.12,${sz * 0.98} | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `o 0.14,0 | ${sx * 1.34},6.24,${sz * 0.98} | #86efac,e=#22c55e,ei=1.9`,
      ]),
    upgrades.sturdy_roof >= 3 &&
      't 0.76,0.04,6,20 | 0,6.62,0 | #a7f3d0,e=#22c55e,ei=1.8 | 0.55,0.35,0',
    upgrades.sturdy_roof >= 3 &&
      P.qF((sx, sz) => [
        `c 0.03,0.045,0.56,6 | ${sx * 2.15},4.34,${sz * 1.76} | i82`,
        `t 0.10,0.02,6,12 | ${sx * 2.15},4.56,${sz * 1.76} | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `o 0.15,0 | ${sx * 2.15},4.74,${sz * 1.76} | #bbf7d0,e=#4ade80,ei=2.0`,
      ]),
    upgrades.porch_lamps >= 1 &&
      P.sF((s) => [
        `c 0.12,0.18,0.32,8 | ${s * 1.65},0.16,3.16 | st:r=.86 | - | 1`,
        `c 0.05,0.08,1.72,10 | ${s * 1.65},1.05,3.16 | pst | - | 1`,
        `s 0.18,14,12 | ${s * 1.65},2.02,3.16 | #fef3c7,e=#fb923c,ei=1.9,r=.25`,
        `t 0.19,0.02,6,16 | ${s * 1.65},2.02,3.16 | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `n 0.09,0.14,8 | ${s * 1.65},2.21,3.16 | i82`,
      ]),
    upgrades.porch_lamps >= 2 &&
      P.sF((s) => [
        `c 0.10,0.15,0.28,8 | ${s * 2.58},0.14,2.05 | st:r=.86 | - | 1`,
        `c 0.045,0.07,1.56,8 | ${s * 2.58},0.96,2.05 | pst | - | 1`,
        `s 0.16,12,10 | ${s * 2.58},1.84,2.05 | #fef3c7,e=#fb923c,ei=1.9,r=.25`,
        `t 0.17,0.018,6,14 | ${s * 2.58},1.84,2.05 | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `n 0.08,0.13,8 | ${s * 2.58},2.01,2.05 | i82`,
        `c 0.08,0.10,0.08,8 | ${s * 1.68},2.12,2.66 | br:r=.26,m=.84`,
        `s 0.12,10,8 | ${s * 1.68},2.24,2.66 | #fef08a,e=#f59e0b,ei=1.85,r=.25`,
        `n 0.06,0.10,6 | ${s * 1.68},2.38,2.66 | i82`,
      ]),
    upgrades.porch_lamps >= 3 && [
      'o 0.11,0 | 0,3.74,3.16 | br:r=.26,m=.84',
      'c 0.02,0.02,0.52,6 | 0,3.36,3.16 | i82',
      'n 0.16,0.14,8 | 0,3.14,3.16 | br:r=.26,m=.84',
      's 0.22,14,12 | 0,2.94,3.16 | #fef9c3,e=#f59e0b,ei=2.1,r=.25',
      `t 0.24,0.022,6,16 | 0,2.94,3.16 | br:r=.26,m=.84 | ${P.HPI},0,0`,
      `n 0.07,0.14,6 | 0,2.66,3.16 | br:r=.26,m=.84 | ${Math.PI},0,0`,
    ],
    upgrades.bright_windows >= 1 &&
      FRONT_WINDOW_SILLS.flatMap(([wx, wy, wz]) => [
        `b 0.46,0.045,0.14 | ${wx},${wy},${wz} | br:r=.26,m=.84`,
        ...CANDLE_DX.flatMap((dx) => [
          `c 0.022,0.024,0.12,6 | ${wx + dx},${wy + 0.08},${wz} | #fef3c7`,
          `s 0.042,8,6 | ${wx + dx},${wy + 0.17},${wz} | #ffedd5,e=#fb923c,ei=2.1`,
        ]),
      ]),
    upgrades.bright_windows >= 2 && [
      ...FRONT_WINDOW_ARCHES.map(
        ([wx, wy, wz]) => `o 0.09,0 | ${wx},${wy + 0.28},${wz} | #fdba74,e=#ea580c,ei=2.0`,
      ),
      ...P.sF((s) => [
        `s 0.10,10,8 | ${-1.32 + s * 0.16},6.48,-1.28 | #fed7aa,e=#f97316,ei=2.1`,
        `o 0.055,0 | ${-1.32 + s * 0.16},6.66,-1.28 | #fed7aa,e=#f97316,ei=2.1`,
      ]),
    ],
    upgrades.bright_windows >= 3 && [
      't 0.32,0.032,6,18 | 0,5.18,1.98 | br:r=.26,m=.84 | 0,0,0',
      ...P.rN(
        6,
        (_, ang, c, s) =>
          `n 0.04,0.18,4 | ${c * 0.36},${5.18 + s * 0.36},1.98 | br:r=.26,m=.84 | 0,0,${ang - P.HPI}`,
      ),
      ...P.sF((s) => [
        `b 0.07,0.07,0.24 | ${s * 1.92},2.52,1.78 | i82`,
        `c 0.16,0.08,0.16,8 | ${s * 1.92},2.52,1.90 | br:r=.26,m=.84`,
        `o 0.15,0 | ${s * 1.92},2.72,1.90 | #fef08a,e=#f97316,ei=2.2`,
      ]),
    ],
    upgrades.lucky_bells >= 1 &&
      P.sF((s) => [
        `b 0.22,0.06,0.06 | ${s * 2.14},2.26,1.84 | i82`,
        `t 0.15,0.02,6,14 | ${s * 2.22},2.26,1.86 | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `s 0.15,12,10 | ${s * 2.22},2.26,1.86 | #f3e8ff,e=#a855f7,ei=2.1`,
        `n 0.09,0.14,6 | ${s * 2.22},2.45,1.86 | i82`,
      ]),
    upgrades.lucky_bells >= 2 &&
      P.sF((s) => [
        `c 0.13,0.19,0.34,8 | ${s * 2.74},0.17,2.86 | st:r=.86 | - | 1`,
        `c 0.05,0.075,1.82,8 | ${s * 2.74},1.10,2.86 | pst | - | 1`,
        `t 0.20,0.022,6,16 | ${s * 2.74},2.14,2.86 | br:r=.26,m=.84 | ${P.HPI},0,0`,
        `o 0.19,0 | ${s * 2.74},2.14,2.86 | #e9d5ff,e=#9333ea,ei=2.15`,
        `n 0.10,0.18,6 | ${s * 2.74},2.39,2.86 | i82`,
        `c 0.016,0.016,0.16,6 | ${s * 0.86},1.96,2.66 | i82`,
        `n 0.11,0.18,8 | ${s * 0.86},1.84,2.66 | br:r=.26,m=.84`,
        `s 0.055,8,8 | ${s * 0.86},1.72,2.66 | #e9d5ff,e=#a855f7,ei=2.0`,
      ]),
    upgrades.lucky_bells >= 3 && [
      `t 0.16,0.022,6,14 | -2.42,7.84,0.96 | br:r=.26,m=.84 | ${P.HPI},0,0`,
      'o 0.22,0 | -2.42,8.04,0.96 | #f5d0fe,e=#a855f7,ei=2.2',
      't 0.46,0.032,6,18 | -2.42,8.04,0.96 | #e9d5ff,e=#c084fc,ei=1.85 | 0.55,-0.4,0',
      ...CHIME_X.flatMap((cx) => [
        `c 0.014,0.014,0.22,6 | ${cx},2.02,2.76 | i82`,
        `n 0.08,0.09,6 | ${cx},1.96,2.76 | br:r=.26,m=.84`,
        `s 0.095,10,8 | ${cx},1.86,2.76 | #f3e8ff,e=#a855f7,ei=2.1`,
      ]),
    ],
  ]
}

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
      {upgrades.porch_lamps >= 3 ? (
        <>
          <mesh position={[0, 2.02, 3.16]}>
            <torusGeometry args={[1.65, 0.045, 8, 28, Math.PI]} />
            <meshStandardMaterial color="#282b3d" metalness={0.78} roughness={0.34} />
          </mesh>
          <mesh position={[0, 2.02, 3.16]}>
            <torusGeometry args={[1.52, 0.025, 6, 24, Math.PI]} />
            <meshStandardMaterial color="#d4af37" metalness={0.84} roughness={0.26} />
          </mesh>
        </>
      ) : null}
      {upgrades.bright_windows >= 2
        ? FRONT_WINDOW_ARCHES.map(([wx, wy, wz]) => (
            <mesh key={`wa-${wx}-${wy}`} position={[wx, wy, wz]}>
              <torusGeometry args={[0.28, 0.026, 6, 14, Math.PI]} />
              <meshStandardMaterial map={a.brassTex} metalness={0.84} roughness={0.26} />
            </mesh>
          ))
        : null}
      {upgrades.bright_windows >= 3 ? (
        <mesh position={[0, 5.18, 1.98]} scale={[1, 1, 0.35]}>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f97316"
            emissiveIntensity={2.15}
            roughness={0.78}
            metalness={0}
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
        ${buildUpgradeParts(upgrades)}
      `}
    </>
  )
}
