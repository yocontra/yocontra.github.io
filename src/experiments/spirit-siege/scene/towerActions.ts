import type { Dispatch, RefObject, SetStateAction } from 'react'
import { formatNumber } from '../../shared/utils/format.ts'
import { getNextUpgradeSpec, getScaledCost, TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import { getTowerBuildCost, getTowerSellRefund } from '../simulation/economy.ts'
import type {
  DifficultyId,
  GameState,
  MapTileLayout,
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
} from './combatEffects.ts'
import type { SceneRuntimeRefs, SceneStateSetters } from './sceneTypes.ts'
import { pushHudSnapshotFromSim, type WaveControlEnv } from './waveControl.ts'

export interface TowerActionsCtx {
  tileLayout: MapTileLayout
  difficulty: DifficultyId
  runtime: SceneRuntimeRefs
  setters: SceneStateSetters
  waveEnvRef: RefObject<WaveControlEnv>
  setGameState: Dispatch<SetStateAction<GameState>>
}

function createPlacedTower(params: {
  padId: string
  type: TowerType
  x: number
  z: number
  buildCost: number
}): PlacedTower {
  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    padId: params.padId,
    type: params.type,
    level: 1,
    branch: 'none',
    targetRule: 'first',
    position: [params.x, 0, params.z],
    totalSpent: params.buildCost,
    pops: 0,
    cooldown: 0.15,
    recoil: 0,
    aimYaw: 0,
  }
}

export function buildTowerInSim(ctx: TowerActionsCtx, padId: string, type: TowerType): boolean {
  const { tileLayout, difficulty, runtime, setters, waveEnvRef } = ctx
  const s = runtime.simRef.current
  const cell = tileLayout.tiles.get(padId)
  if (cell?.kind !== 'open' || s.towers.some((t) => t.padId === padId)) {
    return false
  }
  const spec = TOWER_SPECS[type]
  const buildCost = getTowerBuildCost(type, difficulty)
  if (s.coins < buildCost) {
    gameAudio.playErrorBuzz()
    haptics.error()
    return false
  }

  s.coins -= buildCost
  const newTower = createPlacedTower({ padId, type, x: cell.x, z: cell.z, buildCost })
  runtime.towerAnimMapRef.current.set(newTower.id, { aimYaw: 0, recoil: 0 })
  s.towers = [...s.towers, newTower]
  setters.setTowers([...s.towers])
  setters.setSelectedPadId(null)
  setters.setSelectedTowerId(newTower.id)
  emitBurstParticles(s, { x: cell.x, y: 0.8, z: cell.z, color: spec.color, count: 16, speed: 3.4 })
  triggerCombatLightFlash(runtime, {
    x: cell.x,
    y: 1.6,
    z: cell.z,
    color: spec.color,
    intensity: 26,
    shake: 0.22,
  })
  gameAudio.playTowerBuild(type)
  haptics.build()
  pushHudSnapshotFromSim(waveEnvRef.current)
  return true
}

function upgradeToLv2(prevTower: PlacedTower, ctx: TowerActionsCtx): PlacedTower | null {
  const { difficulty, runtime } = ctx
  const s = runtime.simRef.current
  const spec = TOWER_SPECS[prevTower.type]
  const cost2 = getScaledCost(spec.upgrade2Cost, difficulty)
  if (s.coins < cost2) {
    gameAudio.playErrorBuzz()
    haptics.error()
    return null
  }
  s.coins -= cost2
  gameAudio.playTowerUpgrade(2)
  haptics.upgrade(2)
  triggerCombatLightFlash(runtime, {
    x: prevTower.position[0],
    y: 2.0,
    z: prevTower.position[2],
    color: spec.color,
    intensity: 34,
    shake: 0.28,
  })
  emitBurstParticles(s, {
    x: prevTower.position[0],
    y: 1.5,
    z: prevTower.position[2],
    color: spec.color,
    count: 20,
    speed: 4.0,
  })
  return { ...prevTower, level: 2, totalSpent: prevTower.totalSpent + cost2 }
}

function upgradeToLv3Branch(
  prevTower: PlacedTower,
  branch: TowerBranch,
  ctx: TowerActionsCtx,
): PlacedTower | null {
  const { difficulty, runtime, setters } = ctx
  const s = runtime.simRef.current
  const spec = TOWER_SPECS[prevTower.type]
  const bSpec = spec.branches.find((b) => b.id === branch)
  const cost3 = bSpec ? getScaledCost(bSpec.cost, difficulty) : Number.POSITIVE_INFINITY
  if (!bSpec || s.coins < cost3) {
    gameAudio.playErrorBuzz()
    haptics.error()
    return null
  }
  s.coins -= cost3
  gameAudio.playTowerUpgrade(3)
  haptics.upgrade(3)
  triggerCombatLightFlash(runtime, {
    x: prevTower.position[0],
    y: 2.2,
    z: prevTower.position[2],
    color: bSpec.accentColor,
    intensity: 44,
    shake: 0.36,
  })
  emitBurstParticles(s, {
    x: prevTower.position[0],
    y: 1.8,
    z: prevTower.position[2],
    color: bSpec.accentColor,
    count: 28,
    speed: 4.6,
  })
  pushCombatCallout(s, setters.setComboCallouts, {
    text: `${bSpec.name.toUpperCase()}!`,
    color: bSpec.accentColor,
    x: prevTower.position[0],
    y: 2.8,
    z: prevTower.position[2],
  })
  runtime.callbacksRef.current.onGoalProgress('upgrade_l3', 1)
  return { ...prevTower, level: 3, branch, totalSpent: prevTower.totalSpent + cost3 }
}

