import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getHostBridge,
  subscribeBackPress,
  subscribeHostSettings,
} from '../../shared/host/bridge.ts'
import { blurActiveElement } from '../../shared/input/touch.ts'
import { useAppLifecycle, useIsMobile } from '../../shared/platform/device.ts'
import { useGameSave } from '../../shared/platform/storage.ts'
import { getDailyHauntProfile } from '../config/daily.ts'
import { getMapLayout, MAP_LAYOUTS } from '../config/maps.ts'
import { getConfig, SHIFT_CONFIGS, TOTAL_SHIFTS } from '../config/rules.ts'
import { createInitialHud } from '../simulation/shiftState.ts'
import type {
  GameState,
  HudTelemetry,
  LedgerTab,
  MoonbellOnboardingStep,
  ShiftSummary,
} from '../types.ts'
import { createTouchState, useTouchMode, useTouchReset } from '../ui/TouchControls.tsx'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { createInitialInputSnapshot, type InputSnapshot } from './input.ts'
import { buildMoonbellOnboardingMeta, resolveMoonbellOnboardingStep } from './onboarding.ts'
import { DEFAULT_UPGRADES, type MoonbellSaveData, moonbellSaveStore } from './save.ts'
import { useMoonbellMetaActions } from './useMoonbellMeta.ts'

interface RunFlags {
  won: boolean
  pickedRoom: boolean
  autoplayed: boolean
}

function getShiftTotalDuration(level: number): number {
  const shiftIndex = Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, (level || 1) - 1))
  return getConfig('shiftDuration') + (SHIFT_CONFIGS[shiftIndex]?.durationBonus ?? 0)
}

function stepWingLevel(current: number, dir: 1 | -1): number {
  if (dir < 0) {
    return current <= 1 ? MAP_LAYOUTS.length : current - 1
  }
  return current >= MAP_LAYOUTS.length ? 1 : current + 1
}

function useMoonbellBackPress(params: {
  readonly isHowToPlayOpen: boolean
  readonly isGuestbookOpen: boolean
  readonly isGameMenuOpen: boolean
  readonly gameStateRef: React.RefObject<GameState>
  readonly setIsHowToPlayOpen: (open: boolean) => void
  readonly setIsGuestbookOpen: (open: boolean) => void
  readonly setIsGameMenuOpen: (open: boolean) => void
}): void {
  const latestRef = useRef(params)
  latestRef.current = params

  useEffect(
    () =>
      subscribeBackPress(() => {
        const {
          isHowToPlayOpen,
          isGuestbookOpen,
          isGameMenuOpen,
          gameStateRef,
          setIsHowToPlayOpen,
          setIsGuestbookOpen,
          setIsGameMenuOpen,
        } = latestRef.current
        if (isHowToPlayOpen) {
          setIsHowToPlayOpen(false)
          return true
        }
        if (isGuestbookOpen) {
          setIsGuestbookOpen(false)
          return true
        }
        if (isGameMenuOpen) {
          setIsGameMenuOpen(false)
          return true
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen(true)
          return true
        }
        return false
      }),
    [],
  )
}

function useMoonbellLifecycleSync(params: {
  readonly gameState: GameState
  readonly gameStateRef: React.RefObject<GameState>
  readonly levelStartScoreRef: React.RefObject<number>
  readonly prevLevelRef: React.RefObject<number>
  readonly runFlagsRef: React.RefObject<RunFlags>
  readonly sfxMuted: boolean
  readonly hapticsOn: boolean
  readonly updateSave: (updater: (prev: MoonbellSaveData) => MoonbellSaveData) => void
  readonly onPauseInBackground: () => void
  readonly onAutoplay: () => void
}): void {
  const {
    gameState,
    gameStateRef,
    levelStartScoreRef,
    prevLevelRef,
    runFlagsRef,
    sfxMuted,
    hapticsOn,
    updateSave,
    onPauseInBackground,
    onAutoplay,
  } = params

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'))
    gameAudio.setMuted(sfxMuted)
    haptics.setEnabled(hapticsOn)
  }, [sfxMuted, hapticsOn])

  useEffect(
    () =>
      subscribeHostSettings((next) => {
        updateSave((prev) => ({ ...prev, settings: { ...prev.settings, ...next } }))
      }),
    [updateSave],
  )

  useAppLifecycle(() => {
    if (gameStateRef.current.status === 'PLAYING') {
      onPauseInBackground()
    }
  })

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level
      levelStartScoreRef.current = gameStateRef.current.score
    }
    if (gameState.status === 'VICTORY') {
      runFlagsRef.current.won = true
    }
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif()
    } else if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare()
    } else if (gameState.status === 'LEVEL_COMPLETE') {
      gameAudio.playLevelUpStinger()
    }
    getHostBridge().postEvent('game:state', gameState)
  }, [gameState, gameStateRef, levelStartScoreRef, prevLevelRef, runFlagsRef])

  useEffect(() => {
    if (gameState.status === 'PLAYING' || gameState.status === 'LEVEL_COMPLETE') {
      updateSave((prev) => {
        if (prev.run.level === gameState.level && prev.run.score === gameState.score) {
          return prev
        }
        return { ...prev, run: { level: gameState.level, score: gameState.score } }
      })
    }
  }, [gameState.status, gameState.level, gameState.score, updateSave])

  useEffect(() => {
    if (
      !runFlagsRef.current.autoplayed &&
      new URLSearchParams(globalThis.location.search).has('autoplay')
    ) {
      runFlagsRef.current.autoplayed = true
      onAutoplay()
    }
  }, [runFlagsRef, onAutoplay])
}

