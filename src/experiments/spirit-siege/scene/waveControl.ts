import { formatNumber } from '../../shared/utils/format.ts'
import { BONUS_PERKS } from '../config/progression.ts'
import { CENTURY_MILESTONE_ROUND, TOTAL_STORY_LEVELS } from '../config/rules.ts'
import { getTowerDisplayName } from '../config/towers.ts'
import { getWaveDefForRound } from '../config/waves.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { getEffectiveTowerStats } from '../simulation/combat.ts'
import {
  computeStageWinReward,
  getEarlyWaveBonus,
  getPowerMaxCooldown,
} from '../simulation/economy.ts'
import type { SimulationState } from '../simulation/types.ts'
import {
  buildWaveSpawnQueue,
  computeBossHud,
  computeNextWaveBanner,
  createGhostInstance,
} from '../simulation/waves.ts'
import type {
  DailyTwistId,
  DifficultyId,
  GameState,
  GhostType,
  HouseMapDef,
  PlacedTower,
} from '../types.ts'
import {
  buildGhostMetaSnapshot,
  damageGhostsInRadius,
  emitBurstParticles,
  emitShockRing,
  type GhostDamageContext,
  pushCombatCallout,
  type SpawnGhostParams,
  triggerCombatLightFlash,
} from './combatDamage.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'

export interface WaveControlEnv {
  mapDef: HouseMapDef
  dailyTwist: DailyTwistId
  difficulty: DifficultyId
  isDailyMode: boolean
  assistOn: boolean
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  setGameState: (updater: (prev: GameState) => GameState) => void
}

