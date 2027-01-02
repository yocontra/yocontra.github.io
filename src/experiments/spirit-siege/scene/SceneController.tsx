import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { memo, useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import type { BiomePalette } from '../config/biomes.ts'
import { getConfig } from '../config/rules.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import { getHouseDoorRotY } from '../simulation/paths.ts'
import { preloadGlbStems, preloadGlbStemsAsync } from './assets/glbModels.ts'
import { CombatRenderer } from './CombatRenderer.tsx'
import { ContactShade } from './ContactShade.tsx'
import { TowerPlacementGhost } from './entities/TowerEntity.tsx'
import { MapCursor } from './MapCursor.tsx'
import { IS_COMPACT_MOBILE_GPU } from './mobileProfile.ts'
import { OnboardingSceneCues } from './OnboardingSceneCues.tsx'
import type { SceneInnerProps } from './sceneTypes.ts'
import {
  ArcaneRangeRing,
  getTacticalTextures,
  MoonDirectionalLight,
  SelectedTileMarker,
  TacticalCameraController,
} from './TacticalHelpers.tsx'
import { type SceneControllerState, useSceneControllerLogic } from './useSceneControllerLogic.ts'
import { CobblePaths } from './world/CobblePaths.tsx'
import { GhostGate } from './world/GhostGate.tsx'
import { BuildableGridOverlay, MoonlitTerrain } from './world/GroundAndGrid.tsx'
import { HauntedHouse } from './world/HauntedHouseShell.tsx'
import { YardScenery } from './world/YardScenery.tsx'

export function SceneLighting({
  activeBiome,
  shadowMapSize,
}: {
  activeBiome: BiomePalette
  shadowMapSize: [number, number]
}) {
  return (
    <>
      <Environment
        resolution={IS_COMPACT_MOBILE_GPU ? 128 : 256}
        frames={1}
        environmentIntensity={0.55}
      >
        <Lightformer
          form="rect"
          intensity={1.35}
          color={activeBiome.sunTint}
          scale={[28, 28, 1]}
          position={[6, 18, 6]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.25}
          color={activeBiome.rimTint}
          scale={14}
          position={[-14, 6, -12]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.72}
          color={activeBiome.moonHalo}
          scale={[40, 8, 1]}
          position={[0, 7, 20]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.26}
          color={activeBiome.fogColor}
          scale={[40, 40, 1]}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
      <ambientLight color={activeBiome.ambientTint} intensity={getConfig('ambientIntensity')} />
      <MoonDirectionalLight
        sunColor={activeBiome.sunTint}
        rimColor={activeBiome.rimTint}
        shadowMapSize={shadowMapSize}
      />
      <hemisphereLight
        color={getConfig('hemiSkyColor')}
        groundColor={getConfig('hemiGroundColor')}
        intensity={getConfig('hemiIntensity')}
      />
    </>
  )
}

export function ScenePostProcessing() {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <ContactShade />
      <Bloom
        luminanceThreshold={1.38}
        luminanceSmoothing={0.85}
        intensity={0.22}
        levels={5}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.28} darkness={0.48} />
    </EffectComposer>
  )
}

