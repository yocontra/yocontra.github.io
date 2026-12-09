import { useFrame } from '@react-three/fiber'
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, PointLight } from 'three'
import { getMapForLevel } from '../config/maps.ts'
import { getEffectiveTowerStats } from '../simulation/combat.ts'
import { getInitialRunResources } from '../simulation/economy.ts'
import { createInitialSimulationState } from '../simulation/engine.ts'
import { buildMapTileLayout, pickRecommendedOpenTile } from '../simulation/paths.ts'
import type { SimulationState } from '../simulation/types.ts'
import type { ComboCallout, GhostMetaItem, HouseMapDef, PlacedTower } from '../types.ts'
import { emitBurstParticles, emitShockRing, triggerCombatLightFlash } from './combatEffects.ts'
import type { TowerAnimState } from './entities/TowerBases.tsx'
import { syncShowcasePoolVisuals } from './poolSync.ts'
import { handleFrameInput, updateShockReticleAndCombatLight } from './sceneFrameInput.ts'
import type {
  CombatFlashState,
  PoolVisualRefs,
  SceneCallbacks,
  SceneInnerProps,
  SceneRuntimeRefs,
  SceneStateSetters,
} from './sceneTypes.ts'
import { stepSimulationFrame } from './simulationStep.ts'
import { type PlacementHoverRefs, usePlacementHandlers } from './usePlacementHandlers.ts'
import { useTowerActions } from './useTowerActions.ts'
import type { WaveControlEnv } from './waveControl.ts'

function useSceneRuntimeBundle(params: {
  initialCoins: number
  initialMaxHp: number
  startEndless: boolean
  callbacks: SceneCallbacks
}) {
  const ghostGroupRefs = useRef<Map<number, Group>>(new Map())
  const towerAnimMapRef = useRef<Map<string, TowerAnimState>>(new Map())
  const projGroupRefs = useRef<(Group | null)[]>([])
  const projCoreMatRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const projShellMatRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const projTailMatRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const particleMeshRef = useRef<InstancedMesh>(null)
  const beamMeshRefs = useRef<(Mesh | null)[]>([])
  const ringMeshRefs = useRef<(Mesh | null)[]>([])
  const poolMeshRefs = useRef<(Mesh | null)[]>([])
  const goldenWispGroupRef = useRef<Group>(null)
  const houseHitPulseRef = useRef(0)
  const lastHouseRatioRef = useRef(1)
  const camShakeRef = useRef(0)
  const combatLightRef = useRef<PointLight>(null)
  const combatFlashRef = useRef<CombatFlashState>({
    intensity: 0,
    x: 0,
    y: 2,
    z: 0,
    color: '#fde047',
  })
  const simRef = useRef<SimulationState>(
    createInitialSimulationState(
      params.initialCoins,
      params.initialMaxHp,
      Boolean(params.startEndless),
    ),
  )
  const callbacksRef = useRef<SceneCallbacks>(params.callbacks)
  callbacksRef.current = params.callbacks

  const poolRefs = useMemo<PoolVisualRefs>(
    () => ({
      projGroupRefs,
      projCoreMatRefs,
      projShellMatRefs,
      projTailMatRefs,
      particleMeshRef,
      beamMeshRefs,
      ringMeshRefs,
      poolMeshRefs,
      goldenWispGroupRef,
    }),
    [],
  )

  return useMemo<SceneRuntimeRefs>(
    () => ({
      simRef,
      callbacksRef,
      poolRefs,
      ghostGroupRefs,
      towerAnimMapRef,
      houseHitPulseRef,
      lastHouseRatioRef,
      camShakeRef,
      combatLightRef,
      combatFlashRef,
    }),
    [poolRefs],
  )
}

