import { type RootState, useFrame } from '@react-three/fiber'
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils } from 'three'
import { getMapForLevel } from '../config/maps.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { getEffectiveTowerStats } from '../simulation/combat.ts'
import { getInitialRunResources } from '../simulation/economy.ts'
import {
  createInitialSimulationState,
  nextSimRandom,
  spawnBurstInPool,
  spawnRingInPool,
} from '../simulation/engine.ts'
import { buildMapTileLayout, pickRecommendedOpenTile } from '../simulation/paths.ts'
import type { ComboCallout, GhostMetaItem, HouseMapDef, PlacedTower } from '../types.ts'
import { triggerCombatLightFlash } from './combatDamage.ts'
import { createCombatFlash, createFlashGate, stepLight } from './flash.ts'
import { syncShowcasePoolVisuals } from './poolSync.ts'
import type {
  SceneCallbacks,
  SceneInnerProps,
  SceneRuntimeRefs,
  SceneStateSetters,
} from './sceneTypes.ts'
import { stepSimulationFrame, syncEffects } from './simulationStep.ts'
import { useTowerActions } from './towerActions.ts'
import { type PlacementHoverRefs, usePlacementHandlers } from './usePlacementHandlers.ts'
import type { WaveControlEnv } from './waveControl.ts'

const INTERACTIVE_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])

function isUiControlFocused(): boolean {
  const el = typeof document === 'undefined' ? null : document.activeElement
  if (!(el instanceof HTMLElement) || (el.tagName === 'BUTTON' && el.hasAttribute('disabled'))) {
    return false
  }
  return INTERACTIVE_TAGS.has(el.tagName) || el.getAttribute('role') === 'button'
}

function handleFrameInput(
  input: InputSnapshot | undefined,
  edgeRef: RefObject<[boolean, boolean]>,
  canConfirm: boolean,
  onEdge: readonly [() => void, () => void],
): void {
  if (!input) {
    return
  }
  const { cancel, confirm } = input.actions
  const [prevCancel, prevConfirm] = edgeRef.current
  if (cancel && !prevCancel) {
    onEdge[0]()
  }
  if (confirm && !prevConfirm && canConfirm && !isUiControlFocused()) {
    onEdge[1]()
  }
  edgeRef.current = [cancel, confirm]
}

function updateShockReticleAndCombatLight(
  state: RootState,
  delta: number,
  refs: PlacementHoverRefs | null,
  runtime: Pick<SceneRuntimeRefs, 'combatLightRef' | 'combatFlashRef'>,
): void {
  const reticle = refs?.shockReticleRef.current
  const aim = refs?.aimRef.current
  if (reticle) {
    reticle.rotation.z = state.clock.getElapsedTime() * 2.4
    const [orig, dir] = [state.raycaster.ray.origin, state.raycaster.ray.direction]
    const t = Math.abs(dir.y) > 0.001 ? -orig.y / dir.y : 0
    if (aim) {
      reticle.position.set(aim.x, 0.22, aim.z)
    } else if (t > 0 && t < 120) {
      reticle.position.set(
        MathUtils.clamp(orig.x + dir.x * t, -15, 15),
        0.22,
        MathUtils.clamp(orig.z + dir.z * t, -11, 11),
      )
    }
  }
  const light = runtime.combatLightRef.current
  if (!light) {
    return
  }
  const flash = runtime.combatFlashRef.current
  if (flash.intensity > 0.05) {
    stepLight(flash, delta)
    light.position.set(flash.x, flash.y, flash.z)
    light.color.set(flash.color)
    light.intensity = flash.intensity
  } else {
    light.intensity = 0
  }
}

