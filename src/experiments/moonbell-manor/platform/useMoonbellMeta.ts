import { useCallback } from 'react'
import { getUpgradeCost, INN_UPGRADES, MANOR_RELICS } from '../config/catalog.ts'
import { MAX_BOND_LEVEL, MAX_UPGRADE_LEVEL } from '../config/rules.ts'
import type {
  ContractKind,
  DailyContract,
  GameState,
  GhostArchetypeId,
  InnUpgradeId,
  ShiftSummary,
} from '../types.ts'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import type { MoonbellSaveData } from './save.ts'

export function useMoonbellMetaActions(params: {
  readonly save: MoonbellSaveData
  readonly updateSave: (updater: (prev: MoonbellSaveData) => MoonbellSaveData) => void
  readonly setGameState: React.Dispatch<React.SetStateAction<GameState>>
  readonly setShiftSummary: React.Dispatch<React.SetStateAction<ShiftSummary | null>>
}) {
  const { save, updateSave, setGameState, setShiftSummary } = params

  const handleContractEvent = useCallback(
    (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => {
      updateSave((prev) => {
        const nextBonds = archetype
          ? {
              ...prev.meta.bonds,
              [archetype]: Math.min(MAX_BOND_LEVEL, (prev.meta.bonds[archetype] ?? 0) + 1),
            }
          : prev.meta.bonds
        const c = prev.meta.career
        return {
          ...prev,
          meta: {
            ...prev.meta,
            bonds: nextBonds,
            career: {
              ...c,
              totalServed:
                kind === 'serve_teas' || kind === 'reunite_keepsakes'
                  ? c.totalServed + 1
                  : c.totalServed,
              totalBlessed: kind === 'bless_offerings' ? c.totalBlessed + 1 : c.totalBlessed,
              totalDuos: kind === 'complete_duos' ? c.totalDuos + 1 : c.totalDuos,
              totalKeepsakes:
                kind === 'reunite_keepsakes' ? c.totalKeepsakes + 1 : c.totalKeepsakes,
              totalCalmed: kind === 'calm_props' ? c.totalCalmed + 1 : c.totalCalmed,
              totalCleansed: kind === 'cleanse_ecto' ? c.totalCleansed + 1 : c.totalCleansed,
              bestStreak: Math.max(c.bestStreak, streak ?? 0),
            },
            dailyContracts: prev.meta.dailyContracts.map((entry) =>
              entry.id === kind
                ? { ...entry, progress: Math.min(entry.target, entry.progress + 1) }
                : entry,
            ),
          },
        }
      })
    },
    [updateSave],
  )

  const handleShiftComplete = useCallback(
    (summary: ShiftSummary) => {
      setShiftSummary(summary)
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          moonShards: prev.meta.moonShards + summary.shardsEarned,
          career: {
            ...prev.meta.career,
            xp: prev.meta.career.xp + summary.xpEarned,
            threeStarShifts:
              summary.stars >= 3
                ? prev.meta.career.threeStarShifts + 1
                : prev.meta.career.threeStarShifts,
            bestStreak: Math.max(prev.meta.career.bestStreak, summary.bestStreak),
          },
        },
      }))
    },
    [updateSave, setShiftSummary],
  )

  const claimContract = useCallback(
    (contractId: DailyContract['id']) => {
      const target = save.meta.dailyContracts.find((c) => c.id === contractId)
      if (!target || target.claimed || target.progress < target.target) {
        return
      }
      gameAudio.playKeepsakeAscend()
      haptics.trigger('upgrade')
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          moonShards: prev.meta.moonShards + target.rewardShards,
          career: { ...prev.meta.career, xp: prev.meta.career.xp + 120 },
          dailyContracts: prev.meta.dailyContracts.map((c) =>
            c.id === contractId ? { ...c, claimed: true } : c,
          ),
        },
      }))
      setGameState((gs) => ({ ...gs, score: gs.score + target.rewardScore }))
    },
    [save.meta.dailyContracts, updateSave, setGameState],
  )

  const buyUpgrade = useCallback(
    (id: InnUpgradeId) => {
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
      updateSave((prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          moonShards: prev.meta.moonShards - cost,
          upgrades: { ...prev.meta.upgrades, [id]: Math.min(MAX_UPGRADE_LEVEL, curLv + 1) },
        },
      }))
    },
    [save.meta.moonShards, save.meta.upgrades, updateSave],
  )

  const cycleRelic = useCallback(
    (dir: 1 | -1) => {
      gameAudio.playCrispClick()
      haptics.trigger('detent')
      updateSave((prev) => {
        const idx = MANOR_RELICS.findIndex((r) => r.id === prev.meta.activeRelic)
        const nextIdx = (idx + dir + MANOR_RELICS.length) % MANOR_RELICS.length
        return {
          ...prev,
          meta: { ...prev.meta, activeRelic: MANOR_RELICS[nextIdx]?.id ?? prev.meta.activeRelic },
        }
      })
    },
    [updateSave],
  )

  return { handleContractEvent, handleShiftComplete, claimContract, buyUpgrade, cycleRelic }
}
