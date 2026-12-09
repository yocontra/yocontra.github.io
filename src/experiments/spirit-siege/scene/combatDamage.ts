import { GHOST_SPECS } from '../config/ghosts.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { type DamageEvalOpts, evaluateGhostDamage } from '../simulation/combat.ts'
import { computeKillCoins } from '../simulation/economy.ts'
import type { SimulationState } from '../simulation/types.ts'
import type { GhostInstance, GhostType } from '../types.ts'
import {
  emitBurstParticles,
  emitShockRing,
  pushCombatCallout,
  triggerCombatLightFlash,
} from './combatEffects.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

export interface SpawnGhostParams {
  type: GhostType
  pathIndex: number
  overridePos?: { x: number; z: number; waypointIndex: number; progress?: number }
  mods?: { armored?: boolean; cloaked?: boolean; isChildSpawn?: boolean }
}

export interface GhostDamageContext {
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  spawnGhost: (params: SpawnGhostParams) => void
}

export interface ApplyGhostDamageOpts extends DamageEvalOpts {
  fromIceBreak?: boolean
  fromCoinFlame?: boolean
  coinFlameLevel?: number
  sourceColor?: string
  sourceTowerId?: string
}

function handleBlockedGhostHit(
  ghost: GhostInstance,
  reason: 'fire_immune' | 'ice_immune' | 'iron_immune',
  sim: SimulationState,
  setComboCallouts: SceneStateSetters['setComboCallouts'],
): void {
  gameAudio.playHitImpact(reason === 'ice_immune' ? 'ice' : 'fire', true)
  if (ghost.hitFlash > 0) {
    return
  }
  ghost.hitFlash = 0.18
  const labelMap = {
    fire_immune: { text: 'FIRE IMMUNE!', color: '#fb923c' },
    ice_immune: { text: 'ICE IMMUNE!', color: '#7dd3fc' },
    iron_immune: { text: 'IRON! USE LANTERN/ALCH', color: '#cbd5e1' },
  } as const
  const msg = labelMap[reason]
  pushCombatCallout(sim, setComboCallouts, {
    text: msg.text,
    color: msg.color,
    x: ghost.x,
    y: ghost.y + 2.1,
    z: ghost.z,
  })
}

function spawnGiantDeathChildren(
  ghost: GhostInstance,
  fromIceBreak: boolean | undefined,
  sim: SimulationState,
  ctx: GhostDamageContext,
): void {
  const { setComboCallouts } = ctx.setters
  const basePos = {
    x: ghost.x,
    z: ghost.z,
    waypointIndex: ghost.waypointIndex,
    progress: ghost.progress,
  }

  if (ghost.type === 'dreadnought') {
    pushCombatCallout(sim, setComboCallouts, {
      text: 'DREADNOUGHT CRACKED! 2 SHIPS!',
      color: '#fb7185',
      x: ghost.x,
      y: ghost.y + 3.1,
      z: ghost.z,
    })
    for (let sh = 0; sh < 2; sh++) {
      ctx.spawnGhost({
        type: 'ship',
        pathIndex: ghost.pathIndex,
        overridePos: {
          ...basePos,
          x: ghost.x + (sh === 0 ? -0.55 : 0.55),
          z: ghost.z + (sh === 0 ? 0.45 : -0.45),
        },
        mods: { isChildSpawn: true },
      })
    }
    return
  }

  if (ghost.type === 'ship') {
    pushCombatCallout(sim, setComboCallouts, {
      text: 'SHIP SUNK! CREW ESCAPED!',
      color: '#2dd4bf',
      x: ghost.x,
      y: ghost.y + 2.9,
      z: ghost.z,
    })
    ctx.spawnGhost({
      type: 'heavy',
      pathIndex: ghost.pathIndex,
      overridePos: basePos,
      mods: { isChildSpawn: true },
    })
    for (let f = 0; f < 2; f++) {
      const ang = f * Math.PI + 0.5
      ctx.spawnGhost({
        type: 'fast',
        pathIndex: ghost.pathIndex,
        overridePos: {
          ...basePos,
          x: ghost.x + Math.cos(ang) * 0.6,
          z: ghost.z + Math.sin(ang) * 0.6,
        },
        mods: { isChildSpawn: true },
      })
    }
    return
  }

  if (ghost.type === 'boss' && sim.wave >= 20 && !fromIceBreak) {
    ctx.spawnGhost({
      type: 'ship',
      pathIndex: ghost.pathIndex,
      overridePos: basePos,
      mods: { isChildSpawn: true },
    })
    for (let wk = 0; wk < 2; wk++) {
      ctx.spawnGhost({
        type: 'wraith_knight',
        pathIndex: ghost.pathIndex,
        overridePos: {
          ...basePos,
          x: ghost.x + (wk === 0 ? -0.5 : 0.5),
          z: ghost.z + (wk === 0 ? 0.35 : -0.35),
        },
        mods: { isChildSpawn: true },
      })
    }
  }
}

