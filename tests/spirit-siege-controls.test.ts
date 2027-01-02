import { describe, expect, test as it } from 'bun:test'
import { getMapForLevel } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  consumeInput,
  controllerState,
  createInitialInputSnapshot,
  direction,
} from '../src/experiments/spirit-siege/platform/input.ts'
import { createPaceWatch } from '../src/experiments/spirit-siege/platform/paceWatch.ts'
import {
  createArrowRepeat,
  nextOpenTile,
  type Way,
} from '../src/experiments/spirit-siege/simulation/cursor.ts'
import { buildMapTileLayout } from '../src/experiments/spirit-siege/simulation/paths.ts'

describe('spirit-siege controls', () => {
  it('direction respects deadzone, scales smoothly, and caps diagonal magnitude at 1', () => {
    expect(direction(4, 4, 6, 55)).toEqual({ x: 0, y: 0 })
    expect(direction(0.12, -0.14, 0.2, 1)).toEqual({ x: 0, y: 0 })

    const ramp = direction(0.6, 0, 0.2, 1)
    expect(ramp.x).toBeCloseTo(0.5)
    expect(ramp.y).toBe(0)

    const diag = direction(-70, 90, 6, 55)
    expect(diag.x).toBeLessThan(0)
    expect(diag.y).toBeGreaterThan(0)
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1)
  })

  it('consumeInput drains one-frame pulses without dropping held movement actions', () => {
    const input = createInitialInputSnapshot()
    expect(consumeInput(input)).toBe(input)

    input.actions.left = true
    input.actions.up = true
    input.pulses = {
      confirm: true,
      shock: true,
      boost: true,
      wave: true,
      speed: true,
      prevTower: true,
      nextTower: true,
    }

    const frame1 = consumeInput(input)
    expect(frame1.actions).toMatchObject({ left: true, up: true, confirm: true, cancel: false })
    expect(frame1.pulses).toEqual({
      confirm: true,
      shock: true,
      boost: true,
      wave: true,
      speed: true,
      prevTower: true,
      nextTower: true,
    })

    const frame2 = consumeInput(input)
    expect(frame2.actions).toMatchObject({ left: true, up: true, confirm: false, cancel: false })
    expect(frame2.pulses).toEqual({})
  })

  it('controllerState ignores drift and distinguishes stick, D-pad, and gameplay actions', () => {
    const pad = (axes: number[], ...pressed: number[]) =>
      controllerState({
        axes,
        buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })),
      })

    expect(pad([0.05, -0.08])).toMatchObject({
      x: 0,
      y: 0,
      arrow: '',
      accept: false,
      back: false,
      shock: false,
      boost: false,
      prevTower: false,
      nextTower: false,
      speed: false,
      pause: false,
    })

    const slight = pad([0.28, 0])
    expect(slight.x).toBeGreaterThan(0)
    expect(slight.arrow).toBe('')

    expect(pad([0, -1]).arrow).toBe('ArrowUp')
    expect(pad([0.9, 0.2]).arrow).toBe('ArrowRight')
    expect(pad([-0.2, 0.9]).arrow).toBe('ArrowDown')

    expect(pad([0, 0], 14).arrow).toBe('ArrowLeft')
    expect(pad([-1, 0], 15)).toMatchObject({ x: 1, arrow: 'ArrowRight' })

    expect(pad([], 15, 0, 2, 4, 8)).toMatchObject({
      x: 1,
      arrow: 'ArrowRight',
      accept: true,
      back: false,
      shock: true,
      boost: false,
      prevTower: true,
      nextTower: false,
      speed: true,
      pause: false,
    })

    expect(pad([], 13, 1, 3, 5, 9)).toMatchObject({
      y: 1,
      arrow: 'ArrowDown',
      accept: false,
      back: true,
      shock: false,
      boost: true,
      prevTower: false,
      nextTower: true,
      speed: false,
      pause: true,
    })

    expect(controllerState({ axes: [], buttons: [] })).toMatchObject({
      x: 0,
      y: 0,
      arrow: '',
      accept: false,
      pause: false,
    })
  })

  it('arrows reach every building place of every estate in a few presses', () => {
    for (let level = 1; level <= 24; level += 1) {
      const layout = buildMapTileLayout(getMapForLevel(level))
      const key = (at: Way) => `${at.col}:${at.row}`
      const first = layout.openTiles[0]
      if (!first) {
        throw new Error(`estate ${level} has no building place`)
      }
      const seen = new Set([key(first)])
      let edge: Way[] = [first]
      let presses = 0
      while (edge.length > 0) {
        presses += 1
        edge = edge
          .flatMap((from) => WAYS.map((way) => nextOpenTile(layout, from, way)))
          .filter((to): to is NonNullable<typeof to> => to !== null && !seen.has(key(to)))
        for (const to of edge) {
          seen.add(key(to))
        }
      }
      expect(seen.size).toBe(layout.openTiles.length)
      expect(presses).toBeLessThanOrEqual(20)
    }
  })

  it('a held arrow steps once, waits, then repeats', () => {
    const step = createArrowRepeat()
    const frames = Array.from({ length: 60 }, () => step('ArrowLeft', 1 / 60))
    expect(frames[0]).toBe(true)
    expect(frames.slice(1, 21).some(Boolean)).toBe(false)
    expect(frames.filter(Boolean).length).toBeWithin(5, 8)
    expect(step('', 1 / 60)).toBe(false)
    expect(step('ArrowLeft', 1 / 60)).toBe(true)
  })
})

describe('spirit-siege frame rate', () => {
  const play = (fps: number, seconds: number) => {
    const slow = createPaceWatch()
    return Array.from({ length: fps * seconds }, () => slow(1 / fps)).includes(true)
  }

  it('drops the contact shade only when play stays slow', () => {
    expect(play(60, 30)).toBe(false)
    expect(play(30, 11)).toBe(false)
    expect(play(30, 14)).toBe(true)
    const slow = createPaceWatch()
    expect(Array.from({ length: 20 }, () => slow(1)).includes(true)).toBe(false)
  })
})

const WAYS: Way[] = [
  { col: -1, row: 0 },
  { col: 1, row: 0 },
  { col: 0, row: -1 },
  { col: 0, row: 1 },
]
