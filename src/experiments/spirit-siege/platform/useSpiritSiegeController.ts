import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { subscribeBackPress } from '../../shared/host/bridge.ts'
import { createBaseTouchState, useTouchMode, useTouchReset } from '../../shared/input/touch.ts'
import { useIsMobile } from '../../shared/platform/device.ts'
import { useGameSave } from '../../shared/platform/storage.ts'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { getDailyChallengeInfo } from '../config/progression.ts'
import { TOTAL_STORY_LEVELS } from '../config/rules.ts'
import { TOWER_ORDER } from '../config/towers.ts'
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
  TouchState,
  TowerType,
} from '../types.ts'
import { gameAudio } from './audio.ts'
import {
  type ControlMode,
  createInitialInputSnapshot,
  type InputPulse,
  type InputSnapshot,
} from './input.ts'
import { spiritSiegeSaveStore } from './save.ts'
import { isModalBlocking, useGameplayShortcuts } from './shortcuts.ts'
import { deriveSiegeViewState, INITIAL_HUD, useSiegeRunActions } from './useSpiritSiegeActions.ts'
import {
  type SiegeFlags,
  useSiegeLifecycleSync,
  useSiegeTransientFeedback,
} from './useSpiritSiegeFeedback.ts'
import { useSpiritSiegeMetaHandlers } from './useSpiritSiegeMeta.ts'

const createTouchResetState = (usingTouch: boolean): TouchState => createBaseTouchState(usingTouch)

export type SiegeStateHooks = ReturnType<typeof useSiegeStateHooks>

function useSiegeStateHooks(startLevel: number, startScore: number, onboardingComplete: boolean) {
  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  })
  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState
  const [gameKey, setGameKey] = useState(0)
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false)
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false)
  const [activeSubModal, setActiveSubModal] = useState<ActiveSubModal>('none')
  const [mapFilterTier, setMapFilterTier] = useState<'all' | MapTier>('all')
  const [perkChoices, setPerkChoices] = useState<PerkId[]>([])
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [quickBuildType, setQuickBuildType] = useState<TowerType | null>(null)
  const [centuryModalOpen, setCenturyModalOpen] = useState(false)
  const [upgradePulseCount, setUpgradePulseCount] = useState(0)
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>(() =>
    onboardingComplete ? 'complete' : 'pick_tower',
  )
  const [onboardingDoneToast, setOnboardingDoneToast] = useState(false)
  const [isDailyMode, setIsDailyMode] = useState(false)
  const [startEndlessMode, setStartEndlessMode] = useState(false)
  const [isHelped, setIsHelped] = useState(false)
  const [dailyTwist, setDailyTwist] = useState<DailyTwistId>('none')
  const [selectedStartLevel, setSelectedStartLevel] = useState(startLevel)
  const [lastStageReward, setLastStageReward] = useState<StageWinReward | null>(null)

  return {
    gameState,
    setGameState,
    gameStateRef,
    gameKey,
    setGameKey,
    isGameMenuOpen,
    setIsGameMenuOpen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    activeSubModal,
    setActiveSubModal,
    mapFilterTier,
    setMapFilterTier,
    perkChoices,
    setPerkChoices,
    hud,
    setHud,
    quickBuildType,
    setQuickBuildType,
    centuryModalOpen,
    setCenturyModalOpen,
    upgradePulseCount,
    setUpgradePulseCount,
    onboardingStep,
    setOnboardingStep,
    onboardingDoneToast,
    setOnboardingDoneToast,
    isDailyMode,
    setIsDailyMode,
    startEndlessMode,
    setStartEndlessMode,
    isHelped,
    setIsHelped,
    dailyTwist,
    setDailyTwist,
    selectedStartLevel,
    setSelectedStartLevel,
    lastStageReward,
    setLastStageReward,
  }
}

/** The web game counts as Pro: it gives the daily rewards without an ad and has no shop. */
const IS_PRO = true

export type SiegeController = ReturnType<typeof useSpiritSiegeController>

