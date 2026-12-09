// Priority-aware, combo-scaling tactile haptic feedback engine with choreographed patterns.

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

interface PatternSpec {
  vibe: number | number[]
  priority: number // 1 = micro-detent, 2 = standard action, 3 = big payoff/impact
  holdMs: number // protects important patterns from being overwritten mid-burst
}

const PATTERN_SPECS: Record<HapticPattern, PatternSpec> = {
  // Subtle micro-detents (Apple Taptic Engine selection style)
  detent: { vibe: 6, priority: 1, holdMs: 45 },
  stickGrab: { vibe: 8, priority: 1, holdMs: 45 },
  stickEdge: { vibe: 5, priority: 1, holdMs: 90 },
  dashReady: { vibe: 7, priority: 1, holdMs: 50 },
  ectoSquelch: { vibe: [10, 22, 8], priority: 1, holdMs: 80 },
  tap: { vibe: 10, priority: 1, holdMs: 36 },

  // Tactile core gameplay actions
  brew: { vibe: [9, 18, 11, 18, 22], priority: 2, holdMs: 110 },
  serve: { vibe: [12, 20, 20], priority: 2, holdMs: 110 },
  dash: { vibe: [18, 14, 10], priority: 2, holdMs: 90 },
  bell: { vibe: [22, 26, 13, 28, 8, 30, 5], priority: 2, holdMs: 160 },
  hauntAlert: { vibe: [14, 34, 18], priority: 2, holdMs: 100 },
  keepsakeReveal: { vibe: [10, 18, 14, 18, 26], priority: 2, holdMs: 130 },
  keepsakePickup: { vibe: [12, 16, 20, 14, 10], priority: 2, holdMs: 120 },
  cleanse: { vibe: [10, 14, 13, 14, 28], priority: 3, holdMs: 140 },
  error: { vibe: [28, 30, 28], priority: 2, holdMs: 110 },

  // High-gratification physical impacts & payoffs
  calmProp: { vibe: [34, 72, 16, 52, 9], priority: 3, holdMs: 210 }, // slam + 2 wood bounces!
  keepsakeReunite: { vibe: [16, 20, 22, 20, 28, 22, 46], priority: 3, holdMs: 240 },
  fever: { vibe: [14, 16, 18, 16, 24, 16, 36], priority: 3, holdMs: 220 },
  witchingHour: { vibe: [36, 70, 36], priority: 3, holdMs: 220 },
  harmonyHit: { vibe: [48, 32, 34], priority: 3, holdMs: 180 },
  upgrade: { vibe: [14, 18, 18, 18, 24, 18, 38], priority: 3, holdMs: 220 },
  victory: { vibe: [18, 24, 22, 24, 28, 24, 52], priority: 3, holdMs: 280 },
}

type HapticListener = (pattern: HapticPattern, priority: number) => void

class HapticsEngine {
  private enabled = true
  private lockUntil = 0
  private lockPriority = 0
  private listeners = new Set<HapticListener>()

  setEnabled(value: boolean) {
    this.enabled = value
  }

  isEnabled(): boolean {
    return this.enabled
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.trigger('brew')
    }
    return this.enabled
  }

  subscribe(listener: HapticListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private fireVibe(vibe: number | number[]) {
    if (typeof navigator === 'undefined') return
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(vibe)
      }
    } catch {
      // Gracefully no-op on unsupported browsers
    }
  }

  trigger(pattern: HapticPattern) {
    if (!this.enabled) return
    const spec = PATTERN_SPECS[pattern]
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()

    // Respect higher-priority haptic sequences so micro-detents never cancel big payoffs
    if (now < this.lockUntil && spec.priority < this.lockPriority) {
      return
    }
    if (now < this.lockUntil && spec.priority === 1) {
      return
    }

    this.lockUntil = now + spec.holdMs
    this.lockPriority = spec.priority

    this.fireVibe(spec.vibe)
    this.listeners.forEach((fn) => fn(pattern, spec.priority))
  }

  /** Combo-escalating serving haptic — gets noticeably richer & punchier as streak climbs! */
  triggerServe(streak: number) {
    if (!this.enabled) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const clamped = Math.max(1, Math.min(6, streak))
    let vibe: number[]
    let holdMs: number

    if (clamped === 1) {
      vibe = [12, 20, 20]
      holdMs = 110
    } else if (clamped === 2) {
      vibe = [10, 16, 16, 16, 26]
      holdMs = 140
    } else if (clamped === 3) {
      vibe = [12, 15, 16, 15, 22, 16, 36]
      holdMs = 190
    } else {
      // 4x+ high-streak euphoric crescendo pulse!
      vibe = [12, 14, 16, 14, 22, 14, 28, 16, 42]
      holdMs = 230
    }

    this.lockUntil = now + holdMs
    this.lockPriority = 3
    this.fireVibe(vibe)
    this.listeners.forEach((fn) => fn('serve', 3))
  }
}

export const haptics = new HapticsEngine()
