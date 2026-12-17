import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import { MathUtils } from 'three'
import { formatNumber } from '../../shared/utils/format.ts'
import { getNextUpgradeSpec, getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import {
  getPowerMaxCooldown,
  getTowerBuildCost,
  getTowerSellRefund,
} from '../simulation/economy.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type {
  DifficultyId,
  GameState,
  MapTileLayout,
  PerkId,
  PlacedTower,
  TargetRule,
  TowerBranch,
  TowerType,
} from '../types.ts'
import {
  emitBurstParticles,
  emitShockRing,
  pushCombatCallout,
  triggerCombatLightFlash,
} from './combatDamage.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import { MAX_CAMERA_ZOOM, MIN_CAMERA_ZOOM } from './useCanvasGestures.ts'
import { pushHudSnapshotFromSim, startNextWaveInSim, type WaveControlEnv } from './waveControl.ts'

export interface TowerActionsCtx {
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  waveEnvRef: RefObject<WaveControlEnv>
  setGameState: Dispatch<SetStateAction<GameState>>
}

const buzz = () => {
  gameAudio.playErrorBuzz()
  haptics.error()
}
const tapTick = () => {
  gameAudio.playCrispClick()
  haptics.tick()
}

function buildTowerInSim(ctx: TowerActionsCtx, padId: string, type: TowerType): boolean {
  const { tileLayout, difficulty, runtime, setters, waveEnvRef } = ctx
  const [s, cell] = [runtime.simRef.current, tileLayout.tiles.get(padId)]
  if (cell?.kind !== 'open' || s.towers.some((t) => t.padId === padId)) {
    return false
  }
  const [spec, buildCost] = [TOWER_SPECS[type], getTowerBuildCost(type, difficulty)]
  if (s.coins < buildCost) {
    buzz()
    return false
  }
  s.coins -= buildCost
  const newTower: PlacedTower = {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
  runtime.towerAnimMapRef.current.set(newTower.id, { aimYaw: 0, recoil: 0 })
  s.towers = [...s.towers, newTower]
  setters.setTowers([...s.towers])
  setters.setSelectedPadId(null)
  setters.setSelectedTowerId(newTower.id)
  emitBurstParticles(s, [cell.x, 0.8, cell.z, spec.color, 16, 3.4])
  triggerCombatLightFlash(runtime, [cell.x, 1.6, cell.z, spec.color, 26, 0.22])
  gameAudio.playTowerBuild(type)
  haptics.build()
  pushHudSnapshotFromSim(waveEnvRef.current)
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

function upgradeTowerInSim(ctx: TowerActionsCtx, towerId: string, branch?: TowerBranch): boolean {
  const { difficulty, runtime, setters, waveEnvRef } = ctx
  const s = runtime.simRef.current
  const idx = s.towers.findIndex((t) => t.id === towerId)
  const prev = idx === -1 ? undefined : s.towers[idx]
  if (!prev || prev.level >= 5) {
    return false
  }
  const tier = resolveUpgradeTier(prev, difficulty, branch)
  if (!tier || s.coins < tier.cost) {
    buzz()
    return false
  }
  s.coins -= tier.cost
  gameAudio.playTowerUpgrade(tier.nextLvl)
  haptics.upgrade(tier.nextLvl)
  const [tx, , tz] = prev.position
  const [isMax, lvBoost] = [tier.nextLvl === 5, tier.nextLvl >= 3 ? 1 : 0]
  triggerCombatLightFlash(runtime, [
    tx,
    1.6 + tier.nextLvl * 0.2,
    tz,
    tier.color,
    isMax ? 56 : 34 + lvBoost * 10,
    isMax ? 0.52 : 0.28 + lvBoost * 0.08,
  ])
  emitBurstParticles(s, [
    tx,
    1.3 + tier.nextLvl * 0.15,
    tz,
    tier.color,
    isMax ? 38 : 20 + lvBoost * 6,
    isMax ? 5.2 : 4 + lvBoost * 0.4,
  ])
  if (tier.callout) {
    pushCombatCallout(s, setters.setComboCallouts, [
      tier.callout,
      tier.color,
      tx,
      tier.nextLvl === 3 ? 2.8 : 3,
      tz,
      'power',
    ])
  }
  if (tier.nextLvl === 3) {
    runtime.callbacksRef.current.onGoalProgress('upgrade_l3', 1)
  }
  const nextList = [...s.towers]
  nextList[idx] = {
    ...prev,
    level: tier.nextLvl,
    branch: tier.nextBranch,
    totalSpent: prev.totalSpent + tier.cost,
  }
  s.towers = nextList
  setters.setTowers(nextList)
  pushHudSnapshotFromSim(waveEnvRef.current)
  return true
}

function sellTowerInSim(ctx: TowerActionsCtx, towerId: string): void {
  const s = ctx.runtime.simRef.current
  const tower = s.towers.find((t) => t.id === towerId)
  if (!tower) {
    return
  }
  s.coins += getTowerSellRefund(tower)
  ctx.runtime.towerAnimMapRef.current.delete(tower.id)
  s.towers = s.towers.filter((t) => t.id !== towerId)
  ctx.setters.setTowers([...s.towers])
  ctx.setters.setSelectedTowerId(null)
  emitBurstParticles(s, [tower.position[0], 0.9, tower.position[2], '#fbbf24', 12, 2.8])
  gameAudio.playTowerSell()
  haptics.sell()
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}

function cycleTargetRuleInSim(ctx: TowerActionsCtx, towerId: string): void {
  const s = ctx.runtime.simRef.current
  const idx = s.towers.findIndex((t) => t.id === towerId)
  const curr = idx === -1 ? undefined : s.towers[idx]
  if (!curr) {
    return
  }
  const order: TargetRule[] = ['first', 'last', 'close', 'strong']
  const nextList = [...s.towers]
  nextList[idx] = {
    ...curr,
    targetRule: order[(order.indexOf(curr.targetRule) + 1) % order.length] ?? 'first',
  }
  s.towers = nextList
  tapTick()
  ctx.setters.setTowers(nextList)
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}

function catchGoldenWispInSim(ctx: TowerActionsCtx): void {
  const s = ctx.runtime.simRef.current
  if (!s.goldenWisp.active) {
    return
  }
  const { x: wx, z: wz } = s.goldenWisp
  s.goldenWisp.active = false
  ctx.setters.setGoldenWispVisible(false)
  const bonus = 22 + Math.min(45, s.wave * 2)
  s.coins += bonus
  ctx.setGameState((prev) => ({ ...prev, score: prev.score + 200 }))
  emitShockRing(s, [wx, wz, 3.4, '#fde047'])
  emitBurstParticles(s, [wx, 1.7, wz, '#fde047', 26, 5])
  triggerCombatLightFlash(ctx.runtime, [wx, 2.2, wz, '#fde047', 46, 0.32])
  gameAudio.playGoldenWispCatch()
  haptics.jackpot()
  ctx.runtime.callbacksRef.current.onScreenFlash?.('power')
  pushCombatCallout(s, ctx.setters.setComboCallouts, [
    `+${formatNumber(bonus)}`,
    '#fde047',
    wx,
    2.6,
    wz,
    'coins',
  ])
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}

function buildPowerAndUtilityApi(
  runtime: SceneRuntimeRefs,
  setters: SceneStateSetters,
  zoomRef: RefObject<number>,
  syncHud: () => void,
) {
  const clearPads = () => {
    setters.setSelectedPadId(null)
    setters.setSelectedTowerId(null)
  }
  const tickSync = () => {
    tapTick()
    syncHud()
  }
  return {
    toggleSpeed: () => {
      const curr = runtime.simRef.current.speedMult
      runtime.simRef.current.speedMult = curr === 3 ? 1 : ((curr + 1) as 1 | 2 | 3)
      tickSync()
    },
    toggleAutoNextWave: () => {
      const s = runtime.simRef.current
      s.autoNextWave = !s.autoNextWave
      s.waveCountdown = s.autoNextWave ? 1.5 : 0
      tickSync()
    },
    enterEndlessMode: () => {
      const s = runtime.simRef.current
      s.isEndless = true
      s.stageEnded = false
      s.waveCountdown = s.autoNextWave ? 2 : 0
      pushCombatCallout(s, setters.setComboCallouts, ['ENDLESS!', '#fde047', 0, 3, 0, 'power'])
      gameAudio.playPowerupChime()
      haptics.upgrade()
      syncHud()
    },
    activateShockBellMode: () => {
      if (runtime.simRef.current.shockCooldown > 0) {
        return buzz()
      }
      setters.setActivePowerMode((prev) => (prev === 'shock_bell' ? 'none' : 'shock_bell'))
      clearPads()
      gameAudio.playCrispClick()
      haptics.tap()
    },
    castSpeedBoost: () => {
      const [s, cb] = [runtime.simRef.current, runtime.callbacksRef.current]
      if (s.boostCooldown > 0) {
        return buzz()
      }
      s.boostCooldown = getPowerMaxCooldown('boost', s.perks, cb.homeUpgrades.lucky_bells)
      s.boostActiveTimer = 6
      s.powersUsedCount += 1
      setters.setBoostActiveVisual(true)
      gameAudio.playSpeedBoostPower()
      haptics.power()
      triggerCombatLightFlash(runtime, [0, 4, 0, '#fde047', 46, 0.35])
      cb.onScreenFlash?.('power')
      pushCombatCallout(s, setters.setComboCallouts, ['BOOST', '#fde047', 0, 2.8, 0, 'power'])
      cb.onGoalProgress('use_powers', 1)
      syncHud()
    },
    applyPerk: (perk: PerkId) => {
      const s = runtime.simRef.current
      if (!s.perks.includes(perk)) {
        s.perks.push(perk)
      }
      if (perk === 'house_repair') {
        s.houseHealth = Math.min(s.maxHouseHealth, s.houseHealth + 4)
        runtime.lastHouseRatioRef.current = s.houseHealth / s.maxHouseHealth
      }
      if (perk === 'fast_recharge') {
        s.shockCooldown = Math.max(0, s.shockCooldown * 0.7)
        s.boostCooldown = Math.max(0, s.boostCooldown * 0.7)
      }
      gameAudio.playPerkPick()
      haptics.jackpot()
      syncHud()
    },
    selectPad: (padId: string | null) => {
      setters.setSelectedTowerId(null)
      setters.setSelectedPadId(padId)
      syncHud()
    },
    clearSelection: () => {
      clearPads()
      setters.setActivePowerMode('none')
      syncHud()
    },
    adjustZoom: (delta: number) => {
      zoomRef.current = MathUtils.clamp(zoomRef.current + delta, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM)
    },
    grantBonusCoins: (amount: number, callout?: string) => {
      if (amount <= 0) {
        return
      }
      const s = runtime.simRef.current
      s.coins += amount
      const firstTower = s.towers[0]
      const [tx, tz] = firstTower ? [firstTower.position[0], firstTower.position[2]] : [0, 0]
      emitShockRing(s, [tx, tz, 3.0, '#fde047'])
      emitBurstParticles(s, [tx, 1.4, tz, '#fde047', 18, 4.2])
      triggerCombatLightFlash(runtime, [tx, 2.2, tz, '#fde047', 40, 0.28])
      if (callout) {
        pushCombatCallout(s, setters.setComboCallouts, [callout, '#fde047', tx, 2.6, tz, 'coins'])
      }
      gameAudio.playCoinPickup()
      haptics.upgrade()
      syncHud()
    },
  }
}

export function useTowerActions(
  params: TowerActionsCtx & {
    gameApiRef: RefObject<GameControlApi | null>
    zoomRef: RefObject<number>
  },
) {
  const { gameApiRef, zoomRef, runtime, setters, waveEnvRef } = params
  const ctxRef = useRef<TowerActionsCtx>(params)
  ctxRef.current = params

  const syncHud = useCallback(() => pushHudSnapshotFromSim(waveEnvRef.current), [waveEnvRef])
  const buildTower = useCallback(
    (padId: string, type: TowerType) => buildTowerInSim(ctxRef.current, padId, type),
    [],
  )
  const sendNextWave = useCallback(() => startNextWaveInSim(waveEnvRef.current), [waveEnvRef])
  const catchGoldenWisp = useCallback(() => catchGoldenWispInSim(ctxRef.current), [])

  useEffect(() => {
    gameApiRef.current = {
      buildTower,
      upgradeTower: (towerId, branch) => upgradeTowerInSim(ctxRef.current, towerId, branch),
      sellTower: (towerId) => sellTowerInSim(ctxRef.current, towerId),
      cycleTargetRule: (towerId) => cycleTargetRuleInSim(ctxRef.current, towerId),
      sendNextWave,
      ...buildPowerAndUtilityApi(runtime, setters, zoomRef, syncHud),
    }
  }, [gameApiRef, buildTower, sendNextWave, runtime, setters, syncHud, zoomRef])

  return { buildTower, catchGoldenWisp, sendNextWave, syncHud }
}
