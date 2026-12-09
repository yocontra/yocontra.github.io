import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SimulationState } from '../simulation/types.ts'
import type { GhostInstance, PlacedTower, TowerEffectiveStats } from '../types.ts'
import { applyGhostDamage, type GhostDamageContext } from './combatDamage.ts'
import {
  emitBeam,
  emitBurstParticles,
  emitMuzzleParticles,
  emitShockRing,
  pushCombatCallout,
  registerComboStreakInSim,
  triggerCombatLightFlash,
} from './combatEffects.ts'
import type { WaveControlEnv } from './waveControl.ts'

export interface FiringShotParams {
  tower: PlacedTower
  best: GhostInstance
  stats: TowerEffectiveStats
  aimYaw: number
  muzzle: [number, number, number]
  aimDir: [number, number, number]
  sim: SimulationState
  env: WaveControlEnv
  dmgCtx: GhostDamageContext
}

function getZapBeamColor(isShockChain: boolean, tower: PlacedTower): string {
  if (isShockChain) {
    return '#67e8f9'
  }
  return tower.branch === 'boss_beam' ? '#f472b6' : '#c084fc'
}

function getBossBeamMult(level: PlacedTower['level']): number {
  if (level === 5) {
    return 3.2
  }
  return level === 4 ? 2.4 : 1.8
}

function isArmorOrGiantTarget(g: GhostInstance): boolean {
  return (
    g.type === 'heavy' ||
    g.type === 'boss' ||
    g.type === 'ship' ||
    g.type === 'dreadnought' ||
    g.type === 'porcelain' ||
    g.type === 'wraith_knight' ||
    g.type === 'iron'
  )
}

function emitZapComboOrArc(p: FiringShotParams, isShockChain: boolean, beamColor: string): void {
  const { best, stats, muzzle, aimDir, sim, env } = p
  const cb = env.runtime.callbacksRef.current

  emitMuzzleParticles(sim, {
    x: muzzle[0],
    y: muzzle[1],
    z: muzzle[2],
    dirX: aimDir[0],
    dirY: aimDir[1],
    dirZ: aimDir[2],
    color: beamColor,
    count: 5,
    speed: 3.2,
  })

  if (isShockChain) {
    registerComboStreakInSim(sim, env.setGameState)
    gameAudio.playShockChainCombo(sim.comboStreak)
    haptics.combo(sim.comboStreak)
    triggerCombatLightFlash(env.runtime, {
      x: best.x,
      y: 1.8,
      z: best.z,
      color: '#67e8f9',
      intensity: 36,
      shake: 0.34,
    })
    cb.onScreenFlash?.('combo')
    cb.onGoalProgress('trigger_combos', 1)
    cb.onDiscoverCombo('Shock Chain')
    const streakSuffix = sim.comboStreak >= 2 ? ` x${sim.comboStreak}` : ''
    pushCombatCallout(sim, env.setters.setComboCallouts, {
      text: `SHOCK CHAIN!${streakSuffix}`,
      color: '#c084fc',
      x: best.x,
      y: 2.3,
      z: best.z,
    })
    return
  }

  gameAudio.playZapArc(stats.chainCount)
  triggerCombatLightFlash(env.runtime, {
    x: best.x,
    y: 1.4,
    z: best.z,
    color: beamColor,
    intensity: 18,
    shake: 0,
  })
}

export function fireZapTower(p: FiringShotParams): {
  structuralDirty: boolean
  statusDirty: boolean
} {
  const { tower, best, stats, muzzle, sim, dmgCtx } = p
  const isShockChain = best.chillTimer > 0 || best.freezeTimer > 0
  const beamColor = getZapBeamColor(isShockChain, tower)
  emitZapComboOrArc(p, isShockChain, beamColor)

  const maxJumps = stats.chainCount + (isShockChain ? 2 : 0)
  const hitIds = new Set<number>()
  let curr: GhostInstance | null = best
  let prevX = muzzle[0]
  let prevY = muzzle[1]
  let prevZ = muzzle[2]
  let structuralDirty = false

  for (let jump = 0; jump < maxJumps && curr; jump++) {
    hitIds.add(curr.id)
    emitBeam(sim, {
      ax: prevX,
      ay: prevY,
      az: prevZ,
      bx: curr.x,
      by: curr.y + 1.0,
      bz: curr.z,
      color: beamColor,
    })
    prevX = curr.x
    prevY = curr.y + 1.0
    prevZ = curr.z

    let hitDmg = stats.dmg * (jump === 0 ? 1 : 0.78)
    if (isShockChain) {
      hitDmg *= 1.25
    }
    if (tower.branch === 'boss_beam' && isArmorOrGiantTarget(curr)) {
      hitDmg *= getBossBeamMult(tower.level)
    }

    const currId = curr.id
    const killed = applyGhostDamage(curr, hitDmg, dmgCtx, {
      sourceColor: beamColor,
      sourceTowerId: tower.id,
      pierceArmor: tower.branch === 'boss_beam' || stats.alchArmorPierce,
      alchCoated: stats.alchCoated,
    })
    if (killed) {
      const idx = sim.ghosts.findIndex((gg) => gg.id === currId)
      if (idx !== -1) {
        sim.ghosts.splice(idx, 1)
      }
      structuralDirty = true
    }

    curr = findNextZapTarget(sim.ghosts, hitIds, prevX, prevZ)
  }

  return { structuralDirty, statusDirty: false }
}

