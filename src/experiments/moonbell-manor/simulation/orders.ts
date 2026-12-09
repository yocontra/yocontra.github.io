import { GHOST_CATALOG, STANDARD_GHOST_ARCHETYPES, TEA_KEYS } from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import type {
  ActiveGhostOrder,
  DailyHauntProfile,
  GhostArchetypeId,
  GhostEntranceStyle,
  GhostOrderKind,
  RelicId,
  TeaType,
  TrayItem,
} from '../types.ts'
import { getShiftConfig } from './shiftState.ts'

export interface TrayOrderMatch {
  matchIndex: number
  duoSlotHit: 0 | 1 | 2
}

/**
 * Single source of truth for matching any item on the Caretaker's 2-slot tray
 * against a patron's order (Standard, Hearth-Blessed, Two-Course Duo, or Keepsake).
 */
export function findTrayMatchForOrder(
  order: ActiveGhostOrder,
  tray: readonly TrayItem[],
): TrayOrderMatch {
  if (order.orderKind === 'tea') {
    const matchIndex = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.teaType)
    return { matchIndex, duoSlotHit: 0 }
  }
  if (order.orderKind === 'blessed') {
    const matchIndex = tray.findIndex(
      (it) => it.kind === 'tea' && it.tea === order.teaType && Boolean(it.blessed),
    )
    return { matchIndex, duoSlotHit: 0 }
  }
  if (order.orderKind === 'duo') {
    if (!order.firstDelivered) {
      const i1 = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.teaType)
      if (i1 >= 0) {
        return { matchIndex: i1, duoSlotHit: 1 }
      }
    }
    if (!order.secondDelivered && order.secondTeaType) {
      const i2 = tray.findIndex((it) => it.kind === 'tea' && it.tea === order.secondTeaType)
      if (i2 >= 0) {
        return { matchIndex: i2, duoSlotHit: 2 }
      }
    }
    return { matchIndex: -1, duoSlotHit: 0 }
  }
  const matchIndex = tray.findIndex(
    (it) => it.kind === 'keepsake' && it.keepsake === order.keepsakeType,
  )
  return { matchIndex, duoSlotHit: 0 }
}

/**
 * Returns the tray index of an unblessed Spirit Offering ONLY when an active
 * patron currently has an unfulfilled Hearth-Blessed request for that exact offering
 * (accounting for any already-blessed copies already on the Caretaker's tray).
 * Returns -1 whenever nobody needs a blessed item or nothing held matches one.
 */
export function findBlessableTrayIndex(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
): number {
  const needed: Record<TeaType, number> = { amber: 0, moonmint: 0, starberry: 0 }
  for (const o of orders) {
    if (o.happyTimer > 0 || o.departTimer > 0 || o.orderKind !== 'blessed') {
      continue
    }
    needed[o.teaType] += 1
  }
  if (needed.amber === 0 && needed.moonmint === 0 && needed.starberry === 0) {
    return -1
  }
  for (const it of tray) {
    if (it.kind === 'tea' && it.blessed) {
      needed[it.tea] -= 1
    }
  }
  for (const [idx, it] of tray.entries()) {
    if (it.kind === 'tea' && !it.blessed && needed[it.tea] > 0) {
      return idx
    }
  }
  return -1
}

/**
 * Computes which Spirit Offering altars are currently helpful to conjure from:
 * true ONLY for offerings requested by active patrons that are not already
 * satisfied by matching offerings on the Caretaker's tray.
 */
export function computeNeededTeaMap(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
): Record<TeaType, boolean> {
  const needed: Record<TeaType, number> = { amber: 0, moonmint: 0, starberry: 0 }
  for (const o of orders) {
    if (o.happyTimer > 0 || o.departTimer > 0) {
      continue
    }
    if (o.orderKind === 'tea' || o.orderKind === 'blessed') {
      needed[o.teaType] += 1
    } else if (o.orderKind === 'duo') {
      if (!o.firstDelivered) {
        needed[o.teaType] += 1
      }
      if (!o.secondDelivered && o.secondTeaType) {
        needed[o.secondTeaType] += 1
      }
    }
  }
  for (const it of tray) {
    if (it.kind === 'tea') {
      needed[it.tea] -= 1
    }
  }
  return {
    amber: needed.amber > 0,
    moonmint: needed.moonmint > 0,
    starberry: needed.starberry > 0,
  }
}

export interface CreateGhostOrderParams {
  readonly id: number
  readonly tableId: number
  readonly shift: number
  readonly moonCycle: number
  readonly dailyProfile: Pick<
    DailyHauntProfile,
    'vipName' | 'vipColor' | 'vipAccent' | 'vipFavoriteTea' | 'forecastName'
  >
  readonly seatedArchetypes?: readonly GhostArchetypeId[]
  readonly keepsakeActive?: boolean
  readonly holdingKeepsake?: boolean
  readonly forceVip?: boolean
  readonly assistOn?: boolean
  readonly rng?: () => number
}

