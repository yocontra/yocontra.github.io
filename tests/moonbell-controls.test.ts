import { expect, test as it } from 'bun:test'
import {
  consumeInput,
  controllerState,
  createInitialInputSnapshot,
  direction,
} from '../src/experiments/moonbell-manor/platform/input.ts'

it('mouse travel distinguishes a click from dragging and caps diagonal speed', () => {
  expect(direction(4, 4, 6, 55)).toEqual({ x: 0, y: 0 })
  const { x, y } = direction(-70, 90, 6, 55)
  expect(x).toBeLessThan(0)
  expect(y).toBeGreaterThan(0)
  expect(Math.hypot(x, y)).toBeCloseTo(1)
})

it('one frame taps do not drop, repeat or release a held movement key', () => {
  const input = createInitialInputSnapshot()
  input.actions.left = true
  input.pulses = { tap: true, dash: true }
  expect(consumeInput(input).actions).toMatchObject({ left: true, dash: true, tap: true })
  expect(consumeInput(input).actions).toMatchObject({ left: true, dash: false, tap: false })
})

it('controller ignores drift and distinguishes movement, navigation and actions', () => {
  const pad = (axes: number[], ...pressed: number[]) =>
    controllerState({
      axes,
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })),
    } as Gamepad)
  expect(pad([0.03, -0.05])).toMatchObject({ arrow: '', x: 0, y: 0 })
  expect(pad([0.25, 0]).x).toBeGreaterThan(0)
  expect(pad([0, -1]).arrow).toBe('ArrowUp')
  expect(pad([], 15, 0, 2)).toMatchObject({
    x: 1,
    arrow: 'ArrowRight',
    accept: true,
    bell: true,
    back: false,
    pause: false,
  })
  expect(pad([], 13, 1, 9)).toMatchObject({ y: 1, arrow: 'ArrowDown', back: true, pause: true })
})
