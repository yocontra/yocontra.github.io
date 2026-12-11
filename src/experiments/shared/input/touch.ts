import { type RefObject, useEffect, useState } from 'react'
import { isCoarsePointer } from '../platform/device.ts'

export interface BaseTouchState {
  usingTouch: boolean
}

export const createBaseTouchState = (usingTouch = isCoarsePointer()): BaseTouchState => ({
  usingTouch,
})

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

export function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}

export function isEditableTarget(event: KeyboardEvent): boolean {
  const el = event.target as HTMLElement | null
  return Boolean(
    event.isComposing ||
    event.keyCode === 229 ||
    el?.isContentEditable ||
    el?.closest('input, textarea, select'),
  )
}

export function blurActiveElement(): void {
  globalThis.requestAnimationFrame?.(() => {
    const active = typeof document === 'undefined' ? null : document.activeElement
    if (active instanceof HTMLElement) {
      active.blur()
    }
  })
}

const MODAL_SELECTOR = '[data-game-modal="true"], [data-overlay-container], dialog, [role="dialog"]'

/** Input-following touch-mode detector with modal-safe pointer deferrals. */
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
    const applyTouch = (next: boolean): void => {
      if (!next) {
        onDeactivateTouch?.()
      }
      setShowTouchControls(next)
    }
    const onPointerDown = (e: Event): void => {
      const pe = e as PointerEvent
      const isTouch = pe.pointerType === 'touch' || pe.pointerType === 'pen'
      touch.current.usingTouch = isTouch
      if (!isTouch) {
        onDeactivateTouch?.()
      }
      if ((pe.target as Element | null)?.closest(MODAL_SELECTOR)) {
        clearDeferred()
        deferredTouch = isTouch
        return
      }
      clearDeferred()
      setShowTouchControls(isTouch)
    }
    const flushNow = (): void => {
      if (deferredTouch !== null) {
        const next = deferredTouch
        clearDeferred()
        applyTouch(next)
      }
    }
    const scheduleFlush = (): void => {
      if (deferredTouch !== null) {
        if (flushTimer !== null) {
          globalThis.clearTimeout(flushTimer)
        }
        flushTimer = globalThis.setTimeout(flushNow, 120)
      }
    }
    const onKeyDown = (e: Event): void => {
      const ke = e as KeyboardEvent
      if (
        isEditableTarget(ke) ||
        ke.key === 'Unidentified' ||
        ke.key.startsWith('AudioVolume') ||
        ke.key.startsWith('Media')
      ) {
        return
      }
      clearDeferred()
      touch.current.usingTouch = false
      applyTouch(false)
    }

    const listeners: [string, EventListener, boolean | undefined][] = [
      ['pointerdown', onPointerDown, true],
      ['click', flushNow, false],
      ['pointerup', scheduleFlush, true],
      ['pointercancel', scheduleFlush, true],
      ['blur', flushNow, undefined],
      ['keydown', onKeyDown, true],
    ]
    for (const [ev, fn, cap] of listeners) {
      globalThis.addEventListener(ev, fn, cap)
    }
    return () => {
      clearDeferred()
      for (const [ev, fn, cap] of listeners) {
        globalThis.removeEventListener(ev, fn, cap)
      }
    }
  }, [touch, onDeactivateTouch])

  return showTouchControls
}

export interface TouchResetOptions {
  readonly resetKey?: string
  readonly showTouchControls?: boolean
  readonly isGameMenuOpen?: boolean
}

export function useTouchReset<TTouch extends BaseTouchState>(
  touch: RefObject<TTouch>,
  createReset: (usingTouch: boolean) => TTouch,
  options: TouchResetOptions = {},
): void {
  const signal = `${options.resetKey ?? ''}:${String(options.showTouchControls)}:${String(options.isGameMenuOpen)}`

  useEffect(() => {
    if (signal) {
      touch.current = createReset(touch.current.usingTouch)
    }
  }, [touch, createReset, signal])

  useEffect(() => {
    const reset = (): void => {
      touch.current = createReset(touch.current.usingTouch)
    }
    const onVis = (): void => {
      if (typeof document !== 'undefined' && document.hidden) {
        reset()
      }
    }
    globalThis.addEventListener('blur', reset)
    document?.addEventListener?.('visibilitychange', onVis)
    return () => {
      globalThis.removeEventListener('blur', reset)
      document?.removeEventListener?.('visibilitychange', onVis)
    }
  }, [touch, createReset])
}
