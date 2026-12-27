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
import { resolveOnboardingStep } from './onboarding.ts'
import type { SpiritSiegeSaveData } from './save.ts'

/**
 * More than a third of a second: a new flash in that time keeps the edge lit, so it never flashes
 * more than three times a second.
 */
export const SCREEN_FLASH_MS = 350

export interface SiegeFlags {
  won: boolean
  autoplayed: boolean
  upgradeHoldTriggered: boolean
}

export interface LifecycleSyncProps {
  readonly gameState: GameState
  readonly gameStateRef: RefObject<GameState>
  readonly levelStartScoreRef: RefObject<number>
  readonly prevLevelRef: RefObject<number>
  readonly flagsRef: RefObject<SiegeFlags>
  readonly sfxMuted: boolean
  readonly hapticsOn: boolean
  readonly isEndless: boolean
  readonly wave: number
  readonly continued: boolean
  readonly bestEndlessRound: number
  readonly updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
  readonly onPauseInBackground: () => void
  readonly onAutoplay: () => void
}

export function useSiegeLifecycleSync(p: LifecycleSyncProps): void {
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
    continued,
    bestEndlessRound,
    updateSave,
    onPauseInBackground,
    onAutoplay,
  } = p
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'))
    gameAudio.setMuted(sfxMuted)
    haptics.setEnabled(hapticsOn)
  }, [sfxMuted, hapticsOn])

  useEffect(
    () =>
      subscribeHostSettings((next) =>
        updateSave((prev) => ({ ...prev, settings: { ...prev.settings, ...next } })),
      ),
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
      updateSave((prev) =>
        prev.run.level === gameState.level && prev.run.score === gameState.score
          ? prev
          : { ...prev, run: { level: gameState.level, score: gameState.score } },
      )
    }
  }, [gameState.status, gameState.level, gameState.score, updateSave])

  useEffect(() => {
    if (isEndless && !continued && wave > bestEndlessRound) {
      updateSave((prev) => ({
        ...prev,
        meta: { ...prev.meta, bestEndlessRound: Math.max(prev.meta.bestEndlessRound, wave) },
      }))
    }
  }, [isEndless, wave, continued, bestEndlessRound, updateSave])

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

