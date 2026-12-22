// Spectral Sort — shared difficulty profiles (campaign, Daily, Weekly, Endless).
// Four exposed tiers; NORMAL is the balanced baseline and every system reads
// these tables so survival pressure, firing cadence, grace and scoring stay
// in lockstep across modes.

export const DIFFICULTY_COUNT: i32 = 4;
export const DIFF_NOVICE: i32 = 0;
export const DIFF_NORMAL: i32 = 1;
export const DIFF_HARD: i32 = 2;
export const DIFF_NIGHTMARE: i32 = 3;

export const DIFF_NAMES: StaticArray<string> = [
    "NOVICE",
    "NORMAL",
    "HARD",
    "NIGHTMARE",
];

// Chain speed multiplier applied to the mode/level base world speed.
export const DIFF_SPEED: StaticArray<f32> = [0.82, 1.05, 1.30, 1.55];

// End-of-wave pressure: extra fraction of chain speed at full level progress.
// (Endless uses its own wave ramp instead.)
export const DIFF_RAMP: StaticArray<f32> = [0.06, 0.14, 0.18, 0.22];

// Seconds between shots.
export const DIFF_COOLDOWN: StaticArray<f32> = [0.13, 0.16, 0.18, 0.20];

// Maximum candles (lives) after applying the level/profile cap.
export const DIFF_LIVES: StaticArray<i32> = [3, 3, 2, 1];

// Post-breach recovery: chain speed factor and how long it lasts.
export const DIFF_GRACE_SPEED: StaticArray<f32> = [0.50, 0.66, 0.82, 0.96];
export const DIFF_GRACE_TIME: StaticArray<f32> = [0.95, 0.72, 0.52, 0.34];

// Seconds a combo survives without a pop.
export const DIFF_COMBO_TIME: StaticArray<f32> = [4.6, 3.8, 3.0, 2.3];

// Score percentage (NORMAL = 100).
export const DIFF_SCORE_PCT: StaticArray<i32> = [80, 100, 130, 165];

// Endless hazard distribution (rolls out of 1000): veiled below veilCut,
// wildcard below wildCut, cursed below cursedCut.
export const DIFF_ENDLESS_VEIL_CUT: StaticArray<i32> = [35, 60, 75, 95];
export const DIFF_ENDLESS_WILD_CUT: StaticArray<i32> = [105, 100, 105, 110];
export const DIFF_ENDLESS_CURSE_CUT: StaticArray<i32> = [125, 130, 165, 190];

// Cleared-orb thresholds for unlocking 4 then 5 colors in Midnight Loop.
export const DIFF_ENDLESS_FOUR_AT: StaticArray<i32> = [16, 10, 7, 4];
export const DIFF_ENDLESS_FIVE_AT: StaticArray<i32> = [42, 28, 20, 14];

export function difficultyClamp(d: i32): i32 {
    if (d < 0) { return 0; }
    if (d >= DIFFICULTY_COUNT) { return DIFFICULTY_COUNT - 1; }
    return d;
}
