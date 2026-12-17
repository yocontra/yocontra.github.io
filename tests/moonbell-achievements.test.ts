import { describe, expect, it } from 'bun:test'
import { MANOR_TROPHIES } from '../src/experiments/moonbell-manor/config/catalog.ts'
import {
  DEFAULT_BONDS,
  DEFAULT_CAREER,
  DEFAULT_UPGRADES,
} from '../src/experiments/moonbell-manor/platform/save.ts'

describe('moonbell-manor 20 achievements', () => {
  it('defines 20 unique achievements and evaluates career and bond targets cleanly', () => {
    expect(MANOR_TROPHIES).toHaveLength(20)
    expect(new Set(MANOR_TROPHIES.map((t) => t.id)).size).toBe(20)
    expect(
      MANOR_TROPHIES.filter((t) => t.check(DEFAULT_CAREER, DEFAULT_UPGRADES, 1, DEFAULT_BONDS)),
    ).toHaveLength(0)

    const maxedCareer = {
      ...DEFAULT_CAREER,
      totalServed: 100,
      totalBlessed: 15,
      totalDuos: 12,
      totalKeepsakes: 12,
      totalCalmed: 25,
      totalCleansed: 4,
      bestStreak: 10,
      threeStarShifts: 2,
      xp: 1200,
    }
    const maxedUpgrades = { copperKettle: 3, gramophone: 3, spiritCat: 3, chandelier: 3 }
    const maxedBonds = { ...DEFAULT_BONDS, gentleman: 3, countess: 3, sailor: 3 }
    expect(
      MANOR_TROPHIES.filter((t) => t.check(maxedCareer, maxedUpgrades, 2, maxedBonds)),
    ).toHaveLength(20)
  })
})
