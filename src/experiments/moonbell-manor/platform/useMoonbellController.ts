import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getHostBridge,
  subscribeBackPress,
  subscribeHostSettings,
} from '../../shared/host/bridge.ts'
import { blurActiveElement } from '../../shared/input/touch.ts'
import { useAppLifecycle, useIsMobile } from '../../shared/platform/device.ts'
import { useGameSave } from '../../shared/platform/storage.ts'
import { getUpgradeCost, INN_UPGRADES } from '../config/catalog.ts'
import { getDailyHauntProfile } from '../config/daily.ts'
import { getMapLayout, MAP_LAYOUTS } from '../config/maps.ts'
import {
  getConfig,
  MAX_BOND_LEVEL,
  MAX_UPGRADE_LEVEL,
  SHIFT_CONFIGS,
  TOTAL_SHIFTS,
} from '../config/rules.ts'
import { advanceGoals, createInitialHud } from '../simulation/shiftState.ts'
import type * as T from '../types.ts'
import {
  createTouchState,
  type TouchState,
  useTouchMode,
  useTouchReset,
} from '../ui/TouchControls.tsx'
import { gameAudio } from './audio.ts'
import { useDailyRewards } from './dailyRewards.ts'
import { haptics } from './haptics.ts'
import { type ControlMode, createInitialInputSnapshot, type InputSnapshot } from './input.ts'
import { buildMoonbellOnboardingMeta, resolveMoonbellOnboardingStep } from './onboarding.ts'
import { type MoonbellSaveData, moonbellSaveStore, newCareer } from './save.ts'
import { useCare } from './useCare.ts'

export type ModalKind = 'none' | 'menu' | 'ledger' | 'levels'
type UpdateSave = ReturnType<typeof useGameSave<MoonbellSaveData>>[1]
interface RunState {
  won: boolean
  pickedRoom: boolean
  autoplayed: boolean
  prevLevel: number
  startScore: number
}

const tapUi = (haptic: 'tap' | 'detent' = 'tap') => {
  gameAudio.playCrispClick()
  haptics.trigger(haptic)
}
const tapUiBlur = () => {
  tapUi()
  blurActiveElement()
}

const STATUS_AUDIO: Partial<Record<T.GameState['status'], () => void>> = {
  GAME_OVER: () => gameAudio.playDefeatMotif(),
  VICTORY: () => gameAudio.playVictoryFanfare(),
  LEVEL_COMPLETE: () => gameAudio.playLevelUpStinger(),
}

const patchMeta = (
  updateSave: UpdateSave,
  fn: (m: MoonbellSaveData['meta']) => Partial<MoonbellSaveData['meta']>,
) => updateSave((prev) => ({ ...prev, meta: { ...prev.meta, ...fn(prev.meta) } }))

function useMoonbellOnboarding(
  initialComplete: boolean,
  gameStatus: T.GameState['status'],
  hud: T.HudTelemetry,
  updateSave: UpdateSave,
) {
  const [step, setStep] = useState<T.MoonbellOnboardingStep>(() =>
    initialComplete ? 'complete' : 'move_brew',
  )
  const [onboardingDoneToast, setOnboardingDoneToast] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])
  useEffect(() => clearToast, [clearToast])

  const completeOnboarding = useCallback(
    (showToast: boolean) => {
      setStep('complete')
      updateSave((p) =>
        p.meta.onboardingComplete ? p : { ...p, meta: { ...p.meta, onboardingComplete: true } },
      )
      clearToast()
      setOnboardingDoneToast(showToast)
      if (showToast) {
        timerRef.current = setTimeout(() => {
          setOnboardingDoneToast(false)
          timerRef.current = null
        }, 3200)
      }
    },
    [clearToast, updateSave],
  )

  useEffect(() => {
    if (gameStatus !== 'PLAYING' || step === 'complete') {
      return
    }
    const nextStep = resolveMoonbellOnboardingStep(step, hud)
    if (nextStep === step) {
      return
    }
    gameAudio.playCrispClick()
    if (nextStep === 'complete') {
      completeOnboarding(true)
    } else {
      setStep(nextStep)
    }
  }, [gameStatus, hud, step, completeOnboarding])

  const skipOnboarding = useCallback(() => {
    tapUi()
    completeOnboarding(false)
  }, [completeOnboarding])
  const replayOnboarding = useCallback(() => {
    clearToast()
    setOnboardingDoneToast(false)
    setStep('move_brew')
    updateSave((p) =>
      p.meta.onboardingComplete ? { ...p, meta: { ...p.meta, onboardingComplete: false } } : p,
    )
  }, [clearToast, updateSave])
  return { step, onboardingDoneToast, skipOnboarding, replayOnboarding }
}

