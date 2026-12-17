import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { computeSlowFactor } from '../simulation/combat.ts'
import { advanceGhostAlongPath } from '../simulation/waves.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import {
  applyGhostDamage,
  emitShockRing,
  type GhostDamageContext,
  pushCombatCallout,
} from './combatDamage.ts'
import { syncActiveBeams, syncActiveParticles, syncActiveRings } from './poolSync.ts'
import { stepAcidPools, stepProjectiles } from './projectileStep.ts'
import { stepTowersAndFire } from './towerFiring.ts'
import {
  handleHouseBreachInSim,
  handleWaveClearedInSim,
  makeDamageContext,
  pushHudSnapshotFromSim,
  spawnGhostInSim,
  startNextWaveInSim,
  syncGhostMetaFromSim,
  type WaveControlEnv,
} from './waveControl.ts'

const decay = (v: number, dt: number): number => (v > 0 ? Math.max(0, v - dt) : 0)
const ghostStatusKey = (g: GhostInstance): string =>
  `${Number(g.chillTimer > 0)}${Number(g.freezeTimer > 0)}${Number(g.burnTimer > 0)}${Number(g.acidTimer > 0)}${Number(g.weakTimer > 0)}${Number(g.isHidden)}${Number(g.armorIntact)}:${Math.ceil((g.hp / g.maxHp) * 10)}`

function stepGoldenWisp(env: WaveControlEnv, rawDt: number, elapsed: number): void {
  const [sim, gw] = [env.runtime.simRef.current, env.runtime.simRef.current.goldenWisp]
  if (
    sim.waveActive &&
    sim.wave >= 4 &&
    sim.wave % 4 === 0 &&
    gw.lastSpawnWave !== sim.wave &&
    !gw.active &&
    sim.spawnQueue.length <= 4
  ) {
    const fromLeft = sim.wave % 8 === 4
    Object.assign(gw, {
      lastSpawnWave: sim.wave,
      active: true,
      x: fromLeft ? -15 : 15,
      z: (Math.random() - 0.5) * 10,
      vx: fromLeft ? 3.1 : -3.1,
      phase: Math.random() * Math.PI * 2,
      life: 11.5,
    })
    env.setters.setGoldenWispVisible(true)
    pushCombatCallout(sim, env.setters.setComboCallouts, [
      'WISP!',
      '#fde047',
      gw.x * 0.5,
      2.8,
      gw.z,
      'wisp',
    ])
  }
  if (!gw.active) {
    return
  }
  gw.life -= rawDt
  gw.x += gw.vx * rawDt
  gw.z += Math.sin(elapsed * 2.2 + gw.phase) * 2.4 * rawDt
  env.runtime.poolRefs.goldenWispGroupRef.current?.position.set(gw.x, 0, gw.z)
  if (gw.life <= 0 || Math.abs(gw.x) > 17) {
    gw.active = false
    env.setters.setGoldenWispVisible(false)
  }
}

function getBossBoostNearGhost(ghost: GhostInstance, ghosts: readonly GhostInstance[]): number {
  if (ghost.type === 'boss') {
    return 1
  }
  for (const other of ghosts) {
    if (other.type === 'boss' && Math.hypot(other.x - ghost.x, other.z - ghost.z) < 4.8) {
      return 1.2
    }
  }
  return 1
}

