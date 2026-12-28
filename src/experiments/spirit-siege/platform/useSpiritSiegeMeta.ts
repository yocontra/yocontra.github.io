import { type RefObject, useCallback, useRef } from 'react'
import { ACHIEVEMENTS, getAchievementProgress, HOME_UPGRADES } from '../config/progression.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { DailyGoalKind, HomeUpgradeId, StageWinReward } from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { noteWin } from './offers.ts'
import { type DailyReward, resolveRewardOffers, takeReward } from './rewards.ts'
import type { SpiritSiegeMetaSave, SpiritSiegeSaveData } from './save.ts'
import type { SiegeStateHooks } from './useSpiritSiegeController.ts'
import { type SpiritSiegeOffers, useSpiritSiegeOffers } from './useSpiritSiegeOffers.ts'

export interface SpiritSiegeMetaHandlers
  extends ReturnType<typeof resolveRewardOffers>, SpiritSiegeOffers {
  readonly handleGoalProgress: (kind: DailyGoalKind, amount: number) => void
  readonly claimAchievement: (achievementId: string) => void
  readonly claimAllAchievements: () => void
  readonly buyHomeUpgrade: (id: HomeUpgradeId) => void
  readonly handleStageWin: (info: StageWinReward) => void
  readonly doubleGems: () => void
  readonly continueRun: () => void
}

const GOAL_LIFETIME_KEY: Record<
  DailyGoalKind,
  'totalGhostsStopped' | 'totalCombos' | 'totalPowersUsed' | 'totalUpgradesL3' | 'totalEarlyWaves'
> = {
  stop_ghosts: 'totalGhostsStopped',
  trigger_combos: 'totalCombos',
  use_powers: 'totalPowersUsed',
  upgrade_l3: 'totalUpgradesL3',
  early_wave: 'totalEarlyWaves',
}