function upgradeToHigherTier(prevTower: PlacedTower, ctx: TowerActionsCtx): PlacedTower | null {
  const { difficulty, runtime, setters } = ctx
  const s = runtime.simRef.current
  const nextSpec = getNextUpgradeSpec(prevTower.type, prevTower.level, prevTower.branch)
  const nextCost = nextSpec ? getScaledCost(nextSpec.cost, difficulty) : Number.POSITIVE_INFINITY
  if (!nextSpec || s.coins < nextCost) {
    gameAudio.playErrorBuzz()
    haptics.error()
    return null
  }
  s.coins -= nextCost
  const nextLvl = (prevTower.level + 1) as 4 | 5
  gameAudio.playTowerUpgrade(nextLvl)
  haptics.upgrade(nextLvl)
  triggerCombatLightFlash(runtime, {
    x: prevTower.position[0],
    y: 2.4,
    z: prevTower.position[2],
    color: nextSpec.accentColor,
    intensity: nextLvl === 5 ? 56 : 44,
    shake: nextLvl === 5 ? 0.52 : 0.36,
  })
  emitBurstParticles(s, {
    x: prevTower.position[0],
    y: 2.0,
    z: prevTower.position[2],
    color: nextSpec.accentColor,
    count: nextLvl === 5 ? 38 : 26,
    speed: nextLvl === 5 ? 5.2 : 4.4,
  })
  pushCombatCallout(s, setters.setComboCallouts, {
    text: `${nextSpec.name.toUpperCase()} LV.${nextLvl}!`,
    color: nextSpec.accentColor,
    x: prevTower.position[0],
    y: 3.0,
    z: prevTower.position[2],
  })
  return { ...prevTower, level: nextLvl, totalSpent: prevTower.totalSpent + nextCost }
}

export function upgradeTowerInSim(
  ctx: TowerActionsCtx,
  towerId: string,
  branch?: TowerBranch,
): boolean {
  const s = ctx.runtime.simRef.current
  const idx = s.towers.findIndex((t) => t.id === towerId)
  if (idx === -1) {
    return false
  }
  const prevTower = s.towers[idx]
  if (!prevTower || prevTower.level >= 5) {
    return false
  }

  let updatedTower: PlacedTower | null = null
  if (prevTower.level === 1) {
    updatedTower = upgradeToLv2(prevTower, ctx)
  } else if (prevTower.level === 2 && branch) {
    updatedTower = upgradeToLv3Branch(prevTower, branch, ctx)
  } else if (prevTower.level === 3 || prevTower.level === 4) {
    updatedTower = upgradeToHigherTier(prevTower, ctx)
  }

  if (!updatedTower) {
    return false
  }
  const nextList = [...s.towers]
  nextList[idx] = updatedTower
  s.towers = nextList
  ctx.setters.setTowers(nextList)
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
  return true
}

export function sellTowerInSim(ctx: TowerActionsCtx, towerId: string): void {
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
  emitBurstParticles(s, {
    x: tower.position[0],
    y: 0.9,
    z: tower.position[2],
    color: '#fbbf24',
    count: 12,
    speed: 2.8,
  })
  gameAudio.playTowerSell()
  haptics.sell()
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}

export function cycleTargetRuleInSim(ctx: TowerActionsCtx, towerId: string): void {
  const s = ctx.runtime.simRef.current
  const idx = s.towers.findIndex((t) => t.id === towerId)
  if (idx === -1) {
    return
  }
  const order: TargetRule[] = ['first', 'last', 'close', 'strong']
  const curr = s.towers[idx]
  if (!curr) {
    return
  }
  const nextRule = order[(order.indexOf(curr.targetRule) + 1) % order.length] ?? 'first'
  const nextList = [...s.towers]
  nextList[idx] = { ...curr, targetRule: nextRule }
  s.towers = nextList
  gameAudio.playCrispClick()
  haptics.tick()
  ctx.setters.setTowers(nextList)
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}

export function catchGoldenWispInSim(ctx: TowerActionsCtx): void {
  const s = ctx.runtime.simRef.current
  if (!s.goldenWisp.active) {
    return
  }
  const wx = s.goldenWisp.x
  const wz = s.goldenWisp.z
  s.goldenWisp.active = false
  ctx.setters.setGoldenWispVisible(false)
  const bonus = 22 + Math.min(45, s.wave * 2)
  s.coins += bonus
  ctx.setGameState((prev) => ({ ...prev, score: prev.score + 200 }))
  emitShockRing(s, { x: wx, z: wz, maxRadius: 3.4, color: '#fde047' })
  emitBurstParticles(s, { x: wx, y: 1.7, z: wz, color: '#fde047', count: 26, speed: 5.0 })
  triggerCombatLightFlash(ctx.runtime, {
    x: wx,
    y: 2.2,
    z: wz,
    color: '#fde047',
    intensity: 46,
    shake: 0.32,
  })
  gameAudio.playGoldenWispCatch()
  haptics.jackpot()
  ctx.runtime.callbacksRef.current.onScreenFlash?.('power')
  pushCombatCallout(s, ctx.setters.setComboCallouts, {
    text: `+${formatNumber(bonus)} BONUS COINS!`,
    color: '#fde047',
    x: wx,
    y: 2.6,
    z: wz,
  })
  pushHudSnapshotFromSim(ctx.waveEnvRef.current)
}
