import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { TowerBodyProps } from './TowerBases.tsx'

function ZapObservatoryTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const a = getSharedModelAssets()
  const m = P.mt('cp=#b45309,r=.24,m=.84 | tb=#f472b6,e=#db2777,ei=1.9')
  return (
    <group>
      {P.m(m)`
        c 0.76,0.84,0.98,16 | 0,0.72,0 | stB:c=#94a3b8,r=.72 | - | 3
        ${P.sF((s) => [
          `b 0.22,0.08,0.12 | ${s * 0.76},0.84,0 | br`,
          `c 0.16,0.16,0.76,12 | ${s * 0.9},0.72,0 | tb | - | 1`,
          `c 0.19,0.19,0.08,12 | ${s * 0.9},1.12,0 | cp`,
          `c 0.19,0.19,0.08,12 | ${s * 0.9},0.32,0 | cp`,
        ])}
      `}
      <group ref={animRefs.turretRef} position={[0, 1.24, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.74, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial {...P.metalMat(a.metalTex, '#c98528', 0.72, 0.34)} />
        </mesh>
        <group ref={animRefs.recoilBarrelRef} position={[0, 0.28, 0.2]}>
          {P.x`
            g ${a.cannonBarrelGeom} | 0,0,0.62 | #f59e0b,r=.18,m=.88 | ${P.HPI},0,0 | 1 | 0.82,${1.15 + (level - 3) * 0.16},0.82
            s 0.18,12,12 | 0,0,${1.25 + (level - 3) * 0.18} | #fbcfe8,e=#ec4899,ei=2.6
            ${level >= 4 && 't 0.32,0.048,8,18 | 0,0,0.88 | #f472b6,e=#db2777,ei=2.1'}
          `}
        </group>
        {level >= 5 ? (
          <group ref={animRefs.spinBRef} position={[0, 0.48, 0]}>
            {P.x`t 0.98,0.055,8,24 | - | #f472b6,e=#a855f7,ei=2.2 | 0.5,0,0`}
          </group>
        ) : null}
      </group>
    </group>
  )
}

function ZapStormPylon({
  level,
  spinBRef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  spinBRef: TowerBodyProps['animRefs']['spinBRef']
}) {
  const a = getSharedModelAssets()
  const [pylonH, orbSpan] = [1.82 + (level - 3) * 0.3, 0.6 + (level - 3) * 0.12]
  return (
    <group position={[0, 1.35, 0]}>
      {P.x`
        ${P.q((sx, sz) => `c 0.045,0.068,${pylonH},8 | ${sx * 0.32},${pylonH * 0.5},${sz * 0.32} | mt:c=#ffffff,m=.82,r=.28 | ${sz > 0 ? -0.11 : 0.11},0,${sx > 0 ? 0.11 : -0.11} | 1`)}
        ${[0.38, 0.74].map((u) => `t ${0.42 - u * 0.14},0.032,6,16 | 0,${pylonH * u},0 | ir | ${P.HPI},0,0`)}
        g ${a.helixCoilGeom} | 0,0.35,0 | #d97706,r=.18,m=.88 | - | 1 | 0.8,${1.15 + (level - 3) * 0.24},0.8
      `}
      <group ref={spinBRef} position={[0, pylonH + 0.16, 0]}>
        {P.x`
          s ${0.28 + (level - 3) * 0.04},14,14 | - | #f3e8ff,e=#a855f7,ei=2.8
          b ${1.18 + (level - 3) * 0.24},0.075,0.075 | - | #d97706,r=.3,m=.85
          ${P.s((s) => `s 0.14,10,10 | ${s * orbSpan},0,0 | #67e8f9,e=#38bdf8,ei=2.4`)}
        `}
      </group>
    </group>
  )
}

function ZapGeneratorPylon({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const a = getSharedModelAssets()
  const jarXs = level >= 2 ? [-0.72, 0.72] : [-0.72]
  const m = P.mt('jr=#d8b4fe,e=#a855f7,ei=2 | cp=#d97706,r=.24,m=.84 | sk=#f59e0b,r=.26,m=.82')
  return (
    <group>
      {P.m(m)`
        b 1.2,0.94,1.1 | 0,0.7,0 | mt:c=#94a3b8,m=.55,r=.52 | - | 3
        b 1.4,0.12,1.26 | 0,1.24,0 | mt:c=#64748b,m=.72,r=.34 | 0,0,0.1 | 1
        ${jarXs.flatMap((jx) => [`c 0.15,0.15,0.54,12 | ${jx},0.56,0.34 | jr`, `c 0.17,0.17,0.06,10 | ${jx},0.85,0.34 | cp`])}
        c 0.52,0.58,0.16,12 | 0,1.28,0 | ir:c=#334155,m=.78,r=.34 | - | 1
      `}
      {level >= 2 ? (
        <group ref={animRefs.spinARef} position={[0.66, 0.72, -0.18]} rotation={[0, P.HPI, 0]}>
          {P.m(m)`
            t 0.31,0.055,8,16 | - | cp
            b 0.58,0.06,0.05 | - | sk
            b 0.58,0.06,0.05 | - | sk | 0,0,${P.HPI}
          `}
        </group>
      ) : null}
      {level <= 2 ? (
        <group ref={animRefs.turretRef} position={[0, 1.35, 0]}>
          {P.x`
            g ${a.insulatorGeom} | - | porc | - | 1 | 0.92,0.95,0.92
            g ${a.helixCoilGeom} | - | br:c=#e09042 | - | 1
            t 0.26,0.08,10,20 | 0,1.04,0 | #cbd5e1,r=.2,m=.85 | ${P.HPI},0,0
            s 0.2,12,12 | 0,1.18,0 | #f3e8ff,e=#a855f7,ei=2.6
          `}
          <group ref={animRefs.spinBRef} position={[0, 1.18, 0]}>
            {P.x`t 0.38,0.028,8,20 | - | br | 0.55,0,0`}
          </group>
        </group>
      ) : (
        <ZapStormPylon level={level} spinBRef={animRefs.spinBRef} />
      )}
    </group>
  )
}

export const ZapTowerBody = memo(function ZapTowerBodyImpl({
  level,
  branch,
  animRefs,
}: TowerBodyProps) {
  return (
    <group>
      {P.x`b 1.68,0.24,1.68 | 0,0.12,0 | stB:r=.86 | - | 3`}
      {branch === 'boss_beam' ? (
        <ZapObservatoryTower level={level} animRefs={animRefs} />
      ) : (
        <ZapGeneratorPylon level={level} animRefs={animRefs} />
      )}
    </group>
  )
})
