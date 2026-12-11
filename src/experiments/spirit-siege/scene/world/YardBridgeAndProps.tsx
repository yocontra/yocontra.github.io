import type { ShaderMaterial } from 'three'
import type { MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { HauntedTree } from './TreesAndCrypts.tsx'
import { AnimatedFountain } from './WaterAndAtmosphere.tsx'

export type YardPropDef = MapTileLayout['props'][number]
export type YardBridgeDef = MapTileLayout['bridges'][number]
const PLANKS = [-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96] as const

export function YardBridge({ br }: { br: YardBridgeDef }) {
  const a = getSharedModelAssets()
  const m = P.mt('ab4=stB:b=.04,r=.86 | stP=st:c=#94a3b8,r=.84 | i76=ir:m=.76,r=.34')
  return (
    <group position={[br.x, 0, br.z]} rotation={[0, br.rotY, 0]}>
      {P.m(m)`
        ${P.sF((s) => [
          `b 0.24,0.19,2.04 | ${s * 1.18},0.19,0 | stB:r=.86 | - | 3`,
          `b 0.175,0.125,1.98 | ${s * 1.39},0.155,0 | ab4 | - | 3`,
          `b 0.16,0.065,1.92 | ${s * 1.56},0.125,0 | ab4 | - | 3`,
          `b 2.56,0.08,0.1 | 0,0.78,${s * 0.94} | wd:c=#5c3923 | - | 1`,
          `b 2.46,0.045,0.05 | 0,0.42,${s * 0.94} | ir:m=.74,r=.36`,
          ...[-0.78, -0.4, 0, 0.4, 0.78].map(
            (bx) => `c 0.018,0.02,0.44,6 | ${bx},0.56,${s * 0.94} | i76`,
          ),
          ...P.sF((ds) => [
            `b 0.42,0.026,0.026 | ${ds * 0.58},0.58,${s * 0.94} | i76 | 0,0,0.65`,
            `b 0.42,0.026,0.026 | ${ds * 0.58},0.58,${s * 0.94} | i76 | 0,0,-0.65`,
          ]),
          `b 0.15,0.66,0.15 | 0,0.5,${s * 0.94} | wd:c=#5e3920,r=.84 | - | 1`,
          ...P.sF((ps) => [
            `b 0.22,0.78,0.22 | ${ps * 1.18},0.5,${s * 0.94} | stP | - | 1`,
            `b 0.26,0.06,0.26 | ${ps * 1.18},0.92,${s * 0.94} | pl`,
            `s 0.11,10,8 | ${ps * 1.18},1.04,${s * 0.94} | st82:c=#9aa6ba | - | 1`,
          ]),
        ])}
        ${PLANKS.map((px) => `b 0.28,0.08,1.92 | ${px},${0.24 + (1 - (px / 1.15) ** 2) * 0.14},0 | wdB | 0,0,${-px * 0.16} | 3`)}
        ${[-0.82, 0.82].map((rz) => P.t`g ${a.bridgeArchRibGeom} | 0,0.02,${rz} | wd:c=#5b3a22,r=.84 | - | 3 | 1,0.64,1`)}
      `}
    </group>
  )
}

export function SculptedCrypt({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt('i80=ir:m=.8,r=.32'),
    ivy: { map: a.foliageBladeTex, color: '#2c4a38', roughness: 0.9 },
  }
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]} scale={0.86}>
      <P.Sh r={1.38} op={0.44} segs={20} />
      {P.m(m)`
        b 1.92,0.2,2.02 | 0,0.1,0 | stB | - | 3
        b 1.68,0.14,1.76 | 0,0.26,-0.04 | st:r=.84 | - | 3
        b 0.92,0.14,0.34 | 0,0.18,0.94 | st:r=.86 | - | 3
        b 1.46,1.36,1.44 | 0,1,-0.08 | stB:b=.06,r=.82 | - | 3
        ${[-0.68, -0.43, 0.43, 0.68].flatMap((cx) => [
          `b 0.2,0.2,0.2 | ${cx},0.42,0.76 | st82 | - | 1`,
          `c 0.072,0.088,1.12,12 | ${cx},1.04,0.76 | plM | - | 1`,
          `b 0.22,0.1,0.22 | ${cx},1.64,0.76 | pl:r=.72`,
        ])}
        b 1.82,0.16,1.84 | 0,1.72,0.02 | st:c=#94a3b8 | - | 1
        ${P.sF((s) => [`b 1.22,0.09,1.92 | ${s * 0.47},2.16,0.02 | slate | 0,0,${-s * 0.69} | 1`, `c 0.035,0.055,0.36,8 | ${s * 0.5},0.4,0.94 | ir | - | 1`])}
        b 0.06,0.08,1.88 | 0,2.54,0.02 | ir:m=.76,r=.35
        ${P.qF((sx, sz) => [`b 0.16,0.28,0.16 | ${sx * 0.84},1.96,${sz > 0 ? 0.86 : -0.82} | st82:c=#8a96a8 | - | 1`, `n 0.1,0.24,4 | ${sx * 0.84},2.2,${sz > 0 ? 0.86 : -0.82} | plM | - | 1`])}
        c 0.16,0.16,0.06,12 | 0,2.08,0.86 | #c4b5fd,e=#7c3aed,ei=1.6 | ${P.HPI},0,0
        t 0.16,0.025,6,12 | 0,2.08,0.89 | ir
        b 0.56,1,0.06 | 0,0.84,0.64 | #1e1b4b,e=#6d28d9,ei=1.35
        b 0.56,0.045,0.035 | 0,0.82,0.69 | i80
        ${[-0.18, -0.06, 0.06, 0.18].flatMap((bx) => [`c 0.017,0.017,0.96,6 | ${bx},0.84,0.69 | i80`, `n 0.034,0.09,4 | ${bx},1.34,0.69 | i80`])}
        g ${a.cryptPedimentGeom} | 0,1.79,0.02 | stB:r=.82 | - | 1
        g ${a.urnGeom} | 0,2.52,0.72 | pl:c=#aeb8c7,r=.68 | - | 1 | 0.82
        g ${a.gothicWindowHoodGeom} | 0,1.32,0.68 | pl | - | 1 | 1.1,0.78,1.1
        ${P.sF((s) => [P.t`g ${a.cauldronGeom} | ${s * 0.5},0.54,0.94 | ir | - | - | 0.24`, P.t`g ${a.flameGeom} | ${s * 0.5},0.66,0.94 | #e9d5ff,e=#a855f7,ei=2.2 | - | - | 0.52`])}
        g ${a.ivyVineGeom} | -0.74,0.24,0.38 | ivy | 0,${-P.HPI},0 | - | 0.6,0.42,0.6
      `}
    </group>
  )
}

function StreetLampProp({
  x,
  z,
  rotY,
  luckyBellsLevel,
}: {
  x: number
  z: number
  rotY: number
  luckyBellsLevel: number
}) {
  const m = P.mt(
    'ir=ir:c=#232738,m=.72,r=.36 | cp=ir:c=#1c202e,m=.8,r=.3 | rb=ir:c=#181b26,m=.82,r=.3',
  )
  const gl = `${luckyBellsLevel > 0 ? '#f3e8ff' : '#fef3c7'},e=${luckyBellsLevel > 0 ? '#a855f7' : '#f59e0b'},ei=${1.75 + luckyBellsLevel * 0.35},r=.25`
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      {P.m(m)`
        c 0.2,0.3,0.36,8 | 0,0.18,0 | stB:b=.04,r=.86 | - | 3
        c 0.11,0.16,0.2,10 | 0,0.44,0 | ir | - | 1
        c 0.052,0.088,1.88,12 | 0,1.38,0 | ir | - | 1
        b 0.5,0.045,0.045 | 0,2.12,0 | ir:c=#232738,m=.74,r=.34
        ${P.s((s) => `s 0.04,8,8 | ${s * 0.25},2.12,0 | br:r=.28,m=.82`)}
        c 0.17,0.08,0.1,6 | 0,2.34,0 | ir:c=#1e2230,m=.78,r=.32
        c 0.16,0.12,0.38,6 | 0,2.58,0 | ${gl}
        c 0.24,0.22,0.05,6 | 0,2.79,0 | cp | - | 1
        n 0.23,0.24,6 | 0,2.93,0 | cp | - | 1
        c 0.012,0.025,0.16,6 | 0,3.11,0 | br:r=.26,m=.84
        ${P.rN(6, (_, _ang, c, s) => `c 0.014,0.014,0.42,6 | ${c * 0.16},2.58,${s * 0.16} | rb | ${s * -0.1},0,${c * 0.1}`)}
      `}
      <pointLight
        position={[0, 2.58, 0]}
        color={luckyBellsLevel > 0 ? '#c084fc' : '#ffbe5c'}
        intensity={14 + luckyBellsLevel * 3}
        distance={9.5}
        decay={1.8}
        castShadow={false}
      />
    </group>
  )
}

const selectPropTreeKind = (idx: number, variant: number): 'pine' | 'gnarled' | 'willow' =>
  idx % 3 === 0 ? 'willow' : (variant === 0 && 'pine') || 'gnarled'

export function YardPropItem({
  prop,
  idx,
  pineMats,
  leafMats,
  luckyBellsLevel,
}: {
  prop: YardPropDef
  idx: number
  pineMats: ShaderMaterial[]
  leafMats: ShaderMaterial[]
  luckyBellsLevel: number
}) {
  const a = getSharedModelAssets()
  if (prop.kind === 'fountain') {
    return <AnimatedFountain x={prop.x} z={prop.z} />
  }
  if (prop.kind === 'crypt') {
    return <SculptedCrypt x={prop.x} z={prop.z} rotY={prop.rotY} />
  }
  if (prop.kind === 'hedge') {
    const mFl = { map: a.foliageBladeTex, ...P.em('#e9d5ff', '#a855f7', 1.2), roughness: 0.55 }
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0]} scale={0.86}>
        {P.m({ fl: mFl })`
          b 1.76,0.24,1.44 | 0,0.12,0 | stB | - | 3
          ${[-0.42, 0, 0.42].map((fx) => P.t`g ${a.flowerBloomGeom} | ${fx},1.12,0.1 | fl | - | - | 1.15`)}
        `}
        {[-0.36, 0.36].map((hx, hi) => (
          <mesh
            key={hx}
            geometry={a.foliageClusterGeom}
            position={[hx, 0.64, 0]}
            scale={[0.94, 0.86, 0.88]}
            material={leafMats[hi % leafMats.length]}
            castShadow
            receiveShadow
          />
        ))}
      </group>
    )
  }
  if (prop.kind === 'tree') {
    const tIdx = prop.variant % pineMats.length
    return (
      <HauntedTree
        x={prop.x}
        z={prop.z}
        scale={0.8}
        rotY={prop.rotY}
        lean={0.04}
        kind={selectPropTreeKind(idx, prop.variant)}
        pineMat={pineMats[tIdx]}
        leafMat={leafMats[tIdx]}
      />
    )
  }
  if (prop.kind === 'grave') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0.03]}>
        {P.x`
          b 1.15,0.2,0.62 | 0,0.1,0 | moss:b=.04,c=#768499 | - | 3
          b 0.92,0.14,0.44 | 0,0.26,0 | st:c=#8c99ad,r=.86 | - | 3
          ${prop.variant === 1 && 't 0.25,0.052,10,20 | 0,1.14,0 | st82:c=#94a3b8'}
          c 0.045,0.052,0.16,10 | 0.32,0.38,0.22 | bn:r=.65
          g ${prop.variant === 1 ? a.celticCrossGeom : a.archGraveGeom} | 0,0.32,0 | moss:r=.86 | - | 3
          g ${a.flameGeom} | 0.32,0.46,0.22 | #fef08a | - | - | 0.28
        `}
      </group>
    )
  }
  if (prop.kind === 'rock') {
    return (
      <group position={[prop.x, 0, prop.z]}>
        {P.x`
          g ${a.boulderGeom} | 0,0.4,0 | moss:b=.06,r=.92 | 0.2,${prop.rotY},0.1 | 3 | 0.86
          g ${a.boulderGeom} | 0.52,0.2,0.28 | moss:b=.06,r=.92 | 0.4,${prop.rotY + 1.1},0.3 | 1 | 0.46
        `}
      </group>
    )
  }
  return <StreetLampProp x={prop.x} z={prop.z} rotY={prop.rotY} luckyBellsLevel={luckyBellsLevel} />
}
