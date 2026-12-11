/**
 * Game controllers (and arrow keys) for Quick Draw, Bounty Hunt and every menu: an iPad with a
 * PlayStation or Xbox pad, or a Backbone on an iPhone, plays the whole game without touching
 * the screen. The Frontier has its own pad support (`ffa/client/controls.ts`); this module is
 * installed by the Quick Draw page only.
 *
 * Standard mapping, in play (no menu open):
 * - **A / Cross** fires and, held, walks: the same one-button game as a held finger.
 * - **RT / R2** or **X / Square** fires. **Left stick up**, **D-pad up** or **LT / L2** walks.
 * - **Start / Options** or **View / Share** pauses. **Y / Triangle** retries, **B / Circle** skips.
 *
 * In a menu (a sheet, the saloon, the pause menu, the Outfitter, a receipt): the D-pad or the left
 * stick moves focus to the nearest control in that direction, **A** presses it, **B** or **Start**
 * backs out (an Escape). The arrow keys move focus the same way for an iPad's keyboard. On the
 * title, **A** or **Start** is the press that starts the game.
 *
 * Fire presses carry the pad's own `timestamp` (the `performance.now()` timebase, when the
 * browser last saw the pad change), not the frame that polled it, so a pad is judged on when the
 * button went down, like a key or a tap. Safari doesn't count a pad press as a user gesture:
 * audio unlocks on the first touch or key instead.
 */
export type PadAction = 'fire' | 'pause' | 'retry' | 'skip'
export interface PadPress {
  action: PadAction
  /** performance.now() timebase. */
  t: number
}
const BTN = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lt: 6,
  rt: 7,
  back: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const
const STICK = 0.55
const TRIGGER = 0.4
const REPEAT_FIRST_MS = 380
const REPEAT_MS = 140
const MENU =
  '.ow-sheet.on, .ow-store.on, .ow-board.on, .ow-menu.on, .ow-end.on, .ow-results.on, .ow-hub.on, [role="dialog"], [role="alertdialog"]'
const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"]), [role="tab"], [role="radio"]'
const OWNS_ARROWS =
  'input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"]'
