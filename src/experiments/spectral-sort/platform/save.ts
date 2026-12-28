import { getHostBridge } from '../../shared/host/bridge.ts'
import { createGameSaveStore, type GameSaveStore } from '../../shared/platform/storage.ts'
import { asRecord, readBool } from '../../shared/utils/validate.ts'
import {
  ALL_ACHIEVEMENTS_MASK,
  achievementMask as computeAchievementMask,
  unlockedCount as countUnlocked,
} from '../config/achievements.ts'
import { LEVELS, PER_ROOM } from '../config/levels.ts'

export const SAVE_VERSION = 2
export const SAVE_KEY = 'contra.io/games/spectral-sort/save:v2'
export const LEGACY_SAVE_KEY = 'contra.io/games/spectral-sort/save:v1'

const VERSION = SAVE_VERSION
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
  readonly gapShots: number
  readonly wispsCaught: number
  readonly bossWins: number
  /** 12-bit mask matching `ACHIEVEMENTS` indices. */
  readonly unlockedAchievements: number
  /** Continues used on `continueDay`, a UTC day. The rules are in `care.ts`. */
  readonly continueDay: number
  readonly continueUsed: number
  readonly seenDay: number
  readonly lossLevel: number
  readonly lossRun: number
  readonly helpDay: number
  readonly help: number
  /** 1 while a run is open before the first win. */
  readonly runOpen: number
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

const whole = (v: unknown, max: number, other = 0): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : other
const list = (v: unknown, max: number): number[] =>
  Array.from({ length: LEVELS }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, max))

/** Every value that is missing or wrong gets its first value again. */
export function validateSave(raw: unknown): SpectralSave {
  const r = asRecord(raw) ?? {}
  const s = asRecord(r.settings) ?? {}
  const base: SpectralSave = {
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
    gapShots: whole(r.gapShots, TOP),
    wispsCaught: whole(r.wispsCaught, TOP),
    bossWins: whole(r.bossWins, TOP),
    unlockedAchievements: whole(r.unlockedAchievements, ALL_ACHIEVEMENTS_MASK),
    continueDay: whole(r.continueDay, TOP),
    continueUsed: whole(r.continueUsed, TOP),
    seenDay: whole(r.seenDay, TOP),
    lossLevel: whole(r.lossLevel, LEVELS - 1),
    lossRun: whole(r.lossRun, TOP),
    helpDay: whole(r.helpDay, TOP),
    help: whole(r.help, 3),
    runOpen: whole(r.runOpen, 1),
    settings: {
      music: whole(s.music, 10, DEFAULTS.music),
      sound: whole(s.sound, 10, DEFAULTS.sound),
      haptics: readBool(s.haptics, DEFAULTS.haptics),
      calm: readBool(s.calm, DEFAULTS.calm),
      difficulty: whole(s.difficulty, 2, DEFAULTS.difficulty),
    },
  }
  return withAchievements(base)
}

/** Upgrades a v1 save object to v2 while preserving all progress and settings. */
export const migrateSaveV1 = (raw: unknown): SpectralSave => validateSave(raw)

/** Computes the 12-bit mask of achievements satisfied by `s` or already unlocked. */
export const achievementMask = (s: SpectralSave): number => computeAchievementMask(s)

/** Counts unlocked achievement bits in a save or raw 12-bit mask. */
export const unlockedCount = (saveOrMask: SpectralSave | number): number =>
  countUnlocked(saveOrMask)

/** Ensures all satisfied achievement bits are locked on in `unlockedAchievements`. */
export const withAchievements = (s: SpectralSave): SpectralSave => {
  const mask = computeAchievementMask(s)
  return mask === s.unlockedAchievements ? s : { ...s, unlockedAchievements: mask }
}

const baseStore = createGameSaveStore<SpectralSave>({
  key: SAVE_KEY,
  legacyKey: LEGACY_SAVE_KEY,
  version: VERSION,
  createDefault: () => validateSave(undefined),
  validate: validateSave,
})

function readMigratedV1(): SpectralSave | null {
  const storage = getHostBridge().storage
  if (storage.getItem(SAVE_KEY) !== null) {
    return null
  }
  const legacyRaw = storage.getItem(LEGACY_SAVE_KEY)
  if (!legacyRaw) {
    return null
  }
  try {
    const migrated = migrateSaveV1(JSON.parse(legacyRaw))
    storage.setItem(SAVE_KEY, JSON.stringify(migrated))
    return migrated
  } catch {
    return null
  }
}

const loadSave = (): SpectralSave => readMigratedV1() ?? baseStore.load()

export const saveStore: GameSaveStore<SpectralSave> = {
  load: loadSave,
  save: baseStore.save,
  update: (updater) => baseStore.save(updater(loadSave())),
  reset: () => {
    getHostBridge().storage.removeItem(LEGACY_SAVE_KEY)
    return baseStore.reset()
  },
  subscribe: baseStore.subscribe,
}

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
    save: withAchievements({
      ...s,
      stars: s.stars.map((v, k) => (k === i ? Math.max(v, stars) : v)),
      best: s.best.map((v, k) => (k === i ? Math.max(v, score) : v)),
    }),
  }
}

/** The streak grows only when the player wins on the next day. */
export function recordDaily(s: SpectralSave, day: number, score: number, won: boolean): Result {
  const next = won && day !== s.dailyDay
  const streak = day === s.dailyDay + 1 ? s.dailyStreak + 1 : 1
  return {
    record: score > s.dailyBest,
    save: withAchievements({
      ...s,
      dailyBest: Math.max(s.dailyBest, score),
      dailyStreak: next ? streak : s.dailyStreak,
      dailyDay: next ? day : s.dailyDay,
    }),
  }
}

export function recordWeekly(s: SpectralSave, week: number, score: number): Result {
  const best = s.weeklyWeek === week ? s.weeklyBest : 0
  return {
    record: score > best,
    save: withAchievements({ ...s, weeklyWeek: week, weeklyBest: Math.max(best, score) }),
  }
}

export const recordEndless = (s: SpectralSave, score: number): Result => ({
  record: score > s.endlessBest,
  save: withAchievements({ ...s, endlessBest: Math.max(s.endlessBest, score) }),
})

export const recordGapShot = (s: SpectralSave, count = 1): SpectralSave =>
  withAchievements({ ...s, gapShots: Math.min(TOP, s.gapShots + Math.max(0, count)) })

export const recordWispCatch = (s: SpectralSave, count = 1): SpectralSave =>
  withAchievements({ ...s, wispsCaught: Math.min(TOP, s.wispsCaught + Math.max(0, count)) })

export const recordBossWin = (s: SpectralSave, count = 1): SpectralSave =>
  withAchievements({ ...s, bossWins: Math.min(TOP, s.bossWins + Math.max(0, count)) })