function useMetaActions(p: {
  save: MoonbellSaveData
  updateSave: UpdateSave
  setGameState: React.Dispatch<React.SetStateAction<T.GameState>>
  setShiftSummary: React.Dispatch<React.SetStateAction<T.ShiftSummary | null>>
  setOpenModal: React.Dispatch<React.SetStateAction<ModalKind>>
  runRef: React.RefObject<RunState>
}) {
  const { save, updateSave, setGameState, setShiftSummary, setOpenModal, runRef } = p
  const handleToggleMenu = useCallback(() => {
    tapUi()
    setOpenModal((cur) => {
      if (cur === 'menu') {
        blurActiveElement()
      }
      return cur === 'none' ? 'menu' : 'none'
    })
  }, [setOpenModal])

  const selectManorWing = useCallback(
    (level: number) => {
      tapUi('detent')
      runRef.current.pickedRoom = true
      setGameState((prev) => ({
        ...prev,
        level: Math.max(1, Math.min(MAP_LAYOUTS.length, level)),
      }))
    },
    [runRef, setGameState],
  )

  const handleContractEvent = useCallback(
    (kind: T.ProgressEvent, archetype?: T.GhostArchetypeId, streak?: number) =>
      patchMeta(updateSave, (m) => ({
        bonds: archetype
          ? { ...m.bonds, [archetype]: Math.min(MAX_BOND_LEVEL, (m.bonds[archetype] ?? 0) + 1) }
          : m.bonds,
        ...advanceGoals(m, kind, streak),
      })),
    [updateSave],
  )

  const handleShiftComplete = useCallback(
    (summary: T.ShiftSummary) => {
      setShiftSummary(summary)
      patchMeta(updateSave, (m) => ({
        moonShards: m.moonShards + summary.shardsEarned,
        career: {
          ...m.career,
          xp: m.career.xp + summary.xpEarned,
          threeStarShifts: m.career.threeStarShifts + (summary.stars >= 3 ? 1 : 0),
          bestStreak: Math.max(m.career.bestStreak, summary.bestStreak),
        },
      }))
    },
    [updateSave, setShiftSummary],
  )

  const claimContract = useCallback(
    (contractId: T.DailyContract['id']) => {
      const target = save.meta.dailyContracts.find((c) => c.id === contractId)
      if (!target || target.claimed || target.progress < target.target) {
        return
      }
      gameAudio.playKeepsakeAscend()
      haptics.trigger('upgrade')
      patchMeta(updateSave, (m) => ({
        moonShards: m.moonShards + target.rewardShards,
        career: { ...m.career, xp: m.career.xp + 120 },
        dailyContracts: m.dailyContracts.map((c) =>
          c.id === contractId ? { ...c, claimed: true } : c,
        ),
      }))
      setGameState((gs) => ({ ...gs, score: gs.score + target.rewardScore }))
    },
    [save.meta.dailyContracts, updateSave, setGameState],
  )

  const buyUpgrade = useCallback(
    (id: T.InnUpgradeId) => {
      const def = INN_UPGRADES.find((u) => u.id === id)
      if (!def) {
        return
      }
      const curLv = save.meta.upgrades[id] ?? 0
      const cost = getUpgradeCost(def, curLv)
      if (curLv >= MAX_UPGRADE_LEVEL || save.meta.moonShards < cost) {
        gameAudio.playErrorBuzz()
        haptics.trigger('error')
        return
      }
      gameAudio.playUpgradeBuild()
      haptics.trigger('upgrade')
      patchMeta(updateSave, (m) => ({
        moonShards: m.moonShards - cost,
        upgrades: { ...m.upgrades, [id]: Math.min(MAX_UPGRADE_LEVEL, curLv + 1) },
      }))
    },
    [save.meta.moonShards, save.meta.upgrades, updateSave],
  )

  return {
    handleContractEvent,
    handleShiftComplete,
    claimContract,
    buyUpgrade,
    handleToggleMenu,
    selectManorWing,
  }
}

