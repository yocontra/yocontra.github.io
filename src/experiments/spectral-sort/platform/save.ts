import { createGameSaveStore } from '../../shared/platform/storage.ts'
import { LEVELS, PER_ROOM } from '../config/levels.ts'

const VERSION = 1
const TOP = 1_000_000_000

export interface SpectralSave {
  readonly version: number
  /** Stars and best score of each level. */
  readonly stars: readonly number[]
  readonly best: readonly number[]
  readonly dailyDay: number
  readonly dailyStreak: number
  readonly dailyBest: number
  readonly weeklyWeek: number
  readonly weeklyBest: number
  readonly endlessBest: number
  readonly freed: number
  readonly combo: number
  readonly settings: SpectralSettings
}

export interface SpectralSettings {
  readonly music: number // 0 to 10
  readonly sound: number
  readonly haptics: boolean
  readonly calm: boolean // less motion
  readonly difficulty: number
}

const DEFAULTS: SpectralSettings = { music: 7, sound: 9, haptics: true, calm: false, difficulty: 1 }

type Loose = Readonly<Record<string, unknown>>
const record = (v: unknown): Loose => (typeof v === 'object' && v !== null ? (v as Loose) : {})
const whole = (v: unknown, max: number, other = 0): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : other
const flag = (v: unknown, other: boolean): boolean => (typeof v === 'boolean' ? v : other)
const list = (v: unknown, max: number): number[] =>
  Array.from({ length: LEVELS }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, max))

/** Every value that is missing or wrong gets its first value again. */
export function validateSave(raw: unknown): SpectralSave {
  const r = record(raw)
  const s = record(r.settings)
  return {
    version: VERSION,
    stars: list(r.stars, 3),
    best: list(r.best, TOP),
    dailyDay: whole(r.dailyDay, TOP),
    dailyStreak: whole(r.dailyStreak, TOP),
    dailyBest: whole(r.dailyBest, TOP),
    weeklyWeek: whole(r.weeklyWeek, TOP),
    weeklyBest: whole(r.weeklyBest, TOP),
    endlessBest: whole(r.endlessBest, TOP),
    freed: whole(r.freed, TOP),
    combo: whole(r.combo, TOP),
    settings: {
      music: whole(s.music, 10, DEFAULTS.music),
      sound: whole(s.sound, 10, DEFAULTS.sound),
      haptics: flag(s.haptics, DEFAULTS.haptics),
      calm: flag(s.calm, DEFAULTS.calm),
      difficulty: whole(s.difficulty, 2, DEFAULTS.difficulty),
    },
  }
}

export const saveStore = createGameSaveStore<SpectralSave>({
  key: 'contra.io/games/spectral-sort/save:v1',
  version: VERSION,
  createDefault: () => validateSave(undefined),
  validate: validateSave,
})

/** The last level that can be played. */
export function openLevel(s: SpectralSave): number {
  const i = s.stars.indexOf(0)
  return i < 0 ? LEVELS - 1 : i
}

export const totalStars = (s: SpectralSave): number => s.stars.reduce((a, b) => a + b, 0)

export const roomStars = (s: SpectralSave, room: number): number =>
  s.stars.slice(room * PER_ROOM, (room + 1) * PER_ROOM).reduce((a, b) => a + b, 0)

export interface Result {
  readonly save: SpectralSave
  readonly record: boolean
}

export function recordWin(s: SpectralSave, i: number, stars: number, score: number): Result {
  return {
    record: score > (s.best[i] ?? 0),
    save: {
      ...s,
      stars: s.stars.map((v, k) => (k === i ? Math.max(v, stars) : v)),
      best: s.best.map((v, k) => (k === i ? Math.max(v, score) : v)),
    },
  }
}

/** The streak grows only when the player wins on the next day. */
export function recordDaily(s: SpectralSave, day: number, score: number, won: boolean): Result {
  const next = won && day !== s.dailyDay
  const streak = day === s.dailyDay + 1 ? s.dailyStreak + 1 : 1
  return {
    record: score > s.dailyBest,
    save: {
      ...s,
      dailyBest: Math.max(s.dailyBest, score),
      dailyStreak: next ? streak : s.dailyStreak,
      dailyDay: next ? day : s.dailyDay,
    },
  }
}

export function recordWeekly(s: SpectralSave, week: number, score: number): Result {
  const best = s.weeklyWeek === week ? s.weeklyBest : 0
  return {
    record: score > best,
    save: { ...s, weeklyWeek: week, weeklyBest: Math.max(best, score) },
  }
}

export const recordEndless = (s: SpectralSave, score: number): Result => ({
  record: score > s.endlessBest,
  save: { ...s, endlessBest: Math.max(s.endlessBest, score) },
})
