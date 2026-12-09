import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { stepArcedProjectilePosition } from '../simulation/engine.ts'
import {
  type AcidPoolItem,
  MAX_POOLS,
  MAX_PROJECTILES,
  type ProjectileItem,
  type SimulationState,
} from '../simulation/types.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import { applyGhostDamage, type GhostDamageContext } from './combatDamage.ts'
import {
  emitAcidPool,
  emitBurstParticles,
  emitShockRing,
  pushCombatCallout,
  registerComboStreakInSim,
  triggerCombatLightFlash,
} from './combatEffects.ts'
import { syncAcidPoolMeshTransform, syncProjectileMeshTransform } from './poolSync.ts'
import type { WaveControlEnv } from './waveControl.ts'

function getExtraGhostHitRadius(type: GhostType): number {
  if (type === 'dreadnought' || type === 'boss') {
    return 0.72
  }
  if (type === 'ship') {
    return 0.55
  }
  return type === 'heavy' || type === 'porcelain' ? 0.25 : 0
}

function applyHotSparksSpread(
  sim: SimulationState,
  g: GhostInstance,
  p: ProjectileItem,
  burnDps: number,
): void {
  for (const ng of sim.ghosts) {
    if (ng.id === g.id || ng.type === 'ember') {
      continue
    }
    if (Math.hypot(ng.x - g.x, ng.z - g.z) <= 1.85) {
      ng.burnTimer = Math.max(ng.burnTimer, 2.4)
      ng.burnDps = Math.max(ng.burnDps, burnDps * 0.75)
      ng.burnSourceTowerId = p.towerId
      ng.burnFromCoinFlame = p.branch === 'coin_flame'
      ng.burnCoinFlameLevel = p.towerLevel
    }
  }
}

function triggerTerminalDetonation(
  p: ProjectileItem,
  sim: SimulationState,
  dmgCtx: GhostDamageContext,
): boolean {
  emitShockRing(sim, { x: p.x, z: p.z, maxRadius: p.splashRadius, color: p.color })
  emitBurstParticles(sim, { x: p.x, y: 1.0, z: p.z, color: p.color, count: 14, speed: 4.2 })
  if (p.type === 'sun') {
    gameAudio.playSunBlast(p.towerLevel)
  }
  let structuralDirty = false
  for (let sIdx = sim.ghosts.length - 1; sIdx >= 0; sIdx--) {
    const sg = sim.ghosts[sIdx]
    if (!sg || p.hitIds.has(sg.id)) {
      continue
    }
    if (Math.hypot(sg.x - p.x, sg.z - p.z) <= p.splashRadius) {
      const sKilled = applyGhostDamage(sg, p.damage * 0.65, dmgCtx, {
        fromFire: p.type === 'fire',
        fromSun: p.type === 'sun',
        fromCoinFlame: p.branch === 'coin_flame',
        pierceArmor: p.type === 'sun' || p.alchArmorPierce,
        alchCoated: p.alchCoated,
        sourceColor: p.color,
        sourceTowerId: p.towerId,
      })
      if (sKilled) {
        sim.ghosts.splice(sIdx, 1)
        structuralDirty = true
      }
    }
  }
  return structuralDirty
}

function applyIceBreakIfTriggered(
  p: ProjectileItem,
  g: GhostInstance,
  env: WaveControlEnv,
): boolean {
  const isChilled = g.chillTimer > 0 || g.freezeTimer > 0
  if (p.type !== 'sun' || !isChilled) {
    return false
  }
  const sim = env.runtime.simRef.current
  const cb = env.runtime.callbacksRef.current
  registerComboStreakInSim(sim, env.setGameState)
  gameAudio.playIceBreakCombo(sim.comboStreak)
  haptics.combo(sim.comboStreak)
  triggerCombatLightFlash(env.runtime, {
    x: g.x,
    y: 1.8,
    z: g.z,
    color: '#67e8f9',
    intensity: 42,
    shake: 0.36,
  })
  cb.onScreenFlash?.('combo')
  cb.onGoalProgress('trigger_combos', 1)
  cb.onDiscoverCombo('Ice Break')
  const streakSuffix = sim.comboStreak >= 2 ? ` x${sim.comboStreak}` : ''
  pushCombatCallout(sim, env.setters.setComboCallouts, {
    text: `ICE BREAK!${streakSuffix}`,
    color: '#67e8f9',
    x: g.x,
    y: 2.35,
    z: g.z,
  })
  return true
}

