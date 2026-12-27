/**
 * Signs that a player is about to leave, and one honest offer for each. The
 * same rules as `game/logic/src/care.rs` in the app. Nothing here interrupts
 * play: the note is on the title or on the card of a lost shift.
 */
export type CareOffer = 'none' | 'stuck' | 'bounce' | 'away'

/** Losses in a row on one night before the guests get more patient. */
const STUCK_LOSSES = 2
/** Days without a visit before a returning player gets a gift. */
const AWAY_DAYS = 3
export const WELCOME_GIFT = 40
/** The guests of a helped shift wait this much longer. */
export const CARE_PATIENCE = 1.5

export interface Care {
  /** There was a win, or this is an older save with progress. */
  readonly won: boolean
  /** A shift started, and there was never a win. */
  readonly trying: boolean
  readonly lostLevel: number
  readonly losses: number
  /** The latest day that the game was open, and the latest day of an offer. */
  readonly seenDay: number
  readonly offerDay: number
  /** Waits for the next shift. */
  readonly offer: CareOffer
}

export const NO_CARE: Care = {
  won: false,
  trying: false,
  lostLevel: 0,
  losses: 0,
  seenDay: 0,
  offerDay: 0,
  offer: 'none',
}

/** One offer each day. A clock that moves back does not give a day again. */
const offerCare = (care: Care, offer: CareOffer, day: number): Care =>
  care.offer !== 'none' || day <= care.offerDay ? care : { ...care, offer, offerDay: day }

export function visit(care: Care, day: number): Care {
  const seen = { ...care, seenDay: Math.max(care.seenDay, day) }
  if (!care.won) {
    return care.trying ? offerCare(seen, 'bounce', day) : seen
  }
  return care.seenDay > 0 && day - care.seenDay >= AWAY_DAYS ? offerCare(seen, 'away', day) : seen
}

export const beginShift = (care: Care): Care => ({ ...care, trying: !care.won, offer: 'none' })

export const giveUpShift = (care: Care, day: number): Care =>
  care.won ? care : offerCare(care, 'bounce', day)

export function loseShift(care: Care, level: number, day: number): Care {
  const losses = care.lostLevel === level ? care.losses + 1 : 1
  const next = { ...care, lostLevel: level, losses }
  return losses >= STUCK_LOSSES ? offerCare(next, 'stuck', day) : next
}

export const winShift = (care: Care): Care => ({
  ...care,
  won: true,
  trying: false,
  losses: 0,
  offer: 'none',
})

export const helpsGuests = (offer: CareOffer): boolean => offer === 'stuck' || offer === 'bounce'

export function careNote(offer: CareOffer): string {
  if (offer === 'none') {
    return ''
  }
  return offer === 'away'
    ? `Welcome back! The manor kept ${WELCOME_GIFT} Moon Shards for you.`
    : 'Your guests wait 50% longer on your next try.'
}
