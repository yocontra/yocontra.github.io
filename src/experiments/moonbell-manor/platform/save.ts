import { createGameSaveStore, type LegacyRunData } from '../../shared/platform/storage.ts'
import type { GameSettings } from '../../shared/types.ts'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { ALL_GHOST_ARCHETYPES, MANOR_RELICS } from '../config/catalog.ts'
import { getDailyHauntProfile } from '../config/daily.ts'
import { MAX_BOND_LEVEL, MAX_UPGRADE_LEVEL, TOTAL_SHIFTS } from '../config/rules.ts'
import type {
  CareerStats,
  DailyContract,
  GuestbookBonds,
  InnUpgradeId,
  InnUpgrades,
  RelicId,
} from '../types.ts'

export interface MoonbellRunSave {
  readonly level: number
  readonly score: number
}

export interface MoonbellMetaSave {
  readonly moonShards: number
  readonly moonCycle: number
  readonly activeRelic: RelicId
  readonly upgrades: InnUpgrades
  readonly bonds: GuestbookBonds
  readonly career: CareerStats
  readonly dailyDateKey: string
  readonly dailyContracts: DailyContract[]
  readonly onboardingComplete: boolean
}

export interface MoonbellSaveData {
  readonly version: number
  readonly run: MoonbellRunSave
  readonly meta: MoonbellMetaSave
  readonly settings: GameSettings
}

const SAVE_VERSION = 2
const STORAGE_KEY = 'contra.io/games/moonbell-manor/save:v2'
const LEGACY_STORAGE_KEY = 'contra.io/experiments/ghostlight-inn/run:v1'

export const DEFAULT_UPGRADES: InnUpgrades = {
  copperKettle: 0,
  gramophone: 0,
  spiritCat: 0,
  chandelier: 0,
}

export const DEFAULT_BONDS: GuestbookBonds = {
  gentleman: 0,
  countess: 0,
  sailor: 0,
  bookworm: 0,
  automaton: 0,
  botanist: 0,
  musician: 0,
  chef: 0,
  vip: 0,
}

export const DEFAULT_CAREER: CareerStats = {
  totalServed: 0,
  totalBlessed: 0,
  totalDuos: 0,
  totalKeepsakes: 0,
  totalCalmed: 0,
  totalCleansed: 0,
  bestStreak: 0,
  threeStarShifts: 0,
  xp: 0,
}

export const DEFAULT_SETTINGS: GameSettings = {
  sfxMuted: false,
  musicMuted: false,
  hapticsOn: true,
  assistOn: false,
}

const UPGRADE_KEYS: readonly InnUpgradeId[] = [
  'copperKettle',
  'gramophone',
  'spiritCat',
  'chandelier',
]

const VALID_RELIC_IDS = new Set<string>(MANOR_RELICS.map((r) => r.id))

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback
  }
  return Math.max(min, Math.min(max, Math.floor(value)))
}

function readBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function validateRun(raw: unknown): MoonbellRunSave {
  const rec = asRecord(raw)
  return {
    level: clampInt(rec?.level, 1, TOTAL_SHIFTS, 1),
    score: clampInt(rec?.score, 0, Number.MAX_SAFE_INTEGER, 0),
  }
}

function validateUpgrades(raw: unknown): InnUpgrades {
  const rec = asRecord(raw)
  const out: InnUpgrades = { ...DEFAULT_UPGRADES }
  for (const key of UPGRADE_KEYS) {
    out[key] = clampInt(rec?.[key], 0, MAX_UPGRADE_LEVEL, 0)
  }
  return out
}

function validateBonds(raw: unknown): GuestbookBonds {
  const rec = asRecord(raw)
  const out: GuestbookBonds = { ...DEFAULT_BONDS }
  for (const key of ALL_GHOST_ARCHETYPES) {
    out[key] = clampInt(rec?.[key], 0, MAX_BOND_LEVEL, 0)
  }
  return out
}

