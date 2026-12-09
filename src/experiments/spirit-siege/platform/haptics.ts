import { HapticsBaseEngine } from '../../shared/platform/haptics.ts'

class SpiritSiegeHaptics extends HapticsBaseEngine {
  private lastPopAt = 0

  /** Ultra-crisp UI detent tick for switches, filters, target-rule cycle, and speed toggles. */
  tick(): void {
    this.dispatchSpec({ vibe: 8, priority: 1, holdMs: 22, nativeSelection: true })
  }

  /** Snappy selection tap for tiles, towers, and primary buttons. */
  tap(): void {
    this.dispatchSpec({ vibe: 12, priority: 1, holdMs: 24, nativeImpact: 'light' })
  }

  /** Satisfying crisp bubble-pop pulse on ghost banishment (cleanly throttled for rapid chains). */
  pop(streak = 0): void {
    const now = typeof performance === 'undefined' ? Date.now() : performance.now()
    if (now - this.lastPopAt < 85) {
      return
    }
    this.lastPopAt = now
    const dur = Math.min(18, 9 + Math.min(4, streak) * 2)
    this.dispatchPulse(dur, 40, { impact: 'light' })
  }

  /** Weighted stone-drop thud + snap when placing a tower on the yard. */
  build(): void {
    this.dispatchSpec({ vibe: [14, 18, 34], priority: 2, holdMs: 36, nativeImpact: 'medium' })
  }

  /** Crisp coin-pouch triple rattle when selling a tower. */
  sell(): void {
    this.dispatchSpec({
      vibe: [10, 22, 10, 22, 16],
      priority: 2,
      holdMs: 40,
      nativeImpact: 'medium',
    })
  }

  /** Escalating celebratory tactile cadence scaling with tower upgrade level (Lv.2..5). */
  upgrade(level = 2): void {
    if (level >= 5) {
      this.dispatchSpec({
        vibe: [18, 18, 26, 18, 38, 22, 76],
        priority: 3,
        holdMs: 50,
        nativeNotification: 'success',
      })
    } else if (level === 4) {
      this.dispatchSpec({
        vibe: [16, 18, 24, 18, 52],
        priority: 3,
        holdMs: 48,
        nativeNotification: 'success',
      })
    } else if (level === 3) {
      this.dispatchSpec({
        vibe: [14, 18, 22, 18, 42],
        priority: 2,
        holdMs: 45,
        nativeImpact: 'heavy',
      })
    } else {
      this.dispatchSpec({ vibe: [12, 20, 28], priority: 2, holdMs: 40, nativeImpact: 'medium' })
    }
  }

  /** Snappy elemental combo snap (Ice Break / Shock Chain), intensifying with combo streak. */
  combo(streak = 1): void {
    const tail = Math.min(58, 28 + Math.max(0, streak - 1) * 7)
    this.dispatchSpec({
      vibe: [16, 16, tail],
      priority: 2,
      holdMs: 65,
      nativeImpact: 'medium',
    })
  }

  /** Heavy resonant shockwave slam for Shock Bell or Speed Boost active powers. */
  power(): void {
    this.dispatchSpec({
      vibe: [42, 22, 20, 18, 72],
      priority: 3,
      holdMs: 55,
      nativeImpact: 'heavy',
    })
  }

  /** Euphoric cascading pulse for Golden Ghost Wisp jackpots, Perks & Daily Goal claims. */
  jackpot(): void {
    this.dispatchSpec({
      vibe: [12, 18, 16, 18, 24, 18, 46],
      priority: 3,
      holdMs: 45,
      nativeNotification: 'success',
    })
  }

  /** Firm marching double-thump announcing a new round launch. */
  waveStart(): void {
    this.dispatchSpec({ vibe: [18, 28, 30], priority: 2, holdMs: 45, nativeImpact: 'medium' })
  }

  /** Relieved celebratory double-lift when clearing a round. */
  waveClear(): void {
    this.dispatchSpec({
      vibe: [14, 22, 36],
      priority: 2,
      holdMs: 55,
      nativeNotification: 'success',
    })
  }

  /** Low ominous double-heartbeat when a Ghost Boss enters the estate. */
  bossSpawn(): void {
    this.dispatchSpec({
      vibe: [34, 72, 52],
      priority: 3,
      holdMs: 80,
      nativeNotification: 'warning',
    })
  }

  /** Urgent heavy shudder when a ghost hits the Sanctuary. */
  houseHit(): void {
    this.dispatchSpec({
      vibe: [55, 28, 68],
      priority: 4,
      holdMs: 75,
      nativeNotification: 'error',
    })
  }

  /** Monumental triumphant rumble when banishing a Ghost Boss or winning an estate. */
  bossKill(): void {
    this.dispatchSpec({
      vibe: [28, 18, 44, 18, 60, 24, 86],
      priority: 4,
      holdMs: 80,
      nativeNotification: 'success',
    })
  }

  /** Crisp double-bump rejection buzz for unaffordable or invalid actions. */
  error(): void {
    this.dispatchSpec({
      vibe: [22, 24, 22],
      priority: 2,
      holdMs: 45,
      nativeNotification: 'error',
    })
  }
}

export const haptics = new SpiritSiegeHaptics()
