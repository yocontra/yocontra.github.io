import { formatMultiplier, formatSignedNumber } from '../../shared/utils/format.ts'
import { KEEPSAKE_META, TEA_META } from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import {
  computeFeverState,
  computeServeScore,
  findTrayMatchForOrder,
} from '../simulation/orders.ts'
import { clampHarmony } from '../simulation/shiftState.ts'
import type {
  ActiveGhostOrder,
  CaretakerActionAnim,
  Position3D,
  ToastTone,
  TrayItem,
  WorldPopup,
} from '../types.ts'
import {
  type ClosestAltarHit,
  computeInteractionReaches,
  findBlessHit,
  findClosestAltar,
  findClosestOrders,
  findHauntedChairHit,
  findKeepsakeHit,
  findSpillHit,
} from './contextPreview.ts'
import type { SceneActionContext, SceneRenderState } from './SceneWorld.tsx'
import {
  addScore,
  cleanseSpill,
  kickCamera,
  setToast,
  spawnPopup,
  spawnRift,
  spawnServedCup,
  spawnSparks,
  triggerCaretakerAnim,
} from './sceneEffects.ts'

function commitTray(ctx: SceneActionContext, tray: TrayItem[], extra?: Partial<SceneRenderState>) {
  ctx.refs.trayRef.current = tray
  ctx.patch({ tray, ...extra })
}

function buzz(ctx: SceneActionContext, msg: string, tone?: ToastTone) {
  gameAudio.playErrorBuzz()
  haptics.trigger('error')
  setToast(ctx.refs.simRef.current, msg, tone)
}

function fx(
  ctx: SceneActionContext,
  anim: readonly [CaretakerActionAnim['kind'], number],
  sparks: readonly [Position3D, string, number],
  kick?: readonly [number, number],
) {
  triggerCaretakerAnim(ctx, anim[0], anim[1])
  spawnSparks(ctx, sparks[0], sparks[1], sparks[2])
  if (kick) {
    kickCamera(ctx.refs.simRef.current, kick[0], kick[1])
  }
}

function getNeededOrderLabel(o: ActiveGhostOrder): string {
  if (o.orderKind === 'keepsake') {
    return KEEPSAKE_META[o.keepsakeType].label
  }
  if (o.orderKind === 'blessed') {
    return `Blessed ${TEA_META[o.teaType].label}`
  }
  const tea =
    o.orderKind === 'duo' && o.firstDelivered && o.secondTeaType ? o.secondTeaType : o.teaType
  return TEA_META[tea].label
}

function scoreOrder(
  ctx: SceneActionContext,
  o: ActiveGhostOrder,
  [matchedKeepsake, matchedBlessed, partialDuo]: readonly [boolean, boolean, boolean],
) {
  const s = ctx.refs.simRef.current
  const { upgrades, moonCycle, activeRelic, dailyProfile } = ctx.config
  return computeServeScore({
    orderKind: o.orderKind,
    archetype: o.archetype,
    matchedKeepsake,
    matchedBlessed,
    partialDuo,
    streak: s.streak,
    feverActive: s.feverActive,
    copperKettleLevel: upgrades.copperKettle,
    moonCycle,
    activeRelic,
    dailyForecastName: dailyProfile.forecastName,
    dailyShardMultiplier: dailyProfile.shardMultiplier,
    witchingHour: s.witchingTriggered,
    phantomRushActive: s.surgeEvent === 'phantomRush' && s.surgeTimer > 0,
  })
}

function tryPartialDuoServe(
  ctx: SceneActionContext,
  order: ActiveGhostOrder,
  duoSlotHit: 0 | 1 | 2,
  matchedBlessed: boolean,
): boolean {
  if (order.orderKind !== 'duo') {
    return false
  }
  const [nextFirst, nextSecond] = [
    Boolean(order.firstDelivered || duoSlotHit === 1),
    Boolean(order.secondDelivered || duoSlotHit === 2),
  ]
  if (nextFirst && nextSecond) {
    return false
  }
  const s = ctx.refs.simRef.current
  const gPos = ctx.config.mapLayout.tables[order.tableId]?.ghostPos ?? [0, 0, 0]
  const tea = duoSlotHit === 2 && order.secondTeaType ? order.secondTeaType : order.teaType
  const payoff = scoreOrder(ctx, order, [false, matchedBlessed, true])
  s.shardsEarned += payoff.shards
  const patience = Math.min(order.maxPatience, order.patience + order.maxPatience * 0.38)
  ctx.refs.ordersRef.current = ctx.refs.ordersRef.current.map((o) =>
    o.id === order.id
      ? { ...o, firstDelivered: nextFirst, secondDelivered: nextSecond, patience }
      : o,
  )
  ctx.patch({ orders: ctx.refs.ordersRef.current })
  addScore(ctx, payoff.points)
  spawnServedCup(ctx, order.tableId, tea, matchedBlessed)
  gameAudio.playServeChime(Math.max(1, s.streak))
  haptics.trigger('serve')
  spawnSparks(ctx, [gPos[0], 1.15, gPos[2]], TEA_META[tea].color, 16)
  spawnPopup(
    ctx,
    [gPos[0], 2.0, gPos[2]],
    `Course 1/2 ${formatSignedNumber(payoff.points)}`,
    'teal',
  )
  return true
}

