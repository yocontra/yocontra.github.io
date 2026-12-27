import { createGameSaveStore, type LegacyRunData } from '../../shared/platform/storage.ts'
import type { GameSettings } from '../../shared/types.ts'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { asRecord, clampInt, readBool } from '../../shared/utils/validate.ts'
import { type Care, type CareOffer, NO_CARE, WELCOME_GIFT } from '../config/care.ts'
import { ALL_GHOST_ARCHETYPES, MANOR_RELICS } from '../config/catalog.ts'
import { getDailyHauntProfile } from '../config/daily.ts'
import { DAILY_REWARDS, type DailyRewards, NO_REWARDS_USED } from '../config/rewards.ts'
import { MAX_BOND_LEVEL, MAX_UPGRADE_LEVEL, TOTAL_SHIFTS } from '../config/rules.ts'
import type {
  CareerStats,
  DailyContract,
  GuestbookBonds,
  InnUpgradeId,
  InnUpgrades,
  RelicId,
} from '../types.ts'

export interface MoonbellSaveData {
  readonly version: number
  readonly run: { readonly level: number; readonly score: number }
  readonly meta: {
    readonly moonShards: number
    readonly moonCycle: number
    readonly activeRelic: RelicId
    readonly upgrades: InnUpgrades
    readonly bonds: GuestbookBonds
    readonly career: CareerStats
    readonly dailyDateKey: string
    readonly dailyContracts: DailyContract[]
    readonly onboardingComplete: boolean
    readonly useJoystick: boolean
    readonly rewards: DailyRewards
    readonly care: Care
  }
  readonly settings: GameSettings
}

const SAVE_VERSION = 2
const STORAGE_KEY = 'contra.io/games/moonbell-manor/save:v2'
const LEGACY_STORAGE_KEY = 'contra.io/experiments/ghostlight-inn/run:v1'
const UPGRADE_KEYS: readonly InnUpgradeId[] = [
  'copperKettle',
  'gramophone',
  'spiritCat',
  'chandelier',
]
const CAREER_KEYS: readonly (keyof CareerStats)[] = [
  'totalServed',
  'totalBlessed',
  'totalDuos',
  'totalKeepsakes',
  'totalCalmed',
  'totalCleansed',
  'bestStreak',
  'threeStarShifts',
  'xp',
]
const SETTINGS_KEYS: readonly (keyof GameSettings)[] = [
  'sfxMuted',
  'musicMuted',
  'hapticsOn',
  'assistOn',
]
const makeZeroRecord = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>

export const DEFAULT_UPGRADES: InnUpgrades = makeZeroRecord(UPGRADE_KEYS)
export const DEFAULT_BONDS: GuestbookBonds = makeZeroRecord(ALL_GHOST_ARCHETYPES)
export const DEFAULT_CAREER: CareerStats = makeZeroRecord(CAREER_KEYS) as unknown as CareerStats
export const DEFAULT_SETTINGS: GameSettings = {
  sfxMuted: false,
  musicMuted: false,
  hapticsOn: true,
  assistOn: false,
}

const VALID_RELIC_IDS = new Set<string>(MANOR_RELICS.map((r) => r.id))

function validateIntMap<K extends string>(
  raw: unknown,
  keys: readonly K[],
  max: number,
): Record<K, number> {
  const rec = asRecord(raw)
  const out = makeZeroRecord(keys)
  for (const key of keys) {
    out[key] = clampInt(rec?.[key], 0, max, 0)
  }
  return out
}

function validateRun(raw: unknown) {
  const rec = asRecord(raw)
  return {
    level: clampInt(rec?.level, 1, TOTAL_SHIFTS, 1),
    score: clampInt(rec?.score, 0, Number.MAX_SAFE_INTEGER, 0),
  }
}

function validateContracts(
  rawDateKey: unknown,
  rawContracts: unknown,
  todayKey: string,
  template: readonly DailyContract[],
): { dailyDateKey: string; dailyContracts: DailyContract[] } {
  if (rawDateKey !== todayKey || !Array.isArray(rawContracts)) {
    return { dailyDateKey: todayKey, dailyContracts: template.map((c) => ({ ...c })) }
  }
  const byId = new Map<string, Record<string, unknown>>()
  for (const entry of rawContracts) {
    const rec = asRecord(entry)
    if (rec && typeof rec.id === 'string') {
      byId.set(rec.id, rec)
    }
  }
  return {
    dailyDateKey: todayKey,
    dailyContracts: template.map((tpl) => {
      const saved = byId.get(tpl.id)
      if (!saved) {
        return { ...tpl }
      }
      const progress = clampInt(saved.progress, 0, tpl.target, 0)
      return { ...tpl, progress, claimed: progress >= tpl.target && readBool(saved.claimed, false) }
    }),
  }
}

