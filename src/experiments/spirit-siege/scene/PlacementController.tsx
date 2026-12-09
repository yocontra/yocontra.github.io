import { memo, useMemo } from 'react'
import { DoubleSide } from 'three'
import { TOWER_SPECS } from '../config/towers.ts'
import type { GamePhase, MapTileLayout, OnboardingStep, PlacedTower, TowerType } from '../types.ts'
import { TowerPlacementGhost } from './entities/TowerEntity.tsx'
import {
  ArcaneRangeRing,
  getTacticalTextures,
  OnboardingBeacon,
  SelectedTileMarker,
} from './TacticalHelpers.tsx'
import type { PlacementHoverRefs } from './usePlacementHandlers.ts'
import { BuildableGridOverlay } from './world/GroundAndGrid.tsx'

interface PlacementControllerProps {
  gameStatus: GamePhase
  isPaused: boolean
  onboardingStep: OnboardingStep
  tileLayout: MapTileLayout
  occupiedTileIds: Set<string>
  recommendedTile: { id: string; x: number; z: number } | null
  towers: PlacedTower[]
  quickBuildType: TowerType | null
  selectedPadId: string | null
  selectedTowerObj: PlacedTower | null
  selectedTowerRange: number
  activePowerMode: 'none' | 'shock_bell'
  hoverRefs: PlacementHoverRefs
}

function PlacementControllerImpl({
  gameStatus,
  isPaused,
  onboardingStep,
  tileLayout,
  occupiedTileIds,
  recommendedTile,
  towers,
  quickBuildType,
  selectedPadId,
  selectedTowerObj,
  selectedTowerRange,
  activePowerMode,
  hoverRefs,
}: PlacementControllerProps) {
  const { rangeRingTex, shockReticleTex } = useMemo(() => getTacticalTextures(), [])
  const selectedTileCell = selectedPadId ? (tileLayout.tiles.get(selectedPadId) ?? null) : null
  const firstTower = towers[0]
  const showPlaceBeacon =
    gameStatus === 'PLAYING' &&
    !isPaused &&
    onboardingStep === 'place_tower' &&
    recommendedTile !== null &&
    !occupiedTileIds.has(recommendedTile.id)
  const showUpgradeBeacon =
    gameStatus === 'PLAYING' &&
    !isPaused &&
    onboardingStep === 'upgrade_tower' &&
    selectedTowerObj === null &&
    firstTower !== undefined

  return (
    <group>
      {/* Subtle full-yard buildable grass grid */}
      <BuildableGridOverlay
        tileLayout={tileLayout}
        occupiedTileIds={occupiedTileIds}
        emphasize={Boolean(quickBuildType || selectedPadId || onboardingStep === 'place_tower')}
      />

      {/* Interactive 3D Onboarding Beacons */}
      {showPlaceBeacon && recommendedTile ? (
        <OnboardingBeacon position={[recommendedTile.x, 0, recommendedTile.z]} color="#fbbf24" />
      ) : null}
      {showUpgradeBeacon && firstTower ? (
        <OnboardingBeacon position={firstTower.position} color="#4ade80" elevated />
      ) : null}

      {/* Live zero-rerender 3D hover tile, actual 3D Tower Preview & range ring */}
      <group ref={hoverRefs.hoverTileGroupRef} visible={false}>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[1.88, 1.88]} />
          <meshBasicMaterial
            ref={hoverRefs.hoverSquareMatRef}
            color="#4ade80"
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>
        {quickBuildType ? <TowerPlacementGhost type={quickBuildType} /> : null}
        <mesh
          ref={hoverRefs.hoverRangeMeshRef}
          position={[0, 0.09, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[2, 2]} />
          <meshBasicMaterial
            map={rangeRingTex}
            color="#fde047"
            transparent
            opacity={0.85}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      </group>

      {/* Selected buildable grass tile frame */}
      {selectedTileCell ? (
        <SelectedTileMarker
          position={[selectedTileCell.x, 0, selectedTileCell.z]}
          color={quickBuildType ? TOWER_SPECS[quickBuildType].color : '#fde047'}
          range={quickBuildType ? TOWER_SPECS[quickBuildType].range : 0}
        />
      ) : null}

      {/* Custom Painted Rotating Arcane Compass Range Ring for selected placed tower */}
      {selectedTowerObj ? (
        <ArcaneRangeRing
          position={selectedTowerObj.position}
          range={selectedTowerRange}
          color={TOWER_SPECS[selectedTowerObj.type].color}
        />
      ) : null}

      {/* Custom Painted 3D Shock Bell Arcane Reticle */}
      {activePowerMode === 'shock_bell' ? (
        <group
          ref={hoverRefs.shockReticleRef}
          position={[0, 0.22, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <mesh raycast={() => null}>
            <planeGeometry args={[8.9, 8.9]} />
            <meshBasicMaterial
              map={shockReticleTex}
              color="#fef08a"
              transparent
              opacity={0.95}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        </group>
      ) : null}
    </group>
  )
}

export const PlacementController = memo(PlacementControllerImpl)
