import { getConfig, SHIFT_CONFIGS, type ShiftConfig } from '../config/rules.ts'
import type { HudTelemetry, InnUpgrades, ShiftSummary } from '../types.ts'

/** Returns the clamped ShiftConfig for a 1-based shift level. */
export function getShiftConfig(level: number): ShiftConfig {
  const normalized = Number.isFinite(level) ? Math.floor(level) : 1
  const idx = Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, normalized - 1))
  const cfg = SHIFT_CONFIGS[idx] ?? SHIFT_CONFIGS[0]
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
  const harmonyRatio = harmony / Math.max(1, maxHarmony)
  if (served >= targetServes && harmonyRatio >= 0.72) {
    return 3
  }
  if (served >= Math.max(2, targetServes - 2) && harmonyRatio >= 0.4) {
    return 2
  }
  return 1
}

export interface ShiftCompletionBonus {
  readonly timeBonus: number
  readonly shardBonus: number
}

/** Computes end-of-shift Harmony score bonus and star-scaled Moon-Shard bonus. */
export function computeShiftCompletionBonus(
  harmony: number,
  stars: number,
  moonCycle: number,
): ShiftCompletionBonus {
  const cycleScale = 1 + Math.max(0, moonCycle - 1) * 0.25
  return {
    timeBonus: Math.round(Math.max(0, harmony) * 5 * cycleScale),
    shardBonus: Math.round((15 + stars * 10) * cycleScale),
  }
}

export interface CreateShiftSummaryParams {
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
}

/** Builds a pure end-of-shift summary including stars, completion shard bonus, and career XP. */
export function createShiftSummary(params: CreateShiftSummaryParams): ShiftSummary {
  const cfg = getShiftConfig(params.shift)
  const targetServes = params.targetServes ?? cfg.targetServes
  const clampedHarmony = clampHarmony(params.harmony, params.maxHarmony)
  const stars = computeShiftStars(
    params.servedCount,
    targetServes,
    clampedHarmony,
    params.maxHarmony,
  )
  const { shardBonus } = computeShiftCompletionBonus(clampedHarmony, stars, params.moonCycle)
  const xpEarned =
    100 +
    params.servedCount * 25 +
    params.blessedCount * 40 +
    params.duoCount * 40 +
    params.keepsakesReunited * 50 +
    stars * 60 +
    Math.max(0, params.moonCycle - 1) * 75

  return {
    shift: cfg.shift,
    moonCycle: params.moonCycle,
    shiftName: params.shiftName,
    servedCount: params.servedCount,
    blessedCount: params.blessedCount,
    duoCount: params.duoCount,
    keepsakesReunited: params.keepsakesReunited,
    propsCalmed: params.propsCalmed,
    shardsEarned: params.shardsEarned + shardBonus,
    xpEarned,
    harmonyRemaining: Math.round(clampedHarmony),
    stars,
    bestStreak: params.bestStreak,
  }
}

export interface StationCapacity {
  readonly traySlots: number
  readonly maxConcurrentGuests: number
  readonly maxActiveHaunts: number
  readonly cauldronCount: number
  readonly tableCount: number
  readonly familiarPounceRange: number
}

/** Computes effective shift & upgrade capacities for tray, dining room, poltergeists, and Mochi Familiar. */
export function getEffectiveStationCapacity(
  shift: number,
  upgrades?: Partial<InnUpgrades>,
): StationCapacity {
  const cfg = getShiftConfig(shift)
  const spiritCatLevel = Math.max(0, upgrades?.spiritCat ?? 0)
  return {
    traySlots: 2,
    maxConcurrentGuests: cfg.maxConcurrentGuests,
    maxActiveHaunts: cfg.shift >= 4 ? 2 : 1,
    cauldronCount: 3,
    tableCount: 4,
    familiarPounceRange: spiritCatLevel > 0 ? 4.0 + spiritCatLevel * 0.55 : 0,
  }
}
