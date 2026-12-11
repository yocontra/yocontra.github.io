import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { TowerBodyProps } from './TowerBases.tsx'

export function SniperTowerBody({ level, branch, animRefs }: TowerBodyProps) {
  const a = getSharedModelAssets()
  const [isRapid, isCripple] = [branch === 'rapid_shot', branch === 'heavy_cripple']
  const barrelLen = isRapid ? 1.15 + (level - 3) * 0.16 : 1.45 + (level - 1) * 0.14
  const flashZ = (isRapid ? 0.88 : 0.96) + barrelLen * 0.52
  const shdCol = isCripple ? '#cbd5e1' : (isRapid && '#d97706') || '#64748b'
  const m = P.mt(
    `w84=wd:r=.84 | rf=slate:c=${isCripple ? '#475569' : '#64748b'},r=.72 | shd=mt:c=${shdCol},m=.82,r=.28`,
  )
  return (
    <group>
      {P.m(m)`
        c 0.82,0.94,0.48,8 | 0,0.24,0 | stB:b=.06,r=.86 | - | 3
        ${P.q((sx, sz) => `b 0.14,1.4,0.14 | ${sx * 0.48},1.1,${sz * 0.48} | w84 | - | 1`)}
        c 0.84,0.88,0.16,8 | 0,1.84,0 | wd:r=.8 | - | 3
        t 0.76,0.034,8,20 | 0,2.1,0 | br:r=.3,m=.78 | ${P.HPI},0,0
        ${P.rN(8, (_, __, c, s) => `c 0.02,0.022,0.24,6 | ${c * 0.76},1.98,${s * 0.76} | ir`)}
        b 0.035,0.035,0.26 | 0.54,1.72,0.54 | ir | 0,${Math.PI / 4},0
        g ${a.victorianLanternGeom} | 0.64,1.6,0.64 | #fef08a,e=#f59e0b,ei=2 | - | - | 0.56
      `}
      <group ref={animRefs.turretRef} position={[0, 2.22, 0]}>
        {P.m(m)`
          c 0.24,0.34,0.36,10 | 0,-0.1,0 | mt:c=#475569,m=.72,r=.34 | - | 1
          ${level >= 2 && P.s((s) => `c 0.034,0.04,0.86,6 | ${s * 0.44},0.32,-0.34 | ir | - | 1`)}
          ${level >= 2 && `n 0.92,0.68,4 | 0,1.02,-0.1 | rf | 0,${Math.PI / 4},0 | 1`}
          ${level >= 2 && 'b 0.74,0.42,0.07 | 0,0.12,0.3 | shd | - | 1'}
        `}
        <group ref={animRefs.recoilBarrelRef}>
          {P.x`b 0.28,0.24,0.72 | 0,0.1,0.02 | wd:r=.78 | - | 1`}
          {isRapid ? (
            <group ref={animRefs.spinARef} position={[0, 0.12, 0.88]}>
              {P.x`
                ${P.rN(4, (_, __, c, s) => `c 0.045,0.05,${barrelLen},8 | ${c * 0.11},${s * 0.11},0 | #e2e8f0,r=.2,m=.88 | ${P.HPI},0,0 | 1`)}
                c 0.19,0.19,0.08,12 | 0,0,0.28 | #d4af37,r=.24,m=.84 | ${P.HPI},0,0
              `}
            </group>
          ) : (
            P.x`
              c ${isCripple ? 0.085 : 0.058},${isCripple ? 0.12 : 0.08},${barrelLen},10 | 0,0.14,0.96 | mt:c=#e2e8f0,m=.86,r=.2 | ${P.HPI},0,0 | 1
              c 0.065,0.055,0.64,10 | 0,0.34,0.24 | br | ${P.HPI},0,0 | 1
              bs 0.06,8,8 | 0,0.34,0.58 | ${isCripple ? '#f87171' : '#38bdf8'}
            `
          )}
          <mesh
            ref={animRefs.muzzleFlashRef}
            position={[0, isRapid ? 0.12 : 0.14, flashZ]}
            visible={false}
          >
            <octahedronGeometry args={[0.32, 0]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.95} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export const AlchTowerBody = memo(function AlchTowerBodyImpl({
  level,
  branch,
  animRefs,
}: TowerBodyProps) {
  const a = getSharedModelAssets()
  const cScale = 1.18 + (level - 1) * 0.06
  const isWar = branch === 'war_brew'
  const [bellyR, rimY, turretY] = [0.52 * cScale, 0.34 + 0.68 * cScale, 0.34 + 0.78 * cScale]
  const [archR, flaskR] = [bellyR + 0.15, Math.max(0.84, bellyR + 0.2)]
  const m = P.mt(
    `flk=${isWar ? '#fde047' : '#4ade80'},e=${isWar ? '#eab308' : '#10b981'},ei=1.6,op=.88 | nk=#d4af37,r=.26,m=.82 | brl=${isWar ? 'br:c=#f5d076' : 'mt:c=#14b8a6'},m=.76,r=.3`,
  )
  return (
    <group>
      {P.m(m)`
        c 0.98,1.08,0.28,12 | 0,0.14,0 | stB:r=.86 | - | 3
        ${P.rN(3, (_, __, c, s) => `c 0.045,0.065,0.22,6 | ${c * 0.34 * cScale},0.34,${s * 0.34 * cScale} | ir | - | 1`)}
        ${P.s((s) => `c 0.042,0.05,${rimY - 0.28},8 | ${s * archR},${0.28 + (rimY - 0.28) * 0.5},0 | ir | - | 1`)}
        t ${bellyR + 0.035},0.038,8,22 | 0,${0.34 + 0.38 * cScale},0 | br:r=.26,m=.82 | ${P.HPI},0,0
        c ${0.37 * cScale},${0.37 * cScale},0.07,16 | 0,${0.34 + 0.65 * cScale},0 | ${isWar ? '#bef264' : '#34d399'},e=${isWar ? '#84cc16' : '#10b981'},ei=2.1
        ${P.rF(
          3,
          (_, __, c, s) => [
            `c 0.14,0.16,0.04,10 | ${c * flaskR},0.3,${s * flaskR} | wd:r=.84`,
            `s 0.14,10,10 | ${c * flaskR},0.45,${s * flaskR} | flk | - | 1`,
            `c 0.048,0.058,0.14,8 | ${c * flaskR},0.61,${s * flaskR} | nk`,
          ],
          Math.PI / 6,
        )}
        g ${a.cauldronGeom} | 0,0.34,0 | ir:c=${isWar ? '#b45309' : '#384152'},m=.76,r=.32 | - | 1 | ${cScale}
      `}
      <mesh position={[0, rimY, 0]} castShadow>
        <torusGeometry args={[archR, 0.042, 8, 22, Math.PI]} />
        <meshStandardMaterial {...P.getMats().ir} />
      </mesh>
      <group ref={animRefs.turretRef} position={[0, turretY, 0]}>
        <group ref={animRefs.recoilBarrelRef}>
          {P.m(
            m,
          )`g ${a.cannonBarrelGeom} | 0,0.12,0.36 | brl | ${P.HPI - 0.42},0,0 | 1 | 0.82,${0.78 + (level - 1) * 0.06},0.82`}
        </group>
      </group>
      {level >= 3 ? (
        <group ref={animRefs.spinBRef} position={[0, rimY + archR + 0.18, 0]}>
          {P.x`${P.rN(3, (_, __, c, s) => `o ${0.12 + (level - 3) * 0.022},0 | ${c * 0.56},0,${s * 0.56} | ${isWar ? '#fef08a' : '#86efac'},e=${isWar ? '#a3e635' : '#10b981'},ei=2.2`)}`}
        </group>
      ) : null}
    </group>
  )
})