function pickGhostArchetype(
  seatedArchetypes: readonly GhostArchetypeId[],
  forceVip: boolean,
  rng: () => number,
): GhostArchetypeId {
  if (forceVip) {
    return 'vip'
  }
  const seated = new Set(seatedArchetypes)
  const freshPool = STANDARD_GHOST_ARCHETYPES.filter((a) => !seated.has(a))
  const pickPool = freshPool.length > 0 ? freshPool : STANDARD_GHOST_ARCHETYPES
  return pickPool[Math.floor(rng() * pickPool.length)] ?? 'gentleman'
}

function pickOrderKind(
  roll: number,
  shift: number,
  moonCycle: number,
  canSpawnKeepsake: boolean,
): GhostOrderKind {
  const shiftCfg = getShiftConfig(shift)
  const cycleBoost = Math.min(0.14, (moonCycle - 1) * 0.05)
  if (canSpawnKeepsake && roll < shiftCfg.keepsakeChance) {
    return 'keepsake'
  }
  if (roll < shiftCfg.keepsakeChance + shiftCfg.blessedChance + cycleBoost) {
    return 'blessed'
  }
  if (
    (shiftCfg.duoChance > 0 || moonCycle >= 2) &&
    roll < shiftCfg.keepsakeChance + shiftCfg.blessedChance + shiftCfg.duoChance + cycleBoost * 1.5
  ) {
    return 'duo'
  }
  return 'tea'
}

function getMultiStepBuffer(orderKind: GhostOrderKind): number {
  if (orderKind === 'keepsake') {
    return 1.35
  }
  if (orderKind === 'blessed') {
    return 1.32
  }
  if (orderKind === 'duo') {
    return 1.38
  }
  return 1.0
}

function getEntranceStyle(archetype: GhostArchetypeId): GhostEntranceStyle {
  return archetype === 'countess' ||
    archetype === 'bookworm' ||
    archetype === 'botanist' ||
    archetype === 'musician' ||
    archetype === 'vip'
    ? 'rift'
    : 'doorway'
}

/** Pure factory creating a new seated ghost guest and their Moonbell Manor order. */
export function createGhostOrder(params: CreateGhostOrderParams): ActiveGhostOrder {
  const rng = params.rng ?? Math.random
  const shiftCfg = getShiftConfig(params.shift)
  const archetype = pickGhostArchetype(params.seatedArchetypes ?? [], Boolean(params.forceVip), rng)
  const meta = GHOST_CATALOG[archetype]
  const canSpawnKeepsake = !(params.keepsakeActive || params.holdingKeepsake)
  const orderKind = pickOrderKind(rng(), params.shift, params.moonCycle, canSpawnKeepsake)

  let teaType: TeaType
  if (archetype === 'vip') {
    teaType = params.dailyProfile.vipFavoriteTea
  } else if (rng() < 0.72) {
    teaType = meta.favoriteTea
  } else {
    teaType = TEA_KEYS[Math.floor(rng() * TEA_KEYS.length)] ?? 'amber'
  }

  const altTeas = TEA_KEYS.filter((t) => t !== teaType)
  const secondTeaType =
    orderKind === 'duo' ? altTeas[Math.floor(rng() * altTeas.length)] : undefined

  const cyclePatienceScale = Math.max(0.76, 1 - (params.moonCycle - 1) * 0.06)
  const forecastScale = params.dailyProfile.forecastName === 'Eerie Stillness' ? 1.15 : 1.0
  const assistScale = params.assistOn ? 1.2 : 1.0
  const basePatience =
    getConfig('guestPatienceBase') *
    shiftCfg.patienceScale *
    cyclePatienceScale *
    getMultiStepBuffer(orderKind) *
    forecastScale *
    assistScale

  return {
    id: params.id,
    tableId: params.tableId,
    archetype,
    displayName: archetype === 'vip' ? params.dailyProfile.vipName : meta.name,
    bodyColor: archetype === 'vip' ? params.dailyProfile.vipColor : meta.bodyColor,
    accentColor: archetype === 'vip' ? params.dailyProfile.vipAccent : meta.accentColor,
    orderKind,
    teaType,
    ...(secondTeaType ? { secondTeaType } : {}),
    firstDelivered: false,
    secondDelivered: false,
    keepsakeType: meta.keepsake,
    patience: basePatience,
    maxPatience: basePatience,
    happyTimer: 0,
    departTimer: 0,
    spawnAnim: 0.001,
    entranceStyle: getEntranceStyle(archetype),
    hauntTriggered: false,
  }
}

export interface FeverState {
  readonly threshold: number
  readonly active: boolean
  readonly justIgnited: boolean
  readonly speedMultiplier: number
  readonly bonusShards: number
}

