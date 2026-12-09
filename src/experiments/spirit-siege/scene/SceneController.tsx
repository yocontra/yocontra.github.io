import { getHouseDoorRotY } from '../simulation/paths.ts'
import { CombatRenderer } from './CombatRenderer.tsx'
import { PlacementController } from './PlacementController.tsx'
import { SceneWorld } from './SceneWorld.tsx'
import type { SceneInnerProps } from './sceneTypes.ts'
import { TacticalCameraController } from './TacticalHelpers.tsx'
import { useSceneControllerLogic } from './useSceneControllerLogic.ts'

export function SceneController(props: SceneInnerProps) {
  const ctrl = useSceneControllerLogic(props)

  return (
    <group>
      <TacticalCameraController
        inputRef={props.inputRef}
        panOffsetRef={props.panOffsetRef}
        zoomRef={props.zoomRef}
        camShakeRef={ctrl.runtime.camShakeRef}
        isPaused={props.isPaused}
        isStartMenu={props.gameState.status === 'START'}
        houseShowcaseMode={Boolean(props.houseShowcaseMode)}
        housePos={ctrl.mapDef.housePos}
        houseDoorYaw={getHouseDoorRotY(ctrl.mapDef)}
        baseFogNear={props.baseFogNear}
        baseFogFar={props.baseFogFar}
      />

      <pointLight
        ref={ctrl.runtime.combatLightRef}
        position={[0, 2, 0]}
        color="#fde047"
        intensity={0}
        distance={14}
        decay={2}
        castShadow={false}
      />

      <SceneWorld
        mapDef={ctrl.mapDef}
        tileLayout={ctrl.tileLayout}
        waveActiveState={ctrl.waveActiveState}
        homeUpgrades={props.homeUpgrades}
        centuryCrownUnlocked={Boolean(props.centuryCrownUnlocked)}
        lastHouseRatioRef={ctrl.runtime.lastHouseRatioRef}
        houseHitPulseRef={ctrl.runtime.houseHitPulseRef}
        onGroundClick={ctrl.handleGroundClick}
        onGroundMove={ctrl.handleGroundMove}
      />

      <PlacementController
        gameStatus={props.gameState.status}
        isPaused={props.isPaused}
        onboardingStep={props.onboardingStep}
        tileLayout={ctrl.tileLayout}
        occupiedTileIds={ctrl.occupiedTileIds}
        recommendedTile={ctrl.recommendedTile}
        towers={ctrl.towers}
        quickBuildType={props.quickBuildType}
        selectedPadId={ctrl.selectedPadId}
        selectedTowerObj={ctrl.selectedTowerObj}
        selectedTowerRange={ctrl.selectedTowerRange}
        activePowerMode={ctrl.activePowerMode}
        hoverRefs={ctrl.hoverRefs}
      />

      <CombatRenderer
        gameStatus={props.gameState.status}
        isPaused={props.isPaused}
        towers={ctrl.towers}
        selectedTowerId={ctrl.selectedTowerId}
        boostActiveVisual={ctrl.boostActiveVisual}
        activePowerMode={ctrl.activePowerMode}
        goldenWispVisible={ctrl.goldenWispVisible}
        ghostMetaList={ctrl.ghostMetaList}
        comboCallouts={ctrl.comboCallouts}
        simRef={ctrl.runtime.simRef}
        poolRefs={ctrl.runtime.poolRefs}
        ghostGroupRefs={ctrl.runtime.ghostGroupRefs}
        towerAnimMapRef={ctrl.runtime.towerAnimMapRef}
        dragMovedRef={props.dragMovedRef}
        onSelectTower={ctrl.handleSelectTower}
        onCastShockBellAt={ctrl.castShockBellAt}
        onCatchGoldenWisp={ctrl.catchGoldenWisp}
      />
    </group>
  )
}
