import { getTowerDisplayName } from '../config/towers.ts'
import { getWaveDefForRound } from '../config/waves.ts'
import type { GhostMetaItem, GhostType, HudSnapshot, PlacedTower } from '../types.ts'
import { getEffectiveTowerStats } from './combat.ts'
import { getEarlyWaveBonus, getPowerMaxCooldown } from './economy.ts'
import type { SimContext, SimulationState } from './types.ts'
import { computeBossHud } from './waves.ts'

export const buildGhostMetaSnapshot = (sim: SimulationState): GhostMetaItem[] =>
  sim.ghosts.map((g) => ({
    id: g.id,
    type: g.type,
    isChilled: g.chillTimer > 0,
    isFrozen: g.freezeTimer > 0,
    isBurning: g.burnTimer > 0,
    isAcid: g.acidTimer > 0,
    isWeak: g.weakTimer > 0,
    isHidden: g.isHidden,
    isArmored: g.isArmored && g.armorIntact,
    isHitFlash: false,
    hpBucket: Math.max(0, Math.min(10, Math.ceil((g.hp / g.maxHp) * 10))),
  }))

export function buildHudSnapshot(sim: SimulationState, ctx: SimContext): HudSnapshot {
  const { mapDef, dailyTwist, difficulty, assistOn, homeUpgrades, centuryCrownUnlocked } = ctx
  const hasMore = sim.isEndless || sim.wave < mapDef.waves.length
  const previewWave = hasMore ? getWaveDefForRound(mapDef, sim.wave + 1, dailyTwist) : null
  const previewMap = new Map<GhostType, number>()
  for (const g of previewWave?.groups ?? []) {
    previewMap.set(g.type, (previewMap.get(g.type) ?? 0) + g.count)
  }
  const sel = sim.towers.find((t) => t.id === ctx.selectedTowerId) ?? null
  const st = sel
    ? getEffectiveTowerStats(sel, sim.towers, {
        perks: sim.perks,
        upgrades: homeUpgrades,
        boostActive: sim.boostActiveTimer > 0,
        assistOn,
        centuryCrown: centuryCrownUnlocked,
      })
    : null
  const mvp = sim.towers.reduce<PlacedTower | null>(
    (best, t) => (!best || t.pops > best.pops ? t : best),
    null,
  )
  const luckyLevel = homeUpgrades.lucky_bells
  return {
    coins: Math.floor(sim.coins),
    houseHealth: sim.houseHealth,
    maxHouseHealth: sim.maxHouseHealth,
    wave: Math.max(1, sim.wave),
    totalWaves: mapDef.waves.length,
    isEndless: sim.isEndless,
    autoNextWave: sim.autoNextWave,
    waveActive: sim.waveActive,
    ghostsRemaining: sim.ghosts.length + sim.spawnQueue.length,
    waveTotalGhosts: Math.max(1, sim.lastWaveGhostsTotal),
    bossHud: computeBossHud(sim.ghosts),
    selectedTowerStats: st
      ? {
          dmg: Math.round(st.dmg),
          range: Number(st.range.toFixed(1)),
          fireRate: Number(st.fireRate.toFixed(2)),
        }
      : null,
    runStats: {
      ghostsStopped: sim.totalGhostsStopped,
      combosTriggered: sim.totalCombosTriggered,
      mvpTower:
        mvp && mvp.pops > 0
          ? {
              type: mvp.type,
              name: getTowerDisplayName(mvp.type, mvp.level, mvp.branch),
              pops: mvp.pops,
            }
          : null,
    },
    speedMult: sim.speedMult,
    shockCooldown: sim.shockCooldown,
    shockMaxCooldown: getPowerMaxCooldown('shock', sim.perks, luckyLevel),
    boostCooldown: sim.boostCooldown,
    boostMaxCooldown: getPowerMaxCooldown('boost', sim.perks, luckyLevel),
    boostActiveTimer: sim.boostActiveTimer,
    selectedPadId: ctx.selectedPadId,
    selectedTower: sel ? { ...sel } : null,
    activePowerMode: ctx.activePowerMode,
    nextWavePreview: Array.from(previewMap.entries()).map(([type, count]) => ({ type, count })),
    canCallWaveEarly:
      hasMore && (!sim.waveActive || (sim.spawnQueue.length === 0 && sim.ghosts.length <= 4)),
    earlyWaveBonus: getEarlyWaveBonus(sim.waveActive, sim.wave),
    activePerks: [...sim.perks],
    waveCountdown: sim.waveCountdown,
    comboStreak: sim.comboStreak,
    goldenWispActive: sim.goldenWisp.active,
    difficulty,
    towerCount: sim.towers.length,
    maxTowerLevel: sim.towers.reduce((mx, t) => Math.max(mx, t.level), 0),
    powersUsedCount: sim.powersUsedCount,
    wavesCleared: sim.wavesCleared,
    continued: sim.continued,
  }
}
