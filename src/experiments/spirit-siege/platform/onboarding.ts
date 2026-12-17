import type { HudSnapshot, OnboardingStep, TowerType } from '../types.ts'

export type OnboardingPointerTarget =
  | 'pick_fire'
  | 'send_wave'
  | 'shock_bell'
  | 'upgrade_lv2'
  | 'confirm_upgrade'

export type OnboardingTone = 'gold' | 'emerald' | 'amber'

export interface OnboardingPointerSpec {
  readonly targetId: OnboardingPointerTarget
  readonly label: string
  readonly hotkey?: string | undefined
  readonly tone: OnboardingTone
}

export interface OnboardingRibbonSpec {
  readonly index: 1 | 2 | 3 | 4 | 5
  readonly tag: string
  readonly tone: OnboardingTone
}

function getNextSingleOnboardingStep(
  step: OnboardingStep,
  hud: HudSnapshot,
  quickBuildType: TowerType | null,
): OnboardingStep {
  if (
    step === 'pick_tower' &&
    (quickBuildType !== null || hud.selectedPadId !== null || hud.towerCount >= 1)
  ) {
    return 'place_tower'
  }
  if (step === 'place_tower' && hud.towerCount >= 1) {
    return 'send_wave'
  }
  if (
    step === 'place_tower' &&
    hud.towerCount === 0 &&
    quickBuildType === null &&
    hud.selectedPadId === null
  ) {
    return 'pick_tower'
  }
  if (step === 'send_wave' && (hud.waveActive || hud.wavesCleared >= 1)) {
    return 'use_shock'
  }
  if (
    step === 'use_shock' &&
    (hud.powersUsedCount >= 1 ||
      hud.towerCount >= 2 ||
      hud.wavesCleared >= 1 ||
      hud.maxTowerLevel >= 2)
  ) {
    return 'upgrade_tower'
  }
  if (step === 'upgrade_tower' && hud.maxTowerLevel >= 2) {
    return 'complete'
  }
  return step
}

/** Advances onboarding through all already-satisfied steps so normal play clears the coach automatically. */
export function resolveOnboardingStep(
  step: OnboardingStep,
  hud: HudSnapshot,
  quickBuildType: TowerType | null,
): OnboardingStep {
  let current = step
  while (current !== 'complete') {
    const next = getNextSingleOnboardingStep(current, hud, quickBuildType)
    if (next === current) {
      break
    }
    current = next
  }
  return current
}

/** Resolves the anchored HUD pointer target for the active onboarding step, or null when a 3D cue owns the step. */
export function resolveOnboardingPointer(p: {
  step: OnboardingStep
  hud: HudSnapshot
  quickBuildType: TowerType | null
  hasInspectedUpgrade: boolean
  showTouchControls: boolean
}): OnboardingPointerSpec | null {
  const { step, hud, hasInspectedUpgrade, showTouchControls } = p
  if (step === 'pick_tower') {
    return {
      targetId: 'pick_fire',
      label: showTouchControls ? 'Tap Brazier' : 'Pick Brazier',
      ...(showTouchControls ? {} : { hotkey: '1' }),
      tone: 'gold',
    }
  }
  if (step === 'place_tower') {
    return hud.selectedPadId === null
      ? null
      : { targetId: 'pick_fire', label: 'Build Here', tone: 'gold' }
  }
  if (step === 'send_wave') {
    return {
      targetId: 'send_wave',
      label: 'Start Wave!',
      ...(showTouchControls ? {} : { hotkey: 'Space' }),
      tone: 'emerald',
    }
  }
  if (step === 'use_shock') {
    if (hud.activePowerMode !== 'shock_bell' && hud.shockCooldown <= 0) {
      return {
        targetId: 'shock_bell',
        label: 'Drop Shock!',
        ...(showTouchControls ? {} : { hotkey: 'Q' }),
        tone: 'amber',
      }
    }
    return null
  }
  if (step === 'upgrade_tower' && hud.selectedTower !== null) {
    return hasInspectedUpgrade
      ? { targetId: 'confirm_upgrade', label: 'Confirm!', tone: 'emerald' }
      : { targetId: 'upgrade_lv2', label: 'Level Up!', tone: 'emerald' }
  }
  return null
}

/** Builds the minimal top progress ribbon metadata for the active onboarding step. */
export function getOnboardingStepRibbon(
  step: OnboardingStep,
  hud: HudSnapshot,
): OnboardingRibbonSpec | null {
  switch (step) {
    case 'pick_tower':
      return { index: 1, tag: 'Pick Tower', tone: 'gold' }
    case 'place_tower':
      return { index: 2, tag: hud.selectedPadId ? 'Pick Tower' : 'Place on Map', tone: 'gold' }
    case 'send_wave':
      return { index: 3, tag: 'Start Wave', tone: 'emerald' }
    case 'use_shock':
      return {
        index: 4,
        tag: hud.activePowerMode === 'shock_bell' ? 'Tap Ghosts!' : 'Shock Bell',
        tone: 'amber',
      }
    case 'upgrade_tower':
      return { index: 5, tag: hud.selectedTower ? 'Level Up!' : 'Tap Tower', tone: 'emerald' }
    default:
      return null
  }
}
