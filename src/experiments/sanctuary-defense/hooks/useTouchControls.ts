import type { MutableRefObject } from 'react'
import { useEffect, useState } from 'react'
import type { TouchState } from '../types'

/** Checks primary pointer coarseness (never gates on maxTouchPoints or viewport width). */
export const isCoarsePointer = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false)

/** Creates a clean initial touch-input state snapshot. */
export const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
})

/**
 * Input-following touch-mode detector:
 * Shows touch affordances on touch/pen pointerdown and hides them immediately on
 * mouse click or non-input keydown while keeping keyboard controls active every frame.
 */
export function useTouchMode(touch: MutableRefObject<TouchState>): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer)

  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer()
    let deferredTouch: boolean | null = null
    let flushTimer = 0

    const clearDeferred = () => {
      deferredTouch = null
      if (flushTimer) {
        window.clearTimeout(flushTimer)
        flushTimer = 0
      }
    }
    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
      })
    }
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen'
      touch.current.usingTouch = isTouch
      if (!isTouch) clearActiveTouches()
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-game-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      )
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer)
          flushTimer = 0
        }
        deferredTouch = isTouch
        return
      }
      clearDeferred()
      setShowTouchControls(isTouch)
    }
    const flushNow = () => {
      if (deferredTouch === null) return
      const next = deferredTouch
      clearDeferred()
      if (!next) clearActiveTouches()
      setShowTouchControls(next)
    }
    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return
      if (flushTimer) window.clearTimeout(flushTimer)
      flushTimer = window.setTimeout(flushNow, 120)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return
      }
      clearDeferred()
      touch.current.usingTouch = false
      clearActiveTouches()
      setShowTouchControls(false)
    }

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('click', flushNow, false)
    window.addEventListener('pointerup', scheduleFallbackFlush, true)
    window.addEventListener('pointercancel', scheduleFallbackFlush, true)
    window.addEventListener('blur', flushNow)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      clearDeferred()
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('click', flushNow, false)
      window.removeEventListener('pointerup', scheduleFallbackFlush, true)
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true)
      window.removeEventListener('blur', flushNow)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [touch])

  return showTouchControls
}

/** Resets touch state cleanly across phase changes, pause toggles, and tab switches. */
export function useTouchReset(
  touch: MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
): void {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch)
  }, [touch, resetKey, isGameMenuOpen])

  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch)
    }
  }, [touch, showTouchControls])

  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch)
    }
    const onVisibility = () => {
      if (document.hidden) reset()
    }
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [touch])
}
