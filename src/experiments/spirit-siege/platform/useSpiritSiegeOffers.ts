import { useCallback, useEffect } from 'react'
import { gameAudio } from './audio.ts'
import { haptics } from './haptics.ts'
import { endOffer, noteLoss, noteRun, noteVisit, type OfferKind, RUN_OPEN_SEC } from './offers.ts'
import type { SpiritSiegeMetaSave, SpiritSiegeSaveData } from './save.ts'
import type { SiegeStateHooks } from './useSpiritSiegeController.ts'

export interface SpiritSiegeOffers {
  /** Offer on the title screen. */
  readonly titleOffer: OfferKind | null
  /** "Try again" starts with help. */
  readonly canRetryWithHelp: boolean
  readonly closeOffer: () => void
  readonly takeGift: () => void
}

/** Saves the signals that a player may leave, and says which offer to show. */
export function useSpiritSiegeOffers({
  st,
  meta,
  updateSave,
}: {
  readonly st: SiegeStateHooks
  readonly meta: SpiritSiegeMetaSave
  readonly updateSave: (updater: (prev: SpiritSiegeSaveData) => SpiritSiegeSaveData) => void
}): SpiritSiegeOffers {
  const { status, level } = st.gameState
  const isCampaign = !(st.isDailyMode || st.startEndlessMode || st.hud.isEndless)
  const { continued } = st.hud
  const hasBegun = st.hud.waveActive || st.hud.wave > 1 || st.hud.towerCount > 0

  useEffect(() => {
    if (status !== 'START') {
      return
    }
    const visit = () => {
      if (document.visibilityState === 'visible') {
        updateSave((prev) => ({ ...prev, meta: noteVisit(prev.meta) }))
      }
    }
    visit()
    // A phone can keep the title screen open for days.
    document.addEventListener('visibilitychange', visit)
    return () => document.removeEventListener('visibilitychange', visit)
  }, [status, updateSave])

  useEffect(() => {
    if (status !== 'PLAYING' || !isCampaign) {
      return
    }
    const timer = globalThis.setTimeout(
      () => updateSave((prev) => ({ ...prev, meta: noteRun(prev.meta, level) })),
      hasBegun ? 0 : RUN_OPEN_SEC * 1000,
    )
    return () => globalThis.clearTimeout(timer)
  }, [status, isCampaign, hasBegun, level, updateSave])

  useEffect(() => {
    if (status === 'GAME_OVER' && isCampaign) {
      updateSave((prev) => ({ ...prev, meta: noteLoss(prev.meta, level, continued) }))
    }
  }, [status, isCampaign, level, continued, updateSave])

  const closeOffer = useCallback(() => {
    gameAudio.playCrispClick()
    haptics.tap()
    updateSave((prev) => ({ ...prev, meta: endOffer(prev.meta) }))
  }, [updateSave])

  /** The gift points to the next estate, so that Play goes there. */
  const { setSelectedStartLevel, setGameState } = st
  const { offerLevel } = meta
  const takeGift = useCallback(() => {
    gameAudio.playGoldenWispCatch()
    haptics.jackpot()
    updateSave((prev) => ({ ...prev, meta: endOffer(prev.meta) }))
    setSelectedStartLevel(offerLevel)
    setGameState((prev) => ({ ...prev, level: offerLevel }))
  }, [updateSave, setSelectedStartLevel, setGameState, offerLevel])

  return {
    titleOffer: status === 'START' && meta.offer !== 'stuck' ? meta.offer : null,
    canRetryWithHelp:
      status === 'GAME_OVER' && isCampaign && meta.offer === 'stuck' && meta.offerLevel === level,
    closeOffer,
    takeGift,
  }
}
