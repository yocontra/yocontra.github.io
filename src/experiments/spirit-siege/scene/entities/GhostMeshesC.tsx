import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { GhostMeshProps } from './ghostMotion.ts'

const HORSE_LEGS = [
  [-0.22, 0.48, -0.44],
  [0.22, 0.48, -0.44],
  [-0.22, 0.48, 0.44],
  [0.22, 0.48, 0.44],
] as const

export const SplitGhostMesh = memo(function SplitGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  return (
    <group>
      <group ref={rigRefs.twinARef} position={[-0.28, 0.06, 0]}>
        {P.x`
          g ${a.fastWispGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=1.2,r=.3,ds,op=${opacity} | - | 1 | 0.78
          ${P.s((s) => `bs 0.052,8,8 | ${s * 0.08},0.86,-0.25 | #0f172a`)}
        `}
        <mesh position={[0, 0.75, -0.25]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.065, 0.016, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      </group>
      <group ref={rigRefs.twinBRef} position={[0.28, 0.12, 0]}>
        {P.x`
          g ${a.fastWispGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=1.2,r=.3,ds,op=${opacity} | - | 1 | 0.72
          ${P.s((s) => `bs 0.055,8,8 | ${s * 0.08},0.8,-0.23 | #0f172a`)}
          bs 0.048,8,8 | 0,0.68,-0.23 | #0f172a
        `}
      </group>
      <mesh ref={rigRefs.tetherRef} geometry={a.twinTetherGeom} position={[0, 0.86, 0]}>
        <meshStandardMaterial
          color="#ecfccb"
          emissive="#a3e635"
          emissiveIntensity={2}
          transparent
          opacity={0.92}
        />
      </mesh>
    </group>
  )
})

export const WraithKnightGhostMesh = memo(function WraithKnightGhostMeshImpl({
  opacity,
  rigRefs,
  isHitFlash,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const m = P.mt('leg=#2e296e,e=#4f46e5,ei=.9 | hoof=#38bdf8,e=#0ea5e9,ei=2')
  return (
    <group>
      {P.m(m)`
        p 0.32,0.78,8,14 | 0,0.96,0 | cloth:c=${isHitFlash ? '#ffffff' : '#2e296e'},e=#4f46e5,ei=.8,r=.36,op=${opacity} | ${P.HPI},0,0 | 1
        c 0.24,0.31,0.36,10 | 0,0.98,-0.48 | mt:c=#475569 | 0.3,0,0 | 1
        c 0.14,0.22,0.58,10 | 0,1.28,-0.48 | cloth:c=#2e296e,e=#4f46e5,ei=.8,op=${opacity} | -0.44,0,0 | 1
        p 0.15,0.28,6,10 | 0,1.52,-0.76 | cloth:c=#3b3696,e=#6366f1,ei=.95,op=${opacity} | ${P.HPI + 0.32},0,0 | 1
        ${P.sF((s) => [
          `n 0.045,0.16,6 | ${s * 0.1},1.72,-0.64 | #3b3696,e=#6366f1,ei=.9 | -0.2,0,${-s * 0.2}`,
          `bs 0.048,8,8 | ${s * 0.115},1.55,-0.94 | #38bdf8`,
        ])}
        ${HORSE_LEGS.flatMap(([lx, ly, lz]) => [
          `c 0.068,0.055,0.46,8 | ${lx},${ly + 0.08},${lz} | leg`,
          `c 0.058,0.08,0.14,8 | ${lx},${ly - 0.18},${lz} | hoof`,
        ])}
        g ${a.ghostTailCurveGeom} | 0,0.28,0.56 | #67e8f9,e=#0ea5e9,ei=1.5,op=${opacity * 0.9} | - | - | 0.9,0.9,0.85
        g ${a.ghostSheetGeom} | 0,1.04,0.14 | mantle:c=#4338ca,e=#6366f1,ei=.85,op=${opacity},ds | - | 1 | 0.72,0.64,0.72
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 2.22, 0.14]}>
        {P.x`g ${a.victorianLanternGeom} | - | #bae6fd,e=#0ea5e9,ei=2.4 | - | - | 0.76`}
      </group>
    </group>
  )
})
