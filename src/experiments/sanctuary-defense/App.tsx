import { Activity, Home, Info, Pause, Play, Trophy, Zap } from 'lucide-react'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  GAME_DOCK_STYLE,
  GAME_HEADER_STYLE,
  GAME_PANEL_STYLE,
  GameTitleCrestBanner,
  GothicWaveRibbonBanner,
  IllustratedTowerCard,
  ManorHealthGauge,
  SovereignBossBar,
  TowerStatGauge,
  VICTORIAN_CHIP_STYLE,
  ViewportGothicFrame,
} from './components/GameArt'
import { GameButton, GameButtonStyles } from './components/GameButtons'
import {
  AtlasMapIcon,
  AutoLoopIcon,
  BranchArtIcon,
  CheckSealIcon,
  ChevronNavIcon,
  CloseCrossIcon,
  CooldownRingOverlay,
  GhostCoinIcon,
  GhostPortraitIcon,
  InfinityBadgeIcon,
  MapPreviewThumb,
  MasteryStarIcon,
  OrnamentalCorners,
  PlayWaveIcon,
  SellCoinBagIcon,
  ShockBellPowerIcon,
  SpeedBoostPowerIcon,
  SpeedChevronsIcon,
  StarGemIcon,
  TargetRuleIcon,
  TowerArtIcon,
  TowerGridIcon,
  UpgradeArrowIcon,
} from './components/GameIcons'
import {
  CenturyCrownModal,
  DailyContractsModal,
  EstateAtlasModal,
  HowToPlayModal,
  PauseMenuModal,
  PerkDraftModal,
  SanctuaryUpgradesDrawer,
  SpectralCompendiumModal,
  StageOutcomeOverlays,
} from './components/GameModals'
import {
  BIOME_PALETTES,
  BONUS_PERKS,
  DAILY_TWISTS,
  DIFFICULTY_ORDER,
  DIFFICULTY_SPECS,
  GHOST_SPECS,
  HOME_UPGRADES,
  MAP_TIER_SPECS,
  STORY_CAMPAIGN_ROUNDS,
  STORY_MAPS,
  THEME,
  TOWER_ORDER,
  TOWER_SPECS,
  TOTAL_STORY_LEVELS,
  getConfig,
  getDailyChallengeInfo,
  getNextUpgradeSpec,
  getScaledCost,
  getTowerDisplayName,
} from './constants'
import { Game, type GameControlApi } from './Game'
import { createTouchState, useTouchMode, useTouchReset } from './hooks/useTouchControls'
import { createInitialInputSnapshot, type InputSnapshot } from './input'
import type {
  ActiveSubModal,
  DailyGoal,
  DailyGoalKind,
  DailyTwistId,
  DifficultyId,
  GhostType,
  HomeUpgradeId,
  HomeUpgradesState,
  HudSnapshot,
  MapTier,
  OnboardingStep,
  PerkId,
  RoundBannerInfo,
  ScreenFlashKind,
  StageWinReward,
  TargetRule,
  TouchState,
  TowerType,
  TowerUpgradePreview,
} from './types'
import { formatDecimal, formatNumber } from './utils'
import { haptics } from './utils/haptics'
import { type GameState, gameAudio, useIsMobile } from './utils/helper'
import { installHomescreenMetadata } from './utils/homescreenMeta'
import AdaptiveMusic, { type MusicIntensity } from './utils/MusicEngine'
import { useRunPersistence, useSavedRun } from './platform'

const INITIAL_HUD: HudSnapshot = {
  coins: getConfig('startingCoins'),
  houseHealth: getConfig('startingHouseHealth'),
  maxHouseHealth: getConfig('startingHouseHealth'),
  wave: 1,
  totalWaves: STORY_CAMPAIGN_ROUNDS,
  isEndless: false,
  autoNextWave: false,
  waveActive: false,
  ghostsRemaining: 0,
  speedMult: 1,
  shockCooldown: 0,
  shockMaxCooldown: getConfig('shockBellCooldown'),
  boostCooldown: 0,
  boostMaxCooldown: getConfig('speedBoostCooldown'),
  boostActiveTimer: 0,
  selectedPadId: null,
  selectedTower: null,
  activePowerMode: 'none',
  nextWavePreview: [],
  canCallWaveEarly: true,
  earlyWaveBonus: 0,
  activePerks: [],
  waveCountdown: 0,
  comboStreak: 0,
  goldenWispActive: false,
  difficulty: 'normal',
  waveTotalGhosts: 1,
  bossHud: null,
  selectedTowerStats: null,
  runStats: {
    ghostsStopped: 0,
    combosTriggered: 0,
    mvpTower: null,
  },
  towerCount: 0,
  maxTowerLevel: 0,
  powersUsedCount: 0,
  wavesCleared: 0,
}

