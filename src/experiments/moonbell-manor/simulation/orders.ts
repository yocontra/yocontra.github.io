import {
  GHOST_CATALOG,
  KEEPSAKE_META,
  STANDARD_GHOST_ARCHETYPES,
  TEA_KEYS,
  TEA_META,
} from '../config/catalog.ts'
import { getConfig } from '../config/rules.ts'
import type {
  ActiveGhostOrder,
  DailyHauntProfile,
  GhostArchetypeId,
  GhostOrderKind,
  RelicId,
  TeaType,
  TrayItem,
} from '../types.ts'
import { getShiftConfig } from './shiftState.ts'

/** Matches any item on the 2-slot tray against a patron's order. */
export function findTrayMatchForOrder(
  order: ActiveGhostOrder,
  tray: readonly TrayItem[],
): { matchIndex: number; duoSlotHit: 0 | 1 | 2 } {
  if (order.orderKind === 'duo') {
    const slots = [
      !order.firstDelivered && order.teaType,
      !order.secondDelivered && order.secondTeaType,
    ] as const
    for (let s = 0; s < 2; s++) {
      const want = slots[s]
      const idx = want ? tray.findIndex((it) => it.kind === 'tea' && it.tea === want) : -1
      if (idx >= 0) {
        return { matchIndex: idx, duoSlotHit: (s + 1) as 1 | 2 }
      }
    }
    return { matchIndex: -1, duoSlotHit: 0 }
  }
  const matchIndex = tray.findIndex((it) =>
    order.orderKind === 'keepsake'
      ? it.kind === 'keepsake' && it.keepsake === order.keepsakeType
      : it.kind === 'tea' &&
        it.tea === order.teaType &&
        (order.orderKind !== 'blessed' || Boolean(it.blessed)),
  )
  return { matchIndex, duoSlotHit: 0 }
}

function countActiveNeededTeas(
  orders: readonly ActiveGhostOrder[],
  blessedOnly: boolean,
): Record<TeaType, number> {
  const needed: Record<TeaType, number> = { amber: 0, moonmint: 0, starberry: 0 }
  for (const o of orders) {
    if (o.happyTimer > 0 || o.departTimer > 0) {
      continue
    }
    if (o.orderKind === 'blessed' || (!blessedOnly && o.orderKind === 'tea')) {
      needed[o.teaType] += 1
    } else if (!blessedOnly && o.orderKind === 'duo') {
      needed[o.teaType] += o.firstDelivered ? 0 : 1
      if (!o.secondDelivered && o.secondTeaType) {
        needed[o.secondTeaType] += 1
      }
    }
  }
  return needed
}

/** Reserve plain tea for unmet blessed orders before blessing a spare offering. */
export function findBlessableTrayIndex(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
  requestedOnly = false,
): number {
  const needed = countActiveNeededTeas(orders, true)
  for (const it of tray) {
    if (it.kind === 'tea' && it.blessed) {
      needed[it.tea] -= 1
    }
  }
  const requested = tray.findIndex((it) => it.kind === 'tea' && !it.blessed && needed[it.tea] > 0)
  if (requestedOnly || requested >= 0) {
    return requested
  }
  return tray.findIndex((it) => it.kind === 'tea' && !it.blessed)
}

/** Computes which altars are currently helpful to conjure from. */
export function computeNeededTeaMap(
  tray: readonly TrayItem[],
  orders: readonly ActiveGhostOrder[],
): Record<TeaType, boolean> {
  const needed = countActiveNeededTeas(orders, false)
  for (const it of tray) {
    if (it.kind === 'tea') {
      needed[it.tea] -= 1
    }
  }
  return { amber: needed.amber > 0, moonmint: needed.moonmint > 0, starberry: needed.starberry > 0 }
}

const MULTI_STEP_BUFFER: Record<GhostOrderKind, number> = {
  tea: 1.0,
  blessed: 1.32,
  duo: 1.38,
  keepsake: 1.35,
}
const RIFT_ARCHETYPES = new Set<GhostArchetypeId>([
  'countess',
  'bookworm',
  'botanist',
  'musician',
  'vip',
])
const pickOne = <T>(arr: readonly T[], rng: () => number) => arr[Math.floor(rng() * arr.length)]

function pickOrderKind(
  roll: number,
  shift: number,
  moonCycle: number,
  canKeepsake: boolean,
): GhostOrderKind {
  const cfg = getShiftConfig(shift)
  const boost = Math.min(0.14, (moonCycle - 1) * 0.05)
  if (canKeepsake && roll < cfg.keepsakeChance) {
    return 'keepsake'
  }
  if (roll < cfg.keepsakeChance + cfg.blessedChance + boost) {
    return 'blessed'
  }
  if (
    (cfg.duoChance > 0 || moonCycle >= 2) &&
    roll < cfg.keepsakeChance + cfg.blessedChance + cfg.duoChance + boost * 1.5
  ) {
    return 'duo'
  }
  return 'tea'
}

