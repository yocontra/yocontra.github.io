import { describe, expect, it } from 'bun:test'
import {
  AWAY_GEMS,
  endOffer,
  getHelpHealth,
  HELP_COINS,
  noteLoss,
  noteRun,
  noteVisit,
  noteWin,
} from '../src/experiments/spirit-siege/platform/offers.ts'
import { refreshRewards } from '../src/experiments/spirit-siege/platform/rewards.ts'
import {
  type SpiritSiegeMetaSave,
  spiritSiegeSaveStore,
} from '../src/experiments/spirit-siege/platform/save.ts'
import { getRunResources } from '../src/experiments/spirit-siege/platform/useSpiritSiegeActions.ts'

const DAY = Date.UTC(2026, 9, 5)
const dateKey = (day: number): string => new Date(DAY + day * 86_400_000).toISOString().slice(0, 10)

/** The save on its title screen, `day` days after the first. */
const visit = (meta: SpiritSiegeMetaSave, day: number): SpiritSiegeMetaSave =>
  noteVisit(refreshRewards(meta, dateKey(day)), dateKey(day))

const newPlayer = (): SpiritSiegeMetaSave =>
  visit({ ...spiritSiegeSaveStore.load().meta, rewardDay: '' }, 0)
const winner = (): SpiritSiegeMetaSave => noteWin({ ...newPlayer(), houseStars: { 1: 2 } })
const loseTwice = (meta: SpiritSiegeMetaSave): SpiritSiegeMetaSave =>
  noteLoss(noteLoss(meta, 2, false), 2, false)

describe('spirit-siege offers for a player who may leave', () => {
  it('offers help after two losses in a row on one estate, and never gems', () => {
    const start = winner()
    expect(noteLoss(start, 2, false).offer).toBeNull()
    const stuck = loseTwice(start)
    expect([stuck.offer, stuck.offerLevel]).toEqual(['stuck', 2])
    let used = endOffer(stuck)
    for (let i = 0; i < 20; i++) {
      used = noteLoss(used, 2, false)
      expect(used.offer).toBeNull()
    }
    expect(used.starGems).toBe(start.starGems)
  })

  it('gives no signal for a normal player', () => {
    let meta = noteWin(noteLoss(winner(), 2, false))
    meta = noteLoss(noteLoss(noteLoss(meta, 2, false), 3, false), 2, false)
    // The second loss of a continued run is the same loss.
    meta = noteLoss(meta, 2, true)
    expect([meta.offer, meta.lossStreak]).toEqual([null, 1])
    // A quit after the first win is not a bounce, and a long weekend is not days away.
    meta = noteRun(meta, 2)
    for (const day of [0, 1, 1, 2, 5]) {
      meta = visit(meta, day)
      expect(meta.offer).toBeNull()
    }
  })

  it('offers help at the title after a run left before the first win', () => {
    const left = visit(noteRun(newPlayer(), 1), 0)
    expect([left.offer, left.offerLevel, left.openRun]).toEqual(['bounce', 1, 0])
    // The card stays for the day.
    expect(visit(left, 0).offer).toBe('bounce')
    // A finished run is not a bounce.
    expect(visit(noteLoss(noteRun(newPlayer(), 1), 1, false), 0).offer).toBeNull()
  })

  it('gives one gift after three full days away, with the next estate as the goal', () => {
    const start = winner()
    expect(visit(start, 3).offer).toBeNull()
    const back = visit(start, 4)
    expect([back.offer, back.offerLevel]).toEqual(['away', 2])
    const paid = endOffer(back)
    expect(paid.starGems).toBe(start.starGems + AWAY_GEMS)
    expect(endOffer(paid).starGems).toBe(paid.starGems)
    expect(visit(visit(paid, 4), 5).offer).toBeNull()
  })

  it('makes one offer a day in total', () => {
    const paid = endOffer(visit(winner(), 4))
    expect(loseTwice(paid).offer).toBeNull()
    const nextDay = loseTwice(visit(paid, 5))
    expect(nextDay.offer).toBe('stuck')
    expect(refreshRewards(nextDay, dateKey(6)).offer).toBeNull()
  })

  it('gives nothing for a clock that moves back', () => {
    const paid = endOffer(visit(winner(), 4))
    const back = visit(paid, -30)
    expect(back.offer).toBeNull()
    expect(loseTwice(back).offer).toBeNull()
    expect(visit(visit(back, 4), 5).offer).toBeNull()
  })

  it('does not take a save from an older version for days away', () => {
    const old = visit({ ...winner(), lastDay: '' }, 90)
    expect(old.offer).toBeNull()
    expect(visit(old, 94).offer).toBe('away')
  })

  it('gives the same help on each difficulty', () => {
    for (const difficulty of ['normal', 'hard', 'nightmare'] as const) {
      const run = {
        level: 2,
        difficulty,
        homeUpgrades: { porch_lamps: 0, sturdy_roof: 0, bright_windows: 0, lucky_bells: 0 },
        assistOn: false,
        dailyTwist: 'none',
      } as const
      const [plain, helped] = [getRunResources(run), getRunResources({ ...run, isHelped: true })]
      expect(helped.initialCoins - plain.initialCoins).toBe(HELP_COINS)
      expect(helped.initialMaxHp).toBe(plain.initialMaxHp + getHelpHealth(plain.initialMaxHp))
    }
  })
})