type Dir = 'up' | 'down' | 'left' | 'right'
const ARROW_DIRS: Record<string, Dir | undefined> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}
const listeners = new Set<(p: PadPress) => void>()
const state: { walkHeld: boolean; installed: (() => void) | null } = {
  walkHeld: false,
  installed: null,
}
/** Subscribe to pad presses meant for the game (never fired while a menu owns the pad). */
export function onPad(cb: (p: PadPress) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
/** True while a pad asks to walk (A held, stick or D-pad up, LT). */
export const padWalking = (): boolean => state.walkHeld
function visible(el: Element): boolean {
  if (!(el instanceof HTMLElement) || el.closest('[inert]')) {
    return false
  }
  const r = el.getBoundingClientRect()
  return (
    r.width > 0 &&
    r.height > 0 &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  )
}
const focusables = (menu: HTMLElement): HTMLElement[] =>
  [...menu.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible)
/** The menu that owns input now, or null in play. */
function activeMenu(): HTMLElement | null {
  const open = [...document.querySelectorAll<HTMLElement>(MENU)].filter(visible)
  // the saloon sits under its sheets: prefer anything else that's open
  const top = open.filter((m) => !m.classList.contains('ow-hub')).at(-1) ?? open.at(-1)
  return top && focusables(top).length > 0 ? top : null
}
function focusEl(el: HTMLElement): void {
  document.documentElement.classList.add('ow-pad')
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
const firstChoice = (items: HTMLElement[]): HTMLElement | undefined =>
  items.find((e) => e.classList.contains('ow-btn-primary')) ?? items[0]
/** Moves focus to the nearest control in `dir` inside the open menu. Returns true when it moved. */
function moveFocus(menu: HTMLElement, dir: Dir): boolean {
  const items = focusables(menu)
  const cur = document.activeElement
  if (!(cur instanceof HTMLElement && items.includes(cur))) {
    const first = firstChoice(items)
    if (first) {
      focusEl(first)
    }
    return first !== undefined
  }
  const fr = cur.getBoundingClientRect()
  const fx = fr.left + fr.width / 2
  const fy = fr.top + fr.height / 2
  let best: HTMLElement | null = null
  let bestScore = Number.POSITIVE_INFINITY
  for (const el of items) {
    if (el === cur) {
      continue
    }
    const r = el.getBoundingClientRect()
    const dx = r.left + r.width / 2 - fx
    const dy = r.top + r.height / 2 - fy
    const along = { up: -dy, down: dy, left: -dx, right: dx }[dir]
    const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy)
    // only what lies that way (a 2:1 cone): right from the last tile in a row stays put
    if (along <= 4 || across > along * 2) {
      continue
    }
    const score = along + across * 2.2
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  if (best) {
    focusEl(best)
  }
  return best !== null
}
function key(code: string): void {
  const init = { code, key: code, bubbles: true, cancelable: true }
  globalThis.dispatchEvent(new KeyboardEvent('keydown', init))
  globalThis.dispatchEvent(new KeyboardEvent('keyup', init))
}
function titleUp(): boolean {
  const t = document.querySelector('.ow-title')
  return t !== null && !t.classList.contains('wipe') && !t.classList.contains('pressed')
}
interface PadState {
  buttons: boolean[]
  dir: Dir | null
  dirRepeat: number
}
const DIRS: readonly [Dir, number, 0 | 1, number][] = [
  ['up', BTN.up, 1, -1],
  ['down', BTN.down, 1, 1],
  ['left', BTN.left, 0, -1],
  ['right', BTN.right, 0, 1],
]
const readDir = (gp: Gamepad): Dir | null =>
  DIRS.find(
    ([, btn, axis, sign]) => gp.buttons[btn]?.pressed || (gp.axes[axis] ?? 0) * sign > STICK,
  )?.[0] ?? null
const pressedAt = (gp: Gamepad): boolean[] =>
  gp.buttons.map((b, i) =>
    i === BTN.lt || i === BTN.rt ? b.value > TRIGGER || b.pressed : b.pressed,
  )
const isDown = (held: boolean[], prev: boolean[], button: number): boolean =>
  held[button] === true && prev[button] !== true
const GAME_ACTIONS: readonly [PadAction, readonly number[]][] = [
  ['fire', [BTN.a, BTN.rt, BTN.x]],
  ['pause', [BTN.start, BTN.back]],
  ['retry', [BTN.y]],
  ['skip', [BTN.b]],
]
function pollMenu(
  menu: HTMLElement,
  s: PadState,
  snap: { dir: Dir | null; held: boolean[]; now: number },
): void {
  const { dir, held, now } = snap
  state.walkHeld = false
  if (dir && (dir !== s.dir || now >= s.dirRepeat)) {
    moveFocus(menu, dir)
    s.dirRepeat = now + (dir === s.dir ? REPEAT_MS : REPEAT_FIRST_MS)
  }
  if (isDown(held, s.buttons, BTN.a)) {
    const cur = document.activeElement
    if (cur instanceof HTMLElement && menu.contains(cur) && cur.matches(FOCUSABLE)) {
      cur.click()
    } else {
      const first = firstChoice(focusables(menu))
      if (first) {
        focusEl(first)
      }
    }
  }
  if (isDown(held, s.buttons, BTN.b) || isDown(held, s.buttons, BTN.start)) {
    key('Escape')
  }
}
function pollPad(gp: Gamepad, s: PadState, now: number): void {
  const held = pressedAt(gp)
  const dir = readDir(gp)
  const changed =
    held.some((h, i) => h !== (s.buttons[i] === true)) ||
    dir !== s.dir ||
    (dir !== null && now >= s.dirRepeat)
  if (!changed) {
    // nothing moved: skip the DOM reads (a layout per frame mid-duel is a hitch)
    return
  }
  const menu = activeMenu()
  if (menu) {
    pollMenu(menu, s, { dir, held, now })
  } else if (titleUp()) {
    if (isDown(held, s.buttons, BTN.a) || isDown(held, s.buttons, BTN.start)) {
      key('Enter')
    }
  } else {
    state.walkHeld = held[BTN.a] === true || held[BTN.lt] === true || dir === 'up'
    s.dirRepeat = Number.POSITIVE_INFINITY
    const t =
      gp.timestamp > 0 && gp.timestamp <= now && now - gp.timestamp < 100 ? gp.timestamp : now
    for (const [action, btns] of GAME_ACTIONS) {
      if (btns.some((b) => isDown(held, s.buttons, b))) {
        for (const cb of listeners) {
          cb({ action, t })
        }
      }
    }
  }
  s.dir = dir
  s.buttons = held
}
/** Arrow keys walk the focus through an open menu (an iPad keyboard, a desktop). */
function onArrow(e: KeyboardEvent): void {
  const dir = ARROW_DIRS[e.code]
  if (!dir || e.altKey || e.metaKey || e.ctrlKey) {
    return
  }
  if (e.target instanceof HTMLElement && e.target.closest(OWNS_ARROWS)) {
    return
  }
  const menu = activeMenu()
  if (menu && moveFocus(menu, dir)) {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
}
/** Starts listening for pads (and menu arrow keys). Idempotent; returns a dispose function. */
export function installGamepad(): () => void {
  if (state.installed) {
    return state.installed
  }
  const ac = new AbortController()
  const states = new Map<number, PadState>()
  let frame = 0
  const loop = (now: number): void => {
    let any = false
    for (const gp of navigator.getGamepads()) {
      if (!gp?.connected) {
        continue
      }
      any = true
      const s = states.get(gp.index)
      if (s) {
        pollPad(gp, s, now)
      } else {
        // a pad's first sight: whatever is already held doesn't count as a press
        states.set(gp.index, { buttons: pressedAt(gp), dir: readDir(gp), dirRepeat: now })
      }
    }
    if (!any) {
      state.walkHeld = false
    }
    frame = any ? requestAnimationFrame(loop) : 0
  }
  const start = (): void => {
    if (frame === 0) {
      frame = requestAnimationFrame(loop)
    }
  }
  const opt = { signal: ac.signal }
  if (typeof navigator.getGamepads === 'function') {
    globalThis.addEventListener('gamepadconnected', start, opt)
    globalThis.addEventListener(
      'gamepaddisconnected',
      (e) => states.delete((e as GamepadEvent).gamepad.index),
      opt,
    )
    if (navigator.getGamepads().some((g) => g?.connected)) {
      start()
    }
  }
  globalThis.addEventListener('keydown', onArrow, { capture: true, signal: ac.signal })
  globalThis.addEventListener(
    'pointerdown',
    () => document.documentElement.classList.remove('ow-pad'),
    {
      capture: true,
      signal: ac.signal,
    },
  )
  state.installed = () => {
    cancelAnimationFrame(frame)
    frame = 0
    ac.abort()
    state.installed = null
  }
  return state.installed
}
