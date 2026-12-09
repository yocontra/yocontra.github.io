import { useFrame } from '@react-three/fiber'
import { memo, type RefObject, useMemo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import type { GhostType } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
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
  type GhostMeshProps,
  type GhostRigRefs,
  updateGhostRootMotion,
  updateGhostSecondaryAnim,
} from './ghostMotion.ts'

const FLAME_INDICES = [0, 1, 2] as const

const BAND_Y_BY_TYPE: Partial<Record<GhostType, number>> = {
  dreadnought: 1.85,
  boss: 1.22,
  ship: 0.92,
  wraith_knight: 0.96,
}

const BAND_R_BY_TYPE: Partial<Record<GhostType, number>> = {
  dreadnought: 1.18,
  ship: 1.05,
  boss: 0.88,
  wraith_knight: 0.76,
  split: 0.68,
  heavy: 0.64,
  porcelain: 0.64,
}

function getGhostLayoutMetrics(type: GhostType) {
  let barWidth = 0.92
  let barY = 2.12
  let shadowR = 0.56
  if (type === 'dreadnought') {
    barWidth = 2.15
    barY = 3.65
    shadowR = 1.38
  } else if (type === 'boss') {
    barWidth = 1.75
    barY = 3.45
    shadowR = 0.82
  } else if (type === 'ship') {
    barWidth = 1.75
    barY = 3.55
    shadowR = 1.15
  } else if (type === 'heavy' || type === 'porcelain' || type === 'wraith_knight') {
    barWidth = 1.2
    barY = 2.45
  }
  return { barWidth, barY, shadowR }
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
}: {
  type: GhostType
  isChilled: boolean
  isFrozen: boolean
  isBurning: boolean
  isAcid: boolean
  isWeak: boolean
  isHidden: boolean
  hpRatio: number
  ringZOff: number
  burnFlamesRef: RefObject<Group | null>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const { barWidth, barY } = getGhostLayoutMetrics(type)
  let hpColor = '#f87171'
  if (hpRatio > 0.5) {
    hpColor = '#4ade80'
  } else if (hpRatio > 0.25) {
    hpColor = '#fbbf24'
  }

  return (
    <>
      {isHidden && type !== 'sneaky' ? (
        <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.65, 20]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.65} side={DoubleSide} />
        </mesh>
      ) : null}
      {isFrozen ? (
        <mesh geometry={assets.iceCrystalClusterGeom} position={[0, 0.96, 0]}>
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={1.15}
            roughness={0.14}
            metalness={0.12}
            transparent
            opacity={0.48}
          />
        </mesh>
      ) : null}
      {isBurning ? (
        <group ref={burnFlamesRef} position={[0, 0.35, 0]}>
          {FLAME_INDICES.map((k) => {
            const a = (k * Math.PI * 2) / 3
            return (
              <mesh
                key={`bf-${k}`}
                geometry={assets.flameGeom}
                position={[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4]}
                scale={0.72}
              >
                <meshStandardMaterial color="#fef08a" emissive="#f97316" emissiveIntensity={2.2} />
              </mesh>
            )
          })}
        </group>
      ) : null}
      {isChilled || isFrozen ? (
        <mesh position={[0, 0.118 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.62, 20]} />
          <meshBasicMaterial
            color={isFrozen ? '#e0f2fe' : '#38bdf8'}
            transparent
            opacity={0.88}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {isAcid ? (
        <mesh position={[0, 0.138 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.66, 20]} />
          <meshBasicMaterial
            color="#4ade80"
            transparent
            opacity={0.86}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {isWeak ? (
        <mesh position={[0, 0.158 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.6, 0.72, 20]} />
          <meshBasicMaterial
            color="#f472b6"
            transparent
            opacity={0.84}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {type === 'boss' || type === 'dreadnought' ? (
        <mesh position={[0, 0.106 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.45, 1.62, 32]} />
          <meshBasicMaterial
            color="#fbbf24"
            transparent
            opacity={0.42}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {hpRatio < 0.99 ? (
        <group position={[0, barY, 0]}>
          <mesh position={[0, 0, -0.015]}>
            <planeGeometry args={[barWidth + 0.08, 0.16]} />
            <meshBasicMaterial color="#020617" transparent opacity={0.85} side={DoubleSide} />
          </mesh>
          <mesh position={[-(barWidth * (1 - Math.max(0.02, hpRatio))) * 0.5, 0, 0.01]}>
            <planeGeometry args={[barWidth * Math.max(0.02, hpRatio), 0.1]} />
            <meshBasicMaterial color={hpColor} side={DoubleSide} />
          </mesh>
        </group>
      ) : null}
    </>
  )
}

function GhostArchetypeMesh({ type, meshProps }: { type: GhostType; meshProps: GhostMeshProps }) {
  switch (type) {
    case 'fast':
      return <FastGhostMesh {...meshProps} />
    case 'lantern':
      return <LanternGhostMesh {...meshProps} />
    case 'heavy':
      return <HeavyGhostMesh {...meshProps} />
    case 'sneaky':
      return <SneakyGhostMesh {...meshProps} />
    case 'split':
      return <SplitGhostMesh {...meshProps} />
    case 'iron':
      return <IronGhostMesh {...meshProps} />
    case 'regen':
      return <RegenGhostMesh {...meshProps} />
    case 'ship':
      return <ShipGhostMesh {...meshProps} />
    case 'ember':
      return <EmberGhostMesh {...meshProps} />
    case 'frost':
      return <FrostGhostMesh {...meshProps} />
    case 'porcelain':
      return <PorcelainGhostMesh {...meshProps} />
    case 'wraith_knight':
      return <WraithKnightGhostMesh {...meshProps} />
    case 'dreadnought':
      return <DreadnoughtGhostMesh {...meshProps} />
    default:
      return <KingBossGhostMesh {...meshProps} />
  }
}

/** Studio-Sculpted Paranormal Ghost Characters (authored facing -Z, resting cleanly above Y = 0). */
function GhostVisualImpl({
  ghostId = 0,
  type,
  isChilled,
  isFrozen,
  isBurning,
  isAcid = false,
  isWeak,
  isHidden,
  isArmored = false,
  isHitFlash = false,
  hpRatio,
}: {
  ghostId?: number
  type: GhostType
  isChilled: boolean
  isFrozen: boolean
  isBurning: boolean
  isAcid?: boolean
  isWeak: boolean
  isHidden: boolean
  isArmored?: boolean
  isHitFlash?: boolean
  hpRatio: number
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const phase = useMemo(() => (ghostId * 1.618_033_988_7) % (Math.PI * 2), [ghostId])
  const spawnAgeRef = useRef(0)
  const animClockRef = useRef(0)

  const animRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const armLRef = useRef<Group>(null)
  const armRRef = useRef<Group>(null)
  const propPendulumRef = useRef<Group>(null)
  const tailOrShawlRef = useRef<Group>(null)
  const ornamentRef = useRef<Group>(null)
  const crownRef = useRef<Group>(null)
  const jawRef = useRef<Group>(null)
  const twinARef = useRef<Group>(null)
  const twinBRef = useRef<Group>(null)
  const tetherRef = useRef<Mesh>(null)
  const heartRef = useRef<Mesh>(null)
  const sailRef = useRef<Mesh>(null)
  const burnFlamesRef = useRef<Group>(null)

  const rigRefs = useMemo<GhostRigRefs>(
    () => ({
      headRef,
      armLRef,
      armRRef,
      propPendulumRef,
      tailOrShawlRef,
      ornamentRef,
      crownRef,
      jawRef,
      twinARef,
      twinBRef,
      tetherRef,
      heartRef,
      sailRef,
    }),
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
    const t = animClockRef.current + phase
    const sp = spawnAgeRef.current
    const spawnScale = sp < 1 ? 0.35 + (1 - (1 - sp) ** 3) * 0.65 : 1.0
    const hitTilt = isHitFlash ? -0.26 : 0
    const chillShiver = isChilled && !isFrozen ? Math.sin(t * 36) * 0.03 : 0

    if (animRef.current) {
      updateGhostRootMotion(animRef.current, {
        type,
        t,
        spawnScale,
        hitTilt,
        chillShiver,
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

  let bodyColor = spec.color
  if (isHitFlash) {
    bodyColor = '#ffffff'
  } else if (isFrozen) {
    bodyColor = '#e0f2fe'
  } else if (isChilled) {
    bodyColor = '#67e8f9'
  } else if (isBurning) {
    bodyColor = '#fb923c'
  }

  let emissiveColor = spec.glow
  if (isHitFlash) {
    emissiveColor = '#ffffff'
  } else if (isFrozen) {
    emissiveColor = '#38bdf8'
  } else if (isBurning) {
    emissiveColor = '#ea580c'
  }

  const opacity = isHidden ? 0.22 : 0.94
  const { shadowR } = getGhostLayoutMetrics(type)
  const ringZOff = (ghostId % 11) * 0.0018
  const bandY = BAND_Y_BY_TYPE[type] ?? 0.72
  const bandR = BAND_R_BY_TYPE[type] ?? 0.52

  return (
    <group scale={spec.scale * (isHitFlash ? 1.08 : 1.0)}>
      <mesh position={[0, 0.098 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[shadowR, 18]} />
        <meshBasicMaterial
          color="#020617"
          transparent
          opacity={isHidden ? 0.12 : 0.42}
          depthWrite={false}
        />
      </mesh>
      <group ref={animRef}>
        <GhostArchetypeMesh
          type={type}
          meshProps={{
            bodyColor,
            emissiveColor,
            opacity,
            isHidden,
            isHitFlash,
            isWeak,
            hpRatio,
            rigRefs,
          }}
        />
        {isArmored ? (
          <group position={[0, bandY, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[bandR, 0.055, 8, 22]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#94a3b8"
                metalness={0.78}
                roughness={0.32}
              />
            </mesh>
            <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[bandR * 0.94, 0.04, 8, 22]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.72} roughness={0.34} />
            </mesh>
          </group>
        ) : null}
      </group>
      <GhostStatusOverlays
        type={type}
        isChilled={isChilled}
        isFrozen={isFrozen}
        isBurning={isBurning}
        isAcid={isAcid}
        isWeak={isWeak}
        isHidden={isHidden}
        hpRatio={hpRatio}
        ringZOff={ringZOff}
        burnFlamesRef={burnFlamesRef}
      />
    </group>
  )
}

export const GhostVisual = memo(GhostVisualImpl)
