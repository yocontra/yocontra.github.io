import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import type { GameControlApi } from '../simulation/types.ts'
import type { DifficultyId, GameState, MapTileLayout, TowerBranch, TowerType } from '../types.ts'
import { buildPowerAndUtilityApi } from './powerActions.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import {
  buildTowerInSim,
  catchGoldenWispInSim,
  cycleTargetRuleInSim,
  sellTowerInSim,
  type TowerActionsCtx,
  upgradeTowerInSim,
} from './towerActions.ts'
import { pushHudSnapshotFromSim, startNextWaveInSim, type WaveControlEnv } from './waveControl.ts'

export interface UseTowerActionsParams {
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  waveEnvRef: RefObject<WaveControlEnv>
  gameApiRef: RefObject<GameControlApi | null>
  zoomRef: RefObject<number>
  setGameState: Dispatch<SetStateAction<GameState>>
}

export function useTowerActions(params: UseTowerActionsParams) {
  const {
    tileLayout,
    difficulty,
    runtime,
    setters,
    waveEnvRef,
    gameApiRef,
    zoomRef,
    setGameState,
  } = params

  const ctxRef = useRef<TowerActionsCtx>({
    tileLayout,
    difficulty,
    runtime,
    setters,
    waveEnvRef,
    setGameState,
  })
  ctxRef.current = {
    tileLayout,
    difficulty,
    runtime,
    setters,
    waveEnvRef,
    setGameState,
  }

  const syncHud = useCallback(() => {
    pushHudSnapshotFromSim(waveEnvRef.current)
  }, [waveEnvRef])

  const buildTower = useCallback(
    (padId: string, type: TowerType) => buildTowerInSim(ctxRef.current, padId, type),
    [],
  )
  const upgradeTower = useCallback(
    (towerId: string, branch?: TowerBranch) => upgradeTowerInSim(ctxRef.current, towerId, branch),
    [],
  )
  const sellTower = useCallback((towerId: string) => sellTowerInSim(ctxRef.current, towerId), [])
  const cycleTargetRule = useCallback(
    (towerId: string) => cycleTargetRuleInSim(ctxRef.current, towerId),
    [],
  )
  const catchGoldenWisp = useCallback(() => catchGoldenWispInSim(ctxRef.current), [])
  const sendNextWave = useCallback(() => startNextWaveInSim(waveEnvRef.current), [waveEnvRef])

  useEffect(() => {
    gameApiRef.current = {
      buildTower,
      upgradeTower,
      sellTower,
      cycleTargetRule,
      sendNextWave,
      ...buildPowerAndUtilityApi(runtime, setters, zoomRef, syncHud),
    }
  }, [
    gameApiRef,
    buildTower,
    upgradeTower,
    sellTower,
    cycleTargetRule,
    sendNextWave,
    runtime,
    setters,
    syncHud,
    zoomRef,
  ])

  return { buildTower, catchGoldenWisp, sendNextWave, syncHud }
}
