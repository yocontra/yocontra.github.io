import {
  getHostBridge,
  type HapticImpactStyle,
  type HapticNotificationStyle,
} from '../host/bridge.ts'

export interface HapticPatternSpec {
  readonly vibe: number | number[]
  readonly priority: number
  readonly holdMs: number
  readonly nativeImpact?: HapticImpactStyle
  readonly nativeNotification?: HapticNotificationStyle
  readonly nativeSelection?: boolean
}

export interface NativeHapticHint {
  readonly impact?: HapticImpactStyle
  readonly notification?: HapticNotificationStyle
  readonly selection?: boolean
}

const nowMs = (): number => (typeof performance === 'undefined' ? Date.now() : performance.now())

function emitToBridge(
  fallbackVibe: number | number[],
  nativeNotification?: HapticNotificationStyle,
  nativeImpact?: HapticImpactStyle,
  nativeSelection?: boolean,
): void {
  const bridge = getHostBridge()
  if (bridge.kind !== 'web') {
    if (nativeNotification) {
      bridge.haptics.notification(nativeNotification)
      return
    }
    if (nativeImpact) {
      bridge.haptics.impact(nativeImpact)
      return
    }
    if (nativeSelection) {
      bridge.haptics.selection()
      return
    }
  }
  bridge.haptics.vibrate(fallbackVibe)
}

/**
 * Shared priority-aware, throttled haptics controller delegating physical
 * feedback to the active `GameHostBridge`.
 */
export class HapticsBaseEngine {
  private enabled: boolean
  private lockUntil = 0
  private lockPriority = 0
  private lastBurstAt = 0

  constructor() {
    this.enabled = true
  }

  isEnabled(): boolean {
    return this.enabled
  }

  setEnabled(next: boolean): void {
    this.enabled = next
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.impact('light')
    }
    return this.enabled
  }

  protected dispatchSpec(spec: HapticPatternSpec): void {
    const now = nowMs()
    if (
      !this.enabled ||
      (now < this.lockUntil && (spec.priority < this.lockPriority || spec.priority === 1))
    ) {
      return
    }
    this.lockUntil = now + spec.holdMs
    this.lockPriority = spec.priority
    emitToBridge(spec.vibe, spec.nativeNotification, spec.nativeImpact, spec.nativeSelection)
  }

  protected dispatchPulse(
    pattern: number | number[],
    minGapMs = 30,
    hint?: NativeHapticHint,
  ): void {
    const now = nowMs()
    if (!this.enabled || now - this.lastBurstAt < minGapMs) {
      return
    }
    this.lastBurstAt = now
    emitToBridge(pattern, hint?.notification, hint?.impact, hint?.selection)
  }

  protected impact(style: HapticImpactStyle): void {
    if (this.enabled) {
      getHostBridge().haptics.impact(style)
    }
  }

  protected forceVibe(vibe: number | number[], holdMs: number, priority = 3): void {
    if (!this.enabled) {
      return
    }
    this.lockUntil = nowMs() + holdMs
    this.lockPriority = priority
    getHostBridge().haptics.vibrate(vibe)
  }
}
