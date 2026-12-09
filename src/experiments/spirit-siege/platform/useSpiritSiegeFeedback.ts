import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { getHostBridge, subscribeHostSettings } from '../../shared/host/bridge.ts'
import { useAppLifecycle } from '../../shared/platform/device.ts'
import { getConfig } from '../config/rules.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type {
  GameState,
  HudSnapshot,
  OnboardingStep,
  RoundBannerInfo,
  ScreenFlashKind,
  TowerType,
  TowerUpgradePreview,
} from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import type { SpiritSiegeSaveData } from './save.ts'

export interface SiegeFlags {
  won: boolean
  autoplayed: boolean
  upgradeHoldTriggered: boolean
}

export function getNextOnboardingStep(
  step: OnboardingStep,
  hud: HudSnapshot,
  quickBuildType: TowerType | null,
): OnboardingStep {
  if (step === 'pick_tower') {
    if (hud.towerCount >= 1) {
      return 'send_wave'
    }
    return quickBuildType !== null || hud.selectedPadId !== null ? 'place_tower' : 'pick_tower'
  }
  if (step === 'place_tower') {
    return hud.towerCount >= 1 ? 'send_wave' : 'place_tower'
  }
  if (step === 'send_wave') {
    return hud.waveActive || hud.wavesCleared >= 1 ? 'combat_tip' : 'send_wave'
  }
  if (step === 'combat_tip') {
    return hud.powersUsedCount >= 1 || hud.towerCount >= 2 || hud.wavesCleared >= 1
      ? 'upgrade_tower'
      : 'combat_tip'
  }
  if (step === 'upgrade_tower' && hud.maxTowerLevel >= 2) {
    return 'complete'
  }
  return step
}

export function useSiegeLifecycleSync(params: {
  readonly gameState: GameState
  readonly gameStateRef: RefObject<GameState>
  readonly levelStartScoreRef: RefObject<number>
  readonly prevLevelRef: RefObject<number>
  readonly flagsRef: RefObject<SiegeFlags>
  readonly sfxMuted: boolean
  readonly hapticsOn: boolean
  readonly isEndless: boolean
  readonly wave: number
  readonly bestEndlessRound: number
  readonly updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
  readonly onPauseInBackground: () => void
  readonly onAutoplay: () => void
}): void {
  const {
    gameState,
    gameStateRef,
    levelStartScoreRef,
    prevLevelRef,
    flagsRef,
    sfxMuted,
    hapticsOn,
    isEndless,
    wave,
    bestEndlessRound,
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
      flagsRef.current.won = true
    }
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif()
      haptics.houseHit()
    } else if (gameState.status === 'VICTORY' || gameState.status === 'LEVEL_COMPLETE') {
      gameAudio.playVictoryFanfare()
      haptics.bossKill()
    }
    getHostBridge().postEvent('game:state', gameState)
  }, [gameState, gameStateRef, levelStartScoreRef, prevLevelRef, flagsRef])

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
    if (isEndless && wave > bestEndlessRound) {
      updateSave((prev) => ({
        ...prev,
        meta: { ...prev.meta, bestEndlessRound: Math.max(prev.meta.bestEndlessRound, wave) },
      }))
    }
  }, [isEndless, wave, bestEndlessRound, updateSave])

  useEffect(() => {
    if (
      !flagsRef.current.autoplayed &&
      new URLSearchParams(globalThis.location.search).has('autoplay')
    ) {
      flagsRef.current.autoplayed = true
      onAutoplay()
    }
  }, [flagsRef, onAutoplay])
}

