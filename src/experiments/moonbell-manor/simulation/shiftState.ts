import { getConfig, SHIFT_CONFIGS, type ShiftConfig } from '../config/rules.ts'
import type {
  CareerStats,
  DailyContract,
  HudTelemetry,
  InnUpgrades,
  ProgressEvent,
  ShiftSummary,
} from '../types.ts'

/** Returns the clamped ShiftConfig for a 1-based shift level. */
export function getShiftConfig(level: number): ShiftConfig {
  const n = Number.isFinite(level) ? Math.floor(level) : 1
  const cfg =
    SHIFT_CONFIGS[Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, n - 1))] ?? SHIFT_CONFIGS[0]
  if (!cfg) {
    throw new Error('Moonbell Manor requires at least one ShiftConfig')
  }
  return cfg
}

/** Clamps Manor Harmony cleanly within `[0, maxHarmony]`. */
export function clampHarmony(value: number, maxHarmony = getConfig('maxHarmony')): number {
  if (!Number.isFinite(value)) {
    return 0
  }
  const ceiling = Number.isFinite(maxHarmony) && maxHarmony > 0 ? maxHarmony : 0
  return Math.max(0, Math.min(ceiling, value))
}

/** Creates the initial HUD telemetry snapshot for the start of a midnight shift. */
export function createInitialHud(level: number): HudTelemetry {
  const cfg = getShiftConfig(level)
  const maxHarmony = getConfig('maxHarmony')
  return {
    harmony: maxHarmony,
    maxHarmony,
    timeLeft: getConfig('shiftDuration') + cfg.durationBonus,
    served: 0,
    targetServes: cfg.targetServes,
    streak: 0,
    tray: [],
    heldItem: { kind: 'none' },
    toast: '',
    toastTone: 'gold',
    bellReady: true,
    bellNeeded: false,
    dashReady: true,
    activeHaunts: 0,
    keepsakeActive: false,
    keepsakeRevealed: false,
    contextActionLabel: 'Act',
    contextActionTone: 'idle',
    contextPrompt: '',
    witchingHour: false,
    lastCall: false,
    feverActive: false,
    ectoCount: 0,
    surgeEventName: '',
  }
}

/** Computes the 1–3 star rating for a completed shift from serves and remaining harmony. */
export function computeShiftStars(
  served: number,
  targetServes: number,
  harmony: number,
  maxHarmony: number,
): number {
  const r = harmony / Math.max(1, maxHarmony)
  if (served >= targetServes && r >= 0.72) {
    return 3
  }
  if (served >= Math.max(2, targetServes - 2) && r >= 0.4) {
    return 2
  }
  return 1
}

/** Computes end-of-shift Harmony score bonus and star-scaled Moon-Shard bonus. */
export function computeShiftCompletionBonus(harmony: number, stars: number, moonCycle: number) {
  const cycleScale = 1 + Math.max(0, moonCycle - 1) * 0.25
  return {
    timeBonus: Math.round(Math.max(0, harmony) * 5 * cycleScale),
    shardBonus: Math.round((15 + stars * 10) * cycleScale),
  }
}

/** Builds a pure end-of-shift summary including stars, completion shard bonus, and career XP. */
export function createShiftSummary(p: {
  readonly shift: number
  readonly moonCycle: number
  readonly shiftName: string
  readonly servedCount: number
  readonly blessedCount: number
  readonly duoCount: number
  readonly keepsakesReunited: number
  readonly propsCalmed: number
  readonly shardsEarned: number
  readonly harmony: number
  readonly maxHarmony: number
  readonly bestStreak: number
  readonly targetServes?: number
}): ShiftSummary {
  const cfg = getShiftConfig(p.shift)
  const h = clampHarmony(p.harmony, p.maxHarmony)
  const stars = computeShiftStars(
    p.servedCount,
    p.targetServes ?? cfg.targetServes,
    h,
    p.maxHarmony,
  )
  const { shardBonus } = computeShiftCompletionBonus(h, stars, p.moonCycle)
  const xpEarned =
    100 +
    p.servedCount * 25 +
    p.blessedCount * 40 +
    p.duoCount * 40 +
    p.keepsakesReunited * 50 +
    stars * 60 +
    Math.max(0, p.moonCycle - 1) * 75
  return {
    shift: cfg.shift,
    moonCycle: p.moonCycle,
    shiftName: p.shiftName,
    servedCount: p.servedCount,
    blessedCount: p.blessedCount,
    duoCount: p.duoCount,
    keepsakesReunited: p.keepsakesReunited,
    propsCalmed: p.propsCalmed,
    shardsEarned: p.shardsEarned + shardBonus,
    xpEarned,
    harmonyRemaining: Math.round(h),
    stars,
    bestStreak: p.bestStreak,
  }
}

/** Computes effective shift & upgrade capacities for tray, dining room, poltergeists, and Mochi Familiar. */
export function getEffectiveStationCapacity(shift: number, upgrades?: Partial<InnUpgrades>) {
  const cfg = getShiftConfig(shift)
  const cat = Math.max(0, upgrades?.spiritCat ?? 0)
  return {
    traySlots: 2,
    maxConcurrentGuests: cfg.maxConcurrentGuests,
    maxActiveHaunts: cfg.shift >= 4 ? 2 : 1,
    cauldronCount: 3,
    tableCount: 4,
    familiarPounceRange: cat > 0 ? 4.0 + cat * 0.55 : 0,
  }
}

const CONTRACT_CAREER_KEY: Record<ProgressEvent, keyof CareerStats | null> = {
  serve_teas: 'totalServed',
  bless_offerings: null,
  deliver_blessed: 'totalBlessed',
  complete_duos: 'totalDuos',
  reunite_keepsakes: 'totalKeepsakes',
  calm_props: 'totalCalmed',
  cleanse_ecto: 'totalCleansed',
}

// The daily Hearth task counts the ritual. Career trophies count deliveries.
export function advanceGoals(
  { career, dailyContracts }: { career: CareerStats; dailyContracts: DailyContract[] },
  kind: ProgressEvent,
  streak = 0,
) {
  const key = CONTRACT_CAREER_KEY[kind]
  return {
    career: key
      ? {
          ...career,
          [key]: career[key] + 1,
          bestStreak: Math.max(career.bestStreak, streak),
          ...(kind === 'reunite_keepsakes' ? { totalServed: career.totalServed + 1 } : {}),
        }
      : career,
    dailyContracts: dailyContracts.map((e) =>
      e.id === kind ? { ...e, progress: Math.min(e.target, e.progress + 1) } : e,
    ),
  }
}
