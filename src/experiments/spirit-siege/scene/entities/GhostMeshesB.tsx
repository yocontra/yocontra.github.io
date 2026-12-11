import { memo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { GhostMeshProps } from './ghostMotion.ts'

const SHIP_PORTS = [
  [-0.55, 0.8],
  [0, 0.87],
  [0.55, 0.81],
] as const

export const IronGhostMesh = memo(function IronGhostMeshImpl({
  opacity,
  isHidden,
  isHitFlash,
  isWeak,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  let tint = '#e2e8f0'
  if (isHitFlash) {
    tint = '#ffffff'
  } else if (isWeak) {
    tint = '#67e8f9'
  }
  return (
    <group>
      {P.x`
        g ${a.ironHelmGeom} | - | furnace:c=${tint},m=.76,r=.34,${isHidden ? 'op' : 'o'}=${opacity} | - | 1
        t 0.45,0.048,8,18 | 0,1.22,0 | #b45309,r=.32,m=.75 | ${P.HPI},0,0
        c 0.11,0.15,0.24,10 | 0,1.72,0 | #334155,r=.36,m=.78 | - | 1
        bb 0.38,0.11,0.06 | 0,1.06,-0.44 | #1e293b
        ${P.s((s) => `bb 0.11,0.055,0.03 | ${s * 0.1},1.06,-0.475 | #fb923c`)}
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 0.72, 0]}>
        {P.x`${P.rN(3, (_, ang, c, s) => `b 0.1,0.34,0.24 | ${c * 0.62},0,${s * 0.62} | mt:c=#64748b | 0,${-ang},0`)}`}
      </group>
    </group>
  )
})

export const RegenGhostMesh = memo(function RegenGhostMeshImpl({
  bodyColor,
  emissiveColor,
  isHidden,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const op = isHidden ? 0.18 : 0.62
  return (
    <group>
      {P.x`
        g ${a.ghostSheetGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=.82,r=.34,dw,op=${op} | - | 1
        ${P.s((s) => `bs 0.068,8,8 | ${s * 0.12},1.24,-0.365 | #dcfce7`)}
      `}
      <mesh ref={rigRefs.heartRef} geometry={a.heartCoreGeom} position={[0, 1.02, -0.05]}>
        <meshStandardMaterial
          color="#4ade80"
          emissive="#22c55e"
          emissiveIntensity={2.2}
          roughness={0.22}
        />
      </mesh>
      <group ref={rigRefs.ornamentRef} position={[0, 1, 0]}>
        {P.x`${P.rN(3, (k, _ang, c, s) => `o 0.095,0 | ${c * 0.6},${Math.sin(k * 2) * 0.2},${s * 0.6} | #86efac,e=#4ade80,ei=2`)}`}
      </group>
    </group>
  )
})

export const ShipGhostMesh = memo(function ShipGhostMeshImpl({
  isHitFlash,
  hpRatio,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const lowHp = hpRatio < 0.45
  let hullColor = '#1e3a4c'
  if (isHitFlash) {
    hullColor = '#ffffff'
  } else if (lowHp) {
    hullColor = '#7f1d1d'
  }
  const m = P.mt('w84=wd:r=.84 | cn=ir:c=#1e293b')
  const sailMat = {
    map: a.shipSailTex,
    emissiveMap: a.shipSailTex,
    ...P.em(lowHp ? '#fda4af' : '#ccfbf1', lowHp ? '#e11d48' : '#14b8a6', 0.95),
    roughness: 0.42,
    opacity: 0.9,
    side: 2 as const,
    transparent: true,
  }
  return (
    <group>
      {P.m(m)`
        g ${a.shipHullGeom} | - | wd:c=${hullColor},e=${lowHp ? '#991b1b' : '#0d9488'},ei=${lowHp ? 0.55 : 0.45},r=.72 | - | 3
        b 1.1,0.72,0.86 | 0,1.28,0.92 | wd:c=#1e293b,r=.78 | - | 1
        ${[-0.32, 0, 0.32].map((wx) => `bb 0.2,0.28,0.04 | ${wx},1.32,1.36 | #5eead4`)}
        ${P.sF((s) =>
          SHIP_PORTS.flatMap(([pz, px]) => [
            `c 0.055,0.07,0.16,8 | ${s * px},0.76,${pz} | cn | 0,0,${P.HPI}`,
            `bs 0.055,8,8 | ${s * (px + 0.085)},0.76,${pz} | #fde047`,
          ]),
        )}
        c 0.075,0.11,2.35,10 | 0,1.85,-0.05 | w84 | - | 1
        c 0.048,0.052,1.75,8 | 0,2.55,-0.08 | w84 | 0,0,${P.HPI}
        c 0.22,0.16,0.24,10 | 0,2.95,-0.05 | w84
        c 0.035,0.07,1,8 | 0,1.05,-1.72 | w84 | ${P.HPI - 0.3},0,0
      `}
      <mesh ref={rigRefs.sailRef} geometry={a.shipSailGeom} position={[0, 1.85, -0.14]} castShadow>
        <meshStandardMaterial {...sailMat} />
      </mesh>
      <group ref={rigRefs.propPendulumRef} position={[0, 1.18, -2.14]}>
        <P.Gm
          g={a.victorianLanternGeom}
          pos={[0, -0.2, 0]}
          scale={0.95}
          mat={P.em('#fef08a', '#2dd4bf', 2.4)}
        />
      </group>
    </group>
  )
})

export const EmberGhostMesh = memo(function EmberGhostMeshImpl({
  opacity,
  isHitFlash,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  return (
    <group>
      {P.x`
        g ${a.ghostSheetGeom} | - | cloth:c=${isHitFlash ? '#ffffff' : '#ea580c'},e=#f97316,ei=1.45,r=.34,op=${opacity},ds | - | 1
        t 0.42,0.055,8,16 | 0,1,0 | #1e293b,r=.36,m=.78 | ${P.HPI},0,0
        ${P.s((s) => `bs 0.072,8,8 | ${s * 0.12},1.24,-0.365 | #fef9c3`)}
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 1.56, 0]}>
        {P.x`${P.rN(4, (_, _ang, c, s) => P.t`g ${a.flameGeom} | ${c * 0.34},0,${s * 0.34} | #fef08a,e=#f97316,ei=2.3 | - | - | 0.75`)}`}
      </group>
    </group>
  )
})

export const FrostGhostMesh = memo(function FrostGhostMeshImpl({
  opacity,
  isHitFlash,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  return (
    <group>
      {P.x`
        g ${a.sneakyCloakGeom} | - | cloth:c=${isHitFlash ? '#ffffff' : '#bae6fd'},e=#0ea5e9,ei=1.15,r=.22,op=${opacity},ds | - | 1
        ${P.s((s) => `bs 0.064,8,8 | ${s * 0.1},1.24,-0.285 | #0c4a6e`)}
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 1.15, 0]}>
        {P.x`${P.rN(4, (k, _a0, c, s) => `o 0.14,0 | ${c * 0.56},0.05,${s * 0.56} | #f0f9ff,e=#38bdf8,ei=1.8 | 0.2,${k * P.HPI},0`)}`}
      </group>
      <group position={[0, 1.56, 0]}>
        {P.x`
          t 0.2,0.032,6,16 | - | #e0f2fe,e=#38bdf8,ei=1.6 | ${P.HPI},0,0
          ${P.rN(4, (_, __, c, s) => `n 0.055,0.28,5 | ${c * 0.19},0.14,${s * 0.19} | #f0f9ff,e=#7dd3fc,ei=1.7`)}
        `}
      </group>
    </group>
  )
})

export const PorcelainGhostMesh = memo(function PorcelainGhostMeshImpl({
  opacity,
  isHidden,
  isHitFlash,
  hpRatio,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const cracked = hpRatio < 0.55
  const helmMat = `porc:c=${!isHitFlash && cracked ? '#e9d5ff' : '#ffffff'},e=${cracked ? '#9333ea' : '#7c3aed'},ei=${cracked ? 0.9 : 0.22},r=.22,m=.12,${isHidden ? 'op' : 'o'}=${opacity}`
  return (
    <group>
      {P.x`
        g ${a.ironHelmGeom} | - | ${helmMat} | - | 1 | 1.08,1.06,1.08
        t 0.51,0.055,8,20 | 0,1.26,0 | br | ${P.HPI},0,0
        ${P.s((s) => `bb 0.13,0.06,0.04 | ${s * 0.13},1.12,-0.485 | #6b21a8`)}
      `}
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        {P.x`t 0.68,0.04,8,22 | - | #c084fc,e=#a855f7,ei=1.8 | ${Math.PI / 2.2},0.3,0`}
      </group>
    </group>
  )
})