function useMoonbellOnboarding(params: {
  readonly initialComplete: boolean
  readonly gameStatus: GameState['status']
  readonly hud: HudTelemetry
  readonly showTouchControls: boolean
  readonly updateSave: (updater: (prev: MoonbellSaveData) => MoonbellSaveData) => void
}) {
  const { initialComplete, gameStatus, hud, showTouchControls, updateSave } = params
  const [onboardingStep, setOnboardingStep] = useState<MoonbellOnboardingStep>(() =>
    initialComplete ? 'complete' : 'move_brew',
  )
  const [onboardingDoneToast, setOnboardingDoneToast] = useState(false)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
    },
    [],
  )

  const completeOnboarding = useCallback(
    (showToast: boolean) => {
      setOnboardingStep('complete')
      updateSave((prev) =>
        prev.meta.onboardingComplete
          ? prev
          : { ...prev, meta: { ...prev.meta, onboardingComplete: true } },
      )
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
      if (showToast) {
        setOnboardingDoneToast(true)
        toastTimerRef.current = setTimeout(() => {
          setOnboardingDoneToast(false)
          toastTimerRef.current = null
        }, 3200)
      } else {
        setOnboardingDoneToast(false)
      }
    },
    [updateSave],
  )

  const skipOnboarding = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    completeOnboarding(false)
  }, [completeOnboarding])

  useEffect(() => {
    if (gameStatus !== 'PLAYING' || onboardingStep === 'complete') {
      return
    }
    const nextStep = resolveMoonbellOnboardingStep(onboardingStep, hud)
    if (nextStep === onboardingStep) {
      return
    }
    gameAudio.playCrispClick()
    if (nextStep === 'complete') {
      completeOnboarding(true)
    } else {
      setOnboardingStep(nextStep)
    }
  }, [gameStatus, hud, onboardingStep, completeOnboarding])

  const onboardingMeta = useMemo(
    () => buildMoonbellOnboardingMeta(onboardingStep, showTouchControls),
    [onboardingStep, showTouchControls],
  )

  return { onboardingMeta, onboardingDoneToast, skipOnboarding }
}

