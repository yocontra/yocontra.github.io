import type { HudTelemetry, MoonbellOnboardingStep } from '../types.ts'

export interface MoonbellOnboardingMeta {
  readonly index: number
  readonly title: string
  readonly body: string
}

/**
 * Greedily resolves the current onboarding step against live HUD telemetry,
 * advancing across as many milestones as are already satisfied.
 */
export function resolveMoonbellOnboardingStep(
  step: MoonbellOnboardingStep,
  hud: HudTelemetry,
): MoonbellOnboardingStep {
  let current = step
  while (current !== 'complete') {
    if (current === 'move_brew' && (hud.tray.length > 0 || hud.served >= 1)) {
      current = 'serve_guest'
    } else if (current === 'serve_guest' && hud.served >= 1) {
      current = 'dash_move'
    } else if (current === 'dash_move' && (!hud.dashReady || hud.served >= 2)) {
      current = 'ring_bell'
    } else if (current === 'ring_bell' && (!hud.bellReady || hud.keepsakeRevealed)) {
      current = 'serve_streak'
    } else if (current === 'serve_streak' && (hud.served >= 2 || hud.streak >= 2)) {
      current = 'complete'
    } else {
      break
    }
  }
  return current
}

/** Builds platform-tailored onboarding coach copy for the active step, or null once complete. */
export function buildMoonbellOnboardingMeta(
  step: MoonbellOnboardingStep,
  showTouchControls: boolean,
): MoonbellOnboardingMeta | null {
  switch (step) {
    case 'move_brew':
      return {
        index: 1,
        title: 'Conjure an Offering',
        body: showTouchControls
          ? 'Use the left compass stick to reach a glowing cauldron, then tap Act to pick up tea.'
          : 'Move with WASD or Arrows to a glowing cauldron, then press Space to pick up tea.',
      }
    case 'serve_guest':
      return {
        index: 2,
        title: 'Serve a Spirit Guest',
        body: showTouchControls
          ? 'Walk to the table matching your tea and tap Act to deliver the order.'
          : 'Walk to the table matching your tea and press Space to deliver the order.',
      }
    case 'dash_move':
      return {
        index: 3,
        title: 'Dash Across the Hall',
        body: showTouchControls
          ? 'Tap Dash while moving to zip between tables or cleanse Ectoplasm puddles.'
          : 'Press Shift while moving to zip between tables or cleanse Ectoplasm puddles.',
      }
    case 'ring_bell':
      return {
        index: 4,
        title: 'Ring the Spectral Bell',
        body: showTouchControls
          ? 'Tap Bell to soothe impatient guests, clear puddles, and reveal keepsakes.'
          : 'Press F to ring the Bell—soothing guests, clearing puddles, and revealing keepsakes.',
      }
    case 'serve_streak':
      return {
        index: 5,
        title: 'Keep Guests Calm',
        body: showTouchControls
          ? 'Serve another guest to build a streak, and tap Act near floating chairs to calm them.'
          : 'Serve another guest to build a streak, and press Space near floating chairs to calm them.',
      }
    default:
      return null
  }
}
