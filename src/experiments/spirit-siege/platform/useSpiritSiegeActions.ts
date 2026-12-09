import type { Dispatch, RefObject, SetStateAction } from 'react'
import { useCallback } from 'react'
import { STORY_MAPS } from '../config/maps.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type {
  ActiveSubModal,
  DailyTwistId,
  GameState,
  HudSnapshot,
  MapTier,
  OnboardingStep,
  PerkId,
  StageWinReward,
  TowerType,
} from '../types.ts'
import type { OnboardingMeta } from '../ui/OnboardingCoach.tsx'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { createInitialInputSnapshot, type InputSnapshot } from './input.ts'
import type { MusicIntensity } from './music.tsx'
import type { SpiritSiegeSaveData } from './save.ts'
import type { SiegeFlags } from './useSpiritSiegeFeedback.ts'

export function buildOnboardingMeta(
  step: OnboardingStep,
  showTouchControls: boolean,
  hasSelectedTower: boolean,
): OnboardingMeta | null {
  if (step === 'complete') {
    return null
  }
  const map: Record<Exclude<OnboardingStep, 'complete'>, OnboardingMeta> = {
    pick_tower: {
      index: 1,
      title: 'Pick Your First Tower',
      body: showTouchControls
        ? 'Tap Brazier below to ready a linear-piercing Soul Culverin.'
        : 'Click Brazier below (or press 1) to ready a Soul Culverin.',
    },
    place_tower: {
      index: 2,
      title: 'Line Up Your Shot',
      body: 'Tap the glowing beacon—Soul Culverins pierce straight through columns of ghosts!',
    },
    send_wave: {
      index: 3,
      title: 'Start Round 1',
      body: showTouchControls
        ? 'Tap Next Round to launch the wave. Stop ghosts before they breach your sanctuary!'
        : 'Click Next Round (or press Space) to defend your sanctuary!',
    },
    combat_tip: {
      index: 4,
      title: 'Use Powers & Combos',
      body: 'Try Shock (stun wave) or place a Chilling Belfry inside a bend for 360° frost tolls!',
    },
    upgrade_tower: {
      index: 5,
      title: 'Upgrade Your Tower',
      body: hasSelectedTower
        ? 'Tap Lv.2 to power up your tower (towers evolve up to Level 5!).'
        : 'Tap your built tower to inspect its range and upgrade it to Level 2.',
    },
  }
  return map[step]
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

export function deriveSiegeViewState(params: {
  gameState: GameState
  hud: HudSnapshot
  isGameMenuOpen: boolean
  dailyGoals: SpiritSiegeSaveData['meta']['dailyGoals']
  onboardingStep: OnboardingStep
  showTouchControls: boolean
  selectedStartLevel: number
  mapFilterTier: 'all' | MapTier
}) {
  const {
    gameState,
    hud,
    isGameMenuOpen,
    dailyGoals,
    onboardingStep,
    showTouchControls,
    selectedStartLevel,
    mapFilterTier,
  } = params
  const isMusicPlaying =
    (gameState.status === 'START' ||
      gameState.status === 'PLAYING' ||
      gameState.status === 'LEVEL_COMPLETE') &&
    !isGameMenuOpen
  const claimableGoalsCount = dailyGoals.filter((g) => !g.claimed && g.progress >= g.target).length
  const onboardingMeta = buildOnboardingMeta(
    onboardingStep,
    showTouchControls,
    Boolean(hud.selectedTower),
  )
  const currentMapName =
    STORY_MAPS[Math.max(0, Math.min(STORY_MAPS.length - 1, gameState.level - 1))]?.name ?? ''
  const selectedStartMap =
    STORY_MAPS[Math.max(0, Math.min(STORY_MAPS.length - 1, selectedStartLevel - 1))] ??
    STORY_MAPS[0]
  const filteredGalleryMaps =
    mapFilterTier === 'all' ? STORY_MAPS : STORY_MAPS.filter((m) => m.tier === mapFilterTier)
  return {
    isMusicPlaying,
    claimableGoalsCount,
    onboardingMeta,
    currentMapName,
    selectedStartMap,
    filteredGalleryMaps,
  }
}

export interface SiegeActionsParams {
  dailyTwistInfo: DailyTwistId
  initialHasRun: boolean
  selectedStartLevel: number
  centuryModalOpen: boolean
  isHowToPlayOpen: boolean
  activeSubModal: ActiveSubModal
  isGameMenuOpen: boolean
  quickBuildType: TowerType | null
  hud: HudSnapshot
  sharedInputRef: RefObject<InputSnapshot>
  levelStartScoreRef: RefObject<number>
  prevLevelRef: RefObject<number>
  flagsRef: RefObject<SiegeFlags>
  gameStateRef: RefObject<GameState>
  gameApiRef: RefObject<GameControlApi | null>
  toastTimerRef: RefObject<number>
  updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
  setGameState: Dispatch<SetStateAction<GameState>>
  setGameKey: Dispatch<SetStateAction<number>>
  setIsGameMenuOpen: Dispatch<SetStateAction<boolean>>
  setIsHowToPlayOpen: Dispatch<SetStateAction<boolean>>
  setActiveSubModal: Dispatch<SetStateAction<ActiveSubModal>>
  setCenturyModalOpen: Dispatch<SetStateAction<boolean>>
  setPerkChoices: Dispatch<SetStateAction<PerkId[]>>
  setQuickBuildType: Dispatch<SetStateAction<TowerType | null>>
  setLastStageReward: Dispatch<SetStateAction<StageWinReward | null>>
  setIsDailyMode: Dispatch<SetStateAction<boolean>>
  setStartEndlessMode: Dispatch<SetStateAction<boolean>>
  setDailyTwist: Dispatch<SetStateAction<DailyTwistId>>
  setSelectedStartLevel: Dispatch<SetStateAction<number>>
  setOnboardingStep: Dispatch<SetStateAction<OnboardingStep>>
  setOnboardingDoneToast: Dispatch<SetStateAction<boolean>>
}

export function useSiegeRunActions(p: SiegeActionsParams) {
  const {
    updateSave,
    setOnboardingStep,
    setOnboardingDoneToast,
    toastTimerRef,
    levelStartScoreRef,
    prevLevelRef,
    flagsRef,
    sharedInputRef,
    setIsGameMenuOpen,
    setIsHowToPlayOpen,
    setActiveSubModal,
    setCenturyModalOpen,
    setPerkChoices,
    setQuickBuildType,
    setLastStageReward,
    setIsDailyMode,
    setStartEndlessMode,
    setDailyTwist,
    setGameState,
    setGameKey,
    dailyTwistInfo,
    initialHasRun,
    gameStateRef,
    selectedStartLevel,
    setSelectedStartLevel,
    centuryModalOpen,
    isHowToPlayOpen,
    activeSubModal,
    isGameMenuOpen,
    quickBuildType,
    hud,
    gameApiRef,
  } = p

  const finishOnboarding = useCallback(
    (showToast: boolean) => {
      setOnboardingStep('complete')
      updateSave((prev) => ({ ...prev, meta: { ...prev.meta, onboardingComplete: true } }))
      if (showToast) {
        setOnboardingDoneToast(true)
        gameAudio.playGoldenWispCatch()
        haptics.jackpot()
        globalThis.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = globalThis.setTimeout(() => setOnboardingDoneToast(false), 2600)
      }
    },
    [setOnboardingDoneToast, setOnboardingStep, toastTimerRef, updateSave],
  )

  const startRun = useCallback(
    (level: number, score: number, daily = false, endless = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_STORY_LEVELS, level))
      levelStartScoreRef.current = score
      prevLevelRef.current = clampedLevel
      flagsRef.current.won = false
      Object.assign(sharedInputRef.current, createInitialInputSnapshot())
      setIsGameMenuOpen(false)
      setIsHowToPlayOpen(false)
      setActiveSubModal('none')
      setCenturyModalOpen(false)
      setPerkChoices([])
      setQuickBuildType(null)
      setLastStageReward(null)
      setIsDailyMode(daily)
      setStartEndlessMode(endless)
      setDailyTwist(daily ? dailyTwistInfo : 'none')
      setGameState((prev) => ({ ...prev, status: 'PLAYING', level: clampedLevel, score }))
      setGameKey((prev) => prev + 1)
    },
    [
      dailyTwistInfo,
      flagsRef,
      levelStartScoreRef,
      prevLevelRef,
      setActiveSubModal,
      setCenturyModalOpen,
      setDailyTwist,
      setGameKey,
      setGameState,
      setIsDailyMode,
      setIsGameMenuOpen,
      setIsHowToPlayOpen,
      setLastStageReward,
      setPerkChoices,
      setQuickBuildType,
      setStartEndlessMode,
      sharedInputRef,
    ],
  )

  const initGame = useCallback(() => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    if (initialHasRun && !flagsRef.current.won) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false)
    } else {
      startRun(selectedStartLevel, 0, false)
    }
  }, [flagsRef, gameStateRef, initialHasRun, levelStartScoreRef, selectedStartLevel, startRun])

  const selectMapLevel = useCallback(
    (lvl: number) => {
      const clamped = Math.max(1, Math.min(TOTAL_STORY_LEVELS, lvl))
      setSelectedStartLevel(clamped)
      setGameState((prev) => (prev.status === 'START' ? { ...prev, level: clamped } : prev))
    },
    [setGameState, setSelectedStartLevel],
  )

  const quitToMainMenu = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.tick()
    setIsGameMenuOpen(false)
    setIsHowToPlayOpen(false)
    setActiveSubModal('none')
    setCenturyModalOpen(false)
    setPerkChoices([])
    setQuickBuildType(null)
    setGameState((prev) => ({ ...prev, status: 'START' }))
  }, [
    setActiveSubModal,
    setCenturyModalOpen,
    setGameState,
    setIsGameMenuOpen,
    setIsHowToPlayOpen,
    setPerkChoices,
    setQuickBuildType,
  ])

  const handleCancelKey = useCallback(() => {
    if (centuryModalOpen) {
      gameAudio.playCrispClick()
      setCenturyModalOpen(false)
    } else if (isHowToPlayOpen) {
      gameAudio.playCrispClick()
      setIsHowToPlayOpen(false)
    } else if (activeSubModal !== 'none') {
      gameAudio.playCrispClick()
      setActiveSubModal('none')
    } else if (gameStateRef.current.status === 'PLAYING') {
      gameAudio.playCrispClick()
      if (isGameMenuOpen) {
        setIsGameMenuOpen(false)
      } else if (quickBuildType) {
        setQuickBuildType(null)
      } else if (hud.selectedPadId || hud.selectedTower) {
        gameApiRef.current?.clearSelection()
      } else {
        setIsGameMenuOpen(true)
      }
    }
  }, [
    activeSubModal,
    centuryModalOpen,
    gameApiRef,
    gameStateRef,
    hud.selectedPadId,
    hud.selectedTower,
    isGameMenuOpen,
    isHowToPlayOpen,
    quickBuildType,
    setActiveSubModal,
    setCenturyModalOpen,
    setIsGameMenuOpen,
    setIsHowToPlayOpen,
    setQuickBuildType,
  ])

  return { finishOnboarding, startRun, initGame, selectMapLevel, quitToMainMenu, handleCancelKey }
}