function useMoonbellSync(p: {
  gameState: T.GameState
  sfxMuted: boolean
  hapticsOn: boolean
  updateSave: UpdateSave
  setOpenModal: React.Dispatch<React.SetStateAction<ModalKind>>
  setGameState: React.Dispatch<React.SetStateAction<T.GameState>>
  initGame: () => void
  modalRef: React.RefObject<ModalKind>
  gameStateRef: React.RefObject<T.GameState>
  runRef: React.RefObject<RunState>
}) {
  const { gameState, sfxMuted, hapticsOn, updateSave, setOpenModal, initGame, modalRef } = p
  const { setGameState } = p
  const { gameStateRef, runRef } = p
  useEffect(() => {
    // Back closes a page first, then leaves a lost night for the manor.
    const stepBack = () => {
      if (modalRef.current !== 'none') {
        setOpenModal('none')
        return true
      }
      if (gameStateRef.current.status === 'GAME_OVER') {
        setGameState((prev) => ({ ...prev, status: 'START' }))
        return true
      }
      return false
    }
    const closeOverlay = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      if (event.repeat) {
        if (modalRef.current !== 'none') {
          event.preventDefault()
        }
      } else if (stepBack()) {
        event.preventDefault()
      }
    }
    globalThis.addEventListener('keydown', closeOverlay, true)
    const u1 = subscribeBackPress(() => {
      if (stepBack()) {
        return true
      }
      if (gameStateRef.current.status === 'PLAYING') {
        setOpenModal('menu')
        return true
      }
      return false
    })
    const u2 = subscribeHostSettings((next) =>
      updateSave((prev) => ({ ...prev, settings: { ...prev.settings, ...next } })),
    )
    return () => {
      globalThis.removeEventListener('keydown', closeOverlay, true)
      u1()
      u2()
    }
  }, [gameStateRef, modalRef, setGameState, setOpenModal, updateSave])
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'))
    gameAudio.setMuted(sfxMuted)
    haptics.setEnabled(hapticsOn)
  }, [sfxMuted, hapticsOn])
  useAppLifecycle(() => {
    if (gameStateRef.current.status === 'PLAYING') {
      setOpenModal('menu')
    }
  })
  useEffect(() => {
    if (gameState.level !== runRef.current.prevLevel) {
      runRef.current.prevLevel = gameState.level
      runRef.current.startScore = gameStateRef.current.score
    }
    if (gameState.status === 'VICTORY') {
      runRef.current.won = true
    }
    STATUS_AUDIO[gameState.status]?.()
    getHostBridge().postEvent('game:state', gameState)
    if (gameState.status === 'PLAYING' || gameState.status === 'LEVEL_COMPLETE') {
      updateSave((prev) =>
        prev.run.level === gameState.level && prev.run.score === gameState.score
          ? prev
          : { ...prev, run: { level: gameState.level, score: gameState.score } },
      )
    }
  }, [gameState, gameStateRef, runRef, updateSave])
  useEffect(() => {
    if (
      !runRef.current.autoplayed &&
      new URLSearchParams(globalThis.location.search).has('autoplay')
    ) {
      runRef.current.autoplayed = true
      initGame()
    }
  }, [initGame, runRef])
}

function applyTouchModeToggle(prev: MoonbellSaveData, touch: TouchState): MoonbellSaveData {
  const next = !prev.meta.useJoystick
  Object.assign(touch, {
    useJoystick: next,
    tapTarget: null,
    stickActive: false,
    stickX: 0,
    stickY: 0,
  })
  return { ...prev, meta: { ...prev.meta, useJoystick: next } }
}

