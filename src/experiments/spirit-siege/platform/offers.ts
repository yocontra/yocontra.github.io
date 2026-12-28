import { getTodayDateKey } from '../../shared/utils/random.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import type { SpiritSiegeMetaSave } from './save.ts'

/**
 * A small offer for a player who may be about to leave. Only saved facts decide, so the rule needs
 * no server. The names, values and rules match `offers.rs` in the store game.
 *
 * - stuck: help after losses in a row on one campaign estate.
 * - bounce: help after the player left a run before the first win ever.
 * - away: a gift after some days away.
 */
export type OfferKind = 'stuck' | 'bounce' | 'away'

export const OFFER_KINDS: ReadonlySet<string> = new Set<OfferKind>(['stuck', 'bounce', 'away'])
export const STUCK_LOSSES = 2
/** 3 full local days lie between the last day here and today. */
export const AWAY_DAYS = 4
/** One offer a day in total, not one of each kind. */
export const OFFER_DAILY_LIMIT = 1
/** Half of the usual starting coins: one more tower at the start. */
export const HELP_COINS = 90
/** The gems of a two-star win on an early estate. */
export const AWAY_GEMS = 25
/** A look at an estate for less than this is not a run. */
export const RUN_OPEN_SEC = 5

/** A quarter of the manor's health, so that it helps the same on each difficulty. */
export const getHelpHealth = (maxHouseHealth: number): number => Math.ceil(maxHouseHealth / 4)

const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

const hasWon = (m: SpiritSiegeMetaSave): boolean =>
  m.dailyCompletedDate !== null || Object.values(m.houseStars).some((stars) => stars > 0)

/** The first estate without a star, so that the gift points to a new goal. */
function nextEstate({ houseStars }: SpiritSiegeMetaSave): number {
  let level = 1
  while (level < TOTAL_STORY_LEVELS && (houseStars[level] ?? 0) > 0) {
    level++
  }
  return level
}

const makeOffer = (
  meta: SpiritSiegeMetaSave,
  offer: OfferKind,
  level: number,
): SpiritSiegeMetaSave =>
  meta.offersUsed < OFFER_DAILY_LIMIT
    ? {
        ...meta,
        offersUsed: meta.offersUsed + 1,
        offer,
        offerLevel: Math.max(1, Math.min(TOTAL_STORY_LEVELS, level)),
      }
    : meta

/** A campaign run is in progress. Only a player without a win can bounce. */
export const noteRun = (meta: SpiritSiegeMetaSave, level: number): SpiritSiegeMetaSave =>
  meta.openRun === level || hasWon(meta) ? meta : { ...meta, openRun: level }

/** A campaign loss. The second loss of a continued run is the same loss. */
export function noteLoss(
  meta: SpiritSiegeMetaSave,
  level: number,
  continued: boolean,
): SpiritSiegeMetaSave {
  const lossStreak = (meta.lossLevel === level ? meta.lossStreak : 0) + (continued ? 0 : 1)
  const next = { ...meta, openRun: 0, lossLevel: level, lossStreak: Math.min(99, lossStreak) }
  return !continued && lossStreak >= STUCK_LOSSES ? makeOffer(next, 'stuck', level) : next
}

/** A win ends each streak. */
export const noteWin = (meta: SpiritSiegeMetaSave): SpiritSiegeMetaSave => ({
  ...meta,
  openRun: 0,
  lossStreak: 0,
  offer: null,
})

/** The title screen opened. The save has already begun the new day, see `refreshRewards`. */
export function noteVisit(
  meta: SpiritSiegeMetaSave,
  today = getTodayDateKey(),
): SpiritSiegeMetaSave {
  const isAway = meta.lastDay !== '' && daysBetween(meta.lastDay, today) >= AWAY_DAYS
  const isLater = today > meta.lastDay
  const next = {
    ...meta,
    // A clock that moves back must not make a short break look long later.
    lastDay: isLater ? today : meta.lastDay,
    openRun: 0,
    offer: meta.offer === 'stuck' ? null : meta.offer,
  }
  if (meta.openRun > 0 && !hasWon(meta)) {
    return makeOffer(next, 'bounce', meta.openRun)
  }
  return isAway ? makeOffer(next, 'away', nextEstate(meta)) : next
}

/** Ends the offer. A gift is given even if the player only closes the card. */
export const endOffer = (meta: SpiritSiegeMetaSave): SpiritSiegeMetaSave => ({
  ...meta,
  offer: null,
  starGems: Math.min(1_000_000, meta.starGems + (meta.offer === 'away' ? AWAY_GEMS : 0)),
})
