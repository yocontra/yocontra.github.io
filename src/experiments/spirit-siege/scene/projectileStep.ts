import { stepAcidPoolsInSim, stepProjectilesInSim } from '../simulation/projectileStep.ts'
import {
  MAX_POOLS,
  MAX_PROJECTILES,
  type SimEvent,
  type SimulationState,
} from '../simulation/types.ts'
import { CROWDS, crowdShare } from './crowd.ts'
import { syncAcidPoolMeshTransform, syncProjectileMeshTransform } from './poolSync.ts'
import type { PoolVisualRefs } from './sceneTypes.ts'
import { dispatchEnvSimEvents, toSimContext, type WaveControlEnv } from './waveControl.ts'

export function syncProjectilesVisuals(sim: SimulationState, poolRefs: PoolVisualRefs): void {
  for (let i = 0; i < MAX_PROJECTILES; i++) {
    const [p, grp] = [sim.projectiles[i], poolRefs.projGroupRefs.current[i]]
    if (!p) {
      continue
    }
    if (!p.active) {
      if (grp?.visible) {
        grp.visible = false
      }
      continue
    }
    syncProjectileMeshTransform(p, i, { x: p.prevX, y: p.prevY, z: p.prevZ }, poolRefs)
  }
}

export function syncAcidPoolsVisuals(
  sim: SimulationState,
  poolRefs: PoolVisualRefs,
  elapsed: number,
): void {
  const poolMeshRefs = poolRefs.poolMeshRefs.current
  for (let i = 0; i < MAX_POOLS; i++) {
    const [pl, m] = [sim.pools[i], poolMeshRefs[i]]
    if (!pl) {
      continue
    }
    if (!pl.active) {
      if (m?.visible) {
        m.visible = false
      }
      continue
    }
    syncAcidPoolMeshTransform(pl, i, m, {
      elapsed,
      share: crowdShare(sim.pools, i, CROWDS.pools),
    })
  }
}

export function stepProjectiles(env: WaveControlEnv, dt: number, rawDt: number): boolean {
  const sim = env.runtime.simRef.current
  const events: SimEvent[] = []
  const dirty = stepProjectilesInSim({ sim, ctx: toSimContext(env), events }, dt, rawDt)
  dispatchEnvSimEvents(events, env)
  syncProjectilesVisuals(sim, env.runtime.poolRefs)
  return dirty
}

export function stepAcidPools(env: WaveControlEnv, dt: number, elapsed: number): boolean {
  const sim = env.runtime.simRef.current
  const events: SimEvent[] = []
  const dirty = stepAcidPoolsInSim({ sim, ctx: toSimContext(env), events }, dt)
  dispatchEnvSimEvents(events, env)
  syncAcidPoolsVisuals(sim, env.runtime.poolRefs, elapsed)
  return dirty
}