function applyLinearProjectileImpact(params: {
  p: ProjectileItem
  g: GhostInstance
  gIdx: number
  env: WaveControlEnv
  dmgCtx: GhostDamageContext
}): boolean {
  const { p, g, gIdx, env, dmgCtx } = params
  const sim = env.runtime.simRef.current
  const strongerIce = sim.perks.includes('stronger_ice')
  const hotSparks = sim.perks.includes('hot_sparks')

  const isIceBreak = applyIceBreakIfTriggered(p, g, env)
  if (p.type === 'sun' && g.type === 'sneaky') {
    g.isHidden = false
  }
  if (p.type === 'fire' && g.type !== 'ember') {
    const burnDps = (8 + p.towerLevel * 6) * (hotSparks ? 2 : 1)
    g.burnTimer = 3.2
    g.burnDps = Math.max(g.burnDps, burnDps)
    g.burnSourceTowerId = p.towerId
    g.burnFromCoinFlame = p.branch === 'coin_flame'
    g.burnCoinFlameLevel = p.towerLevel
    if (hotSparks) {
      applyHotSparksSpread(sim, g, p, burnDps)
    }
  }

  let mult = 1.0
  if (isIceBreak) {
    mult = strongerIce ? 1.75 : 1.5
  }
  emitBurstParticles(sim, { x: g.x, y: g.y + 1.0, z: g.z, color: p.color, count: 6, speed: 2.8 })
  gameAudio.playHitImpact(p.type, false)

  let structuralDirty = false
  const killed = applyGhostDamage(g, p.damage * mult, dmgCtx, {
    fromFire: p.type === 'fire',
    fromSun: p.type === 'sun',
    fromIceBreak: isIceBreak,
    fromCoinFlame: p.branch === 'coin_flame',
    pierceArmor: p.type === 'sun' || p.alchArmorPierce,
    alchCoated: p.alchCoated,
    coinFlameLevel: p.towerLevel,
    sourceColor: p.color,
    sourceTowerId: p.towerId,
  })
  if (killed) {
    sim.ghosts.splice(gIdx, 1)
    structuralDirty = true
  }

  if (p.pierceLeft <= 0 && p.splashRadius > 0 && triggerTerminalDetonation(p, sim, dmgCtx)) {
    structuralDirty = true
  }

  return structuralDirty
}

function handleArcedFlaskImpact(
  p: ProjectileItem,
  sim: SimulationState,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
): boolean {
  const radius = p.splashRadius || 2.15
  emitShockRing(sim, { x: p.tx, z: p.tz, maxRadius: radius, color: p.color })
  gameAudio.playAlchSplash(p.towerLevel)
  triggerCombatLightFlash(env.runtime, {
    x: p.tx,
    y: 1.4,
    z: p.tz,
    color: p.color,
    intensity: 22,
    shake: 0.1,
  })
  emitBurstParticles(sim, { x: p.tx, y: 0.7, z: p.tz, color: p.color, count: 16, speed: 3.8 })

  const poolDur = p.branch === 'acid_melt' ? 5.6 : 4.2
  const poolDps = (12 + p.towerLevel * 10) * (p.branch === 'acid_melt' ? 1.55 : 1.0)
  emitAcidPool(sim, {
    x: p.tx,
    z: p.tz,
    radius: radius * 0.92,
    dps: poolDps,
    duration: poolDur,
    towerId: p.towerId,
    branch: p.branch,
    towerLevel: p.towerLevel,
    color: p.color,
  })

  let structuralDirty = false
  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0; gIdx--) {
    const g = sim.ghosts[gIdx]
    if (!g || Math.hypot(g.x - p.tx, g.z - p.tz) > radius) {
      continue
    }
    g.acidTimer = Math.max(g.acidTimer, 4.8 + p.towerLevel * 0.5)
    g.acidDps = Math.max(g.acidDps, 9 + p.towerLevel * 8)
    g.acidSourceTowerId = p.towerId
    let mult = 1.0
    const isHeavyArmored =
      g.type === 'porcelain' ||
      g.type === 'heavy' ||
      g.type === 'iron' ||
      g.type === 'ship' ||
      g.type === 'dreadnought' ||
      g.armorIntact
    if (p.branch === 'acid_melt' && p.towerLevel >= 4 && isHeavyArmored) {
      mult *= p.towerLevel === 5 ? 2.5 : 1.9
    }
    const killed = applyGhostDamage(g, p.damage * mult, dmgCtx, {
      fromAlch: true,
      pierceArmor: true,
      sourceColor: p.color,
      sourceTowerId: p.towerId,
    })
    if (killed) {
      sim.ghosts.splice(gIdx, 1)
      structuralDirty = true
    }
  }
  return structuralDirty
}

