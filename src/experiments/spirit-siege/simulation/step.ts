import { getConfig } from '../config/rules.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import { computeSlowFactor } from './combat.ts'
import {
  type ApplyGhostDamageOpts,
  applyGhostDamageInSim,
  pushCombatCalloutInSim,
  type SimRunEnv,
  spawnGhostInSim,
} from './combatStep.ts'
import { nextSimRandom, spawnRingInPool } from './engine.ts'
import { stepAcidPoolsInSim, stepProjectilesInSim } from './projectileStep.ts'
import { stepTowersAndFireInSim } from './towerFiring.ts'
import type { SimContext, SimEvent, SimulationState } from './types.ts'
import { handleHouseBreachInSim, handleWaveClearedInSim, startNextWaveInSim } from './waveStep.ts'
import { advanceGhostAlongPath } from './waves.ts'

const decay = (v: number, dt: number): number => (v > 0 ? Math.max(0, v - dt) : 0)
const ghostStatusKey = (g: GhostInstance): string =>
  `${Number(g.chillTimer > 0)}${Number(g.freezeTimer > 0)}${Number(g.burnTimer > 0)}${Number(g.acidTimer > 0)}${Number(g.weakTimer > 0)}${Number(g.isHidden)}${Number(g.armorIntact)}:${Math.ceil((g.hp / g.maxHp) * 10)}`

function stepGoldenWispInSim(sim: SimulationState, rawDt: number, events: SimEvent[]): void {
  const gw = sim.goldenWisp
  if (
    sim.waveActive &&
    sim.wave >= 2 &&
    sim.wave % 2 === 0 &&
    gw.lastSpawnWave !== sim.wave &&
    !gw.active &&
    sim.spawnQueue.length <= 4
  ) {
    const fromLeft = sim.wave % 4 === 2
    Object.assign(gw, {
      lastSpawnWave: sim.wave,
      active: true,
      x: fromLeft ? -15 : 15,
      z: (nextSimRandom(sim) - 0.5) * 10,
      vx: fromLeft ? 3.1 : -3.1,
      phase: nextSimRandom(sim) * Math.PI * 2,
      life: 13.0,
    })
    events.push({ type: 'wisp_visible', visible: true })
    pushCombatCalloutInSim(sim, events, ['WISP!', '#fde047', gw.x * 0.5, 2.8, gw.z, 'wisp'])
  }
  if (!gw.active) {
    return
  }
  gw.life -= rawDt
  gw.x += gw.vx * rawDt
  gw.z += Math.sin(sim.elapsedSimTime * 2.2 + gw.phase) * 2.4 * rawDt
  if (gw.life <= 0 || Math.abs(gw.x) > 17) {
    gw.active = false
    events.push({ type: 'wisp_visible', visible: false })
  }
}

const getBossBoostNearGhost = (g: GhostInstance, ghosts: readonly GhostInstance[]): number =>
  g.type !== 'boss' &&
  ghosts.some((o) => o.type === 'boss' && Math.hypot(o.x - g.x, o.z - g.z) < 4.8)
    ? 1.2
    : 1

function stepSingleGhostBossRally(env: SimRunEnv, ghost: GhostInstance, dt: number): boolean {
  if (ghost.type !== 'boss' || ghost.freezeTimer > 0) {
    return false
  }
  const { sim, events } = env
  ghost.bossRallyTimer += dt
  if (ghost.bossRallyTimer < 8.8) {
    return false
  }
  ghost.bossRallyTimer = 0
  spawnRingInPool(sim.rings, [ghost.x, ghost.z, 3.8, '#f43f5e'])
  events.push(
    { type: 'audio', cue: { kind: 'boss_roar' } },
    { type: 'haptic', cue: { kind: 'boss_spawn' } },
  )
  pushCombatCalloutInSim(sim, events, ['BOSS', '#fb7185', ghost.x, 2.9, ghost.z, 'boss'])
  const [escortType, armored]: [GhostType, boolean] = [
    sim.wave >= 15 ? 'sneaky' : 'fast',
    sim.wave >= 18,
  ]
  for (const s of [-1, 1]) {
    spawnGhostInSim(env, {
      type: escortType,
      pathIndex: ghost.pathIndex,
      overridePos: {
        x: ghost.x + s * 0.45,
        z: ghost.z - s * 0.32,
        waypointIndex: ghost.waypointIndex,
        progress: ghost.progress,
      },
      mods: { isChildSpawn: true, armored },
    })
  }
  return true
}

