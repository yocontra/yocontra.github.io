import type { Dispatch, SetStateAction } from 'react'
import { buildGhostMetaSnapshot, buildHudSnapshot } from '../simulation/snapshots.ts'
import type { SimContext, SimEvent, SimulationState } from '../simulation/types.ts'
import {
  castShockBellInSim as castShockBellInSimCore,
  startNextWaveInSim as startNextWaveInSimCore,
} from '../simulation/waveStep.ts'
import type { DailyTwistId, DifficultyId, GameState, HouseMapDef } from '../types.ts'
import { dispatchSimEvents } from './combatDamage.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

export interface WaveControlEnv {
  mapDef: HouseMapDef
  dailyTwist: DailyTwistId
  difficulty: DifficultyId
  isDailyMode: boolean
  assistOn: boolean
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  setGameState: Dispatch<SetStateAction<GameState>>
}

export function toSimContext(env: WaveControlEnv): SimContext {
  const cb = env.runtime.callbacksRef.current
  return {
    mapDef: env.mapDef,
    dailyTwist: env.dailyTwist,
    difficulty: env.difficulty,
    isDailyMode: env.isDailyMode,
    assistOn: env.assistOn,
    homeUpgrades: cb.homeUpgrades,
    centuryCrownUnlocked: cb.centuryCrownUnlocked,
    selectedPadId: cb.selectedPadId,
    selectedTowerId: cb.selectedTowerId,
    activePowerMode: cb.activePowerMode,
  }
}

export function pushHudSnapshotFromSim(env: WaveControlEnv): void {
  const snap = buildHudSnapshot(env.runtime.simRef.current, toSimContext(env))
  env.runtime.callbacksRef.current.onHudUpdate(snap)
}

export const syncGhostMetaFromSim = (
  sim: SimulationState,
  setMeta: SceneStateSetters['setGhostMetaList'],
): void => setMeta(buildGhostMetaSnapshot(sim))

export function dispatchEnvSimEvents(events: readonly SimEvent[], env: WaveControlEnv): void {
  dispatchSimEvents(events, {
    runtime: env.runtime,
    setters: env.setters,
    setGameState: env.setGameState,
    onSyncHud: () => pushHudSnapshotFromSim(env),
  })
}

export function castShockBellInSim(env: WaveControlEnv, x: number, z: number): void {
  const events: SimEvent[] = []
  castShockBellInSimCore({ sim: env.runtime.simRef.current, ctx: toSimContext(env), events }, x, z)
  dispatchEnvSimEvents(events, env)
}

export function startNextWaveInSim(env: WaveControlEnv): void {
  const events: SimEvent[] = []
  startNextWaveInSimCore({ sim: env.runtime.simRef.current, ctx: toSimContext(env), events })
  dispatchEnvSimEvents(events, env)
}
