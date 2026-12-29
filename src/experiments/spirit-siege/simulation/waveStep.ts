import { formatNumber, formatSignedCompactNumber } from '../../shared/utils/format.ts'
import { BONUS_PERKS } from '../config/progression.ts'
import { CENTURY_MILESTONE_ROUND, TOTAL_STORY_LEVELS } from '../config/rules.ts'
import { getWaveDefForRound } from '../config/waves.ts'
import { damageGhostsInRadiusInSim, pushCombatCalloutInSim, type SimRunEnv } from './combatStep.ts'
import { computeStageWinReward, getEarlyWaveBonus, getPowerMaxCooldown } from './economy.ts'
import { nextSimRandom, spawnBurstInPool, spawnRingInPool } from './engine.ts'
import { buildWaveSpawnQueue, computeNextWaveBanner } from './waves.ts'

export function castShockBellInSim(env: SimRunEnv, x: number, z: number): void {
  const { sim, ctx, events } = env
  if (sim.shockCooldown > 0) {
    return
  }
  sim.shockCooldown = getPowerMaxCooldown('shock', sim.perks, ctx.homeUpgrades.lucky_bells)
  sim.powersUsedCount += 1
  sim.hitStopTimer = 0.032
  spawnRingInPool(sim.rings, [x, z, 5.0, '#fde047'])
  spawnRingInPool(sim.rings, [x, z, 3.2, '#fffbeb'])
  spawnRingInPool(sim.rings, [x, z, 1.7, '#fbbf24'])
  spawnBurstInPool(sim.particles, [x, 0.8, z, '#fde047', 36, 5.4], () => nextSimRandom(sim))
  events.push(
    { type: 'power_mode', mode: 'none' },
    { type: 'audio', cue: { kind: 'shock_bell' } },
    { type: 'haptic', cue: { kind: 'power' } },
    { type: 'light_flash', args: [x, 2.2, z, '#fde047', 55, 1] },
    { type: 'screen_flash', kind: 'power' },
  )
  pushCombatCalloutInSim(sim, events, ['SHOCK!', '#fde047', x, 2.2, z, 'power'])
  events.push({ type: 'goal_progress', kind: 'use_powers', amount: 1 })
  const { structuralDirty } = damageGhostsInRadiusInSim(env, { x, z, radius: 5.0 }, (g) => {
    const isGiant = g.type === 'ship' || g.type === 'dreadnought' || g.type === 'boss'
    if (!isGiant) {
      g.freezeTimer = Math.max(g.freezeTimer, 2.4)
    }
    g.chillTimer = Math.max(g.chillTimer, 3.6)
    g.isCloaked = false
    g.isHidden = false
    return {
      damage: 60 + Math.min(420, sim.wave * 10) + Math.round(g.maxHp * (isGiant ? 0.03 : 0.06)),
      opts: { fromShockBell: true, sourceColor: '#fde047' },
    }
  })
  if (structuralDirty || sim.ghosts.length > 0) {
    events.push({ type: 'sync_ghost_meta' })
  }
  events.push({ type: 'sync_hud' })
}

export function startNextWaveInSim(env: SimRunEnv): void {
  const { sim, ctx, events } = env
  if (
    sim.stageEnded ||
    (!sim.isEndless && sim.wave >= ctx.mapDef.waves.length) ||
    (sim.waveActive && !(sim.spawnQueue.length === 0 && sim.ghosts.length <= 4))
  ) {
    return
  }
  if (sim.waveActive || (sim.wave > 0 && sim.waveCountdown > 0.5)) {
    const bonus = getEarlyWaveBonus(sim.waveActive, sim.wave)
    sim.coins += bonus
    events.push(
      { type: 'score_delta', delta: bonus * 2 },
      { type: 'goal_progress', kind: 'early_wave', amount: 1 },
    )
    pushCombatCalloutInSim(sim, events, [`+${formatNumber(bonus)}`, '#4ade80', 0, 2.2, 2, 'coins'])
  }
  const nextRoundNum = sim.wave + 1
  const waveDef = getWaveDefForRound(ctx.mapDef, nextRoundNum, ctx.dailyTwist)
  sim.wave = nextRoundNum
  sim.waveActive = true
  sim.waveCountdown = 0
  const queue = buildWaveSpawnQueue(waveDef, ctx.mapDef.paths.length)
  sim.spawnQueue.push(...queue)
  sim.lastWaveGhostsTotal = sim.ghosts.length + sim.spawnQueue.length
  sim.spawnTimer = 0.18
  events.push(
    { type: 'wave_active', active: true },
    { type: 'audio', cue: { kind: 'wave_horn' } },
    { type: 'haptic', cue: { kind: 'wave_start' } },
    { type: 'round_banner', banner: computeNextWaveBanner(nextRoundNum, queue) },
    { type: 'sync_hud' },
  )
}