function tickGhostTimersAndDoTs(env: SimRunEnv, g: GhostInstance, dt: number) {
  g.chillTimer = decay(g.chillTimer, dt)
  g.freezeTimer = decay(g.freezeTimer, dt)
  g.weakTimer = decay(g.weakTimer, dt)
  g.hitFlash = decay(g.hitFlash, dt)
  g.regenDelayTimer = decay(g.regenDelayTimer, dt)
  if (
    g.type === 'regen' &&
    g.freezeTimer <= 0 &&
    g.hp > 0 &&
    g.hp < g.maxHp &&
    g.regenDelayTimer <= 0
  ) {
    g.hp = Math.min(g.maxHp, g.hp + g.maxHp * 0.085 * (g.burnTimer > 0 ? 0.45 : 1) * dt)
  }
  if (g.type === 'sneaky') {
    g.sneakPhase += dt * 1.25
    g.isHidden = g.chillTimer <= 0 && g.freezeTimer <= 0 && Math.sin(g.sneakPhase) > 0.25
  } else {
    g.isHidden = g.isCloaked
  }
  const rallied = stepSingleGhostBossRally(env, g, dt)
  const tickDot = (dps: number, opts: ApplyGhostDamageOpts) =>
    applyGhostDamageInSim(env, g, dps * dt, opts)
  let died = false
  if (g.burnTimer > 0) {
    g.burnTimer = Math.max(0, g.burnTimer - dt)
    died = tickDot(g.burnDps, {
      fromFire: true,
      ...(g.burnFromCoinFlame === undefined ? {} : { fromCoinFlame: g.burnFromCoinFlame }),
      ...(g.burnCoinFlameLevel === undefined ? {} : { coinFlameLevel: g.burnCoinFlameLevel }),
      ...(g.burnSourceTowerId === undefined ? {} : { sourceTowerId: g.burnSourceTowerId }),
      sourceColor: '#fb923c',
    })
  }
  if (!died && g.acidTimer > 0) {
    g.acidTimer = Math.max(0, g.acidTimer - dt)
    died = tickDot(g.acidDps, {
      fromAlch: true,
      ...(g.acidSourceTowerId === undefined ? {} : { sourceTowerId: g.acidSourceTowerId }),
      sourceColor: '#34d399',
    })
  }
  return { died, rallied }
}

function stepGhostsMovementAndEffectsInSim(env: SimRunEnv, dt: number) {
  const { sim, ctx } = env
  let [structuralDirty, statusDirty] = [false, false]
  for (let i = sim.ghosts.length - 1; i >= 0; i--) {
    const g = sim.ghosts[i]
    if (!g) {
      continue
    }
    const prevKey = ghostStatusKey(g)
    const tickRes = tickGhostTimersAndDoTs(env, g, dt)
    structuralDirty ||= tickRes.rallied
    if (tickRes.died) {
      sim.ghosts.splice(i, 1)
      structuralDirty = true
      continue
    }
    const stealthBurst = g.type === 'sneaky' && g.isHidden ? 1.18 : 1
    const moveDist =
      g.speed * computeSlowFactor(g) * getBossBoostNearGhost(g, sim.ghosts) * stealthBurst * dt
    if (advanceGhostAlongPath(g, ctx.mapDef, moveDist, dt)) {
      const lost = handleHouseBreachInSim(env, g.damageToHouse)
      sim.ghosts.splice(i, 1)
      structuralDirty = true
      if (lost) {
        return { structuralDirty, statusDirty, stageLost: true }
      }
      continue
    }
    if (prevKey !== ghostStatusKey(g)) {
      statusDirty = true
    }
  }
  return { structuralDirty, statusDirty, stageLost: false }
}

function tickCooldownsAndSpawnQueueInSim(env: SimRunEnv, dt: number, rawDt: number): void {
  const { sim, ctx, events } = env
  sim.shockCooldown = decay(sim.shockCooldown, rawDt)
  sim.boostCooldown = decay(sim.boostCooldown, rawDt)
  if (sim.boostActiveTimer > 0) {
    sim.boostActiveTimer = Math.max(0, sim.boostActiveTimer - dt)
    if (sim.boostActiveTimer <= 0) {
      events.push({ type: 'boost_visual', active: false })
    }
  }
  if (sim.comboStreakTimer > 0) {
    sim.comboStreakTimer -= rawDt
    if (sim.comboStreakTimer <= 0) {
      sim.comboStreak = 0
    }
  }
  if (
    !sim.waveActive &&
    sim.wave > 0 &&
    (sim.isEndless || sim.wave < ctx.mapDef.waves.length) &&
    sim.autoNextWave
  ) {
    sim.waveCountdown = sim.waveCountdown > 0 ? sim.waveCountdown - rawDt : 2.2
    if (sim.waveCountdown <= 0.05) {
      startNextWaveInSim(env)
    }
  }
  if (sim.spawnQueue.length > 0) {
    sim.spawnTimer -= dt
    const next = sim.spawnTimer <= 0 ? sim.spawnQueue.shift() : undefined
    if (next) {
      spawnGhostInSim(env, {
        type: next.type,
        pathIndex: next.pathIndex,
        mods: {
          ...(next.armored === undefined ? {} : { armored: next.armored }),
          ...(next.cloaked === undefined ? {} : { cloaked: next.cloaked }),
        },
      })
      sim.spawnTimer = sim.spawnQueue[0]?.delay ?? 0.5
    }
  }
}