function playServePayoffEffects(
  ctx: SceneActionContext,
  order: ActiveGhostOrder,
  matchedItem: TrayItem,
  opts: { gPos: Position3D; points: number; justIgnitedFever: boolean },
): void {
  const { gPos, points, justIgnitedFever } = opts
  const s = ctx.refs.simRef.current
  if (matchedItem.kind === 'keepsake') {
    gameAudio.playKeepsakeAscend()
    haptics.trigger('keepsakeReunite')
    kickCamera(s, 0.2, 0.2)
    spawnSparks(ctx, [gPos[0], 1.25, gPos[2]], '#f59e0b', 28)
    spawnPopup(ctx, [gPos[0], 2.1, gPos[2]], `Reunited ${formatSignedNumber(points)}`, 'gold')
    ctx.callbacks.onContractEvent('reunite_keepsakes', order.archetype, s.streak)
    return
  }

  const [isBlessed, isDuo] = [order.orderKind === 'blessed', order.orderKind === 'duo']
  spawnServedCup(ctx, order.tableId, matchedItem.tea, Boolean(matchedItem.blessed))
  if (isBlessed) {
    gameAudio.playKeepsakeAscend()
  } else {
    gameAudio.playServeChime(s.streak)
  }
  if (!justIgnitedFever) {
    haptics.triggerServe(s.streak + (isBlessed || isDuo ? 1 : 0))
  }
  kickCamera(s, 0.12, 0.14)
  spawnSparks(
    ctx,
    [gPos[0], 1.15, gPos[2]],
    isBlessed ? '#fde047' : TEA_META[matchedItem.tea].color,
    24,
  )
  const signed = formatSignedNumber(points)
  let label = s.streak >= 2 ? `${formatMultiplier(s.streak)} ${signed}` : signed
  let tone: WorldPopup['tone'] = 'teal'
  if (justIgnitedFever) {
    ;[label, tone] = [`Fever ${signed}`, 'emerald']
    setToast(s, 'Moonbell Fever · Swift Steps & Bonus Shards', 'teal')
  } else if (isBlessed) {
    ;[label, tone] = [`Blessed ${signed}`, 'gold']
  } else if (isDuo) {
    label = `Duo Complete ${signed}`
  }
  spawnPopup(ctx, [gPos[0], 2.05, gPos[2]], label, tone)
  ctx.callbacks.onContractEvent('serve_teas', order.archetype, s.streak)
  if (isBlessed) {
    ctx.callbacks.onContractEvent('bless_offerings', undefined, s.streak)
  }
  if (isDuo) {
    ctx.callbacks.onContractEvent('complete_duos', undefined, s.streak)
  }
}

