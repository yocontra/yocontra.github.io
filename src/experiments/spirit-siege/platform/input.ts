import { type RefObject, useEffect, useRef } from 'react'
import { isEditableTarget } from '../../shared/input/touch.ts'

export type ControlMode = 'keyboard' | 'mouse' | 'gamepad'

export type InputAction = 'left' | 'right' | 'up' | 'down' | 'confirm' | 'cancel'

export type InputPulse =
  | InputAction
  | 'shock'
  | 'boost'
  | 'wave'
  | 'speed'
  | 'prevTower'
  | 'nextTower'

export interface PointerPos {
  nx: number
  ny: number
  clientX: number
  clientY: number
}

export interface InputSnapshot {
  actions: Record<InputAction, boolean>
  pulses: Partial<Record<InputPulse, boolean>>
  pointer: PointerPos & { down: boolean }
  analogMove: { x: number; y: number }
  /** The arrow keys or D-pad directions held now, the last pressed first. They move the map cursor. */
  arrows: ArrowKey[]
  /** How often Enter or the gamepad's A asked to act at the map cursor. */
  acts: number
}

export const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const
export type ArrowKey = (typeof ARROW_KEYS)[number]
const arrowKey = (key: string) => ARROW_KEYS.find((arrow) => arrow === key)

export interface UseInputOptions {
  onMode?: (mode: ControlMode) => void
  onPulse?: (pulse: InputPulse) => void
  enabled?: boolean
  externalInputRef?: RefObject<InputSnapshot>
}

const ACTION_KEYS: Record<string, InputAction> = Object.fromEntries(
  'a,A,KeyA:left|d,D,KeyD:right|w,W,KeyW:up|s,S,KeyS:down| ,Space:confirm|Escape:cancel'
    .split('|')
    .flatMap((row) => {
      const [keys, act] = row.split(':')
      return (keys ?? '').split(',').map((k) => [k, act])
    }),
) as Record<string, InputAction>

const PREVENT_DEFAULT_KEYS = new Set([' '])

export const createInitialInputSnapshot = (): InputSnapshot => ({
  actions: { left: false, right: false, up: false, down: false, confirm: false, cancel: false },
  pulses: {},
  pointer: { nx: 0, ny: 0, clientX: 0, clientY: 0, down: false },
  analogMove: { x: 0, y: 0 },
  arrows: [],
  acts: 0,
})

// Preserve clicks and quick key presses even if down and up occur between simulation frames.
export function consumeInput(input: InputSnapshot): InputSnapshot {
  const { pulses } = input
  if (Object.keys(pulses).length === 0) {
    return input
  }
  input.pulses = {}
  const actions = { ...input.actions }
  for (const key of ['left', 'right', 'up', 'down', 'confirm', 'cancel'] as const) {
    const value = pulses[key]
    if (value !== undefined) {
      actions[key] = value
    }
  }
  return { ...input, pulses, actions }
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
  return {
    x,
    y,
    arrow,
    dpad: [12, 13, 14, 15].some(down),
    accept: down(0),
    back: down(1),
    wave: down(7),
    shock: down(2),
    boost: down(3),
    prevTower: down(4),
    nextTower: down(5),
    speed: down(8),
    pause: down(9),
  }
}

type ControllerState = ReturnType<typeof controllerState>

const CONTROLLER_PULSE_MAP: readonly [
  keyof Pick<ControllerState, 'wave' | 'shock' | 'boost' | 'prevTower' | 'nextTower' | 'speed'>,
  InputPulse,
][] = [
  ['wave', 'wave'],
  ['shock', 'shock'],
  ['boost', 'boost'],
  ['prevTower', 'prevTower'],
  ['nextTower', 'nextTower'],
  ['speed', 'speed'],
]

