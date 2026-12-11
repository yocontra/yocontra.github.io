import type { RefObject } from 'react'
import type { Group } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

export function GothicCathedralLandmark({ y }: { y: number }) {
  const a = getSharedModelAssets()
  return (
    <group position={[-25, y + 0.1, -34]} rotation={[0, 0.42, 0]} scale={1.55}>
      {P.x`
        b 3.7,1.6,2.9 | 0,-0.8,0 | st:c=#242033,r=.94
        b 3.4,0.5,2.6 | 0,0.25,0 | st:c=#302b42,r=.9
        b 2.5,2.4,1.9 | 0,1.65,0 | st:c=#3a344f,r=.88
        c 0.08,0.2,1.5,8 | 0,4.35,-0.15 | slate:r=.78
        n 0.14,0.9,6 | 0,5.2,-0.15 | ir:c=#ffffff,m=.7,r=.35
        ${P.sF((s) => [
          `b 0.32,2.1,0.36 | ${s * 1.42},1.2,-0.62 | st:c=#332e47,r=.9`,
          `b 0.62,0.16,0.2 | ${s * 1.18},2.12,-0.62 | #453e5c,r=.88 | 0,0,${s * 0.55}`,
          `b 0.92,4.6,0.92 | ${s * 1.08},2.3,0.12 | st:c=#38324d,r=.88`,
          `b 1.04,0.18,1.04 | ${s * 1.08},4.65,0.12 | pl:c=#6b6385,r=.82`,
          `c 0.02,0.035,0.56,6 | ${s * 1.08},7.38,0.12 | br:r=.3,m=.8`,
          `bb 0.24,0.68,0.05 | ${s * 1.08},3.85,0.6 | #fef08a`,
          P.t`g ${a.victorianSpireGeom} | ${s * 1.08},4.72,0.12 | slate:r=.78 | - | - | 0.62,1.05,0.62`,
        ])}
        t 0.42,0.055,6,16 | 0,2.25,1 | #181624,r=.6
        bb 0.56,1.1,0.06 | 0,1.05,0.96 | #f59e0b
        c 0.42,0.42,0.06,16 | 0,2.25,0.96 | #fde047 | ${P.HPI},0,0
        g ${a.cryptPedimentGeom} | 0,2.82,0 | slate:r=.82 | - | - | 1.45,1.5,1.15
      `}
    </group>
  )
}

export function HilltopWindmillLandmark({
  y,
  farMillRef,
}: {
  y: number
  farMillRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  return (
    <group position={[26, y + 0.1, -32]} rotation={[0, -0.48, 0]} scale={1.38}>
      {P.x`
        c 1.52,1.75,1.5,12 | 0,-0.75,0 | st:c=#2a2538,r=.94
        c 0.82,1.38,4.6,12 | 0,2.3,0 | st:c=#413b52,r=.88
        c 1.42,1.32,0.18,12 | 0,2.55,0 | wd:c=#4a3121,r=.86
        t 1.38,0.04,6,16 | 0,2.9,0 | #181624,m=.7,r=.4 | ${P.HPI},0,0
        c 0.05,0.075,4.95,6 | 0,2.35,-1.78 | wd:r=.88 | 0.56,0,0
        bb 0.34,0.5,0.06 | 0,1.7,1.18 | #fbbf24
        b 0.42,0.78,0.08 | 0,0.72,1.32 | wd:c=#3b2214,r=.88
        g ${a.cupolaRoofGeom} | 0,4.58,0 | slate:r=.78 | - | - | 1.72
      `}
      <group ref={farMillRef} position={[0, 4.15, 0.98]}>
        {P.x`c 0.2,0.24,0.36,10 | - | #2c2538,m=.5,r=.45 | ${P.HPI},0,0`}
        {[0, P.HPI, Math.PI, 3 * P.HPI].map((ang) => (
          <group key={`wms-${ang}`} rotation={[0, 0, ang]}>
            {P.x`
              b 0.1,2.75,0.08 | 0,1.45,0 | wd:c=#452b1a,r=.86
              b 0.46,2.15,0.025 | 0.28,1.62,-0.02 | velvet:c=#b8c4d4,r=.92,op=.88
              ${[0.72, 1.28, 1.84, 2.4].map((ry) => `b 0.56,0.045,0.04 | 0.24,${ry},0.01 | wd:c=#54321c,r=.86`)}
            `}
          </group>
        ))}
      </group>
    </group>
  )
}

export function ClocktowerKeepLandmark({ y }: { y: number }) {
  const a = getSharedModelAssets()
  const clk = {
    map: a.clockFaceTex,
    emissive: '#fef08a',
    emissiveMap: a.clockFaceTex,
    emissiveIntensity: 1.1,
  }
  return (
    <group position={[-35, y + 0.1, -14]} rotation={[0, 1.1, 0]} scale={1.45}>
      {P.m({ clk })`
        b 2.35,1.7,2.35 | 0,-0.85,0 | st:c=#262336,r=.94
        b 1.95,5.4,1.95 | 0,2.7,0 | st:c=#38344b,r=.88
        b 2.28,0.36,2.28 | 0,5.42,0 | st:c=#4e4966,r=.84
        ${[-0.95, 0, 0.95].flatMap((mx) =>
          [-0.95, 0, 0.95].flatMap((mz) =>
            mx || mz ? [`b 0.36,0.36,0.36 | ${mx},5.76,${mz} | st:c=#585273,r=.84`] : [],
          ),
        )}
        c 0.48,0.42,1.5,8 | 0.98,5.25,0.98 | st:c=#45405c,r=.86
        c 0.58,0.58,0.08,20 | 0,4.18,1 | clk | ${P.HPI},0,0
        t 0.58,0.06,8,20 | 0,4.18,1.04 | br:r=.3,m=.8
        g ${a.victorianSpireGeom} | 0.98,6,0.98 | slate:r=.78 | - | - | 0.58,0.72,0.58
      `}
    </group>
  )
}
