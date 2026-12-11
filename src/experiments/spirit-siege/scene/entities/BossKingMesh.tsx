import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { GhostMeshProps } from './ghostMotion.ts'

const BOSS_RIBS = [-0.24, -0.08, 0.08] as const

function KingBossTorsoAndCape({ opacity, isHitFlash, rigRefs }: GhostMeshProps) {
  const a = getSharedModelAssets()
  const m = P.mt('b22=br:r=.22,m=.86')
  return (
    <group>
      {P.m(m)`
        g ${a.bossMantleGeom} | - | mantle:c=${isHitFlash ? '#ffffff' : '#f8e6ea'},e=#9f1239,ei=.62,r=.42,ds,op=${opacity} | - | 1 | 0.96,0.84,0.96
        g ${a.knightArmorCuirassGeom} | 0,0.96,-0.02 | ir:c=#261320,m=.76,r=.32 | - | 1 | 1.34,1.15,1.32
        g ${a.bossCollarGeom} | 0,1.78,0.34 | mantle:e=#9f1239,ei=.58,r=.44 | -0.26,0,0 | - | 1.15,1.12,1.1
        o 0.145,0 | 0,1.44,-0.58 | #fff1f2,e=#f43f5e,ei=2.6,r=.18
        n 0.38,0.88,12 | 0,0.62,0 | #fda4af,e=#e11d48,ei=1.65,op=.72
        b 0.34,0.82,0.04 | 0,0.72,-0.58 | mantle:c=#fef08a,e=#be123c,ei=.42,r=.45 | -0.14,0,0
        b 0.24,0.24,0.042 | 0,0.31,-0.63 | b22 | -0.14,0,${Math.PI / 4}
        t 0.45,0.055,8,20 | 0,1.06,-0.02 | b22 | ${P.HPI},0,0
        ${BOSS_RIBS.map((ry, ri) => `b ${0.52 - ri * 0.06},0.045,0.06 | 0,${1.48 + ry},${-0.49 - (1 - Math.abs(ri - 1)) * 0.04} | b22`)}
        t 0.17,0.028,8,16 | 0,1.44,-0.56 | b22
        t 0.5,0.085,10,24 | 0,1.78,0 | b22 | ${P.HPI},0,0
      `}
      <group ref={rigRefs.tailOrShawlRef} position={[0, 1.76, 0.3]}>
        {P.x`g ${a.bossCapeGeom} | - | mantle:c=#ffffff,e=#881337,ei=.48,r=.48,ds,op=${Math.min(1, opacity + 0.04)} | - | 1`}
      </group>
      {P.SIGNS.map((s) => (
        <group key={s} position={[s * 0.66, 1.66, -0.02]} rotation={[0, 0, -s * 0.34]}>
          {P.m(m)`
            g ${a.bossPauldronGeom} | - | ir:c=#2a1624,m=.78,r=.3 | - | 1
            t 0.36,0.036,8,18 | 0,0.03,0 | b22 | ${P.HPI},0,0
            n 0.085,0.44,6 | ${s * 0.12},0.34,0 | b22 | 0,0,${-s * 0.24}
            n 0.06,0.28,6 | ${s * 0.28},0.2,0 | b22 | 0,0,${-s * 0.58}
          `}
        </group>
      ))}
    </group>
  )
}

