import { useEffect, useRef } from 'react'
import {
  beginShift,
  type Care,
  careNote,
  giveUpShift,
  helpsGuests,
  loseShift,
  visit,
  WELCOME_GIFT,
  winShift,
} from '../config/care.ts'
import type { GameState } from '../types.ts'
import type { MoonbellSaveData } from './save.ts'

function localDay(): number {
  const now = new Date()
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000)
}

/** Watches the shifts for the signs in `config/care.ts` and keeps the offer. */
export function useCare(
  save: MoonbellSaveData,
  updateSave: (change: (prev: MoonbellSaveData) => MoonbellSaveData) => void,
  gameState: GameState,
  gameKey: number,
) {
  const helpedRef = useRef(false)
  const offerRef = useRef(save.meta.care.offer)
  offerRef.current = save.meta.care.offer
  const seen = useRef({ status: gameState.status, run: gameKey, lostRun: -1 })
  const { status, level } = gameState

  useEffect(() => {
    const day = localDay()
    updateSave((prev) => {
      const care = visit(prev.meta.care, day)
      const gift = care.offer === 'away' && prev.meta.care.offer !== 'away' ? WELCOME_GIFT : 0
      return {
        ...prev,
        meta: { ...prev.meta, care, moonShards: prev.meta.moonShards + gift },
      }
    })
  }, [updateSave])

  useEffect(() => {
    const before = seen.current
    seen.current = { ...before, status, run: gameKey }
    const change = (next: (care: Care) => Care) =>
      updateSave((prev) => ({ ...prev, meta: { ...prev.meta, care: next(prev.meta.care) } }))
    if (status === 'PLAYING' && gameKey !== before.run) {
      helpedRef.current = helpsGuests(offerRef.current)
      change(beginShift)
      return
    }
    if (status === before.status) {
      return
    }
    if (status === 'GAME_OVER' && before.lostRun !== gameKey) {
      // A continued shift that is lost again is still one loss.
      seen.current.lostRun = gameKey
      change((care) => loseShift(care, level, localDay()))
    } else if (status === 'LEVEL_COMPLETE' || status === 'VICTORY') {
      change(winShift)
    } else if (status === 'START' && before.status === 'PLAYING') {
      change((care) => giveUpShift(care, localDay()))
    }
  }, [status, level, gameKey, updateSave])

  return { careHelpRef: helpedRef, careNote: careNote(save.meta.care.offer) }
}
