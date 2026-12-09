import { createGameSaveStore, type LegacyRunData } from '../../shared/platform/storage.ts'
import type { GameSettings } from '../../shared/types.ts'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { getDailyChallengeInfo } from '../config/progression.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import type {
  DailyGoal,
  DailyGoalKind,
  DifficultyId,
  GhostType,
  HomeUpgradesState,
} from '../types.ts'

export interface SpiritSiegeRunSave {
  readonly level: number
  readonly score: number
}

export interface SpiritSiegeMetaSave {
  readonly starGems: number
  readonly dailyStreak: number
  readonly dailyCompletedDate: string | null
  readonly houseStars: Record<number, number>
  readonly homeUpgrades: HomeUpgradesState
  readonly dailyDateKey: string
  readonly dailyGoals: DailyGoal[]
  readonly seenGhosts: GhostType[]
  readonly seenCombos: string[]
  readonly bestEndlessRound: number
  readonly centuryUnlocked: boolean
  readonly onboardingComplete: boolean
  readonly difficulty: DifficultyId
}

export interface SpiritSiegeSaveData {
  readonly version: 2
  readonly run: SpiritSiegeRunSave
  readonly meta: SpiritSiegeMetaSave
  readonly settings: GameSettings
}

const SAVE_STORAGE_KEY = 'contra.io/games/spirit-siege/save:v2'
const LEGACY_STORAGE_KEY = 'contra.io/experiments/sanctuary-defense/run:v1'

export const DEFAULT_HOME_UPGRADES: HomeUpgradesState = {
  porch_lamps: 0,
  sturdy_roof: 0,
  bright_windows: 0,
  lucky_bells: 0,
}

export const DEFAULT_SETTINGS: GameSettings = {
  sfxMuted: false,
  musicMuted: false,
  hapticsOn: true,
  assistOn: false,
}

const VALID_GHOST_TYPES = new Set<GhostType>([
  'fast',
  'lantern',
  'ember',
  'frost',
  'iron',
  'regen',
  'sneaky',
  'split',
  'heavy',
  'porcelain',
  'wraith_knight',
  'ship',
  'dreadnought',
  'boss',
])

const VALID_GOAL_KINDS = new Set<DailyGoalKind>([
  'stop_ghosts',
  'trigger_combos',
  'upgrade_l3',
  'use_powers',
  'early_wave',
])

const VALID_DIFFICULTIES = new Set<DifficultyId>(['normal', 'hard', 'nightmare'])
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/u

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    return fallback
  }
  return Math.max(min, Math.min(max, Math.floor(val)))
}

function asBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback
}

function validateRun(raw: unknown): SpiritSiegeRunSave {
  const rec = asRecord(raw)
  return {
    level: clampInt(rec?.level, 1, TOTAL_STORY_LEVELS, 1),
    score: clampInt(rec?.score, 0, 1_000_000_000, 0),
  }
}

function validateHomeUpgrades(raw: unknown): HomeUpgradesState {
  const rec = asRecord(raw)
  return {
    porch_lamps: clampInt(rec?.porch_lamps, 0, 3, 0),
    sturdy_roof: clampInt(rec?.sturdy_roof, 0, 3, 0),
    bright_windows: clampInt(rec?.bright_windows, 0, 3, 0),
    lucky_bells: clampInt(rec?.lucky_bells, 0, 3, 0),
  }
}

function validateHouseStars(raw: unknown): Record<number, number> {
  const rec = asRecord(raw)
  if (!rec) {
    return {}
  }
  const out: Record<number, number> = {}
  for (const [key, val] of Object.entries(rec)) {
    const level = Number(key)
    if (Number.isInteger(level) && level >= 1 && level <= TOTAL_STORY_LEVELS) {
      const stars = clampInt(val, 0, 3, 0)
      if (stars > 0) {
        out[level] = stars
      }
    }
  }
  return out
}

function validateDailyGoals(raw: unknown, fallbackGoals: DailyGoal[]): DailyGoal[] {
  if (!Array.isArray(raw)) {
    return fallbackGoals
  }
  const out: DailyGoal[] = []
  for (const item of raw) {
    const rec = asRecord(item)
    if (!rec) {
      continue
    }
    const kind = rec.kind as DailyGoalKind
    if (!VALID_GOAL_KINDS.has(kind)) {
      continue
    }
    if (typeof rec.id !== 'string' || typeof rec.label !== 'string') {
      continue
    }
    const target = clampInt(rec.target, 1, 9999, 1)
    out.push({
      id: rec.id,
      kind,
      label: rec.label,
      target,
      progress: clampInt(rec.progress, 0, target, 0),
      rewardGems: clampInt(rec.rewardGems, 0, 1000, 15),
      claimed: asBool(rec.claimed, false),
    })
  }
  return out.length > 0 ? out : fallbackGoals
}

