import type { RefObject } from 'react'
import type { Group, ShaderMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

const SPRINGS: readonly [number, number, number, number][] = [
  [-0.68, 0.58, -1.2, 0],
  [0.68, 0.58, -1.2, 0],
  [-0.68, 0.48, 1.12, Math.PI],
  [0.68, 0.48, 1.12, Math.PI],
]
const WHEELS: readonly [number, number, number, number][] = [
  [-0.98, 0.606, -0.96, 0.56],
  [0.98, 0.606, -0.96, 0.56],
  [-0.98, 0.476, 0.98, 0.43],
  [0.98, 0.476, 0.98, 0.43],
]
const URN_FINIALS: readonly [number, number, number][] = [
  [-0.72, 2.38, 0.72],
  [0.72, 2.38, 0.72],
  [-0.72, 2.38, -1.2],
  [0.72, 2.38, -1.2],
]

export function MourningCoachLandmark({ y }: { y: number }) {
  const a = getSharedModelAssets()
  const lth = { map: a.leatherCoachTex, roughness: 0.76 }
  const m = {
    ...P.mt(
      'ir=ir:c=#262538,m=.76,r=.36 | i78=ir:c=#262538,m=.78,r=.34 | i74=ir:c=#262538,m=.74,r=.36 | spk=wd:r=.84 | br=br:r=.28,m=.8 | b84=br:r=.26,m=.84 | crt=velvet:c=#7c283d,r=.84 | lan=ir:c=#1a1d2b,m=.8,r=.32',
    ),
    lth,
    cab: { map: a.leatherCoachTex, roughness: 0.7, metalness: 0.18 },
  }
  return (
    <group position={[14.8, y, 14.2]} rotation={[0, -Math.PI * 0.56, 0]}>
      <P.Sh r={2.55} y={0.03} op={0.44} segs={24} />
      {P.m(m)`
        c 0.055,0.055,1.98,10 | 0,0.606,-0.96 | ir | 0,0,${P.HPI} | 1
        c 0.05,0.05,1.96,10 | 0,0.476,0.98 | ir | 0,0,${P.HPI} | 1
        b 1.48,0.14,2.75 | 0,0.6,0.02 | wdB:b=.04,c=#543825,r=.86 | - | 1
        ${P.s((s) => `c 0.04,0.055,1.9,10 | ${s * 0.52},0.44,2.28 | wd:r=.86 | ${P.HPI + 0.14},0,0 | 1`)}
        b 1.26,0.06,0.08 | 0,0.54,1.56 | i74
        ${SPRINGS.map(([sx, sy, sz, r]) => P.t`g ${a.coachSpringGeom} | ${sx},${sy},${sz} | i78 | 0,${r},0 | 1`)}
        g ${a.carriageCabinGeom} | 0,1.56,-0.24 | cab | 0,${P.HPI},0 | 3
        ${URN_FINIALS.map((fp) => P.t`g ${a.urnGeom} | ${fp} | br | - | - | 0.58`)}
        b 1.64,0.055,2.16 | 0,1.32,-0.24 | br
        ${P.sF((s) => [
          `b 0.24,0.05,0.42 | ${s * 0.86},0.68,-0.24 | ir | - | 1`,
          ...[-0.16, 0.16].map((hz) => `b 0.03,0.24,0.035 | ${s * 0.78},0.8,${-0.24 + hz} | ir`),
          `b 0.04,0.04,0.16 | ${s * 0.84},1.3,-0.02 | b84`,
          `b 0.04,0.64,1.24 | ${s * 0.8},1.72,-0.24 | #fef08a,e=#f59e0b,ei=1.35`,
          `b 0.025,0.68,0.07 | ${s * 0.825},1.72,-0.24 | ir:c=#262538,r=.62,m=0`,
          ...[-0.5, 0.5].map((cz) => `b 0.03,0.56,0.18 | ${s * 0.815},1.76,${-0.24 + cz} | crt`),
          `b 0.035,0.035,1.88 | ${s * 0.68},2.52,-0.24 | i78`,
          ...[-0.92, -0.32, 0.32, 0.92].map(
            (pz) => `c 0.016,0.018,0.16,6 | ${s * 0.68},2.44,${-0.24 + pz} | i78`,
          ),
          `b 1.38,0.035,0.035 | 0,2.52,${-0.24 + s * 0.94} | i78`,
          `b 0.22,0.035,0.035 | ${s * 0.76},1.76,0.9 | ir:c=#1d2030,m=.8,r=.32 | 0,0,${-s * 0.35}`,
          `n 0.042,0.24,8 | ${s * 0.86},1.58,0.96 | lan`,
          `b 0.17,0.24,0.17 | ${s * 0.86},1.8,0.96 | ir:c=#1a1d2b,m=.78,r=.34 | - | 1`,
          `b 0.12,0.17,0.02 | ${s * 0.86},1.8,1.048 | #fef08a,e=#f59e0b,ei=1.75,r=.22`,
          `b 0.02,0.17,0.12 | ${s * 0.948},1.8,0.96 | #fef08a,e=#f59e0b,ei=1.5,r=.22`,
          `b 0.2,0.03,0.2 | ${s * 0.86},1.94,0.96 | b84`,
          `c 0.055,0.095,0.12,8 | ${s * 0.86},2.01,0.96 | ir:c=#1a1d2b,m=.8,r=.3`,
          `n 0.08,0.08,8 | ${s * 0.86},2.09,0.96 | b84`,
        ])}
      `}
      {WHEELS.map(([wx, wy, wz, wr]) => (
        <group key={`cw-${wx}-${wz}`} position={[wx, wy, wz]} rotation={[0, P.HPI, 0]}>
          {P.m(m)`
            t ${wr},0.046,10,22 | - | i74 | - | 1
            t ${wr - 0.04},0.028,8,20 | - | wd:r=.82,m=0
            ${[0, 1, 2, 3].map((i) => `b ${wr * 1.88},0.032,0.032 | - | spk | 0,0,${(i * Math.PI) / 4}`)}
            c 0.095,0.095,0.16,12 | - | br | ${P.HPI},0,0
          `}
        </group>
      ))}
      <group position={[0, 0.92, 1.18]}>
        {P.m(m)`
          b 1.38,0.34,0.52 | 0,0.14,-0.05 | lth | - | 1
          b 1.34,0.12,0.46 | 0,0.35,-0.05 | crt | - | 1
          b 1.34,0.36,0.06 | 0,0.16,0.32 | lth:r=.75 | -0.38,0,0 | 1
          b 1.38,0.04,0.04 | 0,0.5,-0.26 | br
          c 0.012,0.022,1.05,6 | 0.62,0.65,0.2 | wd:r=.85,m=0 | 0.18,0,-0.14
        `}
      </group>
    </group>
  )
}

function WishingWellShaft({
  wellWaterMat,
  wellBucketRef,
}: {
  wellWaterMat: ShaderMaterial
  wellBucketRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const m = P.mt(
    'm0=moss:c=#9aa6ba,r=.85,b=0 | m1=moss:c=#8592a6,r=.85,b=0 | s0=st:c=#9aa6ba,r=.85 | s1=st:c=#8592a6,r=.85',
  )
  return (
    <>
      <P.Sh r={1.68} y={0.03} op={0.42} segs={22} />
      {P.m(m)`
        c 1.44,1.54,0.14,20 | 0,0.07,0 | moss | - | 2
        ${P.rN(12, (ci, ang, c, s) => `b 0.32,0.085,0.42 | ${c * 0.87},1.055,${s * 0.87} | ${ci % 3 === 0 ? 'm' : 's'}${ci % 2} | 0,${-ang},0 | 3`)}
        g ${a.wellWallGeom} | 0,0.08,0 | stB:b=.07 | - | 3
        ci 0.69,18 | 0,0.44,0 | #05131f,r=.96
      `}
      <mesh position={[0, 0.5, 0]} rotation={[-P.HPI, 0, 0]} material={wellWaterMat}>
        <circleGeometry args={[0.68, 20]} />
      </mesh>
      <group ref={wellBucketRef} position={[0, 1.66, 0]}>
        {P.x`
          c 0.018,0.018,0.32,8 | 0,-0.16,0 | bn:c=#c2a270,r=.94
          g ${a.oakBucketGeom} | 0,-0.62,0 | wd:r=.84 | - | 1
        `}
        <mesh position={[0, -0.34, 0]}>
          <torusGeometry args={[0.17, 0.016, 6, 14, Math.PI]} />
          <meshStandardMaterial {...P.getMats().ir} metalness={0.8} roughness={0.32} />
        </mesh>
      </group>
    </>
  )
}

export function WishingWellLandmark({
  y,
  roofTint,
  wellWaterMat,
  wellBucketRef,
}: {
  y: number
  roofTint: string
  wellWaterMat: ShaderMaterial
  wellBucketRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const m = P.mt('wd=wd:r=.86 | w84=wd:r=.84 | i80=ir:m=.8,r=.32')
  return (
    <group position={[-14.6, y, -14.2]} rotation={[0, 0.42, 0]}>
      <WishingWellShaft wellWaterMat={wellWaterMat} wellBucketRef={wellBucketRef} />
      {P.m(m)`
        ${P.sF((s) => [
          `b 0.21,0.08,0.21 | ${s * 0.86},1.11,0 | ir:m=.76,r=.36`,
          `b 0.15,1.18,0.15 | ${s * 0.86},1.68,0 | wdB:r=.86,b=.04 | - | 1`,
          ...P.s(
            (sz) => `b 0.09,0.44,0.09 | ${s * 0.86},2.04,${sz * 0.24} | wd | ${sz * 0.72},0,0`,
          ),
          `b 0.04,0.18,0.14 | ${s * 0.77},1.66,0 | ir`,
          `b 2.06,0.1,0.1 | 0,2.22,${s * 0.78} | wd | - | 1`,
          `b 2.18,0.1,1.38 | 0,2.58,${s * 0.53} | slate:c=${roofTint},r=.78 | ${s * 0.654},0,0 | 3`,
          P.t`g ${a.wellGableGeom} | ${s * 0.86},2.24,0 | wdB:r=.86,b=.04,c=#7c563a | 0,${P.HPI},0`,
        ])}
        b 1.94,0.14,0.16 | 0,2.24,0 | wd | - | 1
        c 0.085,0.085,1.66,12 | 0,1.66,0 | w84 | 0,0,${P.HPI}
        c 0.115,0.115,0.36,12 | 0,1.66,0 | bn:c=#b89868,r=.94 | 0,0,${P.HPI}
        c 0.025,0.025,0.22,8 | 0.95,1.66,0 | i80 | 0,0,${P.HPI}
        b 0.04,0.3,0.04 | 1.05,1.52,0 | i80
        c 0.032,0.032,0.22,8 | 1.15,1.4,0 | wd:c=#784a2a,r=.84 | 0,0,${P.HPI}
        b 2.24,0.11,0.14 | 0,2.99,0 | w84 | - | 1
        c 0.015,0.03,0.36,6 | 0,3.22,0 | ir:m=.8,r=.3
        g ${a.oakBucketGeom} | -1.08,0.14,0.56 | wd | 0,0.7,0 | 1 | 0.9
      `}
    </group>
  )
}

const LOG_PILE: readonly [number, number][] = [
  [0.12, 0],
  [0.12, 0.26],
  [0.12, -0.26],
  [0.34, 0.13],
  [0.34, -0.13],
  [0.54, 0],
]

export function GardenerShedLandmark({ y, roofTint }: { y: number; roofTint: string }) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt('w88=wd:r=.88 | w86=wd:r=.86 | log=bk:r=.92,m=0'),
    pk: { map: a.pumpkinTex, bumpMap: a.pumpkinBump, bumpScale: 0.05, roughness: 0.66 },
  }
  return (
    <group position={[14.8, y, -14.8]} rotation={[0, -0.4, 0]}>
      <P.Sh r={2.3} y={0.03} segs={22} />
      {P.m(m)`
        b 2.5,2.1,2.05 | 0,1.05,0 | wdB:r=.88 | - | 3
        b 2.95,0.16,2.55 | 0,2.24,0 | slate:c=${roofTint},r=.8 | 0.18,0,0
        b 0.62,0.62,0.06 | -0.56,1.15,1.04 | #fef08a,e=#f59e0b,ei=1.5
        b 0.76,1.55,0.08 | 0.52,0.85,1.04 | wdB:b=.04,c=#6b4022,r=.86
        ${LOG_PILE.map(([ly, lz]) => `c 0.11,0.11,0.85,12 | 1.55,${ly},${0.2 + lz} | log | 0,0,${P.HPI}`)}
      `}
      <group position={[-1.52, 1.04, 0.1]} rotation={[0, 0, -0.26]}>
        {P.m(m)`
          ${P.s((s) => `b 0.07,2.15,0.07 | 0,0,${s * 0.22} | w88 | - | 1`)}
          ${[-0.75, -0.38, 0, 0.38, 0.75].map((ry) => `c 0.025,0.025,0.44,8 | 0,${ry},0 | w88 | ${P.HPI},0,0`)}
        `}
      </group>
      <group position={[-0.75, 0, 1.75]} rotation={[0, 0.52, 0]}>
        {P.m(m)`
          b 0.72,0.34,0.98 | 0,0.4,0 | w86 | - | 1
          ${P.sF((s) => [`b 0.055,0.055,1.66 | ${s * 0.26},0.3,-0.16 | w86 | - | 1`, `b 0.055,0.3,0.055 | ${s * 0.26},0.15,-0.36 | w86 | - | 1`])}
          c 0.025,0.025,0.56,8 | 0,0.22,0.64 | ir:c=#343f52,m=.68,r=.4 | 0,0,${P.HPI}
          t 0.18,0.042,10,16 | 0,0.22,0.64 | ir:c=#343f52,m=.6,r=.44 | 0,${P.HPI},0
        `}
        <group position={[0, 0.65, 0]} scale={0.9}>
          {P.m(m)`
            g ${a.pumpkinGeom} | - | pk | - | 1
            g ${a.pumpkinStemGeom} | - | bk:c=#2e6b3f,r=.85,b=0
          `}
        </group>
      </group>
    </group>
  )
}
