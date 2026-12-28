import { type RefObject, useCallback, useRef } from 'react'
import { getMapForLevel, STORY_MAPS } from '../config/maps.ts'
import { getAchievementCounts } from '../config/progression.ts'
import { getConfig, STORY_CAMPAIGN_ROUNDS, TOTAL_STORY_LEVELS } from '../config/rules.ts'
import { getInitialRunResources } from '../simulation/economy.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type {
  DailyTwistId,
  DifficultyId,
  GameState,
  HomeUpgradesState,
  HudSnapshot,
} from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { createInitialInputSnapshot, type InputSnapshot } from './input.ts'
import type { MusicIntensity } from './music.tsx'
import { getOnboardingStepRibbon, resolveOnboardingPointer } from './onboarding.ts'
import { endOffer } from './offers.ts'
import type { SpiritSiegeSaveData } from './save.ts'
import type { SiegeStateHooks } from './useSpiritSiegeController.ts'
import type { SiegeFlags } from './useSpiritSiegeFeedback.ts'

export const INITIAL_HUD: HudSnapshot = {
  ...Object.fromEntries(
    'ghostsRemaining shockCooldown boostCooldown boostActiveTimer earlyWaveBonus waveCountdown comboStreak towerCount maxTowerLevel powersUsedCount wavesCleared'
      .split(' ')
      .map((k) => [k, 0]),
  ),
  coins: getConfig('startingCoins'),
  houseHealth: getConfig('startingHouseHealth'),
  maxHouseHealth: getConfig('startingHouseHealth'),
  wave: 1,
  totalWaves: STORY_CAMPAIGN_ROUNDS,
  isEndless: false,
  autoNextWave: false,
  waveActive: false,
  speedMult: 1,
  shockMaxCooldown: getConfig('shockBellCooldown'),
  boostMaxCooldown: getConfig('speedBoostCooldown'),
  selectedPadId: null,
  selectedTower: null,
  activePowerMode: 'none',
  nextWavePreview: [],
  canCallWaveEarly: true,
  activePerks: [],
  goldenWispActive: false,
  continued: false,
  difficulty: 'normal',
  waveTotalGhosts: 1,
  bossHud: null,
  selectedTowerStats: null,
  runStats: { ghostsStopped: 0, combosTriggered: 0, mvpTower: null },
} as unknown as HudSnapshot

interface RunStart {
  level: number
  difficulty: DifficultyId
  homeUpgrades: HomeUpgradesState
  assistOn: boolean
  dailyTwist: DailyTwistId
  isHelped?: boolean
}

export const getRunResources = (p: RunStart) =>
  getInitialRunResources({
    mapDef: getMapForLevel(p.level, p.dailyTwist),
    difficulty: p.difficulty,
    porchLampsLevel: p.homeUpgrades.porch_lamps,
    sturdyRoofLevel: p.homeUpgrades.sturdy_roof,
    assistOn: p.assistOn,
    isHelped: p.isHelped ?? false,
  })

export function buildFreshHud(p: RunStart & { isEndless: boolean }): HudSnapshot {
  const { initialCoins, initialMaxHp } = getRunResources(p)
  return {
    ...INITIAL_HUD,
    coins: initialCoins,
    houseHealth: initialMaxHp,
    maxHouseHealth: initialMaxHp,
    difficulty: p.difficulty,
    isEndless: p.isEndless,
  }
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
  meta: SpiritSiegeSaveData['meta']
  showTouchControls: boolean
  hasInspectedUpgrade: boolean
}) {
  const { st } = p
  const clampIdx = (lvl: number): number => Math.max(0, Math.min(STORY_MAPS.length - 1, lvl - 1))
  const s = st.gameState.status
  const achievementCounts = getAchievementCounts(p.meta)
  return {
    isMusicPlaying:
      (s === 'START' || s === 'PLAYING' || s === 'LEVEL_COMPLETE') && !st.isGameMenuOpen,
    achievementCounts,
    claimableGoalsCount: achievementCounts.claimable,
    claimableAchievements: achievementCounts.claimable,
    onboardingRibbon: getOnboardingStepRibbon(st.onboardingStep, st.hud),
    onboardingPointer: resolveOnboardingPointer({
      step: st.onboardingStep,
      hud: st.hud,
      quickBuildType: st.quickBuildType,
      hasInspectedUpgrade: p.hasInspectedUpgrade,
      showTouchControls: p.showTouchControls,
    }),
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
  homeUpgrades: HomeUpgradesState
  difficulty: DifficultyId
  assistOnRef: RefObject<boolean>
  sharedInputRef: RefObject<InputSnapshot>
  levelStartScoreRef: RefObject<number>
  prevLevelRef: RefObject<number>
  flagsRef: RefObject<SiegeFlags>
  gameApiRef: RefObject<GameControlApi | null>
  toastTimerRef: RefObject<number>
  updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
}

interface RunRequest {
  level: number
  score: number
  daily?: boolean
  endless?: boolean
  help?: boolean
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

  const beginRun = useCallback(
    ({ level, score, daily = false, endless = false, help = false }: RunRequest) => {
      const p = ref.current
      const { st } = p
      const clampedLevel = Math.max(1, Math.min(TOTAL_STORY_LEVELS, level))
      p.levelStartScoreRef.current = score
      p.prevLevelRef.current = clampedLevel
      p.flagsRef.current.won = false
      Object.assign(p.sharedInputRef.current, createInitialInputSnapshot())
      closeOverlays()
      const nextTwist: DailyTwistId = daily ? p.dailyTwistInfo : 'none'
      st.setLastStageReward(null)
      st.setIsDailyMode(daily)
      st.setStartEndlessMode(endless)
      st.setDailyTwist(nextTwist)
      st.setIsHelped(help)
      if (help) {
        gameAudio.playPowerupChime()
        p.updateSave((prev) => ({ ...prev, meta: endOffer(prev.meta) }))
      }
      st.setHud(
        buildFreshHud({
          level: clampedLevel,
          difficulty: p.difficulty,
          homeUpgrades: p.homeUpgrades,
          assistOn: p.assistOnRef.current,
          dailyTwist: nextTwist,
          isEndless: endless,
          isHelped: help,
        }),
      )
      st.setGameState((prev) => ({ ...prev, status: 'PLAYING', level: clampedLevel, score }))
      st.setGameKey((prev) => prev + 1)
    },
    [closeOverlays],
  )

  const startRun = useCallback(
    (level: number, score: number, daily = false, endless = false) =>
      beginRun({ level, score, daily, endless }),
    [beginRun],
  )
  /** A campaign run with the free help of an offer. */
  const startHelpedRun = useCallback(
    (level: number, score: number) => beginRun({ level, score, help: true }),
    [beginRun],
  )

  const initGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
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
    ref.current.st.setHud(INITIAL_HUD)
    ref.current.st.setGameState((prev) => ({ ...prev, status: 'START' }))
    ref.current.st.setGameKey((prev) => prev + 1)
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

  return {
    finishOnboarding,
    startRun,
    startHelpedRun,
    initGame,
    selectMapLevel,
    quitToMainMenu,
    handleCancelKey,
  }
}