function spawnStandardDeathChildren(
  ghost: GhostInstance,
  fromIceBreak: boolean | undefined,
  sim: SimulationState,
  ctx: GhostDamageContext,
): void {
  if (fromIceBreak) {
    return
  }
  const basePos = {
    x: ghost.x,
    z: ghost.z,
    waypointIndex: ghost.waypointIndex,
    progress: ghost.progress,
  }
  if (ghost.type === 'porcelain') {
    pushCombatCallout(sim, ctx.setters.setComboCallouts, {
      text: 'SHELL SHATTERED!',
      color: '#e7d7c1',
      x: ghost.x,
      y: ghost.y + 2.3,
      z: ghost.z,
    })
    for (let sp = 0; sp < 2; sp++) {
      ctx.spawnGhost({
        type: 'split',
        pathIndex: ghost.pathIndex,
        overridePos: {
          ...basePos,
          x: ghost.x + (sp === 0 ? -0.42 : 0.42),
          z: ghost.z + (sp === 0 ? 0.3 : -0.3),
        },
        mods: { isChildSpawn: true },
      })
    }
    return
  }
  if (ghost.type === 'split') {
    ctx.spawnGhost({
      type: 'fast',
      pathIndex: ghost.pathIndex,
      overridePos: { ...basePos, x: ghost.x - 0.35, z: ghost.z + 0.25 },
      mods: { isChildSpawn: true },
    })
    ctx.spawnGhost({
      type: 'fast',
      pathIndex: ghost.pathIndex,
      overridePos: { ...basePos, x: ghost.x + 0.35, z: ghost.z - 0.25 },
      mods: { isChildSpawn: true },
    })
  }
}

function handleGhostBanished(
  ghost: GhostInstance,
  opts: ApplyGhostDamageOpts | undefined,
  ctx: GhostDamageContext,
): void {
  const { runtime, setters } = ctx
  const sim = runtime.simRef.current
  const cb = runtime.callbacksRef.current

  sim.totalGhostsStopped += 1
  if (opts?.sourceTowerId) {
    const srcTower = sim.towers.find((t) => t.id === opts.sourceTowerId)
    if (srcTower) {
      srcTower.pops += 1
    }
  }
  const earnedCoins = computeKillCoins({
    baseReward: ghost.reward,
    isBurning: ghost.burnTimer > 0,
    isChildSpawn: ghost.isChildSpawn,
    fromCoinFlame: opts?.fromCoinFlame,
    coinFlameLevel: opts?.coinFlameLevel,
  })
  sim.coins += earnedCoins
  sim.pendingScore += ghost.scoreValue
  cb.onGoalProgress('stop_ghosts', 1)

  if (ghost.burnTimer > 0) {
    cb.onDiscoverCombo('Coin Burn')
  }

  const isBoss = ghost.type === 'boss'
  const isShip = ghost.type === 'ship'
  const isDread = ghost.type === 'dreadnought'
  const isGiant = isBoss || isShip || isDread
  emitBurstParticles(sim, {
    x: ghost.x,
    y: ghost.y + 1.1,
    z: ghost.z,
    color: opts?.sourceColor ?? GHOST_SPECS[ghost.type].color,
    count: isGiant ? 36 : 12,
    speed: isGiant ? 6.2 : 3.4,
  })
  gameAudio.playGhostBanish(isGiant, ghost.type)

  if (isGiant) {
    haptics.bossKill()
    sim.hitStopTimer = isDread || isBoss ? 0.06 : 0.045
    let ringColor = '#fbbf24'
    if (isDread) {
      ringColor = '#ef4444'
    } else if (isShip) {
      ringColor = '#2dd4bf'
    }
    emitShockRing(sim, { x: ghost.x, z: ghost.z, maxRadius: isDread ? 5.2 : 4.2, color: ringColor })
    triggerCombatLightFlash(runtime, {
      x: ghost.x,
      y: 2.2,
      z: ghost.z,
      color: ringColor,
      intensity: 56,
      shake: 1.1,
    })
    cb.onScreenFlash?.('power')
    if (sim.isEndless && (isBoss || isDread)) {
      cb.onBonusGems?.(5)
      pushCombatCallout(sim, setters.setComboCallouts, {
        text: '+5 GEMS!',
        color: '#fde047',
        x: ghost.x,
        y: 2.7,
        z: ghost.z,
      })
    }
  } else {
    haptics.pop(sim.comboStreak)
  }

  spawnGiantDeathChildren(ghost, opts?.fromIceBreak, sim, ctx)
  spawnStandardDeathChildren(ghost, opts?.fromIceBreak, sim, ctx)
}

export function applyGhostDamage(
  ghost: GhostInstance,
  rawDamage: number,
  ctx: GhostDamageContext,
  opts?: ApplyGhostDamageOpts,
): boolean {
  if (ghost.hp <= 0) {
    return false
  }
  const sim = ctx.runtime.simRef.current
  const res = evaluateGhostDamage(ghost, rawDamage, opts)
  if (res.blockedReason) {
    handleBlockedGhostHit(ghost, res.blockedReason, sim, ctx.setters.setComboCallouts)
    return false
  }
  if (res.armorBlocked) {
    gameAudio.playHitImpact('fire', true)
  }
  if (res.armorCracked) {
    emitBurstParticles(sim, {
      x: ghost.x,
      y: ghost.y + 1.1,
      z: ghost.z,
      color: '#cbd5e1',
      count: 12,
      speed: 4.0,
    })
    gameAudio.playSwordClash()
    pushCombatCallout(sim, ctx.setters.setComboCallouts, {
      text: 'ARMOR CRACKED!',
      color: '#fde047',
      x: ghost.x,
      y: ghost.y + 2.2,
      z: ghost.z,
    })
  }
  if (!res.killed) {
    return false
  }
  handleGhostBanished(ghost, opts, ctx)
  return true
}
