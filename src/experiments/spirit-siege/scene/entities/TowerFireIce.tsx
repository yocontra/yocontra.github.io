import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { SpokedCannonWheel, type TowerBodyProps } from './TowerBases.tsx'

const FIRE_WHEELS = P.SIGNS.flatMap((sx) => [
  [sx * 0.48, 0.286, 0.26, 0.25] as const,
  [sx * 0.48, 0.256, -0.36, 0.22] as const,
])

function FireCoinKettleTurret({
  level,
  spinARef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  spinARef: TowerBodyProps['animRefs']['spinARef']
}) {
  const a = getSharedModelAssets()
  const ks = 1 + (level - 3) * 0.12
  return (
    <group>
      {P.x`
        c ${0.33 * ks},${0.33 * ks},0.07,14 | 0,${-0.18 + 0.65 * ks},-0.16 | #fef08a,e=#eab308,ei=2.3
        g ${a.cauldronGeom} | 0,-0.18,-0.16 | mt:c=#475569,m=.8,r=.28 | - | 1 | ${ks}
        g ${a.cannonBarrelGeom} | 0,0.16,0.54 | br | ${P.HPI - 0.1},0,0 | 1 | 1.15,0.85,1.15
        ${level >= 4 && P.s((s) => P.t`g ${a.cannonBarrelGeom} | ${s * 0.36},0.18,0.42 | #facc15,r=.18,m=.88 | ${P.HPI - 0.1},0,0 | 1 | 0.58,0.72,0.58`)}
      `}
      {level >= 5 ? (
        <group ref={spinARef} position={[0, 0.86, -0.16]}>
          {P.x`t 0.46,0.06,8,20 | - | #fde047,e=#f59e0b,ei=2.1`}
        </group>
      ) : null}
    </group>
  )
}

