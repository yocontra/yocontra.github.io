import {
  spawnAcidPoolInPool,
  spawnBeamInPool,
  spawnBurstParticlesInPool,
  spawnMuzzleParticlesInPool,
  spawnShockRingInPool,
} from '../simulation/engine.ts'
import type { SimulationState } from '../simulation/types.ts'
import type { ComboCallout, GameState, GhostMetaItem, TowerBranch } from '../types.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

export function pushCombatCallout(
  sim: SimulationState,
  setComboCallouts: SceneStateSetters['setComboCallouts'],
  params: { text: string; color: string; x: number; y: number; z: number },
): void {
  const item: ComboCallout = {
    id: sim.nextCalloutId++,
    text: params.text,
    color: params.color,
    x: params.x,
    y: params.y,
    z: params.z,
    life: 1.05,
  }
  sim.callouts = [...sim.callouts.slice(-5), item]
  setComboCallouts([...sim.callouts])
}

export function triggerCombatLightFlash(
  runtime: Pick<SceneRuntimeRefs, 'combatFlashRef' | 'camShakeRef'>,
  params: { x: number; y: number; z: number; color: string; intensity?: number; shake?: number },
): void {
  const intensity = params.intensity ?? 14
  const shake = params.shake ?? 0
  // Cap dynamic point light radiance so HalfFloat Bloom never overflows into NaN black flashes
  const safeIntensity = Math.min(18, Math.max(0, intensity * 0.32))
  runtime.combatFlashRef.current = {
    intensity: safeIntensity,
    x: params.x,
    y: params.y,
    z: params.z,
    color: params.color,
  }
  if (shake > 0) {
    runtime.camShakeRef.current = Math.min(1.4, Math.max(runtime.camShakeRef.current, shake))
  }
}

export function buildGhostMetaSnapshot(sim: SimulationState): GhostMetaItem[] {
  return sim.ghosts.map((g) => ({
    id: g.id,
    type: g.type,
    isChilled: g.chillTimer > 0,
    isFrozen: g.freezeTimer > 0,
    isBurning: g.burnTimer > 0,
    isAcid: g.acidTimer > 0,
    isWeak: g.weakTimer > 0,
    isHidden: g.isHidden,
    isArmored: g.isArmored && g.armorIntact,
    isHitFlash: false,
    hpBucket: Math.max(0, Math.min(10, Math.ceil((g.hp / g.maxHp) * 10))),
  }))
}

export function registerComboStreakInSim(
  sim: SimulationState,
  setGameState: (updater: (prev: GameState) => GameState) => void,
): void {
  sim.totalCombosTriggered += 1
  sim.comboStreak = Math.min(5, sim.comboStreak + 1)
  sim.comboStreakTimer = 7.0
  if (sim.comboStreak >= 2) {
    const streakCoins = sim.comboStreak * 2
    sim.coins += streakCoins
    setGameState((prev) => ({ ...prev, score: prev.score + sim.comboStreak * 30 }))
  }
}

export function emitBurstParticles(
  sim: SimulationState,
  params: { x: number; y: number; z: number; color: string; count?: number; speed?: number },
): void {
  spawnBurstParticlesInPool(sim.particles, params)
}

export function emitMuzzleParticles(
  sim: SimulationState,
  params: {
    x: number
    y: number
    z: number
    dirX: number
    dirY: number
    dirZ: number
    color: string
    count?: number
    speed?: number
  },
): void {
  spawnMuzzleParticlesInPool(sim.particles, params)
}

export function emitBeam(
  sim: SimulationState,
  params: {
    ax: number
    ay: number
    az: number
    bx: number
    by: number
    bz: number
    color: string
  },
): void {
  spawnBeamInPool(sim.beams, params)
}

export function emitShockRing(
  sim: SimulationState,
  params: { x: number; z: number; maxRadius: number; color: string },
): void {
  spawnShockRingInPool(sim.rings, params)
}

export function emitAcidPool(
  sim: SimulationState,
  params: {
    x: number
    z: number
    radius: number
    dps: number
    duration: number
    towerId: string
    branch: TowerBranch
    towerLevel: number
    color: string
  },
): void {
  spawnAcidPoolInPool(sim.pools, params)
}
