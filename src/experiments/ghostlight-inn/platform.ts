import { useEffect, useRef, useState } from 'react'
import { TOTAL_SHIFTS } from './constants'

/**
 * Local platform glue for a standalone build.
 *
 * The game was authored for a hosted runtime that supplied run persistence and
 * lifecycle callbacks. Standalone, the same information round-trips through
 * localStorage so a reload resumes the player's unlocked shift and score.
 */

interface SavedRun {
  readonly level: number
  readonly score: number
}

const STORAGE_KEY = 'contra.io/experiments/ghostlight-inn/run:v1'

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

interface StoredRun {
  readonly level?: string | number | null
  readonly score?: string | number | null
}

function normalizeLevel(value: string | number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(TOTAL_SHIFTS, Math.max(1, Math.floor(value)))
    : 1
}

function normalizeScore(value: string | number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/** Reads the persisted run, or null when the player has never finished a shift. */
function loadSavedRun(): SavedRun | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredRun | null
    if (!parsed || typeof parsed !== 'object') return null
    return { level: normalizeLevel(parsed.level), score: normalizeScore(parsed.score) }
  } catch {
    return null
  }
}

/** Persists the run. A level of 1 with no score is the initial state, not a save. */
function saveRun(level: number, score: number): void {
  const store = storage()
  if (!store) return
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({ level: normalizeLevel(level), score: normalizeScore(score) }),
    )
  } catch {
    // Storage full or blocked: the run still plays, it just will not resume.
  }
}

interface ResumeState {
  readonly initialLevel: number
  readonly initialScore: number
  /** True when a saved run exists, so retries resume from that shift's entry score. */
  readonly persistenceEnabled: boolean
}

/** Boot parameters for the first render, resolved once from localStorage. */
export function useSavedRun(): ResumeState {
  const [state] = useState(loadSavedRun)
  return {
    initialLevel: state?.level ?? 1,
    initialScore: state?.score ?? 0,
    persistenceEnabled: state !== null,
  }
}

interface GameProgress {
  readonly status: string
  readonly score: number
  readonly level?: number | string
}

const TERMINAL_STATUSES: Record<string, true> = {
  GAME_OVER: true,
  DEFEAT: true,
  LOST: true,
  VICTORY: true,
  WIN: true,
  LEVEL_COMPLETE: true,
}

/**
 * Persists progress with the same semantics the host used: the saved level is
 * the last shift actually played, and terminal states save that shift's score.
 */
export function useRunPersistence(gameState: GameProgress): void {
  const lastPlayingLevelRef = useRef<number>(1)

  useEffect(() => {
    const status = gameState.status.toUpperCase()
    const currentLevel = normalizeLevel(gameState.level ?? 1)
    if (status === 'PLAYING') {
      lastPlayingLevelRef.current = currentLevel
      saveRun(currentLevel, gameState.score)
      return
    }
    if (TERMINAL_STATUSES[status]) {
      saveRun(lastPlayingLevelRef.current, gameState.score)
    }
  }, [gameState.status, gameState.score, gameState.level])
}

const COARSE_POINTER_QUERY = '(pointer: coarse)'

/** True when the primary pointer cannot hover precisely (touch or pen). */
export function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(COARSE_POINTER_QUERY).matches
  )
}

const MOBILE_MAX_WIDTH_PX = 768
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false
  const ua = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  )
  const isIpadOs = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1
  const coarsePointer = isCoarsePointer()
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window
  const touchPhoneLandscape =
    hasTouch &&
    window.innerWidth <= MOBILE_LANDSCAPE_MAX_WIDTH_PX &&
    window.innerHeight <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX
  const small = window.innerWidth < MOBILE_MAX_WIDTH_PX
  return ua || isIpadOs || coarsePointer || touchPhoneLandscape || small
}

/**
 * Detects mobile/touch devices, including landscape phone viewports in
 * Chrome DevTools touch emulation without activating on full-size touch
 * laptops. Reacts to viewport resize, orientation changes, and DevTools
 * touch-emulation media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile)

  useEffect(() => {
    const update = () => {
      setIsMobile(computeIsMobile())
    }
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia(COARSE_POINTER_QUERY) : null
    mql?.addEventListener?.('change', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      mql?.removeEventListener?.('change', update)
    }
  }, [])

  return isMobile
}