export function useSiegeTransientFeedback({
  hud,
  onboardingStep,
  setOnboardingStep,
  gameStatus,
  gameKey,
  quickBuildType,
  setQuickBuildType,
  gameApiRef,
  flagsRef,
  initialCoins,
  finishOnboarding,
}: {
  readonly hud: HudSnapshot
  readonly onboardingStep: OnboardingStep
  readonly setOnboardingStep: (step: OnboardingStep) => void
  readonly gameStatus: GameState['status']
  readonly gameKey: number
  readonly quickBuildType: TowerType | null
  readonly setQuickBuildType: (type: TowerType | null) => void
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly flagsRef: RefObject<SiegeFlags>
  readonly initialCoins: number
  readonly finishOnboarding: (showToast: boolean) => void
}) {
  const [screenFlash, setScreenFlash] = useState<'none' | ScreenFlashKind>('none')
  const [roundBanner, setRoundBanner] = useState<RoundBannerInfo | null>(null)
  const [coinPop, setCoinPop] = useState(false)
  const [inspectedUpgrade, setInspectedUpgrade] = useState<TowerUpgradePreview | null>(null)
  const prevCoinsRef = useRef(initialCoins)
  const rewardedMilestonesRef = useRef<Set<string>>(new Set())
  const prevGameKeyRef = useRef(gameKey)
  const timers = useRef<{
    [K in 'flash' | 'banner' | 'coin' | 'hold']?: ReturnType<typeof globalThis.setTimeout>
  }>({})

  const armTimer = useCallback(
    (key: 'flash' | 'banner' | 'coin' | 'hold', ms: number, fn: () => void) => {
      globalThis.clearTimeout(timers.current[key])
      timers.current[key] = globalThis.setTimeout(fn, ms)
    },
    [],
  )

  useEffect(
    () => () => {
      for (const id of Object.values(timers.current)) {
        globalThis.clearTimeout(id)
      }
    },
    [],
  )

  useEffect(() => {
    if (prevGameKeyRef.current !== gameKey) {
      prevGameKeyRef.current = gameKey
      rewardedMilestonesRef.current.clear()
      for (const key of ['banner', 'flash', 'coin', 'hold'] as const) {
        globalThis.clearTimeout(timers.current[key])
        timers.current[key] = undefined
      }
      setRoundBanner(null)
      setScreenFlash('none')
      setInspectedUpgrade(null)
      setCoinPop(false)
    }
  }, [gameKey])

  useEffect(() => {
    if (onboardingStep === 'pick_tower' && hud.towerCount === 0) {
      rewardedMilestonesRef.current.clear()
    }
  }, [onboardingStep, hud.towerCount])

  const towerResetKey = `${hud.selectedTower?.id ?? ''}:${hud.selectedTower?.level ?? 0}:${hud.selectedTower?.branch ?? ''}`
  useEffect(() => {
    if (towerResetKey) {
      setInspectedUpgrade(null)
    }
  }, [towerResetKey])

  useEffect(() => {
    if (hud.coins > prevCoinsRef.current) {
      setCoinPop(true)
      armTimer('coin', 180, () => setCoinPop(false))
    }
    prevCoinsRef.current = hud.coins
  }, [hud.coins, armTimer])

  useEffect(() => {
    if (gameStatus !== 'PLAYING' || onboardingStep === 'complete') {
      return
    }
    const next = resolveOnboardingStep(onboardingStep, hud, quickBuildType)
    if (next === onboardingStep) {
      return
    }
    const milestones = rewardedMilestonesRef.current
    if (onboardingStep === 'pick_tower' && next === 'place_tower') {
      gameAudio.playConfirmSelect()
      haptics.tick()
    }
    const passedPlace =
      (onboardingStep === 'pick_tower' || onboardingStep === 'place_tower') &&
      hud.towerCount >= 1 &&
      !milestones.has('place')
    if (passedPlace) {
      milestones.add('place')
      setQuickBuildType(null)
      gameApiRef.current?.clearSelection()
      gameApiRef.current?.grantBonusCoins(20, 'GREAT SPOT! +20c')
    }
    const passedShock =
      onboardingStep !== 'upgrade_tower' && hud.powersUsedCount >= 1 && !milestones.has('shock')
    if (passedShock) {
      milestones.add('shock')
      gameApiRef.current?.grantBonusCoins(25, 'BELL SLAM! +25c')
    }
    if (next === 'complete') {
      if (hud.maxTowerLevel >= 2 && !milestones.has('upgrade')) {
        milestones.add('upgrade')
        gameApiRef.current?.grantBonusCoins(30, 'POWERED UP! +30c')
      }
      finishOnboarding(true)
    } else {
      setOnboardingStep(next)
    }
  }, [
    gameStatus,
    onboardingStep,
    setOnboardingStep,
    hud,
    quickBuildType,
    setQuickBuildType,
    gameApiRef,
    finishOnboarding,
  ])

  const triggerScreenFlash = useCallback(
    (kind: ScreenFlashKind) => {
      setScreenFlash(kind)
      armTimer('flash', SCREEN_FLASH_MS, () => setScreenFlash('none'))
    },
    [armTimer],
  )

  const triggerRoundBanner = useCallback(
    (info: RoundBannerInfo) => {
      setRoundBanner(info)
      armTimer('banner', 1750, () => setRoundBanner(null))
    },
    [armTimer],
  )

  const cancelUpgradeHold = useCallback(() => {
    globalThis.clearTimeout(timers.current.hold)
    timers.current.hold = undefined
  }, [])

  const startUpgradeHold = useCallback(
    (payload: TowerUpgradePreview) => {
      flagsRef.current.upgradeHoldTriggered = false
      armTimer('hold', 300, () => {
        flagsRef.current.upgradeHoldTriggered = true
        setInspectedUpgrade(payload)
        gameAudio.playCrispClick()
        haptics.tick()
      })
    },
    [flagsRef, armTimer],
  )

  const handleUpgradeButtonClick = useCallback(
    (payload: TowerUpgradePreview) => {
      cancelUpgradeHold()
      if (flagsRef.current.upgradeHoldTriggered) {
        flagsRef.current.upgradeHoldTriggered = false
        return
      }
      if (inspectedUpgrade?.key === payload.key && hud.coins >= payload.cost) {
        if (gameApiRef.current?.upgradeTower(payload.towerId, payload.branch)) {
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
