import { type HapticPatternSpec, HapticsBaseEngine } from '../../shared/platform/haptics.ts'

export type HapticPattern =
  | 'tap'
  | 'detent'
  | 'stickGrab'
  | 'stickEdge'
  | 'brew'
  | 'serve'
  | 'bell'
  | 'keepsakeReveal'
  | 'keepsakePickup'
  | 'keepsakeReunite'
  | 'calmProp'
  | 'dash'
  | 'dashReady'
  | 'cleanse'
  | 'ectoSquelch'
  | 'hauntAlert'
  | 'fever'
  | 'witchingHour'
  | 'error'
  | 'harmonyHit'
  | 'upgrade'
  | 'victory'

const PATTERN_SPECS: Record<HapticPattern, HapticPatternSpec> = {
  // Subtle micro-detents (Apple Taptic Engine selection style)
  detent: { vibe: 6, priority: 1, holdMs: 45, nativeSelection: true },
  stickGrab: { vibe: 8, priority: 1, holdMs: 45, nativeImpact: 'light' },
  stickEdge: { vibe: 5, priority: 1, holdMs: 90, nativeSelection: true },
  dashReady: { vibe: 7, priority: 1, holdMs: 50, nativeSelection: true },
  ectoSquelch: { vibe: [10, 22, 8], priority: 1, holdMs: 80, nativeImpact: 'light' },
  tap: { vibe: 10, priority: 1, holdMs: 36, nativeImpact: 'light' },

  // Tactile core gameplay actions
  brew: { vibe: [9, 18, 11, 18, 22], priority: 2, holdMs: 110, nativeImpact: 'medium' },
  serve: { vibe: [12, 20, 20], priority: 2, holdMs: 110, nativeImpact: 'medium' },
  dash: { vibe: [18, 14, 10], priority: 2, holdMs: 90, nativeImpact: 'medium' },
  bell: { vibe: [22, 26, 13, 28, 8, 30, 5], priority: 2, holdMs: 160, nativeImpact: 'heavy' },
  hauntAlert: { vibe: [14, 34, 18], priority: 2, holdMs: 100, nativeNotification: 'warning' },
  keepsakeReveal: {
    vibe: [10, 18, 14, 18, 26],
    priority: 2,
    holdMs: 130,
    nativeNotification: 'success',
  },
  keepsakePickup: {
    vibe: [12, 16, 20, 14, 10],
    priority: 2,
    holdMs: 120,
    nativeImpact: 'medium',
  },
  cleanse: { vibe: [10, 14, 13, 14, 28], priority: 3, holdMs: 140, nativeImpact: 'medium' },
  error: { vibe: [28, 30, 28], priority: 2, holdMs: 110, nativeNotification: 'error' },

  // High-gratification physical impacts & payoffs
  calmProp: {
    vibe: [34, 72, 16, 52, 9],
    priority: 3,
    holdMs: 210,
    nativeImpact: 'heavy',
  },
  keepsakeReunite: {
    vibe: [16, 20, 22, 20, 28, 22, 46],
    priority: 3,
    holdMs: 240,
    nativeNotification: 'success',
  },
  fever: {
    vibe: [14, 16, 18, 16, 24, 16, 36],
    priority: 3,
    holdMs: 220,
    nativeNotification: 'success',
  },
  witchingHour: { vibe: [36, 70, 36], priority: 3, holdMs: 220, nativeNotification: 'warning' },
  harmonyHit: { vibe: [48, 32, 34], priority: 3, holdMs: 180, nativeNotification: 'error' },
  upgrade: {
    vibe: [14, 18, 18, 18, 24, 18, 38],
    priority: 3,
    holdMs: 220,
    nativeNotification: 'success',
  },
  victory: {
    vibe: [18, 24, 22, 24, 28, 24, 52],
    priority: 3,
    holdMs: 280,
    nativeNotification: 'success',
  },
}

const SERVE_TIER_SPECS: readonly HapticPatternSpec[] = [
  { vibe: [12, 20, 20], priority: 3, holdMs: 110, nativeImpact: 'medium' },
  { vibe: [10, 16, 16, 16, 26], priority: 3, holdMs: 140, nativeImpact: 'medium' },
  { vibe: [12, 15, 16, 15, 22, 16, 36], priority: 3, holdMs: 190, nativeImpact: 'heavy' },
  {
    vibe: [12, 14, 16, 14, 22, 14, 28, 16, 42],
    priority: 3,
    holdMs: 230,
    nativeNotification: 'success',
  },
]

class ManorHapticsEngine extends HapticsBaseEngine {
  trigger(pattern: HapticPattern): void {
    this.dispatchSpec(PATTERN_SPECS[pattern])
  }

  /** Combo-escalating serving haptic — gets noticeably richer & punchier as streak climbs! */
  triggerServe(streak: number): void {
    const idx = Math.max(0, Math.min(SERVE_TIER_SPECS.length - 1, Math.floor(streak) - 1))
    this.dispatchSpec(SERVE_TIER_SPECS[idx])
  }
}

export const haptics = new ManorHapticsEngine()
