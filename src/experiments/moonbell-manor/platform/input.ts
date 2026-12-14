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
  x: number
  y: number
  pulses: Partial<Record<InputAction, boolean>>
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
  x: 0,
  y: 0,
  pulses: {},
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

// Preserve clicks and quick key presses even if down and up occur between simulation frames.
export function consumeInput(input: InputSnapshot): InputSnapshot {
  const { pulses } = input
  if (Object.keys(pulses).length === 0) {
    return input
  }
  input.pulses = {}
  return { ...input, actions: { ...input.actions, ...pulses } }
}

export function direction(x: number, y: number, dead: number, reach: number) {
  const magnitude = Math.hypot(x, y)
  if (magnitude <= dead) {
    return { x: 0, y: 0 }
  }
  const scale = Math.min(1, (magnitude - dead) / (reach - dead)) / magnitude
  return { x: x * scale, y: y * scale }
}

export function controllerState(pad: {
  axes: readonly number[]
  buttons: readonly Pick<GamepadButton, 'pressed'>[]
}) {
  const down = (n: number) => Boolean(pad.buttons[n]?.pressed)
  const stick = direction(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.2, 1)
  const x = Number(down(15)) - Number(down(14)) || stick.x
  const y = Number(down(13)) - Number(down(12)) || stick.y
  let arrow = ''
  if (Math.max(Math.abs(x), Math.abs(y)) >= 0.5) {
    if (Math.abs(x) > Math.abs(y)) {
      arrow = x > 0 ? 'ArrowRight' : 'ArrowLeft'
    } else {
      arrow = y > 0 ? 'ArrowDown' : 'ArrowUp'
    }
  }
  return { x, y, arrow, accept: down(0), back: down(1), bell: down(2), pause: down(9) }
}

function navigate(menu: Element, key: string) {
  if (key === 'Enter') {
    const active = document.activeElement
    const button =
      active instanceof HTMLButtonElement && menu.contains(active)
        ? active
        : menu.querySelector<HTMLButtonElement>('[data-testid="start-button"],button:enabled')
    button?.click()
  } else {
    menu.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    menu.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
  }
}

type ControllerState = ReturnType<typeof controllerState>
function route(
  input: InputSnapshot,
  next: ControllerState,
  previous: ControllerState | undefined,
  playing: boolean,
) {
  const accept = next.accept && !previous?.accept
  const back = next.back && !previous?.back
  const pause = next.pause && !previous?.pause
  if (playing) {
    if (next.x || next.y || previous?.x || previous?.y) {
      input.x = next.x
      input.y = next.y
    }
    if (next.bell !== Boolean(previous?.bell)) {
      input.actions.ping = next.bell
    }
    if (accept) {
      input.pulses.tap = true
    }
    if (back) {
      input.pulses.dash = true
    }
    if (pause) {
      input.pulses.cancel = true
    }
  } else {
    stepMenu(next, previous, back || pause, accept)
  }
}
function stepMenu(
  next: ControllerState,
  previous: ControllerState | undefined,
  back: boolean,
  accept: boolean,
) {
  const menus = Array.from(document.querySelectorAll('[data-overlay-container]'))
  const menu = menus.at(-1)
  if (menu) {
    if (back) {
      navigate(menu, 'Escape')
    } else if (accept) {
      navigate(menu, 'Enter')
    } else if (next.arrow && next.arrow !== previous?.arrow) {
      navigate(menu, next.arrow)
    }
  }
}

