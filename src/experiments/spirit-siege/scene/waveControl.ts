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
  type ApplyGhostDamageOpts,
  applyGhostDamage,
  type GhostDamageContext,
  type SpawnGhostParams,
} from './combatDamage.ts'
import {
  buildGhostMetaSnapshot,
  emitBurstParticles,
  emitShockRing,
  pushCombatCallout,
  triggerCombatLightFlash,
} from './combatEffects.ts'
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
  const s = runtime.simRef.current
  const cb = runtime.callbacksRef.current

  const hasMoreWaves = s.isEndless || s.wave < mapDef.waves.length
  const previewWave = hasMoreWaves ? getWaveDefForRound(mapDef, s.wave + 1, dailyTwist) : null
  const previewMap = new Map<GhostType, number>()
  if (previewWave) {
    for (const g of previewWave.groups) {
      previewMap.set(g.type, (previewMap.get(g.type) ?? 0) + g.count)
    }
  }
  const nextWavePreview = Array.from(previewMap.entries()).map(([type, count]) => ({
    type,
    count,
  }))

  const selectedTower = s.towers.find((t) => t.id === cb.selectedTowerId) ?? null
  let selectedTowerStats: { dmg: number; range: number; fireRate: number } | null = null
  if (selectedTower) {
    const st = getEffectiveTowerStats(selectedTower, s.towers, {
      perks: s.perks,
      upgrades: cb.homeUpgrades,
      boostActive: s.boostActiveTimer > 0,
      assistOn,
      centuryCrown: cb.centuryCrownUnlocked,
    })
    selectedTowerStats = {
      dmg: Math.round(st.dmg),
      range: Number(st.range.toFixed(1)),
      fireRate: Number(st.fireRate.toFixed(2)),
    }
  }

  let mvp: PlacedTower | null = null
  for (const t of s.towers) {
    if (!mvp || t.pops > mvp.pops) {
      mvp = t
    }
  }

  const canCallWaveEarly =
    hasMoreWaves && (!s.waveActive || (s.spawnQueue.length === 0 && s.ghosts.length <= 4))
  const luckyLevel = cb.homeUpgrades.lucky_bells

  cb.onHudUpdate({
    coins: Math.floor(s.coins),
    houseHealth: s.houseHealth,
    maxHouseHealth: s.maxHouseHealth,
    wave: Math.max(1, s.wave),
    totalWaves: mapDef.waves.length,
    isEndless: s.isEndless,
    autoNextWave: s.autoNextWave,
    waveActive: s.waveActive,
    ghostsRemaining: s.ghosts.length + s.spawnQueue.length,
    waveTotalGhosts: Math.max(1, s.lastWaveGhostsTotal),
    bossHud: computeBossHud(s.ghosts),
    selectedTowerStats,
    runStats: {
      ghostsStopped: s.totalGhostsStopped,
      combosTriggered: s.totalCombosTriggered,
      mvpTower:
        mvp && mvp.pops > 0
          ? {
              type: mvp.type,
              name: getTowerDisplayName(mvp.type, mvp.level, mvp.branch),
              pops: mvp.pops,
            }
          : null,
    },
    speedMult: s.speedMult,
    shockCooldown: s.shockCooldown,
    shockMaxCooldown: getPowerMaxCooldown('shock', s.perks, luckyLevel),
    boostCooldown: s.boostCooldown,
    boostMaxCooldown: getPowerMaxCooldown('boost', s.perks, luckyLevel),
    boostActiveTimer: s.boostActiveTimer,
    selectedPadId: cb.selectedPadId,
    selectedTower: selectedTower ? { ...selectedTower } : null,
    activePowerMode: cb.activePowerMode,
    nextWavePreview,
    canCallWaveEarly,
    earlyWaveBonus: getEarlyWaveBonus(s.waveActive, s.wave),
    activePerks: [...s.perks],
    waveCountdown: s.waveCountdown,
    comboStreak: s.comboStreak,
    goldenWispActive: s.goldenWisp.active,
    difficulty,
    towerCount: s.towers.length,
    maxTowerLevel: s.towers.reduce((mx, t) => Math.max(mx, t.level), 0),
    powersUsedCount: s.powersUsedCount,
    wavesCleared: s.wavesCleared,
  })
}