function findNextZapTarget(
  ghosts: readonly GhostInstance[],
  hitIds: Set<number>,
  prevX: number,
  prevZ: number,
): GhostInstance | null {
  let nextTarget: GhostInstance | null = null
  let nearestDist = 4.2
  for (const cand of ghosts) {
    if (hitIds.has(cand.id) || cand.isHidden) {
      continue
    }
    const d = Math.hypot(cand.x - prevX, cand.z - prevZ)
    if (d < nearestDist) {
      nearestDist = d
      nextTarget = cand
    }
  }
  return nextTarget
}

function applyIceStatusToGhost(params: {
  g: GhostInstance
  tower: PlacedTower
  chillDur: number
  sim: SimulationState
  env: WaveControlEnv
}): void {
  const { g, tower, chillDur, sim, env } = params
  if (g.isCloaked) {
    g.isCloaked = false
    g.isHidden = false
    pushCombatCallout(sim, env.setters.setComboCallouts, {
      text: 'REVEALED!',
      color: '#67e8f9',
      x: g.x,
      y: g.y + 2.0,
      z: g.z,
    })
  } else if (g.type === 'sneaky') {
    g.isHidden = false
  }
  if (g.type === 'frost' && g.acidTimer <= 0) {
    return
  }
  g.chillTimer = Math.max(g.chillTimer, chillDur)
  if (
    g.type !== 'ship' &&
    g.type !== 'dreadnought' &&
    tower.branch === 'deep_freeze' &&
    Math.random() < 0.52 + (tower.level - 3) * 0.16
  ) {
    g.freezeTimer = Math.max(g.freezeTimer, 1.45 + (tower.level - 3) * 0.4)
  }
  if (tower.branch === 'weak_ice') {
    g.weakTimer = Math.max(g.weakTimer, 4.4 + (tower.level - 3) * 0.8)
  }
}

export function fireIceTower(p: FiringShotParams): {
  structuralDirty: boolean
  statusDirty: boolean
} {
  const { tower, stats, muzzle, sim, env, dmgCtx } = p
  let tollColor = '#38bdf8'
  if (tower.branch === 'deep_freeze') {
    tollColor = '#e0f2fe'
  } else if (tower.branch === 'weak_ice') {
    tollColor = '#22d3ee'
  }

  emitShockRing(sim, {
    x: tower.position[0],
    z: tower.position[2],
    maxRadius: stats.range,
    color: tollColor,
  })
  emitShockRing(sim, {
    x: tower.position[0],
    z: tower.position[2],
    maxRadius: stats.range * 0.55,
    color: '#f0f9ff',
  })
  emitBurstParticles(sim, {
    x: muzzle[0],
    y: muzzle[1],
    z: muzzle[2],
    color: tollColor,
    count: 12,
    speed: 3.6,
  })
  gameAudio.playIceChime(tower.level)
  triggerCombatLightFlash(env.runtime, {
    x: tower.position[0],
    y: 1.8,
    z: tower.position[2],
    color: tollColor,
    intensity: 26,
    shake: 0.14,
  })

  const strongerIce = sim.perks.includes('stronger_ice')
  const chillDur = (2.9 + tower.level * 0.55) * (strongerIce ? 1.5 : 1.0)
  let structuralDirty = false
  let statusDirty = false

  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0; gIdx--) {
    const g = sim.ghosts[gIdx]
    if (!g || Math.hypot(g.x - tower.position[0], g.z - tower.position[2]) > stats.range) {
      continue
    }
    applyIceStatusToGhost({ g, tower, chillDur, sim, env })
    const killed = applyGhostDamage(g, stats.dmg, dmgCtx, {
      fromIce: true,
      pierceArmor: tower.branch === 'weak_ice' || stats.alchArmorPierce,
      alchCoated: stats.alchCoated,
      sourceColor: tollColor,
      sourceTowerId: tower.id,
    })
    if (killed) {
      sim.ghosts.splice(gIdx, 1)
      structuralDirty = true
    } else {
      statusDirty = true
    }
  }

  return { structuralDirty, statusDirty }
}