function syncCalloutsAndPeriodicHudInSim(
  env: SimRunEnv,
  dirty: { structural: boolean; status: boolean },
  rawDt: number,
): void {
  const { sim, events } = env
  if (sim.callouts.length > 0) {
    for (const c of sim.callouts) {
      c.life -= rawDt
    }
    const alive = sim.callouts.filter((c) => c.life > 0)
    if (alive.length !== sim.callouts.length) {
      sim.callouts = alive
      events.push({ type: 'sync_callouts' })
    }
  }
  if (sim.waveActive && sim.spawnQueue.length === 0 && sim.ghosts.length === 0) {
    handleWaveClearedInSim(env)
  }
  if (dirty.status) {
    sim.metaPending = true
  }
  sim.metaSyncTimer += rawDt
  if (dirty.structural || (sim.metaPending && sim.metaSyncTimer >= 0.1)) {
    ;[sim.metaPending, sim.metaSyncTimer] = [false, 0]
    events.push({ type: 'sync_ghost_meta' })
  }
  sim.hudSyncTimer += rawDt
  if (sim.hudSyncTimer >= 0.25) {
    sim.hudSyncTimer = 0
    if (sim.pendingScore > 0) {
      events.push({ type: 'score_delta', delta: sim.pendingScore })
      sim.pendingScore = 0
    }
    events.push({ type: 'sync_hud' })
  }
}

function runSimulationTick(env: SimRunEnv, dt: number, rawDt: number): void {
  const { sim, events } = env
  if (sim.stageEnded) {
    return
  }
  sim.elapsedSimTime += rawDt
  if (sim.graceTimer > 0) {
    sim.graceTimer = decay(sim.graceTimer, rawDt)
    return
  }
  sim.hitStopTimer = decay(sim.hitStopTimer, rawDt)
  stepGoldenWispInSim(sim, rawDt, events)
  tickCooldownsAndSpawnQueueInSim(env, dt, rawDt)
  const ghostStep = stepGhostsMovementAndEffectsInSim(env, dt)
  if (ghostStep.stageLost) {
    return
  }
  const towerStep = stepTowersAndFireInSim(env, dt)
  const [projDirty, poolDirty] = [stepProjectilesInSim(env, dt, rawDt), stepAcidPoolsInSim(env, dt)]
  syncCalloutsAndPeriodicHudInSim(
    env,
    {
      structural: ghostStep.structuralDirty || towerStep.structuralDirty || projDirty || poolDirty,
      status: ghostStep.statusDirty || towerStep.statusDirty,
    },
    rawDt,
  )
}

/** Advances the simulation by one explicit tick (`dt` scaled, `rawDt` unscaled). */
export function stepSimulationTick(
  sim: SimulationState,
  ctx: SimContext,
  dt: number,
  rawDt: number,
): SimEvent[] {
  const events: SimEvent[] = []
  runSimulationTick({ sim, ctx, events }, dt, rawDt)
  return events
}

/** Accumulates `frameDelta` into fixed `1/60`s simulation sub-steps capped at `maxSubSteps`. */
export function stepFixedSimulation(
  sim: SimulationState,
  ctx: SimContext,
  frameDelta: number,
): SimEvent[] {
  if (sim.stageEnded) {
    return []
  }
  const fixedStep = getConfig('stepMs') / 1000
  const maxSubSteps = getConfig('maxSubSteps')
  sim.simAccumulator = Math.min(
    sim.simAccumulator + Math.max(0, frameDelta),
    fixedStep * maxSubSteps,
  )
  const events: SimEvent[] = []
  const env: SimRunEnv = { sim, ctx, events }
  let subSteps = 0
  while (sim.simAccumulator >= fixedStep && subSteps < maxSubSteps && !sim.stageEnded) {
    sim.simAccumulator -= fixedStep
    const nextHitStop = decay(sim.hitStopTimer, fixedStep)
    const dt = fixedStep * sim.speedMult * (nextHitStop > 0 ? 0.15 : 1)
    runSimulationTick(env, dt, fixedStep)
    subSteps += 1
  }
  return events
}
