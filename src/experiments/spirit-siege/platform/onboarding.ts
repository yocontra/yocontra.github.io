import type { HudSnapshot, OnboardingStep, TowerType } from '../types.ts'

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
  if (step === 'send_wave' && (hud.waveActive || hud.wavesCleared >= 1)) {
    return 'combat_tip'
  }
  if (
    step === 'combat_tip' &&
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