/** Pure evaluator for Moonbell Fever activation, ignition edge, movement boost, and shard bonus. */
export function computeFeverState(
  streak: number,
  wasActive: boolean,
  activeRelic: RelicId,
): FeverState {
  const threshold = activeRelic === 'soulSiphon' ? 2 : 3
  const active = streak >= threshold
  const justIgnited = active && !wasActive
  let speedMultiplier = 1.0
  if (active) {
    speedMultiplier = activeRelic === 'soulSiphon' ? 1.2 : 1.15
  }
  let bonusShards = 0
  if (active) {
    bonusShards = activeRelic === 'soulSiphon' ? 4 : 2
  }
  return { threshold, active, justIgnited, speedMultiplier, bonusShards }
}

export interface ComputeServeScoreParams {
  readonly orderKind: GhostOrderKind
  readonly archetype: GhostArchetypeId
  readonly matchedKeepsake: boolean
  readonly matchedBlessed: boolean
  readonly partialDuo?: boolean
  readonly streak: number
  readonly feverActive: boolean
  readonly copperKettleLevel: number
  readonly moonCycle: number
  readonly activeRelic: RelicId
  readonly dailyForecastName: string
  readonly dailyShardMultiplier: number
  readonly witchingHour: boolean
  readonly phantomRushActive: boolean
}

export interface ServeScoreResult {
  readonly points: number
  readonly shards: number
  readonly harmonyHeal: number
}

function getOrderBasePoints(
  orderKind: GhostOrderKind,
  matchedKeepsake: boolean,
  matchedBlessed: boolean,
): number {
  const base = getConfig('scorePerServe')
  if (matchedKeepsake) {
    return base * 2.5
  }
  if (orderKind === 'blessed') {
    return base * 2.0
  }
  if (orderKind === 'duo') {
    return base * 1.5
  }
  return base * (matchedBlessed ? 1.35 : 1.0)
}

function getOrderBaseShards(orderKind: GhostOrderKind, matchedKeepsake: boolean): number {
  if (matchedKeepsake) {
    return 24
  }
  if (orderKind === 'blessed') {
    return 18
  }
  if (orderKind === 'duo') {
    return 15
  }
  return 10
}

function getOrderHarmonyHeal(
  orderKind: GhostOrderKind,
  matchedKeepsake: boolean,
  activeRelic: RelicId,
): number {
  let heal = 8
  if (matchedKeepsake) {
    heal = 15
  } else if (orderKind === 'blessed' || orderKind === 'duo') {
    heal = 12
  }
  if (orderKind === 'blessed' && activeRelic === 'hearthTongs') {
    heal += 10
  }
  return heal
}

/** Pure payoff calculator for partial Duo courses and completed patron orders. */
export function computeServeScore(params: ComputeServeScoreParams): ServeScoreResult {
  const coilScoreMult = 1 + params.copperKettleLevel * 0.08
  const coilShardMult = 1 + params.copperKettleLevel * 0.12
  const cycleMult = 1 + (params.moonCycle - 1) * 0.2
  const witchMult = params.witchingHour ? 2 : 1
  const ledgerMult = params.activeRelic === 'gildedLedger' ? 1.25 : 1

  if (params.partialDuo) {
    return {
      points: Math.round(getConfig('scorePerServe') * 0.7 * coilScoreMult * cycleMult * witchMult),
      shards: Math.round(5 * coilShardMult * ledgerMult * params.dailyShardMultiplier * cycleMult),
      harmonyHeal: 0,
    }
  }

  const ghostMeta = GHOST_CATALOG[params.archetype]
  const streakMult = Math.min(2.25, 1 + Math.max(0, params.streak - 1) * 0.25)
  const surgeMult = params.phantomRushActive ? 1.5 : 1
  const isBlessedOrder = params.orderKind === 'blessed'
  const blessForecastMult =
    isBlessedOrder && params.dailyForecastName === 'Sacred Hearthlight' ? 1.3 : 1

  const basePts = getOrderBasePoints(
    params.orderKind,
    params.matchedKeepsake,
    params.matchedBlessed,
  )
  const points = Math.round(
    basePts *
      ghostMeta.tipMultiplier *
      coilScoreMult *
      streakMult *
      witchMult *
      surgeMult *
      blessForecastMult *
      cycleMult,
  )

  const baseShards = getOrderBaseShards(params.orderKind, params.matchedKeepsake)
  const tongsMult = isBlessedOrder && params.activeRelic === 'hearthTongs' ? 1.4 : 1
  const relicShardMult = ledgerMult * tongsMult
  let feverBonusShards = 0
  if (params.feverActive) {
    feverBonusShards = params.activeRelic === 'soulSiphon' ? 4 : 2
  }

  const shards = Math.round(
    (baseShards + feverBonusShards) *
      ghostMeta.tipMultiplier *
      params.dailyShardMultiplier *
      coilShardMult *
      relicShardMult *
      cycleMult *
      (params.witchingHour ? 1.25 : 1),
  )

  return {
    points,
    shards,
    harmonyHeal: getOrderHarmonyHeal(params.orderKind, params.matchedKeepsake, params.activeRelic),
  }
}
