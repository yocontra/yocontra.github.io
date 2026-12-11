import {
  KEY_A,
  KEY_ALT,
  KEY_C,
  KEY_D,
  KEY_DOWN,
  KEY_E,
  KEY_G,
  KEY_LEFT,
  KEY_Q,
  KEY_R,
  KEY_RIGHT,
  KEY_S,
  KEY_SHIFT,
  KEY_SPACE,
  KEY_UP,
  KEY_W,
  Keyboard,
  MOUSEBUTTON_LEFT,
  MOUSEBUTTON_RIGHT,
  Mouse,
} from 'playcanvas'
import { type FrontierSettings, loadSettings } from '../ffa/client/settings.ts'
import { Buttons, type PlayerInput } from '../runtime/protocol.ts'
import { h } from '../ui/sheet.ts'
import { clamp } from './pc-utils.ts'

const SENSITIVITY = 0.0024
const TOUCH_SENSITIVITY = 0.006
const clampPitch = (angle: number): number => clamp(angle, -1.45, 1.45)
const EDGE_KEYS = new Map<number, number>([
  [KEY_SPACE, Buttons.jump],
  [KEY_R, Buttons.reload],
  [KEY_E, Buttons.interact],
  [KEY_Q, Buttons.callout],
  [KEY_G, Buttons.throw],
  [KEY_ALT, Buttons.roll],
])
const HOLD_KEYS: readonly (readonly [number, number])[] = [
  ...EDGE_KEYS,
  [KEY_C, Buttons.crouch],
  [KEY_SHIFT, Buttons.sprint],
]
const PAD_BUTTONS: readonly (readonly [number, number])[] = [
  [0, Buttons.jump],
  [1, Buttons.crouch],
  [2, Buttons.reload],
  [3, Buttons.roll],
  [4, Buttons.throw],
  [5, Buttons.interact],
  [6, Buttons.aim],
  [7, Buttons.fire],
  [10, Buttons.sprint],
  [12, Buttons.callout],
]
const TOUCH_CONTROLS: readonly (readonly [string, number])[] = [
  ['USE', Buttons.interact],
  ['CALL', Buttons.callout],
  ['ROLL', Buttons.roll],
  ['THROW', Buttons.throw],
  ['JUMP', Buttons.jump],
  ['CROUCH', Buttons.crouch],
  ['RELOAD', Buttons.reload],
  ['AIM', Buttons.aim],
  ['FIRE', Buttons.fire],
]
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'lostpointercapture'] as const
/** Input samples contain intent only; cameras and physics consume them independently. */
export class GameInput {
  readonly keyboard: Keyboard
  readonly mouse: Mouse
  private settings = loadSettings()
  readonly cursor = { x: 0, y: 0 }
  cursorAim = true as boolean
  private lastTouchAt = Number.NEGATIVE_INFINITY
  yaw = 0
  pitch = -0.1
  private readonly abort = new AbortController()
  private readonly pointers = new Map<number, { x: number; y: number; kind: 'move' | 'look' }>()
  private adsLatched = false as boolean
  private touchX = 0
  private touchZ = 0
  private readonly held = new Map<number, number>()
  private readonly edges = new Map<number, number>()
  private readonly controls: HTMLElement
  private readonly movementHint: HTMLElement
  private readonly buttons = new Map<number, HTMLButtonElement>()
  private readonly canvas: HTMLCanvasElement
  get enabled(): boolean {
    return !this.controls.inert
  }
  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.keyboard = new Keyboard(document.body)
    this.mouse = new Mouse(canvas)
    const { signal } = this.abort
    this.movementHint = h('div', { className: 'pc-movement-hint' }, 'MOVE')
    this.controls = h('div', { className: 'pc-touch-controls' }, this.movementHint)
    for (const [name, bit] of TOUCH_CONTROLS) {
      const button = h(
        'button',
        { type: 'button', className: `pc-control pc-${name.toLowerCase()}` },
        name,
      )
      button.setAttribute('aria-label', name)
      button.addEventListener(
        'pointerdown',
        (event) => {
          event.preventDefault()
          button.setPointerCapture(event.pointerId)
          if (bit === Buttons.aim && this.settings.adsMode === 'toggle') {
            this.adsLatched = !this.adsLatched
            button.classList.toggle('held', this.adsLatched)
            return
          }
          this.held.set(event.pointerId, bit)
          this.tap(bit)
          button.classList.add('held')
        },
        { signal },
      )
      const release = (event: PointerEvent): void => {
        this.held.delete(event.pointerId)
        if (
          !(
            (bit === Buttons.aim && this.settings.adsMode === 'toggle') ||
            [...this.held.values()].includes(bit)
          )
        ) {
          button.classList.remove('held')
        }
      }
      for (const type of RELEASE_EVENTS) {
        button.addEventListener(type, release, { signal })
      }
      this.controls.append(button)
      this.buttons.set(bit, button)
    }
    parent.append(this.controls)
    this.mouse.on('mousemove', this.look)
    this.mouse.on('mousedown', this.mouseDown)
    this.keyboard.on('keydown', this.keyDown)
    canvas.addEventListener('pointerdown', this.down, { signal })
    canvas.addEventListener('pointermove', this.move, { signal })
    for (const type of RELEASE_EVENTS) {
      canvas.addEventListener(type, this.up, { signal })
    }
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    window.addEventListener('blur', () => this.release(), { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.release()
        }
      },
      { signal },
    )
  }
  configure(settings: FrontierSettings): void {
    this.settings = settings
    this.controls.classList.toggle('left-handed', settings.leftHanded)
    // On the shared root so overlays such as the voice control can clear the thumbs.
    const host = this.controls.parentElement ?? this.controls
    host.style.setProperty('--control-scale', String(settings.controlScale))
    host.style.setProperty('--stick-scale', String(settings.joyScale))
  }
  tap(bit: number): void {
    this.edges.set(bit, performance.now() + 100)
  }
  private readonly mouseDown = (event: { button: number }): void => {
    if (this.enabled && event.button === MOUSEBUTTON_RIGHT && this.settings.adsToggle) {
      this.adsLatched = !this.adsLatched
    }
    if (
      this.enabled &&
      event.button === MOUSEBUTTON_LEFT &&
      (document.pointerLockElement === this.canvas || this.settings.view === 'top')
    ) {
      this.tap(Buttons.fire)
    }
  }
  private readonly keyDown = (event: { key: number }): void => {
    const bit = this.enabled ? EDGE_KEYS.get(event.key) : undefined
    if (bit) {
      this.tap(bit)
    }
  }
  private readonly look = (event: { dx: number; dy: number; x: number; y: number }): void => {
    // Browsers synthesize mouse events after a touch release; those must not steal stick aim.
    if (performance.now() - this.lastTouchAt < 500) {
      return
    }
    this.cursorAim = true
    this.cursor.x = event.x
    this.cursor.y = event.y
    if (!this.enabled || document.pointerLockElement !== this.canvas) {
      return
    }
    const s = SENSITIVITY * this.settings.mouseSens
    this.steer(event.dx * s, event.dy * s)
  }
  private readonly down = (event: PointerEvent): void => {
    if (!this.enabled) {
      return
    }
    if (event.pointerType === 'mouse') {
      if (this.settings.view !== 'top' && document.pointerLockElement !== this.canvas) {
        void this.canvas.requestPointerLock()?.catch(() => undefined)
      }
      return
    }
    event.preventDefault()
    this.lastTouchAt = performance.now()
    this.cursorAim = false
    const box = this.canvas.getBoundingClientRect()
    const onRight = event.clientX > box.left + box.width * 0.55
    const onLeft = event.clientX < box.left + box.width * 0.45
    const kind = (this.settings.leftHanded ? onRight : onLeft) ? 'move' : 'look'
    if ([...this.pointers.values()].some((p) => p.kind === kind)) {
      return
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, kind })
    this.canvas.setPointerCapture(event.pointerId)
  }
  private readonly move = (event: PointerEvent): void => {
    const origin = this.pointers.get(event.pointerId)
    if (!(origin && this.enabled)) {
      return
    }
    event.preventDefault()
    this.lastTouchAt = performance.now()
    if (origin.kind === 'move') {
      const denom = 60 * this.settings.joyScale
      this.updateStick(
        clamp((event.clientX - origin.x) / denom, -1, 1),
        clamp((event.clientY - origin.y) / denom, -1, 1),
      )
      return
    }
    this.cursorAim = false
    if (this.settings.view === 'top') {
      const dx = event.clientX - origin.x
      const dz = event.clientY - origin.y
      if (Math.hypot(dx, dz) > 4) {
        this.yaw = Math.atan2(-dx, -dz)
      }
      return
    }
    const s =
      TOUCH_SENSITIVITY *
      this.settings.touchSens *
      (this.actionButtons() & Buttons.aim ? this.settings.touchAdsSens : 1)
    this.steer((event.clientX - origin.x) * s, (event.clientY - origin.y) * s)
    origin.x = event.clientX
    origin.y = event.clientY
  }
  private readonly up = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') {
      this.lastTouchAt = performance.now()
    }
    if (this.pointers.get(event.pointerId)?.kind === 'move') {
      this.updateStick(0, 0)
    }
    this.pointers.delete(event.pointerId)
  }
  setContext(context: { use: boolean; call: boolean; throw: boolean }): void {
    for (const [bit, visible] of [
      [Buttons.interact, context.use],
      [Buttons.callout, context.call],
      [Buttons.throw, context.throw],
    ] as const) {
      const button = this.buttons.get(bit)
      const hidden = !visible
      if (button && button.hidden !== hidden) {
        button.hidden = hidden
      }
    }
  }
  private updateStick(x: number, z: number): void {
    if (x !== this.touchX) {
      this.touchX = x
      this.movementHint.style.setProperty('--move-x', `${x * 22}px`)
    }
    if (z !== this.touchZ) {
      this.touchZ = z
      this.movementHint.style.setProperty('--move-z', `${z * 22}px`)
    }
  }
  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return
    }
    this.controls.inert = !enabled
    this.controls.hidden = !enabled
    // Discard keys pressed while a menu or connection gate owned input.
    this.release()
  }
  private release(): void {
    this.adsLatched = false
    this.pointers.clear()
    this.held.clear()
    this.edges.clear()
    this.updateStick(0, 0)
    this.keyboard.detach()
    this.keyboard.attach(document.body)
    for (const control of this.controls.children) {
      control.classList.remove('held')
    }
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock()
    }
  }
  private actionButtons(): number {
    let buttons = this.adsLatched ? Buttons.aim : 0
    const now = performance.now()
    for (const [bit, until] of this.edges) {
      if (now < until) {
        buttons |= bit
      } else {
        this.edges.delete(bit)
      }
    }
    for (const bit of this.held.values()) {
      buttons |= bit
    }
    for (const [code, bit] of HOLD_KEYS) {
      if (this.keyboard.isPressed(code)) {
        buttons |= bit
      }
    }
    if (this.settings.autoSprint && Math.hypot(this.touchX, this.touchZ) > 0.95) {
      buttons |= Buttons.sprint
    }
    if (document.pointerLockElement === this.canvas || this.settings.view === 'top') {
      if (this.mouse.isPressed(MOUSEBUTTON_LEFT)) {
        buttons |= Buttons.fire
      }
      if (!this.settings.adsToggle && this.mouse.isPressed(MOUSEBUTTON_RIGHT)) {
        buttons |= Buttons.aim
      }
    }
    return buttons
  }
  private steer(dyaw: number, dpitch: number): void {
    this.yaw -= dyaw
    this.pitch = clampPitch(this.pitch - dpitch * (this.settings.invertY ? -1 : 1))
  }
  private steerGamepad(rx: number, ry: number, seconds: number, lookScale?: () => number): void {
    if (!(rx || ry)) {
      return
    }
    this.cursorAim = false
    if (this.settings.view === 'top') {
      this.yaw = Math.atan2(-rx, -ry)
      return
    }
    const dt = clamp(seconds, 0, 0.1) * (lookScale?.() ?? 1)
    this.steer(rx * 4.5 * dt, ry * 3 * dt)
  }
  sample(seq: number, seconds = 1 / 60, gamepadLookScale?: () => number): PlayerInput {
    const key = (...keys: number[]) => keys.some((code) => this.keyboard.isPressed(code))
    if (!this.enabled) {
      return { seq, moveX: 0, moveZ: 0, yaw: this.yaw, pitch: this.pitch, buttons: 0 }
    }
    let x = this.touchX + Number(key(KEY_D, KEY_RIGHT)) - Number(key(KEY_A, KEY_LEFT))
    let z = this.touchZ + Number(key(KEY_S, KEY_DOWN)) - Number(key(KEY_W, KEY_UP))
    let buttons = this.actionButtons()
    const gamepad = navigator.getGamepads?.().find((pad) => pad?.connected)
    if (gamepad) {
      const axis = (i: number) => {
        const v = gamepad.axes[i] ?? 0
        return Math.abs(v) > 0.15 ? v : 0
      }
      x += axis(0)
      z += axis(1)
      const ads = gamepad.buttons[6]?.pressed
      this.steerGamepad(axis(2), axis(3), seconds, ads ? gamepadLookScale : undefined)
      for (const [idx, bit] of PAD_BUTTONS) {
        if (gamepad.buttons[idx]?.pressed) {
          buttons |= bit
        }
      }
    }
    const length = Math.max(1, Math.hypot(x, z))
    x /= length
    z /= length
    const yaw = this.settings.view === 'top' ? 0 : this.yaw
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    return {
      seq,
      moveX: x * cos + z * sin,
      moveZ: z * cos - x * sin,
      yaw: this.yaw,
      pitch: this.pitch,
      buttons,
    }
  }
  destroy(): void {
    this.release()
    this.abort.abort()
    this.mouse.off('mousemove', this.look)
    this.mouse.off('mousedown', this.mouseDown)
    this.keyboard.off('keydown', this.keyDown)
    this.mouse.detach()
    this.keyboard.detach()
    this.controls.remove()
  }
}
