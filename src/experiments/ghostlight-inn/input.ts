import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react'

/** Actions that can be triggered by the user. */
type InputAction =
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

/**
 * Unified input hook for 3D games.
 */
export function useInput(
  containerRef: RefObject<HTMLDivElement | null>,
  options: {
    enabled?: boolean
    externalInputRef?: MutableRefObject<InputSnapshot>
  } = {},
): MutableRefObject<InputSnapshot> {
  const { enabled = true, externalInputRef } = options
  const internalInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const inputRef = externalInputRef ?? internalInputRef

  useEffect(() => {
    if (!enabled) {
      Object.assign(inputRef.current, createInitialInputSnapshot())
      return
    }

    const activePointers = new Set<number>()

    const handleKeyDown = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null
      if (event.isComposing || el?.isContentEditable || el?.closest?.('input, textarea, select')) {
        return
      }
      const action = ACTION_KEYS[event.key]
      if (!action) return
      const isArrowOrSpace =
        event.key === ' ' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      if (isArrowOrSpace) {
        const hasModal = Boolean(document.querySelector('[data-overlay-container]'))
        if (!hasModal) {
          event.preventDefault()
        }
      }
      inputRef.current.actions[action] = true
      if (event.key === ' ') {
        inputRef.current.actions.confirm = true
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key]
      if (!action) return
      inputRef.current.actions[action] = false
      if (event.key === ' ') {
        inputRef.current.actions.confirm = false
      }
    }

    const container = containerRef.current
    const handlePointerDown = (event: PointerEvent) => {
      activePointers.add(event.pointerId)
      inputRef.current.actions.tap = true
    }

    const handlePointerUp = (event: PointerEvent) => {
      activePointers.delete(event.pointerId)
      if (activePointers.size === 0) {
        inputRef.current.actions.tap = false
      }
    }

    const handleBlur = () => {
      activePointers.clear()
      Object.assign(inputRef.current, createInitialInputSnapshot())
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    if (container) {
      container.addEventListener('pointerdown', handlePointerDown)
      container.addEventListener('pointerup', handlePointerUp)
      container.addEventListener('pointercancel', handlePointerUp)
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      if (container) {
        container.removeEventListener('pointerdown', handlePointerDown)
        container.removeEventListener('pointerup', handlePointerUp)
        container.removeEventListener('pointercancel', handlePointerUp)
      }
    }
  }, [containerRef, enabled, inputRef])

  return inputRef
}
