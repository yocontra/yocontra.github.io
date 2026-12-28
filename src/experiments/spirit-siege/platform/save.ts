import { createGameSaveStore, type LegacyRunData } from '../../shared/platform/storage.ts'
import type { GameSettings } from '../../shared/types.ts'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { asRecord, clampInt, readBool } from '../../shared/utils/validate.ts'
import { ACHIEVEMENTS, getDailyChallengeInfo } from '../config/progression.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import type {
  DailyGoal,
  DailyGoalKind,
  DifficultyId,
  GhostType,
  HomeUpgradesState,
} from '../types.ts'
import { OFFER_DAILY_LIMIT, OFFER_KINDS, type OfferKind } from './offers.ts'
import { DAILY_REWARD_LIMIT, refreshRewards } from './rewards.ts'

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
  readonly totalGhostsStopped: number
  readonly totalCombos: number
  readonly totalPowersUsed: number
  readonly totalUpgradesL3: number
  readonly totalEarlyWaves: number
  readonly hardWins: number
  readonly nightmareWins: number
  readonly claimedAchievements: string[]
  readonly rewardDay: string
  readonly doublesUsed: number
  readonly continuesUsed: number
  readonly offersUsed: number
  /** The offer that waits for an answer, see `offers.ts`. */
  readonly offer: OfferKind | null
  readonly offerLevel: number
  /** Losses in a row on this campaign estate. */
  readonly lossLevel: number
  readonly lossStreak: number
  /** Campaign estate with a run in progress, only before the first win. */
  readonly openRun: number
  /** Latest local day in the game. Empty is not known. */
  readonly lastDay: string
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
const strSet = <T extends string>(s: string) => new Set<T>(s.split(' ') as T[])
const VALID_GHOSTS = strSet<GhostType>(
  'fast lantern ember frost iron regen sneaky split heavy porcelain wraith_knight ship dreadnought boss',
)
const VALID_GOALS = strSet<DailyGoalKind>(
  'stop_ghosts trigger_combos upgrade_l3 use_powers early_wave',
)
const VALID_DIFFS = strSet<DifficultyId>('normal hard nightmare')
const VALID_ACHIEVEMENTS = new Set<string>(ACHIEVEMENTS.map((a) => a.id))
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/u
const readDay = (raw: unknown): string =>
  typeof raw === 'string' && DATE_KEY_RE.test(raw) ? raw : ''

function validateHouseStars(raw: unknown): Record<number, number> {
  const out: Record<number, number> = {}
  for (const [key, val] of Object.entries(asRecord(raw) ?? {})) {
    const [lvl, stars] = [Number(key), clampInt(val, 0, 3, 0)]
    if (Number.isInteger(lvl) && lvl >= 1 && lvl <= TOTAL_STORY_LEVELS && stars > 0) {
      out[lvl] = stars
    }
  }
  return out
}

function validateDailyGoals(raw: unknown, fallback: DailyGoal[]): DailyGoal[] {
  const out: DailyGoal[] = []
  for (const item of Array.isArray(raw) ? raw : []) {
    const rec = asRecord(item)
    if (
      rec &&
      VALID_GOALS.has(rec.kind as DailyGoalKind) &&
      typeof rec.id === 'string' &&
      typeof rec.label === 'string'
    ) {
      const target = clampInt(rec.target, 1, 9999, 1)
      out.push({
        id: rec.id,
        kind: rec.kind as DailyGoalKind,
        label: rec.label,
        target,
        progress: clampInt(rec.progress, 0, target, 0),
        rewardGems: clampInt(rec.rewardGems, 0, 1000, 15),
        claimed: readBool(rec.claimed, false),
      })
    }
  }
  return out.length > 0 ? out : fallback
}

