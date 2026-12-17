import { gameAudio } from '../platform/audio.ts'
import type { SimulationState } from '../simulation/types.ts'
import type { GhostInstance, GhostType, PlacedTower, TowerEffectiveStats } from '../types.ts'
import {
  applyGhostDamage,
  damageGhostsInRadius,
  emitBeam,
  emitBurstParticles,
  emitMuzzleVec,
  emitShockRing,
  type GhostDamageContext,
  pushCombatCallout,
  spliceGhostById,
  triggerCombatLightFlash,
  triggerElementalCombo,
} from './combatDamage.ts'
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

const BIG_TARGET_TYPES = new Set<GhostType>([
  'heavy',
  'porcelain',
  'wraith_knight',
  'ship',
  'dreadnought',
  'boss',
])
const getLvScale = (lv: PlacedTower['level'], lo: number, mid: number, hi: number): number =>
  [lo, mid, hi][Math.max(0, lv - 3)] ?? lo
const BRANCH_COLORS: Partial<Record<PlacedTower['branch'], string>> = {
  boss_beam: '#f472b6',
  deep_freeze: '#e0f2fe',
  weak_ice: '#22d3ee',
  heavy_cripple: '#fde047',
  rapid_shot: '#38bdf8',
}
const revealGhost = (g: GhostInstance) => {
  g.isCloaked = false
  g.isHidden = false
}