function FireStandardCannonTurret({
  level,
  muzzleFlashRef,
}: {
  level: 1 | 2 | 3 | 4 | 5
  muzzleFlashRef: TowerBodyProps['animRefs']['muzzleFlashRef']
}) {
  const a = getSharedModelAssets()
  const scaleY = level === 1 ? 1.05 : 1.08 + (level - 2) * 0.08
  const [tilt, baseY, baseZ] = level === 1 ? [0.14, 0.08, 0.24] : [0.12, 0.1, 0.28]
  const [mY, mZ] = [baseY + 0.56 * scaleY * Math.sin(tilt), baseZ + 0.56 * scaleY * Math.cos(tilt)]
  const [barrelXs, bW] = [level === 1 ? [0] : [-0.2, 0.2], level === 1 ? 1.05 : 0.92]
  const m = P.mt(
    `met=mt:c=#ffffff,m=.8,r=.3 | sh=mt:c=#7f1d1d,m=.76,r=.34 | brl=mt:c=${level >= 3 ? '#992424' : '#4a5568'},m=.62,r=.42 | hrn=#fbbf24,r=.24,m=.84 | orb=#fb923c,e=#ef4444,ei=2.2 | wng=#ef4444,e=#f97316,ei=1.6,m=.55 | lan=#fef08a,e=#fb923c,ei=2.1`,
  )
  return (
    <group>
      {P.m(m)`
        ${barrelXs.flatMap((bxPos) => [
          P.t`g ${a.cannonBarrelGeom} | ${bxPos},${baseY},${baseZ} | brl | ${P.HPI - tilt},0,0 | 1 | ${bW},${scaleY},${bW}`,
          `t ${level === 1 ? 0.2 : 0.175},0.036,8,16 | ${bxPos},${mY},${mZ} | br | ${-tilt},0,0`,
          `bs ${level === 1 ? 0.11 : 0.095},10,10 | ${bxPos},${mY},${mZ - 0.02} | #fef08a`,
        ])}
        g ${a.victorianLanternGeom} | 0,${level >= 3 ? 0.56 : 0.42},${level >= 3 ? -0.34 : -0.06} | lan | - | - | 0.58
        ${level >= 3 && 'b 0.68,0.48,0.54 | 0,0.18,-0.36 | sh | - | 1'}
        ${level >= 3 && P.s((s) => `n 0.1,0.46,6 | ${s * 0.26},0.56,0.15 | hrn | -0.4,0,${-s * 0.35}`)}
        ${level >= 4 && P.sF((s) => [`c 0.09,0.13,0.7,10 | ${s * 0.28},0.72,-0.4 | met | - | 1`, `s 0.13,8,8 | ${s * 0.28},1.1,-0.4 | orb`])}
        ${level >= 5 && P.s((s) => `b 0.76,0.08,0.5 | ${s * 0.66},0.54,-0.15 | wng | 0.2,${-s * 0.3},${-s * 0.65}`)}
      `}
      <mesh ref={muzzleFlashRef} position={[0, mY + 0.02, mZ + 0.22]} visible={false}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.92} />
      </mesh>
    </group>
  )
}

export const FireTowerBody = memo(function FireTowerBodyImpl({
  level,
  branch,
  animRefs,
}: TowerBodyProps) {
  const a = getSharedModelAssets()
  const isCoin = branch === 'coin_flame'
  const shdCol = isCoin ? '#eab308' : (branch === 'big_flame' && '#991b1b') || '#94a3b8'
  const m = P.mt(
    `met=mt:c=#ffffff,m=.82,r=.32 | rng=${isCoin ? 'br' : 'ir'}:c=${isCoin ? '#f5d076' : '#334155'},m=.8,r=.3 | w78=wd:r=.78 | gld=#fde047,e=#eab308,ei=1.6,m=.65 | ht=#f97316,e=#ea580c,ei=1.3 | shd=mt:c=${shdCol},m=.78,r=.34 | ch=wdB:b=.04,c=${level >= 4 ? '#9c6644' : '#ffffff'},r=.8 | fl=#fef08a,e=${isCoin ? '#eab308' : '#f97316'},ei=2.2`,
  )
  return (
    <group>
      {P.m(m)`
        c 0.96,1.04,0.22,12 | 0,0.11,0 | stB:r=.86 | - | 3
        c 0.88,0.92,0.06,12 | 0,0.24,0 | wdB:b=.04,r=.8 | - | 2
        t 0.86,0.04,8,20 | 0,0.26,0 | rng | ${P.HPI},0,0
        ${P.sF((s) => [
          `c 0.14,0.18,0.28,8 | ${s * 0.84},0.14,0.62 | st:r=.86 | - | 3`,
          `c 0.04,0.06,0.2,6 | ${s * 0.84},0.36,0.62 | ir | - | 1`,
          P.t`g ${a.flameGeom} | ${s * 0.84},0.46,0.62 | fl | - | - | 0.42`,
        ])}
        ${
          isCoin
            ? [
                'b 0.42,0.28,0.28 | -0.78,0.14,-0.68 | w78 | 0,0.55,0',
                'b 0.36,0.09,0.22 | -0.78,0.31,-0.68 | gld | 0,0.55,0',
              ]
            : [
                's 0.12,10,10 | -0.84,0.13,-0.64 | met | - | 1',
                's 0.12,10,10 | -0.62,0.13,-0.58 | met | - | 1',
                's 0.12,10,10 | -0.73,0.31,-0.62 | ht | - | 1',
              ]
        }
      `}
      <group ref={animRefs.turretRef} position={[0, 0.27, 0]}>
        {P.m(m)`
          ${P.s((s) => P.t`g ${a.carriageCheekGeom} | ${s * 0.36},0.38,-0.04 | ch | 0,${P.HPI},0`)}
          b 0.88,0.12,0.14 | 0,0.28,0.26 | wd | - | 1
          b 0.88,0.12,0.14 | 0,0.25,-0.36 | wd | - | 1
          ${level >= 2 && 'b 0.96,0.54,0.08 | 0,0.64,0.36 | shd | -0.18,0,0'}
        `}
        {FIRE_WHEELS.map(([wx, wy, wz, r]) => (
          <SpokedCannonWheel key={`${wx}_${wz}`} position={[wx, wy, wz]} radius={r} />
        ))}
        <group ref={animRefs.recoilBarrelRef} position={[0, 0.68, 0]}>
          {isCoin ? (
            <FireCoinKettleTurret level={level} spinARef={animRefs.spinARef} />
          ) : (
            <FireStandardCannonTurret level={level} muzzleFlashRef={animRefs.muzzleFlashRef} />
          )}
        </group>
      </group>
    </group>
  )
})