export type ControlMode = 'keyboard' | 'mouse' | 'gamepad'
export function useInput(
  containerRef: RefObject<HTMLDivElement | null>,
  options: {
    onMode: (mode: ControlMode) => void
    enabled?: boolean
    externalInputRef?: RefObject<InputSnapshot>
  },
): RefObject<InputSnapshot> {
  const { onMode, enabled = true, externalInputRef } = options
  const internalInputRef = useRef(createInitialInputSnapshot())
  const inputRef = externalInputRef ?? internalInputRef

  useEffect(() => {
    const el = containerRef.current
    if (!el) {
      return
    }
    let drag: { id: number; x: number; y: number; moved: boolean } | undefined
    const input = inputRef.current
    const held = new Map<string, InputAction>()
    const reset = () => {
      drag = undefined
      held.clear()
      Object.assign(input, createInitialInputSnapshot())
    }
    const key = (event: KeyboardEvent) => {
      const pressed = event.type === 'keydown'
      const id = event.code || event.key
      const action = held.get(id) ?? ACTION_KEYS[event.key]
      if (!action) {
        return
      }
      if (pressed) {
        if (keyBlocked(event, enabled, action)) {
          return
        }
        if (PREVENT_DEFAULT_KEYS.has(event.key)) {
          event.preventDefault()
        }
        if (event.repeat) {
          return
        }
        if (event.isTrusted) {
          onMode('keyboard')
        }
        held.set(id, action)
        input.pulses[action] = true
      } else {
        held.delete(id)
      }
      input.actions[action] = [...held.values()].includes(action)
    }
    const context = (e: MouseEvent) => {
      if (enabled) {
        e.preventDefault()
      }
    }
    const down = (e: PointerEvent) => {
      if (!enabled || e.pointerType !== 'mouse') {
        return
      }
      onMode('mouse')
      if (e.button === 2) {
        input.pulses.dash = true
      }
      if (e.button === 1) {
        e.preventDefault()
        input.pulses.ping = true
      }
      if (e.button !== 0) {
        return
      }
      el.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
    }
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) {
        return
      }
      const { x, y } = direction(e.clientX - drag.x, e.clientY - drag.y, 6, 55)
      if (x || y) {
        drag.moved = true
      }
      input.x = x
      input.y = y
    }
    const up = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) {
        return
      }
      if (e.type === 'pointerup' && !drag.moved) {
        input.pulses.tap = true
      }
      drag = undefined
      input.x = 0
      input.y = 0
    }
    const visibility = () => {
      if (document.hidden) {
        reset()
      }
    }
    globalThis.addEventListener('keydown', key)
    globalThis.addEventListener('keyup', key)
    globalThis.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', visibility)
    el.addEventListener('contextmenu', context)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('lostpointercapture', up)
    return () => {
      reset()
      globalThis.removeEventListener('keydown', key)
      globalThis.removeEventListener('keyup', key)
      globalThis.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', visibility)
      el.removeEventListener('contextmenu', context)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('lostpointercapture', up)
    }
  }, [containerRef, enabled, inputRef, onMode])

  useControllers(inputRef, enabled, onMode)
  return inputRef
}

function useControllers(
  inputRef: RefObject<InputSnapshot>,
  enabled: boolean,
  onMode: (mode: ControlMode) => void,
) {
  const active = useRef(enabled)
  active.current = enabled
  // Keep controller edges across title, gameplay and pause transitions.
  useEffect(() => {
    let previous: ReturnType<typeof controllerState> | undefined
    let frame = 0
    let neutral = false
    let focused = true
    const input = inputRef.current
    function clear() {
      if (previous) {
        input.x = 0
        input.y = 0
        input.actions.ping = false
      }
      previous = undefined
    }
    function poll() {
      frame = 0
      let pad: Gamepad | undefined
      try {
        pad = Array.from(navigator.getGamepads?.() ?? []).find((p): p is Gamepad =>
          Boolean(p?.connected),
        )
      } catch {
        return
      }
      if (!pad) {
        clear()
        return
      }
      frame = requestAnimationFrame(poll)
      if (!focused || document.hidden) {
        return
      }
      const next = controllerState(pad)
      if (neutral) {
        neutral = Boolean(next.x || next.y || next.accept || next.back || next.bell || next.pause)
        return
      }
      if (next.x || next.y || next.accept || next.back || next.pause || next.bell) {
        onMode('gamepad')
      }
      route(input, next, previous, active.current)
      previous = next
    }
    const connect = () => {
      if (!frame) {
        poll()
      }
    }
    const blur = () => {
      focused = false
      neutral = true
      clear()
    }
    const focus = () => {
      focused = true
    }
    const visibility = () => (document.hidden ? blur() : focus())
    globalThis.addEventListener('gamepadconnected', connect)
    globalThis.addEventListener('gamepaddisconnected', clear)
    globalThis.addEventListener('blur', blur)
    globalThis.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visibility)
    connect()
    return () => {
      cancelAnimationFrame(frame)
      globalThis.removeEventListener('gamepadconnected', connect)
      globalThis.removeEventListener('gamepaddisconnected', clear)
      globalThis.removeEventListener('blur', blur)
      globalThis.removeEventListener('focus', focus)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [inputRef, onMode])
}

function keyBlocked(event: KeyboardEvent, enabled: boolean, action: InputAction) {
  return isEditableTarget(event) || event.defaultPrevented || (!enabled && action !== 'cancel')
}