export function syncGhostMetaFromSim(
  sim: SimulationState,
  setGhostMetaList: SceneStateSetters['setGhostMetaList'],
): void {
  setGhostMetaList(buildGhostMetaSnapshot(sim))
}

export function spawnGhostInSim(env: WaveControlEnv, params: SpawnGhostParams): void {
  const s = env.runtime.simRef.current
  const ghost = createGhostInstance({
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
  })
  s.ghosts.push(ghost)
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

export function makeDamageContext(env: WaveControlEnv): GhostDamageContext {
  return {
    runtime: env.runtime,
    setters: env.setters,
    spawnGhost: (params) => {
      spawnGhostInSim(env, params)
    },
  }
}

export function castShockBellInSim(env: WaveControlEnv, x: number, z: number): void {
  const { runtime, setters } = env
  const s = runtime.simRef.current
  const cb = runtime.callbacksRef.current
  if (s.shockCooldown > 0) {
    return
  }
  s.shockCooldown = getPowerMaxCooldown('shock', s.perks, cb.homeUpgrades.lucky_bells)
  s.powersUsedCount += 1
  setters.setActivePowerMode('none')
  gameAudio.playShockBellPower()
  haptics.power()
  s.hitStopTimer = 0.032
  triggerCombatLightFlash(runtime, { x, y: 2.2, z, color: '#fde047', intensity: 55, shake: 1.0 })
  cb.onScreenFlash?.('power')
  emitShockRing(s, { x, z, maxRadius: 4.4, color: '#fde047' })
  emitBurstParticles(s, { x, y: 0.8, z, color: '#fde047', count: 28, speed: 5.2 })
  pushCombatCallout(s, setters.setComboCallouts, {
    text: 'SHOCK BELL!',
    color: '#fde047',
    x,
    y: 2.2,
    z,
  })
  cb.onGoalProgress('use_powers', 1)

  const dmgCtx = makeDamageContext(env)
  const opts: ApplyGhostDamageOpts = { fromShockBell: true, sourceColor: '#fde047' }
  let anyKilled = false
  for (let i = s.ghosts.length - 1; i >= 0; i--) {
    const g = s.ghosts[i]
    if (!g || Math.hypot(g.x - x, g.z - z) > 4.4) {
      continue
    }
    if (g.type !== 'ship' && g.type !== 'dreadnought' && g.type !== 'boss') {
      g.freezeTimer = Math.max(g.freezeTimer, 2.4)
    }
    g.chillTimer = Math.max(g.chillTimer, 3.6)
    g.isCloaked = false
    g.isHidden = false
    const isGiant = g.type === 'ship' || g.type === 'dreadnought' || g.type === 'boss'
    const pctChip = Math.round(g.maxHp * (isGiant ? 0.03 : 0.06))
    const killed = applyGhostDamage(g, 60 + Math.min(420, s.wave * 10) + pctChip, dmgCtx, opts)
    if (killed) {
      s.ghosts.splice(i, 1)
      anyKilled = true
    }
  }
  if (anyKilled || s.ghosts.length > 0) {
    syncGhostMetaFromSim(s, setters.setGhostMetaList)
  }
  pushHudSnapshotFromSim(env)
}

export function startNextWaveInSim(env: WaveControlEnv): void {
  const { mapDef, dailyTwist, runtime, setters, setGameState } = env
  const s = runtime.simRef.current
  const cb = runtime.callbacksRef.current
  if (s.stageEnded) {
    return
  }
  if (!s.isEndless && s.wave >= mapDef.waves.length) {
    return
  }
  if (s.waveActive && !(s.spawnQueue.length === 0 && s.ghosts.length <= 4)) {
    return
  }

  const wasEarly = s.waveActive || (s.wave > 0 && s.waveCountdown > 0.5)
  if (wasEarly) {
    const bonus = getEarlyWaveBonus(s.waveActive, s.wave)
    s.coins += bonus
    setGameState((prev) => ({ ...prev, score: prev.score + bonus * 2 }))
    cb.onGoalProgress('early_wave', 1)
    pushCombatCallout(s, setters.setComboCallouts, {
      text: `+${formatNumber(bonus)} EARLY!`,
      color: '#4ade80',
      x: 0,
      y: 2.2,
      z: 2,
    })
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
  runtime.houseHitPulseRef.current = 1.0
  triggerCombatLightFlash(runtime, {
    x: mapDef.housePos[0],
    y: 2.5,
    z: mapDef.housePos[2],
    color: '#f87171',
    intensity: 42,
    shake: 0.9,
  })
  gameAudio.playHouseAlarm()
  haptics.houseHit()
  runtime.callbacksRef.current.onScreenFlash?.('damage')
  emitBurstParticles(s, {
    x: mapDef.housePos[0],
    y: 1.8,
    z: mapDef.housePos[2],
    color: '#f87171',
    count: 18,
    speed: 4.5,
  })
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
  const s = runtime.simRef.current
  const cb = runtime.callbacksRef.current

  if (s.wave === CENTURY_MILESTONE_ROUND) {
    const [hx, , hz] = mapDef.housePos
    emitShockRing(s, { x: hx, z: hz, maxRadius: 8.5, color: '#fef08a' })
    emitShockRing(s, { x: 0, z: 0, maxRadius: 12.0, color: '#fde047' })
    emitBurstParticles(s, { x: hx, y: 3.8, z: hz, color: '#fef08a', count: 44, speed: 6.4 })
    triggerCombatLightFlash(runtime, {
      x: hx,
      y: 4.2,
      z: hz,
      color: '#fef08a',
      intensity: 55,
      shake: 0.75,
    })
    cb.onScreenFlash?.('power')
    cb.onBonusGems?.(250)
    setGameState((prev) => ({ ...prev, score: prev.score + 25_000 }))
    pushCombatCallout(s, setters.setComboCallouts, {
      text: 'ROUND 100 CONQUERED! ASTRAL CROWN!',
      color: '#fef08a',
      x: 0,
      y: 3.2,
      z: 0,
    })
    cb.onCenturyReached?.()
    return
  }

  if (s.isEndless && s.wave % 5 === 0) {
    const milestoneGems = 10 + Math.min(40, Math.floor(s.wave / 5) * 2)
    cb.onBonusGems?.(milestoneGems)
    pushCombatCallout(s, setters.setComboCallouts, {
      text: `ROUND ${s.wave} CLEAR! +${milestoneGems} GEMS`,
      color: '#fde047',
      x: 0,
      y: 2.8,
      z: 0,
    })
  }
}

export function handleWaveClearedInSim(env: WaveControlEnv): void {
  const { mapDef, dailyTwist, difficulty, isDailyMode, runtime, setters, setGameState } = env
  const s = runtime.simRef.current
  const cb = runtime.callbacksRef.current
  s.waveActive = false
  s.wavesCleared += 1
  setters.setWaveActiveState(false)

  const clearedWaveDef = getWaveDefForRound(mapDef, s.wave, dailyTwist)
  const perkCoinBonus = s.perks.includes('wave_coins') ? 40 : 0
  const totalClearCoins = clearedWaveDef.clearBonus + perkCoinBonus
  s.coins += totalClearCoins
  const waveBonusScore = s.wave * 110 + s.pendingScore
  s.pendingScore = 0
  setGameState((prev) => ({ ...prev, score: prev.score + waveBonusScore }))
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
    const isFinalVictory = isDailyMode || mapDef.level >= TOTAL_STORY_LEVELS
    const hpBonusMult = isFinalVictory ? 25 : 20
    const nextStatus = isFinalVictory ? 'VICTORY' : 'LEVEL_COMPLETE'
    setGameState((prev) => ({
      ...prev,
      score: prev.score + s.houseHealth * hpBonusMult,
      status: nextStatus,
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
  const remainingPerks = BONUS_PERKS.filter((p) => !s.perks.includes(p.id))
  if (shouldDraft && remainingPerks.length > 0) {
    s.perkDraftWavesDone.add(s.wave)
    const shuffled = [...remainingPerks].sort(() => Math.random() - 0.5).slice(0, 3)
    cb.onRequestPerkDraft(shuffled.map((p) => p.id))
  } else {
    pushCombatCallout(s, setters.setComboCallouts, {
      text: `ROUND ${s.wave} CLEAR! +${formatNumber(totalClearCoins)}c`,
      color: '#4ade80',
      x: 0,
      y: 2.5,
      z: 0,
    })
  }

  if (s.autoNextWave) {
    s.waveCountdown = 2.2
  }
  pushHudSnapshotFromSim(env)
}