function tryServeMatchingGuest(
  ctx: SceneActionContext,
  [px, pz]: readonly [number, number],
  order: ActiveGhostOrder,
): boolean {
  const s = ctx.refs.simRef.current
  const { matchIndex, duoSlotHit } = findTrayMatchForOrder(order, ctx.refs.trayRef.current)
  const matchedItem = matchIndex >= 0 ? ctx.refs.trayRef.current[matchIndex] : undefined
  const tableSlot = ctx.config.mapLayout.tables[order.tableId]
  if (!(matchedItem && tableSlot)) {
    return false
  }
  const [matchedKeepsake, matchedBlessed, gPos] = [
    matchedItem.kind === 'keepsake',
    matchedItem.kind === 'tea' && Boolean(matchedItem.blessed),
    tableSlot.ghostPos,
  ]
  commitTray(
    ctx,
    ctx.refs.trayRef.current.filter((_, idx) => idx !== matchIndex),
  )
  triggerCaretakerAnim(ctx, 'serve', 0.46)
  if (tryPartialDuoServe(ctx, order, duoSlotHit, matchedBlessed)) {
    return true
  }

  s.streak += 1
  s.bestStreak = Math.max(s.bestStreak, s.streak)
  const fever = computeFeverState(s.streak, s.feverActive, ctx.config.activeRelic)
  if (fever.justIgnited) {
    s.feverActive = true
    gameAudio.playFeverIgnite()
    haptics.trigger('fever')
    spawnSparks(ctx, [px, 1.2, pz], '#2dd4bf', 24)
  }

  const payoff = scoreOrder(ctx, order, [matchedKeepsake, matchedBlessed, false])
  const [isBlessed, isDuo] = [order.orderKind === 'blessed', order.orderKind === 'duo']
  s.served += 1
  if (matchedKeepsake) {
    s.keepsakesReunited += 1
  }
  if (isBlessed) {
    s.blessedServed += 1
  }
  if (isDuo) {
    s.duoServed += 1
  }
  s.shardsEarned += payoff.shards
  s.harmony = clampHarmony(s.harmony + payoff.harmonyHeal, s.maxHarmony)
  ctx.refs.ordersRef.current = ctx.refs.ordersRef.current.map((o) =>
    o.id === order.id ? { ...o, happyTimer: 1.15 } : o,
  )
  ctx.patch({ orders: ctx.refs.ordersRef.current })
  addScore(ctx, payoff.points)
  spawnRift(
    ctx,
    [gPos[0], 0, gPos[2]],
    matchedKeepsake || isBlessed ? '#fbbf24' : TEA_META[order.teaType].color,
    ['ascend', 1.2],
  )
  playServePayoffEffects(ctx, order, matchedItem, {
    gPos,
    points: payoff.points,
    justIgnitedFever: fever.justIgnited,
  })
  return true
}

function handleNonMatchingGuestHint(ctx: SceneActionContext, order: ActiveGhostOrder): boolean {
  const [s, tray] = [ctx.refs.simRef.current, ctx.refs.trayRef.current]
  if (
    order.orderKind === 'blessed' &&
    tray.some((it) => it.kind === 'tea' && it.tea === order.teaType && !it.blessed)
  ) {
    buzz(ctx, `Bless ${TEA_META[order.teaType].shortLabel} at the Hearth Pedestal first`)
    return true
  }
  if (order.orderKind === 'keepsake' && !tray.some((it) => it.kind === 'keepsake')) {
    if (s.bellCooldown <= 0) {
      performBellPing(ctx)
    }
    return true
  }
  if (tray.length > 0) {
    buzz(ctx, `${order.displayName} prefers ${getNeededOrderLabel(order)}`, 'rose')
    return true
  }
  return false
}

function applyChairCalmReward(
  ctx: SceneActionContext,
  calmedCount: number,
  popupPos: Position3D,
  [ptsBase, shardsBase]: readonly [number, number],
): void {
  const s = ctx.refs.simRef.current
  gameAudio.playChairSnap()
  haptics.trigger('calmProp')
  kickCamera(s, 0.18, 0.23)

  const { moonCycle, activeRelic, dailyProfile } = ctx.config
  const gale = dailyProfile.forecastName === 'Poltergeist Gale' ? 2 : 1
  const surge = s.surgeEvent === 'mischief' && s.surgeTimer > 0 ? 2 : 1
  const ward = activeRelic === 'wardAmulet' ? 1.5 : 1
  const cycle = 1 + (moonCycle - 1) * 0.2
  const pts = Math.round(
    ptsBase * calmedCount * gale * surge * ward * (s.witchingTriggered ? 2 : 1) * cycle,
  )
  const shards = Math.round(
    shardsBase *
      calmedCount *
      ward *
      dailyProfile.shardMultiplier *
      cycle *
      (s.witchingTriggered ? 1.25 : 1),
  )
  s.propsCalmed += calmedCount
  s.shardsEarned += shards
  s.harmony = clampHarmony(s.harmony + 6 * calmedCount, s.maxHarmony)
  addScore(ctx, pts)
  for (let i = 0; i < calmedCount; i++) {
    ctx.callbacks.onContractEvent('calm_props')
  }
  spawnPopup(ctx, popupPos, `Calmed ${formatSignedNumber(pts)}`, 'violet')
}

