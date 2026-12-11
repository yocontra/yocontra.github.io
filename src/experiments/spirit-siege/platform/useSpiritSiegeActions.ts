import { type RefObject, useCallback, useRef } from 'react'
import { STORY_MAPS } from '../config/maps.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { DailyTwistId, GameState, HudSnapshot, OnboardingStep } from '../types.ts'
import type { OnboardingMeta } from '../ui/OnboardingCoach.tsx'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { createInitialInputSnapshot, type InputSnapshot } from './input.ts'
import type { MusicIntensity } from './music.tsx'
import type { SpiritSiegeSaveData } from './save.ts'
import type { SiegeStateHooks } from './useSpiritSiegeController.ts'
import type { SiegeFlags } from './useSpiritSiegeFeedback.ts'

const ONBOARDING_COPY = Object.fromEntries(
  `pick_tower|1|Pick Your First Tower|Click Brazier below (or press 1) to ready a Soul Culverin.
place_tower|2|Line Up Your Shot|Tap the glowing beacon—Soul Culverins pierce straight through columns of ghosts!
send_wave|3|Start Round 1|Click Next Round (or press Space) to defend your sanctuary!
combat_tip|4|Use Powers & Combos|Try Shock (stun wave) or place a Chilling Belfry inside a bend for 360° frost tolls!
upgrade_tower|5|Upgrade Your Tower|Tap your built tower to inspect its range and upgrade it to Level 2.`
    .split('\n')
    .map((r) => {
      const [k, i, title, body] = r.split('|')
      return [k, [Number(i), title, body]]
    }),
) as unknown as Record<Exclude<OnboardingStep, 'complete'>, readonly [number, string, string]>

function buildOnboardingMeta(
  step: OnboardingStep,
  showTouch: boolean,
  hasSelected: boolean,
): OnboardingMeta | null {
  if (step === 'complete') {
    return null
  }
  const [index, title, baseBody] = ONBOARDING_COPY[step]
  let body = baseBody
  if (step === 'pick_tower' && showTouch) {
    body = 'Tap Brazier below to ready a linear-piercing Soul Culverin.'
  } else if (step === 'send_wave' && showTouch) {
    body = 'Tap Next Round to launch the wave. Stop ghosts before they breach your sanctuary!'
  } else if (step === 'upgrade_tower' && hasSelected) {
    body = 'Tap Lv.2 to power up your tower (towers evolve up to Level 5!).'
  }
  return { index, title, body }
}

export function resolveMusicIntensity(
  status: GameState['status'],
  hud: HudSnapshot,
): MusicIntensity {
  if (status !== 'PLAYING' || !hud.waveActive) {
    return 'prep'
  }
  return hud.wave % 5 === 0 ? 'boss' : 'battle'
}

export function deriveSiegeViewState(p: {
  st: SiegeStateHooks
  dailyGoals: SpiritSiegeSaveData['meta']['dailyGoals']
  showTouchControls: boolean
}) {
  const { st } = p
  const clampIdx = (lvl: number): number => Math.max(0, Math.min(STORY_MAPS.length - 1, lvl - 1))
  const s = st.gameState.status
  return {
    isMusicPlaying:
      (s === 'START' || s === 'PLAYING' || s === 'LEVEL_COMPLETE') && !st.isGameMenuOpen,
    claimableGoalsCount: p.dailyGoals.filter((g) => !g.claimed && g.progress >= g.target).length,
    onboardingMeta: buildOnboardingMeta(
      st.onboardingStep,
      p.showTouchControls,
      Boolean(st.hud.selectedTower),
    ),
    currentMapName: STORY_MAPS[clampIdx(st.gameState.level)]?.name ?? '',
    selectedStartMap: STORY_MAPS[clampIdx(st.selectedStartLevel)] ?? STORY_MAPS[0],
    filteredGalleryMaps:
      st.mapFilterTier === 'all'
        ? STORY_MAPS
        : STORY_MAPS.filter((m) => m.tier === st.mapFilterTier),
  }
}

