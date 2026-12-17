import { gameAudio } from '../platform/audio.ts'
import { stepArcedProjectilePosition } from '../simulation/engine.ts'
import {
  type AcidPoolItem,
  MAX_POOLS,
  MAX_PROJECTILES,
  type ProjectileItem,
  type SimulationState,
} from '../simulation/types.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import {
  applyGhostDamage,
  damageGhostsInRadius,
  emitAcidPool,
  emitBurstParticles,
  emitShockRing,
  type GhostDamageContext,
  triggerCombatLightFlash,
  triggerElementalCombo,
} from './combatDamage.ts'
import { syncAcidPoolMeshTransform, syncProjectileMeshTransform } from './poolSync.ts'
import type { WaveControlEnv } from './waveControl.ts'

const ALCH_HEAVY_TYPES = new Set<GhostType>(['porcelain', 'heavy', 'iron', 'ship', 'dreadnought'])

function getExtraGhostHitRadius(type: GhostType): number {
  if (type === 'dreadnought' || type === 'boss') {
    return 0.72
  }
  if (type === 'ship') {
    return 0.55
  }
  return type === 'heavy' || type === 'porcelain' ? 0.25 : 0
}

function applyBurnToGhost(g: GhostInstance, p: ProjectileItem, burnDps: number, dur: number): void {
  g.burnTimer = Math.max(g.burnTimer, dur)
  g.burnDps = Math.max(g.burnDps, burnDps)
  g.burnSourceTowerId = p.towerId
  g.burnFromCoinFlame = p.branch === 'coin_flame'
  g.burnCoinFlameLevel = p.towerLevel
}

function triggerTerminalDetonation(
  p: ProjectileItem,
  sim: SimulationState,
  dmgCtx: GhostDamageContext,
): boolean {
  emitShockRing(sim, [p.x, p.z, p.splashRadius, p.color])
  emitShockRing(sim, [p.x, p.z, p.splashRadius * 0.56, '#fef9c3'])
  emitBurstParticles(sim, [p.x, 1, p.z, p.color, 16, 4.4])
  emitBurstParticles(sim, [p.x, 1.15, p.z, '#fef9c3', 8, 3.2])
  if (p.type === 'sun') {
    gameAudio.playSunBlast(p.towerLevel)
  }
  const pierceArmor = p.type === 'sun' || p.alchArmorPierce
  return damageGhostsInRadius(sim, { x: p.x, z: p.z, radius: p.splashRadius }, dmgCtx, (sg) =>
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

function applyLinearProjectileImpact(params: {
  p: ProjectileItem
  g: GhostInstance
  gIdx: number
  env: WaveControlEnv
  dmgCtx: GhostDamageContext
}): boolean {
  const { p, g, gIdx, env, dmgCtx } = params
  const sim = env.runtime.simRef.current
  const isIceBreak = p.type === 'sun' && (g.chillTimer > 0 || g.freezeTimer > 0)
  if (isIceBreak) {
    triggerElementalCombo(env, {
      kind: 'ice',
      discover: 'Ice Break',
      color: '#67e8f9',
      x: g.x,
      z: g.z,
      intensity: 42,
      shake: 0.36,
      playAudio: (streak) => gameAudio.playIceBreakCombo(streak),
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
  emitBurstParticles(sim, [g.x, g.y + 1, g.z, p.color, 6, 2.8])
  gameAudio.playHitImpact(p.type, false)
  let structuralDirty = false
  if (
    applyGhostDamage(g, p.damage * mult, dmgCtx, {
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
  emitShockRing(sim, [p.tx, p.tz, radius, p.color])
  emitShockRing(sim, [p.tx, p.tz, radius * 0.58, '#dcfce7'])
  gameAudio.playAlchSplash(p.towerLevel)
  triggerCombatLightFlash(env.runtime, [p.tx, 1.4, p.tz, p.color, 22, 0.1])
  emitBurstParticles(sim, [p.tx, 0.7, p.tz, p.color, 14, 3.9])
  emitBurstParticles(sim, [p.tx, 0.9, p.tz, '#dcfce7', 6, 3.0])
  emitAcidPool(sim, [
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
  return damageGhostsInRadius(sim, { x: p.tx, z: p.tz, radius }, dmgCtx, (g) => {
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

function stepSingleLinearProjectile(
  p: ProjectileItem,
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
) {
  const sim = env.runtime.simRef.current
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
      if (applyLinearProjectileImpact({ p, g, gIdx, env, dmgCtx })) {
        structuralDirty = true
      }
    }
  }
  return { expired: p.pierceLeft <= 0 || p.traveled >= p.maxDist, structuralDirty }
}

export function stepProjectiles(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  rawDt: number,
): boolean {
  const [sim, poolRefs] = [env.runtime.simRef.current, env.runtime.poolRefs]
  let structuralDirty = false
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
    const prev = { x: p.x, y: p.y, z: p.z }
    let res = { expired: false, structuralDirty: false }
    if (p.mode === 'linear') {
      res = stepSingleLinearProjectile(p, env, dmgCtx, dt)
    } else {
      const target = sim.ghosts.find((g) => g.id === p.targetId)
      if (target) {
        ;[p.tx, p.ty, p.tz] = [target.x, target.y + 0.5, target.z]
      }
      p.t += dt / p.duration
      if (p.t >= 1) {
        res = { expired: true, structuralDirty: handleArcedFlaskImpact(p, sim, env, dmgCtx) }
      } else {
        stepArcedProjectilePosition(p)
      }
    }
    structuralDirty ||= res.structuralDirty
    if (res.expired) {
      p.active = false
      if (grp) {
        grp.visible = false
      }
      continue
    }
    p.trailTimer += rawDt
    if (p.trailTimer >= 0.026) {
      p.trailTimer = 0
      emitBurstParticles(sim, [p.x, p.y, p.z, p.color, 1, 0.85])
      emitBurstParticles(sim, [p.x, p.y, p.z, p.coreColor, 1, 0.45])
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
    emitBurstParticles(sim, [
      pl.x + (Math.random() - 0.5) * pl.radius,
      0.2,
      pl.z + (Math.random() - 0.5) * pl.radius,
      pl.color,
      1,
      1.1,
    ])
  }
  return damageGhostsInRadius(sim, { x: pl.x, z: pl.z, radius: pl.radius }, dmgCtx, (g) => {
    g.acidTimer = Math.max(g.acidTimer, 3)
    g.acidDps = Math.max(g.acidDps, 8 + pl.towerLevel * 6)
    g.acidSourceTowerId = pl.towerId
    return {
      damage: pl.dps * 0.25,
      opts: { fromAlch: true, pierceArmor: true, sourceColor: pl.color, sourceTowerId: pl.towerId },
    }
  }).structuralDirty
}

export function stepAcidPools(
  env: WaveControlEnv,
  dmgCtx: GhostDamageContext,
  dt: number,
  elapsed: number,
): boolean {
  const [sim, poolMeshRefs] = [
    env.runtime.simRef.current,
    env.runtime.poolRefs.poolMeshRefs.current,
  ]
  let structuralDirty = false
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
    pl.life -= dt
    if (pl.life <= 0) {
      pl.active = false
      if (m?.visible) {
        m.visible = false
      }
      continue
    }
    pl.tickTimer -= dt
    if (pl.tickTimer <= 0) {
      pl.tickTimer = 0.25
      structuralDirty ||= tickSingleAcidPool(pl, sim, dmgCtx)
    }
    syncAcidPoolMeshTransform(pl, i, m, elapsed)
  }
  return structuralDirty
}