export function useMoonbellController() {
  const isMobile = useIsMobile()
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const touchRef = useRef(createTouchState())
  const showTouchControls = useTouchMode(touchRef)
  const [save, updateSave] = useGameSave(moonbellSaveStore)
  const dailyProfile = useMemo(() => getDailyHauntProfile(), [])

  const { sfxMuted, hapticsOn, assistOn } = save.settings
  const assistOnRef = useRef(assistOn)
  assistOnRef.current = assistOn

  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null)
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false)
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false)
  const [isGuestbookOpen, setIsGuestbookOpen] = useState(false)
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('guests')
  const [launchBadge, setLaunchBadge] = useState<string | null>(null)

  const initialHasRun = save.run.level > 1 || save.run.score > 0
  const startLevel = Math.min(save.run.level, TOTAL_SHIFTS)
  const startScore = save.run.score
  const levelStartScoreRef = useRef(startScore)
  const prevLevelRef = useRef(startLevel)
  const runFlagsRef = useRef<RunFlags>({ won: false, pickedRoom: false, autoplayed: false })

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  })
  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState
  const [gameKey, setGameKey] = useState(0)
  const [hud, setHud] = useState<HudTelemetry>(() => createInitialHud(startLevel))

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen)

  const startRun = useCallback(
    (level: number, score: number, freshMeta = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_SHIFTS, level))
      levelStartScoreRef.current = score
      prevLevelRef.current = clampedLevel
      runFlagsRef.current.won = false
      Object.assign(sharedInputRef.current, createInitialInputSnapshot())
      setIsGameMenuOpen(false)
      setIsHowToPlayOpen(false)
      setIsGuestbookOpen(false)
      setShiftSummary(null)
      setLaunchBadge(null)
      blurActiveElement()
      if (freshMeta) {
        updateSave((prev) => ({
          ...prev,
          run: { level: clampedLevel, score },
          meta: {
            ...prev.meta,
            moonShards: 0,
            moonCycle: 1,
            upgrades: { ...DEFAULT_UPGRADES },
            dailyContracts: dailyProfile.contracts.map((c) => ({ ...c })),
          },
        }))
      }
      setHud(createInitialHud(clampedLevel))
      setGameState((prev) => ({ ...prev, status: 'PLAYING', level: clampedLevel, score }))
      setGameKey((prev) => prev + 1)
    },
    [dailyProfile.contracts, updateSave],
  )

  const initGame = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    if (initialHasRun && !runFlagsRef.current.won && !runFlagsRef.current.pickedRoom) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false)
    } else if (runFlagsRef.current.pickedRoom) {
      runFlagsRef.current.pickedRoom = false
      startRun(gameStateRef.current.level, 0, true)
    } else {
      startRun(1, 0, true)
    }
  }, [startRun, initialHasRun])

  useMoonbellLifecycleSync({
    gameState,
    gameStateRef,
    levelStartScoreRef,
    prevLevelRef,
    runFlagsRef,
    sfxMuted,
    hapticsOn,
    updateSave,
    onPauseInBackground: () => setIsGameMenuOpen(true),
    onAutoplay: initGame,
  })

  useMoonbellBackPress({
    isHowToPlayOpen,
    isGuestbookOpen,
    isGameMenuOpen,
    gameStateRef,
    setIsHowToPlayOpen,
    setIsGuestbookOpen,
    setIsGameMenuOpen,
  })

  const handleToggleMenu = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.trigger('tap')
    if (isHowToPlayOpen) {
      setIsHowToPlayOpen(false)
    } else if (isGuestbookOpen) {
      setIsGuestbookOpen(false)
    } else {
      setIsGameMenuOpen((open) => {
        const next = !open
        if (!next) {
          blurActiveElement()
        }
        return next
      })
    }
  }, [isGuestbookOpen, isHowToPlayOpen])

  const stepManorWing = useCallback((dir: 1 | -1) => {
    gameAudio.playCrispClick()
    haptics.trigger('detent')
    runFlagsRef.current.pickedRoom = true
    setGameState((prev) => ({ ...prev, level: stepWingLevel(prev.level, dir) }))
  }, [])

  const meta = useMoonbellMetaActions({ save, updateSave, setGameState, setShiftSummary })
  const onboarding = useMoonbellOnboarding({
    initialComplete: save.meta.onboardingComplete,
    gameStatus: gameState.status,
    hud,
    showTouchControls,
    updateSave,
  })
  const isOverlayPaused = isGameMenuOpen || isHowToPlayOpen || isGuestbookOpen
  const isMusicPlaying =
    (gameState.status === 'PLAYING' || gameState.status === 'LEVEL_COMPLETE') && !isGameMenuOpen
  const shiftTotalDuration = getShiftTotalDuration(gameState.level)
  const activeRoom = getMapLayout(gameState.level || 1)

  return {
    isMobile,
    sharedInputRef,
    touchRef,
    showTouchControls,
    save,
    updateSave,
    dailyProfile,
    assistOnRef,
    shiftSummary,
    isGameMenuOpen,
    setIsGameMenuOpen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    isGuestbookOpen,
    setIsGuestbookOpen,
    ledgerTab,
    setLedgerTab,
    launchBadge,
    setLaunchBadge,
    levelStartScoreRef,
    gameState,
    setGameState,
    gameStateRef,
    gameKey,
    hud,
    setHud,
    startRun,
    initGame,
    handleToggleMenu,
    stepManorWing,
    isOverlayPaused,
    isMusicPlaying,
    shiftTotalDuration,
    activeRoom,
    ...onboarding,
    ...meta,
  }
}
