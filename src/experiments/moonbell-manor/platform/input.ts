import { type RefObject, useEffect, useRef } from 'react'
import { isEditableTarget } from '../../shared/input/touch.ts'

/** Actions that can be triggered by the user. */
export type InputAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'confirm'
  | 'cancel'
  | 'tap'
  | 'act'
  | 'ping'
  | 'dash'

/** Snapshot of the input state at a given frame. */
export interface InputSnapshot {
  actions: Record<InputAction, boolean>
}

const ACTION_KEYS: Record<string, InputAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  Enter: 'confirm',
  ' ': 'act',
  e: 'act',
  E: 'act',
  f: 'ping',
  F: 'ping',
  Shift: 'dash',
  Escape: 'cancel',
}

const PREVENT_DEFAULT_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

function createEmptyActions(): Record<InputAction, boolean> {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    confirm: false,
    cancel: false,
    tap: false,
    act: false,
    ping: false,
    dash: false,
  }
}

/** Creates a fresh, zeroed InputSnapshot for 3D games and mobile overlays. */
export function createInitialInputSnapshot(): InputSnapshot {
  return {
    actions: createEmptyActions(),
  }
}

function maybePreventGameplayKeyDefault(event: KeyboardEvent): void {
  if (!PREVENT_DEFAULT_KEYS.has(event.key)) {
    return
  }
  const hasModal =
    typeof document !== 'undefined' && Boolean(document.querySelector('[data-overlay-container]'))
  if (!hasModal) {
    event.preventDefault()
  }
}

/**
 * Unified input hook for 3D games.
 */
export function useInput(
  containerRef: RefObject<HTMLDivElement | null>,
  options: {
    enabled?: boolean
    externalInputRef?: RefObject<InputSnapshot>
  } = {},
): RefObject<InputSnapshot> {
  const { enabled = true, externalInputRef } = options
  const internalInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const inputRef = externalInputRef ?? internalInputRef

  useEffect(() => {
    if (!enabled) {
      Object.assign(inputRef.current, createInitialInputSnapshot())
      return
    }

    const activePointers = new Set<number>()

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (isEditableTarget(event)) {
        return
      }
      const action = ACTION_KEYS[event.key]
      if (!action) {
        return
      }
      maybePreventGameplayKeyDefault(event)
      inputRef.current.actions[action] = true
      if (event.key === ' ') {
        inputRef.current.actions.confirm = true
      }
    }

    const handleKeyUp = (event: KeyboardEvent): void => {
      const action = ACTION_KEYS[event.key]
      if (!action) {
        return
      }
      inputRef.current.actions[action] = false
      if (event.key === ' ') {
        inputRef.current.actions.confirm = false
      }
    }

    const container = containerRef.current
    const handlePointerDown = (event: PointerEvent): void => {
      activePointers.add(event.pointerId)
      inputRef.current.actions.tap = true
    }

    const handlePointerUp = (event: PointerEvent): void => {
      activePointers.delete(event.pointerId)
      if (activePointers.size === 0) {
        inputRef.current.actions.tap = false
      }
    }

    const handleBlur = (): void => {
      activePointers.clear()
      Object.assign(inputRef.current, createInitialInputSnapshot())
    }

    const handleVisibilityChange = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        handleBlur()
      }
    }

    globalThis.addEventListener('keydown', handleKeyDown)
    globalThis.addEventListener('keyup', handleKeyUp)
    globalThis.addEventListener('blur', handleBlur)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }

    if (container) {
      container.addEventListener('pointerdown', handlePointerDown)
      container.addEventListener('pointerup', handlePointerUp)
      container.addEventListener('pointercancel', handlePointerUp)
    }

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
      globalThis.removeEventListener('keyup', handleKeyUp)
      globalThis.removeEventListener('blur', handleBlur)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }

      if (container) {
        container.removeEventListener('pointerdown', handlePointerDown)
        container.removeEventListener('pointerup', handlePointerUp)
        container.removeEventListener('pointercancel', handlePointerUp)
      }
    }
  }, [containerRef, enabled, inputRef])

  return inputRef
}
