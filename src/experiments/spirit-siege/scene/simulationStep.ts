import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { computeSlowFactor } from '../simulation/combat.ts'
import { advanceGhostAlongPath } from '../simulation/waves.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import { applyGhostDamage, type GhostDamageContext } from './combatDamage.ts'
import { emitShockRing, pushCombatCallout } from './combatEffects.ts'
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

function stepGoldenWisp(env: WaveControlEnv, rawDt: number, elapsed: number): void {
  const sim = env.runtime.simRef.current
  if (
    sim.waveActive &&
    sim.wave >= 4 &&
    sim.wave % 4 === 0 &&
    sim.goldenWisp.lastSpawnWave !== sim.wave &&
    !sim.goldenWisp.active &&
    sim.spawnQueue.length <= 4
  ) {
    sim.goldenWisp.lastSpawnWave = sim.wave
    sim.goldenWisp.active = true
    const fromLeft = sim.wave % 8 === 4
    sim.goldenWisp.x = fromLeft ? -15 : 15
    sim.goldenWisp.z = (Math.random() - 0.5) * 10
    sim.goldenWisp.vx = fromLeft ? 3.1 : -3.1
    sim.goldenWisp.phase = Math.random() * Math.PI * 2
    sim.goldenWisp.life = 11.5
    env.setters.setGoldenWispVisible(true)
    pushCombatCallout(sim, env.setters.setComboCallouts, {
      text: 'GOLDEN WISP! TAP IT!',
      color: '#fde047',
      x: sim.goldenWisp.x * 0.5,
      y: 2.8,
      z: sim.goldenWisp.z,
    })
  }
  if (!sim.goldenWisp.active) {
    return
  }
  sim.goldenWisp.life -= rawDt
  sim.goldenWisp.x += sim.goldenWisp.vx * rawDt
  sim.goldenWisp.z += Math.sin(elapsed * 2.2 + sim.goldenWisp.phase) * 2.4 * rawDt
  const wispGrp = env.runtime.poolRefs.goldenWispGroupRef.current
  if (wispGrp) {
    wispGrp.position.set(sim.goldenWisp.x, 0, sim.goldenWisp.z)
  }
  if (sim.goldenWisp.life <= 0 || Math.abs(sim.goldenWisp.x) > 17) {
    sim.goldenWisp.active = false
    env.setters.setGoldenWispVisible(false)
  }
}

function getBossBoostNearGhost(ghost: GhostInstance, ghosts: readonly GhostInstance[]): number {
  if (ghost.type === 'boss') {
    return 1.0
  }
  for (const other of ghosts) {
    if (other.type === 'boss' && Math.hypot(other.x - ghost.x, other.z - ghost.z) < 4.8) {
      return 1.2
    }
  }
  return 1.0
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
  emitShockRing(sim, { x: ghost.x, z: ghost.z, maxRadius: 3.8, color: '#f43f5e' })
  pushCombatCallout(sim, env.setters.setComboCallouts, {
    text: 'BOSS SUMMON!',
    color: '#fb7185',
    x: ghost.x,
    y: 2.9,
    z: ghost.z,
  })
  const escortType: GhostType = sim.wave >= 15 ? 'sneaky' : 'fast'
  const armored = sim.wave >= 18
  spawnGhostInSim(env, {
    type: escortType,
    pathIndex: ghost.pathIndex,
    overridePos: {
      x: ghost.x - 0.45,
      z: ghost.z + 0.32,
      waypointIndex: ghost.waypointIndex,
      progress: ghost.progress,
    },
    mods: { isChildSpawn: true, armored },
  })
  spawnGhostInSim(env, {
    type: escortType,
    pathIndex: ghost.pathIndex,
    overridePos: {
      x: ghost.x + 0.45,
      z: ghost.z - 0.32,
      waypointIndex: ghost.waypointIndex,
      progress: ghost.progress,
    },
    mods: { isChildSpawn: true, armored },
  })
  return true
}

function updateGhostVisualGroup(g: GhostInstance, env: WaveControlEnv, elapsed: number): void {
  const grp = env.runtime.ghostGroupRefs.current.get(g.id)
  if (!grp) {
    return
  }
  const isGiant = g.type === 'boss' || g.type === 'ship' || g.type === 'dreadnought'
  const laneStagger = isGiant ? 0 : ((g.id % 5) - 2) * 0.16
  const offX = Math.cos(g.yaw) * laneStagger
  const offZ = -Math.sin(g.yaw) * laneStagger
  const bob = Math.sin(elapsed * 4.2 + g.id) * 0.11
  grp.position.set(g.x + offX, g.y + 0.03 + Math.max(0, bob), g.z + offZ)
  grp.rotation.y = g.yaw
  grp.scale.setScalar(g.hitFlash > 0 ? 1.07 : 1.0)
}

