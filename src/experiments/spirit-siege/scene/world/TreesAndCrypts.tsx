import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { memo, useRef } from 'react'
import type { Group, ShaderMaterial } from 'three'
import { DoubleSide } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

const PINE_TIERS = [
  ['0,0,0', '-', '1.26,1.08,1.26'],
  ['0.04,0.94,-0.03', '0.04,0.68,-0.03', '1.02,0.98,1.02'],
  ['-0.03,1.82,0.02', '-0.03,1.42,0.04', '0.76,0.92,0.76'],
  ['0.02,2.58,0', '0.02,2.18,-0.02', '0.48,0.85,0.48'],
] as const
const OAK_CLUSTERS = [
  ['0.04,1.18,-0.08', '1.38,1.1,1.32'],
  ['-1.12,0.96,0.14', '1.08,0.88,1.02'],
  ['1.14,0.82,0.22', '1.02,0.84,0.98'],
  ['-0.24,1.24,-0.96', '0.98,0.86,0.94'],
  ['0.42,1.04,0.62', '0.88,0.78,0.88'],
  ['-0.36,1.56,-0.18', '0.82,0.76,0.82'],
] as const
const OAK_MOSS = [
  ['-1.06,0.66,0.18', '0.95,1.05,0.95', 0.4],
  ['1.04,0.56,0.22', '0.9,1.12,0.9', 1.9],
  ['-0.24,0.86,-0.88', '0.88,0.96,0.88', 3.1],
  ['0.46,0.68,0.56', '0.8,0.88,0.8', 4.5],
  ['-0.62,0.54,0.28', '0.74,0.84,0.74', 2.3],
] as const

function PineTreeBody({ pineMat, sh }: { pineMat: ShaderMaterial; sh: number }) {
  const a = getSharedModelAssets()
  const m = { bk: { ...P.getMats().bk, bumpScale: 0.07, roughness: 0.92 }, pm: pineMat }
  return (
    <group>
      {P.m(m)`
        g ${a.treeBranchTwigGeom} | 0.14,0.88,0.04 | bk | 0.2,0.4,-0.35 | 1 | 0.72
        g ${a.treeBranchTwigGeom} | -0.14,1.12,-0.06 | bk | -0.2,2.7,0.25 | 1 | 0.62
      `}
      <group position={[0, 1.02, 0]}>
        {P.m(
          m,
        )`${PINE_TIERS.map(([p, r, s]) => P.t`g ${a.pineCrownGeom} | ${p} | pm | ${r} | ${sh} | ${s}`)}`}
      </group>
    </group>
  )
}

const baseMossMat = (map: ReturnType<typeof getSharedModelAssets>['spanishMossTex']) => ({
  map,
  alphaTest: 0.34,
  side: DoubleSide,
  roughness: 0.95,
  metalness: 0,
})

