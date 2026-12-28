import { expect, test as it } from 'bun:test'
import {
  beginShift,
  CARE_PATIENCE,
  giveUpShift,
  helpsGuests,
  loseShift,
  NO_CARE,
  visit,
  winShift,
} from '../src/experiments/moonbell-manor/config/care.ts'
import { getDailyHauntProfile } from '../src/experiments/moonbell-manor/config/daily.ts'
import { createGhostOrder } from '../src/experiments/moonbell-manor/simulation/orders.ts'

const WINNER = { ...NO_CARE, won: true, seenDay: 100 }

it('two losses on one night make the guests of the next try more patient, once', () => {
  let care = loseShift(WINNER, 3, 100)
  care = loseShift(care, 4, 100)
  expect(care.offer).toBe('none')
  care = loseShift(care, 4, 100)
  expect(care.offer).toBe('stuck')
  care = beginShift(care)
  expect(care.offer).toBe('none')
  expect(loseShift(care, 4, 100).offer).toBe('none')
  expect(loseShift(care, 4, 101).offer).toBe('stuck')
  expect(winShift(loseShift(care, 4, 101))).toMatchObject({ offer: 'none', losses: 0 })
})

it('a newcomer who leaves a shift gets help, and a winner does not', () => {
  expect(visit(NO_CARE, 100).offer).toBe('none')
  const started = beginShift(visit(NO_CARE, 100))
  expect(visit(started, 101).offer).toBe('bounce')
  expect(giveUpShift(started, 100).offer).toBe('bounce')
  expect(giveUpShift(WINNER, 100).offer).toBe('none')
})

it('a player who returns after three days gets one gift, and an old date gives nothing', () => {
  expect(visit(WINNER, 102).offer).toBe('none')
  const back = visit(WINNER, 103)
  expect(back.offer).toBe('away')
  expect(helpsGuests(back.offer)).toBe(false)
  const later = beginShift(back)
  expect(visit(later, 103).offer).toBe('none')
  expect(visit(visit(later, 50), 103).offer).toBe('none')
})

it('a helped guest waits longer', () => {
  const order = (helped: boolean) =>
    createGhostOrder({
      id: 1,
      tableId: 1,
      shift: 1,
      moonCycle: 1,
      dailyProfile: getDailyHauntProfile(),
      helped,
      rng: () => 0.5,
    }).maxPatience
  expect(order(true)).toBeCloseTo(order(false) * CARE_PATIENCE)
})
