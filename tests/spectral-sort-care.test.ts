import { expect, test as it } from 'bun:test'
import { campaign, LEVELS, PER_ROOM } from '../src/experiments/spectral-sort/config/levels.ts'
import {
  AWAY,
  BOUNCE,
  continuesLeft,
  NO_HELP,
  noteBegin,
  noteDay,
  noteEnd,
  noteLeave,
  noteLoss,
  noteOpen,
  noteWin,
  STUCK,
  useContinue,
} from '../src/experiments/spectral-sort/platform/care.ts'
import { validateSave } from '../src/experiments/spectral-sort/platform/save.ts'
import { LOST, PLAYING, Sim, STEP } from '../src/experiments/spectral-sort/simulation/sim.ts'

// The native game has the same tests in `game/logic/tests/care.rs`.

const fresh = validateSave({})
const lose = (level: number): Sim => {
  const sim = new Sim(campaign(level, 1))
  for (let n = 0; sim.state === PLAYING && n < 60_000; n++) {
    sim.advance(STEP)
  }
  expect(sim.state).toBe(LOST)
  return sim
}

it('a continue puts the line back, lights one candle and rolls away from the door', () => {
  for (const level of [0, PER_ROOM - 1, LEVELS - 1]) {
    const sim = lose(level)
    const escaped = sim.escaped
    const boss = sim.level.boss > 0
    for (let n = 0; n < 6000; n++) {
      sim.advance(STEP)
    }
    expect(sim.lines.every((line) => line.count === 0)).toBe(true)
    expect(sim.revive()).toBe(true)
    expect([sim.state, sim.candles, sim.escaped]).toEqual([PLAYING, 1, escaped - 1])
    expect(sim.lines.some((line) => line.count > 0)).toBe(true)
    expect(!boss || sim.hostHealth > 0).toBe(true)
    const before = Math.min(...sim.lines.map((line) => line.left))
    for (let n = 0; n < 480; n++) {
      sim.advance(STEP)
    }
    expect(sim.state).toBe(PLAYING)
    expect(Math.min(...sim.lines.map((line) => line.left))).toBeGreaterThan(before + 5)
    expect(sim.revive()).toBe(false)
  }
})

it('three continues a day, and a new UTC day gives three again', () => {
  let s = fresh
  for (const left of [3, 2, 1]) {
    expect(continuesLeft(s, 100)).toBe(left)
    s = useContinue(s, 100)
  }
  expect(continuesLeft(s, 100)).toBe(0)
  expect(continuesLeft(s, 101)).toBe(3)
  expect(continuesLeft(useContinue(s, 101), 101)).toBe(2)
})

it('two losses in a row on one level bring help, once a day', () => {
  const one = noteLoss(fresh, 4, 100)
  expect(one.help).toBe(NO_HELP)
  expect(noteLoss(one, 5, 100).help).toBe(NO_HELP)
  expect(noteLoss(noteWin(one), 4, 100).help).toBe(NO_HELP)
  const two = noteLoss(one, 4, 100)
  expect(two.help).toBe(STUCK)
  const used = { ...two, help: NO_HELP }
  expect(noteLoss(used, 4, 100).help).toBe(NO_HELP)
  expect(noteLoss(used, 4, 101).help).toBe(STUCK)
})

it('help comes to a new player who leaves, and to a player who was away three days', () => {
  expect(noteLeave(fresh, 100).help).toBe(BOUNCE)
  expect(noteLeave(validateSave({ stars: [1] }), 100).help).toBe(NO_HELP)
  const seen = noteDay(fresh, 100)
  expect([seen.help, seen.seenDay]).toEqual([NO_HELP, 100])
  expect(noteDay(seen, 102).help).toBe(NO_HELP)
  expect(noteDay(seen, 103).help).toBe(AWAY)
})

it('help comes to a new player who closes the game in a run', () => {
  const closed = noteOpen(noteBegin(fresh), 100)
  expect([closed.help, closed.runOpen]).toEqual([BOUNCE, 0])
  expect(noteOpen(noteEnd(noteBegin(fresh)), 100).help).toBe(NO_HELP)
  const winner = noteOpen(noteBegin(validateSave({ stars: [1] })), 100)
  expect([winner.help, winner.runOpen]).toEqual([NO_HELP, 0])
})

it('a save from before these rules keeps its progress', () => {
  const old = validateSave({ stars: [3, 2], best: [900, 500], freed: 77 })
  expect([old.stars[0], old.best[1], old.freed, old.help, old.continueUsed]).toEqual([
    3, 500, 77, 0, 0,
  ])
})