export function useSpiritSiegeMetaHandlers(params: {
  readonly st: SiegeStateHooks
  readonly isPro: boolean
  readonly meta: SpiritSiegeMetaSave
  readonly todayKey: string
  readonly updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
  readonly gameApiRef: RefObject<GameControlApi | null>
}): SpiritSiegeMetaHandlers {
  const ref = useRef(params)
  ref.current = params
  const offers = resolveRewardOffers({
    isPro: params.isPro,
    meta: params.meta,
    status: params.st.gameState.status,
    win: params.st.lastStageReward,
    isDailyMode: params.st.isDailyMode,
    hud: params.st.hud,
  })
  const leaveOffers = useSpiritSiegeOffers(params)
  const offersRef = useRef(offers)
  offersRef.current = offers
  const doubledRef = useRef<StageWinReward | null>(null)

  const handleGoalProgress = useCallback((kind: DailyGoalKind, amount: number) => {
    const lifetimeKey = GOAL_LIFETIME_KEY[kind]
    ref.current.updateSave((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        [lifetimeKey]: prev.meta[lifetimeKey] + amount,
        dailyGoals: prev.meta.dailyGoals.map((g) =>
          g.kind === kind && !g.claimed
            ? { ...g, progress: Math.min(g.target, g.progress + amount) }
            : g,
        ),
      },
    }))
  }, [])

  const claimAchievement = useCallback((achievementId: string) => {
    const p = ref.current
    const spec = ACHIEVEMENTS.find((a) => a.id === achievementId)
    if (
      !spec ||
      p.meta.claimedAchievements.includes(spec.id) ||
      getAchievementProgress(p.meta, spec) < spec.target
    ) {
      return
    }
    gameAudio.playGoldenWispCatch()
    haptics.jackpot()
    p.updateSave((prev) => {
      if (
        prev.meta.claimedAchievements.includes(spec.id) ||
        getAchievementProgress(prev.meta, spec) < spec.target
      ) {
        return prev
      }
      return {
        ...prev,
        meta: {
          ...prev.meta,
          starGems: prev.meta.starGems + spec.rewardGems,
          claimedAchievements: [...prev.meta.claimedAchievements, spec.id],
        },
      }
    })
    p.st.setGameState((st) => ({ ...st, score: st.score + 150 }))
  }, [])

  const claimAllAchievements = useCallback(() => {
    const p = ref.current
    const claimedSet = new Set(p.meta.claimedAchievements)
    const ready = ACHIEVEMENTS.filter(
      (spec) => !claimedSet.has(spec.id) && getAchievementProgress(p.meta, spec) >= spec.target,
    )
    if (ready.length === 0) {
      return
    }
    gameAudio.playGoldenWispCatch()
    haptics.jackpot()
    p.updateSave((prev) => {
      const prevSet = new Set(prev.meta.claimedAchievements)
      const nextReady = ACHIEVEMENTS.filter(
        (spec) => !prevSet.has(spec.id) && getAchievementProgress(prev.meta, spec) >= spec.target,
      )
      if (nextReady.length === 0) {
        return prev
      }
      const gemGain = nextReady.reduce((sum, s) => sum + s.rewardGems, 0)
      return {
        ...prev,
        meta: {
          ...prev.meta,
          starGems: prev.meta.starGems + gemGain,
          claimedAchievements: [...prev.meta.claimedAchievements, ...nextReady.map((s) => s.id)],
        },
      }
    })
    p.st.setGameState((st) => ({ ...st, score: st.score + ready.length * 150 }))
  }, [])

  const buyHomeUpgrade = useCallback((id: HomeUpgradeId) => {
    const p = ref.current
    const spec = HOME_UPGRADES.find((u) => u.id === id)
    const curr = p.meta.homeUpgrades[id]
    if (!spec || curr >= spec.maxLevel) {
      return
    }
    const cost = spec.baseCost + curr * spec.costStep
    if (p.meta.starGems < cost) {
      gameAudio.playErrorBuzz()
      haptics.error()
      return
    }
    const nextLvl = curr + 1
    p.updateSave((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        starGems: prev.meta.starGems - cost,
        homeUpgrades: { ...prev.meta.homeUpgrades, [id]: nextLvl },
      },
    }))
    p.st.setUpgradePulseCount((c) => c + 1)
    gameAudio.playTowerUpgrade(nextLvl + 2)
    haptics.upgrade(nextLvl + 2)
  }, [])

  const handleStageWin = useCallback((info: StageWinReward) => {
    const p = ref.current
    p.st.setLastStageReward(info)
    p.updateSave((prev) => ({
      ...prev,
      meta: {
        ...noteWin(prev.meta),
        starGems: prev.meta.starGems + info.gemsEarned,
        dailyStreak:
          info.isDaily && prev.meta.dailyCompletedDate !== p.todayKey
            ? Math.min(7, prev.meta.dailyStreak + 1)
            : prev.meta.dailyStreak,
        dailyCompletedDate: info.isDaily ? p.todayKey : prev.meta.dailyCompletedDate,
        hardWins: prev.meta.difficulty === 'normal' ? prev.meta.hardWins : prev.meta.hardWins + 1,
        nightmareWins:
          prev.meta.difficulty === 'nightmare'
            ? prev.meta.nightmareWins + 1
            : prev.meta.nightmareWins,
        houseStars: info.isDaily
          ? prev.meta.houseStars
          : {
              ...prev.meta.houseStars,
              [info.level]: Math.max(prev.meta.houseStars[info.level] ?? 0, info.stars),
            },
      },
    }))
  }, [])

  /** Uses one reward of today. `gems` go to the bank in the same save. */
  const spendReward = useCallback((reward: DailyReward, gems = 0) => {
    ref.current.updateSave((prev) => {
      const meta = takeReward(prev.meta, reward)
      return meta ? { ...prev, meta: { ...meta, starGems: meta.starGems + gems } } : prev
    })
  }, [])

  const doubleGems = useCallback(() => {
    const { st } = ref.current
    const win = st.lastStageReward
    if (!(offersRef.current.canDouble && win) || win === doubledRef.current) {
      return
    }
    doubledRef.current = win
    spendReward('double', win.gemsEarned)
    st.setLastStageReward({ ...win, doubled: true })
    gameAudio.playGoldenWispCatch()
    haptics.jackpot()
  }, [spendReward])

  const continueRun = useCallback(() => {
    const p = ref.current
    if (offersRef.current.canContinue && p.gameApiRef.current?.continueRun()) {
      spendReward('continue')
      p.st.setGameState((st) => ({ ...st, status: 'PLAYING' }))
    }
  }, [spendReward])

  return {
    ...offers,
    ...leaveOffers,
    handleGoalProgress,
    claimAchievement,
    claimAllAchievements,
    buyHomeUpgrade,
    handleStageWin,
    doubleGems,
    continueRun,
  }
}