const SceneWorld = memo(function SceneWorldImpl({
  props,
  ctrl,
}: {
  props: SceneInnerProps
  ctrl: SceneControllerState
}) {
  const { mapDef, tileLayout, waveActiveState, runtime, handleGroundClick, handleGroundMove } = ctrl
  const isFieldView = props.gameState.status !== 'START' && !props.houseShowcaseMode
  return (
    <group>
      <MoonlitTerrain
        mapDef={mapDef}
        onGroundClick={handleGroundClick}
        onGroundMove={handleGroundMove}
      />
      <CobblePaths
        paths={mapDef.paths}
        overpasses={mapDef.overpasses}
        seed={mapDef.seed}
        biome={mapDef.biome}
        // The guide lights belong to the field, not to the title or the upgrade view.
        waveActive={waveActiveState || !isFieldView}
        mapDef={mapDef}
      />
      {mapDef.paths.map((path) => {
        const [startPt, nextPt] = [path[0], path[1]]
        if (!(startPt && nextPt)) {
          return null
        }
        const [[sx, sz], [nx, nz]] = [startPt, nextPt]
        return (
          <GhostGate
            key={`gate-${sx}_${sz}_${nx}_${nz}`}
            position={[sx, 0, sz]}
            rotY={Math.atan2(nx - sx, nz - sz)}
            waveActive={waveActiveState}
          />
        )
      })}
      <HauntedHouse
        position={mapDef.housePos}
        rotY={getHouseDoorRotY(mapDef)}
        style={mapDef.houseStyle}
        healthRatioRef={runtime.lastHouseRatioRef}
        upgrades={props.homeUpgrades}
        hitPulseRef={runtime.houseHitPulseRef}
        flashGateRef={runtime.flashGateRef}
        centuryCrown={Boolean(props.centuryCrownUnlocked)}
        mapDef={mapDef}
        simRef={runtime.simRef}
        doorInUse={isFieldView}
      />
      <YardScenery
        mapDef={mapDef}
        tileLayout={tileLayout}
        luckyBellsLevel={props.homeUpgrades.lucky_bells}
        // The low title and upgrade cameras look through the beams, which would veil the manor.
        showMoonbeams={isFieldView}
      />
    </group>
  )
})

