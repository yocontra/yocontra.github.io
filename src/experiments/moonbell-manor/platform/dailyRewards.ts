import { type Dispatch, type SetStateAction, useState } from 'react'
import { getTodayDateKey } from '../../shared/utils/random.ts'
import { type RewardKind, rewardsLeft, spendReward } from '../config/rewards.ts'
import type { GameState, ShiftSummary } from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import type { MoonbellSaveData } from './save.ts'

/** The two daily rewards of the result cards. */
export function useDailyRewards({
  save,
  updateSave,
  shiftSummary,
  gameState,
  setGameState,
  gameKey,
}: {
  save: MoonbellSaveData
  updateSave: (change: (prev: MoonbellSaveData) => MoonbellSaveData) => void
  shiftSummary: ShiftSummary | null
  gameState: GameState
  setGameState: Dispatch<SetStateAction<GameState>>
  gameKey: number
}) {
  // One of each reward for each run: `gameKey` names the run.
  const [doubledRun, setDoubledRun] = useState(-1)
  const [continuedRun, setContinuedRun] = useState(-1)
  const spend = (kind: RewardKind) => {
    const used = spendReward(save.meta.rewards, kind, getTodayDateKey())
    if (!used) {
      return false
    }
    updateSave((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        rewards: used,
        moonShards:
          prev.meta.moonShards + (kind === 'doubles' ? (shiftSummary?.shardsEarned ?? 0) : 0),
      },
    }))
    gameAudio.playConfirmSelect()
    haptics.trigger('upgrade')
    return true
  }
  const doubleShards = () => {
    if (shiftSummary && doubledRun !== gameKey && spend('doubles')) {
      setDoubledRun(gameKey)
    }
  }
  const continueShift = () => {
    if (gameState.status === 'GAME_OVER' && continuedRun !== gameKey && spend('continues')) {
      setContinuedRun(gameKey)
      // The scene keeps the lost shift and gives half of its Harmony back.
      setGameState((prev) => ({ ...prev, status: 'PLAYING' }))
    }
  }
  const left = (kind: RewardKind) => rewardsLeft(save.meta.rewards, kind, getTodayDateKey())
  return {
    doubleShards,
    shardsDoubled: doubledRun === gameKey,
    doublesLeft: left('doubles'),
    continueShift,
    continuesLeft: continuedRun === gameKey ? 0 : left('continues'),
  }
}