function validateCareer(raw: unknown): CareerStats {
  const rec = asRecord(raw)
  return {
    totalServed: clampInt(rec?.totalServed, 0, Number.MAX_SAFE_INTEGER, 0),
    totalBlessed: clampInt(rec?.totalBlessed, 0, Number.MAX_SAFE_INTEGER, 0),
    totalDuos: clampInt(rec?.totalDuos, 0, Number.MAX_SAFE_INTEGER, 0),
    totalKeepsakes: clampInt(rec?.totalKeepsakes, 0, Number.MAX_SAFE_INTEGER, 0),
    totalCalmed: clampInt(rec?.totalCalmed, 0, Number.MAX_SAFE_INTEGER, 0),
    totalCleansed: clampInt(rec?.totalCleansed, 0, Number.MAX_SAFE_INTEGER, 0),
    bestStreak: clampInt(rec?.bestStreak, 0, Number.MAX_SAFE_INTEGER, 0),
    threeStarShifts: clampInt(rec?.threeStarShifts, 0, Number.MAX_SAFE_INTEGER, 0),
    xp: clampInt(rec?.xp, 0, Number.MAX_SAFE_INTEGER, 0),
  }
}

function validateContracts(
  rawDateKey: unknown,
  rawContracts: unknown,
  todayKey: string,
  templateContracts: readonly DailyContract[],
): { dailyDateKey: string; dailyContracts: DailyContract[] } {
  if (rawDateKey !== todayKey || !Array.isArray(rawContracts)) {
    return {
      dailyDateKey: todayKey,
      dailyContracts: templateContracts.map((c) => ({ ...c })),
    }
  }
  const byId = new Map<string, Record<string, unknown>>()
  for (const entry of rawContracts) {
    const rec = asRecord(entry)
    if (rec && typeof rec.id === 'string') {
      byId.set(rec.id, rec)
    }
  }
  const merged = templateContracts.map((tpl) => {
    const saved = byId.get(tpl.id)
    if (!saved) {
      return { ...tpl }
    }
    const progress = clampInt(saved.progress, 0, tpl.target, 0)
    const claimed = progress >= tpl.target ? readBool(saved.claimed, false) : false
    return { ...tpl, progress, claimed }
  })
  return {
    dailyDateKey: todayKey,
    dailyContracts: merged,
  }
}

function validateSettings(raw: unknown): GameSettings {
  const rec = asRecord(raw)
  return {
    sfxMuted: readBool(rec?.sfxMuted, DEFAULT_SETTINGS.sfxMuted),
    musicMuted: readBool(rec?.musicMuted, DEFAULT_SETTINGS.musicMuted),
    hapticsOn: readBool(rec?.hapticsOn, DEFAULT_SETTINGS.hapticsOn),
    assistOn: readBool(rec?.assistOn, DEFAULT_SETTINGS.assistOn),
  }
}

/** Creates a fresh validated initial save state seeded for today's Moon Phase. */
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
    },
    settings: { ...DEFAULT_SETTINGS },
  }
}

function validateMoonbellSave(raw: unknown): MoonbellSaveData {
  const root = asRecord(raw)
  if (!root) {
    return createInitialMoonbellSave()
  }
  const todayKey = getTodayDateKey()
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
    todayKey,
    profile.contracts,
  )

  const career = validateCareer(metaRec?.career)
  const onboardingComplete = readBool(metaRec?.onboardingComplete, career.totalServed >= 3)

  return {
    version: SAVE_VERSION,
    run: validateRun(root.run),
    meta: {
      moonShards: clampInt(metaRec?.moonShards, 0, Number.MAX_SAFE_INTEGER, 0),
      moonCycle: clampInt(metaRec?.moonCycle, 1, Number.MAX_SAFE_INTEGER, 1),
      activeRelic,
      upgrades: validateUpgrades(metaRec?.upgrades),
      bonds: validateBonds(metaRec?.bonds),
      career,
      dailyDateKey,
      dailyContracts,
      onboardingComplete,
    },
    settings: validateSettings(root.settings),
  }
}

function migrateLegacyRun(legacy: LegacyRunData): MoonbellSaveData {
  const initial = createInitialMoonbellSave()
  return {
    ...initial,
    run: {
      level: clampInt(legacy.level, 1, TOTAL_SHIFTS, 1),
      score: clampInt(legacy.score, 0, Number.MAX_SAFE_INTEGER, 0),
    },
  }
}

/** Validated, host-bridge-backed persistent save store for Moonbell Manor. */
export const moonbellSaveStore = createGameSaveStore<MoonbellSaveData>({
  key: STORAGE_KEY,
  legacyKey: LEGACY_STORAGE_KEY,
  version: SAVE_VERSION,
  createDefault: () => createInitialMoonbellSave(),
  validate: validateMoonbellSave,
  migrateLegacy: migrateLegacyRun,
})