function stepSingleLinearProjectile(
  p: ProjectileItem,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { expired: boolean; structuralDirty: boolean } {
  const sim = env.runtime.simRef.current
  const stepX = p.vx * dt
  const stepY = p.vy * dt
  const stepZ = p.vz * dt
  p.x += stepX
  p.y = Math.max(0.75, p.y + stepY)
  p.z += stepZ
  p.traveled += Math.hypot(stepX, stepZ)

  let structuralDirty = false
  const hitRadius = p.type === 'fire' ? 0.92 : 0.84
  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0 && p.pierceLeft > 0; gIdx--) {
    const g = sim.ghosts[gIdx]
    if (!g || p.hitIds.has(g.id)) {
      continue
    }
    if (Math.hypot(g.x - p.x, g.z - p.z) <= hitRadius + getExtraGhostHitRadius(g.type)) {
      p.hitIds.add(g.id)
      p.pierceLeft -= 1
      if (applyLinearProjectileImpact({ p, g, gIdx, env, dmgCtx })) {
        structuralDirty = true
      }
    }
  }

  return {
    expired: p.pierceLeft <= 0 || p.traveled >= p.maxDist,
    structuralDirty,
  }
}

function stepSingleArcedProjectile(
  p: ProjectileItem,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
): { expired: boolean; structuralDirty: boolean } {
  const sim = env.runtime.simRef.current
  const target = sim.ghosts.find((g) => g.id === p.targetId)
  if (target) {
    p.tx = target.x
    p.ty = target.y + 0.5
    p.tz = target.z
  }
  p.t += dt / p.duration
  if (p.t >= 1.0) {
    const structuralDirty = handleArcedFlaskImpact(p, sim, env, dmgCtx)
    return { expired: true, structuralDirty }
  }
  stepArcedProjectilePosition(p)
  return { expired: false, structuralDirty: false }
}

export function stepProjectiles(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  rawDt: number,
): boolean {
  const sim = env.runtime.simRef.current
  const poolRefs = env.runtime.poolRefs
  let structuralDirty = false

  for (let i = 0; i < MAX_PROJECTILES; i++) {
    const p = sim.projectiles[i]
    const grp = poolRefs.projGroupRefs.current[i]
    if (!p) {
      continue
    }
    if (!p.active) {
      if (grp?.visible) {
        grp.visible = false
      }
      continue
    }

    const prev = { x: p.x, y: p.y, z: p.z }
    const res =
      p.mode === 'linear'
        ? stepSingleLinearProjectile(p, env, dmgCtx, dt)
        : stepSingleArcedProjectile(p, env, dmgCtx, dt)

    if (res.structuralDirty) {
      structuralDirty = true
    }
    if (res.expired) {
      p.active = false
      if (grp) {
        grp.visible = false
      }
      continue
    }

    p.trailTimer += rawDt
    if (p.trailTimer >= 0.04) {
      p.trailTimer = 0
      emitBurstParticles(sim, { x: p.x, y: p.y, z: p.z, color: p.color, count: 1, speed: 0.85 })
    }
    syncProjectileMeshTransform(p, i, prev, poolRefs)
  }

  return structuralDirty
}

function tickSingleAcidPool(
  pl: AcidPoolItem,
  sim: SimulationState,
  dmgCtx: GhostDamageContext,
): boolean {
  if (Math.random() < 0.45) {
    emitBurstParticles(sim, {
      x: pl.x + (Math.random() - 0.5) * pl.radius,
      y: 0.2,
      z: pl.z + (Math.random() - 0.5) * pl.radius,
      color: pl.color,
      count: 1,
      speed: 1.1,
    })
  }
  let structuralDirty = false
  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0; gIdx--) {
    const g = sim.ghosts[gIdx]
    if (!g || Math.hypot(g.x - pl.x, g.z - pl.z) > pl.radius) {
      continue
    }
    g.acidTimer = Math.max(g.acidTimer, 3.0)
    g.acidDps = Math.max(g.acidDps, 8 + pl.towerLevel * 6)
    g.acidSourceTowerId = pl.towerId
    const killed = applyGhostDamage(g, pl.dps * 0.25, dmgCtx, {
      fromAlch: true,
      pierceArmor: true,
      sourceColor: pl.color,
      sourceTowerId: pl.towerId,
    })
    if (killed) {
      sim.ghosts.splice(gIdx, 1)
      structuralDirty = true
    }
  }
  return structuralDirty
}

export function stepAcidPools(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  elapsed: number,
): boolean {
  const sim = env.runtime.simRef.current
  const poolMeshRefs = env.runtime.poolRefs.poolMeshRefs.current
  let structuralDirty = false

  for (let i = 0; i < MAX_POOLS; i++) {
    const pl = sim.pools[i]
    const m = poolMeshRefs[i]
    if (!pl) {
      continue
    }
    if (!pl.active) {
      if (m?.visible) {
        m.visible = false
      }
      continue
    }
    pl.life -= dt
    if (pl.life <= 0) {
      pl.active = false
      if (m) {
        m.visible = false
      }
      continue
    }
    pl.tickTimer -= dt
    if (pl.tickTimer <= 0) {
      pl.tickTimer = 0.25
      if (tickSingleAcidPool(pl, sim, dmgCtx)) {
        structuralDirty = true
      }
    }
    syncAcidPoolMeshTransform(pl, i, m, elapsed)
  }

  return structuralDirty
}