export function useSiegeTransientFeedback(params: {
  readonly hud: HudSnapshot
  readonly onboardingStep: OnboardingStep
  readonly setOnboardingStep: (step: OnboardingStep) => void
  readonly gameStatus: GameState['status']
  readonly quickBuildType: TowerType | null
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly flagsRef: RefObject<SiegeFlags>
  readonly initialCoins: number
  readonly finishOnboarding: (showToast: boolean) => void
}) {
  const {
    hud,
    onboardingStep,
    setOnboardingStep,
    gameStatus,
    quickBuildType,
    gameApiRef,
    flagsRef,
    initialCoins,
    finishOnboarding,
  } = params

  const [screenFlash, setScreenFlash] = useState<'none' | ScreenFlashKind>('none')
  const [roundBanner, setRoundBanner] = useState<RoundBannerInfo | null>(null)
  const [coinPop, setCoinPop] = useState(false)
  const [inspectedUpgrade, setInspectedUpgrade] = useState<TowerUpgradePreview | null>(null)
  const prevCoinsRef = useRef<number>(initialCoins)
  const flashTimerRef = useRef<number>(0)
  const bannerTimerRef = useRef<number>(0)
  const coinTimerRef = useRef<number>(0)
  const holdTimerRef = useRef<number>(0)

  useEffect(
    () => () => {
      globalThis.clearTimeout(flashTimerRef.current)
      globalThis.clearTimeout(bannerTimerRef.current)
      globalThis.clearTimeout(coinTimerRef.current)
      globalThis.clearTimeout(holdTimerRef.current)
    },
    [],
  )

  const towerResetKey = `${hud.selectedTower?.id ?? ''}:${hud.selectedTower?.level ?? 0}:${hud.selectedTower?.branch ?? ''}`
  useEffect(() => {
    if (towerResetKey) {
      setInspectedUpgrade(null)
    }
  }, [towerResetKey])

  useEffect(() => {
    if (hud.coins > prevCoinsRef.current) {
      setCoinPop(true)
      globalThis.clearTimeout(coinTimerRef.current)
      coinTimerRef.current = globalThis.setTimeout(() => setCoinPop(false), 180)
    }
    prevCoinsRef.current = hud.coins
  }, [hud.coins])

  useEffect(() => {
    if (gameStatus !== 'PLAYING' || onboardingStep === 'complete') {
      return
    }
    const next = getNextOnboardingStep(onboardingStep, hud, quickBuildType)
    if (next === 'complete') {
      finishOnboarding(true)
    } else if (next !== onboardingStep) {
      setOnboardingStep(next)
    }
  }, [gameStatus, onboardingStep, setOnboardingStep, hud, quickBuildType, finishOnboarding])

  const triggerScreenFlash = useCallback((kind: ScreenFlashKind) => {
    setScreenFlash(kind)
    globalThis.clearTimeout(flashTimerRef.current)
    flashTimerRef.current = globalThis.setTimeout(() => setScreenFlash('none'), 240)
  }, [])

  const triggerRoundBanner = useCallback((info: RoundBannerInfo) => {
    setRoundBanner(info)
    globalThis.clearTimeout(bannerTimerRef.current)
    bannerTimerRef.current = globalThis.setTimeout(() => setRoundBanner(null), 1750)
  }, [])

  const startUpgradeHold = useCallback(
    (payload: TowerUpgradePreview) => {
      flagsRef.current.upgradeHoldTriggered = false
      globalThis.clearTimeout(holdTimerRef.current)
      holdTimerRef.current = globalThis.setTimeout(() => {
        flagsRef.current.upgradeHoldTriggered = true
        setInspectedUpgrade(payload)
        gameAudio.playCrispClick()
        haptics.tick()
      }, 300)
    },
    [flagsRef],
  )

  const cancelUpgradeHold = useCallback(() => {
    globalThis.clearTimeout(holdTimerRef.current)
    holdTimerRef.current = 0
  }, [])

  const handleUpgradeButtonClick = useCallback(
    (payload: TowerUpgradePreview) => {
      cancelUpgradeHold()
      if (flagsRef.current.upgradeHoldTriggered) {
        flagsRef.current.upgradeHoldTriggered = false
        return
      }
      if (inspectedUpgrade?.key === payload.key && hud.coins >= payload.cost) {
        const ok = gameApiRef.current?.upgradeTower(payload.towerId, payload.branch)
        if (ok) {
          setInspectedUpgrade(null)
        }
        return
      }
      setInspectedUpgrade(payload)
      gameAudio.playCrispClick()
      haptics.tick()
    },
    [cancelUpgradeHold, flagsRef, gameApiRef, inspectedUpgrade, hud.coins],
  )

  return {
    screenFlash,
    roundBanner,
    coinPop,
    inspectedUpgrade,
    setInspectedUpgrade,
    triggerScreenFlash,
    triggerRoundBanner,
    startUpgradeHold,
    cancelUpgradeHold,
    handleUpgradeButtonClick,
  }
}
