import { describe, expect, test as it } from 'bun:test'
import { LEVELS } from '../src/experiments/spectral-sort/config/levels.ts'
import {
  openLevel,
  recordDaily,
  recordEndless,
  recordWeekly,
  recordWin,
  roomStars,
  totalStars,
  validateSave,
} from '../src/experiments/spectral-sort/platform/save.ts'

const clean = validateSave(undefined)

describe('spectral sort save', () => {
  it('a save reads back the same', () => {
    let s = recordWin(recordWin(clean, 0, 3, 1200).save, 1, 2, 900).save
    s = { ...s, settings: { ...s.settings, music: 0, haptics: false, difficulty: 2 } }
    s = recordEndless(recordDaily(s, 100, 500, true).save, 77).save
    expect(validateSave(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(openLevel(s)).toBe(2)
    expect(totalStars(s)).toBe(5)
    expect(roomStars(s, 0)).toBe(5)
    expect(roomStars(s, 1)).toBe(0)
  })

  it('broken data gives first values and keeps the good parts', () => {
    for (const raw of [null, 7, 'x', [], { stars: 'x', settings: 4 }]) {
      expect(validateSave(raw)).toEqual(clean)
    }
    const s = validateSave({
      stars: [3, 9, -1, 2.5, 2],
      freed: 12,
      settings: { music: 99, calm: true },
    })
    expect(s.stars.slice(0, 5)).toEqual([3, 0, 0, 0, 2])
    expect(s.stars).toHaveLength(LEVELS)
    expect(s.freed).toBe(12)
    expect(s.settings).toEqual({ ...clean.settings, calm: true })
  })

  it('the daily streak needs days in a row', () => {
    let s = recordDaily(recordDaily(clean, 10, 1, true).save, 10, 1, true).save
    expect(s.dailyStreak).toBe(1)
    s = recordDaily(s, 11, 1, true).save
    expect(s.dailyStreak).toBe(2)
    s = recordDaily(recordDaily(s, 12, 1, false).save, 13, 1, true).save
    expect(s.dailyStreak).toBe(1)
  })

  it('a worse run does not lower the record', () => {
    const first = recordWin(clean, 4, 3, 1000)
    const second = recordWin(first.save, 4, 1, 400)
    expect(first.record).toBe(true)
    expect(second.record).toBe(false)
    expect(second.save.stars[4]).toBe(3)
    expect(second.save.best[4]).toBe(1000)
  })

  it('a new week starts a new weekly record', () => {
    const s = recordWeekly(clean, 5, 900).save
    expect(recordWeekly(s, 5, 800).save.weeklyBest).toBe(900)
    const next = recordWeekly(s, 6, 300)
    expect(next.record).toBe(true)
    expect(next.save.weeklyBest).toBe(300)
  })

  it('a full save stays on the last level', () => {
    expect(openLevel(validateSave({ stars: new Array(LEVELS).fill(1) }))).toBe(LEVELS - 1)
  })
})
