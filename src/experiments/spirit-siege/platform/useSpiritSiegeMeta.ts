import { type Dispatch, type SetStateAction, useCallback } from 'react'
import { HOME_UPGRADES } from '../config/progression.ts'
import type {
  DailyGoal,
  DailyGoalKind,
  GameState,
  HomeUpgradeId,
  StageWinReward,
} from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import type { SpiritSiegeSaveData } from './save.ts'

export interface SpiritSiegeMetaHandlers {
  readonly handleGoalProgress: (kind: DailyGoalKind, amount: number) => void
  readonly claimGoal: (goalId: string) => void
  readonly buyHomeUpgrade: (id: HomeUpgradeId) => void
  readonly handleStageWin: (info: StageWinReward) => void
}

export function useSpiritSiegeMetaHandlers(params: {
  readonly dailyGoals: DailyGoal[]
  readonly homeUpgrades: SpiritSiegeSaveData['meta']['homeUpgrades']
  readonly starGems: number
  readonly todayKey: string
  readonly updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
  readonly setGameState: Dispatch<SetStateAction<GameState>>
  readonly setLastStageReward: Dispatch<SetStateAction<StageWinReward | null>>
  readonly setUpgradePulseCount: Dispatch<SetStateAction<number>>
}): SpiritSiegeMetaHandlers {
  const {
    dailyGoals,
    homeUpgrades,
    starGems,
    todayKey,
    updateSave,
    setGameState,
    setLastStageReward,
    setUpgradePulseCount,
  } = params

  const handleGoalProgress = useCallback(
    (kind: DailyGoalKind, amount: number) => {
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          dailyGoals: prev.meta.dailyGoals.map((g) =>
            g.kind === kind && !g.claimed
              ? { ...g, progress: Math.min(g.target, g.progress + amount) }
              : g,
          ),
        },
      }))
    },
    [updateSave],
  )

  const claimGoal = useCallback(
    (goalId: string) => {
      const target = dailyGoals.find((g) => g.id === goalId)
      if (!target || target.claimed || target.progress < target.target) {
        return
      }
      gameAudio.playGoldenWispCatch()
      haptics.jackpot()
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          starGems: prev.meta.starGems + target.rewardGems,
          dailyGoals: prev.meta.dailyGoals.map((g) =>
            g.id === goalId ? { ...g, claimed: true } : g,
          ),
        },
      }))
      setGameState((st) => ({ ...st, score: st.score + 150 }))
    },
    [dailyGoals, updateSave, setGameState],
  )

  const buyHomeUpgrade = useCallback(
    (id: HomeUpgradeId) => {
      const spec = HOME_UPGRADES.find((u) => u.id === id)
      if (!spec) {
        return
      }
      const curr = homeUpgrades[id]
      if (curr >= spec.maxLevel) {
        return
      }
      const cost = spec.baseCost + curr * spec.costStep
      if (starGems < cost) {
        gameAudio.playErrorBuzz()
        haptics.error()
        return
      }
      const nextLvl = curr + 1
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          starGems: prev.meta.starGems - cost,
          homeUpgrades: { ...prev.meta.homeUpgrades, [id]: nextLvl },
        },
      }))
      setUpgradePulseCount((c) => c + 1)
      gameAudio.playTowerUpgrade(nextLvl + 2)
      haptics.upgrade(nextLvl + 2)
    },
    [homeUpgrades, starGems, updateSave, setUpgradePulseCount],
  )

  const handleStageWin = useCallback(
    (info: StageWinReward) => {
      setLastStageReward(info)
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          starGems: prev.meta.starGems + info.gemsEarned,
          dailyStreak:
            info.isDaily && prev.meta.dailyCompletedDate !== todayKey
              ? Math.min(7, prev.meta.dailyStreak + 1)
              : prev.meta.dailyStreak,
          dailyCompletedDate: info.isDaily ? todayKey : prev.meta.dailyCompletedDate,
          houseStars: info.isDaily
            ? prev.meta.houseStars
            : {
                ...prev.meta.houseStars,
                [info.level]: Math.max(prev.meta.houseStars[info.level] ?? 0, info.stars),
              },
        },
      }))
    },
    [todayKey, updateSave, setLastStageReward],
  )

  return { handleGoalProgress, claimGoal, buyHomeUpgrade, handleStageWin }
}
