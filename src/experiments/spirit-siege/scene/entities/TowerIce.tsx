import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { TowerBodyProps } from './TowerBases.tsx'

const CLOCK_FACES = [
  ['f', [0, 1.04, 0.67] as const, 0],
  ['b', [0, 1.04, -0.67] as const, Math.PI],
  ['r', [0.67, 1.04, 0] as const, P.HPI],
  ['l', [-0.67, 1.04, 0] as const, -P.HPI],
] as const

function IceWindmillTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const a = getSharedModelAssets()
  const bladeCount = level >= 4 ? 6 : 4
  const bl = `#bae6fd,e=#38bdf8,ei=${0.9 + (level - 3) * 0.4},op=.92`
  return (
    <group>
      {P.x`
        c 0.56,0.8,1.9,10 | 0,1.28,0 | stB:b=.06,r=.82 | - | 3
        c 0.86,0.78,0.14,10 | 0,1.18,0 | wd | - | 1
        t 0.84,0.035,6,16 | 0,1.4,0 | wd | ${P.HPI},0,0
        ${level >= 5 && P.rN(6, (_, __, c, s) => `c 0.04,0.04,0.58,8 | ${c * 0.78},1.48,${s * 0.78} | #e0f2fe,e=#22d3ee,ei=1.9`)}
        g ${a.cupolaRoofGeom} | 0,2.2,0 | slate:c=#38bdf8,r=.48,m=.32 | - | 1 | 1.25,1.2,1.25
      `}
      <group ref={animRefs.turretRef} position={[0, 1.88, 0]}>
        {P.x`c 0.09,0.11,0.64,10 | 0,0,0.68 | wd | ${P.HPI},0,0`}
        <group ref={animRefs.spinARef} position={[0, 0, 0.98]}>
          {P.x`c 0.15,0.15,0.26,10 | - | #cbd5e1,r=.3,m=.7 | ${P.HPI},0,0`}
          {Array.from({ length: bladeCount }, (_, k) => k).map((k) => (
            <group key={`bl-${k}`} rotation={[0, 0, (k * Math.PI * 2) / bladeCount]}>
              {P.x`
                b 0.075,1.18,0.055 | 0,0.62,0 | wd | - | 1
                b 0.26,0.9,0.03 | 0.14,0.68,0.02 | ${bl}
              `}
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

function IceClockTower({ level, animRefs }: Omit<TowerBodyProps, 'branch'>) {
  const a = getSharedModelAssets()
  const roofH = 1.2 + (level >= 4 ? 0.55 : 0)
  const roofTipY = 1.14 + roofH
  const m = P.mt(
    `lw=stB:b=.06,c=${level >= 3 ? '#bae6fd' : '#e2e8f0'},r=.8 | pl=${level >= 3 ? 'st:c=#bae6fd' : 'wd:c=#ffffff'},r=.74 | rf=slate:c=${level >= 3 ? '#38bdf8' : '#7a87a8'},r=.62,m=.18 | ic=#e0f2fe,e=#38bdf8,ei=1.2,r=.2 | bell=br:c=${level >= 3 ? '#93c5fd' : '#f5d076'},e=${level >= 3 ? '#38bdf8' : '#0284c7'},ei=${level >= 3 ? 1.4 : 0.38}`,
  )
  return (
    <group>
      {level >= 2 ? (
        <group>
          {P.m(m)`
            b 1.32,1.26,1.32 | 0,0.94,0 | lw | - | 3
            ${P.q((sx, sz) => `b 0.14,1.28,0.14 | ${sx * 0.65},0.94,${sz * 0.65} | #94a3b8 | - | 1`)}
          `}
          <group ref={animRefs.clockHandsRef}>
            {CLOCK_FACES.map(([id, pos, rotY]) => (
              <group key={id} position={pos} rotation={[0, rotY, 0]}>
                {P.x`
                  ci 0.42,22 | - | clock:e=#bae6fd,ei=.45 | 0,0,0
                  t 0.42,0.048,8,22 | - | #fbbf24,r=.24,m=.84
                  bb 0.04,0.3,0.02 | 0,0,0.02 | #0f172a
                  bb 0.055,0.2,0.02 | 0,0,0.03 | #1e293b
                `}
              </group>
            ))}
          </group>
        </group>
      ) : null}
      <group position={[0, level >= 2 ? 1.56 : 0.34, 0]}>
        {P.m(m)`
          ${P.q((sx, sz) => `b 0.16,1.16,0.16 | ${sx * 0.52},0.56,${sz * 0.52} | pl | - | 1`)}
          b 1.22,0.15,0.2 | 0,1.08,0 | wd | - | 1
          n 1.18,${roofH},4 | 0,${1.14 + roofH * 0.5},0 | rf | 0,${Math.PI / 4},0 | 1
          c 0.02,0.04,0.44,6 | 0,${roofTipY + 0.18},0 | ir
          b 0.24,0.036,0.036 | 0,${roofTipY + 0.24},0 | ir
          ${P.q((sx, sz) => `n 0.06,0.3,5 | ${sx * 0.76},0.99,${sz * 0.76} | ic | ${Math.PI},0,0`)}
          ${level >= 4 && P.sF((s) => [`c 0.18,0.24,0.9,8 | ${s * 0.86},0.15,0 | st:c=#bae6fd,r=.45 | - | 1`, `n 0.26,0.64,8 | ${s * 0.86},0.88,0 | #e0f2fe,e=#38bdf8,ei=1.1 | - | 1`])}
        `}
        <group ref={animRefs.swingBellRef} position={[0, 1.02, 0]}>
          {P.m(m)`
            g ${a.churchBellGeom} | 0,-0.68,0 | bell | - | 1 | 1.06
            s 0.11,10,10 | 0,-0.72,0 | #e0f2fe,e=#38bdf8,ei=2
          `}
        </group>
        {level >= 5 ? (
          <group ref={animRefs.spinBRef} position={[0, roofTipY + 0.56, 0]}>
            {P.x`${P.rN(3, (k) => `b 0.96,0.1,0.1 | - | #f0f9ff,e=#38bdf8,ei=2.2 | 0,${(k * Math.PI) / 3},0`)}`}
          </group>
        ) : null}
      </group>
    </group>
  )
}

export const IceTowerBody = memo(function IceTowerBodyImpl({
  level,
  branch,
  animRefs,
}: TowerBodyProps) {
  return (
    <group>
      {P.x`
        b 1.66,0.32,1.66 | 0,0.16,0 | stB:b=.06,r=.86 | - | 3
        b 1.7,0.06,1.7 | 0,0.34,0 | #e0f2fe,r=.42
      `}
      {branch === 'weak_ice' ? (
        <IceWindmillTower level={level} animRefs={animRefs} />
      ) : (
        <IceClockTower level={level} animRefs={animRefs} />
      )}
    </group>
  )
})