function stepSingleGhostBossRally(ghost: GhostInstance, env: WaveControlEnv, dt: number): boolean {
  if (ghost.type !== 'boss' || ghost.freezeTimer > 0) {
    return false
  }
  const sim = env.runtime.simRef.current
  ghost.bossRallyTimer += dt
  if (ghost.bossRallyTimer < 8.8) {
    return false
  }
  ghost.bossRallyTimer = 0
  gameAudio.playBossRoar()
  haptics.bossSpawn()
  emitShockRing(sim, [ghost.x, ghost.z, 3.8, '#f43f5e'])
  pushCombatCallout(sim, env.setters.setComboCallouts, [
    'BOSS',
    '#fb7185',
    ghost.x,
    2.9,
    ghost.z,
    'boss',
  ])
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

function updateGhostVisualGroup(g: GhostInstance, env: WaveControlEnv, elapsed: number): void {
  const grp = env.runtime.ghostGroupRefs.current.get(g.id)
  if (!grp) {
    return
  }
  const isGiant = g.type === 'boss' || g.type === 'ship' || g.type === 'dreadnought'
  const laneStagger = isGiant ? 0 : ((g.id % 5) - 2) * 0.16
  const bob = Math.sin(elapsed * 4.2 + g.id) * 0.11
  grp.position.set(
    g.x + Math.cos(g.yaw) * laneStagger,
    g.y + 0.03 + Math.max(0, bob),
    g.z - Math.sin(g.yaw) * laneStagger,
  )
  grp.rotation.y = g.yaw
  grp.scale.setScalar(g.hitFlash > 0 ? 1.07 : 1)
}

function tickGhostTimersAndDoTs(
  g: GhostInstance,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { died: boolean; rallied: boolean } {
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
  const rallied = stepSingleGhostBossRally(g, env, dt)
  const tickDot = (timer: number, dps: number, opts: Parameters<typeof applyGhostDamage>[3]) =>
    timer > 0 && applyGhostDamage(g, dps * dt, dmgCtx, opts)
  let died = false
  if (g.burnTimer > 0) {
    g.burnTimer = Math.max(0, g.burnTimer - dt)
    died = tickDot(1, g.burnDps, {
      fromFire: true,
      fromCoinFlame: g.burnFromCoinFlame,
      coinFlameLevel: g.burnCoinFlameLevel,
      sourceTowerId: g.burnSourceTowerId,
      sourceColor: '#fb923c',
    })
  }
  if (!died && g.acidTimer > 0) {
    g.acidTimer = Math.max(0, g.acidTimer - dt)
    died = tickDot(1, g.acidDps, {
      fromAlch: true,
      sourceTowerId: g.acidSourceTowerId,
      sourceColor: '#34d399',
    })
  }
  return { died, rallied }
}

function stepGhostsMovementAndEffects(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  elapsed: number,
) {
  const sim = env.runtime.simRef.current
  let [structuralDirty, statusDirty] = [false, false]
  for (let i = sim.ghosts.length - 1; i >= 0; i--) {
    const g = sim.ghosts[i]
    if (!g) {
      continue
    }
    const prevKey = ghostStatusKey(g)
    const tickRes = tickGhostTimersAndDoTs(g, env, dmgCtx, dt)
    structuralDirty ||= tickRes.rallied
    if (tickRes.died) {
      sim.ghosts.splice(i, 1)
      structuralDirty = true
      continue
    }
    const stealthBurst = g.type === 'sneaky' && g.isHidden ? 1.18 : 1
    const moveDist =
      g.speed * computeSlowFactor(g) * getBossBoostNearGhost(g, sim.ghosts) * stealthBurst * dt
    if (advanceGhostAlongPath(g, env.mapDef, moveDist, dt)) {
      const lost = handleHouseBreachInSim(env, g.damageToHouse)
      sim.ghosts.splice(i, 1)
      structuralDirty = true
      if (lost) {
        return { structuralDirty, statusDirty, stageLost: true }
      }
      continue
    }
    updateGhostVisualGroup(g, env, elapsed)
    if (prevKey !== ghostStatusKey(g)) {
      statusDirty = true
    }
  }
  return { structuralDirty, statusDirty, stageLost: false }
}

function tickCooldownsAndSpawnQueue(env: WaveControlEnv, dt: number, rawDt: number): void {
  const sim = env.runtime.simRef.current
  sim.shockCooldown = decay(sim.shockCooldown, rawDt)
  sim.boostCooldown = decay(sim.boostCooldown, rawDt)
  if (sim.boostActiveTimer > 0) {
    sim.boostActiveTimer = Math.max(0, sim.boostActiveTimer - dt)
    if (sim.boostActiveTimer <= 0) {
      env.setters.setBoostActiveVisual(false)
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
    (sim.isEndless || sim.wave < env.mapDef.waves.length) &&
    sim.autoNextWave
  ) {
    sim.waveCountdown = sim.waveCountdown > 0 ? sim.waveCountdown - rawDt : 2.2
    if (sim.waveCountdown <= 0.05) {
      startNextWaveInSim(env)
    }
  }
  if (sim.spawnQueue.length > 0) {
    sim.spawnTimer -= dt
    if (sim.spawnTimer <= 0) {
      const next = sim.spawnQueue.shift()
      if (next) {
        spawnGhostInSim(env, {
          type: next.type,
          pathIndex: next.pathIndex,
          mods: { armored: next.armored, cloaked: next.cloaked },
        })
        sim.spawnTimer = sim.spawnQueue[0]?.delay ?? 0.5
      }
    }
  }
}

function syncCalloutsAndPeriodicHud(
  env: WaveControlEnv,
  structuralDirty: boolean,
  statusDirty: boolean,
  rawDt: number,
): void {
  const sim = env.runtime.simRef.current
  if (sim.callouts.length > 0) {
    let changed = false
    for (let i = sim.callouts.length - 1; i >= 0; i--) {
      const c = sim.callouts[i]
      if (c) {
        c.life -= rawDt
        if (c.life <= 0) {
          sim.callouts.splice(i, 1)
          changed = true
        }
      }
    }
    if (changed) {
      env.setters.setComboCallouts([...sim.callouts])
    }
  }
  if (sim.waveActive && sim.spawnQueue.length === 0 && sim.ghosts.length === 0) {
    handleWaveClearedInSim(env)
  }
  if (statusDirty) {
    sim.metaPending = true
  }
  sim.metaSyncTimer += rawDt
  if (structuralDirty || (sim.metaPending && sim.metaSyncTimer >= 0.1)) {
    sim.metaPending = false
    sim.metaSyncTimer = 0
    syncGhostMetaFromSim(sim, env.setters.setGhostMetaList)
  }
  sim.hudSyncTimer += rawDt
  if (sim.hudSyncTimer >= 0.25) {
    sim.hudSyncTimer = 0
    if (sim.pendingScore > 0) {
      const addScore = sim.pendingScore
      sim.pendingScore = 0
      env.setGameState((prev) => ({ ...prev, score: prev.score + addScore }))
    }
    pushHudSnapshotFromSim(env)
  }
}

export function stepSimulationFrame(env: WaveControlEnv, delta: number, elapsed: number): void {
  const sim = env.runtime.simRef.current
  if (sim.stageEnded) {
    return
  }
  const rawDt = Math.min(delta, 0.08)
  sim.hitStopTimer = decay(sim.hitStopTimer, rawDt)
  const dt = rawDt * sim.speedMult * (sim.hitStopTimer > 0 ? 0.15 : 1)
  stepGoldenWisp(env, rawDt, elapsed)
  tickCooldownsAndSpawnQueue(env, dt, rawDt)
  const dmgCtx = makeDamageContext(env)
  const ghostStep = stepGhostsMovementAndEffects(env, dmgCtx, dt, elapsed)
  if (ghostStep.stageLost) {
    return
  }
  const towerStep = stepTowersAndFire(env, dmgCtx, dt)
  const [projDirty, poolDirty] = [
    stepProjectiles(env, dmgCtx, dt, rawDt),
    stepAcidPools(env, dmgCtx, dt, elapsed),
  ]
  syncActiveParticles(sim.particles, env.runtime.poolRefs.particleMeshRef.current, rawDt)
  syncActiveBeams(sim.beams, env.runtime.poolRefs.beamSlotRefs.current, rawDt)
  syncActiveRings(sim.rings, env.runtime.poolRefs.ringMeshRefs.current, rawDt)
  syncCalloutsAndPeriodicHud(
    env,
    ghostStep.structuralDirty || towerStep.structuralDirty || projDirty || poolDirty,
    ghostStep.statusDirty || towerStep.statusDirty,
    rawDt,
  )
}
