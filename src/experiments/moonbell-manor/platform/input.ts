import { type RefObject, useEffect, useRef } from 'react'
import { isEditableTarget } from '../../shared/input/touch.ts'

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

export interface InputSnapshot {
  actions: Record<InputAction, boolean>
}

const ACTION_KEYS: Record<string, InputAction> = {}
for (const [action, keys] of [
  ['left', ['ArrowLeft', 'a', 'A']],
  ['right', ['ArrowRight', 'd', 'D']],
  ['up', ['ArrowUp', 'w', 'W']],
  ['down', ['ArrowDown', 's', 'S']],
  ['confirm', ['Enter']],
  ['act', [' ', 'e', 'E']],
  ['ping', ['f', 'F']],
  ['dash', ['Shift']],
  ['cancel', ['Escape']],
] as const) {
  for (const k of keys) {
    ACTION_KEYS[k] = action
  }
}
const PREVENT_DEFAULT_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

export const createInitialInputSnapshot = (): InputSnapshot => ({
  actions: {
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
  },
})

/** Unified input hook for 3D games. */
export function useInput(
  containerRef: RefObject<HTMLDivElement | null>,
  options: { enabled?: boolean; externalInputRef?: RefObject<InputSnapshot> } = {},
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
    const doc = typeof document === 'undefined' ? null : document
    const setKey = (event: KeyboardEvent, pressed: boolean): void => {
      if (pressed && isEditableTarget(event)) {
        return
      }
      const action = ACTION_KEYS[event.key]
      if (!action) {
        return
      }
      if (
        pressed &&
        PREVENT_DEFAULT_KEYS.has(event.key) &&
        !doc?.querySelector('[data-overlay-container]')
      ) {
        event.preventDefault()
      }
      inputRef.current.actions[action] = pressed
      if (event.key === ' ') {
        inputRef.current.actions.confirm = pressed
      }
    }
    const onBlur = () => {
      activePointers.clear()
      Object.assign(inputRef.current, createInitialInputSnapshot())
    }
    const onPointerDown = (e: Event) => {
      activePointers.add((e as PointerEvent).pointerId)
      inputRef.current.actions.tap = true
    }
    const onPointerUp = (e: Event) => {
      activePointers.delete((e as PointerEvent).pointerId)
      if (activePointers.size === 0) {
        inputRef.current.actions.tap = false
      }
    }
    const bindings: readonly [EventTarget | null | undefined, string, EventListener][] = [
      [globalThis, 'keydown', (e) => setKey(e as KeyboardEvent, true)],
      [globalThis, 'keyup', (e) => setKey(e as KeyboardEvent, false)],
      [globalThis, 'blur', onBlur],
      [doc, 'visibilitychange', () => doc?.visibilityState === 'hidden' && onBlur()],
      [containerRef.current, 'pointerdown', onPointerDown],
      [containerRef.current, 'pointerup', onPointerUp],
      [containerRef.current, 'pointercancel', onPointerUp],
    ]
    for (const [t, ev, fn] of bindings) {
      t?.addEventListener(ev, fn)
    }
    return () => {
      for (const [t, ev, fn] of bindings) {
        t?.removeEventListener(ev, fn)
      }
    }
  }, [containerRef, enabled, inputRef])

  return inputRef
}
