import { formatNumber } from '../../shared/utils/format.ts'
import { CONTINUE_GRACE_SEC } from '../config/rules.ts'
import { getNextUpgradeSpec, getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import type {
  DifficultyId,
  MapTileLayout,
  PerkId,
  PlacedTower,
  TargetRule,
  TowerBranch,
  TowerType,
} from '../types.ts'
import { pushCombatCalloutInSim, type SimRunEnv } from './combatStep.ts'
import { getPowerMaxCooldown, getTowerBuildCost, getTowerSellRefund } from './economy.ts'
import { nextSimRandom, spawnBurstInPool, spawnRingInPool } from './engine.ts'
import type { SimEvent } from './types.ts'
import { restartGhostPath } from './waves.ts'

const emitBuzz = (events: SimEvent[]) =>
  events.push(
    { type: 'audio', cue: { kind: 'error_buzz' } },
    { type: 'haptic', cue: { kind: 'error' } },
  )
const emitTapTick = (events: SimEvent[]) =>
  events.push(
    { type: 'audio', cue: { kind: 'crisp_click' } },
    { type: 'haptic', cue: { kind: 'tick' } },
  )

export function buildTowerInSim(
  env: SimRunEnv,
  tileLayout: MapTileLayout,
  padId: string,
  type: TowerType,
): boolean {
  const { sim, ctx, events } = env
  const cell = tileLayout.tiles.get(padId)
  if (cell?.kind !== 'open' || sim.towers.some((t) => t.padId === padId)) {
    return false
  }
  const [spec, buildCost] = [TOWER_SPECS[type], getTowerBuildCost(type, ctx.difficulty)]
  if (sim.coins < buildCost) {
    emitBuzz(events)
    return false
  }
  sim.coins -= buildCost
  const newTower: PlacedTower = {
    id: `t-${sim.nextTowerId++}`,
    padId,
    type,
    level: 1,
    branch: 'none',
    targetRule: 'first',
    position: [cell.x, 0, cell.z],
    totalSpent: buildCost,
    pops: 0,
    cooldown: 0.15,
    recoil: 0,
    aimYaw: 0,
  }
  sim.towerShotCounts[newTower.id] = 0
  sim.towers = [...sim.towers, newTower]
  spawnBurstInPool(sim.particles, [cell.x, 0.8, cell.z, spec.color, 16, 3.4], () =>
    nextSimRandom(sim),
  )
  events.push(
    { type: 'tower_anim', towerId: newTower.id, aimYaw: 0, recoil: 0, shotCount: 0 },
    { type: 'sync_towers' },
    { type: 'select_pad', padId: null },
    { type: 'select_tower', towerId: newTower.id },
    { type: 'light_flash', args: [cell.x, 1.6, cell.z, spec.color, 26, 0.22] },
    { type: 'audio', cue: { kind: 'tower_build', towerType: type } },
    { type: 'haptic', cue: { kind: 'build' } },
    { type: 'sync_hud' },
  )
  return true
}

function resolveUpgradeTier(prev: PlacedTower, difficulty: DifficultyId, branch?: TowerBranch) {
  const spec = TOWER_SPECS[prev.type]
  if (prev.level === 1) {
    return {
      cost: getScaledCost(spec.upgrade2Cost, difficulty),
      nextLvl: 2 as const,
      nextBranch: prev.branch,
      color: spec.color,
      callout: null,
    }
  }
  if (prev.level === 2 && branch) {
    const bSpec = spec.branches.find((b) => b.id === branch)
    return bSpec
      ? {
          cost: getScaledCost(bSpec.cost, difficulty),
          nextLvl: 3 as const,
          nextBranch: branch,
          color: bSpec.accentColor,
          callout: `${bSpec.name.toUpperCase()}!`,
        }
      : null
  }
  if (prev.level === 3 || prev.level === 4) {
    const [nextSpec, nextLvl] = [
      getNextUpgradeSpec(prev.type, prev.level, prev.branch),
      (prev.level + 1) as 4 | 5,
    ]
    return nextSpec
      ? {
          cost: getScaledCost(nextSpec.cost, difficulty),
          nextLvl,
          nextBranch: prev.branch,
          color: nextSpec.accentColor,
          callout: `${nextSpec.name.toUpperCase()} LV.${nextLvl}!`,
        }
      : null
  }
  return null
}

export function upgradeTowerInSim(env: SimRunEnv, towerId: string, branch?: TowerBranch): boolean {
  const { sim, ctx, events } = env
  const idx = sim.towers.findIndex((t) => t.id === towerId)
  const prev = idx === -1 ? undefined : sim.towers[idx]
  if (!prev || prev.level >= 5) {
    return false
  }
  const tier = resolveUpgradeTier(prev, ctx.difficulty, branch)
  if (!tier || sim.coins < tier.cost) {
    emitBuzz(events)
    return false
  }
  sim.coins -= tier.cost
  const [tx, , tz] = prev.position
  const [isMax, lvBoost] = [tier.nextLvl === 5, tier.nextLvl >= 3 ? 1 : 0]
  spawnBurstInPool(
    sim.particles,
    [
      tx,
      1.3 + tier.nextLvl * 0.15,
      tz,
      tier.color,
      isMax ? 38 : 20 + lvBoost * 6,
      isMax ? 5.2 : 4 + lvBoost * 0.4,
    ],
    () => nextSimRandom(sim),
  )
  events.push(
    { type: 'audio', cue: { kind: 'tower_upgrade', level: tier.nextLvl } },
    { type: 'haptic', cue: { kind: 'upgrade', level: tier.nextLvl } },
    {
      type: 'light_flash',
      args: [
        tx,
        1.6 + tier.nextLvl * 0.2,
        tz,
        tier.color,
        isMax ? 56 : 34 + lvBoost * 10,
        isMax ? 0.52 : 0.28 + lvBoost * 0.08,
      ],
    },
  )
  if (tier.callout) {
    pushCombatCalloutInSim(sim, events, [
      tier.callout,
      tier.color,
      tx,
      tier.nextLvl === 3 ? 2.8 : 3,
      tz,
      'power',
    ])
  }
  if (tier.nextLvl === 3) {
    events.push({ type: 'goal_progress', kind: 'upgrade_l3', amount: 1 })
  }
  const nextList = [...sim.towers]
  nextList[idx] = {
    ...prev,
    level: tier.nextLvl,
    branch: tier.nextBranch,
    totalSpent: prev.totalSpent + tier.cost,
  }
  sim.towers = nextList
  events.push({ type: 'sync_towers' }, { type: 'sync_hud' })
  return true
}

export function sellTowerInSim(env: SimRunEnv, towerId: string): void {
  const { sim, events } = env
  const tower = sim.towers.find((t) => t.id === towerId)
  if (!tower) {
    return
  }
  sim.coins += getTowerSellRefund(tower)
  delete sim.towerShotCounts[tower.id]
  sim.towers = sim.towers.filter((t) => t.id !== towerId)
  spawnBurstInPool(
    sim.particles,
    [tower.position[0], 0.9, tower.position[2], '#fbbf24', 12, 2.8],
    () => nextSimRandom(sim),
  )
  events.push(
    { type: 'tower_anim_delete', towerId: tower.id },
    { type: 'sync_towers' },
    { type: 'select_tower', towerId: null },
    { type: 'audio', cue: { kind: 'tower_sell' } },
    { type: 'haptic', cue: { kind: 'sell' } },
    { type: 'sync_hud' },
  )
}

export function cycleTargetRuleInSim(env: SimRunEnv, towerId: string): void {
  const { sim, events } = env
  const idx = sim.towers.findIndex((t) => t.id === towerId)
  const curr = idx === -1 ? undefined : sim.towers[idx]
  if (!curr) {
    return
  }
  const order: TargetRule[] = ['first', 'last', 'close', 'strong']
  const nextList = [...sim.towers]
  nextList[idx] = {
    ...curr,
    targetRule: order[(order.indexOf(curr.targetRule) + 1) % order.length] ?? 'first',
  }
  sim.towers = nextList
  emitTapTick(events)
  events.push({ type: 'sync_towers' }, { type: 'sync_hud' })
}

export function catchGoldenWispInSim(env: SimRunEnv): void {
  const { sim, events } = env
  if (!sim.goldenWisp.active) {
    return
  }
  const { x: wx, z: wz } = sim.goldenWisp
  sim.goldenWisp.active = false
  const bonus = 28 + Math.min(60, sim.wave * 3)
  sim.coins += bonus
  spawnRingInPool(sim.rings, [wx, wz, 3.8, '#fde047'])
  spawnRingInPool(sim.rings, [wx, wz, 2.2, '#fef08a'])
  spawnBurstInPool(sim.particles, [wx, 1.7, wz, '#fde047', 32, 5.6], () => nextSimRandom(sim))
  events.push(
    { type: 'wisp_visible', visible: false },
    { type: 'score_delta', delta: 250 },
    { type: 'light_flash', args: [wx, 2.2, wz, '#fde047', 46, 0.32] },
    { type: 'audio', cue: { kind: 'golden_wisp' } },
    { type: 'haptic', cue: { kind: 'jackpot' } },
    { type: 'screen_flash', kind: 'power' },
  )
  pushCombatCalloutInSim(sim, events, [`+${formatNumber(bonus)}`, '#fde047', wx, 2.6, wz, 'coins'])
  events.push({ type: 'sync_hud' })
}

export function castSpeedBoostInSim(env: SimRunEnv): void {
  const { sim, ctx, events } = env
  if (sim.boostCooldown > 0) {
    emitBuzz(events)
    return
  }
  sim.boostCooldown = getPowerMaxCooldown('boost', sim.perks, ctx.homeUpgrades.lucky_bells)
  sim.boostActiveTimer = 7.5
  sim.powersUsedCount += 1
  spawnRingInPool(sim.rings, [0, 0, 7.5, '#fde047'])
  spawnBurstInPool(sim.particles, [0, 1.8, 0, '#fde047', 28, 5.5], () => nextSimRandom(sim))
  events.push(
    { type: 'boost_visual', active: true },
    { type: 'audio', cue: { kind: 'speed_boost' } },
    { type: 'haptic', cue: { kind: 'power' } },
    { type: 'light_flash', args: [0, 4, 0, '#fde047', 46, 0.35] },
    { type: 'screen_flash', kind: 'power' },
  )
  pushCombatCalloutInSim(sim, events, ['BOOST', '#fde047', 0, 2.8, 0, 'power'])
  events.push({ type: 'goal_progress', kind: 'use_powers', amount: 1 }, { type: 'sync_hud' })
}

export function toggleSpeedInSim(env: SimRunEnv): void {
  const curr = env.sim.speedMult
  env.sim.speedMult = curr === 3 ? 1 : ((curr + 1) as 1 | 2 | 3)
  emitTapTick(env.events)
  env.events.push({ type: 'sync_hud' })
}

export function toggleAutoNextWaveInSim(env: SimRunEnv): void {
  env.sim.autoNextWave = !env.sim.autoNextWave
  env.sim.waveCountdown = env.sim.autoNextWave ? 1.5 : 0
  emitTapTick(env.events)
  env.events.push({ type: 'sync_hud' })
}

export function enterEndlessModeInSim(env: SimRunEnv): void {
  const { sim, events } = env
  sim.isEndless = true
  sim.stageEnded = false
  sim.waveCountdown = sim.autoNextWave ? 2 : 0
  pushCombatCalloutInSim(sim, events, ['ENDLESS!', '#fde047', 0, 3, 0, 'power'])
  events.push(
    { type: 'audio', cue: { kind: 'powerup_chime' } },
    { type: 'haptic', cue: { kind: 'upgrade' } },
    { type: 'sync_hud' },
  )
}

/** Continues a lost campaign run, once in each run. Towers, coins and the round stay. */
export function continueRunInSim(env: SimRunEnv): boolean {
  const { sim, ctx, events } = env
  if (
    !(sim.stageEnded && sim.houseHealth <= 0) ||
    sim.continued ||
    ctx.isDailyMode ||
    sim.isEndless
  ) {
    return false
  }
  sim.continued = true
  sim.stageEnded = false
  sim.houseHealth = Math.max(1, Math.floor(sim.maxHouseHealth / 2))
  sim.graceTimer = CONTINUE_GRACE_SEC
  for (const g of sim.ghosts) {
    restartGhostPath(g, ctx.mapDef)
  }
  // Shots in the air would chase a ghost across the whole estate.
  for (const p of sim.projectiles) {
    p.active = false
  }
  events.push(
    { type: 'audio', cue: { kind: 'powerup_chime' } },
    { type: 'haptic', cue: { kind: 'upgrade' } },
    { type: 'sync_ghost_meta' },
    { type: 'sync_hud' },
  )
  return true
}

export function activateShockBellModeInSim(env: SimRunEnv): void {
  const { sim, ctx, events } = env
  if (sim.shockCooldown > 0) {
    emitBuzz(events)
    return
  }
  events.push(
    { type: 'power_mode', mode: ctx.activePowerMode === 'shock_bell' ? 'none' : 'shock_bell' },
    { type: 'select_pad', padId: null },
    { type: 'select_tower', towerId: null },
    { type: 'audio', cue: { kind: 'crisp_click' } },
    { type: 'haptic', cue: { kind: 'tap' } },
  )
}

export function applyPerkInSim(env: SimRunEnv, perk: PerkId): void {
  const { sim, events } = env
  if (!sim.perks.includes(perk)) {
    sim.perks.push(perk)
  }
  if (perk === 'house_repair') {
    sim.houseHealth = Math.min(sim.maxHouseHealth, sim.houseHealth + 4)
  }
  if (perk === 'fast_recharge') {
    sim.shockCooldown = Math.max(0, sim.shockCooldown * 0.7)
    sim.boostCooldown = Math.max(0, sim.boostCooldown * 0.7)
  }
  events.push(
    { type: 'audio', cue: { kind: 'perk_pick' } },
    { type: 'haptic', cue: { kind: 'jackpot' } },
    { type: 'sync_hud' },
  )
}

export function selectPadInSim(env: SimRunEnv, padId: string | null): void {
  env.events.push(
    { type: 'select_tower', towerId: null },
    { type: 'select_pad', padId },
    { type: 'sync_hud' },
  )
}

export function clearSelectionInSim(env: SimRunEnv): void {
  env.events.push(
    { type: 'select_pad', padId: null },
    { type: 'select_tower', towerId: null },
    { type: 'power_mode', mode: 'none' },
    { type: 'sync_hud' },
  )
}

export function grantBonusCoinsInSim(env: SimRunEnv, amount: number, callout?: string): void {
  if (amount <= 0) {
    return
  }
  const { sim, events } = env
  sim.coins += amount
  const firstTower = sim.towers[0]
  const [tx, tz] = firstTower ? [firstTower.position[0], firstTower.position[2]] : [0, 0]
  spawnRingInPool(sim.rings, [tx, tz, 3.0, '#fde047'])
  spawnBurstInPool(sim.particles, [tx, 1.4, tz, '#fde047', 18, 4.2], () => nextSimRandom(sim))
  events.push({ type: 'light_flash', args: [tx, 2.2, tz, '#fde047', 40, 0.28] })
  if (callout) {
    pushCombatCalloutInSim(sim, events, [callout, '#fde047', tx, 2.6, tz, 'coins'])
  }
  events.push(
    { type: 'audio', cue: { kind: 'coin_pickup' } },
    { type: 'haptic', cue: { kind: 'upgrade' } },
    { type: 'sync_hud' },
  )
}
