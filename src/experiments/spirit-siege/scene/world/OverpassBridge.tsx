import { memo } from 'react'
import type { CanvasTexture } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import type { OverpassDef } from '../../types.ts'
import { P } from '../partBuilders.tsx'

const PIERS: readonly [number, number, boolean][] = [
  [-0.86, 1.32, true],
  [0.86, 1.32, false],
  [-0.86, -1.32, false],
  [0.86, -1.32, true],
]
const VOUSSOIR_ANGLES = [0.28, 0.56, 0.84, 1.14, 2, 2.3, 2.58, 2.86] as const
const PICKET_ZS = [-0.95, -0.64, -0.32, 0, 0.32, 0.64, 0.95] as const
const STEPS = [0, 1, 2, 3, 4, 5, 6, 7] as const

function BridgePiers({ h, palette }: { h: number; palette: BiomePalette }) {
  const m = P.mt('i2=ir:m=.8,r=.32')
  return P.m(m)`${PIERS.flatMap(([px, pz, hasLamp]) => [
    `b 0.42,0.4,0.56 | ${px},0.2,${pz} | stB:c=#94a3b8 | - | 3`,
    `b 0.42,${h},0.48 | ${px},${h * 0.5},${pz} | stB:c=${palette.curbColor},r=.82 | - | 3`,
    `b 0.48,0.58,0.48 | ${px},${h + 0.32},${pz} | st82:c=#64748b | - | 1`,
    `b 0.54,0.08,0.54 | ${px},${h + 0.64},${pz} | pl:c=#94a3b8,r=.78`,
    ...(hasLamp
      ? [
          `b 0.32,0.08,0.32 | ${px},${h + 0.72},${pz} | ir`,
          `b 0.21,0.32,0.21 | ${px},${h + 0.92},${pz} | #fef3c7,e=#f59e0b,ei=1.65,r=.3`,
          ...P.q(
            (sx, sz) => `b 0.032,0.34,0.032 | ${px + sx * 0.12},${h + 0.92},${pz + sz * 0.12} | i2`,
          ),
          `n 0.24,0.18,4 | ${px},${h + 1.16},${pz} | i2 | 0,${Math.PI / 4},0 | 1`,
        ]
      : [
          `c 0.14,0.18,0.12,10 | ${px},${h + 0.74},${pz} | st82:c=#8a96a8`,
          `s 0.17,12,10 | ${px},${h + 0.94},${pz} | st:c=#9aa6ba,r=.8 | - | 1`,
        ]),
  ])}`
}

function BridgeDeckAndArches({
  h,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  h: number
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const mArch = { ...P.getMats().stB, color: palette.curbColor, roughness: 0.84 }
  const m = {
    ...P.mt(`cb=st:c=${palette.curbColor},r=.84 | ir=ir:c=#262438,m=.72,r=.38`),
    dk: { map: cobbleTex, bumpMap: cobbleBump, bumpScale: 0.07, roughness: 0.8 },
  }
  return (
    <>
      {P.SIGNS.map((s) => (
        <mesh key={s} position={[s * 0.92, h - 1.38, 0]} rotation={[0, P.HPI, 0]} castShadow>
          <torusGeometry args={[1.14, 0.14, 8, 20, Math.PI]} />
          <meshStandardMaterial {...mArch} />
        </mesh>
      ))}
      {P.m(m)`
        b 2,0.18,2.75 | 0,${h - 0.08},0 | dk | - | 3
        b 2.18,0.1,2.82 | 0,${h - 0.2},0 | st82:c=#64748b | - | 1
        ${P.sF((s) => [
          ...VOUSSOIR_ANGLES.map(
            (ang) =>
              `b 0.22,0.24,0.24 | ${s * 0.92},${h - 1.38 + Math.sin(ang) * 1.14},${-Math.cos(ang) * 1.14} | st:c=#94a3b8,r=.8 | ${ang - P.HPI},${P.HPI},0 | 1`,
          ),
          `b 0.3,0.32,0.28 | ${s * 0.92},${h - 0.22},0 | st:c=#cbd5e1,r=.76 | 0,${P.HPI},0 | 1`,
          `b 0.16,0.22,2.68 | ${s * 0.96},${h + 0.11},0 | cb | - | 1`,
          `b 0.1,0.06,2.7 | ${s * 0.96},${h + 0.56},0 | ir | - | 1`,
          `b 0.06,0.04,2.66 | ${s * 0.96},${h + 0.34},0 | ir`,
          ...PICKET_ZS.map(
            (pz) =>
              `c 0.018,0.02,0.36,6 | ${s * 0.96},${h + 0.38},${pz} | ir:c=#262438,m=.74,r=.36`,
          ),
        ])}
      `}
    </>
  )
}

function BridgeStairRamps({
  h,
  rampRun,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  h: number
  rampRun: number
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const [rampLen, rampPitch, stepDepth] = [
    Math.hypot(rampRun, h),
    Math.atan2(h, rampRun),
    rampRun / STEPS.length,
  ]
  const m = {
    ...P.mt(
      `rs=stB:c=${palette.curbColor},r=.86 | ck=st:c=#7c8799,r=.84 | ir=ir:c=#262438,m=.74,r=.36`,
    ),
    td: { map: cobbleTex, bumpMap: cobbleBump, bumpScale: 0.06, roughness: 0.82 },
  }
  return P.m(m)`${P.sF((dir) => [
    ...STEPS.flatMap((si) => {
      const [topY, stepZ] = [
        h * ((STEPS.length - si) / (STEPS.length + 0.4)),
        dir * (1.35 + (si + 0.5) * stepDepth),
      ]
      const riserH = Math.max(0.08, topY - 0.092)
      const cheekH = riserH + 0.2
      return [
        `b 1.72,${riserH},${stepDepth - 0.004} | 0,${0.092 + riserH * 0.5},${stepZ} | rs | - | 3`,
        `b 1.76,0.056,${stepDepth + 0.03} | 0,${topY + 0.028},${stepZ + dir * 0.015} | td | - | 3`,
        ...P.sF((s) => [
          `b 0.16,${cheekH},${stepDepth - 0.004} | ${s * 0.95},${0.092 + cheekH * 0.5},${stepZ} | ck | - | 1`,
          ...(si % 2 === 0
            ? [`c 0.018,0.02,0.36,6 | ${s * 0.95},${topY + 0.34},${stepZ} | ir`]
            : []),
        ]),
      ]
    }),
    ...P.sF((s) => [
      `b 0.08,0.055,${rampLen + 0.06} | ${s * 0.95},${h * 0.5 + 0.52},${dir * 2.55} | ir | ${dir * rampPitch},0,0 | 1`,
      `b 0.3,0.6,0.3 | ${s * 0.95},0.3,${dir * 3.74} | st82:c=#8a96a8 | - | 1`,
      `b 0.34,0.07,0.34 | ${s * 0.95},0.63,${dir * 3.74} | pl`,
    ]),
  ])}`
}

function OverpassViaductBridgeImpl({
  ov,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  ov: OverpassDef
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const h = ov.height
  return (
    <group position={[ov.x, 0, ov.z]} rotation={[0, ov.axis === 'ns' ? 0 : P.HPI, 0]}>
      <BridgePiers h={h} palette={palette} />
      <BridgeDeckAndArches h={h} cobbleTex={cobbleTex} cobbleBump={cobbleBump} palette={palette} />
      <BridgeStairRamps
        h={h}
        rampRun={2.4}
        cobbleTex={cobbleTex}
        cobbleBump={cobbleBump}
        palette={palette}
      />
      <pointLight
        position={[0, h + 1.4, 0]}
        color="#ffd28a"
        intensity={12}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
}

export const OverpassViaductBridge = memo(OverpassViaductBridgeImpl)