function useSceneDiscreteState() {
  const [towers, setTowers] = useState<PlacedTower[]>([])
  const [ghostMetaList, setGhostMetaList] = useState<GhostMetaItem[]>([])
  const [selectedPadId, setSelectedPadId] = useState<string | null>(null)
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null)
  const [activePowerMode, setActivePowerMode] = useState<'none' | 'shock_bell'>('none')
  const [comboCallouts, setComboCallouts] = useState<ComboCallout[]>([])
  const [waveActiveState, setWaveActiveState] = useState(false)
  const [boostActiveVisual, setBoostActiveVisual] = useState(false)
  const [goldenWispVisible, setGoldenWispVisible] = useState(false)

  const setters = useMemo<SceneStateSetters>(
    () => ({
      setTowers,
      setGhostMetaList,
      setSelectedPadId,
      setSelectedTowerId,
      setActivePowerMode,
      setComboCallouts,
      setWaveActiveState,
      setBoostActiveVisual,
      setGoldenWispVisible,
    }),
    [],
  )

  return {
    towers,
    ghostMetaList,
    selectedPadId,
    selectedTowerId,
    activePowerMode,
    comboCallouts,
    waveActiveState,
    boostActiveVisual,
    goldenWispVisible,
    setSelectedPadId,
    setSelectedTowerId,
    setActivePowerMode,
    setters,
  }
}

function useSceneEffectsAndLoop(params: {
  props: SceneInnerProps
  mapDef: HouseMapDef
  runtime: SceneRuntimeRefs
  hoverRefs: PlacementHoverRefs
  waveEnvRef: RefObject<WaveControlEnv>
  selectedPadId: string | null
  selectedTowerId: string | null
  activePowerMode: 'none' | 'shock_bell'
  setActivePowerMode: SceneStateSetters['setActivePowerMode']
  sendNextWave: () => void
  syncHud: () => void
}): void {
  const {
    props,
    mapDef,
    runtime,
    hoverRefs,
    waveEnvRef,
    selectedPadId,
    selectedTowerId,
    activePowerMode,
    setActivePowerMode,
    sendNextWave,
    syncHud,
  } = params

  useEffect(() => {
    syncHud()
  }, [syncHud])

  useEffect(() => {
    if (selectedPadId !== undefined && selectedTowerId !== undefined && activePowerMode) {
      syncHud()
    }
  }, [selectedPadId, selectedTowerId, activePowerMode, syncHud])

  const upgradePulseCount = props.upgradePulseCount ?? 0
  const prevUpgradePulseRef = useRef(upgradePulseCount)
  useEffect(() => {
    if (upgradePulseCount > prevUpgradePulseRef.current) {
      prevUpgradePulseRef.current = upgradePulseCount
      const [hx, , hz] = mapDef.housePos
      emitShockRing(runtime.simRef.current, { x: hx, z: hz, maxRadius: 5.4, color: '#fde047' })
      emitBurstParticles(runtime.simRef.current, {
        x: hx,
        y: 3.2,
        z: hz,
        color: '#fde047',
        count: 28,
        speed: 4.8,
      })
      triggerCombatLightFlash(runtime, {
        x: hx,
        y: 3.6,
        z: hz,
        color: '#fde047',
        intensity: 58,
        shake: 0.25,
      })
    }
  }, [upgradePulseCount, mapDef.housePos, runtime])

  const lastCancelRef = useRef(false)
  const lastConfirmRef = useRef(false)

  useFrame((frameState, delta) => {
    handleFrameInput({
      input: props.inputRef.current,
      lastCancelRef,
      lastConfirmRef,
      status: props.gameStateRef.current.status,
      isPaused: props.isPaused,
      callbacks: runtime.callbacksRef.current,
      setActivePowerMode,
      sendNextWave,
    })

    updateShockReticleAndCombatLight({
      state: frameState,
      delta,
      activePowerMode: runtime.callbacksRef.current.activePowerMode,
      hoverRefs,
      runtime,
    })

    if (props.houseShowcaseMode) {
      syncShowcasePoolVisuals(runtime.simRef.current, runtime.poolRefs, delta)
    }

    if (props.gameState.status !== 'PLAYING' || props.isPaused) {
      return
    }
    stepSimulationFrame(waveEnvRef.current, delta, frameState.clock.getElapsedTime())
  })
}

