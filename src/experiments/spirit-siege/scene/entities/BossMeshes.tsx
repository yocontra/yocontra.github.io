import { memo } from 'react'
import { P } from '../partBuilders.tsx'
import type { GhostMeshProps } from './ghostMotion.ts'

const DREAD_RIBS = [
  [-0.85, 0.895],
  [0, 1.005],
  [0.85, 0.895],
] as const

export const DreadnoughtGhostMesh = memo(function DreadnoughtGhostMeshImpl({
  isHitFlash,
  hpRatio,
  rigRefs,
}: GhostMeshProps) {
  let hullColor = '#991b1b'
  if (isHitFlash) {
    hullColor = '#ffffff'
  } else if (hpRatio < 0.45) {
    hullColor = '#ef4444'
  }
  const m = P.mt('b26=br:r=.26,m=.82 | b22=br:r=.22,m=.86 | prop=#fbbf24,m=.85,r=.22')
  return (
    <group>
      {P.m(m)`
        s 1.05,18,14 | 0,1.85,0 | mantle:c=${hullColor},e=#7f1d1d,ei=.55,m=.52,r=.38 | - | 1 | 0.92,0.82,1.75
        ${DREAD_RIBS.map(([rz, k]) => `t 1,0.068,8,24 | 0,1.85,${rz} | b26 | - | - | ${0.97 * k},${0.868 * k},1`)}
        ${P.sF((s) => [
          `b 0.07,0.34,1.1 | ${s * 0.36},1.04,0 | #b45309,m=.82,r=.28`,
          `b 0.62,0.08,0.92 | ${s * 1.02},1.85,0.65 | mt:c=#7f1d1d,m=.7,r=.35 | - | 1`,
        ])}
        b 0.88,0.56,1.65 | 0,0.78,0 | mt:c=#334155,m=.78,r=.34 | - | 1
        ${[-0.45, 0, 0.45].flatMap((wz) => P.s((s) => `bb 0.04,0.2,0.24 | ${s * 0.46},0.82,${wz} | #fef08a`))}
        n 0.42,0.62,8 | 0,1.85,-1.96 | #d4af37,m=.88,r=.2 | ${-P.HPI},0,0 | 1
        c 0.14,0.24,0.24,10 | 0,1.85,1.84 | b22 | ${P.HPI},0,0 | 1
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 1.85, 1.96]}>
        {P.m(m)`
          b 1.35,0.14,0.08 | - | prop
          b 1.35,0.14,0.08 | - | prop | 0,0,${P.HPI}
        `}
      </group>
    </group>
  )
})
