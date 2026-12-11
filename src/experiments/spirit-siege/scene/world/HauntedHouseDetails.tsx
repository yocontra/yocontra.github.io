import type { RefObject } from 'react'
import type { CanvasTexture, Group, Mesh, MeshStandardMaterial, ShaderMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

export const IRON_COLOR = '#181624'

export function VictorianWindow({
  position,
  rotationY = 0,
  width = 0.48,
  height = 0.84,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMat,
  shutters = true,
  crookedRightShutter = false,
  flowerBox = false,
}: {
  position: [number, number, number]
  rotationY?: number
  width?: number
  height?: number
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMat: (mat: MeshStandardMaterial | null) => void
  shutters?: boolean
  crookedRightShutter?: boolean
  flowerBox?: boolean
}) {
  const a = getSharedModelAssets()
  const [halfH, halfW, shutterW] = [height * 0.5, width * 0.5, width * 0.3]
  const sx = halfW + shutterW * 0.5 + 0.035
  const m = {
    ...P.mt(`tr=pl:c=${trimColor},r=.72 | hood=pl:c=${trimColor},b=.03,r=.68`),
    fl0: { map: a.foliageBladeTex, color: '#a855f7', roughness: 0.72 },
    fl1: { map: a.foliageBladeTex, color: '#fb923c', roughness: 0.72 },
  }
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {P.m(m)`
        b ${width + 0.1},${height + 0.08},0.06 | 0,0,-0.015 | wd:c=#342d4a,r=.84 | - | 1
        b ${width + 0.18},0.075,0.14 | 0,${-halfH - 0.045},0.055 | tr | - | 1
        ${shutters && `b ${shutterW},${height + 0.02},0.045 | ${-sx},0,0.03 | wdB:b=.04,c=#3a3357 | - | 1`}
        ${shutters && `b ${shutterW},${height + 0.02},0.045 | ${sx},${crookedRightShutter ? -0.02 : 0},0.03 | wdB:b=.04,c=#3a3357 | 0,0,${crookedRightShutter ? -0.085 : 0} | 1`}
        ${flowerBox && `b ${width + 0.12},0.13,0.16 | 0,${-halfH - 0.12},0.11 | wdB:b=.04,r=.86 | - | 1`}
        g ${a.gothicWindowHoodGeom} | 0,${halfH + 0.01},0.04 | hood | - | 1 | ${width / 0.52},0.82,0.9
        ${flowerBox && [-0.17, 0, 0.17].map((fx) => P.t`g ${a.flowerBloomGeom} | ${fx},${-halfH - 0.055},0.11 | ${fx === 0 ? 'fl1' : 'fl0'} | - | - | 0.88`)}
      `}
      <mesh position={[0, 0, 0.025]}>
        <boxGeometry args={[width, height, 0.03]} />
        <meshStandardMaterial
          ref={registerMat}
          map={stainedGlassTex}
          emissiveMap={stainedGlassTex}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.5 * windowBoost}
        />
      </mesh>
    </group>
  )
}

const PORCH_STEPS = [
  [2.85, 0.47],
  [3.01, 0.37],
  [3.17, 0.27],
  [3.33, 0.18],
] as const
const COL_XS = [-1.58, -0.74, 0.74, 1.58] as const

function PorchStepsAndColumns({ trimColor }: { trimColor: string }) {
  const m = P.mt(`tr=pl:c=${trimColor},r=.7`)
  return P.m(m)`
    b 3.48,0.56,1.04 | 0,0.28,2.24 | st | - | 3
    b 3.54,0.06,1.08 | 0,0.57,2.24 | wd:r=.86 | - | 2
    ${PORCH_STEPS.flatMap(([z, topY]) => {
      const h = topY - 0.108
      return [
        `b 1.58,${h},0.156 | 0,${0.108 + h * 0.5},${z} | stB:b=.04,r=.86 | - | 3`,
        `b 1.6,0.032,0.172 | 0,${topY + 0.015},${z + 0.012} | pl:c=#9aa6ba,r=.8 | - | 3`,
      ]
    })}
    ${P.s((s) => `b 0.26,0.42,0.68 | ${s * 0.94},0.32,3.09 | st:r=.86 | - | 3`)}
    ${COL_XS.flatMap((cx, i) => [
      `b 0.2,0.36,0.2 | ${cx},0.78,2.66 | pl:c=${trimColor},r=.72 | - | 1`,
      `c 0.065,0.085,1.12,10 | ${cx},1.44,2.66 | pl:c=#e5dfed,r=.68 | - | 1`,
      `b 0.2,0.08,0.2 | ${cx},2,2.66 | pl:c=${trimColor},r=.68`,
      ...(i < 3 ? [`b 0.26,0.045,0.05 | ${cx + 0.14},1.84,2.66 | tr | 0,0,${-Math.PI / 4}`] : []),
      ...(i > 0 ? [`b 0.26,0.045,0.05 | ${cx - 0.14},1.84,2.66 | tr | 0,0,${Math.PI / 4}`] : []),
    ])}
  `
}

export function MansionPorch({
  trimColor,
  roofTex,
  rockingChairRef,
  catTailRef,
}: {
  trimColor: string
  roofTex: CanvasTexture
  rockingChairRef: RefObject<Group | null>
  catTailRef: RefObject<Mesh | null>
}) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt(`ir=${IRON_COLOR},r=.4,m=.62 | wd=wd:r=.86`),
    cat: { map: a.velvetTex, color: '#1a1e2e', roughness: 0.84 },
    rf: { map: roofTex, roughness: 0.76 },
  }
  return (
    <>
      <PorchStepsAndColumns trimColor={trimColor} />
      {P.m(m)`
        ${P.sF((s) => {
          const rx = s * 1.16
          return [
            `b 0.84,0.075,0.09 | ${rx},1.04,2.66 | ir | - | 1`,
            `b 0.84,0.05,0.06 | ${rx},0.68,2.66 | ir`,
            ...[-0.3, -0.15, 0, 0.15, 0.3].map(
              (px) => `c 0.018,0.02,0.36,6 | ${rx + px},0.86,2.66 | ${IRON_COLOR},r=.36,m=.68`,
            ),
          ]
        })}
        b 3.56,0.12,0.12 | 0,2.04,2.66 | ${trimColor},r=.66 | - | 1
        b 3.72,0.09,1.14 | 0,2.19,2.26 | rf | 0.201,0,0 | 3
        b 3.64,0.04,0.04 | 0,2.18,2.78 | ${IRON_COLOR},r=.34,m=.75
      `}
      <group position={[1.16, 1.07, 2.66]} rotation={[0, -0.35, 0]}>
        {P.m(m)`
          g ${a.catBodyGeom} | - | cat | - | 1
          s 0.078,12,10 | 0,0.31,0.04 | cat | - | 1
          ${P.sF((s) => [`n 0.03,0.078,8 | ${s * 0.046},0.38,0.04 | cat`, `bs 0.015,8,8 | ${s * 0.028},0.32,0.112 | #fde047`])}
        `}
        <mesh ref={catTailRef} geometry={a.catTailGeom}>
          <meshStandardMaterial {...m.cat} />
        </mesh>
      </group>
      <group ref={rockingChairRef} position={[-1.16, 0.62, 2.2]} rotation={[0, 0.28, 0]}>
        {P.m(m)`
          b 0.42,0.05,0.42 | 0,0.24,0 | wd | - | 1
          ${[-0.16, -0.05, 0.05, 0.16].map((sx) => `c 0.018,0.02,0.56,8 | ${sx},0.54,-0.18 | wd | -0.12,0,0 | 1`)}
          b 0.44,0.09,0.05 | 0,0.82,-0.22 | wd | -0.12,0,0 | 1
          ${[-0.18, 0.18].map((rx) => P.t`g ${a.rockerRunnerGeom} | ${rx},0.06,0 | wd:r=.88 | 0,${P.HPI},0 | 1`)}
        `}
      </group>
    </>
  )
}

export function ChimneyAndIvy({
  brickTex,
  smokeMat,
}: {
  brickTex: CanvasTexture
  smokeMat: ShaderMaterial
}) {
  const a = getSharedModelAssets()
  const m = {
    b90: { map: brickTex, roughness: 0.9 },
    b88: { map: brickTex, roughness: 0.88 },
    iv0: { map: a.foliageBladeTex, color: '#2e4a38', roughness: 0.9 },
    iv1: { map: a.foliageBladeTex, color: '#22382a', roughness: 0.9 },
  }
  return (
    <>
      <group position={[-1.32, 0, -1.28]}>
        {P.m(m)`
          b 0.64,6.12,0.64 | 0,3.06,0 | b90 | - | 3
          b 0.74,0.14,0.74 | 0,5.96,0 | b88 | - | 1
          b 0.84,0.16,0.84 | 0,6.12,0 | #4b353c,r=.86 | - | 1
          ${P.s((s) => `c 0.075,0.105,0.28,8 | ${s * 0.16},6.32,0 | #7c3e2e,r=.84 | - | 1`)}
        `}
      </group>
      <group position={[-1.32, 6.4, -1.28]} raycast={() => null}>
        {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ang, si) => (
          <mesh
            key={`smk-${ang}`}
            position={[si === 1 ? 0.14 : -0.1, 1.55, 0]}
            rotation={[0, ang, 0]}
            material={smokeMat}
            raycast={() => null}
          >
            <planeGeometry args={[0.92, 3.1, 1, 18]} />
          </mesh>
        ))}
      </group>
      <group position={[2.02, 0.05, 1.72]}>
        {P.m(m)`
          g ${a.ivyVineGeom} | - | iv0 | - | 1
          g ${a.ivyVineGeom} | -0.14,0.25,0.01 | iv1 | - | - | 0.75,0.8,0.75
        `}
      </group>
    </>
  )
}