export default function App() {
  const isMobile = useIsMobile()
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const touchRef = useRef<TouchState>(createTouchState())
  const showTouchControls = useTouchMode(touchRef)
  const gameApiRef = useRef<GameControlApi | null>(null)

  // Daily Challenge deterministic seed for today
  const dailyInfo = useMemo(() => getDailyChallengeInfo(), [])

  // Install Homescreen / PWA metadata, opaque PNG Apple Touch Icons, Android maskable icons, splash screens & manifest
  useEffect(() => {
    installHomescreenMetadata()
  }, [])

  // Boot parameters resolved from the locally persisted run (if any).
  const { initialLevel, initialScore, persistenceEnabled } = useSavedRun()

  const startLevel = Math.min(initialLevel, TOTAL_STORY_LEVELS)
  const startScore = initialScore

  const levelStartScoreRef = useRef(startScore)
  const prevLevelRef = useRef(startLevel)
  const runWonRef = useRef(false)

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  })

  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState

  const [gameKey, setGameKey] = useState(0)

  // Overlays & Menu states (kept separate from primary gameState so canvas stays live behind Pause)
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false)
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false)
  const [activeSubModal, setActiveSubModal] = useState<ActiveSubModal>('none')
  const [mapFilterTier, setMapFilterTier] = useState<'all' | MapTier>('all')
  const [perkChoices, setPerkChoices] = useState<PerkId[]>([])

  // Audio, Haptics & Assist states
  const [sfxMuted, setSfxMuted] = useState(false)
  const [musicMuted, setMusicMuted] = useState(false)
  const [hapticsOn, setHapticsOn] = useState(true)
  const [assistOn, setAssistOn] = useState(false)
  const assistOnRef = useRef(assistOn)
  assistOnRef.current = assistOn
  const [screenFlash, setScreenFlash] = useState<'none' | ScreenFlashKind>('none')
  const flashTimerRef = useRef<number>(0)
  const [roundBanner, setRoundBanner] = useState<RoundBannerInfo | null>(null)
  const bannerTimerRef = useRef<number>(0)

  const triggerScreenFlash = useCallback((kind: ScreenFlashKind) => {
    setScreenFlash(kind)
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    flashTimerRef.current = window.setTimeout(() => setScreenFlash('none'), 240)
  }, [])

  const triggerRoundBanner = useCallback((info: RoundBannerInfo) => {
    setRoundBanner(info)
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current)
    bannerTimerRef.current = window.setTimeout(() => setRoundBanner(null), 1750)
  }, [])

  // Live HUD & Build Selection
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [quickBuildType, setQuickBuildType] = useState<TowerType | null>(null)
  const [bestEndlessRound, setBestEndlessRound] = useState<number>(0)
  const [centuryUnlocked, setCenturyUnlocked] = useState<boolean>(false)
  const [centuryModalOpen, setCenturyModalOpen] = useState<boolean>(false)
  const [coinPop, setCoinPop] = useState(false)
  const prevCoinsRef = useRef(INITIAL_HUD.coins)
  const coinPopTimerRef = useRef(0)

  // Interactive Upgrade Preview Drawer (click once or press-and-hold on mobile to read what an upgrade does)
  const [inspectedUpgrade, setInspectedUpgrade] = useState<TowerUpgradePreview | null>(null)
  const upgradeHoldTimerRef = useRef<number>(0)
  const upgradeHoldTriggeredRef = useRef<boolean>(false)
  const [upgradePulseCount, setUpgradePulseCount] = useState<number>(0)

  useEffect(() => {
    setInspectedUpgrade(null)
  }, [hud.selectedTower?.id, hud.selectedTower?.level, hud.selectedTower?.branch])

  const startUpgradeHold = useCallback((payload: TowerUpgradePreview) => {
    upgradeHoldTriggeredRef.current = false
    if (upgradeHoldTimerRef.current) window.clearTimeout(upgradeHoldTimerRef.current)
    upgradeHoldTimerRef.current = window.setTimeout(() => {
      upgradeHoldTriggeredRef.current = true
      setInspectedUpgrade(payload)
      gameAudio.playCrispClick()
      haptics.tick()
    }, 300)
  }, [])

  const cancelUpgradeHold = useCallback(() => {
    if (upgradeHoldTimerRef.current) {
      window.clearTimeout(upgradeHoldTimerRef.current)
      upgradeHoldTimerRef.current = 0
    }
  }, [])

  const handleUpgradeButtonClick = useCallback(
    (payload: TowerUpgradePreview) => {
      cancelUpgradeHold()
      if (upgradeHoldTriggeredRef.current) {
        upgradeHoldTriggeredRef.current = false
        return
      }
      if (inspectedUpgrade?.key === payload.key && hud.coins >= payload.cost) {
        const ok = gameApiRef.current?.upgradeTower(payload.towerId, payload.branch)
        if (ok) setInspectedUpgrade(null)
        return
      }
      setInspectedUpgrade(payload)
      gameAudio.playCrispClick()
      haptics.tick()
    },
    [cancelUpgradeHold, inspectedUpgrade, hud.coins],
  )

  useEffect(() => {
    if (hud.coins > prevCoinsRef.current) {
      setCoinPop(true)
      if (coinPopTimerRef.current) window.clearTimeout(coinPopTimerRef.current)
      coinPopTimerRef.current = window.setTimeout(() => setCoinPop(false), 180)
    }
    prevCoinsRef.current = hud.coins
  }, [hud.coins])

  // Interactive 5-Step Guided Onboarding state (runs automatically on first match, skippable & replayable)
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('pick_tower')
  const [onboardingDoneToast, setOnboardingDoneToast] = useState(false)
  const onboardingToastTimerRef = useRef<number>(0)

  const finishOnboarding = useCallback((showToast: boolean) => {
    setOnboardingStep('complete')
    if (showToast) {
      setOnboardingDoneToast(true)
      gameAudio.playGoldenWispCatch()
      haptics.jackpot()
      if (onboardingToastTimerRef.current) {
        window.clearTimeout(onboardingToastTimerRef.current)
      }
      onboardingToastTimerRef.current = window.setTimeout(() => setOnboardingDoneToast(false), 2600)
    }
  }, [])

  // Sticky Meta Loop state (100% earned through gameplay, zero real money)
  const [isDailyMode, setIsDailyMode] = useState(false)
  const [startEndlessMode, setStartEndlessMode] = useState(false)
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal')
  const [dailyTwist, setDailyTwist] = useState<DailyTwistId>('none')
  const [selectedStartLevel, setSelectedStartLevel] = useState<number>(startLevel)
  const [starGems, setStarGems] = useState<number>(20)
  const [dailyStreak, setDailyStreak] = useState<number>(1)
  const [dailyCompletedToday, setDailyCompletedToday] = useState<boolean>(false)
  const [houseStars, setHouseStars] = useState<Record<number, number>>({})
  const [homeUpgrades, setHomeUpgrades] = useState<HomeUpgradesState>({
    porch_lamps: 0,
    sturdy_roof: 0,
    bright_windows: 0,
    lucky_bells: 0,
  })
  const [dailyGoals, setDailyGoals] = useState<DailyGoal[]>(() => dailyInfo.goals)
  const [seenGhosts, setSeenGhosts] = useState<GhostType[]>(['fast', 'lantern'])
  const [seenCombos, setSeenCombos] = useState<string[]>([])
  const [lastStageReward, setLastStageReward] = useState<StageWinReward | null>(null)

  // CRITICAL: useTouchReset called strictly AFTER useState declarations
  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen)

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'))
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current)
      if (upgradeHoldTimerRef.current) window.clearTimeout(upgradeHoldTimerRef.current)
      if (coinPopTimerRef.current) window.clearTimeout(coinPopTimerRef.current)
      if (onboardingToastTimerRef.current) window.clearTimeout(onboardingToastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level
      levelStartScoreRef.current = gameStateRef.current.score
    }
  }, [gameState.level])

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true
    }
  }, [gameState.status])

  useEffect(() => {
    if (hud.isEndless && hud.wave > bestEndlessRound) {
      setBestEndlessRound(hud.wave)
    }
  }, [hud.isEndless, hud.wave, bestEndlessRound])

  // Automatic real-action progression through the 5-step interactive onboarding coach
  useEffect(() => {
    if (gameState.status !== 'PLAYING' || onboardingStep === 'complete') return

    if (onboardingStep === 'pick_tower') {
      if (hud.towerCount >= 1) {
        setOnboardingStep('send_wave')
      } else if (quickBuildType !== null || hud.selectedPadId !== null) {
        setOnboardingStep('place_tower')
      }
    } else if (onboardingStep === 'place_tower') {
      if (hud.towerCount >= 1) {
        setOnboardingStep('send_wave')
      }
    } else if (onboardingStep === 'send_wave') {
      if (hud.waveActive || hud.wavesCleared >= 1) {
        setOnboardingStep('combat_tip')
      }
    } else if (onboardingStep === 'combat_tip') {
      if (hud.powersUsedCount >= 1 || hud.towerCount >= 2 || hud.wavesCleared >= 1) {
        setOnboardingStep('upgrade_tower')
      }
    } else if (onboardingStep === 'upgrade_tower') {
      if (hud.maxTowerLevel >= 2) {
        finishOnboarding(true)
      }
    }
  }, [
    gameState.status,
    onboardingStep,
    quickBuildType,
    hud.selectedPadId,
    hud.towerCount,
    hud.waveActive,
    hud.wavesCleared,
    hud.powersUsedCount,
    hud.maxTowerLevel,
    finishOnboarding,
  ])

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status) || isGameMenuOpen
    ;(window as unknown as Record<string, unknown>).canHandleBackKey = canHandleBackKey
  }, [gameState.status, isGameMenuOpen])

  // --- Game Init / Run Control ---
  const startRun = useCallback(
    (level: number, score: number, daily = false, endless = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_STORY_LEVELS, level))
      levelStartScoreRef.current = score
      prevLevelRef.current = clampedLevel
      runWonRef.current = false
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
      setDailyTwist(daily ? dailyInfo.twist : 'none')
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
      }))
      setGameKey((prev) => prev + 1)
    },
    [dailyInfo.twist],
  )

  /** Seamlessly keep playing Round 21 -> Infinity in the same yard with all towers intact. */
  const continueIntoEndless = useCallback(() => {
    runWonRef.current = false
    setGameState((prev) => ({ ...prev, status: 'PLAYING' }))
    gameApiRef.current?.enterEndlessMode()
  }, [])

  const initGame = useCallback(() => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false)
    } else {
      startRun(selectedStartLevel, 0, false)
    }
  }, [startRun, persistenceEnabled, selectedStartLevel])

  const resetGame = useCallback(() => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    startRun(1, 0, false)
  }, [startRun])

  const startDailyChallenge = useCallback(() => {
    gameAudio.playConfirmSelect()
    haptics.tap()
    startRun(dailyInfo.mapLevel, 0, true)
  }, [startRun, dailyInfo.mapLevel])

  const selectMapLevel = useCallback((lvl: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_STORY_LEVELS, lvl))
    setSelectedStartLevel(clamped)
    setGameState((prev) => (prev.status === 'START' ? { ...prev, level: clamped } : prev))
  }, [])

  const startNextStoryHouse = useCallback(() => {
    const nextLvl = Math.min(TOTAL_STORY_LEVELS, gameStateRef.current.level + 1)
    setSelectedStartLevel(nextLvl)
    gameAudio.playConfirmSelect()
    startRun(nextLvl, gameStateRef.current.score, false)
  }, [startRun])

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
  }, [])

  // Context-aware Escape / Back handler: always dismisses the topmost modal or active selection cleanly!
  const handleCancelKey = useCallback(() => {
    if (centuryModalOpen) {
      gameAudio.playCrispClick()
      setCenturyModalOpen(false)
      return
    }
    if (isHowToPlayOpen) {
      gameAudio.playCrispClick()
      setIsHowToPlayOpen(false)
      return
    }
    if (activeSubModal !== 'none') {
      gameAudio.playCrispClick()
      setActiveSubModal('none')
      return
    }
    if (gameStateRef.current.status === 'PLAYING') {
      if (isGameMenuOpen) {
        gameAudio.playCrispClick()
        setIsGameMenuOpen(false)
        return
      }
      if (quickBuildType) {
        gameAudio.playCrispClick()
        setQuickBuildType(null)
        return
      }
      if (hud.selectedPadId || hud.selectedTower) {
        gameAudio.playCrispClick()
        gameApiRef.current?.clearSelection()
        return
      }
      gameAudio.playCrispClick()
      setIsGameMenuOpen(true)
      return
    }
  }, [
    centuryModalOpen,
    isHowToPlayOpen,
    activeSubModal,
    isGameMenuOpen,
    quickBuildType,
    hud.selectedPadId,
    hud.selectedTower,
  ])

  // --- Local run persistence (resumes the last played stage) ---
  useRunPersistence(gameState)

  // Win/Loss audio & haptic stingers (placed after gameState declaration)
  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif()
      haptics.houseHit()
    }
    if (gameState.status === 'VICTORY' || gameState.status === 'LEVEL_COMPLETE') {
      gameAudio.playVictoryFanfare()
      haptics.bossKill()
    }
  }, [gameState.status])

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false)
  useEffect(() => {
    if (!hasAutoplayed.current && new URLSearchParams(window.location.search).has('autoplay')) {
      hasAutoplayed.current = true
      initGame()
    }
  }, [initGame])

  // Keyboard shortcuts for all 6 tower slots (1-6), powers (Q/E), speed (X), zoom (+/-), & laptop Space guard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return
      if (
        isGameMenuOpen ||
        isHowToPlayOpen ||
        centuryModalOpen ||
        activeSubModal !== 'none' ||
        perkChoices.length > 0
      ) {
        return
      }
      // Prevent Space from re-clicking the last-clicked HUD button; trigger Next Round directly!
      if (e.key === ' ') {
        e.preventDefault()
        gameApiRef.current?.sendNextWave()
        return
      }
      const key = e.key.toLowerCase()
      if (key === '1' || key === '2' || key === '3' || key === '4' || key === '5' || key === '6') {
        const type = TOWER_ORDER[Number(key) - 1]
        if (hud.selectedPadId && gameApiRef.current) {
          gameApiRef.current.buildTower(hud.selectedPadId, type)
        } else {
          setQuickBuildType((prev) => (prev === type ? null : type))
          gameAudio.playCrispClick()
        }
      } else if (key === 'q') {
        gameApiRef.current?.activateShockBellMode()
      } else if (key === 'e') {
        gameApiRef.current?.castSpeedBoost()
      } else if (key === 'x') {
        gameApiRef.current?.toggleSpeed()
      } else if (key === '=' || key === '+') {
        gameApiRef.current?.adjustZoom(-0.12)
      } else if (key === '-' || key === '_') {
        gameApiRef.current?.adjustZoom(0.12)
      } else if (key === 'u' && hud.selectedTower && hud.selectedTower.level !== 2) {
        gameApiRef.current?.upgradeTower(hud.selectedTower.id)
      } else if ((key === 'backspace' || key === 'delete') && hud.selectedTower) {
        gameApiRef.current?.sellTower(hud.selectedTower.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    isGameMenuOpen,
    isHowToPlayOpen,
    centuryModalOpen,
    activeSubModal,
    perkChoices.length,
    hud.selectedPadId,
    hud.selectedTower,
  ])

  // Daily Goal progress updater
  const handleGoalProgress = useCallback((kind: DailyGoalKind, amount: number) => {
    setDailyGoals((prev) =>
      prev.map((g) =>
        g.kind === kind && !g.claimed
          ? { ...g, progress: Math.min(g.target, g.progress + amount) }
          : g,
      ),
    )
  }, [])

  const claimGoal = useCallback((goalId: string) => {
    setDailyGoals((prev) =>
      prev.map((g) => {
        if (g.id === goalId && !g.claimed && g.progress >= g.target) {
          setStarGems((gems) => gems + g.rewardGems)
          setGameState((st) => ({ ...st, score: st.score + 150 }))
          gameAudio.playGoldenWispCatch()
          haptics.jackpot()
          return { ...g, claimed: true }
        }
        return g
      }),
    )
  }, [])

  const buyHomeUpgrade = useCallback(
    (id: HomeUpgradeId) => {
      const spec = HOME_UPGRADES.find((u) => u.id === id)
      if (!spec) return
      const curr = homeUpgrades[id]
      if (curr >= spec.maxLevel) return
      const cost = spec.baseCost + curr * spec.costStep
      if (starGems < cost) {
        gameAudio.playErrorBuzz()
        haptics.error()
        return
      }
      const nextLvl = curr + 1
      setStarGems((g) => g - cost)
      setHomeUpgrades((prev) => ({ ...prev, [id]: nextLvl }))
      setUpgradePulseCount((c) => c + 1)
      gameAudio.playTowerUpgrade(nextLvl + 2)
      haptics.upgrade(nextLvl + 2)
    },
    [homeUpgrades, starGems],
  )

  const handleDiscoverGhost = useCallback((type: GhostType) => {
    setSeenGhosts((prev) => (prev.includes(type) ? prev : [...prev, type]))
  }, [])

  const handleDiscoverCombo = useCallback((combo: string) => {
    setSeenCombos((prev) => (prev.includes(combo) ? prev : [...prev, combo]))
  }, [])

  const handleStageWin = useCallback(
    (info: StageWinReward) => {
      setLastStageReward(info)
      setStarGems((g) => g + info.gemsEarned)
      if (info.isDaily) {
        if (!dailyCompletedToday) {
          setDailyCompletedToday(true)
          setDailyStreak((s) => Math.min(7, s + 1))
        }
      } else {
        setHouseStars((prev) => ({
          ...prev,
          [info.level]: Math.max(prev[info.level] ?? 0, info.stars),
        }))
      }
    },
    [dailyCompletedToday],
  )

  const isSimPaused =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    centuryModalOpen ||
    activeSubModal !== 'none' ||
    perkChoices.length > 0

  const handleCenturyReached = useCallback(() => {
    setCenturyUnlocked(true)
    setCenturyModalOpen(true)
    gameAudio.playVictoryFanfare()
    haptics.jackpot()
  }, [])

  const isMusicPlaying =
    ['START', 'PLAYING', 'LEVEL_COMPLETE'].includes(gameState.status) && !isGameMenuOpen

  // Dynamic Adaptive Gothic-Arcade Soundtrack shifts seamlessly across Prep -> Battle -> Boss!
  const musicIntensity: MusicIntensity =
    gameState.status === 'PLAYING' && hud.waveActive
      ? hud.wave % 5 === 0
        ? 'boss'
        : 'battle'
      : 'prep'

  const claimableGoalsCount = dailyGoals.filter((g) => !g.claimed && g.progress >= g.target).length

  const onboardingMeta = useMemo(() => {
    if (onboardingStep === 'complete') return null
    const stepMap: Record<
      Exclude<OnboardingStep, 'complete'>,
      { index: number; title: string; body: string }
    > = {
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
        body: hud.selectedTower
          ? 'Tap Lv.2 to power up your tower (towers evolve up to Level 5!).'
          : 'Tap your built tower to inspect its range and upgrade it to Level 2.',
      },
    }
    return stepMap[onboardingStep]
  }, [onboardingStep, showTouchControls, hud.selectedTower])

  const currentMapName =
    STORY_MAPS[Math.max(0, Math.min(STORY_MAPS.length - 1, gameState.level - 1))].name
  const selectedStartMap =
    STORY_MAPS[Math.max(0, Math.min(STORY_MAPS.length - 1, selectedStartLevel - 1))]
  const selectedTierSpec = MAP_TIER_SPECS[selectedStartMap.tier]
  const selectedBiomeSpec = BIOME_PALETTES[selectedStartMap.biome]
  const filteredGalleryMaps =
    mapFilterTier === 'all' ? STORY_MAPS : STORY_MAPS.filter((m) => m.tier === mapFilterTier)

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#0d0912] text-[#f3e7ca] select-none antialiased"
      style={{ fontFamily: THEME.fontFamily }}
    >
      <GameButtonStyles />
      <AdaptiveMusic
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
        intensity={musicIntensity}
        boosted={hud.boostActiveTimer > 0}
      />

      {/* TOP HUD BAR (Zero-Shift Single-Row Victorian Brass Rail — locked height eliminates Canvas resize flickers & fits 360px cleanly!) */}
      {gameState.status === 'PLAYING' && (
        <header
          className="relative w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1 sm:gap-x-1.5 gap-y-1 py-1.5 backdrop-blur-xl border-b border-[#c9a24b]/45 z-20 shrink-0"
          style={{
            ...GAME_HEADER_STYLE,
            paddingTop: 'max(6px, env(safe-area-inset-top, 0px))',
            paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
          }}
        >
          <div className="flex flex-wrap min-w-0 items-center gap-1 sm:gap-1.5 tabular-nums leading-none">
            <ManorHealthGauge hp={hud.houseHealth} maxHp={hud.maxHouseHealth} />
            <span
              title={`Ghost Coins: ${formatNumber(hud.coins)} — spend to build & upgrade towers`}
              className={`ghd-chip inline-flex items-center justify-center gap-1 sm:gap-1.5 h-[34px] min-w-[66px] sm:min-w-[82px] px-2 sm:px-2.5 rounded-[8px] border border-[#c9a24b]/65 text-[#fef08a] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none transition-transform duration-150 ${
                coinPop
                  ? 'scale-105 border-[#fff3c4] shadow-[0_0_12px_rgba(212,175,55,0.45)]'
                  : 'scale-100'
              }`}
              style={{
                fontFamily: THEME.uiFont,
                backgroundImage: 'linear-gradient(180deg, #342410 0%, #191006 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(245,228,179,0.22), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
              }}
            >
              <GhostCoinIcon size={14} />
              <span className="leading-none">{formatNumber(hud.coins)}</span>
            </span>
            <span
              title={
                hud.isEndless
                  ? `Endless Freeplay — Round ${formatNumber(hud.wave)}`
                  : `Round ${formatNumber(hud.wave)} of ${formatNumber(hud.totalWaves)}`
              }
              className={`ghd-chip inline-flex items-center justify-center ${
                hud.isEndless ? 'gap-1' : 'gap-0'
              } h-[34px] min-w-[60px] sm:min-w-[78px] px-2 sm:px-2.5 rounded-[8px] border border-[#79a7c7]/50 text-[#e8f4ff] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none`}
              style={{
                fontFamily: THEME.uiFont,
                backgroundImage: 'linear-gradient(180deg, #1b2838 0%, #0e1621 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(169,204,227,0.2), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
              }}
            >
              <span className="leading-none">R{formatNumber(hud.wave)}</span>
              {hud.isEndless ? (
                <InfinityBadgeIcon size={13} color="#bae6fd" />
              ) : (
                <span className="text-[#a9cce3] leading-none">/{formatNumber(hud.totalWaves)}</span>
              )}
            </span>
            <span
              title={`Current Score: ${formatNumber(gameState.score)}`}
              className="ghd-chip inline-flex items-center justify-center gap-1 sm:gap-1.5 h-[34px] min-w-[66px] sm:min-w-[86px] px-2 sm:px-2.5 rounded-[8px] border border-[#c9a24b]/40 text-[#fff6e0] font-bold text-[11px] sm:text-xs whitespace-nowrap leading-none"
              style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.uiFont }}
            >
              <Trophy size={12} className="text-[#facc15] shrink-0" />
              <span className="leading-none">{formatNumber(gameState.score)}</span>
            </span>
            {difficulty !== 'normal' && (
              <span
                title={`${DIFFICULTY_SPECS[difficulty].label} difficulty (${DIFFICULTY_SPECS[difficulty].scoreMult}x Score)`}
                className="ghd-chip max-[520px]:hidden inline-flex items-center justify-center h-[34px] px-2.5 rounded-[8px] font-bold text-[11px] uppercase tracking-[0.04em] whitespace-nowrap leading-none border"
                style={{
                  fontFamily: THEME.uiFont,
                  backgroundColor: '#171120',
                  borderColor: DIFFICULTY_SPECS[difficulty].accentColor,
                  color: DIFFICULTY_SPECS[difficulty].accentColor,
                }}
              >
                <span>{DIFFICULTY_SPECS[difficulty].label}</span>
              </span>
            )}
            <span
              title={
                isDailyMode
                  ? `Daily Twist: ${DAILY_TWISTS[dailyTwist].name}`
                  : `Estate: ${currentMapName}`
              }
              className="ghd-chip max-[720px]:hidden inline-flex items-center justify-center h-[34px] px-3 rounded-[8px] border border-[#c9a24b]/35 text-[#efe2c2] font-semibold text-xs whitespace-nowrap leading-none"
              style={{ ...VICTORIAN_CHIP_STYLE, fontFamily: THEME.uiFont }}
            >
              <span className="leading-none">
                {isDailyMode ? `Daily: ${DAILY_TWISTS[dailyTwist].name}` : currentMapName}
              </span>
            </span>
          </div>

          {/* Top-right reserved EXCLUSIVELY for Menu button (exact 34px rail height & flat shadow matching sibling pills!) */}
          <GameButton
            variant="ironBrass"
            size="sm"
            rivets={false}
            title="Pause game & open Game Menu (Esc)"
            onClick={() => {
              gameAudio.playCrispClick()
              haptics.tap()
              setIsGameMenuOpen(true)
            }}
            style={{
              fontFamily: THEME.uiFont,
              boxShadow:
                'inset 0 1px 0 rgba(245,228,179,0.26), inset 0 -1.5px 4px rgba(0,0,0,0.75)',
            }}
            className="shrink-0 h-[34px] min-w-[66px] sm:min-w-[82px] px-2 sm:px-3"
          >
            <Pause size={13} className="text-amber-300" />
            <span className="text-[11px] sm:text-xs font-bold">Menu</span>
          </GameButton>

          {/* Subtle Ectoplasm-Brass Live Round Progress Hairline along header bottom */}
          {hud.waveActive && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#07050a]">
              <div
                className="h-full transition-all duration-300"
                style={{
                  background: 'linear-gradient(90deg, #52bfa4 0%, #d4af37 100%)',
                  width: `${Math.max(
                    4,
                    Math.min(
                      100,
                      ((hud.waveTotalGhosts - hud.ghostsRemaining) /
                        Math.max(1, hud.waveTotalGhosts)) *
                        100,
                    ),
                  )}%`,
                }}
              />
            </div>
          )}
        </header>
      )}

      {/* MAIN 3D VIEWPORT */}
      <div className="flex-1 w-full min-h-0 relative bg-[#120d19] overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState}
          setGameState={setGameState}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          isPaused={isSimPaused}
          assistOnRef={assistOnRef}
          homeUpgrades={homeUpgrades}
          dailyTwist={dailyTwist}
          difficulty={difficulty}
          isDailyMode={isDailyMode}
          startEndless={startEndlessMode}
          houseShowcaseMode={activeSubModal === 'upgrades'}
          upgradePulseCount={upgradePulseCount}
          onboardingStep={onboardingStep}
          quickBuildType={quickBuildType}
          onClearQuickBuild={() => setQuickBuildType(null)}
          gameApiRef={gameApiRef}
          onHudUpdate={setHud}
          onRequestPerkDraft={(choices) => setPerkChoices(choices)}
          onGoalProgress={handleGoalProgress}
          onDiscoverGhost={handleDiscoverGhost}
          onDiscoverCombo={handleDiscoverCombo}
          centuryCrownUnlocked={centuryUnlocked}
          onCenturyReached={handleCenturyReached}
          onStageWin={handleStageWin}
          onBonusGems={(g) => setStarGems((prev) => prev + g)}
          onScreenFlash={triggerScreenFlash}
          onRoundBanner={triggerRoundBanner}
          onToggleMenu={handleCancelKey}
        />

        {/* Subtle Gothic Wrought-Iron Viewport Filigree Vignette during gameplay */}
        {gameState.status === 'PLAYING' && <ViewportGothicFrame />}

        {/* Floating Top-Right Transient Badges (Combo Streak & Claimable Contracts — NEVER shift <header> or resize <Canvas>!) */}
        {gameState.status === 'PLAYING' &&
          !isSimPaused &&
          (hud.comboStreak >= 2 || claimableGoalsCount > 0) && (
            <div
              className="absolute top-2 z-20 flex flex-col items-end gap-1.5 pointer-events-none"
              style={{ right: 'max(8px, env(safe-area-inset-right, 0px))' }}
            >
              {hud.comboStreak >= 2 && (
                <span
                  title={`Active Elemental Combo Streak x${hud.comboStreak} (bonus Coins & Score!)`}
                  className="ghd-banner-in ghd-chip pointer-events-auto inline-flex items-center justify-center h-[30px] px-2.5 rounded-[8px] bg-[#0f2c27]/95 border border-[#52bfa4]/65 text-[#9ce5d1] font-bold text-[11px] whitespace-nowrap leading-none shadow-lg tabular-nums"
                  style={{ fontFamily: THEME.displayFont }}
                >
                  <span className="leading-none">COMBO x{hud.comboStreak}</span>
                </span>
              )}
              {claimableGoalsCount > 0 && (
                <GameButton
                  variant="emerald"
                  size="xs"
                  rivets={false}
                  title="Open Daily Contracts to claim your completed Star Gem rewards"
                  onClick={() => {
                    gameAudio.playCrispClick()
                    haptics.tap()
                    setActiveSubModal('goals')
                  }}
                  className="ghd-banner-in pointer-events-auto h-[30px] px-2.5 whitespace-nowrap shadow-lg"
                >
                  <StarGemIcon size={12} />
                  <span>Claim +{formatNumber(claimableGoalsCount)}</span>
                </GameButton>
              )}
            </div>
          )}

        {/* LIVE SOVEREIGN BOSS HEALTH PLAQUE (Slides in cleanly at top-center whenever a Boss/Ship is active!) */}
        {gameState.status === 'PLAYING' &&
          !isSimPaused &&
          hud.bossHud &&
          hud.activePowerMode === 'none' &&
          !quickBuildType &&
          !hud.selectedPadId && (
            <div className="ghd-banner-in pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,340px)]">
              <SovereignBossBar
                label={hud.bossHud.label}
                hp={hud.bossHud.hp}
                maxHp={hud.bossHud.maxHp}
                iconType={hud.bossHud.iconType}
              />
            </div>
          )}

        {/* CINEMATIC ILLUSTRATED SWALLOWTAIL ROUND LAUNCH WAR-BANNER */}
        {gameState.status === 'PLAYING' && !isSimPaused && roundBanner && (
          <div
            className={`ghd-banner-in pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 ${
              hud.bossHud
                ? 'top-16 [@media(max-height:450px)]:top-14'
                : 'top-3 [@media(max-height:450px)]:top-2'
            }`}
          >
            <GothicWaveRibbonBanner
              title={roundBanner.title}
              subtitle={roundBanner.subtitle}
              isBoss={roundBanner.isBoss}
              bossType={roundBanner.bossType}
            />
          </div>
        )}

        {/* Synchronized Visual Micro-Haptic Screen-Edge Pulse */}
        {screenFlash !== 'none' && (
          <div
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
            style={{
              boxShadow:
                screenFlash === 'damage'
                  ? 'inset 0 0 75px 18px rgba(248, 113, 113, 0.58)'
                  : screenFlash === 'power'
                    ? 'inset 0 0 65px 14px rgba(250, 204, 21, 0.45)'
                    : 'inset 0 0 55px 12px rgba(103, 232, 249, 0.4)',
            }}
          />
        )}

        {/* INTERACTIVE 5-STEP VICTORIAN ONBOARDING COACH PLAQUE */}
        {gameState.status === 'PLAYING' &&
          !isSimPaused &&
          onboardingMeta &&
          hud.activePowerMode === 'none' &&
          !hud.bossHud && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[92%] max-w-[368px]">
              <div
                className="relative pointer-events-auto px-3.5 py-2.5 rounded-xl backdrop-blur-xl border-2 border-[#c9a24b]/60 flex items-start justify-between gap-2.5"
                style={GAME_DOCK_STYLE}
              >
                <OrnamentalCorners color="#d4af37" />
                <div className="min-w-0 flex-1 relative z-10">
                  <div className="flex items-center gap-2 leading-none">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.1em] leading-none text-[#d4af37]"
                      style={{ fontFamily: THEME.displayFont }}
                    >
                      Step {onboardingMeta.index}/5
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((dot) => (
                        <span
                          key={dot}
                          className={`h-1.5 rounded-[2px] transition-all ${
                            dot < onboardingMeta.index
                              ? 'w-1.5 bg-[#52bfa4]'
                              : dot === onboardingMeta.index
                                ? 'w-3.5 bg-[#d4af37]'
                                : 'w-1.5 bg-[#c9a24b]/25'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div
                    className="text-xs sm:text-[13px] font-bold text-[#f7ecd0] leading-tight mt-0.5"
                    style={{ fontFamily: THEME.displayFont }}
                  >
                    {onboardingMeta.title}
                  </div>
                  <div className="text-[12px] text-[#cbbca0] leading-snug mt-0.5">
                    {onboardingMeta.body}
                  </div>
                </div>
                <div className="shrink-0 flex flex-col gap-1.5 relative z-10">
                  {onboardingStep === 'upgrade_tower' && (
                    <GameButton
                      variant="emerald"
                      size="xs"
                      rivets={false}
                      onClick={() => finishOnboarding(true)}
                      className="whitespace-nowrap"
                    >
                      Got It
                    </GameButton>
                  )}
                  <GameButton
                    variant="iron"
                    size="xs"
                    rivets={false}
                    onClick={() => {
                      gameAudio.playCrispClick()
                      finishOnboarding(false)
                    }}
                    className="whitespace-nowrap"
                  >
                    Skip
                  </GameButton>
                </div>
              </div>
            </div>
          )}

        {/* Brief Celebratory Completion Plaque after finishing Onboarding */}
        {gameState.status === 'PLAYING' && !isSimPaused && onboardingDoneToast && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
            <div
              className="ghd-chip px-4 py-2 rounded-lg border-2 border-[#7ee6cc] text-[#f8fffd] font-bold text-xs leading-tight shadow-xl flex items-center justify-center gap-1.5 text-center"
              style={{
                fontFamily: THEME.uiFont,
                backgroundImage: 'linear-gradient(180deg, #1f7d67 0%, #0b382d 100%)',
              }}
            >
              <CheckSealIcon size={15} />
              <span>You&apos;re Ready — Protect Your Sanctuary!</span>
            </div>
          </div>
        )}

        {/* Contextual Shock Bell aim banner OR Quick-Build open-tile placement banner (wraps cleanly on 390px iPhones) */}
        {gameState.status === 'PLAYING' && !isSimPaused && hud.activePowerMode === 'shock_bell' && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[calc(100%-16px)] max-w-[390px] flex justify-center">
            <div
              className="ghd-chip px-3 py-1.5 rounded-xl text-[#1b1104] font-bold text-[11px] sm:text-xs leading-none shadow-xl border-2 border-[#f5e4b3] flex flex-wrap items-center justify-center gap-2 pointer-events-auto text-center"
              style={{
                fontFamily: THEME.displayFont,
                backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #c89b3c 100%)',
              }}
            >
              <ShockBellPowerIcon size={17} dark />
              <span className="leading-none">Tap path to drop Shock Bell</span>
              <GameButton
                variant="ironBrass"
                size="xs"
                rivets={false}
                onClick={() => gameApiRef.current?.clearSelection()}
              >
                Cancel
              </GameButton>
            </div>
          </div>
        )}

        {gameState.status === 'PLAYING' &&
          !isSimPaused &&
          hud.activePowerMode === 'none' &&
          !onboardingMeta &&
          (quickBuildType || hud.selectedPadId) && (
            <div className="ghd-banner-in absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[calc(100%-16px)] max-w-[430px] flex justify-center">
              <div
                className="ghd-chip px-3 py-1.5 rounded-xl text-[#f3e7ca] font-semibold text-[11px] sm:text-xs leading-tight shadow-xl border-2 border-[#c9a24b]/65 flex items-center justify-center gap-2 pointer-events-auto text-center"
                style={GAME_DOCK_STYLE}
              >
                {quickBuildType ? (
                  <>
                    <TowerArtIcon type={quickBuildType} size={18} />
                    <span className="leading-snug">
                      <strong
                        style={{
                          color: TOWER_SPECS[quickBuildType].color,
                          fontFamily: THEME.displayFont,
                        }}
                      >
                        {TOWER_SPECS[quickBuildType].name}:
                      </strong>{' '}
                      {quickBuildType === 'fire'
                        ? 'Straightaways (linear pierce)'
                        : quickBuildType === 'ice'
                          ? 'Loops & bends (360° frost)'
                          : quickBuildType === 'sun'
                            ? '90° corners (8-way burst)'
                            : quickBuildType === 'zap'
                              ? 'Dense packs (chain arcs)'
                              : quickBuildType === 'sniper'
                                ? 'Any back tile (global range)'
                                : 'Path merges (acid puddles)'}
                    </span>
                    <GameButton
                      variant="ironBrass"
                      size="xs"
                      rivets={false}
                      onClick={() => setQuickBuildType(null)}
                      className="shrink-0"
                    >
                      Done
                    </GameButton>
                  </>
                ) : (
                  <>
                    <TowerGridIcon size={16} />
                    <span className="leading-snug">
                      <strong className="text-[#f5e1a4]" style={{ fontFamily: THEME.displayFont }}>
                        Tile Selected:
                      </strong>{' '}
                      Pick a tower below to build here
                    </span>
                    <GameButton
                      variant="ironBrass"
                      size="xs"
                      rivets={false}
                      onClick={() => gameApiRef.current?.clearSelection()}
                      className="shrink-0"
                    >
                      Cancel
                    </GameButton>
                  </>
                )}
              </div>
            </div>
          )}

        {/* Active Perks & Next Round Ghost Scout Strip (auto-yields on narrow screens when a top-center banner is showing) */}
        {gameState.status === 'PLAYING' && !isSimPaused && (
          <div
            className={`absolute top-2 z-10 pointer-events-none flex flex-col gap-1 max-w-[220px] ${
              onboardingMeta ||
              hud.bossHud ||
              hud.activePowerMode === 'shock_bell' ||
              quickBuildType ||
              hud.selectedPadId
                ? 'hidden md:flex'
                : 'flex'
            }`}
            style={{ left: 'max(8px, env(safe-area-inset-left, 0px))' }}
          >
            {!hud.waveActive && hud.nextWavePreview.length > 0 && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[#c9a24b]/45 backdrop-blur-sm shadow"
                style={VICTORIAN_CHIP_STYLE}
              >
                <span
                  className="ghd-opt-text text-[10px] font-bold text-[#d4af37] uppercase tracking-[0.08em]"
                  style={{ fontFamily: THEME.displayFont }}
                >
                  Next:
                </span>
                <div className="flex items-center gap-1.5">
                  {hud.nextWavePreview.slice(0, 4).map((item) => (
                    <div
                      key={item.type}
                      className="inline-flex items-center gap-0.5 leading-none"
                      title={`${GHOST_SPECS[item.type].name} x${formatNumber(item.count)} — ${GHOST_SPECS[item.type].tip}`}
                    >
                      <GhostPortraitIcon type={item.type} size={20} />
                      <span className="text-[10.5px] font-bold text-[#f3e7ca] tabular-nums leading-none">
                        x{formatNumber(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {hud.activePerks.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {hud.activePerks.map((pid) => {
                  const p = BONUS_PERKS.find((b) => b.id === pid)
                  if (!p) return null
                  return (
                    <span
                      key={pid}
                      className="px-2 py-0.5 rounded-[6px] border border-[#c9a24b]/40 text-[10px] font-bold shadow"
                      style={{
                        ...VICTORIAN_CHIP_STYLE,
                        color: p.color,
                        fontFamily: THEME.displayFont,
                      }}
                    >
                      {p.badge}
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* UNIFIED BOTTOM TACTICAL DOCK: Left swaps smoothly between Tower Picker / Tower Menu / Tile Build, while Next Round / Auto / Speed ALWAYS stay pinned to the right! */}
        {gameState.status === 'PLAYING' && !isSimPaused && (
          <div
            className="absolute inset-x-0 z-20 pointer-events-none flex flex-col items-center gap-1.5"
            style={{
              bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
              paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
            }}
          >
            {/* FLOATING UPGRADE EXPLAINER CARD (Opens on click or press-and-hold on mobile!) */}
            {hud.selectedTower &&
              inspectedUpgrade &&
              inspectedUpgrade.towerId === hud.selectedTower.id &&
              (() => {
                const canAfford = hud.coins >= inspectedUpgrade.cost
                const deficit = Math.max(0, inspectedUpgrade.cost - hud.coins)
                return (
                  <div
                    className="ghd-drawer-in relative pointer-events-auto w-full max-w-[420px] px-3 py-2.5 rounded-xl border-2 backdrop-blur-xl flex items-center justify-between gap-2.5 shadow-2xl"
                    style={{
                      ...GAME_DOCK_STYLE,
                      borderColor: inspectedUpgrade.accentColor,
                    }}
                  >
                    <OrnamentalCorners color={inspectedUpgrade.accentColor} />
                    <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                      {inspectedUpgrade.branch ? (
                        <BranchArtIcon branch={inspectedUpgrade.branch} size={36} />
                      ) : (
                        <TowerArtIcon type={inspectedUpgrade.towerType} size={36} />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-xs sm:text-sm font-black tracking-[0.03em] leading-none"
                            style={{
                              color: inspectedUpgrade.accentColor,
                              fontFamily: THEME.displayFont,
                            }}
                          >
                            Lv.{inspectedUpgrade.nextLevel} {inspectedUpgrade.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/55 border border-[#c9a24b]/40 text-[9px] font-bold text-[#e8cf8a] uppercase">
                            {inspectedUpgrade.branch && inspectedUpgrade.nextLevel === 3
                              ? 'Path Choice'
                              : 'Upgrade'}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#e8d9b5] leading-snug mt-1">
                          {inspectedUpgrade.desc}
                        </p>
                        {!canAfford && (
                          <div className="text-[10.5px] font-bold text-[#f59ea8] mt-0.5">
                            Need {formatNumber(deficit)} more Coins
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="relative z-10 shrink-0 flex items-center gap-1.5">
                      <GameButton
                        variant={canAfford ? 'emerald' : 'iron'}
                        size="sm"
                        rivets={false}
                        disabled={!canAfford}
                        title={
                          canAfford
                            ? `Confirm upgrade to ${inspectedUpgrade.name} for ${formatNumber(inspectedUpgrade.cost)} Ghost Coins`
                            : `Need ${formatNumber(deficit)} more Ghost Coins`
                        }
                        onClick={() => {
                          const ok = gameApiRef.current?.upgradeTower(
                            inspectedUpgrade.towerId,
                            inspectedUpgrade.branch,
                          )
                          if (ok) setInspectedUpgrade(null)
                        }}
                        className="h-[48px] min-w-[66px] px-2.5"
                      >
                        <div className="flex flex-col items-center justify-center gap-1 leading-none">
                          <span className="h-[18px] flex items-center justify-center">
                            <UpgradeArrowIcon size={18} />
                          </span>
                          <span className="inline-flex items-center justify-center gap-0.5 text-[9.5px] font-black leading-none tabular-nums">
                            <GhostCoinIcon size={9} />
                            <span>{formatNumber(inspectedUpgrade.cost)}</span>
                          </span>
                        </div>
                      </GameButton>
                      <GameButton
                        variant="iron"
                        size="sm"
                        rivets={false}
                        title="Dismiss upgrade preview"
                        onClick={() => setInspectedUpgrade(null)}
                        className="h-[48px] w-[38px] px-0"
                      >
                        <CloseCrossIcon size={16} />
                      </GameButton>
                    </div>
                  </div>
                )
              })()}

            {/* Floating Full-Name Tower Header & Live Stats Strip (displays FULL untruncated name + stats on ALL viewports!) */}
            {hud.selectedTower && !inspectedUpgrade && (
              <div
                className="ghd-drawer-in relative pointer-events-auto max-w-[96vw] px-3 py-1.5 rounded-xl border border-[#c9a24b]/55 backdrop-blur-xl flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-1 shadow-xl tabular-nums"
                style={GAME_DOCK_STYLE}
              >
                <div className="flex items-center gap-2">
                  <TowerArtIcon type={hud.selectedTower.type} size={22} />
                  <span
                    className="font-bold text-xs sm:text-[13px] tracking-[0.02em] leading-none whitespace-nowrap"
                    style={{
                      color: TOWER_SPECS[hud.selectedTower.type].color,
                      fontFamily: THEME.displayFont,
                    }}
                  >
                    {getTowerDisplayName(
                      hud.selectedTower.type,
                      hud.selectedTower.level,
                      hud.selectedTower.branch,
                    )}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {[1, 2, 3, 4, 5].map((pip) => (
                      <MasteryStarIcon
                        key={pip}
                        filled={pip <= hud.selectedTower!.level}
                        size={9}
                      />
                    ))}
                  </div>
                  <span
                    className="text-[11px] font-bold text-[#fef08a] leading-none whitespace-nowrap"
                    style={{ fontFamily: THEME.uiFont }}
                  >
                    {formatNumber(hud.selectedTower.pops)} stops
                  </span>
                </div>
                {hud.selectedTowerStats && (
                  <div className="hidden sm:flex [@media(max-height:450px)]:hidden items-center gap-2.5">
                    <span className="w-px h-4 bg-[#c9a24b]/30 shrink-0" />
                    <TowerStatGauge
                      label="DMG"
                      valueText={formatNumber(hud.selectedTowerStats.dmg)}
                      ratio={hud.selectedTowerStats.dmg / 260}
                      color="#fb923c"
                    />
                    <TowerStatGauge
                      label="RNG"
                      valueText={formatDecimal(hud.selectedTowerStats.range)}
                      ratio={hud.selectedTowerStats.range / 10}
                      color="#38bdf8"
                    />
                    <TowerStatGauge
                      label="SPD"
                      valueText={`${formatDecimal(hud.selectedTowerStats.fireRate)}/s`}
                      ratio={hud.selectedTowerStats.fireRate / 4}
                      color="#c084fc"
                    />
                  </div>
                )}
              </div>
            )}

            <div
              className="relative pointer-events-auto w-full sm:w-auto max-w-full overflow-x-auto ghd-no-scrollbar touch-auto backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl px-1.5 sm:px-2.5 py-1.5 [@media(max-height:450px)]:py-1 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-1.5 [@media(max-height:450px)]:gap-1 tabular-nums"
              style={GAME_DOCK_STYLE}
            >
              <OrnamentalCorners color="#d4af37" />

              {/* ========================================================== */}
              {/* LEFT SLOT: LOCKED WIDTH MATCHING 6 TOWER CARDS (ZERO SHIFT)*/}
              {/* ========================================================== */}
              <div className="h-[62px] sm:w-[450px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] [@media(max-height:450px)]:sm:w-[378px] flex items-center justify-center sm:justify-start min-w-0 shrink-0">
                {hud.selectedTower ? (
                  /* MODE A: Built Tower Inspector & Upgrade Menu (FULL untruncated upgrade names & crisp contrast!) */
                  <div className="w-full h-full flex items-center justify-between gap-1.5 min-w-0">
                    {/* Compact Target Rule Tile (works identically on mobile & desktop — full name shown cleanly in strip above!) */}
                    {(() => {
                      const ruleDesc: Record<TargetRule, string> = {
                        first: 'Targets the ghost closest to your sanctuary',
                        last: 'Targets the ghost furthest back on the path',
                        close: 'Targets the ghost closest to this tower',
                        strong: 'Targets the highest-HP ghost in range',
                      }
                      return (
                        <GameButton
                          variant="sky"
                          size="tile"
                          rivets={false}
                          style={{ fontFamily: THEME.uiFont }}
                          title={`Targeting: ${hud.selectedTower.targetRule.toUpperCase()} — ${ruleDesc[hud.selectedTower.targetRule]}. Click to cycle.`}
                          onClick={() => gameApiRef.current?.cycleTargetRule(hud.selectedTower!.id)}
                          className="shrink-0 h-full w-[64px] sm:w-[70px] px-1"
                        >
                          <div className="flex flex-col items-center justify-center gap-1 leading-none">
                            <span className="h-[20px] flex items-center justify-center">
                              <TargetRuleIcon rule={hud.selectedTower.targetRule} size={18} />
                            </span>
                            <span className="text-[10px] font-extrabold uppercase tracking-[0.02em] leading-none">
                              {hud.selectedTower.targetRule}
                            </span>
                          </div>
                        </GameButton>
                      )
                    })()}

                    {/* Spacious Upgrade Bay (~256px desktop — ZERO truncation on all 12 branches & 5 tiers!) */}
                    <div className="flex-1 min-w-0 h-full flex items-center gap-1.5">
                      {(hud.selectedTower.level === 1 ||
                        hud.selectedTower.level === 3 ||
                        hud.selectedTower.level === 4) &&
                        (() => {
                          const nextUp = getNextUpgradeSpec(
                            hud.selectedTower.type,
                            hud.selectedTower.level,
                            hud.selectedTower.branch,
                          )
                          if (!nextUp) return null
                          const scaledCost = getScaledCost(nextUp.cost, difficulty)
                          const canAfford = hud.coins >= scaledCost
                          const upKey = `${hud.selectedTower.id}_lv${hud.selectedTower.level + 1}`
                          const isInspecting = inspectedUpgrade?.key === upKey
                          const payload = {
                            key: upKey,
                            towerId: hud.selectedTower.id,
                            towerType: hud.selectedTower.type,
                            branch:
                              hud.selectedTower.branch !== 'none'
                                ? hud.selectedTower.branch
                                : undefined,
                            name: nextUp.name,
                            nextLevel: hud.selectedTower.level + 1,
                            desc: nextUp.desc,
                            cost: scaledCost,
                            accentColor: nextUp.accentColor,
                          }
                          return (
                            <GameButton
                              variant={canAfford ? 'emerald' : 'ironBrass'}
                              size="tile"
                              rivets={false}
                              style={{ fontFamily: THEME.uiFont }}
                              accentBorder={isInspecting ? '#fef08a' : nextUp.accentColor}
                              badge={
                                <span
                                  className={`px-1.5 py-[1.5px] rounded text-[8.5px] font-extrabold leading-none border ${
                                    isInspecting && canAfford
                                      ? 'bg-[#fef08a] text-[#140b02] border-white'
                                      : 'bg-[#09070d]/90 text-[#fef08a] border-[#d4af37]/60'
                                  }`}
                                >
                                  {isInspecting && canAfford ? 'BUY' : `L${payload.nextLevel}`}
                                </span>
                              }
                              title={`Lv.${payload.nextLevel} ${nextUp.name} (${formatNumber(scaledCost)} Coins) — ${nextUp.desc}. Click or hold to inspect; click again to upgrade.`}
                              onPointerDown={() => startUpgradeHold(payload)}
                              onPointerUp={cancelUpgradeHold}
                              onPointerLeave={cancelUpgradeHold}
                              onPointerCancel={cancelUpgradeHold}
                              onClick={() => handleUpgradeButtonClick(payload)}
                              className={`flex-1 min-w-0 h-full px-2.5 ${
                                isInspecting
                                  ? 'ring-2 ring-[#fef08a]'
                                  : onboardingStep === 'upgrade_tower' && canAfford
                                    ? 'ring-2 ring-amber-300 animate-pulse'
                                    : ''
                              }`}
                            >
                              <div className="flex items-center justify-center gap-2 leading-tight w-full min-w-0 pr-5">
                                <span className="h-[26px] flex items-center justify-center shrink-0">
                                  {hud.selectedTower.branch !== 'none' ? (
                                    <BranchArtIcon branch={hud.selectedTower.branch} size={26} />
                                  ) : (
                                    <TowerArtIcon type={hud.selectedTower.type} size={26} />
                                  )}
                                </span>
                                <div className="flex flex-col items-start justify-center gap-1 min-w-0">
                                  <span className="text-[11px] font-bold text-[#ffffff] leading-[1.12] text-left">
                                    {nextUp.name}
                                  </span>
                                  <span
                                    className={`inline-flex items-center justify-center gap-1 px-1.5 py-[2px] rounded bg-black/45 border border-amber-300/35 text-[10px] font-extrabold leading-none tabular-nums ${
                                      canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'
                                    }`}
                                  >
                                    <GhostCoinIcon size={10} />
                                    <span>{formatNumber(scaledCost)}</span>
                                  </span>
                                </div>
                              </div>
                            </GameButton>
                          )
                        })()}

                      {hud.selectedTower.level === 2 &&
                        TOWER_SPECS[hud.selectedTower.type].branches.map((br) => {
                          const scaledCost = getScaledCost(br.cost, difficulty)
                          const canAfford = hud.coins >= scaledCost
                          const upKey = `${hud.selectedTower!.id}_${br.id}`
                          const isInspecting = inspectedUpgrade?.key === upKey
                          const payload = {
                            key: upKey,
                            towerId: hud.selectedTower!.id,
                            towerType: hud.selectedTower!.type,
                            branch: br.id,
                            name: br.name,
                            nextLevel: 3,
                            desc: br.tiers[0]?.desc ?? br.desc,
                            cost: scaledCost,
                            accentColor: br.accentColor,
                          }
                          return (
                            <GameButton
                              key={br.id}
                              variant={canAfford ? 'amethyst' : 'iron'}
                              size="tile"
                              rivets={false}
                              style={{ fontFamily: THEME.uiFont }}
                              accentBorder={isInspecting ? '#fef08a' : br.accentColor}
                              badge={
                                <span
                                  className={`px-1 py-[1.5px] rounded text-[8px] font-extrabold leading-none border ${
                                    isInspecting && canAfford
                                      ? 'bg-[#fef08a] text-[#140b02] border-white'
                                      : 'bg-[#09070d]/90 text-[#fef08a] border-[#d4af37]/55'
                                  }`}
                                >
                                  {isInspecting && canAfford ? 'BUY' : 'L3'}
                                </span>
                              }
                              title={`Lv.3 Path: ${br.name} (${formatNumber(scaledCost)} Coins) — ${payload.desc}. Click or hold to inspect; click again to choose path.`}
                              onPointerDown={() => startUpgradeHold(payload)}
                              onPointerUp={cancelUpgradeHold}
                              onPointerLeave={cancelUpgradeHold}
                              onPointerCancel={cancelUpgradeHold}
                              onClick={() => handleUpgradeButtonClick(payload)}
                              className={`flex-1 min-w-0 h-full px-1.5 ${
                                isInspecting ? 'ring-2 ring-[#fef08a]' : ''
                              }`}
                            >
                              <div className="flex flex-col items-center justify-center gap-[2px] leading-none w-full min-w-0">
                                <div className="flex items-center justify-center gap-1 max-w-full">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                                    style={{ backgroundColor: br.accentColor }}
                                  />
                                  <span className="text-[10px] font-bold text-[#ffffff] leading-[1.1] text-center">
                                    {br.name}
                                  </span>
                                </div>
                                <span
                                  className={`inline-flex items-center justify-center gap-0.5 px-1.5 py-[2px] mt-0.5 rounded bg-black/45 border border-amber-300/35 text-[9.5px] font-extrabold leading-none tabular-nums ${
                                    canAfford ? 'text-[#fef08a]' : 'text-[#fda4af]'
                                  }`}
                                >
                                  <GhostCoinIcon size={9} />
                                  <span>{formatNumber(scaledCost)}</span>
                                </span>
                              </div>
                            </GameButton>
                          )
                        })}

                      {hud.selectedTower.level === 5 && (
                        <span
                          title="Maximum Level 5 Apex Tower reached"
                          className="ghd-chip flex-1 h-full inline-flex items-center justify-center gap-2 px-3 rounded-[9px] bg-[#2a1f0f]/95 border-2 border-[#d4af37]/75 text-[#fef08a] font-bold text-xs leading-none"
                          style={{ fontFamily: THEME.displayFont }}
                        >
                          <MasteryStarIcon filled size={20} />
                          <span className="leading-none">APEX MAX</span>
                        </span>
                      )}
                    </div>

                    {/* Icon-Forward Sell Coin Pouch Plaque (Fixed Width) */}
                    {(() => {
                      const refund = Math.round(hud.selectedTower.totalSpent * 0.72)
                      return (
                        <GameButton
                          variant="crimsonDark"
                          size="tile"
                          rivets={false}
                          style={{ fontFamily: THEME.uiFont }}
                          title={`Sell this tower and recover +${formatNumber(refund)} Ghost Coins (72% refund)`}
                          onClick={() => gameApiRef.current?.sellTower(hud.selectedTower!.id)}
                          className="shrink-0 h-full w-[56px] px-1"
                        >
                          <div className="flex flex-col items-center justify-center gap-1 leading-none">
                            <span className="h-[20px] flex items-center justify-center">
                              <SellCoinBagIcon size={20} />
                            </span>
                            <span className="text-[10px] font-extrabold text-[#fef08a] leading-none tabular-nums">
                              +{formatNumber(refund)}
                            </span>
                          </div>
                        </GameButton>
                      )
                    })()}

                    {/* Icon-Forward Return to Tower Picker Plaque (Fixed Width) */}
                    <GameButton
                      variant="iron"
                      size="tile"
                      rivets={false}
                      style={{ fontFamily: THEME.uiFont }}
                      title="Close tower inspector and return to the 6-tower picker"
                      onClick={() => gameApiRef.current?.clearSelection()}
                      className="shrink-0 h-full w-[48px] px-1"
                    >
                      <div className="flex flex-col items-center justify-center gap-1 leading-none">
                        <span className="h-[20px] flex items-center justify-center">
                          <TowerGridIcon size={18} />
                        </span>
                        <span className="text-[10px] font-bold leading-none">Back</span>
                      </div>
                    </GameButton>
                  </div>
                ) : (
                  /* MODE B (Open Tile Selected) & MODE C (Default): Exact same 6 Illustrated Tower Cards — ZERO layout shift! */
                  <div className="w-full h-full flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1 overflow-x-auto ghd-no-scrollbar">
                    {TOWER_ORDER.map((tType) => {
                      const sp = TOWER_SPECS[tType]
                      const scaledCost = getScaledCost(sp.cost, difficulty)
                      const isTileBuild = Boolean(hud.selectedPadId)
                      const selected = !isTileBuild && quickBuildType === tType
                      const canAfford = hud.coins >= scaledCost
                      return (
                        <IllustratedTowerCard
                          key={tType}
                          type={tType}
                          label={sp.shortName}
                          cost={scaledCost}
                          hotkey={sp.hotkey}
                          title={`${sp.name} [${sp.hotkey}] (${formatNumber(scaledCost)} Coins) — ${sp.summary}`}
                          accentColor={sp.color}
                          canAfford={canAfford}
                          disabled={isTileBuild && !canAfford}
                          selected={selected}
                          showHotkey={!showTouchControls && !isTileBuild}
                          highlighted={
                            ((onboardingStep === 'pick_tower' ||
                              (isTileBuild && onboardingStep === 'place_tower')) &&
                              tType === 'fire' &&
                              canAfford) ||
                            (!isTileBuild &&
                              onboardingStep === 'combat_tip' &&
                              tType === 'ice' &&
                              canAfford)
                          }
                          onClick={() => {
                            if (hud.selectedPadId) {
                              gameApiRef.current?.buildTower(hud.selectedPadId, tType)
                            } else {
                              gameAudio.playCrispClick()
                              haptics.tap()
                              setQuickBuildType((prev) => (prev === tType ? null : tType))
                            }
                          }}
                        />
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="hidden sm:block w-px h-10 bg-[#c9a24b]/30 shrink-0" />

              {/* ========================================================== */}
              {/* RIGHT SLOT: ALWAYS-VISIBLE Fixed-Width Powers & Wave Rail  */}
              {/* (Uniform vertical icon-over-label rhythm on ALL viewports!) */}
              {/* ========================================================== */}
              <div className="flex items-center gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1 shrink-0">
                {/* Active Power 1: Shock Bell (Always Mounted — Zero Shift!) */}
                <GameButton
                  variant={
                    hud.activePowerMode === 'shock_bell'
                      ? 'gold'
                      : hud.shockCooldown > 0
                        ? 'iron'
                        : 'ironBrass'
                  }
                  size="tile"
                  rivets={false}
                  overlay={
                    hud.shockCooldown > 0 ? (
                      <CooldownRingOverlay
                        progress={1 - hud.shockCooldown / Math.max(1, hud.shockMaxCooldown)}
                        color="#fbbf24"
                      />
                    ) : undefined
                  }
                  badge={
                    !showTouchControls ? (
                      <span className="px-1 py-[1px] rounded bg-black/75 border border-amber-300/35 text-[8px] font-black text-amber-200 leading-none">
                        Q
                      </span>
                    ) : undefined
                  }
                  title="Shock Bell [Q] — Drop a cathedral shockwave anywhere on the path to stun, reveal Cloaked spirits & damage ghosts"
                  accentBorder={
                    hud.activePowerMode === 'shock_bell'
                      ? '#fef9c3'
                      : hud.shockCooldown > 0
                        ? undefined
                        : '#fbbf24'
                  }
                  style={{ fontFamily: THEME.uiFont }}
                  onClick={() => gameApiRef.current?.activateShockBellMode()}
                  className={`shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[54px] sm:w-[58px] [@media(max-height:450px)]:w-[50px] px-1 ${
                    hud.activePowerMode === 'shock_bell'
                      ? 'ring-2 ring-amber-200'
                      : onboardingStep === 'combat_tip' && hud.shockCooldown <= 0
                        ? 'ring-2 ring-amber-300 animate-pulse'
                        : ''
                  }`}
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    <span className="h-[22px] flex items-center justify-center">
                      <ShockBellPowerIcon size={21} dark={hud.activePowerMode === 'shock_bell'} />
                    </span>
                    <span className="text-[10px] font-bold leading-none tabular-nums whitespace-nowrap">
                      {hud.shockCooldown > 0 ? `${Math.ceil(hud.shockCooldown)}s` : 'Shock'}
                    </span>
                  </div>
                </GameButton>

                {/* Active Power 2: Speed Boost (Always Mounted — Zero Shift!) */}
                <GameButton
                  variant={
                    hud.boostActiveTimer > 0 ? 'gold' : hud.boostCooldown > 0 ? 'iron' : 'amethyst'
                  }
                  size="tile"
                  rivets={false}
                  style={{ fontFamily: THEME.uiFont }}
                  overlay={
                    hud.boostActiveTimer > 0 ? (
                      <CooldownRingOverlay progress={hud.boostActiveTimer / 6} color="#0f172a" />
                    ) : hud.boostCooldown > 0 ? (
                      <CooldownRingOverlay
                        progress={1 - hud.boostCooldown / Math.max(1, hud.boostMaxCooldown)}
                        color="#c084fc"
                      />
                    ) : undefined
                  }
                  badge={
                    !showTouchControls ? (
                      <span className="px-1 py-[1px] rounded bg-black/75 border border-violet-300/35 text-[8px] font-black text-violet-200 leading-none">
                        E
                      </span>
                    ) : undefined
                  }
                  title="Speed Boost [E] — Overcharges every tower's fire rate for 6 seconds"
                  onClick={() => gameApiRef.current?.castSpeedBoost()}
                  className={`shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[54px] sm:w-[58px] [@media(max-height:450px)]:w-[50px] px-1 ${
                    hud.boostActiveTimer > 0 ? 'ring-2 ring-yellow-200' : ''
                  }`}
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    <span className="h-[22px] flex items-center justify-center">
                      <SpeedBoostPowerIcon size={21} dark={hud.boostActiveTimer > 0} />
                    </span>
                    <span className="text-[10px] font-bold leading-none tabular-nums whitespace-nowrap">
                      {hud.boostActiveTimer > 0
                        ? `${Math.ceil(hud.boostActiveTimer)}s`
                        : hud.boostCooldown > 0
                          ? `${Math.ceil(hud.boostCooldown)}s`
                          : 'Boost'}
                    </span>
                  </div>
                </GameButton>

                <div className="hidden sm:block w-px h-10 bg-[#c9a24b]/28 shrink-0" />

                {/* ALWAYS-AVAILABLE Big Play Icon + Crisp White "Next Round" Label (Uniform Height!) */}
                <GameButton
                  variant="emerald"
                  size="tile"
                  rivets
                  style={{ fontFamily: THEME.uiFont }}
                  disabled={!hud.canCallWaveEarly}
                  badge={
                    hud.earlyWaveBonus > 0 && hud.canCallWaveEarly ? (
                      <span className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] font-extrabold text-[#fef08a] leading-none tabular-nums">
                        +{formatNumber(hud.earlyWaveBonus)}
                      </span>
                    ) : undefined
                  }
                  title={
                    hud.earlyWaveBonus > 0
                      ? `Call the next round early [Space] for +${formatNumber(hud.earlyWaveBonus)} bonus Ghost Coins`
                      : `Launch the next round of ghosts [Space]`
                  }
                  onClick={() => gameApiRef.current?.sendNextWave()}
                  className={`flex-1 sm:flex-initial shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] sm:w-[88px] px-2 ${
                    onboardingStep === 'send_wave' ? 'ring-2 ring-amber-200 animate-pulse' : ''
                  }`}
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    <span className="h-[22px] flex items-center justify-center">
                      <PlayWaveIcon size={22} color="#f8fffd" />
                    </span>
                    <span className="text-[10px] font-extrabold whitespace-nowrap leading-none">
                      Next Round
                    </span>
                  </div>
                </GameButton>

                {/* ALWAYS-AVAILABLE Big Auto Loop Icon + Crisp "Auto" Label (Uniform Height!) */}
                <GameButton
                  variant={hud.autoNextWave ? 'emerald' : 'iron'}
                  size="tile"
                  rivets={false}
                  style={{ fontFamily: THEME.uiFont }}
                  title={`Auto-Next Round: ${hud.autoNextWave ? 'ON' : 'OFF'} — automatically sends the next round shortly after clearing`}
                  onClick={() => gameApiRef.current?.toggleAutoNextWave()}
                  className="shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[58px] sm:w-[60px] [@media(max-height:450px)]:w-[52px] px-1"
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    <span className="h-[22px] flex items-center justify-center">
                      <AutoLoopIcon size={21} active={hud.autoNextWave} />
                    </span>
                    <span className="text-[10px] font-bold whitespace-nowrap leading-none">
                      {hud.autoNextWave ? 'Auto ON' : 'Auto'}
                    </span>
                  </div>
                </GameButton>

                {/* ALWAYS-AVAILABLE Big Speed Chevrons Icon + Crisp "1x/2x/3x" Label (Uniform Height!) */}
                <GameButton
                  variant={hud.speedMult === 3 ? 'gold' : hud.speedMult === 2 ? 'sky' : 'iron'}
                  size="tile"
                  rivets={false}
                  style={{ fontFamily: THEME.uiFont }}
                  title={`Game Speed [X]: ${hud.speedMult}x — click to cycle between 1x, 2x, and 3x fast-forward`}
                  onClick={() => gameApiRef.current?.toggleSpeed()}
                  className="shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[50px] sm:w-[54px] [@media(max-height:450px)]:w-[46px] px-1"
                >
                  <div className="flex flex-col items-center justify-center gap-1 leading-none">
                    <span className="h-[22px] flex items-center justify-center">
                      <SpeedChevronsIcon speed={hud.speedMult} size={21} />
                    </span>
                    <span className="text-[10px] font-extrabold leading-none tabular-nums">
                      {hud.speedMult}x
                    </span>
                  </div>
                </GameButton>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* FULL-BLEED CINEMATIC START SCREEN (Yields cleanly to Live House Upgrade Showcase!) */}
      {/* ================================================================= */}
      {gameState.status === 'START' && activeSubModal !== 'upgrades' && (
        <div
          className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between"
          data-game-modal="true"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,7,16,0.78) 0%, rgba(11,7,16,0.06) 28%, rgba(11,7,16,0.08) 62%, rgba(11,7,16,0.9) 100%)',
          }}
        >
          {/* TOP BAR: Bespoke Illustrated Victorian Crest Title Plaque + Brass Utility Medallions (notch-safe on iPhone 13) */}
          <div
            className="pointer-events-auto w-full max-w-5xl mx-auto flex flex-wrap items-start justify-between gap-2"
            style={{
              paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
              paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
            }}
          >
            <GameTitleCrestBanner
              title={getConfig('title')}
              starGems={starGems}
              dailyStreak={dailyStreak}
              bestEndlessRound={bestEndlessRound}
              centuryUnlocked={centuryUnlocked}
            />

            {/* Secondary Icon-Forward Sculpted Brass Utility Medallions (Spacious 76x48px tiles — zero clipping!) */}
            <div className="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
              <GameButton
                variant="ironBrass"
                size="sm"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                title="Sanctuary Upgrades — inspect your 3D sanctuary up close & spend Star Gems on permanent visual upgrades"
                onClick={() => {
                  gameAudio.playCrispClick()
                  haptics.tap()
                  setActiveSubModal('upgrades')
                }}
                className="h-[48px] sm:w-[76px] px-1.5"
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[18px] flex items-center justify-center">
                    <Home size={18} className="text-amber-300" />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Sanctuary
                  </span>
                </div>
              </GameButton>
              <GameButton
                variant={claimableGoalsCount > 0 ? 'emerald' : 'ironBrass'}
                size="sm"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                badge={
                  claimableGoalsCount > 0 ? (
                    <span className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] font-extrabold text-[#fef08a] leading-none tabular-nums">
                      {formatNumber(claimableGoalsCount)}
                    </span>
                  ) : undefined
                }
                title="Daily Contracts & 7-Night Vigil Streak — complete tasks to earn Star Gems"
                accentBorder={claimableGoalsCount > 0 ? undefined : 'rgba(52,211,153,0.58)'}
                onClick={() => {
                  gameAudio.playCrispClick()
                  haptics.tap()
                  setActiveSubModal('goals')
                }}
                className="h-[48px] sm:w-[76px] px-1.5"
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[18px] flex items-center justify-center">
                    <Trophy
                      size={18}
                      className={claimableGoalsCount > 0 ? 'text-[#fef08a]' : 'text-emerald-300'}
                    />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Goals
                  </span>
                </div>
              </GameButton>
              <GameButton
                variant="ironBrass"
                size="sm"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                title="Spectral Compendium — inspect all 14 paranormal ghost classes, immunities, and tower combos"
                accentBorder="rgba(56,189,248,0.55)"
                onClick={() => {
                  gameAudio.playCrispClick()
                  haptics.tap()
                  setActiveSubModal('guide')
                }}
                className="h-[48px] sm:w-[76px] px-1.5"
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[18px] flex items-center justify-center">
                    <Activity size={18} className="text-sky-300" />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Guide
                  </span>
                </div>
              </GameButton>
              <GameButton
                variant="iron"
                size="sm"
                rivets={false}
                style={{ fontFamily: THEME.uiFont }}
                title="How to Play — controls, tower combos & replay interactive tutorial"
                onClick={() => {
                  gameAudio.playCrispClick()
                  haptics.tap()
                  setIsHowToPlayOpen(true)
                }}
                className="h-[48px] sm:w-[76px] px-1.5"
              >
                <div className="flex flex-col items-center justify-center gap-1 leading-none">
                  <span className="h-[18px] flex items-center justify-center">
                    <Info size={18} className="text-amber-200" />
                  </span>
                  <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                    Help
                  </span>
                </div>
              </GameButton>
            </div>
          </div>

          {/* BOTTOM FLOATING SCULPTED COMMAND DOCK: Map Cartouche + Difficulty + Primary Play CTAs */}
          <div
            className="pointer-events-auto w-full max-w-4xl mx-auto"
            style={{
              paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
              paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
            }}
          >
            <div
              className="relative w-full max-h-[calc(100dvh-96px)] overflow-y-auto backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-3 [@media(max-height:450px)]:gap-2"
              style={GAME_PANEL_STYLE}
            >
              <OrnamentalCorners color="#d4af37" />
              {/* Left: Selected Estate Preview Card + Map Atlas Switcher */}
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick()
                    haptics.tap()
                    setActiveSubModal('maps')
                  }}
                  className="ghd-tower-card shrink-0 w-[110px] sm:w-[132px] rounded-[9px] overflow-hidden border-2 border-[#c9a24b]/65 hover:border-[#f5e4b3] transition-all"
                  style={{
                    boxShadow: '0 3px 0 #07050a, 0 8px 18px rgba(0,0,0,0.68)',
                  }}
                  title={`Browse all ${TOTAL_STORY_LEVELS} maps`}
                >
                  <MapPreviewThumb
                    map={selectedStartMap}
                    className="w-full h-[80px] sm:h-[90px] [@media(max-height:450px)]:h-[66px]"
                  />
                </button>
                <div className="min-w-0 flex-1 flex flex-col justify-center">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                    <span
                      className="shrink-0 inline-flex items-center justify-center h-[20px] px-2 rounded-[5px] text-[10px] font-bold uppercase tracking-[0.04em] leading-none border"
                      style={{
                        fontFamily: THEME.uiFont,
                        backgroundColor: '#120d1a',
                        borderColor: `${selectedTierSpec.color}88`,
                        color: selectedTierSpec.color,
                      }}
                    >
                      {selectedTierSpec.label}
                    </span>
                    <span
                      className="text-xs font-semibold text-[#dfd2b4] leading-none"
                      style={{ fontFamily: THEME.uiFont }}
                    >
                      {selectedBiomeSpec.name}
                    </span>
                    <div className="flex items-center gap-0.5 ml-auto shrink-0">
                      {[1, 2, 3].map((sIdx) => (
                        <MasteryStarIcon
                          key={sIdx}
                          filled={sIdx <= (houseStars[selectedStartMap.level] ?? 0)}
                          size={12}
                        />
                      ))}
                    </div>
                  </div>
                  <div
                    className="font-bold text-sm sm:text-base text-[#fff7e2] mt-1 leading-tight tracking-[0.02em]"
                    style={{ fontFamily: THEME.displayFont }}
                  >
                    #{selectedStartMap.level} {selectedStartMap.name}
                  </div>
                  <div className="[@media(max-height:450px)]:hidden text-[12.5px] text-[#dcd0b6] leading-snug mt-0.5">
                    {selectedStartMap.tacticalNote}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <GameButton
                      variant="iron"
                      size="xs"
                      rivets={false}
                      title="Previous Estate Map"
                      onClick={() => {
                        gameAudio.playCrispClick()
                        haptics.tap()
                        selectMapLevel(
                          selectedStartLevel <= 1 ? TOTAL_STORY_LEVELS : selectedStartLevel - 1,
                        )
                      }}
                      className="h-[28px] w-[32px] px-0"
                    >
                      <ChevronNavIcon dir="left" size={15} />
                    </GameButton>
                    <GameButton
                      variant="ironBrass"
                      size="xs"
                      rivets={false}
                      title={`Open the Estate Atlas to browse all ${TOTAL_STORY_LEVELS} handcrafted maps`}
                      onClick={() => {
                        gameAudio.playCrispClick()
                        haptics.tap()
                        setActiveSubModal('maps')
                      }}
                      className="h-[28px] px-2.5"
                    >
                      <AtlasMapIcon size={15} />
                      <span>Atlas ({TOTAL_STORY_LEVELS})</span>
                    </GameButton>
                    <GameButton
                      variant="iron"
                      size="xs"
                      rivets={false}
                      title="Next Estate Map"
                      onClick={() => {
                        gameAudio.playCrispClick()
                        haptics.tap()
                        selectMapLevel(
                          selectedStartLevel >= TOTAL_STORY_LEVELS ? 1 : selectedStartLevel + 1,
                        )
                      }}
                      className="h-[28px] w-[32px] px-0"
                    >
                      <ChevronNavIcon dir="right" size={15} />
                    </GameButton>
                  </div>
                </div>
              </div>

              {/* Right: Sculpted Cast-Iron Difficulty Trough (Constant border-2 = zero height jitter!) + Beveled Play / Endless / Daily */}
              <div className="w-full md:w-[324px] shrink-0 flex flex-col gap-2">
                <div
                  className="w-full p-1 rounded-[9px] bg-[#08060c] border border-[#c9a24b]/35 grid grid-cols-3 gap-1"
                  style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.9)' }}
                >
                  {DIFFICULTY_ORDER.map((did) => {
                    const dSpec = DIFFICULTY_SPECS[did]
                    const active = difficulty === did
                    return (
                      <button
                        key={did}
                        type="button"
                        title={`${dSpec.label} Mode: ${Math.round(getConfig('startingHouseHealth') * dSpec.houseHpScale)} Sanctuary HP, ${dSpec.scoreMult}x Score & ${dSpec.gemMult}x Star Gems`}
                        onClick={() => {
                          gameAudio.playCrispClick()
                          haptics.tap()
                          setDifficulty(did)
                        }}
                        className={`h-[32px] px-1.5 rounded-[6px] border-2 inline-flex items-center justify-center text-[11px] font-bold tracking-[0.03em] uppercase leading-none transition-colors ${
                          active ? '' : 'text-[#d9cba8] hover:text-[#ffffff] border-transparent'
                        }`}
                        style={{
                          fontFamily: THEME.uiFont,
                          ...(active
                            ? {
                                backgroundImage:
                                  'linear-gradient(180deg, #35273e 0%, #1a1222 100%)',
                                borderColor: dSpec.accentColor,
                                color: '#ffffff',
                                boxShadow: `inset 0 1px 0 rgba(255,248,224,0.28), 0 2px 0 #060409, 0 0 12px ${dSpec.accentColor}48`,
                              }
                            : {}),
                        }}
                      >
                        <span>{dSpec.label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <GameButton
                    variant="gold"
                    size="lg"
                    rivets
                    title={`Start ${STORY_CAMPAIGN_ROUNDS}-Round Campaign on #${selectedStartMap.level} ${selectedStartMap.name}`}
                    onClick={initGame}
                    autoFocus
                    data-testid="start-button"
                    className="flex-1 h-[54px] px-3 sm:px-5"
                  >
                    <Play size={21} />
                    <span className="text-sm sm:text-base">PLAY</span>
                  </GameButton>
                  <GameButton
                    variant="sky"
                    size="md"
                    rivets={false}
                    style={{ fontFamily: THEME.uiFont }}
                    onClick={() => {
                      gameAudio.playConfirmSelect()
                      haptics.tap()
                      startRun(selectedStartLevel, 0, false, true)
                    }}
                    className="h-[54px] w-[72px] px-1.5"
                    title={`Endless Freeplay on #${selectedStartMap.level} ${selectedStartMap.name} — survive infinite escalating waves`}
                  >
                    <div className="flex flex-col items-center justify-center gap-1 leading-none">
                      <span className="h-[22px] flex items-center justify-center">
                        <InfinityBadgeIcon size={22} color="#f7fbff" />
                      </span>
                      <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                        Endless
                      </span>
                    </div>
                  </GameButton>
                  <GameButton
                    variant="amethyst"
                    size="md"
                    rivets={false}
                    style={{ fontFamily: THEME.uiFont }}
                    badge={dailyCompletedToday ? <CheckSealIcon size={12} /> : undefined}
                    accentBorder="rgba(251,191,36,0.75)"
                    onClick={startDailyChallenge}
                    className="h-[54px] w-[72px] px-1.5"
                    title={`Today's Daily Challenge: ${DAILY_TWISTS[dailyInfo.twist].name} — bonus Star Gems & Streak progress`}
                  >
                    <div className="flex flex-col items-center justify-center gap-1 leading-none">
                      <span className="h-[22px] flex items-center justify-center">
                        <Zap size={19} className="text-amber-300" />
                      </span>
                      <span className="text-[10.5px] font-bold leading-none whitespace-nowrap">
                        Daily
                      </span>
                    </div>
                  </GameButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS & OUTCOME OVERLAYS (Extracted into components/GameModals)  */}
      {/* ================================================================= */}
      {centuryModalOpen && gameState.status === 'PLAYING' && (
        <CenturyCrownModal
          onClaim={() => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            setCenturyModalOpen(false)
          }}
        />
      )}

      {gameState.status === 'PLAYING' && perkChoices.length > 0 && (
        <PerkDraftModal
          perkChoices={perkChoices}
          onPickPerk={(pid) => {
            gameApiRef.current?.applyPerk(pid)
            setPerkChoices([])
          }}
        />
      )}

      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <PauseMenuModal
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          hapticsOn={hapticsOn}
          assistOn={assistOn}
          onResume={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            setIsGameMenuOpen(false)
          }}
          onRetryLevel={() => {
            gameAudio.playCrispClick()
            setIsGameMenuOpen(false)
            startRun(gameStateRef.current.level, levelStartScoreRef.current, isDailyMode)
          }}
          onQuitToMenu={quitToMainMenu}
          onToggleSfx={() => {
            const next = gameAudio.toggleMute()
            setSfxMuted(next)
            haptics.tick()
            if (!next) gameAudio.playCrispClick()
          }}
          onToggleMusic={() => {
            haptics.tick()
            gameAudio.playCrispClick()
            setMusicMuted((m) => !m)
          }}
          onToggleHaptics={() => {
            const next = haptics.toggle()
            setHapticsOn(next)
            gameAudio.playCrispClick()
          }}
          onToggleAssist={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            setAssistOn((a) => !a)
          }}
          onOpenHowToPlay={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            setIsHowToPlayOpen(true)
          }}
          onOpenGoals={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            setActiveSubModal('goals')
          }}
        />
      )}

      {activeSubModal === 'maps' && (
        <EstateAtlasModal
          mapFilterTier={mapFilterTier}
          selectedStartLevel={selectedStartLevel}
          selectedStartMap={selectedStartMap}
          filteredGalleryMaps={filteredGalleryMaps}
          houseStars={houseStars}
          onFilterChange={setMapFilterTier}
          onSelectMap={selectMapLevel}
          onPlayMap={(lvl, endless) => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            startRun(lvl, 0, false, endless)
          }}
          onClose={() => {
            gameAudio.playCrispClick()
            setActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'upgrades' && (
        <SanctuaryUpgradesDrawer
          currentMapName={currentMapName}
          starGems={starGems}
          homeUpgrades={homeUpgrades}
          onBuyUpgrade={buyHomeUpgrade}
          onClose={() => {
            gameAudio.playCrispClick()
            setActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'goals' && (
        <DailyContractsModal
          starGems={starGems}
          dailyStreak={dailyStreak}
          dailyGoals={dailyGoals}
          onClaimGoal={claimGoal}
          onClose={() => {
            gameAudio.playCrispClick()
            setActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'guide' && (
        <SpectralCompendiumModal
          seenGhosts={seenGhosts}
          seenCombos={seenCombos}
          onClose={() => {
            gameAudio.playCrispClick()
            setActiveSubModal('none')
          }}
        />
      )}

      {isHowToPlayOpen && (
        <HowToPlayModal
          isMobile={isMobile}
          onRestartTutorial={() => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            setOnboardingStep('pick_tower')
            setIsHowToPlayOpen(false)
            setIsGameMenuOpen(false)
            if (gameStateRef.current.status !== 'PLAYING') {
              startRun(selectedStartLevel, 0, false, false)
            }
          }}
          onClose={() => {
            gameAudio.playCrispClick()
            setIsHowToPlayOpen(false)
          }}
        />
      )}

      <StageOutcomeOverlays
        status={gameState.status}
        hideForUpgrades={activeSubModal === 'upgrades'}
        isDailyMode={isDailyMode}
        score={gameState.score}
        wave={hud.wave}
        totalWaves={hud.totalWaves}
        isEndless={hud.isEndless}
        starGems={starGems}
        lastStageReward={lastStageReward}
        runStats={hud.runStats}
        onNextStoryHouse={startNextStoryHouse}
        onContinueEndless={continueIntoEndless}
        onOpenUpgrades={() => {
          gameAudio.playCrispClick()
          setActiveSubModal('upgrades')
        }}
        onPlayAgain={resetGame}
        onTryAgain={initGame}
        onQuitToMenu={quitToMainMenu}
      />
    </div>
  )
}
