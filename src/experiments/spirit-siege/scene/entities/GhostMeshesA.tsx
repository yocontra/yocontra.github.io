import { memo, type RefObject } from 'react'
import type { Group } from 'three'
import type { MatStdProps, Vec3 } from '../../../shared/scene/meshParts.tsx'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import type { GhostMeshProps } from './ghostMotion.ts'

function GhostArms({
  armLRef,
  armRRef,
  pos,
  rot,
  cap,
  mat,
}: {
  armLRef: RefObject<Group | null>
  armRRef: RefObject<Group | null>
  pos: Vec3
  rot: Vec3
  cap: readonly [number, number]
  mat: MatStdProps
}) {
  return (
    <>
      <group ref={armLRef} position={[-pos[0], pos[1], pos[2]]}>
        {P.m([mat])`p ${cap[0]},${cap[1]},6,8 | - | #0 | ${rot.join(',')}`}
      </group>
      <group ref={armRRef} position={pos}>
        {P.m([mat])`p ${cap[0]},${cap[1]},6,8 | - | #0 | ${rot[0]},${rot[1]},${-rot[2]}`}
      </group>
    </>
  )
}

export const FastGhostMesh = memo(function FastGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const mat = { ...P.em(bodyColor, emissiveColor, 1.2), transparent: true, opacity }
  return (
    <group>
      {P.x`
        g ${a.fastWispGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=1.25,r=.3,op=${opacity},ds | - | 1
        bs 0.17,10,10 | 0,0.92,0 | #e0f2fe,op=${opacity * 0.9}
        ${P.sF((s) => [
          `n 0.1,0.48,10 | ${s * 0.28},1.2,0.18 | ${bodyColor},e=${emissiveColor},ei=1.2,op=${opacity * 0.85} | 0.55,${-s * 0.32},${-s * 0.65}`,
          `bs 0.072,10,10 | ${s * 0.12},1.07,-0.34 | #0f172a | 0,0,${s * 0.25}`,
          `bs 0.028,8,8 | ${s * 0.12 + 0.01},1.09,-0.4 | #ffffff`,
        ])}
        bs 0.075,10,10 | 0,0.9,-0.35 | #0f172a | - | - | 0.75,1.2,0.6
      `}
      <group ref={rigRefs.tailOrShawlRef}>
        <P.Gm
          g={a.ghostTailCurveGeom}
          mat={{ ...mat, emissiveIntensity: 1.25, roughness: 0.3, opacity: opacity * 0.88 }}
        />
      </group>
      <GhostArms
        armLRef={rigRefs.armLRef}
        armRRef={rigRefs.armRRef}
        pos={[0.35, 0.92, -0.12]}
        rot={[0.45, 0, 0.28]}
        cap={[0.055, 0.22]}
        mat={mat}
      />
    </group>
  )
})

export const LanternGhostMesh = memo(function LanternGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const arm = { ...P.em(bodyColor, emissiveColor, 1), transparent: true, opacity }
  return (
    <group>
      {P.x`g ${a.ghostSheetGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=.98,r=.38,op=${opacity},ds | - | 1`}
      <mesh position={[0, 0.96, 0]} castShadow>
        <cylinderGeometry args={[0.39, 0.56, 0.28, 16, 1, true]} />
        <meshStandardMaterial
          map={a.velvetTex}
          {...P.em('#0c6b52', '#047857', 0.45)}
          roughness={0.8}
          side={2}
          transparent
          opacity={opacity}
        />
      </mesh>
      <group ref={rigRefs.headRef} position={[0, 1.24, 0]}>
        {P.x`
          g ${a.ghostTopHatGeom} | 0,0.28,0.02 | velvet:c=#262b3d,r=.82,m=.08 | -0.1,0,0.14 | 1
          t 0.21,0.024,8,18 | 0.02,0.36,0.02 | br:m=.72,r=.32 | ${P.HPI - 0.1},0.14,0
          ${P.sF((s) => [`bs 0.072,10,10 | ${s * 0.12},0.02,-0.36 | #022c22`, `bs 0.036,8,8 | ${s * 0.12},0.02,-0.415 | #fef08a`])}
        `}
      </group>
      <group ref={rigRefs.armLRef} position={[-0.36, 1, -0.14]}>
        {P.m({ arm })`p 0.075,0.28,6,10 | 0,-0.12,-0.1 | arm | 0.75,0,0.32`}
      </group>
      <group ref={rigRefs.armRRef} position={[0.38, 1, -0.16]}>
        {P.m({ arm })`
          p 0.075,0.3,6,10 | 0,-0.04,-0.14 | arm | 1.05,0,-0.18
          g ${a.lanternCrookGeom} | 0.08,0.06,-0.26 | #273142,r=.42,m=.62 | - | 1
        `}
        <group ref={rigRefs.propPendulumRef} position={[0.08, 0.6, -0.6]}>
          <P.Gm
            g={a.victorianLanternGeom}
            pos={[0, -0.22, 0]}
            scale={0.92}
            mat={P.em('#fef08a', '#f59e0b', 2.2, { roughness: 0.28 })}
          />
        </group>
      </group>
    </group>
  )
})

export const HeavyGhostMesh = memo(function HeavyGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const m = P.mt(
    'a64=mt:c=#64748b,m=.65,r=.4 | a33=mt:c=#334155,m=.65,r=.4 | i4=mt:c=#475569,m=.72,r=.34 | i3=mt:c=#334155,m=.72,r=.34 | bone=bn:r=.48,m=0',
  )
  return (
    <group>
      {P.m(m)`
        g ${a.ghostSheetGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=.92,r=.46,op=${opacity} | - | 1 | 0.92,0.92,0.92
        g ${a.knightArmorCuirassGeom} | 0,0.7,0 | mt:c=#475569,m=.65,r=.4 | - | 1 | 1.14,1.06,1.14
        o 0.13,1 | 0,1.22,-0.5 | #fef08a,e=#ef4444,ei=2.2
      `}
      <group ref={rigRefs.armLRef} position={[-0.56, 1.32, 0]}>
        {P.m(m)`
          s 0.25,14,12 | - | a64 | - | 1
          p 0.11,0.34,6,10 | -0.06,-0.32,-0.14 | a33 | 0.45,0,0.14
        `}
      </group>
      <group ref={rigRefs.armRRef} position={[0.56, 1.32, 0]}>
        {P.m(m)`
          s 0.25,14,12 | - | a64 | - | 1
          p 0.11,0.34,6,10 | 0.06,-0.3,-0.16 | a33 | 0.65,0,-0.14
          s 0.1,10,10 | 0.08,-0.38,-0.32 | i4 | - | 1
        `}
        <group ref={rigRefs.propPendulumRef} position={[0.08, -0.38, -0.32]}>
          <P.Gm g={a.shackleChainGeom} scale={[1, 0.76, 1]} mat={m.i4} castShadow />
          <group position={[0.02, -0.56, -0.1]}>
            {P.m(m)`
              s 0.18,12,10 | - | i3 | - | 1
              t 0.2,0.032,8,14 | - | #f87171,e=#ef4444,ei=1.8
            `}
          </group>
        </group>
      </group>
      <group ref={rigRefs.headRef} position={[0, 1.56, 0]}>
        {P.m(m)`
          c 0.27,0.35,0.48,14 | 0,0.14,0 | i3 | - | 1
          ${P.s((s) => `bb 0.13,0.055,0.05 | ${s * 0.12},0.14,-0.355 | #fef08a | 0,0,${s * 0.18}`)}
          g ${a.knightHornLGeom} | 0,-1.5,0 | bone | - | 1
          g ${a.knightHornRGeom} | 0,-1.5,0 | bone | - | 1
        `}
        <mesh position={[0, 0.38, 0]} castShadow>
          <sphereGeometry args={[0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial {...m.i3} />
        </mesh>
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        {P.x`t 0.78,0.065,10,22 | - | mt:c=#ffffff,m=.72,r=.34 | ${Math.PI / 2.2},0.25,0`}
        {[-0.78, 0.78].map((sx) => (
          <mesh key={sx} position={[sx, 0, 0]}>
            <dodecahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#f87171" emissive="#ef4444" emissiveIntensity={1.7} />
          </mesh>
        ))}
      </group>
    </group>
  )
})