function isAnyControllerInputActive(s: ControllerState): boolean {
  return Boolean(
    s.x ||
    s.y ||
    s.accept ||
    s.back ||
    s.shock ||
    s.boost ||
    s.prevTower ||
    s.nextTower ||
    s.speed ||
    s.pause,
  )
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
  } else if (back) {
    globalThis.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    globalThis.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
  }
}

function emitPulse(input: InputSnapshot, pulse: InputPulse, onPulse?: (pulse: InputPulse) => void) {
  input.pulses[pulse] = true
  onPulse?.(pulse)
}

function route(ctx: {
  input: InputSnapshot
  next: ControllerState
  previous: ControllerState | undefined
  playing: boolean
  onPulse?: (pulse: InputPulse) => void
}) {
  const { input, next, previous, playing, onPulse } = ctx
  const accept = next.accept && !previous?.accept
  const back = next.back && !previous?.back
  const pause = next.pause && !previous?.pause

  if (!playing) {
    stepMenu(next, previous, back || pause, accept)
    return
  }

  // The stick moves the camera. The D-pad moves the map cursor.
  const pan = next.dpad ? { x: 0, y: 0 } : { x: next.x, y: next.y }
  if (pan.x || pan.y || previous?.x || previous?.y) {
    input.analogMove = pan
    input.actions.left = pan.x < 0
    input.actions.right = pan.x > 0
    input.actions.up = pan.y < 0
    input.actions.down = pan.y > 0
  }
  if (next.dpad || previous?.dpad) {
    const arrow = next.dpad ? arrowKey(next.arrow) : undefined
    input.arrows = arrow ? [arrow] : []
  }
  if (accept) {
    input.acts += 1
  }
  if (back || pause) {
    emitPulse(input, 'cancel', onPulse)
  }
  for (const [key, pulse] of CONTROLLER_PULSE_MAP) {
    if (next[key] && !previous?.[key]) {
      emitPulse(input, pulse, onPulse)
    }
  }
}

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

function isKeyboardModeEvent(event: KeyboardEvent): boolean {
  return (
    event.isTrusted &&
    !isEditableTarget(event) &&
    event.key !== 'Unidentified' &&
    !event.key.startsWith('AudioVolume') &&
    !event.key.startsWith('Media')
  )
}

function keyBlocked(event: KeyboardEvent, enabled: boolean, action: InputAction): boolean {
  return isEditableTarget(event) || event.defaultPrevented || (!enabled && action !== 'cancel')
}

function useControllers(
  inputRef: RefObject<InputSnapshot>,
  enabled: boolean,
  onMode?: (mode: ControlMode) => void,
  onPulse?: (pulse: InputPulse) => void,
) {
  const activeRef = useRef(enabled)
  activeRef.current = enabled
  const onModeRef = useRef(onMode)
  onModeRef.current = onMode
  const onPulseRef = useRef(onPulse)
  onPulseRef.current = onPulse

  // Keep controller edges across title, gameplay and pause transitions.
  useEffect(() => {
    let previous: ControllerState | undefined
    let frame = 0
    let neutral = false
    let focused = true
    const input = inputRef.current

    function clear() {
      if (previous) {
        input.analogMove = { x: 0, y: 0 }
        input.actions.left = false
        input.actions.right = false
        input.actions.up = false
        input.actions.down = false
        input.arrows = []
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
        neutral = isAnyControllerInputActive(next)
        return
      }
      if (isAnyControllerInputActive(next)) {
        onModeRef.current?.('gamepad')
      }
      route({
        input,
        next,
        previous,
        playing: activeRef.current,
        ...(onPulseRef.current ? { onPulse: onPulseRef.current } : {}),
      })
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
  }, [inputRef])
}

/** The arrows and Enter drive the map cursor. Whether `event` was one of them. */
function cursorKey(event: KeyboardEvent, input: InputSnapshot, enabled: boolean): boolean {
  const arrow = arrowKey(event.key)
  if (!arrow && event.key !== 'Enter') {
    return false
  }
  const pressed = event.type === 'keydown'
  const mine = enabled && !event.defaultPrevented && !isEditableTarget(event)
  if (!arrow) {
    // A focused button keeps its own Enter.
    if (pressed && mine && !event.repeat && !(event.target instanceof HTMLButtonElement)) {
      input.acts += 1
    }
    return true
  }
  const others = input.arrows.filter((key) => key !== arrow)
  if (!pressed) {
    input.arrows = others
  } else if (mine) {
    event.preventDefault()
    input.arrows = [arrow, ...others]
  }
  return true
}

function createKeyHandler(ctx: {
  input: InputSnapshot
  held: Map<string, InputAction>
  enabled: boolean
  onKeyboardMode: () => void
}) {
  const { input, held, enabled, onKeyboardMode } = ctx
  return (event: KeyboardEvent) => {
    const pressed = event.type === 'keydown'
    if (pressed && isKeyboardModeEvent(event)) {
      onKeyboardMode()
    }
    if (cursorKey(event, input, enabled)) {
      return
    }
    const id = event.code || event.key
    const action = held.get(id) ?? ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code]
    if (!action) {
      return
    }
    if (!pressed) {
      held.delete(id)
      input.actions[action] = Array.from(held.values()).includes(action)
      return
    }
    if (keyBlocked(event, enabled, action)) {
      return
    }
    if (PREVENT_DEFAULT_KEYS.has(event.key) && enabled) {
      event.preventDefault()
    }
    if (event.repeat) {
      return
    }
    held.set(id, action)
    input.pulses[action] = true
    input.actions[action] = true
  }
}

