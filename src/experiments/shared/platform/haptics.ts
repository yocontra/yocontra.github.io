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

function nowMs(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

function emitSpecToBridge(spec: HapticPatternSpec): void {
  const bridge = getHostBridge()
  if (bridge.kind !== 'web') {
    if (spec.nativeNotification) {
      bridge.haptics.notification(spec.nativeNotification)
      return
    }
    if (spec.nativeImpact) {
      bridge.haptics.impact(spec.nativeImpact)
      return
    }
    if (spec.nativeSelection) {
      bridge.haptics.selection()
      return
    }
  }
  bridge.haptics.vibrate(spec.vibe)
}

function emitHintToBridge(pattern: number | number[], nativeHint?: NativeHapticHint): void {
  const bridge = getHostBridge()
  if (bridge.kind !== 'web') {
    if (nativeHint?.notification) {
      bridge.haptics.notification(nativeHint.notification)
      return
    }
    if (nativeHint?.impact) {
      bridge.haptics.impact(nativeHint.impact)
      return
    }
    if (nativeHint?.selection) {
      bridge.haptics.selection()
      return
    }
  }
  bridge.haptics.vibrate(pattern)
}

/**
 * Shared priority-aware, throttled haptics controller delegating physical
 * feedback to the active `GameHostBridge` (Expo native haptics, Android Vibration API,
 * or iOS Safari Taptic switch fallback).
 */
export class HapticsBaseEngine {
  private readonly state: {
    enabled: boolean
    lockUntil: number
    lockPriority: number
    lastBurstAt: number
  } = {
    enabled: true,
    lockUntil: 0,
    lockPriority: 0,
    lastBurstAt: 0,
  }

  isEnabled(): boolean {
    return this.state.enabled
  }

  setEnabled(next: boolean): void {
    this.state.enabled = next
  }

  toggle(): boolean {
    this.state.enabled = !this.state.enabled
    if (this.state.enabled) {
      this.impact('light')
    }
    return this.state.enabled
  }

  protected dispatchSpec(spec: HapticPatternSpec): void {
    if (!this.state.enabled) {
      return
    }
    const now = nowMs()
    if (
      now < this.state.lockUntil &&
      (spec.priority < this.state.lockPriority || spec.priority === 1)
    ) {
      return
    }
    this.state.lockUntil = now + spec.holdMs
    this.state.lockPriority = spec.priority
    emitSpecToBridge(spec)
  }

  protected dispatchPulse(
    pattern: number | number[],
    minGapMs = 30,
    nativeHint?: NativeHapticHint,
  ): void {
    if (!this.state.enabled) {
      return
    }
    const now = nowMs()
    if (now - this.state.lastBurstAt < minGapMs) {
      return
    }
    this.state.lastBurstAt = now
    emitHintToBridge(pattern, nativeHint)
  }

  protected impact(style: HapticImpactStyle): void {
    if (!this.state.enabled) {
      return
    }
    getHostBridge().haptics.impact(style)
  }

  protected forceVibe(vibe: number | number[], holdMs: number, priority = 3): void {
    if (!this.state.enabled) {
      return
    }
    const now = nowMs()
    this.state.lockUntil = now + holdMs
    this.state.lockPriority = priority
    getHostBridge().haptics.vibrate(vibe)
  }
}
