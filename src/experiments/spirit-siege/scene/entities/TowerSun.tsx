import { memo } from 'react'
import type { TowerBranch } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { TowerBodyProps } from './TowerBases.tsx'

function SunLanternSpire({
  level,
  branch,
  spinARef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  spinARef: TowerBodyProps['animRefs']['spinARef']
}) {
  const a = getSharedModelAssets()
  const [capY, spireScaleY] = [1.05 + (level - 1) * 0.1, 0.64 + (level - 1) * 0.06]
  const spireTipY = 0.06 + 2.34 * spireScaleY
  const isTeam = branch === 'team_light'
  const rfCol = branch === 'mega_blast' ? '#b45309' : (isTeam && '#f5d076') || '#7b82a8'
  const rf = isTeam ? `br:c=${rfCol},m=.72,r=.3,b=.04` : `slate:c=${rfCol},m=.2,r=.68,b=.04`
  return (
    <group position={[0, capY, 0]}>
      {P.x`
        c 0.74,0.64,0.14,8 | - | ${isTeam ? 'br' : 'ir'}:c=#ffffff,m=.78,r=.34 | - | 1
        g ${a.victorianSpireGeom} | 0,0.06,0 | ${rf} | - | 1 | 0.76,${spireScaleY},0.76
        ${isTeam && `t 0.34,0.042,8,20 | 0,${spireTipY + 0.34},0 | br:e=#eab308,ei=1.2,r=1`}
        ${isTeam && `s 0.15,12,12 | 0,${spireTipY + 0.34},0 | #dcfce7,e=#34d399,ei=2.5`}
      `}
      {branch === 'mega_blast' && level >= 4 ? (
        <group position={[0, spireTipY + 0.22, 0]} rotation={[P.HPI, 0, 0]}>
          <group ref={spinARef}>
            {P.x`
              t 0.42,0.032,8,20 | - | br
              ${P.rN(8, (_, ang, c, s) => `n 0.07,0.32,4 | ${c * 0.56},${s * 0.56},0 | #fde047,e=#f59e0b,ei=2.2 | 0,0,${ang - P.HPI}`)}
            `}
          </group>
        </group>
      ) : null}
    </group>
  )
}

export const SunTowerBody = memo(function SunTowerBodyImpl({
  level,
  branch,
  animRefs,
}: TowerBodyProps) {
  const a = getSharedModelAssets()
  const isTeam = branch === 'team_light'
  let nozzleCount = 8
  if (branch === 'mega_blast') {
    nozzleCount = level >= 5 ? 16 : 12
  }
  const [pillarCount, colH] = [isTeam && level < 5 ? 4 : 6, 1.05 + (level - 1) * 0.1]
  const cl = isTeam ? 'pl:c=#e5dfed,m=.1,r=.55' : 'ir:c=#2a2840,m=.76,r=.34'
  const m = P.mt(
    `b2=stB:c=${isTeam ? '#e5dfed' : '#94a3b8'},r=.82 | fl=#fef08a,e=#f59e0b,ei=2.3 | ln=#fef08a,e=#f59e0b,ei=2.1`,
  )
  const lanternPis = level >= 2 ? [0, 2, 4].filter((pi) => pi < pillarCount) : []
  return (
    <group>
      {P.m(m)`
        c 0.96,1.08,0.28,8 | 0,0.14,0 | moss:b=.06,r=.88 | - | 3
        c 0.78,0.88,0.2,8 | 0,0.36,0 | b2 | - | 3
        c 0.46,0.62,0.48,8 | 0,0.66,0 | st82:c=${isTeam ? '#d8d2e0' : '#475569'} | - | 3
        ${P.rF(4, (_, __, c, s) => [`c 0.085,0.07,0.04,8 | ${c * 0.9},0.3,${s * 0.9} | ir`, `c 0.048,0.056,0.24,8 | ${c * 0.9},0.44,${s * 0.9} | bn | - | 1`, P.t`g ${a.flameGeom} | ${c * 0.9},0.57,${s * 0.9} | fl | - | - | 0.34`], Math.PI / 4)}
        c 0.68,0.56,0.16,8 | 0,0.92,0 | ir:c=#262438,m=.72,r=.34 | - | 1
        t 0.56,0.052,8,24 | 0,1.36,0 | br | ${P.HPI},0,0 | 1
        ${P.rN(nozzleCount, (_, ang, c, s) => `c 0.048,0.072,0.22,8 | ${c * 0.64},1.36,${s * 0.64} | br | 0,${-ang},${-P.HPI} | 1`)}
        ${P.rN(nozzleCount, (_, __, c, s) => `bs 0.045,8,8 | ${c * 0.76},1.36,${s * 0.76} | ${isTeam ? '#a7f3d0' : '#fef08a'}`)}
      `}
      <group position={[0, 0.94, 0]}>
        {P.m(m)`
          ${P.rN(pillarCount, (_, __, c, s) => `c 0.044,0.056,${colH},8 | ${c * 0.48},${colH * 0.5},${s * 0.48} | ${cl} | - | 1`)}
          ${lanternPis.flatMap((pi) => {
            const ang = (pi * Math.PI * 2) / pillarCount
            return [
              `b 0.24,0.03,0.03 | ${Math.cos(ang) * 0.6},${colH * 0.82 + 0.1},${Math.sin(ang) * 0.6} | ir | 0,${-ang},0`,
              P.t`g ${a.victorianLanternGeom} | ${Math.cos(ang) * 0.72},${colH * 0.82},${Math.sin(ang) * 0.72} | ln | - | - | 0.5`,
            ]
          })}
          c 0.35,0.38,0.88,12 | 0,0.54,0 | ${isTeam ? '#a7f3d0' : '#fef08a'},e=${isTeam ? '#34d399' : '#f59e0b'},ei=1.25,op=.34,dw
        `}
        <group ref={animRefs.spinBRef} position={[0, 0.56, 0]}>
          {P.x`
            o ${0.24 + (level - 1) * 0.024},0 | - | #ffffff,e=${isTeam ? '#34d399' : '#fbbf24'},ei=2.6
            t 0.34,0.026,8,22 | - | br | 0.55,0,0
            t 0.29,0.022,8,22 | - | br | -0.6,${P.HPI},0
          `}
        </group>
        <SunLanternSpire level={level} branch={branch} spinARef={animRefs.spinARef} />
      </group>
    </group>
  )
})