export function useInput(
  containerRef: RefObject<HTMLDivElement | null>,
  options: UseInputOptions = {},
): RefObject<InputSnapshot> {
  const { onMode, onPulse, enabled = true, externalInputRef } = options
  const internalInputRef = useRef<InputSnapshot>(createInitialInputSnapshot())
  const inputRef = externalInputRef ?? internalInputRef
  const onModeRef = useRef(onMode)
  onModeRef.current = onMode

  useEffect(() => {
    const container = containerRef.current
    const input = inputRef.current
    const activePointers = new Map<number, PointerPos>()
    const held = new Map<string, InputAction>()

    const reset = () => {
      activePointers.clear()
      held.clear()
      Object.assign(input, createInitialInputSnapshot())
    }
    reset()

    const onKey = createKeyHandler({
      input,
      held,
      enabled,
      onKeyboardMode: () => onModeRef.current?.('keyboard'),
    })

    const onGlobalPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.isTrusted) {
        onModeRef.current?.('mouse')
      }
    }

    const onPointer = (kind: 'down' | 'move' | 'up') => (e: PointerEvent) => {
      if (!(enabled && container)) {
        return
      }
      const pos = getPointerNDC(e, container)
      if (kind === 'up') {
        activePointers.delete(e.pointerId)
        const latest =
          activePointers.size > 0 ? Array.from(activePointers.values()).pop() : undefined
        input.pointer = latest ? { ...latest, down: true } : { ...pos, down: false }
        return
      }
      if (kind === 'down' || activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, pos)
      }
      input.pointer = { ...pos, down: kind === 'down' || activePointers.size > 0 }
    }

    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        reset()
      }
    }

    const gEvs: [string, EventListener][] = [
      ['keydown', onKey as EventListener],
      ['keyup', onKey as EventListener],
      ['pointerdown', onGlobalPointerDown as EventListener],
      ['blur', reset],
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
      document.addEventListener('visibilitychange', onVisibility)
    }
    for (const [k, fn] of cEvs) {
      container?.addEventListener(k, fn)
    }
    return () => {
      reset()
      for (const [k, fn] of gEvs) {
        globalThis.removeEventListener(k, fn)
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
      for (const [k, fn] of cEvs) {
        container?.removeEventListener(k, fn)
      }
    }
  }, [containerRef, enabled, inputRef])

  useControllers(inputRef, enabled, onMode, onPulse)
  return inputRef
}
