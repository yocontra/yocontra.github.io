import { formatMultiplier, formatSignedNumber } from '../../shared/utils/format.ts'
import { KEEPSAKE_META, TEA_META } from '../config/catalog.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import {
  computeFeverState,
  computeServeScore,
  findTrayMatchForOrder,
} from '../simulation/orders.ts'
import { clampHarmony } from '../simulation/shiftState.ts'
import type { ActiveGhostOrder, Position3D, TrayItem, WorldPopup } from '../types.ts'
import {
  kickCamera,
  setToast,
  spawnPopup,
  spawnRift,
  spawnServedCup,
  spawnSparks,
  triggerCaretakerAnim,
} from './sceneEffects.ts'
import type { SceneActionContext } from './sceneTypes.ts'

interface ServePopupLabelParams {
  pts: number
  streak: number
  justIgnitedFever: boolean
  isBlessedOrder: boolean
  isDuoFinish: boolean
}

function getServePopupLabel({
  pts,
  streak,
  justIgnitedFever,
  isBlessedOrder,
  isDuoFinish,
}: ServePopupLabelParams): string {
  if (justIgnitedFever) {
    return `Fever ${formatSignedNumber(pts)}`
  }
  if (isBlessedOrder) {
    return `Blessed ${formatSignedNumber(pts)}`
  }
  if (isDuoFinish) {
    return `Duo Complete ${formatSignedNumber(pts)}`
  }
  if (streak >= 2) {
    return `${formatMultiplier(streak)} ${formatSignedNumber(pts)}`
  }
  return formatSignedNumber(pts)
}

function getServePopupTone(justIgnitedFever: boolean, isBlessedOrder: boolean): WorldPopup['tone'] {
  if (justIgnitedFever) {
    return 'emerald'
  }
  if (isBlessedOrder) {
    return 'gold'
  }
  return 'teal'
}

function getNeededOrderLabel(order: ActiveGhostOrder): string {
  if (order.orderKind === 'keepsake') {
    return KEEPSAKE_META[order.keepsakeType].label
  }
  if (order.orderKind === 'blessed') {
    return `Blessed ${TEA_META[order.teaType].label}`
  }
  if (order.orderKind === 'duo' && order.firstDelivered && order.secondTeaType) {
    return TEA_META[order.secondTeaType].label
  }
  return TEA_META[order.teaType].label
}

function tryPartialDuoServe(
  ctx: SceneActionContext,
  targetOrder: ActiveGhostOrder,
  duoSlotHit: 0 | 1 | 2,
  matchedBlessed: boolean,
): boolean {
  if (targetOrder.orderKind !== 'duo') {
    return false
  }
  const nextFirst = Boolean(targetOrder.firstDelivered || duoSlotHit === 1)
  const nextSecond = Boolean(targetOrder.secondDelivered || duoSlotHit === 2)
  if (nextFirst && nextSecond) {
    return false
  }

  const s = ctx.refs.simRef.current
  const gPos = ctx.config.mapLayout.tables[targetOrder.tableId]?.ghostPos ?? [0, 0, 0]
  const servedTea =
    duoSlotHit === 2 && targetOrder.secondTeaType ? targetOrder.secondTeaType : targetOrder.teaType
  const payoff = computeServeScore({
    orderKind: targetOrder.orderKind,
    archetype: targetOrder.archetype,
    matchedKeepsake: false,
    matchedBlessed,
    partialDuo: true,
    streak: s.streak,
    feverActive: s.feverActive,
    copperKettleLevel: ctx.config.upgrades.copperKettle,
    moonCycle: ctx.config.moonCycle,
    activeRelic: ctx.config.activeRelic,
    dailyForecastName: ctx.config.dailyProfile.forecastName,
    dailyShardMultiplier: ctx.config.dailyProfile.shardMultiplier,
    witchingHour: s.witchingTriggered,
    phantomRushActive: s.surgeEvent === 'phantomRush' && s.surgeTimer > 0,
  })
  s.shardsEarned += payoff.shards
  ctx.refs.ordersRef.current = ctx.refs.ordersRef.current.map((o) =>
    o.id === targetOrder.id
      ? {
          ...o,
          firstDelivered: nextFirst,
          secondDelivered: nextSecond,
          patience: Math.min(o.maxPatience, o.patience + o.maxPatience * 0.38),
        }
      : o,
  )
  ctx.setters.setOrders(ctx.refs.ordersRef.current)
  ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + payoff.points }))
  spawnServedCup(ctx, targetOrder.tableId, servedTea, matchedBlessed)
  gameAudio.playServeChime(Math.max(1, s.streak))
  haptics.trigger('serve')
  spawnSparks(ctx.refs.sparksRef.current, {
    x: gPos[0],
    y: 1.15,
    z: gPos[2],
    colorHex: TEA_META[servedTea].color,
    count: 16,
  })
  spawnPopup(ctx, {
    x: gPos[0],
    y: 2.0,
    z: gPos[2],
    text: `Course 1/2 ${formatSignedNumber(payoff.points)}`,
    tone: 'teal',
  })
  return true
}