function getSniperHeavyMult(level: PlacedTower['level']): number {
  if (level === 5) {
    return 2.9
  }
  return level === 4 ? 2.2 : 1.6
}

function getSniperFreezeDur(level: PlacedTower['level']): number {
  if (level === 5) {
    return 1.15
  }
  return level === 4 ? 0.85 : 0.55
}

export function fireSniperTower(p: FiringShotParams): boolean {
  const { tower, best, stats, muzzle, aimDir, sim, env, dmgCtx } = p
  let tracerColor = '#e2e8f0'
  if (tower.branch === 'heavy_cripple') {
    tracerColor = '#fde047'
  } else if (tower.branch === 'rapid_shot') {
    tracerColor = '#38bdf8'
  }

  emitBeam(sim, {
    ax: muzzle[0],
    ay: muzzle[1],
    az: muzzle[2],
    bx: best.x,
    by: best.y + 1.15,
    bz: best.z,
    color: tracerColor,
  })
  emitMuzzleParticles(sim, {
    x: muzzle[0],
    y: muzzle[1],
    z: muzzle[2],
    dirX: aimDir[0],
    dirY: aimDir[1],
    dirZ: aimDir[2],
    color: tracerColor,
    count: 6,
    speed: 4.4,
  })
  emitBurstParticles(sim, {
    x: best.x,
    y: best.y + 1.1,
    z: best.z,
    color: tracerColor,
    count: 10,
    speed: 3.6,
  })
  gameAudio.playSniperCrack(tower.level)
  triggerCombatLightFlash(env.runtime, {
    x: best.x,
    y: 1.5,
    z: best.z,
    color: tracerColor,
    intensity: 24,
    shake: tower.branch === 'heavy_cripple' ? 0.25 : 0,
  })

  let hitDmg = stats.dmg
  const isBigTarget =
    best.type === 'heavy' ||
    best.type === 'porcelain' ||
    best.type === 'wraith_knight' ||
    best.type === 'ship' ||
    best.type === 'dreadnought' ||
    best.type === 'boss'
  if (tower.branch === 'heavy_cripple') {
    if (isBigTarget) {
      hitDmg *= getSniperHeavyMult(tower.level)
    }
    best.freezeTimer = Math.max(best.freezeTimer, getSniperFreezeDur(tower.level))
    best.weakTimer = Math.max(best.weakTimer, 3.2)
    if (best.isCloaked) {
      best.isCloaked = false
      best.isHidden = false
    }
    if (tower.level >= 4) {
      emitShockRing(sim, { x: best.x, z: best.z, maxRadius: 1.7, color: '#fde047' })
    }
  }

  const pierce = tower.branch === 'heavy_cripple' || stats.alchArmorPierce
  if (stats.splash > 0) {
    return applySniperSplash(p, hitDmg, tracerColor, pierce)
  }
  const bestId = best.id
  const killed = applyGhostDamage(best, hitDmg, dmgCtx, {
    sourceColor: tracerColor,
    sourceTowerId: tower.id,
    pierceArmor: pierce,
    alchCoated: stats.alchCoated,
  })
  if (killed) {
    const idx = sim.ghosts.findIndex((gg) => gg.id === bestId)
    if (idx !== -1) {
      sim.ghosts.splice(idx, 1)
    }
    return true
  }
  return false
}

function applySniperSplash(
  p: FiringShotParams,
  hitDmg: number,
  tracerColor: string,
  pierce: boolean,
): boolean {
  const { tower, best, stats, sim, dmgCtx } = p
  emitShockRing(sim, { x: best.x, z: best.z, maxRadius: stats.splash, color: '#94a3b8' })
  let structuralDirty = false
  for (let gIdx = sim.ghosts.length - 1; gIdx >= 0; gIdx--) {
    const gg = sim.ghosts[gIdx]
    if (!gg || Math.hypot(gg.x - best.x, gg.z - best.z) > stats.splash) {
      continue
    }
    const dmgShare = gg.id === best.id ? hitDmg : hitDmg * 0.55
    const killed = applyGhostDamage(gg, dmgShare, dmgCtx, {
      sourceColor: tracerColor,
      sourceTowerId: tower.id,
      pierceArmor: pierce,
      alchCoated: stats.alchCoated,
    })
    if (killed) {
      sim.ghosts.splice(gIdx, 1)
      structuralDirty = true
    }
  }
  return structuralDirty
}