export interface SiegeActionsParams {
  st: SiegeStateHooks
  dailyTwistInfo: DailyTwistId
  initialHasRun: boolean
  sharedInputRef: RefObject<InputSnapshot>
  levelStartScoreRef: RefObject<number>
  prevLevelRef: RefObject<number>
  flagsRef: RefObject<SiegeFlags>
  gameApiRef: RefObject<GameControlApi | null>
  toastTimerRef: RefObject<number>
  updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
}

export function useSiegeRunActions(params: SiegeActionsParams) {
  const ref = useRef(params)
  ref.current = params

  const closeOverlays = useCallback(() => {
    const { st } = ref.current
    st.setIsGameMenuOpen(false)
    st.setIsHowToPlayOpen(false)
    st.setActiveSubModal('none')
    st.setCenturyModalOpen(false)
    st.setPerkChoices([])
    st.setQuickBuildType(null)
  }, [])

  const finishOnboarding = useCallback((showToast: boolean) => {
    const { st, updateSave, toastTimerRef } = ref.current
    st.setOnboardingStep('complete')
    updateSave((prev) => ({ ...prev, meta: { ...prev.meta, onboardingComplete: true } }))
    if (showToast) {
      st.setOnboardingDoneToast(true)
      gameAudio.playGoldenWispCatch()
      haptics.jackpot()
      globalThis.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = globalThis.setTimeout(
        () => ref.current.st.setOnboardingDoneToast(false),
        2600,
      )
    }
  }, [])

  const startRun = useCallback(
    (level: number, score: number, daily = false, endless = false) => {
      const p = ref.current
      const { st } = p
      const clampedLevel = Math.max(1, Math.min(TOTAL_STORY_LEVELS, level))
      p.levelStartScoreRef.current = score
      p.prevLevelRef.current = clampedLevel
      p.flagsRef.current.won = false
      Object.assign(p.sharedInputRef.current, createInitialInputSnapshot())
      closeOverlays()
      st.setLastStageReward(null)
      st.setIsDailyMode(daily)
      st.setStartEndlessMode(endless)
      st.setDailyTwist(daily ? p.dailyTwistInfo : 'none')
      st.setGameState((prev) => ({ ...prev, status: 'PLAYING', level: clampedLevel, score }))
      st.setGameKey((prev) => prev + 1)
    },
    [closeOverlays],
  )

  const initGame = useCallback(() => {
    const p = ref.current
    gameAudio.playConfirmSelect()
    haptics.tap()
    if (p.initialHasRun && !p.flagsRef.current.won) {
      startRun(p.st.gameStateRef.current.level, p.levelStartScoreRef.current, false)
    } else {
      startRun(p.st.selectedStartLevel, 0, false)
    }
  }, [startRun])

  const selectMapLevel = useCallback((lvl: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_STORY_LEVELS, lvl))
    const { st } = ref.current
    st.setSelectedStartLevel(clamped)
    st.setGameState((prev) => (prev.status === 'START' ? { ...prev, level: clamped } : prev))
  }, [])

  const quitToMainMenu = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.tick()
    closeOverlays()
    ref.current.st.setGameState((prev) => ({ ...prev, status: 'START' }))
  }, [closeOverlays])

  const handleCancelKey = useCallback(() => {
    const p = ref.current
    const { st } = p
    const play = (fn: () => void) => {
      gameAudio.playCrispClick()
      fn()
    }
    if (st.centuryModalOpen) {
      play(() => st.setCenturyModalOpen(false))
    } else if (st.isHowToPlayOpen) {
      play(() => st.setIsHowToPlayOpen(false))
    } else if (st.activeSubModal !== 'none') {
      play(() => st.setActiveSubModal('none'))
    } else if (st.gameStateRef.current.status === 'PLAYING') {
      play(() => {
        if (st.isGameMenuOpen || st.quickBuildType) {
          st.setIsGameMenuOpen(false)
          st.setQuickBuildType(null)
        } else if (st.hud.selectedPadId || st.hud.selectedTower) {
          p.gameApiRef.current?.clearSelection()
        } else {
          st.setIsGameMenuOpen(true)
        }
      })
    }
  }, [])

  return { finishOnboarding, startRun, initGame, selectMapLevel, quitToMainMenu, handleCancelKey }
}