function WillowTreeBody({
  leafMat,
  sh,
  mossSwayRef,
}: {
  leafMat: ShaderMaterial
  sh: number
  mossSwayRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const baseMs = baseMossMat(a.spanishMossTex)
  const m = {
    bk: { ...P.getMats().bk, bumpScale: 0.07, roughness: 0.92 },
    lf: leafMat,
    ms: { ...baseMs, color: '#c8dbd0' },
    ms2: { ...baseMs, color: '#aebfb5' },
  }
  return (
    <group position={[0, 2.18, 0]}>
      {[0, 1, 2, 3, 4].map((wi) => (
        <group key={`wb-${wi}`} rotation={[0, (wi * Math.PI * 2) / 5 + 0.25, 0]}>
          {P.m(m)`
            g ${a.treeBranchTwigGeom} | 0,0.02,0 | bk | 0.1,0,-0.18 | ${sh} | 1.15,0.85,1.15
            g ${a.foliageClusterGeom} | 0.74,0.32,0.06 | lf | - | ${sh} | 0.88,0.66,0.82
          `}
        </group>
      ))}
      {P.m(m)`
        g ${a.foliageClusterGeom} | 0,0.66,0 | lf | - | ${sh} | 1.42,0.98,1.42
        g ${a.foliageClusterGeom} | 0.2,1.12,-0.12 | lf | - | ${sh} | 0.92,0.72,0.92
      `}
      <group ref={mossSwayRef}>
        {P.m(m)`${P.rF(
          5,
          (wi, ang, ca, sa) => [
            P.t`g ${a.spanishMossGeom} | ${ca * 0.96},0.22,${sa * 0.96} | ms | 0,${ang + 0.4},0 | ${sh} | 1.05,${1.25 + (wi % 2) * 0.22},1.05`,
            P.t`g ${a.spanishMossGeom} | ${ca * 0.62 - sa * 0.28},0.32,${sa * 0.62 + ca * 0.28} | ms2 | 0,${ang + 1.6},0 | - | 0.86,${1.02 + ((wi + 1) % 2) * 0.2},0.86`,
          ],
          0.25,
        )}`}
      </group>
    </group>
  )
}

function OakTreeBody({
  leafMat,
  sh,
  mossSwayRef,
}: {
  leafMat: ShaderMaterial
  sh: number
  mossSwayRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const baseMoss = baseMossMat(a.spanishMossTex)
  const m = {
    bk: { ...P.getMats().bk, bumpScale: 0.07, roughness: 0.92 },
    hl: { color: '#0b080c', roughness: 0.96 },
    rn: { map: a.barkTex, roughness: 0.92 },
    lf: leafMat,
    m0: { ...baseMoss, color: '#c4d8cc' },
    m1: { ...baseMoss, color: '#a9bdb2' },
  }
  return (
    <group>
      {P.m(m)`
        c 0.1,0.12,0.08,10 | 0,1.56,0.21 | hl
        t 0.11,0.032,6,12 | 0,1.56,0.22 | rn
      `}
      <group position={[0, 2.12, 0]}>
        {P.m(m)`
          ${[a.treeBranchLGeom, a.treeBranchRGeom, a.treeBranchBackGeom].map((g) => P.t`g ${g} | - | bk | - | ${sh}`)}
          g ${a.treeBranchTwigGeom} | -0.68,0.5,0.18 | bk | 0.1,2.2,0.1 | ${sh}
          g ${a.treeBranchTwigGeom} | 0.65,0.42,0.08 | bk | -0.1,-0.35,-0.15 | ${sh}
          ${OAK_CLUSTERS.map(([p, s]) => P.t`g ${a.foliageClusterGeom} | ${p} | lf | - | ${sh} | ${s}`)}
        `}
        <group ref={mossSwayRef}>
          {P.m(
            m,
          )`${OAK_MOSS.map(([p, s, r], mi) => P.t`g ${a.spanishMossGeom} | ${p} | m${mi % 2} | 0,${r},0 | - | ${s}`)}`}
        </group>
      </group>
    </group>
  )
}

function HauntedTreeImpl({
  x,
  y = 0,
  z,
  scale,
  rotY,
  lean,
  kind,
  pineMat,
  leafMat,
  castTreeShadows = true,
  animateSway = true,
}: {
  x: number
  y?: number
  z: number
  scale: number
  rotY: number
  lean: number
  kind: 'pine' | 'gnarled' | 'willow'
  pineMat: ShaderMaterial
  leafMat: ShaderMaterial
  castTreeShadows?: boolean
  animateSway?: boolean
}) {
  const a = getSharedModelAssets()
  const M = P.getMats()
  const swayRef = useRef<Group>(null)
  const mossSwayRef = useRef<Group>(null)
  const phase = (x * 0.37 + z * 0.51) % (Math.PI * 2)
  const sh = castTreeShadows ? 1 : 0
  const m = {
    trunk: { ...M.bk, bumpScale: 0.08, roughness: 0.92, metalness: 0 },
    rock: { ...M.moss, bumpScale: 0.04, roughness: 0.92 },
    mush: { map: a.foliageBladeTex, color: '#d97706', roughness: 0.76 },
  }

  useFrame(({ clock }) => {
    if (!animateSway) {
      return
    }
    const t = clock.getElapsedTime()
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(t * 1.12 + phase) * 0.022
    }
    if (mossSwayRef.current) {
      mossSwayRef.current.rotation.z = Math.sin(t * 1.65 + phase) * 0.065
      mossSwayRef.current.rotation.x = Math.cos(t * 1.25 + phase * 1.3) * 0.04
    }
  })

  return (
    <group ref={swayRef} position={[x, y, z]} rotation={[lean, rotY, 0]} scale={scale}>
      <P.Sh r={1.38} />
      {P.m(m)`
        g ${a.treeTrunkGeom} | 0,-0.05,0 | trunk | - | ${castTreeShadows ? 3 : 2}
        g ${a.boulderGeom} | 0.42,0.1,0.28 | rock | - | 2 | 0.28
        g ${a.mushroomGeom} | -0.36,0.02,0.24 | mush | 0.15,0.5,-0.2 | - | 0.78
      `}
      {kind === 'pine' ? <PineTreeBody pineMat={pineMat} sh={sh} /> : null}
      {kind === 'willow' ? (
        <WillowTreeBody leafMat={leafMat} sh={sh} mossSwayRef={mossSwayRef} />
      ) : null}
      {kind === 'gnarled' ? (
        <OakTreeBody leafMat={leafMat} sh={sh} mossSwayRef={mossSwayRef} />
      ) : null}
    </group>
  )
}

export const HauntedTree = memo(HauntedTreeImpl)
