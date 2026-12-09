/**
 * Studio-Grade Cross-Platform Haptics Engine:
 * - Uses rich multi-beat Vibration API patterns on Android / supported browsers.
 * - Uses iOS Safari 17.4+ native Taptic Engine `<input type="checkbox" switch>` fallback
 *   inside direct user gestures so iPhone players also feel crisp physical clicks!
 * - Safely gated by user toggle and cleanly throttled so rapid combat never turns mushy.
 */
class HapticsController {
  private enabled = true
  private lastAt = 0
  private lastPopAt = 0
  private iosLabel: HTMLLabelElement | null = null
  private iosInput: HTMLInputElement | null = null

  isEnabled(): boolean {
    return this.enabled
  }

  setEnabled(next: boolean) {
    this.enabled = next
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) this.tap()
    return this.enabled
  }

  /** Lazily mounts a zero-footprint hidden iOS switch element for Safari Taptic feedback (coarse-pointer iOS only). */
  private triggerIosTaptic() {
    if (typeof document === 'undefined' || !document.body || typeof window === 'undefined') return
    // Only trigger on touch/coarse-pointer devices (never on macOS Safari laptops!)
    if (!(window.matchMedia?.('(pointer: coarse)').matches ?? false)) return
    try {
      if (!this.iosLabel || !this.iosInput || !this.iosLabel.isConnected) {
        const label = document.createElement('label')
        label.setAttribute('aria-hidden', 'true')
        label.style.position = 'fixed'
        label.style.left = '0'
        label.style.top = '0'
        label.style.width = '0'
        label.style.height = '0'
        label.style.overflow = 'hidden'
        label.style.opacity = '0'
        label.style.pointerEvents = 'none'

        const input = document.createElement('input')
        input.type = 'checkbox'
        input.setAttribute('switch', '')
        input.tabIndex = -1
        label.appendChild(input)
        document.body.appendChild(label)

        this.iosLabel = label
        this.iosInput = input
      }
      this.iosLabel.click()
    } catch {
      // Silently ignore on non-iOS or restricted contexts
    }
  }

  private pulse(pattern: number | number[], minGapMs = 30, allowIosTaptic = false) {
    if (!this.enabled || typeof window === 'undefined') return
    const now = performance.now()
    if (now - this.lastAt < minGapMs) return
    this.lastAt = now

    const hasVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    if (hasVibrate) {
      try {
        navigator.vibrate(pattern)
        return
      } catch {
        // Fall through to iOS fallback if needed
      }
    }
    if (allowIosTaptic) {
      this.triggerIosTaptic()
    }
  }

  /** Ultra-crisp UI detent tick for switches, filters, target-rule cycle, and speed toggles. */
  tick() {
    this.pulse(8, 22, true)
  }

  /** Snappy selection tap for tiles, towers, and primary buttons. */
  tap() {
    this.pulse(12, 24, true)
  }

  /** Satisfying crisp bubble-pop pulse on ghost banishment (cleanly throttled for rapid chains). */
  pop(streak = 0) {
    if (!this.enabled || typeof navigator === 'undefined') return
    if (typeof navigator.vibrate !== 'function') return
    const now = performance.now()
    if (now - this.lastPopAt < 85) return
    this.lastPopAt = now
    const dur = Math.min(18, 9 + Math.min(4, streak) * 2)
    try {
      navigator.vibrate(dur)
    } catch {
      // Ignore
    }
  }

  /** Weighted stone-drop thud + snap when placing a tower on the yard. */
  build() {
    this.pulse([14, 18, 34], 36, true)
  }

  /** Crisp coin-pouch triple rattle when selling a tower. */
  sell() {
    this.pulse([10, 22, 10, 22, 16], 40, true)
  }

  /** Escalating celebratory tactile cadence scaling with tower upgrade level (Lv.2..5)! */
  upgrade(level = 2) {
    if (level >= 5) {
      this.pulse([18, 18, 26, 18, 38, 22, 76], 50, true)
    } else if (level === 4) {
      this.pulse([16, 18, 24, 18, 52], 48, true)
    } else if (level === 3) {
      this.pulse([14, 18, 22, 18, 42], 45, true)
    } else {
      this.pulse([12, 20, 28], 40, true)
    }
  }

  /** Snappy elemental combo snap (Ice Break / Shock Chain), intensifying with combo streak! */
  combo(streak = 1) {
    const tail = Math.min(58, 28 + Math.max(0, streak - 1) * 7)
    this.pulse([16, 16, tail], 65)
  }

  /** Heavy resonant shockwave slam for Shock Bell or Speed Boost active powers. */
  power() {
    this.pulse([42, 22, 20, 18, 72], 55, true)
  }

  /** Euphoric cascading pulse for Golden Ghost Wisp jackpots, Perks & Daily Goal claims. */
  jackpot() {
    this.pulse([12, 18, 16, 18, 24, 18, 46], 45, true)
  }

  /** Firm marching double-thump announcing a new round launch. */
  waveStart() {
    this.pulse([18, 28, 30], 45, true)
  }

  /** Relieved celebratory double-lift when clearing a round. */
  waveClear() {
    this.pulse([14, 22, 36], 55)
  }

  /** Low ominous double-heartbeat when a Ghost Boss enters the estate! */
  bossSpawn() {
    this.pulse([34, 72, 52], 80)
  }

  /** Urgent heavy shudder when a ghost hits the Haunted House. */
  houseHit() {
    this.pulse([55, 28, 68], 75)
  }

  /** Monumental triumphant rumble when banishing a Ghost Boss or winning an estate. */
  bossKill() {
    this.pulse([28, 18, 44, 18, 60, 24, 86], 80)
  }

  /** Crisp double-bump rejection buzz for unaffordable or invalid actions. */
  error() {
    this.pulse([22, 24, 22], 45, true)
  }
}

export const haptics = new HapticsController()
