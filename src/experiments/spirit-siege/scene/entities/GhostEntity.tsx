import { useFrame } from '@react-three/fiber'
import { memo, type RefObject, useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import type { GhostType } from '../../types.ts'
import { applyPrimaryTint, cloneGlbScene, GlbModel, useGlbAsset } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { updateGhostRootMotion } from './ghostMotion.ts'

const GHOST_STEM: Record<GhostType, string> = {
  fast: 'ghost-fast',
  lantern: 'ghost-lantern',
  heavy: 'ghost-heavy',
  sneaky: 'ghost-sneaky',
  split: 'ghost-split',
  iron: 'ghost-iron',
  regen: 'ghost-regen',
  ship: 'ghost-ship',
  ember: 'ghost-flame',
  frost: 'ghost-frost',
  porcelain: 'ghost-porcelain',
  wraith_knight: 'ghost-wraith',
  dreadnought: 'ghost-dreadnought',
  boss: 'ghost-boss',
}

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
const METRICS = Object.fromEntries(
  'dreadnought:2.15,3.65,1.38|boss:1.75,3.45,0.82|ship:1.75,3.55,1.15|heavy:1.2,2.45,0.56|porcelain:1.2,2.45,0.56|wraith_knight:1.2,2.45,0.56'
    .split('|')
    .map((r) => {
      const [k, v] = r.split(':')
      return [k, v.split(',').map(Number)]
    }),
) as Partial<Record<GhostType, readonly [number, number, number]>>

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
      `}
      {isFrozen ? (
        <GlbModel
          stem="ghost-frozen-shell"
          castShadow={false}
          receiveShadow={false}
          disableRaycast
        />
      ) : null}
      {isBurning ? (
        <group ref={burnFlamesRef}>
          <GlbModel
            stem="ghost-burn-flames"
            castShadow={false}
            receiveShadow={false}
            disableRaycast
          />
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
  const { type, isChilled, isFrozen, isBurning, isHidden } = status
  const phase = useMemo(() => (ghostId * 1.618_033_988_7) % (Math.PI * 2), [ghostId])
  const [spawnAgeRef, animClockRef] = [useRef(0), useRef(0)]
  const [animRef, burnFlamesRef, propRef] = [
    useRef<Group>(null),
    useRef<Group>(null),
    useRef<Group>(null),
  ]
  const spec = GHOST_SPECS[type]

  const stem = GHOST_STEM[type]
  const asset = useGlbAsset(stem)
  const cloned = useMemo(() => {
    if (!asset) {
      return null
    }
    return cloneGlbScene(asset, {
      castShadow: true,
      receiveShadow: false,
      clonePrimaryMat: true,
      disableRaycast: true,
    })
  }, [asset])
  useEffect(() => () => cloned?.dispose(), [cloned])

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
  const bodyColor = isFrozen ? '#e0f2fe' : pickCol('#67e8f9', '#fb923c', spec.color)
  const emissiveColor = pickCol(null, '#ea580c', spec.glow)
  const bodyOpacity = isHidden ? 0.24 : 0.94

  useEffect(() => {
    if (!cloned) {
      return
    }
    let emissiveIntensity = 1.05
    if (isHitFlash) {
      emissiveIntensity = 2.4
    } else if (isBurning) {
      emissiveIntensity = 1.5
    }
    applyPrimaryTint(cloned.primaryMats, {
      colorHex: bodyColor,
      emissiveHex: emissiveColor,
      emissiveIntensity,
      opacity: bodyOpacity,
    })
  }, [cloned, bodyColor, emissiveColor, bodyOpacity, isHitFlash, isBurning])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08)
    spawnAgeRef.current = Math.min(1, spawnAgeRef.current + dt * 2.5)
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
    const propObj = propRef.current
    if (propObj && !isFrozen) {
      const spinRates: Record<string, () => void> = {
        dreadnought: () => {
          propObj.rotation.z = t * 8.5
        },
        boss: () => {
          propObj.rotation.y = t * 1.4
        },
        lantern: () => {
          propObj.rotation.z = Math.sin(t * 2.8) * 0.22
        },
      }
      spinRates[type]?.()
    }
    if (burnFlamesRef.current && isBurning) {
      burnFlamesRef.current.rotation.y = t * 3.5
      burnFlamesRef.current.scale.set(1, 0.85 + Math.sin(t * 16) * 0.22, 1)
    }
  })

  const shadowR = (METRICS[type] ?? [0.92, 2.12, 0.56])[2]
  const ringZOff = (ghostId % 11) * 0.0018
  const [bandY, bandR] = [BAND_Y[type] ?? 0.72, BAND_R[type] ?? 0.52]

  return (
    <group scale={spec.scale * (isHitFlash ? 1.08 : 1.0)}>
      <P.Sh r={shadowR} y={0.098 + ringZOff} op={isHidden ? 0.12 : 0.42} />
      <group ref={animRef}>
        {cloned ? <primitive object={cloned.root} /> : null}
        {type === 'lantern' ? (
          <group ref={propRef} position={[0.46, 1.6, -0.76]}>
            <GlbModel stem="ghost-prop-lantern" castShadow={false} disableRaycast />
          </group>
        ) : null}
        {type === 'dreadnought' ? (
          <group ref={propRef} position={[0, 1.85, 1.96]}>
            <GlbModel stem="ghost-prop-dreadnought-propeller" castShadow={false} disableRaycast />
          </group>
        ) : null}
        {type === 'boss' ? (
          <group ref={propRef} position={[0, 1.24, 0]}>
            <GlbModel stem="ghost-prop-boss-ring" castShadow={false} disableRaycast />
          </group>
        ) : null}
        {isArmored ? (
          <GlbModel
            stem="ghost-armor-band"
            position={[0, bandY, 0]}
            scale={bandR}
            castShadow={false}
            disableRaycast
          />
        ) : null}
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
