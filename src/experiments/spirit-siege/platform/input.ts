import { type RefObject, useEffect, useRef } from 'react'

type InputAction = 'left' | 'right' | 'up' | 'down' | 'confirm' | 'cancel'
interface PointerPos {
  nx: number
  ny: number
  clientX: number
  clientY: number
}
export interface InputSnapshot {
  actions: Record<InputAction, boolean>
  pointer: PointerPos & { down: boolean }
  analogMove?: { x: number; y: number }
}

const ACTION_KEYS: Record<string, InputAction> = Object.fromEntries(
  'ArrowLeft,a,A,KeyA:left|ArrowRight,d,D,KeyD:right|ArrowUp,w,W,KeyW:up|ArrowDown,s,S,KeyS:down|Enter, ,Space:confirm|Escape:cancel'
    .split('|')
    .flatMap((row) => {
      const [keys, act] = row.split(':')
      return keys.split(',').map((k) => [k, act])
    }),
) as Record<string, InputAction>

export const createInitialInputSnapshot = (): InputSnapshot => ({
  actions: { left: false, right: false, up: false, down: false, confirm: false, cancel: false },
  pointer: { nx: 0, ny: 0, clientX: 0, clientY: 0, down: false },
  analogMove: { x: 0, y: 0 },
})

function getPointerNDC(event: PointerEvent, container: HTMLElement): PointerPos {
  const rect = container.getBoundingClientRect()
  const [clientX, clientY] = [event.clientX - rect.left, event.clientY - rect.top]
  return {
    nx: (clientX / (rect.width || 1)) * 2 - 1,
    ny: -(clientY / (rect.height || 1)) * 2 + 1,
    clientX,
    clientY,
  }
}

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
    const [activePointers, container] = [new Map<number, PointerPos>(), containerRef.current]
    const setKey = (down: boolean) => (e: KeyboardEvent) => {
      const action = ACTION_KEYS[e.key] ?? ACTION_KEYS[e.code]
      if (action) {
        inputRef.current.actions[action] = down
      }
    }
    const onPointer = (kind: 'down' | 'move' | 'up') => (e: PointerEvent) => {
      if (!container) {
        return
      }
      const pos = getPointerNDC(e, container)
      if (kind === 'up') {
        activePointers.delete(e.pointerId)
        const latest =
          activePointers.size > 0 ? Array.from(activePointers.values()).pop() : undefined
        inputRef.current.pointer = latest ? { ...latest, down: true } : { ...pos, down: false }
        return
      }
      if (kind === 'down' || activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, pos)
      }
      inputRef.current.pointer = { ...pos, down: kind === 'down' || activePointers.size > 0 }
    }
    const onBlur = () => {
      activePointers.clear()
      Object.assign(inputRef.current, createInitialInputSnapshot())
    }
    const onVis = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        onBlur()
      }
    }
    const gEvs: [string, EventListener][] = [
      ['keydown', setKey(true) as EventListener],
      ['keyup', setKey(false) as EventListener],
      ['blur', onBlur],
    ]
    const cEvs: [string, EventListener][] = [
      ['pointerdown', onPointer('down') as EventListener],
      ['pointermove', onPointer('move') as EventListener],
      ['pointerup', onPointer('up') as EventListener],
      ['pointercancel', onPointer('up') as EventListener],
    ]
    for (const [k, fn] of gEvs) {
      globalThis.addEventListener(k, fn)
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis)
    }
    for (const [k, fn] of cEvs) {
      container?.addEventListener(k, fn)
    }
    return () => {
      for (const [k, fn] of gEvs) {
        globalThis.removeEventListener(k, fn)
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis)
      }
      for (const [k, fn] of cEvs) {
        container?.removeEventListener(k, fn)
      }
    }
  }, [containerRef, enabled, inputRef])

  return inputRef
}
