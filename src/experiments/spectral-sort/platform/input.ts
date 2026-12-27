import { type RefObject, useEffect } from 'react'
import { sound } from './audio.ts'
import { director } from './director.ts'
import { focusFirst, moveFocus, pressFocused } from './focus.ts'
import { haptics } from './haptics.ts'
import { saveStore } from './save.ts'

const RIGHT = 2
const STICK = 0.6

/** Aim with the mouse, or touch, drag and let go. Two fingers or the wheel zoom. */
export function useAim(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = box.current
    if (!el) {
      return
    }
    let finger = -1
    let onLantern = false
    const touches = new Map<number, [number, number]>()
    let pinching = false // from the second finger until all fingers are up
    const at = (e: PointerEvent): [number, number] => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const down = (e: PointerEvent) => {
      if (e.button === RIGHT) {
        director.swap()
        return
      }
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, at(e))
        if (touches.size > 1) {
          pinching = true
          finger = -1 // no shot
        }
      }
      if (pinching || finger !== -1 || e.button !== 0) {
        return
      }
      finger = e.pointerId
      onLantern = director.onLantern(...at(e))
      if (!onLantern) {
        director.aimAt(...at(e))
      }
      // The finger keeps the aim when it leaves the canvas.
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        // The pointer can be gone already.
      }
    }
    const move = (e: PointerEvent) => {
      const from = touches.get(e.pointerId)
      if (from) {
        const to = at(e)
        const other = [...touches].find(([id]) => id !== e.pointerId)?.[1]
        if (pinching && other) {
          const span = Math.hypot(to[0] - other[0], to[1] - other[1])
          const before = Math.hypot(from[0] - other[0], from[1] - other[1])
          director.pinch(
            (to[0] + other[0]) / 2,
            (to[1] + other[1]) / 2,
            span / Math.max(24, before),
            (to[0] - from[0]) / 2,
            (to[1] - from[1]) / 2,
          )
        }
        touches.set(e.pointerId, to)
      }
      if (pinching) {
        return
      }
      if (e.pointerId === finger ? !onLantern : e.pointerType === 'mouse' && finger === -1) {
        director.aimAt(...at(e))
      } else if (e.pointerId === finger && !director.onLantern(...at(e))) {
        onLantern = false
      }
    }
    const lift = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      pinching &&= touches.size > 0
    }
    const up = (e: PointerEvent) => {
      lift(e)
      if (e.pointerId !== finger) {
        return
      }
      finger = -1
      if (onLantern) {
        director.swap()
      } else {
        director.aimAt(...at(e))
        director.shoot()
      }
    }
    const cancel = (e: PointerEvent) => {
      lift(e)
      if (e.pointerId === finger) {
        finger = -1
      }
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const by = Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 24 : 1)))
      const r = el.getBoundingClientRect()
      director.pinch(
        e.clientX - r.left,
        e.clientY - r.top,
        Math.exp(-by * (e.ctrlKey ? 0.01 : 0.003)),
      )
    }
    const noMenu = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('contextmenu', noMenu)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('contextmenu', noMenu)
    }
  }, [box])
}

let quiet: readonly [number, number] = [7, 9]

function mute(): void {
  saveStore.update((s) => {
    const { music, sound: effects } = s.settings
    const on = music + effects > 0
    if (on) {
      quiet = [music, effects]
    }
    const [m, e] = on ? [0, 0] : quiet
    return { ...s, settings: { ...s.settings, music: m, sound: e } }
  })
}

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'press'
  | 'back'
  | 'swap'
  | 'bell'
  | 'mute'
  | 'again'

export const KEYS: Readonly<Record<string, Action>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'press',
  Enter: 'press',
  NumpadEnter: 'press',
  Escape: 'back',
  Backspace: 'back',
  KeyP: 'back',
  ShiftLeft: 'swap',
  KeyX: 'swap',
  KeyB: 'bell',
  KeyM: 'mute',
  KeyR: 'again',
}

/** Runs an action from a key, a remote or a gamepad. */
export function act(root: ParentNode, a: Action): void {
  if (a === 'mute') {
    mute()
  } else if (a === 'back') {
    director.back()
  } else if (director.playing) {
    playAction(a)
  } else if (a === 'press') {
    pressFocused(root)
  } else {
    const dx = Number(a === 'right') - Number(a === 'left')
    const dy = Number(a === 'down') - Number(a === 'up')
    if (dx + dy === 0) {
      return
    }
    if (moveFocus(root, dx, dy)) {
      sound.play('click', 0.4)
      haptics.buzz('tick')
    } else if (dx !== 0 && director.snapshot().screen === 'rooms') {
      director.turnPage(dx)
    }
  }
}

