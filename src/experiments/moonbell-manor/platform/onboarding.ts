import type { HudTelemetry, MoonbellOnboardingStep } from '../types.ts'
import type { ControlMode } from './input.ts'

export type MoonbellOnboardingTone = 'gold' | 'emerald' | 'rose' | 'teal'
export type MoonbellOnboardingTarget = 'move' | 'act' | 'dash' | 'bell'

export interface MoonbellOnboardingPointer {
  readonly targetId: MoonbellOnboardingTarget
  readonly label: string
  readonly hotkey?: string
  readonly tone: MoonbellOnboardingTone
}

export interface MoonbellOnboardingMeta {
  readonly step: Exclude<MoonbellOnboardingStep, 'complete'>
  readonly index: number
  readonly total: 4
  readonly tag: string
  readonly tone: MoonbellOnboardingTone
  readonly pointer: MoonbellOnboardingPointer
}

const STEP_META: Record<
  Exclude<MoonbellOnboardingStep, 'complete'>,
  readonly [index: number, tag: string, tone: MoonbellOnboardingTone]
> = {
  move_brew: [1, 'Grab Glowing Tea', 'gold'],
  serve_guest: [2, 'Serve the Spirit', 'emerald'],
  dash_move: [3, 'Dash Across Hall', 'rose'],
  ring_bell: [4, 'Ring the Bell', 'teal'],
}

const KEYS: Record<ControlMode, { move: string; act: string; bell: string; dash: string }> = {
  keyboard: { move: 'WASD', act: 'SPACE', bell: 'F', dash: 'SHIFT' },
  mouse: { move: 'DRAG', act: 'CLICK', bell: 'MIDDLE', dash: 'RIGHT' },
  gamepad: { move: 'STICK', act: 'A', bell: 'X', dash: 'B' },
}

const TEA_LABELS = new Set(['Soulflame', 'Ecto', 'Incense'])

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
      current = 'complete'
    } else {
      break
    }
  }
  return current
}

function buildPointer(
  step: Exclude<MoonbellOnboardingStep, 'complete'>,
  showTouchControls: boolean,
  mode: ControlMode,
  hud?: HudTelemetry,
): MoonbellOnboardingPointer {
  const keys = KEYS[mode]
  if (step === 'move_brew') {
    const atCauldron = Boolean(hud && TEA_LABELS.has(hud.contextActionLabel))
    if (atCauldron) {
      return showTouchControls
        ? { targetId: 'act', label: 'TAP BREW', tone: 'gold' }
        : { targetId: 'act', label: 'BREW TEA', hotkey: keys.act, tone: 'gold' }
    }
    return showTouchControls
      ? { targetId: 'move', label: 'DRAG TO CAULDRON', tone: 'gold' }
      : { targetId: 'move', label: 'GO TO CAULDRON', hotkey: keys.move, tone: 'gold' }
  }
  if (step === 'serve_guest') {
    const canOffer = hud?.contextActionLabel === 'Offer' || hud?.contextActionLabel === 'Bless'
    if (canOffer) {
      return showTouchControls
        ? { targetId: 'act', label: `TAP ${hud.contextActionLabel.toUpperCase()}`, tone: 'emerald' }
        : {
            targetId: 'act',
            label: hud.contextActionLabel.toUpperCase(),
            hotkey: keys.act,
            tone: 'emerald',
          }
    }
    return showTouchControls
      ? { targetId: 'move', label: 'WALK TO GUEST', tone: 'emerald' }
      : { targetId: 'move', label: 'GO TO GUEST', hotkey: keys.move, tone: 'emerald' }
  }
  if (step === 'dash_move') {
    return showTouchControls
      ? { targetId: 'dash', label: 'TAP DASH', tone: 'rose' }
      : { targetId: 'dash', label: 'DASH', hotkey: keys.dash, tone: 'rose' }
  }
  return showTouchControls
    ? { targetId: 'act', label: 'TAP BELL', tone: 'teal' }
    : { targetId: 'bell', label: 'RING BELL', hotkey: keys.bell, tone: 'teal' }
}

/** Builds compact interactive onboarding ribbon and live HUD pointer metadata. */
export function buildMoonbellOnboardingMeta(
  step: MoonbellOnboardingStep,
  showTouchControls: boolean,
  mode: ControlMode = 'keyboard',
  hud?: HudTelemetry,
): MoonbellOnboardingMeta | null {
  if (step === 'complete') {
    return null
  }
  const [index, tag, tone] = STEP_META[step]
  return {
    step,
    index,
    total: 4,
    tag,
    tone,
    pointer: buildPointer(step, showTouchControls, mode, hud),
  }
}