export const SneakyGhostMesh = memo(function SneakyGhostMeshImpl({
  bodyColor,
  emissiveColor,
  opacity,
  isHidden,
  rigRefs,
}: GhostMeshProps) {
  const a = getSharedModelAssets()
  const mat = { ...P.em(bodyColor, emissiveColor, 1.1), transparent: true, opacity }
  const shawl = `#c4b5fd,e=#7c3aed,ei=1.1,op=${opacity * 0.72}`
  return (
    <group>
      {P.x`g ${a.sneakyCloakGeom} | - | cloth:c=${bodyColor},e=${emissiveColor},ei=${isHidden ? 0.5 : 1.2},r=.38,op=${opacity},ds | - | 1`}
      <group ref={rigRefs.headRef} position={[0, 1.24, -0.02]}>
        {P.x`
          t 0.25,0.085,10,18 | 0,0.02,-0.16 | #2e1065,e=#6d28d9,ei=.65,op=${opacity} | 0.25,0,0
          ${P.sF((s) => [`bb 0.09,0.04,0.04 | ${s * 0.08},0.03,-0.37 | #1e1b4b | 0,0,${-s * 0.22}`, `bs 0.022,6,6 | ${s * 0.08},0.03,-0.395 | #f0abfc`])}
          g ${a.porcelainMaskGeom} | 0,-0.02,-0.17 | porc:c=#ffffff,r=.28,op=${Math.min(1, opacity + 0.06)} | 0,${Math.PI},0
        `}
        <mesh position={[0, -0.09, -0.36]}>
          <torusGeometry args={[0.055, 0.015, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#1e1b4b" />
        </mesh>
      </group>
      <GhostArms
        armLRef={rigRefs.armLRef}
        armRRef={rigRefs.armRRef}
        pos={[0.3, 0.96, -0.18]}
        rot={[0.9, 0, 0.25]}
        cap={[0.055, 0.3]}
        mat={mat}
      />
      <group ref={rigRefs.tailOrShawlRef} position={[0, 1.15, 0.16]}>
        {P.x`${P.s((s) => P.t`g ${a.shawlRibbonGeom} | ${s * 0.18},${s > 0 ? -0.04 : 0},0 | ${shawl} | 0,${s * 0.18},0`)}`}
      </group>
      <group ref={rigRefs.ornamentRef} position={[0, 0.85, 0]}>
        {P.x`t 0.6,0.032,8,22 | - | #d8b4fe,e=#a855f7,ei=1.6,op=${opacity} | ${Math.PI / 2.1},0.2,0`}
      </group>
    </group>
  )
})
