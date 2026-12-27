import { PER_ROOM } from './levels.ts'

export const ACHIEVEMENT_COUNT = 12
export const ALL_ACHIEVEMENTS_MASK = (1 << ACHIEVEMENT_COUNT) - 1

/** Fields from a Spectral Save used to evaluate achievement progress. */
export interface AchievementProgressSource {
  readonly stars: readonly number[]
  readonly dailyStreak: number
  readonly freed: number
  readonly combo: number
  readonly gapShots: number
  readonly wispsCaught: number
  readonly bossWins: number
  readonly unlockedAchievements: number
}

export interface AchievementDef {
  readonly bit: number
  readonly id: string
  readonly title: string
  readonly goal: string
  readonly target: number
  readonly progress: (save: AchievementProgressSource) => number
}

export const clearedLevels = (stars: readonly number[]): number =>
  stars.reduce((n, v) => n + (v > 0 ? 1 : 0), 0)

export const drawingRoomCleared = (stars: readonly number[]): number =>
  stars.slice(0, PER_ROOM).reduce((n, v) => n + (v > 0 ? 1 : 0), 0)

const sumStars = (stars: readonly number[]): number => stars.reduce((a, b) => a + b, 0)

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    bit: 0,
    id: 'first_rest',
    title: 'First Rest',
    goal: 'Clear your first level',
    target: 1,
    progress: (s) => clearedLevels(s.stars),
  },
  {
    bit: 1,
    id: 'drawing_room',
    title: 'Drawing Room',
    goal: 'Clear all 5 Drawing Room levels',
    target: 5,
    progress: (s) => drawingRoomCleared(s.stars),
  },
  {
    bit: 2,
    id: 'halfway_house',
    title: 'Halfway House',
    goal: 'Clear 30 campaign levels',
    target: 30,
    progress: (s) => clearedLevels(s.stars),
  },
  {
    bit: 3,
    id: 'manor_cleared',
    title: 'Manor Cleared',
    goal: 'Clear all 60 campaign levels',
    target: 60,
    progress: (s) => clearedLevels(s.stars),
  },
  {
    bit: 4,
    id: 'star_collector',
    title: 'Star Collector',
    goal: 'Earn 90 campaign stars',
    target: 90,
    progress: (s) => sumStars(s.stars),
  },
  {
    bit: 5,
    id: 'perfect_procession',
    title: 'Perfect Procession',
    goal: 'Earn all 180 campaign stars',
    target: 180,
    progress: (s) => sumStars(s.stars),
  },
  {
    bit: 6,
    id: 'host_vanquisher',
    title: 'Host Vanquisher',
    goal: 'Defeat The Host in a boss level',
    target: 1,
    progress: (s) => s.bossWins,
  },
  {
    bit: 7,
    id: 'chain_virtuoso',
    title: 'Chain Virtuoso',
    goal: 'Reach a 5x chain combo',
    target: 5,
    progress: (s) => s.combo,
  },
  {
    bit: 8,
    id: 'gap_sniper',
    title: 'Gap Sniper',
    goal: 'Score 10 gap shots',
    target: 10,
    progress: (s) => s.gapShots,
  },
  {
    bit: 9,
    id: 'wisp_catcher',
    title: 'Wisp Catcher',
    goal: 'Catch 10 wandering wisps',
    target: 10,
    progress: (s) => s.wispsCaught,
  },
  {
    bit: 10,
    id: 'daily_devotee',
    title: 'Daily Devotee',
    goal: 'Reach a 3-day Daily streak',
    target: 3,
    progress: (s) => s.dailyStreak,
  },
  {
    bit: 11,
    id: 'endless_lantern',
    title: 'Endless Lantern',
    goal: 'Free 500 ghosts total',
    target: 500,
    progress: (s) => s.freed,
  },
]

export const achievementUnlocked = (
  def: AchievementDef,
  save: AchievementProgressSource,
): boolean => (save.unlockedAchievements & (1 << def.bit)) !== 0 || def.progress(save) >= def.target

/** Progress clamped to `[0, def.target]`. A trophy that the player has stays full. */
export const achievementProgress = (def: AchievementDef, save: AchievementProgressSource): number =>
  achievementUnlocked(def, save)
    ? def.target
    : Math.max(0, Math.min(def.target, Math.floor(def.progress(save))))

/** Computes the 12-bit mask of achievements satisfied by stats or already unlocked. */
export function achievementMask(save: AchievementProgressSource): number {
  let mask = save.unlockedAchievements & ALL_ACHIEVEMENTS_MASK
  for (const def of ACHIEVEMENTS) {
    if (def.progress(save) >= def.target) {
      mask |= 1 << def.bit
    }
  }
  return mask
}

/** Counts unlocked achievement bits in a save or raw mask. */
export function unlockedCount(saveOrMask: AchievementProgressSource | number): number {
  let mask =
    (typeof saveOrMask === 'number' ? saveOrMask : achievementMask(saveOrMask)) &
    ALL_ACHIEVEMENTS_MASK
  let count = 0
  while (mask !== 0) {
    count += mask & 1
    mask >>>= 1
  }
  return count
}

/** The trophies whose bits are in `mask`. */
export const trophiesIn = (mask: number): readonly AchievementDef[] =>
  ACHIEVEMENTS.filter((def) => (mask & (1 << def.bit)) !== 0)

/** The locked trophy that is nearest to its goal, so a result always shows something almost done. */
export function nextTrophy(save: AchievementProgressSource): AchievementDef | null {
  let best: AchievementDef | null = null
  let most = 0 // a trophy without any progress is not near
  for (const def of ACHIEVEMENTS) {
    const part = achievementProgress(def, save) / def.target
    if (!achievementUnlocked(def, save) && part > most) {
      best = def
      most = part
    }
  }
  return best
}