/** Pure factory creating a new seated ghost guest and their Moonbell Manor order. */
export function createGhostOrder(p: {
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
}): ActiveGhostOrder {
  const rng = p.rng ?? Math.random
  const shiftCfg = getShiftConfig(p.shift)
  const seated = new Set(p.seatedArchetypes ?? [])
  const fresh = STANDARD_GHOST_ARCHETYPES.filter((a) => !seated.has(a))
  const archetype: GhostArchetypeId = p.forceVip
    ? 'vip'
    : (pickOne(fresh.length > 0 ? fresh : STANDARD_GHOST_ARCHETYPES, rng) ?? 'gentleman')
  const meta = GHOST_CATALOG[archetype]
  const orderKind = pickOrderKind(
    rng(),
    p.shift,
    p.moonCycle,
    !(p.keepsakeActive || p.holdingKeepsake),
  )
  const isVip = archetype === 'vip'
  let teaType = isVip ? p.dailyProfile.vipFavoriteTea : meta.favoriteTea
  if (!isVip && rng() >= 0.72) {
    teaType = pickOne(TEA_KEYS, rng) ?? 'amber'
  }
  const secondTeaType =
    orderKind === 'duo'
      ? pickOne(
          TEA_KEYS.filter((t) => t !== teaType),
          rng,
        )
      : undefined
  const basePatience =
    getConfig('guestPatienceBase') *
    shiftCfg.patienceScale *
    Math.max(0.76, 1 - (p.moonCycle - 1) * 0.06) *
    MULTI_STEP_BUFFER[orderKind] *
    (p.dailyProfile.forecastName === 'Eerie Stillness' ? 1.15 : 1) *
    (p.assistOn ? 1.2 : 1)

  return {
    id: p.id,
    tableId: p.tableId,
    archetype,
    displayName: isVip ? p.dailyProfile.vipName : meta.name,
    bodyColor: isVip ? p.dailyProfile.vipColor : meta.bodyColor,
    accentColor: isVip ? p.dailyProfile.vipAccent : meta.accentColor,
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
    entranceStyle: RIFT_ARCHETYPES.has(archetype) ? 'rift' : 'doorway',
    hauntTriggered: false,
  }
}

/** Pure evaluator for Moonbell Fever activation, ignition edge, movement boost, and shard bonus. */
export function computeFeverState(streak: number, wasActive: boolean, activeRelic: RelicId) {
  const isSiphon = activeRelic === 'soulSiphon'
  const threshold = isSiphon ? 2 : 3
  const active = streak >= threshold
  const [actSpeed, actShards] = isSiphon ? [1.2, 4] : [1.15, 2]
  return {
    threshold,
    active,
    justIgnited: active && !wasActive,
    speedMultiplier: active ? actSpeed : 1.0,
    bonusShards: active ? actShards : 0,
  }
}

const KIND_POINTS_MULT: Record<GhostOrderKind, number> = {
  tea: 1.0,
  blessed: 2.0,
  duo: 1.5,
  keepsake: 1.0,
}
const KIND_SHARDS: Record<GhostOrderKind, number> = { tea: 10, blessed: 18, duo: 15, keepsake: 10 }

/** Pure payoff calculator for partial Duo courses and completed patron orders. */
export function computeServeScore(p: {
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
}): { readonly points: number; readonly shards: number; readonly harmonyHeal: number } {
  const coilScore = 1 + p.copperKettleLevel * 0.08
  const coilShard = 1 + p.copperKettleLevel * 0.12
  const cycleMult = 1 + (p.moonCycle - 1) * 0.2
  const witchMult = p.witchingHour ? 2 : 1
  const ledgerMult = p.activeRelic === 'gildedLedger' ? 1.25 : 1

  if (p.partialDuo) {
    return {
      points: Math.round(getConfig('scorePerServe') * 0.7 * coilScore * cycleMult * witchMult),
      shards: Math.round(5 * coilShard * ledgerMult * p.dailyShardMultiplier * cycleMult),
      harmonyHeal: 0,
    }
  }

  const tipMult = GHOST_CATALOG[p.archetype].tipMultiplier
  const streakMult = Math.min(2.25, 1 + Math.max(0, p.streak - 1) * 0.25)
  const isBlessed = p.orderKind === 'blessed'
  let kindMult = KIND_POINTS_MULT[p.orderKind]
  if (p.matchedKeepsake) {
    kindMult = 2.5
  } else if (p.orderKind === 'tea' && p.matchedBlessed) {
    kindMult = 1.35
  }
  const rushMult = p.phantomRushActive ? 1.5 : 1
  const forecastMult = isBlessed && p.dailyForecastName === 'Sacred Hearthlight' ? 1.3 : 1
  const points = Math.round(
    getConfig('scorePerServe') *
      kindMult *
      tipMult *
      coilScore *
      streakMult *
      witchMult *
      rushMult *
      forecastMult *
      cycleMult,
  )
  const baseShards = p.matchedKeepsake ? 24 : KIND_SHARDS[p.orderKind]
  const tongs = isBlessed && p.activeRelic === 'hearthTongs'
  const siphonBonus = p.activeRelic === 'soulSiphon' ? 4 : 2
  const feverBonus = p.feverActive ? siphonBonus : 0
  const shards = Math.round(
    (baseShards + feverBonus) *
      tipMult *
      p.dailyShardMultiplier *
      coilShard *
      ledgerMult *
      (tongs ? 1.4 : 1) *
      cycleMult *
      (p.witchingHour ? 1.25 : 1),
  )
  let baseHeal = isBlessed || p.orderKind === 'duo' ? 12 : 8
  if (p.matchedKeepsake) {
    baseHeal = 15
  }
  return { points, shards, harmonyHeal: baseHeal + (tongs ? 10 : 0) }
}

export function getNeededOrderLabel(o: ActiveGhostOrder): string {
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
