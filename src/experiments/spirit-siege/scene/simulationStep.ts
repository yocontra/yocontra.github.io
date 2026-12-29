import { GHOST_SPECS } from '../config/ghosts.ts'
import { stepFixedSimulation } from '../simulation/step.ts'
import { HIT_REST } from '../simulation/types.ts'
import type { GhostInstance } from '../types.ts'
import { syncActiveBeams, syncActiveParticles, syncActiveRings, syncSouls } from './poolSync.ts'
import { syncAcidPoolsVisuals, syncProjectilesVisuals } from './projectileStep.ts'
import { dispatchEnvSimEvents, toSimContext, type WaveControlEnv } from './waveControl.ts'
import { ghostHeight, manorApproach } from './world/manorDoor.ts'

function updateGhostVisualGroup(g: GhostInstance, env: WaveControlEnv, elapsed: number): void {
  const grp = env.runtime.ghostGroupRefs.current.get(g.id)
  if (!grp) {
    return
  }
  const isGiant = g.type === 'boss' || g.type === 'ship' || g.type === 'dreadnought'
  const laneStagger = isGiant ? 0 : ((g.id % 5) - 2) * 0.16
  const bob = Math.sin(elapsed * 4.2 + g.id) * 0.11
  const at = manorApproach(
    env.mapDef,
    { x: g.x + Math.cos(g.yaw) * laneStagger, z: g.z - Math.sin(g.yaw) * laneStagger },
    ghostHeight(g.type) * GHOST_SPECS[g.type].scale,
  )
  grp.position.set(at.x, g.y + at.y + 0.03 + Math.max(0, bob), at.z)
  grp.rotation.y = g.yaw
  grp.scale.setScalar(at.scale * (g.hitFlash > HIT_REST ? 1.07 : 1))
}

/** Particles, beams, rings and souls. They play out behind the result card after a stage ends. */
export function syncEffects(env: WaveControlEnv, delta: number): void {
  const sim = env.runtime.simRef.current
  const { poolRefs } = env.runtime
  const rawDt = Math.min(delta, 0.08)
  syncActiveParticles(sim.particles, poolRefs.particleMeshRef.current, rawDt)
  syncActiveBeams(sim.beams, poolRefs.beamSlotRefs.current, rawDt)
  syncActiveRings(sim.rings, poolRefs.ringMeshRefs.current, rawDt)
  syncSouls(sim.souls, poolRefs.soulMeshRef.current, rawDt)
}

export function stepSimulationFrame(env: WaveControlEnv, delta: number, elapsed: number): void {
  const sim = env.runtime.simRef.current
  if (sim.stageEnded) {
    return
  }
  const rawDt = Math.min(delta, 0.08)
  const events = stepFixedSimulation(sim, toSimContext(env), rawDt)
  dispatchEnvSimEvents(events, env)

  const gw = sim.goldenWisp
  if (gw.active) {
    env.runtime.poolRefs.goldenWispGroupRef.current?.position.set(gw.x, 0, gw.z)
  }
  for (const g of sim.ghosts) {
    updateGhostVisualGroup(g, env, elapsed)
  }
  const { poolRefs } = env.runtime
  syncProjectilesVisuals(sim, poolRefs)
  syncAcidPoolsVisuals(sim, poolRefs, elapsed)
  syncEffects(env, delta)
}