function useSceneRuntimeBundle(
  initialCoins: number,
  initialMaxHp: number,
  startEndless: boolean,
  callbacks: SceneCallbacks,
): SceneRuntimeRefs {
  const ref = useRef<SceneRuntimeRefs | null>(null)
  if (!ref.current) {
    ref.current = {
      simRef: { current: createInitialSimulationState(initialCoins, initialMaxHp, startEndless) },
      callbacksRef: { current: callbacks },
      poolRefs: {
        projGroupRefs: { current: [] },
        projSlotRefs: { current: [] },
        particleMeshRef: { current: null },
        beamSlotRefs: { current: [] },
        ringMeshRefs: { current: [] },
        soulMeshRef: { current: null },
        poolMeshRefs: { current: [] },
        goldenWispGroupRef: { current: null },
      },
      ghostGroupRefs: { current: new Map() },
      towerAnimMapRef: { current: new Map() },
      houseHitPulseRef: { current: 0 },
      lastHouseRatioRef: { current: 1 },
      camShakeRef: { current: 0 },
      combatLightRef: { current: null },
      combatFlashRef: { current: createCombatFlash() },
      flashGateRef: { current: createFlashGate() },
    }
  }
  ref.current.callbacksRef.current = callbacks
  return ref.current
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

export type SceneControllerState = ReturnType<typeof useSceneControllerLogic>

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
    isHelped: props.isHelped,
  })
  const runtime = useSceneRuntimeBundle(initialCoins, initialMaxHp, Boolean(props.startEndless), {
    ...props,
    centuryCrownUnlocked: Boolean(props.centuryCrownUnlocked),
    selectedPadId: state.selectedPadId,
    selectedTowerId: state.selectedTowerId,
    activePowerMode: state.activePowerMode,
  })

  const envObj: WaveControlEnv = {
    mapDef,
    dailyTwist: props.dailyTwist,
    difficulty: props.difficulty,
    isDailyMode: props.isDailyMode,
    assistOn: props.assistOnRef.current,
    runtime,
    setters: state.setters,
    setGameState: props.setGameState,
  }
  const waveEnvRef = useRef(envObj)
  waveEnvRef.current = envObj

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

  useEffect(() => {
    syncHud()
  }, [syncHud])
  useEffect(() => {
    if (
      state.selectedPadId !== undefined &&
      state.selectedTowerId !== undefined &&
      state.activePowerMode
    ) {
      syncHud()
    }
  }, [state.selectedPadId, state.selectedTowerId, state.activePowerMode, syncHud])

  const prevPulseRef = useRef(props.upgradePulseCount ?? 0)
  useEffect(() => {
    const cnt = props.upgradePulseCount ?? 0
    if (cnt > prevPulseRef.current) {
      prevPulseRef.current = cnt
      const [hx, , hz] = mapDef.housePos
      const sim = runtime.simRef.current
      spawnRingInPool(sim.rings, [hx, hz, 5.4, '#fde047'])
      spawnBurstInPool(sim.particles, [hx, 3.2, hz, '#fde047', 28, 4.8], () => nextSimRandom(sim))
      triggerCombatLightFlash(runtime, [hx, 3.6, hz, '#fde047', 58, 0.25])
    }
  }, [props.upgradePulseCount, mapDef.housePos, runtime])

  const edgeRef = useRef<[boolean, boolean]>([false, false])
  useFrame((frameState, delta) => {
    const cb = runtime.callbacksRef.current
    const playing = props.gameStateRef.current.status === 'PLAYING'
    handleFrameInput(props.inputRef.current, edgeRef, playing && !props.isPaused, [
      () => {
        if (playing && cb.activePowerMode !== 'none') {
          state.setActivePowerMode('none')
        } else {
          cb.onToggleMenu()
        }
      },
      sendNextWave,
    ])
    updateShockReticleAndCombatLight(
      frameState,
      delta,
      cb.activePowerMode === 'shock_bell' ? hoverRefs : null,
      runtime,
    )
    if (props.houseShowcaseMode) {
      syncShowcasePoolVisuals(runtime.simRef.current, runtime.poolRefs, delta)
    } else if (runtime.simRef.current.stageEnded) {
      syncEffects(waveEnvRef.current, delta)
    }
    if (props.gameState.status === 'PLAYING' && !props.isPaused) {
      stepSimulationFrame(waveEnvRef.current, delta, frameState.clock.getElapsedTime())
    }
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