function validateMeta(raw: unknown): SpiritSiegeMetaSave {
  const [rec, todayKey, freshDaily] = [asRecord(raw), getTodayDateKey(), getDailyChallengeInfo()]
  const up = asRecord(rec?.homeUpgrades)
  const strArr = (v: unknown, ok: (s: string) => boolean) =>
    Array.isArray(v)
      ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string' && ok(x))))
      : []
  const ghosts = strArr(rec?.seenGhosts, (x) => VALID_GHOSTS.has(x as GhostType)) as GhostType[]
  const seenCombos = strArr(rec?.seenCombos, (x) => x.length > 0 && x.length <= 48)
  const meta: SpiritSiegeMetaSave = {
    starGems: clampInt(rec?.starGems, 0, 1_000_000, 20),
    dailyStreak: clampInt(rec?.dailyStreak, 1, 7, 1),
    dailyCompletedDate:
      typeof rec?.dailyCompletedDate === 'string' && DATE_KEY_RE.test(rec.dailyCompletedDate)
        ? rec.dailyCompletedDate
        : null,
    houseStars: validateHouseStars(rec?.houseStars),
    homeUpgrades: Object.fromEntries(
      ['porch_lamps', 'sturdy_roof', 'bright_windows', 'lucky_bells'].map((k) => [
        k,
        clampInt(up?.[k], 0, 3, 0),
      ]),
    ) as unknown as HomeUpgradesState,
    dailyDateKey: todayKey,
    dailyGoals:
      rec?.dailyDateKey === todayKey
        ? validateDailyGoals(rec?.dailyGoals, freshDaily.goals)
        : freshDaily.goals,
    seenGhosts: ghosts.length > 0 ? ghosts : ['fast', 'lantern'],
    seenCombos,
    bestEndlessRound: clampInt(rec?.bestEndlessRound, 0, 9999, 0),
    centuryUnlocked: readBool(rec?.centuryUnlocked, false),
    onboardingComplete: readBool(rec?.onboardingComplete, false),
    difficulty:
      typeof rec?.difficulty === 'string' && VALID_DIFFS.has(rec.difficulty as DifficultyId)
        ? (rec.difficulty as DifficultyId)
        : 'normal',
    totalGhostsStopped: clampInt(rec?.totalGhostsStopped, 0, 1_000_000_000, 0),
    totalCombos: clampInt(rec?.totalCombos, 0, 1_000_000_000, 0),
    totalPowersUsed: clampInt(rec?.totalPowersUsed, 0, 1_000_000_000, 0),
    totalUpgradesL3: clampInt(rec?.totalUpgradesL3, 0, 1_000_000_000, 0),
    totalEarlyWaves: clampInt(rec?.totalEarlyWaves, 0, 1_000_000_000, 0),
    hardWins: clampInt(rec?.hardWins, 0, 1_000_000_000, 0),
    nightmareWins: clampInt(rec?.nightmareWins, 0, 1_000_000_000, 0),
    claimedAchievements: strArr(rec?.claimedAchievements, (x) => VALID_ACHIEVEMENTS.has(x)),
    rewardDay: readDay(rec?.rewardDay),
    doublesUsed: clampInt(rec?.doublesUsed, 0, DAILY_REWARD_LIMIT, 0),
    continuesUsed: clampInt(rec?.continuesUsed, 0, DAILY_REWARD_LIMIT, 0),
    offersUsed: clampInt(rec?.offersUsed, 0, OFFER_DAILY_LIMIT, 0),
    offer: OFFER_KINDS.has(String(rec?.offer)) ? (rec?.offer as OfferKind) : null,
    offerLevel: clampInt(rec?.offerLevel, 1, TOTAL_STORY_LEVELS, 1),
    lossLevel: clampInt(rec?.lossLevel, 0, TOTAL_STORY_LEVELS, 0),
    lossStreak: clampInt(rec?.lossStreak, 0, 99, 0),
    openRun: clampInt(rec?.openRun, 0, TOTAL_STORY_LEVELS, 0),
    lastDay: readDay(rec?.lastDay),
  }
  return refreshRewards(meta, todayKey)
}

const parseRun = (run: Record<string, unknown> | LegacyRunData | null): SpiritSiegeRunSave => ({
  level: clampInt(run?.level, 1, TOTAL_STORY_LEVELS, 1),
  score: clampInt(run?.score, 0, 1_000_000_000, 0),
})

function validateSpiritSiegeSave(raw: unknown): SpiritSiegeSaveData {
  const rec = asRecord(raw)
  const set = asRecord(rec?.settings)
  return {
    version: 2,
    run: parseRun(asRecord(rec?.run)),
    meta: validateMeta(rec?.meta),
    settings: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS).map(([k, d]) => [k, readBool(set?.[k], d)]),
    ) as unknown as GameSettings,
  }
}

const createInitialSpiritSiegeSave = (): SpiritSiegeSaveData => validateSpiritSiegeSave(undefined)

export const spiritSiegeSaveStore = createGameSaveStore<SpiritSiegeSaveData>({
  key: SAVE_STORAGE_KEY,
  legacyKey: LEGACY_STORAGE_KEY,
  version: 2,
  createDefault: createInitialSpiritSiegeSave,
  validate: validateSpiritSiegeSave,
  migrateLegacy: (legacy: LegacyRunData): SpiritSiegeSaveData => ({
    ...createInitialSpiritSiegeSave(),
    run: parseRun(legacy),
  }),
})