export function useSpiritSiegeController() {
  const isMobile = useIsMobile()
  const [controlMode, setControlMode] = useState<ControlMode>('mouse')
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const touchRef = useRef<TouchState>(createBaseTouchState())
  const showTouchControls = useTouchMode(touchRef)
  const gameApiRef = useRef<GameControlApi | null>(null)
  const [save, updateSave] = useGameSave(spiritSiegeSaveStore)
  const [dailyInfo, todayKey] = [
    useMemo(() => getDailyChallengeInfo(), []),
    useMemo(() => getTodayDateKey(), []),
  ]
  const assistOnRef = useRef(save.settings.assistOn)
  assistOnRef.current = save.settings.assistOn

  const initialHasRun = save.run.level > 1 || save.run.score > 0
  const startLevel = Math.min(save.run.level, TOTAL_STORY_LEVELS)
  const levelStartScoreRef = useRef(save.run.score)
  const prevLevelRef = useRef(startLevel)
  const flagsRef = useRef<SiegeFlags>({
    won: false,
    autoplayed: false,
    upgradeHoldTriggered: false,
  })
  const toastTimerRef = useRef(0)
  useEffect(() => () => globalThis.clearTimeout(toastTimerRef.current), [])

  const st = useSiegeStateHooks(startLevel, save.run.score, save.meta.onboardingComplete)
  const actions = useSiegeRunActions({
    st,
    dailyTwistInfo: dailyInfo.twist,
    initialHasRun,
    homeUpgrades: save.meta.homeUpgrades,
    difficulty: save.meta.difficulty,
    assistOnRef,
    sharedInputRef,
    levelStartScoreRef,
    prevLevelRef,
    flagsRef,
    gameApiRef,
    toastTimerRef,
    updateSave,
  })
  const feedback = useSiegeTransientFeedback({
    hud: st.hud,
    onboardingStep: st.onboardingStep,
    setOnboardingStep: st.setOnboardingStep,
    gameStatus: st.gameState.status,
    gameKey: st.gameKey,
    quickBuildType: st.quickBuildType,
    setQuickBuildType: st.setQuickBuildType,
    gameApiRef,
    flagsRef,
    initialCoins: INITIAL_HUD.coins,
    finishOnboarding: actions.finishOnboarding,
  })

  useTouchReset(touchRef, createTouchResetState, {
    resetKey: st.gameState.status,
    showTouchControls,
    isGameMenuOpen: st.isGameMenuOpen,
  })
  useSiegeLifecycleSync({
    gameState: st.gameState,
    gameStateRef: st.gameStateRef,
    levelStartScoreRef,
    prevLevelRef,
    flagsRef,
    sfxMuted: save.settings.sfxMuted,
    hapticsOn: save.settings.hapticsOn,
    isEndless: st.hud.isEndless,
    wave: st.hud.wave,
    continued: st.hud.continued,
    bestEndlessRound: save.meta.bestEndlessRound,
    updateSave,
    onPauseInBackground: () => st.setIsGameMenuOpen(true),
    onAutoplay: actions.initGame,
  })

  const isSimPaused = isModalBlocking(st)
  const backHandlerRef = useRef<() => boolean>(() => false)
  backHandlerRef.current = () => {
    if (
      isSimPaused ||
      st.hud.selectedTower ||
      st.hud.activePowerMode !== 'none' ||
      st.quickBuildType !== null ||
      st.gameStateRef.current.status === 'PLAYING'
    ) {
      actions.handleCancelKey()
      return true
    }
    return false
  }
  useEffect(() => subscribeBackPress(() => backHandlerRef.current()), [])

  useGameplayShortcuts({
    gameStateRef: st.gameStateRef,
    gameApiRef,
    isSimPaused,
    hud: st.hud,
    onToggleQuickBuild: (type) => st.setQuickBuildType((prev) => (prev === type ? null : type)),
  })

  const handleControlPulse = useCallback(
    (pulse: InputPulse) => {
      if (pulse === 'cancel') {
        actions.handleCancelKey()
        return
      }
      if (st.gameStateRef.current.status !== 'PLAYING' || isSimPaused) {
        return
      }
      const api = gameApiRef.current
      if (pulse === 'shock') {
        api?.activateShockBellMode()
      } else if (pulse === 'boost') {
        api?.castSpeedBoost()
      } else if (pulse === 'wave') {
        api?.sendNextWave()
      } else if (pulse === 'speed') {
        api?.toggleSpeed()
      } else if (pulse === 'prevTower' || pulse === 'nextTower') {
        const delta = pulse === 'nextTower' ? 1 : -1
        st.setQuickBuildType((prev) => {
          if (prev === null) {
            return (delta > 0 ? TOWER_ORDER[0] : TOWER_ORDER.at(-1)) ?? null
          }
          const idx = TOWER_ORDER.indexOf(prev)
          const nextIdx = (idx + delta + TOWER_ORDER.length) % TOWER_ORDER.length
          return TOWER_ORDER[nextIdx] ?? null
        })
        gameAudio.playCrispClick()
      }
    },
    [actions.handleCancelKey, isSimPaused, st.gameStateRef, st.setQuickBuildType],
  )

  const metaHandlers = useSpiritSiegeMetaHandlers({
    st,
    isPro: IS_PRO,
    meta: save.meta,
    todayKey,
    gameApiRef,
    updateSave,
  })

  return {
    isMobile,
    controlMode,
    setControlMode,
    handleControlPulse,
    sharedInputRef,
    touchRef,
    showTouchControls,
    gameApiRef,
    save,
    updateSave,
    dailyInfo,
    assistOnRef,
    dailyCompletedToday: save.meta.dailyCompletedDate === todayKey,
    levelStartScoreRef,
    flagsRef,
    isSimPaused,
    ...st,
    ...actions,
    ...feedback,
    ...metaHandlers,
    ...deriveSiegeViewState({
      st,
      meta: save.meta,
      showTouchControls,
      hasInspectedUpgrade: Boolean(
        feedback.inspectedUpgrade &&
        st.hud.selectedTower &&
        feedback.inspectedUpgrade.towerId === st.hud.selectedTower.id,
      ),
    }),
  }
}