function KingBossHeadAndCrown({ rigRefs }: { rigRefs: GhostMeshProps['rigRefs'] }) {
  const a = getSharedModelAssets()
  return (
    <group>
      <group ref={rigRefs.headRef} position={[0, 2.2, -0.02]}>
        {P.x`
          c 0.12,0.16,0.34,10 | 0,-0.28,0.02 | #fecdd3,e=#e11d48,ei=2
          ${P.sF((s) => [
            `bs 0.082,10,10 | ${s * 0.135},0.02,-0.29 | #1a040c`,
            `bs 0.044,8,8 | ${s * 0.135},0.02,-0.35 | #fef08a`,
            `n 0.12,0.42,6 | ${s * 0.145},0.05,-0.36 | #fb7185 | 0.3,0,${-s * 0.35} | - | 0.28`,
          ])}
          g ${a.bossSkullGeom} | - | bn:c=#fff3c4,e=#d97706,ei=.62,r=.38,m=.08 | - | 1
        `}
        <mesh position={[0, -0.09, -0.32]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.045, 0.09, 4]} />
          <meshBasicMaterial color="#1a040c" />
        </mesh>
        <group ref={rigRefs.jawRef} position={[0, -0.28, -0.18]}>
          {P.x`g ${a.bossJawGeom} | - | bn:c=#fde68a,e=#b45309,ei=.55,r=.38 | - | 1`}
        </group>
      </group>
      <group ref={rigRefs.crownRef} position={[0, 2.54, -0.02]}>
        {P.x`
          g ${a.bossCrownGeom} | - | br:c=#fef08a,e=#f59e0b,ei=1.15,m=.86,r=.2 | - | 1
          ${P.rN(6, (ji, _ang, c, s) => `o ${ji === 0 ? 0.068 : 0.048},0 | ${c * 0.38},0.1,${s * 0.38} | #ffe4e6,e=#f43f5e,ei=2.4`, -P.HPI)}
          t 0.64,0.028,8,28 | 0,0.18,0.24 | br:c=#fde047,e=#f59e0b,ei=1.45,m=.85,r=1
        `}
      </group>
    </group>
  )
}

function KingBossArmsAndWisps({ rigRefs }: { rigRefs: GhostMeshProps['rigRefs'] }) {
  const a = getSharedModelAssets()
  const m = P.mt('arm=ir:c=#3a1728,m=.68,r=.36 | b86=br:r=.22,m=.86 | b88=br:r=.2,m=.88')
  return (
    <group>
      <group ref={rigRefs.armLRef} position={[-0.68, 1.56, -0.06]}>
        {P.m(m)`
          p 0.105,0.32,6,10 | 0,-0.18,-0.16 | arm | 0.78,0,0.22
          s 0.11,10,10 | -0.06,-0.32,-0.32 | br | - | 1
          c 0.11,0.09,0.28,8 | -0.08,-0.44,-0.48 | br | 1.2,0,0.16
          ${[-0.06, 0, 0.06].map((fx) => `n 0.024,0.14,5 | ${-0.08 + fx},-0.48,-0.66 | b86 | ${-P.HPI},0,0`)}
          o 0.13,0 | -0.08,-0.32,-0.72 | #fecdd3,e=#f43f5e,ei=2.5
        `}
      </group>
      <group ref={rigRefs.armRRef} position={[0.68, 1.56, -0.06]}>
        {P.m(m)`
          p 0.105,0.32,6,10 | 0,-0.18,-0.16 | arm | 0.82,0,-0.22
          s 0.11,10,10 | 0.06,-0.3,-0.32 | br | - | 1
          c 0.11,0.09,0.26,8 | 0.08,-0.38,-0.44 | br | 1.15,0,-0.14
        `}
        <group position={[0.1, -0.26, -0.52]}>
          {P.m(m)`
            c 0.042,0.052,2.05,10 | 0,0.24,0 | br | - | 1
            n 0.065,0.24,6 | 0,-0.84,0 | b86 | ${Math.PI},0,0
            t 0.28,0.04,8,22 | 0,1.38,0 | b88
            t 0.24,0.028,8,20 | 0,1.38,0 | b88 | 0,${P.HPI},0
            n 0.075,0.34,4 | 0,1.76,0 | b88
            o 0.17,0 | 0,1.38,0 | #fffbeb,e=#f43f5e,ei=2.8
          `}
        </group>
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 1.24, 0]}>
        {P.x`
          t 1.12,0.044,8,28 | - | #f43f5e,e=#e11d48,ei=1.65 | ${P.HPI},0,0
          ${P.rN(3, (_, __, c, s) => P.t`g ${a.flameGeom} | ${c * 1.12},0.15,${s * 1.12} | #fef08a,e=#fbbf24,ei=2.2 | - | - | 0.78`)}
        `}
      </group>
    </group>
  )
}

export const KingBossGhostMesh = memo(function KingBossGhostMeshImpl(props: GhostMeshProps) {
  return (
    <group>
      <KingBossTorsoAndCape {...props} />
      <KingBossHeadAndCrown rigRefs={props.rigRefs} />
      <KingBossArmsAndWisps rigRefs={props.rigRefs} />
    </group>
  )
})