function tickGhostTimersAndDoTs(
  g: GhostInstance,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { died: boolean; rallied: boolean } {
  if (g.chillTimer > 0) {
    g.chillTimer = Math.max(0, g.chillTimer - dt)
  }
  if (g.freezeTimer > 0) {
    g.freezeTimer = Math.max(0, g.freezeTimer - dt)
  }
  if (g.weakTimer > 0) {
    g.weakTimer = Math.max(0, g.weakTimer - dt)
  }
  if (g.hitFlash > 0) {
    g.hitFlash = Math.max(0, g.hitFlash - dt)
  }
  if (g.regenDelayTimer > 0) {
    g.regenDelayTimer = Math.max(0, g.regenDelayTimer - dt)
  }

  if (
    g.type === 'regen' &&
    g.freezeTimer <= 0 &&
    g.hp > 0 &&
    g.hp < g.maxHp &&
    g.regenDelayTimer <= 0
  ) {
    const burnPenalty = g.burnTimer > 0 ? 0.45 : 1.0
    g.hp = Math.min(g.maxHp, g.hp + g.maxHp * 0.085 * burnPenalty * dt)
  }

  if (g.type === 'sneaky') {
    g.sneakPhase += dt * 1.25
    g.isHidden = g.chillTimer <= 0 && g.freezeTimer <= 0 && Math.sin(g.sneakPhase) > 0.25
  } else {
    g.isHidden = g.isCloaked
  }

  const rallied = stepSingleGhostBossRally(g, env, dt)

  if (g.burnTimer > 0) {
    g.burnTimer = Math.max(0, g.burnTimer - dt)
    const died = applyGhostDamage(g, g.burnDps * dt, dmgCtx, {
      fromFire: true,
      fromCoinFlame: g.burnFromCoinFlame,
      coinFlameLevel: g.burnCoinFlameLevel,
      sourceTowerId: g.burnSourceTowerId,
      sourceColor: '#fb923c',
    })
    if (died) {
      return { died: true, rallied }
    }
  }

  if (g.acidTimer > 0) {
    g.acidTimer = Math.max(0, g.acidTimer - dt)
    const died = applyGhostDamage(g, g.acidDps * dt, dmgCtx, {
      fromAlch: true,
      sourceTowerId: g.acidSourceTowerId,
      sourceColor: '#34d399',
    })
    if (died) {
      return { died: true, rallied }
    }
  }

  return { died: false, rallied }
}

function stepGhostsMovementAndEffects(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  elapsed: number,
): { structuralDirty: boolean; statusDirty: boolean; stageLost: boolean } {
  const sim = env.runtime.simRef.current
  let structuralDirty = false
  let statusDirty = false

  for (let i = sim.ghosts.length - 1; i >= 0; i--) {
    const g = sim.ghosts[i]
    if (!g) {
      continue
    }
    const prevChilled = g.chillTimer > 0
    const prevFrozen = g.freezeTimer > 0
    const prevBurn = g.burnTimer > 0
    const prevAcid = g.acidTimer > 0
    const prevWeak = g.weakTimer > 0
    const prevHidden = g.isHidden
    const prevArmor = g.armorIntact
    const prevBucket = Math.ceil((g.hp / g.maxHp) * 10)

    const tickRes = tickGhostTimersAndDoTs(g, env, dmgCtx, dt)
    if (tickRes.rallied) {
      structuralDirty = true
    }
    if (tickRes.died) {
      sim.ghosts.splice(i, 1)
      structuralDirty = true
      continue
    }

    const slowFactor = computeSlowFactor(g)
    const bossBoost = getBossBoostNearGhost(g, sim.ghosts)
    const stealthBurst = g.type === 'sneaky' && g.isHidden ? 1.18 : 1.0
    const moveDist = g.speed * slowFactor * bossBoost * stealthBurst * dt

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

    const nowBucket = Math.ceil((g.hp / g.maxHp) * 10)
    if (
      prevChilled !== g.chillTimer > 0 ||
      prevFrozen !== g.freezeTimer > 0 ||
      prevBurn !== g.burnTimer > 0 ||
      prevAcid !== g.acidTimer > 0 ||
      prevWeak !== g.weakTimer > 0 ||
      prevHidden !== g.isHidden ||
      prevArmor !== g.armorIntact ||
      prevBucket !== nowBucket
    ) {
      statusDirty = true
    }
  }

  return { structuralDirty, statusDirty, stageLost: false }
}

function tickCooldownsAndSpawnQueue(env: WaveControlEnv, dt: number, rawDt: number): void {
  const sim = env.runtime.simRef.current
  if (sim.shockCooldown > 0) {
    sim.shockCooldown = Math.max(0, sim.shockCooldown - rawDt)
  }
  if (sim.boostCooldown > 0) {
    sim.boostCooldown = Math.max(0, sim.boostCooldown - rawDt)
  }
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
  if (sim.hitStopTimer > 0) {
    sim.hitStopTimer = Math.max(0, sim.hitStopTimer - rawDt)
  }
  const dt = rawDt * sim.speedMult * (sim.hitStopTimer > 0 ? 0.15 : 1.0)

  stepGoldenWisp(env, rawDt, elapsed)
  tickCooldownsAndSpawnQueue(env, dt, rawDt)

  const dmgCtx = makeDamageContext(env)
  const ghostStep = stepGhostsMovementAndEffects(env, dmgCtx, dt, elapsed)
  if (ghostStep.stageLost) {
    return
  }

  const towerStep = stepTowersAndFire(env, dmgCtx, dt)
  const projDirty = stepProjectiles(env, dmgCtx, dt, rawDt)
  const poolDirty = stepAcidPools(env, dmgCtx, dt, elapsed)

  const structuralDirty =
    ghostStep.structuralDirty || towerStep.structuralDirty || projDirty || poolDirty
  const statusDirty = ghostStep.statusDirty || towerStep.statusDirty

  syncActiveParticles(sim.particles, env.runtime.poolRefs.particleMeshRef.current, rawDt)
  syncActiveBeams(sim.beams, env.runtime.poolRefs.beamMeshRefs.current, rawDt)
  syncActiveRings(sim.rings, env.runtime.poolRefs.ringMeshRefs.current, rawDt)

  syncCalloutsAndPeriodicHud(env, structuralDirty, statusDirty, rawDt)
}