function validateSeenGhosts(raw: unknown): GhostType[] {
  if (!Array.isArray(raw)) {
    return ['fast', 'lantern']
  }
  const set = new Set<GhostType>()
  for (const item of raw) {
    if (typeof item === 'string' && VALID_GHOST_TYPES.has(item as GhostType)) {
      set.add(item as GhostType)
    }
  }
  return set.size > 0 ? Array.from(set) : ['fast', 'lantern']
}

function validateSeenCombos(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return []
  }
  const set = new Set<string>()
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0 && item.length <= 48) {
      set.add(item)
    }
  }
  return Array.from(set)
}

function validateSettings(raw: unknown): GameSettings {
  const rec = asRecord(raw)
  return {
    sfxMuted: asBool(rec?.sfxMuted, DEFAULT_SETTINGS.sfxMuted),
    musicMuted: asBool(rec?.musicMuted, DEFAULT_SETTINGS.musicMuted),
    hapticsOn: asBool(rec?.hapticsOn, DEFAULT_SETTINGS.hapticsOn),
    assistOn: asBool(rec?.assistOn, DEFAULT_SETTINGS.assistOn),
  }
}

function validateMeta(raw: unknown): SpiritSiegeMetaSave {
  const rec = asRecord(raw)
  const todayKey = getTodayDateKey()
  const freshDaily = getDailyChallengeInfo()
  const sameDay = rec?.dailyDateKey === todayKey
  const dailyCompletedDate =
    typeof rec?.dailyCompletedDate === 'string' && DATE_KEY_RE.test(rec.dailyCompletedDate)
      ? rec.dailyCompletedDate
      : null
  const difficulty =
    typeof rec?.difficulty === 'string' && VALID_DIFFICULTIES.has(rec.difficulty as DifficultyId)
      ? (rec.difficulty as DifficultyId)
      : 'normal'

  return {
    starGems: clampInt(rec?.starGems, 0, 1_000_000, 20),
    dailyStreak: clampInt(rec?.dailyStreak, 1, 7, 1),
    dailyCompletedDate,
    houseStars: validateHouseStars(rec?.houseStars),
    homeUpgrades: validateHomeUpgrades(rec?.homeUpgrades),
    dailyDateKey: todayKey,
    dailyGoals: sameDay ? validateDailyGoals(rec?.dailyGoals, freshDaily.goals) : freshDaily.goals,
    seenGhosts: validateSeenGhosts(rec?.seenGhosts),
    seenCombos: validateSeenCombos(rec?.seenCombos),
    bestEndlessRound: clampInt(rec?.bestEndlessRound, 0, 9999, 0),
    centuryUnlocked: asBool(rec?.centuryUnlocked, false),
    onboardingComplete: asBool(rec?.onboardingComplete, false),
    difficulty,
  }
}

export function createInitialSpiritSiegeSave(): SpiritSiegeSaveData {
  const todayKey = getTodayDateKey()
  const dailyInfo = getDailyChallengeInfo()
  return {
    version: 2,
    run: { level: 1, score: 0 },
    meta: {
      starGems: 20,
      dailyStreak: 1,
      dailyCompletedDate: null,
      houseStars: {},
      homeUpgrades: { ...DEFAULT_HOME_UPGRADES },
      dailyDateKey: todayKey,
      dailyGoals: dailyInfo.goals,
      seenGhosts: ['fast', 'lantern'],
      seenCombos: [],
      bestEndlessRound: 0,
      centuryUnlocked: false,
      onboardingComplete: false,
      difficulty: 'normal',
    },
    settings: { ...DEFAULT_SETTINGS },
  }
}

function validateSpiritSiegeSave(raw: unknown): SpiritSiegeSaveData {
  const rec = asRecord(raw)
  if (!rec) {
    return createInitialSpiritSiegeSave()
  }
  return {
    version: 2,
    run: validateRun(rec.run),
    meta: validateMeta(rec.meta),
    settings: validateSettings(rec.settings),
  }
}

function migrateLegacyRun(legacy: LegacyRunData): SpiritSiegeSaveData {
  const base = createInitialSpiritSiegeSave()
  return {
    ...base,
    run: {
      level: clampInt(legacy.level, 1, TOTAL_STORY_LEVELS, 1),
      score: clampInt(legacy.score, 0, 1_000_000_000, 0),
    },
  }
}

export const spiritSiegeSaveStore = createGameSaveStore<SpiritSiegeSaveData>({
  key: SAVE_STORAGE_KEY,
  legacyKey: LEGACY_STORAGE_KEY,
  version: 2,
  createDefault: createInitialSpiritSiegeSave,
  validate: validateSpiritSiegeSave,
  migrateLegacy: migrateLegacyRun,
})
