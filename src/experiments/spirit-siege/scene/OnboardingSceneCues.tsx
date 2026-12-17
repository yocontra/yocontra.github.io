import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { memo, useRef } from 'react'
import { DoubleSide, type Group, type Mesh } from 'three'
import { TOWER_SPECS } from '../config/towers.ts'
import type { HouseMapDef, OnboardingStep, PlacedTower, Position3D, TowerType } from '../types.ts'
import { TowerPlacementGhost } from './entities/TowerEntity.tsx'
import type { SceneRuntimeRefs } from './sceneTypes.ts'
import { ArcaneRangeRing, OnboardingBeacon } from './TacticalHelpers.tsx'

const BADGE_STYLE_BASE = {
  fontFamily: "'Cinzel', Georgia, serif",
  backgroundImage: 'linear-gradient(180deg, rgba(24, 17, 31, 0.94) 0%, rgba(11, 8, 16, 0.96) 100%)',
} as const

function WorldBadgePill({
  label,
  accent,
  textColor,
}: {
  label: string
  accent: string
  textColor: string
}) {
  return (
    <div
      className="ss-coach-bob px-2 py-0.5 rounded-full border-2 font-extrabold text-[10px] tracking-[0.08em] uppercase whitespace-nowrap shadow-lg"
      style={{
        ...BADGE_STYLE_BASE,
        borderColor: accent,
        color: textColor,
        boxShadow: `0 4px 12px rgba(0,0,0,0.8), 0 0 10px ${accent}55`,
      }}
    >
      {label}
    </div>
  )
}

function WorldLandmarkBadge({
  position,
  label,
  accent,
  textColor,
  yOffset,
}: {
  position: Position3D
  label: string
  accent: string
  textColor: string
  yOffset: number
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3.2) * 0.08
      ringRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group position={position}>
      <mesh
        ref={ringRef}
        position={[0, 0.14, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[1.35, 1.56, 28]} />
        <meshBasicMaterial color={accent} transparent opacity={0.55} side={DoubleSide} />
      </mesh>
      <Html
        position={[0, yOffset, 0]}
        center
        zIndexRange={[8, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <WorldBadgePill label={label} accent={accent} textColor={textColor} />
      </Html>
    </group>
  )
}

function PlacementHologramBeacon({
  position,
  towerType,
}: {
  position: Position3D
  towerType: TowerType
}) {
  const spec = TOWER_SPECS[towerType]
  return (
    <group position={position}>
      <OnboardingBeacon position={[0, 0, 0]} color="#fbbf24" />
      <TowerPlacementGhost type={towerType} />
      <ArcaneRangeRing position={[0, 0, 0]} range={spec.range} color={spec.color} />
      <Html position={[0, 2.75, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <WorldBadgePill label="PLACE HERE" accent="#fde047" textColor="#fef9c3" />
      </Html>
    </group>
  )
}

function ShockTargetBeacon({
  mapDef,
  runtime,
}: {
  mapDef: HouseMapDef
  runtime: SceneRuntimeRefs
}) {
  const grpRef = useRef<Group>(null)
  const ringRef = useRef<Mesh>(null)
  const fallbackPt = mapDef.paths[0]?.[1] ?? mapDef.paths[0]?.[0] ?? [0, 0]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 5.2) * 0.14
      ringRef.current.scale.set(s, s, 1)
    }
    const grp = grpRef.current
    if (!grp) {
      return
    }
    let best = runtime.simRef.current.ghosts[0]
    for (const g of runtime.simRef.current.ghosts) {
      if (!best || g.progress > best.progress) {
        best = g
      }
    }
    if (best) {
      grp.position.set(best.x, best.y, best.z)
    } else {
      grp.position.set(fallbackPt[0], 0, fallbackPt[1])
    }
  })

  return (
    <group ref={grpRef} position={[fallbackPt[0], 0, fallbackPt[1]]}>
      <mesh
        ref={ringRef}
        position={[0, 0.24, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[1.4, 1.72, 32]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.92} side={DoubleSide} />
      </mesh>
      <Html position={[0, 2.45, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <WorldBadgePill label="DROP HERE!" accent="#fde047" textColor="#fef08a" />
      </Html>
    </group>
  )
}

function UpgradeTowerBeacon({ position }: { position: Position3D }) {
  return (
    <group position={position}>
      <OnboardingBeacon position={[0, 0, 0]} color="#4ade80" elevated />
      <Html position={[0, 4.4, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <WorldBadgePill label="UPGRADE!" accent="#4ade80" textColor="#bbf7d0" />
      </Html>
    </group>
  )
}

export const OnboardingSceneCues = memo(function OnboardingSceneCuesImpl({
  canCoach,
  onboardingStep,
  quickBuildType,
  activePowerMode,
  waveActive,
  recommendedTile,
  occupiedTileIds,
  firstTower,
  selectedTowerObj,
  mapDef,
  runtime,
}: {
  canCoach: boolean
  onboardingStep: OnboardingStep
  quickBuildType: TowerType | null
  activePowerMode: 'none' | 'shock_bell'
  waveActive: boolean
  recommendedTile: { id: string; x: number; z: number } | null
  occupiedTileIds: Set<string>
  firstTower: PlacedTower | undefined
  selectedTowerObj: PlacedTower | null
  mapDef: HouseMapDef
  runtime: SceneRuntimeRefs
}) {
  if (!canCoach || onboardingStep === 'complete') {
    return null
  }
  const showLandmarks =
    !waveActive &&
    (onboardingStep === 'pick_tower' ||
      onboardingStep === 'place_tower' ||
      onboardingStep === 'send_wave')
  const gatePt = mapDef.paths[0]?.[0]
  const canShowPlacement =
    onboardingStep === 'place_tower' &&
    recommendedTile !== null &&
    !occupiedTileIds.has(recommendedTile.id)
  const showShockTarget = onboardingStep === 'use_shock' && activePowerMode === 'shock_bell'
  const showUpgradeBeacon =
    onboardingStep === 'upgrade_tower' && selectedTowerObj === null && firstTower !== undefined

  return (
    <group>
      {showLandmarks && gatePt ? (
        <WorldLandmarkBadge
          position={[gatePt[0], 0, gatePt[1]]}
          label="GHOSTS"
          accent="#fb7185"
          textColor="#fecdd3"
          yOffset={2.6}
        />
      ) : null}
      {showLandmarks ? (
        <WorldLandmarkBadge
          position={mapDef.housePos}
          label="DEFEND"
          accent="#fbbf24"
          textColor="#fef08a"
          yOffset={4.6}
        />
      ) : null}
      {canShowPlacement && quickBuildType ? (
        <PlacementHologramBeacon
          position={[recommendedTile.x, 0, recommendedTile.z]}
          towerType={quickBuildType}
        />
      ) : null}
      {canShowPlacement && !quickBuildType ? (
        <OnboardingBeacon position={[recommendedTile.x, 0, recommendedTile.z]} color="#fbbf24" />
      ) : null}
      {showShockTarget ? <ShockTargetBeacon mapDef={mapDef} runtime={runtime} /> : null}
      {showUpgradeBeacon ? <UpgradeTowerBeacon position={firstTower.position} /> : null}
    </group>
  )
})
