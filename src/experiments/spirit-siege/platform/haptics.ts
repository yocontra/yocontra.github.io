import { HapticsBaseEngine } from '../../shared/platform/haptics.ts'

type NativeTone = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'

class SpiritSiegeHaptics extends HapticsBaseEngine {
  private lastPopAt = 0

  private h(vibe: number | number[], priority: number, holdMs: number, tone?: NativeTone): void {
    if (tone === undefined) {
      this.dispatchSpec({ vibe, priority, holdMs, nativeSelection: true })
      return
    }
    const isNotif = tone === 'success' || tone === 'warning' || tone === 'error'
    this.dispatchSpec({
      vibe,
      priority,
      holdMs,
      ...(isNotif ? { nativeNotification: tone } : { nativeImpact: tone }),
    })
  }

  tick(): void {
    this.h(8, 1, 22)
  }
  tap(): void {
    this.h(12, 1, 24, 'light')
  }
  pop(streak = 0): void {
    const now = typeof performance === 'undefined' ? Date.now() : performance.now()
    if (now - this.lastPopAt < 85) {
      return
    }
    this.lastPopAt = now
    this.dispatchPulse(Math.min(18, 9 + Math.min(4, streak) * 2), 40, { impact: 'light' })
  }
  build(): void {
    this.h([14, 18, 34], 2, 36, 'medium')
  }
  sell(): void {
    this.h([10, 22, 10, 22, 16], 2, 40, 'medium')
  }
  upgrade(level = 2): void {
    if (level >= 5) {
      this.h([18, 18, 26, 18, 38, 22, 76], 3, 50, 'success')
    } else if (level === 4) {
      this.h([16, 18, 24, 18, 52], 3, 48, 'success')
    } else if (level === 3) {
      this.h([14, 18, 22, 18, 42], 2, 45, 'heavy')
    } else {
      this.h([12, 20, 28], 2, 40, 'medium')
    }
  }
  combo(streak = 1): void {
    this.h([16, 16, Math.min(58, 28 + Math.max(0, streak - 1) * 7)], 2, 65, 'medium')
  }
  power(): void {
    this.h([42, 22, 20, 18, 72], 3, 55, 'heavy')
  }
  jackpot(): void {
    this.h([12, 18, 16, 18, 24, 18, 46], 3, 45, 'success')
  }
  waveStart(): void {
    this.h([18, 28, 30], 2, 45, 'medium')
  }
  waveClear(): void {
    this.h([14, 22, 36], 2, 55, 'success')
  }
  bossSpawn(): void {
    this.h([34, 72, 52], 3, 80, 'warning')
  }
  houseHit(): void {
    this.h([55, 28, 68], 4, 75, 'error')
  }
  bossKill(): void {
    this.h([28, 18, 44, 18, 60, 24, 86], 4, 80, 'success')
  }
  error(): void {
    this.h([22, 24, 22], 2, 45, 'error')
  }
}

export const haptics = new SpiritSiegeHaptics()
