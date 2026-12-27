import { beforeEach, describe, expect, test as it } from 'bun:test'
import {
  ACHIEVEMENT_COUNT,
  ACHIEVEMENTS,
  ALL_ACHIEVEMENTS_MASK,
  achievementMask,
  achievementProgress,
  achievementUnlocked,
  nextTrophy,
  trophiesIn,
  unlockedCount,
} from '../src/experiments/spectral-sort/config/achievements.ts'
import { LEVELS } from '../src/experiments/spectral-sort/config/levels.ts'
import {
  LEGACY_SAVE_KEY,
  migrateSaveV1,
  recordBossWin,
  recordDaily,
  recordGapShot,
  recordWin,
  recordWispCatch,
  SAVE_KEY,
  SAVE_VERSION,
  saveStore,
  validateSave,
} from '../src/experiments/spectral-sort/platform/save.ts'

const kept = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  },
})

const clean = validateSave(undefined)
const defById = (id: string) => {
  const found = ACHIEVEMENTS.find((a) => a.id === id)
  if (!found) {
    throw new Error(`Missing achievement: ${id}`)
  }
  return found
}

describe('spectral-sort 12 achievements', () => {
  beforeEach(() => {
    kept.clear()
  })

  it('keeps a streak trophy full after the streak is lost', () => {
    const def = defById('daily_devotee')
    const save = { ...clean, dailyStreak: 1, unlockedAchievements: 1 << def.bit }
    expect(achievementProgress(def, save)).toBe(def.target)
    expect(achievementProgress(def, { ...clean, dailyStreak: 1 })).toBe(1)
  })

  it('defines the canonical 12 achievements with unique ids and contiguous bits', () => {
    expect(ACHIEVEMENTS).toHaveLength(12)
    expect(ACHIEVEMENTS).toHaveLength(ACHIEVEMENT_COUNT)
    expect(ALL_ACHIEVEMENTS_MASK).toBe(0xf_ff)
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([
      'first_rest',
      'drawing_room',
      'halfway_house',
      'manor_cleared',
      'star_collector',
      'perfect_procession',
      'host_vanquisher',
      'chain_virtuoso',
      'gap_sniper',
      'wisp_catcher',
      'daily_devotee',
      'endless_lantern',
    ])
    expect(ACHIEVEMENTS.map((a) => a.bit)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(achievementMask(clean)).toBe(0)
    expect(unlockedCount(clean)).toBe(0)
  })

  it('evaluates every achievement and clamps progress to target', () => {
    const maxed = validateSave({
      stars: Array.from({ length: LEVELS }, () => 3),
      dailyStreak: 9,
      freed: 999,
      combo: 12,
      gapShots: 42,
      wispsCaught: 25,
      bossWins: 4,
    })
    expect(achievementMask(maxed)).toBe(ALL_ACHIEVEMENTS_MASK)
    expect(maxed.unlockedAchievements).toBe(ALL_ACHIEVEMENTS_MASK)
    expect(unlockedCount(maxed)).toBe(12)
    expect(unlockedCount(maxed.unlockedAchievements)).toBe(12)
    for (const def of ACHIEVEMENTS) {
      expect(achievementUnlocked(def, maxed)).toBe(true)
      expect(achievementProgress(def, maxed)).toBe(def.target)
      expect(achievementProgress(def, clean)).toBe(0)
    }
  })

  it('tracks individual thresholds accurately', () => {
    let s = recordWin(clean, 0, 2, 500).save
    expect(achievementUnlocked(defById('first_rest'), s)).toBe(true)
    expect(achievementUnlocked(defById('drawing_room'), s)).toBe(false)

    // Clear remaining Drawing Room levels (1..4)
    for (let i = 1; i < 5; i++) {
      s = recordWin(s, i, 1, 300).save
    }
    expect(achievementUnlocked(defById('drawing_room'), s)).toBe(true)
    expect(achievementProgress(defById('halfway_house'), s)).toBe(5)

    // Halfway House (30 cleared) & Star Collector (90 stars: 30 * 3 = 90)
    for (let i = 5; i < 30; i++) {
      s = recordWin(s, i, 3, 1000).save
    }
    expect(achievementUnlocked(defById('halfway_house'), s)).toBe(true)
    expect(achievementUnlocked(defById('star_collector'), s)).toBe(false)
    expect(achievementProgress(defById('star_collector'), s)).toBe(81)
    for (let i = 0; i < 5; i++) {
      s = recordWin(s, i, 3, 1000).save
    }
    expect(achievementUnlocked(defById('star_collector'), s)).toBe(true)
    expect(achievementUnlocked(defById('manor_cleared'), s)).toBe(false)
    expect(achievementUnlocked(defById('perfect_procession'), s)).toBe(false)

    // Host Vanquisher, Gap Sniper, Wisp Catcher, Chain Virtuoso, Daily Devotee, Endless Lantern
    s = recordBossWin(s)
    expect(achievementUnlocked(defById('host_vanquisher'), s)).toBe(true)

    s = recordGapShot(s, 9)
    expect(achievementUnlocked(defById('gap_sniper'), s)).toBe(false)
    expect(achievementProgress(defById('gap_sniper'), s)).toBe(9)
    s = recordGapShot(s, 1)
    expect(achievementUnlocked(defById('gap_sniper'), s)).toBe(true)

    s = recordWispCatch(s, 9)
    expect(achievementUnlocked(defById('wisp_catcher'), s)).toBe(false)
    s = recordWispCatch(s, 1)
    expect(achievementUnlocked(defById('wisp_catcher'), s)).toBe(true)

    s = recordDaily(s, 10, 200, true).save
    s = recordDaily(s, 11, 200, true).save
    expect(achievementUnlocked(defById('daily_devotee'), s)).toBe(false)
    s = recordDaily(s, 12, 200, true).save
    expect(achievementUnlocked(defById('daily_devotee'), s)).toBe(true)

    const comboAndFreed = validateSave({ ...s, combo: 5, freed: 500 })
    expect(achievementUnlocked(defById('chain_virtuoso'), comboAndFreed)).toBe(true)
    expect(achievementUnlocked(defById('endless_lantern'), comboAndFreed)).toBe(true)
    expect(unlockedCount(comboAndFreed)).toBe(10)
  })

  it('migrates v1 saves cleanly to v2 while preserving progress and unlocking earned bits', () => {
    const v1 = {
      version: 1,
      stars: [3, 3, 2, 1, 3],
      best: [1200, 1100, 900, 800, 1500],
      dailyDay: 200,
      dailyStreak: 4,
      dailyBest: 750,
      weeklyWeek: 30,
      weeklyBest: 920,
      endlessBest: 4200,
      freed: 640,
      combo: 6,
      settings: { music: 4, sound: 8, haptics: false, calm: true, difficulty: 2 },
    }
    const migrated = migrateSaveV1(v1)
    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.version).toBe(2)
    expect(migrated.stars.slice(0, 5)).toEqual([3, 3, 2, 1, 3])
    expect(migrated.best.slice(0, 5)).toEqual([1200, 1100, 900, 800, 1500])
    expect(migrated.dailyStreak).toBe(4)
    expect(migrated.dailyDay).toBe(200)
    expect(migrated.dailyBest).toBe(750)
    expect(migrated.weeklyWeek).toBe(30)
    expect(migrated.weeklyBest).toBe(920)
    expect(migrated.endlessBest).toBe(4200)
    expect(migrated.freed).toBe(640)
    expect(migrated.combo).toBe(6)
    expect(migrated.gapShots).toBe(0)
    expect(migrated.wispsCaught).toBe(0)
    expect(migrated.bossWins).toBe(0)
    expect(migrated.settings).toEqual(v1.settings)

    // Unlocked: first_rest(0), drawing_room(1), chain_virtuoso(7), daily_devotee(10), endless_lantern(11)
    const expectedMask = (1 << 0) | (1 << 1) | (1 << 7) | (1 << 10) | (1 << 11)
    expect(migrated.unlockedAchievements).toBe(expectedMask)
    expect(unlockedCount(migrated)).toBe(5)

    // End-to-end saveStore migration from LEGACY_SAVE_KEY -> SAVE_KEY
    kept.set(LEGACY_SAVE_KEY, JSON.stringify(v1))
    const loaded = saveStore.load()
    expect(loaded).toEqual(migrated)
    expect(kept.get(SAVE_KEY)).toBeDefined()

    // Reset clears both v2 and legacy v1 so progress does not resurrect.
    saveStore.reset()
    expect(saveStore.load().stars[0]).toBe(0)
    expect(unlockedCount(saveStore.load())).toBe(0)
  })

  it('keeps previously unlocked bitmask bits sticky and rejects invalid high bits', () => {
    const withBit = validateSave({ unlockedAchievements: 1 << 6 })
    expect(withBit.bossWins).toBe(0)
    expect(withBit.unlockedAchievements).toBe(1 << 6)
    expect(achievementUnlocked(defById('host_vanquisher'), withBit)).toBe(true)

    const invalidMask = validateSave({ unlockedAchievements: 0xff_ff, gapShots: 10 })
    expect(invalidMask.unlockedAchievements).toBe(1 << 8)
  })
})

describe('the goal on a result', () => {
  it('names the locked trophy that is nearest', () => {
    const save = { ...validateSave(null), gapShots: 9, wispsCaught: 4 }
    expect(nextTrophy(save)?.id).toBe('gap_sniper')
    expect(nextTrophy({ ...save, gapShots: 10 })?.id).toBe('wisp_catcher')
  })

  it('names nothing when there is no progress', () => {
    expect(nextTrophy(validateSave(null))).toBeNull()
  })

  it('finds the trophies of a mask', () => {
    expect(trophiesIn(0b101).map((def) => def.bit)).toEqual([0, 2])
    expect(trophiesIn(0)).toEqual([])
  })
})