const STEER: ReadonlySet<Action> = new Set<Action>(['left', 'right', 'up', 'down'])

function turnTo(a: Action | undefined): void {
  director.turn(Number(a === 'right') - Number(a === 'left'))
}

function playAction(a: Action): void {
  if (a === 'left' || a === 'right') {
    turnTo(a)
  } else if (a === 'press') {
    director.shoot()
  } else if (a === 'swap' || a === 'down') {
    director.swap()
  } else if (a === 'bell' || a === 'up') {
    director.arm()
  } else if (a === 'again') {
    director.again()
  }
}

// Buttons of a standard gamepad.
export const PAD: readonly (readonly [number, Action])[] = [
  [0, 'press'],
  [7, 'press'],
  [1, 'back'],
  [9, 'back'],
  [2, 'swap'],
  [4, 'swap'],
  [3, 'bell'],
  [5, 'bell'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
]

/** Keys, TV remotes and gamepads for all screens. */
export function useControls(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = root.current
    if (!el) {
      return
    }
    const sides = new Set<Action>() // the turn keys that are down
    const down = (e: KeyboardEvent) => {
      const a = KEYS[e.code] ?? KEYS[e.key]
      if (!a || e.metaKey || e.ctrlKey || e.altKey) {
        return
      }
      const slider = e.target instanceof HTMLInputElement && (a === 'left' || a === 'right')
      if (slider) {
        return
      }
      e.preventDefault()
      // A key that stays down moves the focus on and on. It does nothing else again.
      if (e.repeat && (director.playing || !STEER.has(a))) {
        return
      }
      el.dataset.keys = ''
      if (a === 'left' || a === 'right') {
        sides.add(a)
      }
      act(el, a)
    }
    const up = (e: KeyboardEvent) => {
      const a = KEYS[e.code] ?? KEYS[e.key]
      if ((a === 'left' || a === 'right') && sides.delete(a)) {
        turnTo([...sides].at(-1))
      }
    }
    const away = () => {
      sides.clear()
      director.turn(0)
    }
    const pointer = () => {
      delete el.dataset.keys
    }
    globalThis.addEventListener('keydown', down)
    globalThis.addEventListener('keyup', up)
    globalThis.addEventListener('blur', away)
    globalThis.addEventListener('pointerdown', pointer)
    const stop = pollGamepads(el)
    return () => {
      globalThis.removeEventListener('keydown', down)
      globalThis.removeEventListener('keyup', up)
      globalThis.removeEventListener('blur', away)
      globalThis.removeEventListener('pointerdown', pointer)
      stop()
    }
  }, [root])
}

function pollGamepads(el: HTMLElement): () => void {
  let held = new Set<Action>()
  let frame = 0
  let seen = false
  const read = () => {
    frame = requestAnimationFrame(read)
    const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard')
    if (!pad) {
      if (seen) {
        // It went away, maybe with the stick pushed.
        seen = false
        held = new Set()
        director.stick(0, 0)
        director.turn(0)
      }
      return
    }
    seen = true
    const now = new Set<Action>()
    for (const [i, a] of PAD) {
      if (pad.buttons[i]?.pressed) {
        now.add(a)
      }
    }
    const [x = 0, y = 0] = pad.axes
    if (director.playing) {
      director.stick(x, y)
    } else {
      director.stick(0, 0)
      if (Math.abs(x) > STICK) {
        now.add(x < 0 ? 'left' : 'right')
      } else if (Math.abs(y) > STICK) {
        now.add(y < 0 ? 'up' : 'down')
      }
    }
    for (const a of now) {
      if (!held.has(a)) {
        el.dataset.keys = ''
        act(el, a)
      }
    }
    if ((held.has('left') || held.has('right')) && !now.has('left') && !now.has('right')) {
      director.turn(0)
    }
    held = now
  }
  frame = requestAnimationFrame(read)
  return () => cancelAnimationFrame(frame)
}

/** Gives the focus to the main button when a screen opens and the player uses keys. */
export function useFirstFocus(name: string): void {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.spectral')
    if (root && name && root.dataset.keys !== undefined) {
      focusFirst(root)
    }
  }, [name])
}
