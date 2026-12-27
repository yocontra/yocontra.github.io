import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import { MathUtils } from 'three'
import {
  activateShockBellModeInSim,
  applyPerkInSim,
  buildTowerInSim,
  castSpeedBoostInSim,
  catchGoldenWispInSim,
  clearSelectionInSim,
  continueRunInSim,
  cycleTargetRuleInSim,
  enterEndlessModeInSim,
  grantBonusCoinsInSim,
  selectPadInSim,
  sellTowerInSim,
  toggleAutoNextWaveInSim,
  toggleSpeedInSim,
  upgradeTowerInSim,
} from '../simulation/actions.ts'
import type { SimRunEnv } from '../simulation/combatStep.ts'
import type { GameControlApi, SimEvent } from '../simulation/types.ts'
import type {
  DifficultyId,
  GameState,
  MapTileLayout,
  PerkId,
  TowerBranch,
  TowerType,
} from '../types.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import { MAX_CAMERA_ZOOM, MIN_CAMERA_ZOOM } from './useCanvasGestures.ts'
import {
  dispatchEnvSimEvents,
  pushHudSnapshotFromSim,
  startNextWaveInSim,
  toSimContext,
  type WaveControlEnv,
} from './waveControl.ts'

export interface TowerActionsCtx {
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  waveEnvRef: RefObject<WaveControlEnv>
  setGameState: Dispatch<SetStateAction<GameState>>
}

function runSimAction<T>(waveEnv: WaveControlEnv, fn: (simEnv: SimRunEnv) => T): T {
  const events: SimEvent[] = []
  const result = fn({ sim: waveEnv.runtime.simRef.current, ctx: toSimContext(waveEnv), events })
  dispatchEnvSimEvents(events, waveEnv)
  return result
}

export function useTowerActions(
  params: TowerActionsCtx & {
    gameApiRef: RefObject<GameControlApi | null>
    zoomRef: RefObject<number>
  },
) {
  const { gameApiRef, zoomRef, waveEnvRef } = params
  const ctxRef = useRef<TowerActionsCtx>(params)
  ctxRef.current = params

  const syncHud = useCallback(() => pushHudSnapshotFromSim(waveEnvRef.current), [waveEnvRef])
  const buildTower = useCallback(
    (padId: string, type: TowerType) =>
      runSimAction(waveEnvRef.current, (se) =>
        buildTowerInSim(se, ctxRef.current.tileLayout, padId, type),
      ),
    [waveEnvRef],
  )
  const sendNextWave = useCallback(() => startNextWaveInSim(waveEnvRef.current), [waveEnvRef])
  const catchGoldenWisp = useCallback(
    () => runSimAction(waveEnvRef.current, (se) => catchGoldenWispInSim(se)),
    [waveEnvRef],
  )

  useEffect(() => {
    const syncHouseRatio = () => {
      const { simRef, lastHouseRatioRef } = waveEnvRef.current.runtime
      lastHouseRatioRef.current = simRef.current.houseHealth / simRef.current.maxHouseHealth
    }
    gameApiRef.current = {
      buildTower,
      upgradeTower: (towerId: string, branch?: TowerBranch) =>
        runSimAction(waveEnvRef.current, (se) => upgradeTowerInSim(se, towerId, branch)),
      sellTower: (towerId: string) =>
        runSimAction(waveEnvRef.current, (se) => sellTowerInSim(se, towerId)),
      cycleTargetRule: (towerId: string) =>
        runSimAction(waveEnvRef.current, (se) => cycleTargetRuleInSim(se, towerId)),
      sendNextWave,
      toggleSpeed: () => runSimAction(waveEnvRef.current, (se) => toggleSpeedInSim(se)),
      toggleAutoNextWave: () =>
        runSimAction(waveEnvRef.current, (se) => toggleAutoNextWaveInSim(se)),
      enterEndlessMode: () => runSimAction(waveEnvRef.current, (se) => enterEndlessModeInSim(se)),
      continueRun: () => {
        const continued = runSimAction(waveEnvRef.current, (se) => continueRunInSim(se))
        syncHouseRatio()
        return continued
      },
      activateShockBellMode: () =>
        runSimAction(waveEnvRef.current, (se) => activateShockBellModeInSim(se)),
      castSpeedBoost: () => runSimAction(waveEnvRef.current, (se) => castSpeedBoostInSim(se)),
      applyPerk: (perk: PerkId) => {
        runSimAction(waveEnvRef.current, (se) => applyPerkInSim(se, perk))
        if (perk === 'house_repair') {
          syncHouseRatio()
        }
      },
      selectPad: (padId: string | null) =>
        runSimAction(waveEnvRef.current, (se) => selectPadInSim(se, padId)),
      clearSelection: () => runSimAction(waveEnvRef.current, (se) => clearSelectionInSim(se)),
      adjustZoom: (delta: number) => {
        zoomRef.current = MathUtils.clamp(zoomRef.current + delta, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM)
      },
      grantBonusCoins: (amount: number, callout?: string) =>
        runSimAction(waveEnvRef.current, (se) => grantBonusCoinsInSim(se, amount, callout)),
    }
  }, [gameApiRef, buildTower, sendNextWave, waveEnvRef, zoomRef])

  return { buildTower, catchGoldenWisp, sendNextWave, syncHud }
}