interface ServePayoffEffectsParams {
  ctx: SceneActionContext
  targetOrder: ActiveGhostOrder
  matchedItem: TrayItem
  gPos: Position3D
  points: number
  justIgnitedFever: boolean
}

function playServePayoffEffects({
  ctx,
  targetOrder,
  matchedItem,
  gPos,
  points,
  justIgnitedFever,
}: ServePayoffEffectsParams): void {
  const s = ctx.refs.simRef.current
  const matchedKeepsake = matchedItem.kind === 'keepsake'
  const matchedBlessed = matchedItem.kind === 'tea' && Boolean(matchedItem.blessed)
  const isBlessedOrder = targetOrder.orderKind === 'blessed'
  const isDuoFinish = targetOrder.orderKind === 'duo'

  if (matchedKeepsake) {
    gameAudio.playKeepsakeAscend()
    haptics.trigger('keepsakeReunite')
    kickCamera(s, 0.2, 0.2)
    spawnSparks(ctx.refs.sparksRef.current, {
      x: gPos[0],
      y: 1.25,
      z: gPos[2],
      colorHex: '#f59e0b',
      count: 28,
    })
    spawnPopup(ctx, {
      x: gPos[0],
      y: 2.1,
      z: gPos[2],
      text: `Reunited ${formatSignedNumber(points)}`,
      tone: 'gold',
    })
    ctx.callbacks.onContractEvent('reunite_keepsakes', targetOrder.archetype, s.streak)
    return
  }

  const servedTea = matchedItem.kind === 'tea' ? matchedItem.tea : targetOrder.teaType
  spawnServedCup(ctx, targetOrder.tableId, servedTea, matchedBlessed)
  if (isBlessedOrder) {
    gameAudio.playKeepsakeAscend()
  } else {
    gameAudio.playServeChime(s.streak)
  }
  if (!justIgnitedFever) {
    haptics.triggerServe(s.streak + (isBlessedOrder || isDuoFinish ? 1 : 0))
  }
  kickCamera(s, 0.12, 0.14)
  spawnSparks(ctx.refs.sparksRef.current, {
    x: gPos[0],
    y: 1.15,
    z: gPos[2],
    colorHex: isBlessedOrder ? '#fde047' : TEA_META[servedTea].color,
    count: 24,
  })
  spawnPopup(ctx, {
    x: gPos[0],
    y: 2.05,
    z: gPos[2],
    text: getServePopupLabel({
      pts: points,
      streak: s.streak,
      justIgnitedFever,
      isBlessedOrder,
      isDuoFinish,
    }),
    tone: getServePopupTone(justIgnitedFever, isBlessedOrder),
  })
  ctx.callbacks.onContractEvent('serve_teas', targetOrder.archetype, s.streak)
  if (isBlessedOrder) {
    ctx.callbacks.onContractEvent('bless_offerings', undefined, s.streak)
  }
  if (isDuoFinish) {
    ctx.callbacks.onContractEvent('complete_duos', undefined, s.streak)
  }
  if (justIgnitedFever) {
    setToast(s, 'Moonbell Fever · Swift Steps & Bonus Shards', 'teal')
  }
}