function calmChairs(
  ctx: SceneActionContext,
  match: (tableId: number, cx: number, cz: number) => boolean,
  sparkCount: number,
): number {
  let count = 0
  const nextProps = ctx.refs.propsRef.current.map((p) => {
    const tbl = p.haunted ? ctx.config.mapLayout.tables[p.tableId] : undefined
    if (!tbl) {
      return p
    }
    const [cx, cz] = [tbl.pos[0] + tbl.chairOffset[0], tbl.pos[2] + tbl.chairOffset[2]]
    if (!match(p.tableId, cx, cz)) {
      return p
    }
    count++
    ctx.refs.chairDropRef.current[p.tableId] = 1.0
    spawnSparks(ctx, [cx, 0.9, cz], '#d97706', sparkCount)
    return { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
  })
  if (count > 0) {
    ctx.refs.propsRef.current = nextProps
    ctx.patch({ propsState: nextProps })
  }
  return count
}

export function performBellPing(ctx: SceneActionContext): void {
  const s = ctx.refs.simRef.current
  if (s.bellCooldown > 0) {
    return
  }
  const clapper = ctx.config.activeRelic === 'silverClapper'
  s.bellCooldown = getConfig('bellCooldown') * (clapper ? 0.7 : 1.0)
  const { x: px, z: pz } = ctx.refs.playerPosRef.current
  ctx.refs.bellWaveRef.current = { active: true, x: px, z: pz, progress: 0 }
  gameAudio.playSpectralBell()
  haptics.trigger('bell')
  fx(ctx, ['bell', 0.56], [[px, 1.35, pz], '#2dd4bf', 18], [0.12, 0.12])

  const ks = ctx.refs.keepsakeRef.current
  if (ks.active) {
    const dur =
      (ctx.config.dailyProfile.forecastName === 'Phantom Mist' ? 20 : 14) + (clapper ? 6 : 0)
    ctx.refs.keepsakeRef.current = { ...ks, revealedTimer: dur }
    ctx.patch({ keepsake: ctx.refs.keepsakeRef.current })
    const kp = ctx.config.mapLayout.alcoves[ks.alcoveIndex]
    if (kp) {
      spawnSparks(ctx, [kp[0], kp[1] + 0.45, kp[2]], '#f59e0b', 20)
    }
    haptics.trigger('keepsakeReveal')
    setToast(s, `${KEEPSAKE_META[ks.keepsakeType].label} Revealed`)
  }

  const radius = (ctx.config.assistOnRef.current ? 8.2 : 6.6) * (clapper ? 1.35 : 1.0)
  for (const sp of ctx.refs.spillsRef.current.filter(
    (it) => Math.hypot(it.x - px, it.z - pz) <= radius + it.radius,
  )) {
    cleanseSpill(ctx, sp.id, false)
  }
  const calmed = calmChairs(ctx, (_, cx, cz) => Math.hypot(cx - px, cz - pz) <= radius, 18)
  if (calmed > 0) {
    applyChairCalmReward(ctx, calmed, [px, 1.9, pz], [90, 7])
  }
}

function tryPickupRevealedKeepsake(
  ctx: SceneActionContext,
  pos: readonly [number, number],
  reach: number,
): boolean {
  const hit = findKeepsakeHit(ctx, pos, reach)
  if (!hit) {
    return false
  }
  const kType = hit.state.keepsakeType
  const nextTray = [...ctx.refs.trayRef.current]
  const item: TrayItem = { kind: 'keepsake', keepsake: kType }
  const repIdx = Math.max(
    nextTray.findIndex((it) => it.kind === 'tea'),
    0,
  )
  if (nextTray.length < 2) {
    nextTray.push(item)
  } else {
    nextTray[repIdx] = item
  }
  ctx.refs.keepsakeRef.current = { ...hit.state, active: false, revealedTimer: 0 }
  commitTray(ctx, nextTray, { keepsake: ctx.refs.keepsakeRef.current })
  gameAudio.playKeepsakePickup()
  haptics.trigger('keepsakePickup')
  fx(ctx, ['brew', 0.4], [[hit.pos[0], 1.25, hit.pos[2]], '#f59e0b', 22])
  spawnPopup(ctx, [hit.pos[0], 1.75, hit.pos[2]], KEEPSAKE_META[kType].label, 'gold')
  return true
}

function handleBlessOrBrew(
  ctx: SceneActionContext,
  pos: readonly [number, number],
  reaches: ReturnType<typeof computeInteractionReaches>,
  altarHit: ClosestAltarHit,
) {
  const hit = findBlessHit(ctx, pos, reaches.blessReach, altarHit)
  if (hit) {
    const blessed = ctx.refs.trayRef.current.map((it, idx) =>
      idx === hit.idx && it.kind === 'tea' ? { ...it, blessed: true } : it,
    )
    commitTray(ctx, blessed)
    gameAudio.playPowerupChime()
    haptics.trigger('brew')
    const [bx, , bz] = hit.pos
    fx(ctx, ['brew', 0.45], [[bx, 1.35, bz], '#fde047', 22])
    const s = ctx.refs.simRef.current
    const soulfire = s.surgeEvent === 'soulfire' && s.surgeTimer > 0
    if (soulfire) {
      s.harmony = clampHarmony(s.harmony + 12, s.maxHarmony)
      const bonus = 100 * (s.witchingTriggered ? 2 : 1)
      addScore(ctx, bonus)
      spawnPopup(ctx, [bx, 1.9, bz], `Soulfire Blessed ${formatSignedNumber(bonus)}`, 'gold')
    } else {
      spawnPopup(ctx, [bx, 1.9, bz], 'Hearth Blessed', 'gold')
    }
    return true
  }
  return false
}

function tryBrewAtAltar(ctx: SceneActionContext, altarHit: ClosestAltarHit): boolean {
  if (!altarHit.tea) {
    return false
  }
  const nextTray = [...ctx.refs.trayRef.current]
  if (nextTray.length >= 2) {
    const teaIdx = nextTray.findIndex((it) => it.kind === 'tea')
    if (teaIdx < 0) {
      haptics.trigger('tap')
      setToast(ctx.refs.simRef.current, 'Deliver your Lost Keepsake first')
      return true
    }
    nextTray.splice(teaIdx, 1)
  }
  nextTray.push({ kind: 'tea', tea: altarHit.tea })
  commitTray(ctx, nextTray)
  const cPos = ctx.config.mapLayout.cauldrons[altarHit.tea].pos
  ctx.refs.altarPulseRef.current[altarHit.tea] = 1.0
  gameAudio.playTeaBrew(altarHit.idx)
  haptics.trigger('brew')
  fx(ctx, ['brew', 0.42], [[cPos[0], 1.78, cPos[2]], TEA_META[altarHit.tea].color, 16])
  return true
}

export function executeContextAction(ctx: SceneActionContext, usingTouch: boolean): void {
  const { x: px, z: pz } = ctx.refs.playerPosRef.current
  const pos: readonly [number, number] = [px, pz]
  const reaches = computeInteractionReaches(ctx.config.assistOnRef.current, usingTouch)
  const chair = findHauntedChairHit(ctx, pos, reaches.chairReach)
  if (chair) {
    calmChairs(ctx, (tableId) => tableId === chair.tableId, 20)
    triggerCaretakerAnim(ctx, 'calm', 0.44)
    applyChairCalmReward(ctx, 1, [chair.x, 1.85, chair.z], [100, 8])
    return
  }
  const spillHit = findSpillHit(ctx, pos, reaches.baseReach)
  if (spillHit) {
    triggerCaretakerAnim(ctx, 'calm', 0.36)
    cleanseSpill(ctx, spillHit.id, false)
    return
  }
  if (tryPickupRevealedKeepsake(ctx, pos, reaches.alcoveReach)) {
    return
  }
  const altarHit = findClosestAltar(ctx, px, pz, reaches.altarReach)
  if (handleBlessOrBrew(ctx, pos, reaches, altarHit)) {
    return
  }
  const orderHit = findClosestOrders(ctx, px, pz, reaches.ghostReach)
  const match = orderHit.closestMatchOrder
  if (
    match &&
    (!altarHit.tea || orderHit.closestMatchDist <= altarHit.dist + 0.35) &&
    tryServeMatchingGuest(ctx, pos, match)
  ) {
    return
  }
  if (tryBrewAtAltar(ctx, altarHit)) {
    return
  }
  if (orderHit.closestOrder && handleNonMatchingGuestHint(ctx, orderHit.closestOrder)) {
    return
  }
  gameAudio.playCrispClick()
  haptics.trigger('tap')
}