function findNextZapTarget(
  ghosts: readonly GhostInstance[],
  hitIds: Set<number>,
  prevX: number,
  prevZ: number,
): GhostInstance | null {
  let [nextTarget, nearestDist]: [GhostInstance | null, number] = [null, 4.2]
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

export function fireZapTower(p: FiringShotParams): {
  structuralDirty: boolean
  statusDirty: boolean
} {
  const { tower, best, stats, muzzle, aimDir, sim, env, dmgCtx } = p
  const isShockChain = best.chillTimer > 0 || best.freezeTimer > 0
  const beamColor = isShockChain ? '#67e8f9' : (BRANCH_COLORS[tower.branch] ?? '#c084fc')
  emitMuzzleVec(sim, muzzle, aimDir, [beamColor, 5, 3.2])
  if (isShockChain) {
    triggerElementalCombo(env, {
      kind: 'shock',
      discover: 'Shock Chain',
      color: '#67e8f9',
      calloutColor: '#c084fc',
      x: best.x,
      y: 2.3,
      z: best.z,
      intensity: 36,
      shake: 0.34,
      playAudio: (streak) => gameAudio.playShockChainCombo(streak),
    })
  } else {
    gameAudio.playZapArc(stats.chainCount)
    triggerCombatLightFlash(env.runtime, [best.x, 1.4, best.z, beamColor, 18])
  }
  const [maxJumps, hitIds] = [stats.chainCount + (isShockChain ? 2 : 0), new Set<number>()]
  let [curr, structuralDirty]: [GhostInstance | null, boolean] = [best, false]
  let [prevX, prevY, prevZ] = muzzle
  for (let jump = 0; jump < maxJumps && curr; jump++) {
    hitIds.add(curr.id)
    emitBeam(sim, [prevX, prevY, prevZ, curr.x, curr.y + 1, curr.z, beamColor])
    ;[prevX, prevY, prevZ] = [curr.x, curr.y + 1, curr.z]
    let hitDmg = stats.dmg * (jump === 0 ? 1 : 0.78) * (isShockChain ? 1.25 : 1)
    if (tower.branch === 'boss_beam' && (BIG_TARGET_TYPES.has(curr.type) || curr.type === 'iron')) {
      hitDmg *= getLvScale(tower.level, 1.8, 2.4, 3.2)
    }
    if (
      applyGhostDamage(curr, hitDmg, dmgCtx, {
        sourceColor: beamColor,
        sourceTowerId: tower.id,
        pierceArmor: tower.branch === 'boss_beam' || stats.alchArmorPierce,
        alchCoated: stats.alchCoated,
      })
    ) {
      spliceGhostById(sim, curr.id)
      structuralDirty = true
    }
    curr = findNextZapTarget(sim.ghosts, hitIds, prevX, prevZ)
  }
  return { structuralDirty, statusDirty: false }
}

export function fireIceTower(p: FiringShotParams): {
  structuralDirty: boolean
  statusDirty: boolean
} {
  const { tower, stats, muzzle, sim, env, dmgCtx } = p
  const tollColor = BRANCH_COLORS[tower.branch] ?? '#38bdf8'
  const [tx, , tz] = tower.position
  emitShockRing(sim, [tx, tz, stats.range, tollColor])
  emitShockRing(sim, [tx, tz, stats.range * 0.62, '#e0f2fe'])
  emitBurstParticles(sim, [muzzle[0], muzzle[1], muzzle[2], tollColor, 16, 3.8])
  gameAudio.playIceChime(tower.level)
  triggerCombatLightFlash(env.runtime, [tx, 1.8, tz, tollColor, 26, 0.14])
  const chillDur = (2.9 + tower.level * 0.55) * (sim.perks.includes('stronger_ice') ? 1.5 : 1)
  return damageGhostsInRadius(sim, { x: tx, z: tz, radius: stats.range }, dmgCtx, (g) => {
    if (g.isCloaked) {
      revealGhost(g)
      pushCombatCallout(sim, env.setters.setComboCallouts, [
        '',
        '#67e8f9',
        g.x,
        g.y + 2,
        g.z,
        'reveal',
      ])
    } else if (g.type === 'sneaky') {
      g.isHidden = false
    }
    if (g.type !== 'frost' || g.acidTimer > 0) {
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
    return {
      damage: stats.dmg,
      opts: {
        fromIce: true,
        pierceArmor: tower.branch === 'weak_ice' || stats.alchArmorPierce,
        alchCoated: stats.alchCoated,
        sourceColor: tollColor,
        sourceTowerId: tower.id,
      },
    }
  })
}

export function fireSniperTower(p: FiringShotParams): boolean {
  const { tower, best, stats, muzzle, aimDir, sim, env, dmgCtx } = p
  const tracerColor = BRANCH_COLORS[tower.branch] ?? '#e2e8f0'
  emitBeam(sim, [muzzle[0], muzzle[1], muzzle[2], best.x, best.y + 1.15, best.z, tracerColor, true])
  emitMuzzleVec(sim, muzzle, aimDir, [tracerColor, 8, 4.6])
  emitBurstParticles(sim, [best.x, best.y + 1.1, best.z, tracerColor, 12, 3.8])
  emitShockRing(sim, [best.x, best.z, 1.35, tracerColor])
  gameAudio.playSniperCrack(tower.level)
  triggerCombatLightFlash(env.runtime, [
    best.x,
    1.5,
    best.z,
    tracerColor,
    24,
    tower.branch === 'heavy_cripple' ? 0.25 : 0,
  ])
  let hitDmg = stats.dmg
  if (tower.branch === 'heavy_cripple') {
    if (BIG_TARGET_TYPES.has(best.type)) {
      hitDmg *= getLvScale(tower.level, 1.6, 2.2, 2.9)
    }
    best.freezeTimer = Math.max(best.freezeTimer, getLvScale(tower.level, 0.55, 0.85, 1.15))
    best.weakTimer = Math.max(best.weakTimer, 3.2)
    if (best.isCloaked) {
      revealGhost(best)
    }
    if (tower.level >= 4) {
      emitShockRing(sim, [best.x, best.z, 1.7, '#fde047'])
    }
  }
  const opts = {
    sourceColor: tracerColor,
    sourceTowerId: tower.id,
    pierceArmor: tower.branch === 'heavy_cripple' || stats.alchArmorPierce,
    alchCoated: stats.alchCoated,
  }
  if (stats.splash > 0) {
    emitShockRing(sim, [best.x, best.z, stats.splash, '#94a3b8'])
    return damageGhostsInRadius(
      sim,
      { x: best.x, z: best.z, radius: stats.splash },
      dmgCtx,
      (gg) => ({ damage: gg.id === best.id ? hitDmg : hitDmg * 0.55, opts }),
    ).structuralDirty
  }
  if (applyGhostDamage(best, hitDmg, dmgCtx, opts)) {
    spliceGhostById(sim, best.id)
    return true
  }
  return false
}