export function useSceneControllerLogic(props: SceneInnerProps) {
  const mapDef: HouseMapDef = useMemo(
    () => getMapForLevel(props.gameState.level, props.dailyTwist),
    [props.gameState.level, props.dailyTwist],
  )
  const tileLayout = useMemo(() => buildMapTileLayout(mapDef), [mapDef])
  const recommendedTile = useMemo(() => pickRecommendedOpenTile(tileLayout), [tileLayout])

  const state = useSceneDiscreteState()
  const { initialCoins, initialMaxHp } = getInitialRunResources({
    mapDef,
    difficulty: props.difficulty,
    porchLampsLevel: props.homeUpgrades.porch_lamps,
    sturdyRoofLevel: props.homeUpgrades.sturdy_roof,
    assistOn: props.assistOnRef.current,
  })

  const runtime = useSceneRuntimeBundle({
    initialCoins,
    initialMaxHp,
    startEndless: props.startEndless,
    callbacks: {
      onHudUpdate: props.onHudUpdate,
      onRequestPerkDraft: props.onRequestPerkDraft,
      onGoalProgress: props.onGoalProgress,
      onDiscoverGhost: props.onDiscoverGhost,
      onDiscoverCombo: props.onDiscoverCombo,
      onStageWin: props.onStageWin,
      onBonusGems: props.onBonusGems,
      onCenturyReached: props.onCenturyReached,
      centuryCrownUnlocked: Boolean(props.centuryCrownUnlocked),
      onScreenFlash: props.onScreenFlash,
      onRoundBanner: props.onRoundBanner,
      onToggleMenu: props.onToggleMenu,
      onClearQuickBuild: props.onClearQuickBuild,
      homeUpgrades: props.homeUpgrades,
      quickBuildType: props.quickBuildType,
      selectedPadId: state.selectedPadId,
      selectedTowerId: state.selectedTowerId,
      activePowerMode: state.activePowerMode,
    },
  })

  const waveEnvRef = useRef<WaveControlEnv>({
    mapDef,
    dailyTwist: props.dailyTwist,
    difficulty: props.difficulty,
    isDailyMode: props.isDailyMode,
    assistOn: props.assistOnRef.current,
    runtime,
    setters: state.setters,
    setGameState: props.setGameState,
  })
  waveEnvRef.current = {
    mapDef,
    dailyTwist: props.dailyTwist,
    difficulty: props.difficulty,
    isDailyMode: props.isDailyMode,
    assistOn: props.assistOnRef.current,
    runtime,
    setters: state.setters,
    setGameState: props.setGameState,
  }

  const { buildTower, catchGoldenWisp, sendNextWave, syncHud } = useTowerActions({
    tileLayout,
    difficulty: props.difficulty,
    runtime,
    setters: state.setters,
    waveEnvRef,
    gameApiRef: props.gameApiRef,
    zoomRef: props.zoomRef,
    setGameState: props.setGameState,
  })

  const { hoverRefs, castShockBellAt, handleGroundMove, handleGroundClick } = usePlacementHandlers({
    tileLayout,
    difficulty: props.difficulty,
    touchRef: props.touchRef,
    gameStateRef: props.gameStateRef,
    dragMovedRef: props.dragMovedRef,
    runtime,
    setters: state.setters,
    waveEnvRef,
    buildTower,
  })

  useSceneEffectsAndLoop({
    props,
    mapDef,
    runtime,
    hoverRefs,
    waveEnvRef,
    selectedPadId: state.selectedPadId,
    selectedTowerId: state.selectedTowerId,
    activePowerMode: state.activePowerMode,
    setActivePowerMode: state.setActivePowerMode,
    sendNextWave,
    syncHud,
  })

  const selectedTowerObj = state.towers.find((t) => t.id === state.selectedTowerId) ?? null
  const selectedTowerRange = selectedTowerObj
    ? getEffectiveTowerStats(selectedTowerObj, state.towers, {
        perks: runtime.simRef.current.perks,
        upgrades: props.homeUpgrades,
        boostActive: runtime.simRef.current.boostActiveTimer > 0,
        assistOn: props.assistOnRef.current,
        centuryCrown: Boolean(props.centuryCrownUnlocked),
      }).range
    : 0
  const occupiedTileIds = useMemo(() => new Set(state.towers.map((t) => t.padId)), [state.towers])

  const handleSelectTower = useCallback(
    (towerId: string) => {
      state.setSelectedPadId(null)
      state.setSelectedTowerId((prev) => (prev === towerId ? null : towerId))
    },
    [state],
  )

  return {
    mapDef,
    tileLayout,
    recommendedTile,
    runtime,
    hoverRefs,
    occupiedTileIds,
    selectedTowerObj,
    selectedTowerRange,
    castShockBellAt,
    catchGoldenWisp,
    handleGroundMove,
    handleGroundClick,
    handleSelectTower,
    ...state,
  }
}
