/**
 * Haptics delegated through `src/experiments/shared/host/bridge.ts`.
 * **Never call this for the call ("DRAW!") or a fake-out.** Only the player's own shot,
 * being hit, and optional heartbeat are admitted by `HapticKind`.
 */
import { getHostBridge } from '../../shared/host/bridge.ts'
import { type HapticKind, isIOS, platform } from './bridge.ts'

/** Milliseconds (or a pattern) per kind on web Chrome within the 15–30 ms spec. */
const PATTERNS: Readonly<Record<HapticKind, number | number[]>> = {
  shot: 18,
  hit: [30, 40, 20],
  beat: 15,
}

let enabled = true

/** Player setting ("Vibration"). */
export function setHapticsEnabled(on: boolean): void {
  enabled = on
}

export const hapticsEnabled = (): boolean => enabled

/** True when a buzz can actually happen here (for showing the setting at all). */
export function hapticsSupported(): boolean {
  if (platform.kind !== 'web') {
    return true
  }
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !isIOS()
}

/** Buzz for the player's own shot, a hit, or a heartbeat. Safe to call anywhere; never throws. */
export function haptic(kind: HapticKind): void {
  if (!enabled) {
    return
  }
  const bridge = getHostBridge()
  if (platform.kind !== 'web') {
    platform.haptic(kind)
    return
  }
  if (!hapticsSupported()) {
    return
  }
  try {
    if (kind === 'hit') {
      bridge.haptics.vibrate(PATTERNS.hit)
    } else {
      bridge.haptics.impact(kind === 'shot' ? 'medium' : 'light')
    }
  } catch {
    // Some browsers throw without a recent user gesture; a missed buzz is fine.
  }
}
