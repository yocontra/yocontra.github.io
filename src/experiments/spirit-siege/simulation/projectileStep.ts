import type { GhostInstance, GhostType } from '../types.ts'
import {
  applyGhostDamageInSim,
  damageGhostsInRadiusInSim,
  type SimRunEnv,
  triggerElementalComboInSim,
} from './combatStep.ts'
import {
  nextSimRandom,
  spawnBurstInPool,
  spawnPoolInPool,
  spawnRingInPool,
  stepArcedProjectilePosition,
} from './engine.ts'
import { MAX_POOLS, MAX_PROJECTILES, type ProjectileItem, type SimulationState } from './types.ts'

const ALCH_HEAVY_TYPES = new Set<GhostType>(['porcelain', 'heavy', 'iron', 'ship', 'dreadnought'])

const getExtraGhostHitRadius = (type: GhostType): number =>
  type === 'dreadnought' || type === 'boss'
    ? 0.72
    : (type === 'ship' ? 0.55 : 0) + (type === 'heavy' || type === 'porcelain' ? 0.25 : 0)

function applyBurnToGhost(g: GhostInstance, p: ProjectileItem, burnDps: number, dur: number): void {
  g.burnTimer = Math.max(g.burnTimer, dur)
  g.burnDps = Math.max(g.burnDps, burnDps)
  g.burnSourceTowerId = p.towerId
  g.burnFromCoinFlame = p.branch === 'coin_flame'
  g.burnCoinFlameLevel = p.towerLevel
}

function applyFireHit(sim: SimulationState, g: GhostInstance, p: ProjectileItem): void {
  if (p.type !== 'fire' || g.type === 'ember') {
    return
  }
  const hotSparks = sim.perks.includes('hot_sparks')
  const burnDps = (8 + p.towerLevel * 6) * (hotSparks ? 2 : 1)
  applyBurnToGhost(g, p, burnDps, 3.2)
  g.burnTimer = 3.2
  if (!hotSparks) {
    return
  }
  for (const ng of sim.ghosts) {
    if (ng.id !== g.id && ng.type !== 'ember' && Math.hypot(ng.x - g.x, ng.z - g.z) <= 1.85) {
      applyBurnToGhost(ng, p, burnDps * 0.75, 2.4)
    }
  }
}

function triggerTerminalDetonation(env: SimRunEnv, p: ProjectileItem): boolean {
  const { sim, events } = env
  const rng = () => nextSimRandom(sim)
  spawnRingInPool(sim.rings, [p.x, p.z, p.splashRadius, p.color])
  spawnRingInPool(sim.rings, [p.x, p.z, p.splashRadius * 0.56, '#fef9c3'])
  spawnBurstInPool(sim.particles, [p.x, 1, p.z, p.color, 16, 4.4], rng)
  spawnBurstInPool(sim.particles, [p.x, 1.15, p.z, '#fef9c3', 8, 3.2], rng)
  if (p.type === 'sun') {
    events.push({ type: 'audio', cue: { kind: 'sun_cast' } })
  }
  const pierceArmor = p.type === 'sun' || p.alchArmorPierce
  return damageGhostsInRadiusInSim(env, { x: p.x, z: p.z, radius: p.splashRadius }, (sg) =>
    p.hitIds.has(sg.id)
      ? null
      : {
          damage: p.damage * 0.65,
          opts: {
            fromFire: p.type === 'fire',
            fromSun: p.type === 'sun',
            fromCoinFlame: p.branch === 'coin_flame',
            pierceArmor,
            alchCoated: p.alchCoated,
            sourceColor: p.color,
            sourceTowerId: p.towerId,
          },
        },
  ).structuralDirty
}

