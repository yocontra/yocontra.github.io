import { useFrame } from '@react-three/fiber'
import { createRef, memo, type RefObject, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import type { GhostType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { KingBossGhostMesh } from './BossKingMesh.tsx'
import { DreadnoughtGhostMesh } from './BossMeshes.tsx'
import {
  FastGhostMesh,
  HeavyGhostMesh,
  LanternGhostMesh,
  SneakyGhostMesh,
} from './GhostMeshesA.tsx'
import {
  EmberGhostMesh,
  FrostGhostMesh,
  IronGhostMesh,
  PorcelainGhostMesh,
  RegenGhostMesh,
  ShipGhostMesh,
} from './GhostMeshesB.tsx'
import { SplitGhostMesh, WraithKnightGhostMesh } from './GhostMeshesC.tsx'
import {
  type GhostRigRefs,
  updateGhostRootMotion,
  updateGhostSecondaryAnim,
} from './ghostMotion.ts'

const numMap = (s: string) =>
  Object.fromEntries(
    s.split('|').map((r) => {
      const [k, v] = r.split(':')
      return [k, Number(v)]
    }),
  ) as Partial<Record<GhostType, number>>

const BAND_Y = numMap('dreadnought:1.85|boss:1.22|ship:0.92|wraith_knight:0.96')
const BAND_R = numMap(
  'dreadnought:1.18|ship:1.05|boss:0.88|wraith_knight:0.76|split:0.68|heavy:0.64|porcelain:0.64',
)
const GHOST_MESH_MAP: Record<GhostType, typeof KingBossGhostMesh> = {
  fast: FastGhostMesh,
  lantern: LanternGhostMesh,
  heavy: HeavyGhostMesh,
  sneaky: SneakyGhostMesh,
  split: SplitGhostMesh,
  iron: IronGhostMesh,
  regen: RegenGhostMesh,
  ship: ShipGhostMesh,
  ember: EmberGhostMesh,
  frost: FrostGhostMesh,
  porcelain: PorcelainGhostMesh,
  wraith_knight: WraithKnightGhostMesh,
  dreadnought: DreadnoughtGhostMesh,
  boss: KingBossGhostMesh,
}
const METRICS = Object.fromEntries(
  'dreadnought:2.15,3.65,1.38|boss:1.75,3.45,0.82|ship:1.75,3.55,1.15|heavy:1.2,2.45,0.56|porcelain:1.2,2.45,0.56|wraith_knight:1.2,2.45,0.56'
    .split('|')
    .map((r) => {
      const [k, v] = r.split(':')
      return [k, v.split(',').map(Number)]
    }),
) as Partial<Record<GhostType, readonly [number, number, number]>>
const RIG_KEYS =
  'headRef armLRef armRRef propPendulumRef tailOrShawlRef ornamentRef crownRef jawRef twinARef twinBRef tetherRef heartRef sailRef'.split(
    ' ',
  )

interface GhostStatusProps {
  type: GhostType
  isChilled: boolean
  isFrozen: boolean
  isBurning: boolean
  isAcid: boolean
  isWeak: boolean
  isHidden: boolean
  hpRatio: number
}

function GhostStatusOverlays({
  type,
  isChilled,
  isFrozen,
  isBurning,
  isAcid,
  isWeak,
  isHidden,
  hpRatio,
  ringZOff,
  burnFlamesRef,
}: GhostStatusProps & { ringZOff: number; burnFlamesRef: RefObject<Group | null> }) {
  const a = getSharedModelAssets()
  const [barWidth, barY] = METRICS[type] ?? [0.92, 2.12, 0.56]
  let hpColor = '#f87171'
  if (hpRatio > 0.5) {
    hpColor = '#4ade80'
  } else if (hpRatio > 0.25) {
    hpColor = '#fbbf24'
  }
  const fill = Math.max(0.02, hpRatio)
  return (
    <>
      {P.x`
        ${isHidden && type !== 'sneaky' && `br 0.5,0.65,20 | 0,0.22,0 | #c084fc,op=.65,ds,dw | ${-P.HPI},0,0`}
        ${(isChilled || isFrozen) && `br 0.46,0.62,20 | 0,${0.118 + ringZOff},0 | ${isFrozen ? '#e0f2fe' : '#38bdf8'},op=.88,ds,dw | ${-P.HPI},0,0`}
        ${isAcid && `br 0.52,0.66,20 | 0,${0.138 + ringZOff},0 | #4ade80,op=.86,ds,dw | ${-P.HPI},0,0`}
        ${isWeak && `br 0.6,0.72,20 | 0,${0.158 + ringZOff},0 | #f472b6,op=.84,ds,dw | ${-P.HPI},0,0`}
        ${(type === 'boss' || type === 'dreadnought') && `br 1.45,1.62,32 | 0,${0.106 + ringZOff},0 | #fbbf24,op=.42,ds,dw | ${-P.HPI},0,0`}
        ${hpRatio < 0.99 && `bp ${barWidth + 0.08},0.16 | 0,${barY},-0.015 | #020617,op=.85,ds`}
        ${hpRatio < 0.99 && `bp ${barWidth * fill},0.1 | ${-(barWidth * (1 - fill)) * 0.5},${barY},0.01 | ${hpColor},ds`}
        ${isFrozen && P.t`g ${a.iceCrystalClusterGeom} | 0,0.96,0 | #e0f2fe,e=#38bdf8,ei=1.15,r=.14,m=.12,op=.48`}
      `}
      {isBurning ? (
        <group ref={burnFlamesRef} position={[0, 0.35, 0]}>
          {P.x`${P.rN(3, (_, ang) => P.t`g ${a.flameGeom} | ${Math.cos(ang) * 0.4},0,${Math.sin(ang) * 0.4} | #fef08a,e=#f97316,ei=2.2 | - | - | 0.72`)}`}
        </group>
      ) : null}
    </>
  )
}

function GhostVisualImpl({
  ghostId = 0,
  isAcid = false,
  isArmored = false,
  isHitFlash = false,
  ...status
}: Omit<GhostStatusProps, 'isAcid'> & {
  ghostId?: number
  isAcid?: boolean
  isArmored?: boolean
  isHitFlash?: boolean
}) {
  const { type, isChilled, isFrozen, isBurning, isWeak, isHidden, hpRatio } = status
  const phase = useMemo(() => (ghostId * 1.618_033_988_7) % (Math.PI * 2), [ghostId])
  const [spawnAgeRef, animClockRef] = [useRef(0), useRef(0)]
  const [animRef, burnFlamesRef] = [useRef<Group>(null), useRef<Group>(null)]
  const rigRefs = useMemo(
    () => Object.fromEntries(RIG_KEYS.map((k) => [k, createRef()])) as unknown as GhostRigRefs,
    [],
  )
  const spec = GHOST_SPECS[type]

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08)
    if (spawnAgeRef.current < 1) {
      spawnAgeRef.current = Math.min(1, spawnAgeRef.current + dt * 2.5)
    }
    let timeRate = 1.0
    if (isFrozen) {
      timeRate = 0
    } else if (isChilled) {
      timeRate = 0.42
    }
    animClockRef.current += dt * timeRate
    const [t, sp] = [animClockRef.current + phase, spawnAgeRef.current]
    const spawnScale = sp < 1 ? 0.35 + (1 - (1 - sp) ** 3) * 0.65 : 1.0
    if (animRef.current) {
      updateGhostRootMotion(animRef.current, {
        type,
        t,
        spawnScale,
        hitTilt: isHitFlash ? -0.26 : 0,
        chillShiver: isChilled && !isFrozen ? Math.sin(t * 36) * 0.03 : 0,
        isHidden,
      })
    }
    if (!isFrozen) {
      updateGhostSecondaryAnim(type, rigRefs, t)
    }
    if (burnFlamesRef.current && isBurning) {
      burnFlamesRef.current.rotation.y = t * 3.5
      burnFlamesRef.current.scale.set(1, 0.85 + Math.sin(t * 16) * 0.22, 1)
    }
  })

  const pickCol = (chilled: string | null, burn: string, base: string) => {
    if (isHitFlash) {
      return '#ffffff'
    }
    if (isFrozen) {
      return chilled ?? '#38bdf8'
    }
    if (chilled && isChilled) {
      return chilled
    }
    return isBurning ? burn : base
  }
  const [bodyColor, emissiveColor] = [
    isFrozen ? '#e0f2fe' : pickCol('#67e8f9', '#fb923c', spec.color),
    pickCol(null, '#ea580c', spec.glow),
  ]

  const shadowR = (METRICS[type] ?? [0.92, 2.12, 0.56])[2]
  const ringZOff = (ghostId % 11) * 0.0018
  const [bandY, bandR] = [BAND_Y[type] ?? 0.72, BAND_R[type] ?? 0.52]
  const MeshComp = GHOST_MESH_MAP[type]

  return (
    <group scale={spec.scale * (isHitFlash ? 1.08 : 1.0)}>
      <P.Sh r={shadowR} y={0.098 + ringZOff} op={isHidden ? 0.12 : 0.42} />
      <group ref={animRef}>
        <MeshComp
          bodyColor={bodyColor}
          emissiveColor={emissiveColor}
          opacity={isHidden ? 0.22 : 0.94}
          isHidden={isHidden}
          isHitFlash={isHitFlash}
          isWeak={isWeak}
          hpRatio={hpRatio}
          rigRefs={rigRefs}
        />
        {isArmored
          ? P.x`
              t ${bandR},0.055,8,22 | 0,${bandY},0 | mt:c=#94a3b8,m=.78,r=.32 | ${P.HPI},0,0
              t ${bandR * 0.94},0.04,8,22 | 0,${bandY + 0.22},0 | #fbbf24,m=.72,r=.34 | ${P.HPI},0,0
            `
          : null}
      </group>
      <GhostStatusOverlays
        {...status}
        isAcid={isAcid}
        ringZOff={ringZOff}
        burnFlamesRef={burnFlamesRef}
      />
    </group>
  )
}

export const GhostVisual = memo(GhostVisualImpl)
