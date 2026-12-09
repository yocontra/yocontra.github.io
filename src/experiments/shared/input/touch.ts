import { type RefObject, useEffect, useState } from 'react'
import { isCoarsePointer } from '../platform/device.ts'

export interface BaseTouchState {
  usingTouch: boolean
}

/** Creates a fresh base touch-mode state snapshot. */
export const createBaseTouchState = (usingTouch = isCoarsePointer()): BaseTouchState => ({
  usingTouch,
})

/** Shapes an analog stick input with dead-zone and exponential response curve. */
export function shapeStick(
  x: number,
  y: number,
  deadZone = 0.14,
  expo = 1.5,
): { x: number; y: number } {
  const r = Math.hypot(x, y)
  if (r <= deadZone) {
    return { x: 0, y: 0 }
  }
  const k = Math.min(1, (r - deadZone) / (1 - deadZone)) ** expo / r
  return { x: x * k, y: y * k }
}

/** Exponentially approaches `target` from `current` over frame step `dt`. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}

/** True when a keyboard event originates inside an editable form field. */
export function isEditableTarget(event: KeyboardEvent): boolean {
  const el = event.target as HTMLElement | null
  if (event.isComposing || event.keyCode === 229) {
    return true
  }
  return Boolean(el?.isContentEditable || el?.closest('input, textarea, select'))
}

/** Blurs the active DOM element on the next animation frame so Space/Enter do not re-trigger buttons. */
export function blurActiveElement(): void {
  if (typeof globalThis.requestAnimationFrame !== 'function') {
    return
  }
  globalThis.requestAnimationFrame(() => {
    const active = typeof document === 'undefined' ? null : document.activeElement
    if (active instanceof HTMLElement) {
      active.blur()
    }
  })
}

const MODAL_TAGS = [
  '[data-game-modal="true"]',
  '[data-overlay-container]',
  'dialog',
  '[role="dialog"]',
]

function isInsideModal(target: EventTarget | null): boolean {
  const el = target as Element | null
  if (!el) {
    return false
  }
  for (const sel of MODAL_TAGS) {
    if (el.closest(sel)) {
      return true
    }
  }
  return false
}

function isIgnoredSystemKey(event: KeyboardEvent): boolean {
  return (
    event.key === 'Unidentified' ||
    event.key.startsWith('AudioVolume') ||
    event.key.startsWith('Media')
  )
}

/**
 * Input-following touch-mode detector:
 * Shows touch affordances on touch/pen pointerdown and hides them immediately on
 * mouse click or non-input keydown while keeping keyboard controls active every frame.
 */
export function useTouchMode<TTouch extends BaseTouchState>(
  touch: RefObject<TTouch>,
  onDeactivateTouch?: () => void,
): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer)

  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer()
    let deferredTouch: boolean | null = null
    let flushTimer: ReturnType<typeof setTimeout> | null = null

    const clearDeferred = (): void => {
      deferredTouch = null
      if (flushTimer !== null) {
        globalThis.clearTimeout(flushTimer)
        flushTimer = null
      }
    }

    const onPointerDown = (e: PointerEvent): void => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen'
      touch.current.usingTouch = isTouch
      if (!isTouch) {
        onDeactivateTouch?.()
      }
      if (isInsideModal(e.target)) {
        if (flushTimer !== null) {
          globalThis.clearTimeout(flushTimer)
          flushTimer = null
        }
        deferredTouch = isTouch
        return
      }
      clearDeferred()
      setShowTouchControls(isTouch)
    }

    const flushNow = (): void => {
      if (deferredTouch === null) {
        return
      }
      const next = deferredTouch
      clearDeferred()
      if (!next) {
        onDeactivateTouch?.()
      }
      setShowTouchControls(next)
    }

    const scheduleFallbackFlush = (): void => {
      if (deferredTouch === null) {
        return
      }
      if (flushTimer !== null) {
        globalThis.clearTimeout(flushTimer)
      }
      flushTimer = globalThis.setTimeout(flushNow, 120)
    }

    const onKeyDown = (e: KeyboardEvent): void => {
      if (isEditableTarget(e) || isIgnoredSystemKey(e)) {
        return
      }
      clearDeferred()
      touch.current.usingTouch = false
      onDeactivateTouch?.()
      setShowTouchControls(false)
    }

    globalThis.addEventListener('pointerdown', onPointerDown, true)
    globalThis.addEventListener('click', flushNow, false)
    globalThis.addEventListener('pointerup', scheduleFallbackFlush, true)
    globalThis.addEventListener('pointercancel', scheduleFallbackFlush, true)
    globalThis.addEventListener('blur', flushNow)
    globalThis.addEventListener('keydown', onKeyDown, true)
    return () => {
      clearDeferred()
      globalThis.removeEventListener('pointerdown', onPointerDown, true)
      globalThis.removeEventListener('click', flushNow, false)
      globalThis.removeEventListener('pointerup', scheduleFallbackFlush, true)
      globalThis.removeEventListener('pointercancel', scheduleFallbackFlush, true)
      globalThis.removeEventListener('blur', flushNow)
      globalThis.removeEventListener('keydown', onKeyDown, true)
    }
  }, [touch, onDeactivateTouch])

  return showTouchControls
}

export interface TouchResetOptions {
  readonly resetKey?: string
  readonly showTouchControls?: boolean
  readonly isGameMenuOpen?: boolean
}

/** Resets touch state cleanly across phase changes, pause toggles, and tab switches. */
export function useTouchReset<TTouch extends BaseTouchState>(
  touch: RefObject<TTouch>,
  createReset: (usingTouch: boolean) => TTouch,
  options: TouchResetOptions = {},
): void {
  const { resetKey, showTouchControls, isGameMenuOpen } = options
  const signal = `${resetKey ?? ''}:${String(showTouchControls)}:${String(isGameMenuOpen)}`

  useEffect(() => {
    if (signal) {
      touch.current = createReset(touch.current.usingTouch)
    }
  }, [touch, createReset, signal])

  useEffect(() => {
    const reset = (): void => {
      touch.current = createReset(touch.current.usingTouch)
    }
    const onVisibility = (): void => {
      if (typeof document !== 'undefined' && document.hidden) {
        reset()
      }
    }
    globalThis.addEventListener('blur', reset)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }
    return () => {
      globalThis.removeEventListener('blur', reset)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
  }, [touch, createReset])
}