/** Delivers a matching tray item to a seated ghost guest (partial Duo or complete order). */
export function tryServeMatchingGuest(
  ctx: SceneActionContext,
  px: number,
  pz: number,
  targetOrder: ActiveGhostOrder,
): boolean {
  const s = ctx.refs.simRef.current
  const { matchIndex: matchIdx, duoSlotHit } = findTrayMatchForOrder(
    targetOrder,
    ctx.refs.trayRef.current,
  )
  if (matchIdx < 0) {
    return false
  }

  const matchedItem = ctx.refs.trayRef.current[matchIdx]
  if (!matchedItem) {
    return false
  }
  const tableSlot = ctx.config.mapLayout.tables[targetOrder.tableId]
  if (!tableSlot) {
    return false
  }

  const matchedKeepsake = matchedItem.kind === 'keepsake'
  const matchedBlessed = matchedItem.kind === 'tea' && Boolean(matchedItem.blessed)
  const gPos = tableSlot.ghostPos

  const nextTray = ctx.refs.trayRef.current.filter((_, idx) => idx !== matchIdx)
  ctx.refs.trayRef.current = nextTray
  ctx.setters.setTray(nextTray)
  triggerCaretakerAnim(ctx, 'serve', 0.46)

  if (tryPartialDuoServe(ctx, targetOrder, duoSlotHit, matchedBlessed)) {
    return true
  }

  s.streak += 1
  if (s.streak > s.bestStreak) {
    s.bestStreak = s.streak
  }

  const fever = computeFeverState(s.streak, s.feverActive, ctx.config.activeRelic)
  if (fever.justIgnited) {
    s.feverActive = true
    gameAudio.playFeverIgnite()
    haptics.trigger('fever')
    spawnSparks(ctx.refs.sparksRef.current, {
      x: px,
      y: 1.2,
      z: pz,
      colorHex: '#2dd4bf',
      count: 24,
    })
  }

  const payoff = computeServeScore({
    orderKind: targetOrder.orderKind,
    archetype: targetOrder.archetype,
    matchedKeepsake,
    matchedBlessed,
    streak: s.streak,
    feverActive: s.feverActive,
    copperKettleLevel: ctx.config.upgrades.copperKettle,
    moonCycle: ctx.config.moonCycle,
    activeRelic: ctx.config.activeRelic,
    dailyForecastName: ctx.config.dailyProfile.forecastName,
    dailyShardMultiplier: ctx.config.dailyProfile.shardMultiplier,
    witchingHour: s.witchingTriggered,
    phantomRushActive: s.surgeEvent === 'phantomRush' && s.surgeTimer > 0,
  })

  const isDuoFinish = targetOrder.orderKind === 'duo'
  const isBlessedOrder = targetOrder.orderKind === 'blessed'
  s.served += 1
  if (matchedKeepsake) {
    s.keepsakesReunited += 1
  }
  if (isBlessedOrder) {
    s.blessedServed += 1
  }
  if (isDuoFinish) {
    s.duoServed += 1
  }
  s.shardsEarned += payoff.shards
  s.harmony = clampHarmony(s.harmony + payoff.harmonyHeal, s.maxHarmony)

  ctx.refs.ordersRef.current = ctx.refs.ordersRef.current.map((o) =>
    o.id === targetOrder.id ? { ...o, happyTimer: 1.15 } : o,
  )
  ctx.setters.setOrders(ctx.refs.ordersRef.current)
  ctx.setters.setGameState((prev) => ({ ...prev, score: prev.score + payoff.points }))

  spawnRift(ctx, {
    x: gPos[0],
    y: 0,
    z: gPos[2],
    yaw: 0,
    color: matchedKeepsake || isBlessedOrder ? '#fbbf24' : TEA_META[targetOrder.teaType].color,
    kind: 'ascend',
    duration: 1.2,
  })
  playServePayoffEffects({
    ctx,
    targetOrder,
    matchedItem,
    gPos,
    points: payoff.points,
    justIgnitedFever: fever.justIgnited,
  })
  return true
}

/** Handles non-matching nearby guest prompts or auto-rings the Bell for unrevealed Keepsakes. */
export function handleNonMatchingGuestHint(
  ctx: SceneActionContext,
  closestOrder: ActiveGhostOrder,
  onAutoBell: () => void,
): boolean {
  const s = ctx.refs.simRef.current
  const orderTea = closestOrder.teaType
  if (
    closestOrder.orderKind === 'blessed' &&
    ctx.refs.trayRef.current.some((it) => it.kind === 'tea' && it.tea === orderTea && !it.blessed)
  ) {
    gameAudio.playErrorBuzz()
    haptics.trigger('error')
    setToast(s, `Bless ${TEA_META[orderTea].shortLabel} at the Hearth Pedestal first`, 'gold')
    return true
  }
  if (
    closestOrder.orderKind === 'keepsake' &&
    !ctx.refs.trayRef.current.some((it) => it.kind === 'keepsake')
  ) {
    if (s.bellCooldown <= 0) {
      onAutoBell()
    }
    return true
  }
  if (ctx.refs.trayRef.current.length > 0) {
    gameAudio.playErrorBuzz()
    haptics.trigger('error')
    setToast(s, `${closestOrder.displayName} prefers ${getNeededOrderLabel(closestOrder)}`, 'rose')
    return true
  }
  return false
}