export function handleHouseBreachInSim(env: SimRunEnv, damage: number): boolean {
  const { sim, ctx, events } = env
  sim.houseHealth = Math.max(0, sim.houseHealth - damage)
  const [hx, , hz] = ctx.mapDef.housePos
  spawnBurstInPool(sim.particles, [hx, 1.8, hz, '#f87171', 18, 4.5], () => nextSimRandom(sim))
  events.push(
    { type: 'house_hit', ratio: sim.houseHealth / sim.maxHouseHealth },
    // The manor's own flare is the light of a breach. A light here would start again for each
    // ghost, so a crowd would make it flash.
    { type: 'light_flash', args: [hx, 2.5, hz, '#f87171', 0, 0.9] },
    { type: 'audio', cue: { kind: 'house_alarm' } },
    { type: 'haptic', cue: { kind: 'house_hit' } },
    { type: 'screen_flash', kind: 'damage' },
  )
  if (sim.houseHealth <= 0) {
    sim.stageEnded = true
    const flush = sim.pendingScore
    sim.pendingScore = 0
    events.push({ type: 'stage_lose', finalScoreDelta: flush }, { type: 'sync_hud' })
    return true
  }
  return false
}

function handleWaveClearMilestones(env: SimRunEnv): void {
  const { sim, ctx, events } = env
  const [hx, , hz] = ctx.mapDef.housePos
  if (sim.wave === CENTURY_MILESTONE_ROUND) {
    spawnRingInPool(sim.rings, [hx, hz, 8.5, '#fef08a'])
    spawnRingInPool(sim.rings, [0, 0, 12, '#fde047'])
    spawnBurstInPool(sim.particles, [hx, 3.8, hz, '#fef08a', 44, 6.4], () => nextSimRandom(sim))
    events.push(
      { type: 'light_flash', args: [hx, 4.2, hz, '#fef08a', 55, 0.75] },
      { type: 'screen_flash', kind: 'power' },
      { type: 'bonus_gems', gems: 250 },
      { type: 'score_delta', delta: 25_000 },
    )
    pushCombatCalloutInSim(sim, events, ['R100 CROWN!', '#fef08a', 0, 3.2, 0, 'boss'])
    events.push({ type: 'century_reached' })
  } else if (sim.isEndless && sim.wave % 5 === 0) {
    const milestoneGems = 10 + Math.min(40, Math.floor(sim.wave / 5) * 2)
    events.push({ type: 'bonus_gems', gems: milestoneGems })
    pushCombatCalloutInSim(sim, events, [
      formatSignedCompactNumber(milestoneGems),
      '#fde047',
      0,
      2.8,
      0,
      'gems',
    ])
  }
}

export function handleWaveClearedInSim(env: SimRunEnv): void {
  const { sim, ctx, events } = env
  sim.waveActive = false
  sim.wavesCleared += 1
  const clearCoins =
    getWaveDefForRound(ctx.mapDef, sim.wave, ctx.dailyTwist).clearBonus +
    (sim.perks.includes('wave_coins') ? 40 : 0)
  sim.coins += clearCoins
  const waveScore = sim.wave * 110 + sim.pendingScore
  sim.pendingScore = 0
  events.push(
    { type: 'wave_active', active: false },
    { type: 'score_delta', delta: waveScore },
    { type: 'audio', cue: { kind: 'wave_clear' } },
    { type: 'haptic', cue: { kind: 'wave_clear' } },
  )
  if (!sim.isEndless && sim.wave >= ctx.mapDef.waves.length) {
    sim.stageEnded = true
    const reward = computeStageWinReward({
      houseHealth: sim.houseHealth,
      maxHouseHealth: sim.maxHouseHealth,
      difficulty: ctx.difficulty,
      isDaily: ctx.isDailyMode,
      level: ctx.mapDef.level,
    })
    const isFinal = ctx.isDailyMode || ctx.mapDef.level >= TOTAL_STORY_LEVELS
    events.push(
      {
        type: 'stage_win',
        reward,
        finalScoreDelta: sim.houseHealth * (isFinal ? 25 : 20),
        isFinal,
      },
      { type: 'sync_hud' },
    )
    return
  }
  handleWaveClearMilestones(env)
  const shouldDraft =
    (sim.wave === 5 ||
      sim.wave === 10 ||
      sim.wave === 15 ||
      (sim.isEndless && sim.wave >= 25 && sim.wave % 5 === 0)) &&
    !sim.perkDraftWavesDone.has(sim.wave)
  const remaining = BONUS_PERKS.filter((p) => !sim.perks.includes(p.id))
  if (shouldDraft && remaining.length > 0) {
    sim.perkDraftWavesDone.add(sim.wave)
    const pool = remaining.map((p) => p.id)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(nextSimRandom(sim) * (i + 1))
      const [tmp, swap] = [pool[i], pool[j]]
      if (tmp !== undefined && swap !== undefined) {
        pool[i] = swap
        pool[j] = tmp
      }
    }
    events.push({ type: 'perk_draft', choices: pool.slice(0, 3) })
  } else {
    pushCombatCalloutInSim(sim, events, [
      `+${formatNumber(clearCoins)}`,
      '#4ade80',
      0,
      2.5,
      0,
      'coins',
    ])
  }
  if (sim.autoNextWave) {
    sim.waveCountdown = 2.2
  }
  events.push({ type: 'sync_hud' })
}