function applyLinearProjectileImpact(
  env: SimRunEnv,
  p: ProjectileItem,
  g: GhostInstance,
  gIdx: number,
): boolean {
  const { sim, events } = env
  const isIceBreak = p.type === 'sun' && (g.chillTimer > 0 || g.freezeTimer > 0)
  if (isIceBreak) {
    triggerElementalComboInSim(sim, events, {
      ghost: g,
      kind: 'ice',
      discover: 'Ice Break',
      color: '#67e8f9',
      x: g.x,
      z: g.z,
      intensity: 42,
      shake: 0.36,
      audioKind: 'ice_break_combo',
    })
  }
  if (p.type === 'sun' && g.type === 'sneaky') {
    g.isHidden = false
  }
  applyFireHit(sim, g, p)
  let mult = 1
  if (isIceBreak) {
    mult = sim.perks.includes('stronger_ice') ? 1.75 : 1.5
  }
  spawnBurstInPool(sim.particles, [g.x, g.y + 1, g.z, p.color, 6, 2.8], () => nextSimRandom(sim))
  events.push({ type: 'audio', cue: { kind: 'hit_impact', towerType: p.type, blocked: false } })
  let structuralDirty = false
  if (
    applyGhostDamageInSim(env, g, p.damage * mult, {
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
  ) {
    sim.ghosts.splice(gIdx, 1)
    structuralDirty = true
  }
  if (p.pierceLeft <= 0 && p.splashRadius > 0 && triggerTerminalDetonation(env, p)) {
    structuralDirty = true
  }
  return structuralDirty
}

function handleArcedFlaskImpact(env: SimRunEnv, p: ProjectileItem): boolean {
  const { sim, events } = env
  const rng = () => nextSimRandom(sim)
  const radius = p.splashRadius || 2.15
  spawnRingInPool(sim.rings, [p.tx, p.tz, radius, p.color])
  spawnRingInPool(sim.rings, [p.tx, p.tz, radius * 0.58, '#dcfce7'])
  events.push(
    { type: 'audio', cue: { kind: 'alch_splash', level: p.towerLevel } },
    { type: 'light_flash', args: [p.tx, 1.4, p.tz, p.color, 22, 0.1] },
  )
  spawnBurstInPool(sim.particles, [p.tx, 0.7, p.tz, p.color, 14, 3.9], rng)
  spawnBurstInPool(sim.particles, [p.tx, 0.9, p.tz, '#dcfce7', 6, 3.0], rng)
  spawnPoolInPool(sim.pools, [
    p.tx,
    p.tz,
    radius * 0.92,
    (12 + p.towerLevel * 10) * (p.branch === 'acid_melt' ? 1.55 : 1),
    p.branch === 'acid_melt' ? 5.6 : 4.2,
    p.towerId,
    p.branch,
    p.towerLevel,
    p.color,
  ])
  return damageGhostsInRadiusInSim(env, { x: p.tx, z: p.tz, radius }, (g) => {
    g.acidTimer = Math.max(g.acidTimer, 4.8 + p.towerLevel * 0.5)
    g.acidDps = Math.max(g.acidDps, 9 + p.towerLevel * 8)
    g.acidSourceTowerId = p.towerId
    const isHeavy = g.armorIntact || ALCH_HEAVY_TYPES.has(g.type)
    let mult = 1
    if (p.branch === 'acid_melt' && p.towerLevel >= 4 && isHeavy) {
      mult = p.towerLevel === 5 ? 2.5 : 1.9
    }
    return {
      damage: p.damage * mult,
      opts: { fromAlch: true, pierceArmor: true, sourceColor: p.color, sourceTowerId: p.towerId },
    }
  }).structuralDirty
}

function stepSingleLinearProjectile(env: SimRunEnv, p: ProjectileItem, dt: number) {
  const { sim } = env
  p.x += p.vx * dt
  p.y = Math.max(0.75, p.y + p.vy * dt)
  p.z += p.vz * dt
  p.traveled += Math.hypot(p.vx * dt, p.vz * dt)
  let structuralDirty = false
  const hitRadius = p.type === 'fire' ? 0.92 : 0.84
  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0 && p.pierceLeft > 0; gIdx--) {
    const g = sim.ghosts[gIdx]
    if (
      g &&
      !p.hitIds.has(g.id) &&
      Math.hypot(g.x - p.x, g.z - p.z) <= hitRadius + getExtraGhostHitRadius(g.type)
    ) {
      p.hitIds.add(g.id)
      p.pierceLeft -= 1
      if (applyLinearProjectileImpact(env, p, g, gIdx)) {
        structuralDirty = true
      }
    }
  }
  return { expired: p.pierceLeft <= 0 || p.traveled >= p.maxDist, structuralDirty }
}

export function stepProjectilesInSim(env: SimRunEnv, dt: number, rawDt: number): boolean {
  const { sim } = env
  const rng = () => nextSimRandom(sim)
  let structuralDirty = false
  for (let i = 0; i < MAX_PROJECTILES; i++) {
    const p = sim.projectiles[i]
    if (!p?.active) {
      continue
    }
    p.prevX = p.x
    p.prevY = p.y
    p.prevZ = p.z
    let res = { expired: false, structuralDirty: false }
    if (p.mode === 'linear') {
      res = stepSingleLinearProjectile(env, p, dt)
    } else {
      const target = sim.ghosts.find((g) => g.id === p.targetId)
      if (target) {
        ;[p.tx, p.ty, p.tz] = [target.x, target.y + 0.5, target.z]
      }
      p.t += dt / p.duration
      if (p.t >= 1) {
        res = { expired: true, structuralDirty: handleArcedFlaskImpact(env, p) }
      } else {
        stepArcedProjectilePosition(p)
      }
    }
    structuralDirty ||= res.structuralDirty
    if (res.expired) {
      p.active = false
      continue
    }
    p.trailTimer += rawDt
    if (p.trailTimer >= 0.026) {
      p.trailTimer = 0
      spawnBurstInPool(sim.particles, [p.x, p.y, p.z, p.color, 1, 0.85], rng)
      spawnBurstInPool(sim.particles, [p.x, p.y, p.z, p.coreColor, 1, 0.45], rng)
    }
  }
  return structuralDirty
}

export function stepAcidPoolsInSim(env: SimRunEnv, dt: number): boolean {
  const { sim } = env
  let structuralDirty = false
  for (let i = 0; i < MAX_POOLS; i++) {
    const pl = sim.pools[i]
    if (!pl?.active) {
      continue
    }
    pl.life -= dt
    if (pl.life <= 0) {
      pl.active = false
      continue
    }
    pl.tickTimer -= dt
    if (pl.tickTimer > 0) {
      continue
    }
    pl.tickTimer = 0.25
    if (nextSimRandom(sim) < 0.45) {
      spawnBurstInPool(
        sim.particles,
        [
          pl.x + (nextSimRandom(sim) - 0.5) * pl.radius,
          0.2,
          pl.z + (nextSimRandom(sim) - 0.5) * pl.radius,
          pl.color,
          1,
          1.1,
        ],
        () => nextSimRandom(sim),
      )
    }
    structuralDirty ||= damageGhostsInRadiusInSim(
      env,
      { x: pl.x, z: pl.z, radius: pl.radius },
      (g) => {
        g.acidTimer = Math.max(g.acidTimer, 3)
        g.acidDps = Math.max(g.acidDps, 8 + pl.towerLevel * 6)
        g.acidSourceTowerId = pl.towerId
        return {
          damage: pl.dps * 0.25,
          opts: {
            fromAlch: true,
            pierceArmor: true,
            sourceColor: pl.color,
            sourceTowerId: pl.towerId,
          },
        }
      },
    ).structuralDirty
  }
  return structuralDirty
}