function validateRewards(value: unknown): DailyRewards {
  const used = asRecord(value)
  return {
    dateKey: typeof used?.dateKey === 'string' ? used.dateKey : '',
    doubles: clampInt(used?.doubles, 0, DAILY_REWARDS, 0),
    continues: clampInt(used?.continues, 0, DAILY_REWARDS, 0),
  }
}

const CARE_OFFERS: readonly CareOffer[] = ['none', 'stuck', 'bounce', 'away']

function validateCare(value: unknown, hasProgress: boolean): Care {
  const care = asRecord(value)
  const count = (n: unknown) => clampInt(n, 0, Number.MAX_SAFE_INTEGER, 0)
  return {
    won: readBool(care?.won, hasProgress),
    trying: readBool(care?.trying, false),
    lostLevel: count(care?.lostLevel),
    losses: count(care?.losses),
    seenDay: count(care?.seenDay),
    offerDay: count(care?.offerDay),
    offer: CARE_OFFERS.find((offer) => offer === care?.offer) ?? 'none',
  }
}

function createInitialMoonbellSave(date = new Date()): MoonbellSaveData {
  const profile = getDailyHauntProfile(date)
  return {
    version: SAVE_VERSION,
    run: { level: 1, score: 0 },
    meta: {
      moonShards: 0,
      moonCycle: 1,
      activeRelic: profile.featuredRelic,
      upgrades: { ...DEFAULT_UPGRADES },
      bonds: { ...DEFAULT_BONDS },
      career: { ...DEFAULT_CAREER },
      dailyDateKey: profile.dateKey,
      dailyContracts: profile.contracts.map((c) => ({ ...c })),
      onboardingComplete: false,
      useJoystick: false,
      rewards: NO_REWARDS_USED,
      care: NO_CARE,
    },
    settings: { ...DEFAULT_SETTINGS },
  }
}

function validateMoonbellSave(raw: unknown): MoonbellSaveData {
  const root = asRecord(raw)
  if (!root) {
    return createInitialMoonbellSave()
  }
  const profile = getDailyHauntProfile()
  const metaRec = asRecord(root.meta)
  const rawRelic = metaRec?.activeRelic
  const activeRelic: RelicId =
    typeof rawRelic === 'string' && VALID_RELIC_IDS.has(rawRelic)
      ? (rawRelic as RelicId)
      : profile.featuredRelic
  const { dailyDateKey, dailyContracts } = validateContracts(
    metaRec?.dailyDateKey,
    metaRec?.dailyContracts,
    getTodayDateKey(),
    profile.contracts,
  )
  const career = validateIntMap(
    metaRec?.career,
    CAREER_KEYS,
    Number.MAX_SAFE_INTEGER,
  ) as unknown as CareerStats
  const settingsRec = asRecord(root.settings)
  const settings = { ...DEFAULT_SETTINGS }
  for (const key of SETTINGS_KEYS) {
    settings[key] = readBool(settingsRec?.[key], DEFAULT_SETTINGS[key])
  }
  const run = validateRun(root.run)
  const moonCycle = clampInt(metaRec?.moonCycle, 1, Number.MAX_SAFE_INTEGER, 1)
  return {
    version: SAVE_VERSION,
    run,
    meta: {
      moonShards: clampInt(metaRec?.moonShards, 0, Number.MAX_SAFE_INTEGER, 0),
      moonCycle,
      activeRelic,
      upgrades: validateIntMap(metaRec?.upgrades, UPGRADE_KEYS, MAX_UPGRADE_LEVEL),
      bonds: validateIntMap(metaRec?.bonds, ALL_GHOST_ARCHETYPES, MAX_BOND_LEVEL),
      career,
      dailyDateKey,
      dailyContracts,
      onboardingComplete: readBool(metaRec?.onboardingComplete, career.totalServed >= 3),
      useJoystick: readBool(metaRec?.useJoystick, false),
      rewards: validateRewards(metaRec?.rewards),
      care: validateCare(metaRec?.care, run.level > 1 || run.score > 0 || moonCycle > 1),
    },
    settings,
  }
}

export function newCareer(
  prev: MoonbellSaveData,
  level: number,
  score: number,
  contracts: readonly DailyContract[],
): MoonbellSaveData {
  return {
    ...prev,
    run: { level, score },
    meta: {
      ...prev.meta,
      // A new career starts at zero, but the gift of today stays.
      moonShards: prev.meta.care.offer === 'away' ? WELCOME_GIFT : 0,
      moonCycle: 1,
      upgrades: { ...DEFAULT_UPGRADES },
      dailyContracts: contracts.map((c) => ({ ...c })),
    },
  }
}

export const moonbellSaveStore = createGameSaveStore<MoonbellSaveData>({
  key: STORAGE_KEY,
  legacyKey: LEGACY_STORAGE_KEY,
  version: SAVE_VERSION,
  createDefault: () => createInitialMoonbellSave(),
  validate: validateMoonbellSave,
  migrateLegacy: (legacy: LegacyRunData): MoonbellSaveData => ({
    ...createInitialMoonbellSave(),
    run: validateRun(legacy),
  }),
})