const PlacementController = memo(function PlacementControllerImpl({
  props,
  ctrl,
}: {
  props: SceneInnerProps
  ctrl: SceneControllerState
}) {
  const { onboardingStep, quickBuildType, isPaused } = props
  const {
    tileLayout,
    occupiedTileIds,
    recommendedTile,
    towers,
    selectedPadId,
    selectedTowerObj,
    selectedTowerRange,
    activePowerMode,
    waveActiveState,
    hoverRefs,
    mapDef,
    runtime,
  } = ctrl
  const { rangeRingTex, shockReticleTex } = useMemo(() => getTacticalTextures(), [])
  const selectedTileCell = selectedPadId ? (tileLayout.tiles.get(selectedPadId) ?? null) : null
  const firstTower = towers[0]
  const canCoach = props.gameState.status === 'PLAYING' && !isPaused

  return (
    <group>
      <BuildableGridOverlay
        tileLayout={tileLayout}
        occupiedTileIds={occupiedTileIds}
        emphasize={Boolean(quickBuildType || selectedPadId || onboardingStep === 'place_tower')}
      />
      <OnboardingSceneCues
        canCoach={canCoach}
        onboardingStep={onboardingStep}
        quickBuildType={quickBuildType}
        activePowerMode={activePowerMode}
        waveActive={waveActiveState}
        recommendedTile={recommendedTile}
        occupiedTileIds={occupiedTileIds}
        firstTower={firstTower}
        selectedTowerObj={selectedTowerObj}
        mapDef={mapDef}
        runtime={runtime}
      />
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
        <mesh
          ref={hoverRefs.cursorFrameRef}
          position={[0, 0.06, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 4]}
          visible={false}
          raycast={() => null}
        >
          <ringGeometry args={[1.24, 1.44, 4]} />
          <meshBasicMaterial color="#ffd54a" transparent depthWrite={false} toneMapped={false} />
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
      {selectedTileCell ? (
        <SelectedTileMarker
          position={[selectedTileCell.x, 0, selectedTileCell.z]}
          color={quickBuildType ? TOWER_SPECS[quickBuildType].color : '#fde047'}
          range={quickBuildType ? TOWER_SPECS[quickBuildType].range : 0}
        />
      ) : null}
      {selectedTowerObj ? (
        <ArcaneRangeRing
          position={selectedTowerObj.position}
          range={selectedTowerRange}
          color={TOWER_SPECS[selectedTowerObj.type].color}
        />
      ) : null}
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
})

export function SceneController(props: SceneInnerProps) {
  const ctrl = useSceneControllerLogic(props)
  const { biome, houseStyle, overpasses } = ctrl.mapDef
  const hasOverpasses = Boolean(overpasses?.length)
  const houseModelStem = houseStyle === 'hill' ? 'hill' : 'twin'
  const { onMapAssetsReady } = props
  useEffect(() => {
    const critical = [
      `terrain-${biome}`,
      ...['tile', 'tile-b', 'tile-c', 'corner', 'end'].map((piece) => `path-${piece}-${biome}`),
      `haunted-house-${houseModelStem}`,
      `house-windows-${houseModelStem}`,
      'house-door-leaf',
      'portal-gate',
      'portal-flames',
    ]
    const secondary = [
      `path-tee-${biome}`,
      `path-bollard-${biome}`,
      'path-grate',
      ...(hasOverpasses ? [`overpass-bridge-${biome}`, 'bridge-step'] : []),
      'fountain-prop',
      'crypt-prop',
      'gravestone',
      'gravestone-cross',
      'street-lamp',
      'rock-cluster',
      `tree-pine-${biome}-0`,
      `tree-oak-${biome}-0`,
      `tree-willow-${biome}-0`,
    ]
    const deferred = [
      'house-door-light',
      'house-door-motes',
      'house-door-flare',
      'tower-fire-base-1',
      'tower-fire-top-1',
      'tower-ice-base-1',
      'tower-ice-top-1',
      'tower-zap-base-1',
      'tower-zap-top-1',
      'tower-sun-base-1',
      'tower-sun-top-1',
      'tower-sniper-base-1',
      'tower-sniper-top-1',
      'tower-alch-base-1',
      'tower-alch-top-1',
      'ghost-fast',
      'ghost-lantern',
      'ghost-prop-lantern',
      'ghost-heavy',
    ]
    let alive = true
    let idleId: number | undefined
    let timerId: ReturnType<typeof globalThis.setTimeout> | undefined
    preloadGlbStems(secondary)
    void preloadGlbStemsAsync(critical).then(() => {
      if (!alive) {
        return
      }
      onMapAssetsReady?.()
      const schedule = () => {
        if (alive) {
          preloadGlbStems(deferred)
        }
      }
      if ('requestIdleCallback' in globalThis) {
        idleId = globalThis.requestIdleCallback(schedule, { timeout: 1200 })
      } else {
        timerId = globalThis.setTimeout(schedule, 600)
      }
    })
    return () => {
      alive = false
      if (idleId !== undefined && 'cancelIdleCallback' in globalThis) {
        globalThis.cancelIdleCallback(idleId)
      }
      clearTimeout(timerId)
    }
  }, [biome, houseModelStem, hasOverpasses, onMapAssetsReady])
  return (
    <group>
      <TacticalCameraController
        inputRef={props.inputRef}
        panOffsetRef={props.panOffsetRef}
        zoomRef={props.zoomRef}
        dragMovedRef={props.dragMovedRef}
        titleSeenRef={props.titleSeenRef}
        camShakeRef={ctrl.runtime.camShakeRef}
        isPaused={props.isPaused}
        isStartMenu={props.gameState.status === 'START'}
        houseShowcaseMode={Boolean(props.houseShowcaseMode)}
        housePos={ctrl.mapDef.housePos}
        houseDoorYaw={getHouseDoorRotY(ctrl.mapDef)}
        level={ctrl.mapDef.level}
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
      <SceneWorld props={props} ctrl={ctrl} />
      <MapCursor
        inputRef={props.inputRef}
        layout={ctrl.tileLayout}
        start={ctrl.recommendedTile}
        enabled={props.gameState.status === 'PLAYING' && !props.isPaused}
        aiming={ctrl.activePowerMode === 'shock_bell'}
        onMove={ctrl.handleGroundMove}
        onAct={ctrl.handleGroundClick}
      />
      <PlacementController props={props} ctrl={ctrl} />
      <CombatRenderer props={props} ctrl={ctrl} />
    </group>
  )
}