export function useMoonbellController() {
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const touchRef = useRef(createTouchState())
  const [controlMode, setControlMode] = useState<ControlMode>('keyboard')
  const showTouchControls = useTouchMode(touchRef)
  const [save, updateSave] = useGameSave(moonbellSaveStore)
  const useJoystick = save.meta.useJoystick
  touchRef.current.useJoystick = useJoystick
  const dailyProfile = useMemo(() => getDailyHauntProfile(), [])
  const assistOnRef = useRef(save.settings.assistOn)
  assistOnRef.current = save.settings.assistOn

  const [shiftSummary, setShiftSummary] = useState<T.ShiftSummary | null>(null)
  const [openModal, setOpenModal] = useState<ModalKind>('none')
  const [ledgerTab, setLedgerTab] = useState<T.LedgerTab>('trophies')
  const [launchBadge, setLaunchBadge] = useState<string | null>(null)

  const initialHasRun = save.run.level > 1 || save.run.score > 0
  const startLevel = Math.min(save.run.level, TOTAL_SHIFTS)
  const runRef = useRef<RunState>({
    won: false,
    pickedRoom: false,
    autoplayed: false,
    prevLevel: startLevel,
    startScore: save.run.score,
  })
  const [gameState, setGameState] = useState<T.GameState>({
    status: 'START',
    score: save.run.score,
    level: startLevel,
  })
  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState
  const modalRef = useRef(openModal)
  modalRef.current = openModal
  const [gameKey, setGameKey] = useState(0)
  const [hud, setHud] = useState<T.HudTelemetry>(() => createInitialHud(startLevel))

  const care = useCare(save, updateSave, gameState, gameKey)
  useTouchReset(touchRef, gameState.status, showTouchControls, openModal === 'menu')

  const startRun = useCallback(
    (level: number, score: number, freshMeta = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_SHIFTS, level))
      Object.assign(runRef.current, { startScore: score, prevLevel: clampedLevel, won: false })
      Object.assign(sharedInputRef.current, createInitialInputSnapshot())
      Object.assign(touchRef.current, { tapTarget: null })
      setOpenModal('none')
      setShiftSummary(null)
      setLaunchBadge(null)
      blurActiveElement()
      if (freshMeta) {
        updateSave((prev) => newCareer(prev, clampedLevel, score, dailyProfile.contracts))
      }
      setHud(createInitialHud(clampedLevel))
      setGameState((prev) => ({ ...prev, status: 'PLAYING', level: clampedLevel, score }))
      setGameKey((prev) => prev + 1)
    },
    [dailyProfile.contracts, updateSave],
  )

  const initGame = useCallback(() => {
    tapUi()
    if (initialHasRun && !runRef.current.won && !runRef.current.pickedRoom) {
      startRun(gameStateRef.current.level, runRef.current.startScore, false)
    } else if (runRef.current.pickedRoom) {
      runRef.current.pickedRoom = false
      startRun(gameStateRef.current.level, 0, true)
    } else {
      startRun(1, 0, true)
    }
  }, [startRun, initialHasRun])

  useMoonbellSync({
    gameState,
    sfxMuted: save.settings.sfxMuted,
    hapticsOn: save.settings.hapticsOn,
    updateSave,
    setOpenModal,
    setGameState,
    initGame,
    modalRef,
    gameStateRef,
    runRef,
  })

  const meta = useMetaActions({
    save,
    updateSave,
    setGameState,
    setShiftSummary,
    setOpenModal,
    runRef,
  })
  const ob = useMoonbellOnboarding(save.meta.onboardingComplete, gameState.status, hud, updateSave)
  const onboardingMeta = useMemo(
    () =>
      buildMoonbellOnboardingMeta(ob.step, {
        showTouchControls,
        mode: controlMode,
        hud,
        useJoystick,
      }),
    [ob.step, showTouchControls, controlMode, hud, useJoystick],
  )
  const toggleTouchMove = useCallback(() => {
    tapUi()
    updateSave((prev) => applyTouchModeToggle(prev, touchRef.current))
  }, [updateSave])
  const replayWalkthrough = useCallback(() => {
    tapUiBlur()
    ob.replayOnboarding()
    setOpenModal('none')
    if (gameStateRef.current.status !== 'PLAYING') {
      initGame()
    }
  }, [ob, initGame])
  const levelStartScoreRef = useMemo(
    () => ({
      get current() {
        return runRef.current.startScore
      },
    }),
    [],
  )
  const shiftIdx = Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, (gameState.level || 1) - 1))

  return {
    isMobile: useIsMobile(),
    sharedInputRef,
    touchRef,
    controlMode,
    setControlMode,
    showTouchControls,
    useJoystick,
    toggleTouchMove,
    save,
    updateSave,
    dailyProfile,
    assistOnRef,
    shiftSummary,
    openModal,
    setOpenModal,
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
    isOverlayPaused: openModal !== 'none',
    isMusicPlaying:
      (gameState.status === 'PLAYING' || gameState.status === 'LEVEL_COMPLETE') &&
      openModal !== 'menu',
    shiftTotalDuration: getConfig('shiftDuration') + (SHIFT_CONFIGS[shiftIdx]?.durationBonus ?? 0),
    activeRoom: getMapLayout(gameState.level || 1),
    onboardingStep: ob.step,
    onboardingMeta,
    onboardingDoneToast: ob.onboardingDoneToast,
    skipOnboarding: ob.skipOnboarding,
    replayWalkthrough,
    ...care,
    ...useDailyRewards({ save, updateSave, shiftSummary, gameState, setGameState, gameKey }),
    ...meta,
  }
}