export function pushHudSnapshotFromSim(env: WaveControlEnv): void {
  const { mapDef, dailyTwist, difficulty, assistOn, runtime } = env
  const [sim, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  const hasMore = sim.isEndless || sim.wave < mapDef.waves.length
  const previewWave = hasMore ? getWaveDefForRound(mapDef, sim.wave + 1, dailyTwist) : null
  const previewMap = new Map<GhostType, number>()
  for (const g of previewWave?.groups ?? []) {
    previewMap.set(g.type, (previewMap.get(g.type) ?? 0) + g.count)
  }
  const sel = sim.towers.find((t) => t.id === cb.selectedTowerId) ?? null
  const st = sel
    ? getEffectiveTowerStats(sel, sim.towers, {
        perks: sim.perks,
        upgrades: cb.homeUpgrades,
        boostActive: sim.boostActiveTimer > 0,
        assistOn,
        centuryCrown: cb.centuryCrownUnlocked,
      })
    : null
  const mvp = sim.towers.reduce<PlacedTower | null>(
    (best, t) => (!best || t.pops > best.pops ? t : best),
    null,
  )
  const luckyLevel = cb.homeUpgrades.lucky_bells
  cb.onHudUpdate({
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
    selectedPadId: cb.selectedPadId,
    selectedTower: sel ? { ...sel } : null,
    activePowerMode: cb.activePowerMode,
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
  })
}

export const syncGhostMetaFromSim = (
  sim: SimulationState,
  setMeta: SceneStateSetters['setGhostMetaList'],
): void => setMeta(buildGhostMetaSnapshot(sim))

export function spawnGhostInSim(env: WaveControlEnv, params: SpawnGhostParams): void {
  const s = env.runtime.simRef.current
  s.ghosts.push(
    createGhostInstance({
      id: s.nextGhostId++,
      type: params.type,
      pathIndex: params.pathIndex,
      mapDef: env.mapDef,
      wave: s.wave,
      difficulty: env.difficulty,
      dailyTwist: env.dailyTwist,
      assistOn: env.assistOn,
      overridePos: params.overridePos,
      armored: params.mods?.armored,
      cloaked: params.mods?.cloaked,
      isChildSpawn: params.mods?.isChildSpawn,
    }),
  )
  if (params.type === 'boss' || params.type === 'ship' || params.type === 'dreadnought') {
    gameAudio.playBossRoar()
    haptics.bossSpawn()
    env.runtime.camShakeRef.current = Math.max(
      env.runtime.camShakeRef.current,
      params.type === 'dreadnought' ? 0.65 : 0.45,
    )
  }
  if (!s.seenGhosts.has(params.type)) {
    s.seenGhosts.add(params.type)
    env.runtime.callbacksRef.current.onDiscoverGhost(params.type)
  }
  syncGhostMetaFromSim(s, env.setters.setGhostMetaList)
}

export const makeDamageContext = (env: WaveControlEnv): GhostDamageContext => ({
  runtime: env.runtime,
  setters: env.setters,
  spawnGhost: (params) => spawnGhostInSim(env, params),
})

export function castShockBellInSim(env: WaveControlEnv, x: number, z: number): void {
  const { runtime, setters } = env
  const [s, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  if (s.shockCooldown > 0) {
    return
  }
  s.shockCooldown = getPowerMaxCooldown('shock', s.perks, cb.homeUpgrades.lucky_bells)
  s.powersUsedCount += 1
  setters.setActivePowerMode('none')
  gameAudio.playShockBellPower()
  haptics.power()
  s.hitStopTimer = 0.032
  triggerCombatLightFlash(runtime, [x, 2.2, z, '#fde047', 55, 1])
  cb.onScreenFlash?.('power')
  emitShockRing(s, [x, z, 4.4, '#fde047'])
  emitShockRing(s, [x, z, 2.8, '#fffbeb'])
  emitShockRing(s, [x, z, 1.5, '#fbbf24'])
  emitBurstParticles(s, [x, 0.8, z, '#fde047', 36, 5.4])
  pushCombatCallout(s, setters.setComboCallouts, ['SHOCK!', '#fde047', x, 2.2, z, 'power'])
  cb.onGoalProgress('use_powers', 1)
  const { structuralDirty } = damageGhostsInRadius(
    s,
    { x, z, radius: 4.4 },
    makeDamageContext(env),
    (g) => {
      const isGiant = g.type === 'ship' || g.type === 'dreadnought' || g.type === 'boss'
      if (!isGiant) {
        g.freezeTimer = Math.max(g.freezeTimer, 2.4)
      }
      g.chillTimer = Math.max(g.chillTimer, 3.6)
      g.isCloaked = false
      g.isHidden = false
      return {
        damage: 60 + Math.min(420, s.wave * 10) + Math.round(g.maxHp * (isGiant ? 0.03 : 0.06)),
        opts: { fromShockBell: true, sourceColor: '#fde047' },
      }
    },
  )
  if (structuralDirty || s.ghosts.length > 0) {
    syncGhostMetaFromSim(s, setters.setGhostMetaList)
  }
  pushHudSnapshotFromSim(env)
}

export function startNextWaveInSim(env: WaveControlEnv): void {
  const { mapDef, dailyTwist, runtime, setters, setGameState } = env
  const [s, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  if (
    s.stageEnded ||
    (!s.isEndless && s.wave >= mapDef.waves.length) ||
    (s.waveActive && !(s.spawnQueue.length === 0 && s.ghosts.length <= 4))
  ) {
    return
  }
  if (s.waveActive || (s.wave > 0 && s.waveCountdown > 0.5)) {
    const bonus = getEarlyWaveBonus(s.waveActive, s.wave)
    s.coins += bonus
    setGameState((prev) => ({ ...prev, score: prev.score + bonus * 2 }))
    cb.onGoalProgress('early_wave', 1)
    pushCombatCallout(s, setters.setComboCallouts, [
      `+${formatNumber(bonus)}`,
      '#4ade80',
      0,
      2.2,
      2,
      'coins',
    ])
  }
  const nextRoundNum = s.wave + 1
  const waveDef = getWaveDefForRound(mapDef, nextRoundNum, dailyTwist)
  s.wave = nextRoundNum
  s.waveActive = true
  s.waveCountdown = 0
  setters.setWaveActiveState(true)
  const queue = buildWaveSpawnQueue(waveDef, mapDef.paths.length)
  s.spawnQueue.push(...queue)
  s.lastWaveGhostsTotal = s.ghosts.length + s.spawnQueue.length
  s.spawnTimer = 0.18
  gameAudio.playWaveHorn()
  haptics.waveStart()
  cb.onRoundBanner?.(computeNextWaveBanner(nextRoundNum, queue))
  pushHudSnapshotFromSim(env)
}

export function handleHouseBreachInSim(env: WaveControlEnv, damage: number): boolean {
  const { mapDef, runtime, setGameState } = env
  const s = runtime.simRef.current
  s.houseHealth = Math.max(0, s.houseHealth - damage)
  runtime.lastHouseRatioRef.current = s.houseHealth / s.maxHouseHealth
  runtime.houseHitPulseRef.current = 1
  const [hx, , hz] = mapDef.housePos
  triggerCombatLightFlash(runtime, [hx, 2.5, hz, '#f87171', 42, 0.9])
  gameAudio.playHouseAlarm()
  haptics.houseHit()
  runtime.callbacksRef.current.onScreenFlash?.('damage')
  emitBurstParticles(s, [hx, 1.8, hz, '#f87171', 18, 4.5])
  if (s.houseHealth <= 0) {
    s.stageEnded = true
    const flush = s.pendingScore
    s.pendingScore = 0
    setGameState((prev) => ({ ...prev, score: prev.score + flush, status: 'GAME_OVER' }))
    pushHudSnapshotFromSim(env)
    return true
  }
  return false
}

function handleWaveClearMilestones(env: WaveControlEnv): void {
  const { mapDef, runtime, setters, setGameState } = env
  const [s, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  const [hx, , hz] = mapDef.housePos
  if (s.wave === CENTURY_MILESTONE_ROUND) {
    emitShockRing(s, [hx, hz, 8.5, '#fef08a'])
    emitShockRing(s, [0, 0, 12, '#fde047'])
    emitBurstParticles(s, [hx, 3.8, hz, '#fef08a', 44, 6.4])
    triggerCombatLightFlash(runtime, [hx, 4.2, hz, '#fef08a', 55, 0.75])
    cb.onScreenFlash?.('power')
    cb.onBonusGems?.(250)
    setGameState((prev) => ({ ...prev, score: prev.score + 25_000 }))
    pushCombatCallout(s, setters.setComboCallouts, ['R100 CROWN!', '#fef08a', 0, 3.2, 0, 'boss'])
    cb.onCenturyReached?.()
  } else if (s.isEndless && s.wave % 5 === 0) {
    const milestoneGems = 10 + Math.min(40, Math.floor(s.wave / 5) * 2)
    cb.onBonusGems?.(milestoneGems)
    pushCombatCallout(s, setters.setComboCallouts, [
      `+${milestoneGems}`,
      '#fde047',
      0,
      2.8,
      0,
      'gems',
    ])
  }
}

export function handleWaveClearedInSim(env: WaveControlEnv): void {
  const { mapDef, dailyTwist, difficulty, isDailyMode, runtime, setters, setGameState } = env
  const [s, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
  s.waveActive = false
  s.wavesCleared += 1
  setters.setWaveActiveState(false)
  const clearCoins =
    getWaveDefForRound(mapDef, s.wave, dailyTwist).clearBonus +
    (s.perks.includes('wave_coins') ? 40 : 0)
  s.coins += clearCoins
  const waveScore = s.wave * 110 + s.pendingScore
  s.pendingScore = 0
  setGameState((prev) => ({ ...prev, score: prev.score + waveScore }))
  gameAudio.playWaveClear()
  haptics.waveClear()
  if (!s.isEndless && s.wave >= mapDef.waves.length) {
    s.stageEnded = true
    cb.onStageWin(
      computeStageWinReward({
        houseHealth: s.houseHealth,
        maxHouseHealth: s.maxHouseHealth,
        difficulty,
        isDaily: isDailyMode,
        level: mapDef.level,
      }),
    )
    const isFinal = isDailyMode || mapDef.level >= TOTAL_STORY_LEVELS
    setGameState((prev) => ({
      ...prev,
      score: prev.score + s.houseHealth * (isFinal ? 25 : 20),
      status: isFinal ? 'VICTORY' : 'LEVEL_COMPLETE',
    }))
    pushHudSnapshotFromSim(env)
    return
  }
  handleWaveClearMilestones(env)
  const shouldDraft =
    (s.wave === 5 ||
      s.wave === 10 ||
      s.wave === 15 ||
      (s.isEndless && s.wave >= 25 && s.wave % 5 === 0)) &&
    !s.perkDraftWavesDone.has(s.wave)
  const remaining = BONUS_PERKS.filter((p) => !s.perks.includes(p.id))
  if (shouldDraft && remaining.length > 0) {
    s.perkDraftWavesDone.add(s.wave)
    cb.onRequestPerkDraft(
      [...remaining]
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((p) => p.id),
    )
  } else {
    pushCombatCallout(s, setters.setComboCallouts, [
      `+${formatNumber(clearCoins)}`,
      '#4ade80',
      0,
      2.5,
      0,
      'coins',
    ])
  }
  if (s.autoNextWave) {
    s.waveCountdown = 2.2
  }
  pushHudSnapshotFromSim(env)
}
