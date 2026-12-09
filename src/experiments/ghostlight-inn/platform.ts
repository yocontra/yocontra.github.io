import { useEffect, useRef, useState } from 'react'

/**
 * Local platform glue for a standalone build.
 *
 * The game was authored for a hosted runtime that supplied run persistence and
 * lifecycle callbacks. Standalone, the same information round-trips through
 * localStorage so a reload resumes the player's unlocked shift and score.
 */

export interface SavedRun {
  readonly level: number
  readonly score: number
}

const STORAGE_KEY = 'contra.io/experiments/ghostlight-inn/run:v1'

/** Horizontal shifts in the campaign. Mirrors `TOTAL_SHIFTS`. */
const MAX_LEVEL = 12

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function normalizeLevel(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_LEVEL, Math.max(1, Math.floor(value)))
    : 1
}

function normalizeScore(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/** Reads the persisted run, or null when the player has never finished a shift. */
export function loadSavedRun(): SavedRun | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const { level, score } = parsed as Record<string, unknown>
    return { level: normalizeLevel(level), score: normalizeScore(score) }
  } catch {
    return null
  }
}

/** Persists the run. A level of 1 with no score is the initial state, not a save. */
export function saveRun(level: number, score: number): void {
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

/** Removes the saved run, e.g. after a campaign victory. */
export function clearSavedRun(): void {
  const store = storage()
  if (!store) return
  try {
    store.removeItem(STORAGE_KEY)
  } catch {
    // Ignore blocked storage.
  }
}

export interface ResumeState {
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

export interface GameProgress {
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
