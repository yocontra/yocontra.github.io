import { expect, test as it } from 'bun:test'
import {
  campaign,
  DAILY,
  ENDLESS,
  LEVELS,
  levelName,
  seeded,
  WEEKLY,
} from '../src/experiments/spectral-sort/config/levels.ts'
import { ROOMS } from '../src/experiments/spectral-sort/config/rooms.ts'
import { Bot } from '../src/experiments/spectral-sort/simulation/bot.ts'
import {
  type Level,
  PLAYING,
  Sim,
  STEP,
  WON,
} from '../src/experiments/spectral-sort/simulation/sim.ts'
import type { Track } from '../src/experiments/spectral-sort/simulation/track.ts'

const CLEAR: number = 1.9 // free floor around the lantern

function nearest(t: Track, x: number, z: number): number {
  let best = 99
  for (let d = 0; d < t.length; d += 0.2) {
    t.at(d)
    best = Math.min(best, Math.sqrt((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z)))
  }
  return best
}
function lowest(t: Track): number {
  let y = 0
  for (let d = 0; d < t.length; d += 0.2) {
    t.at(d)
    y = Math.min(y, t.y)
  }
  return y
}
function wins(lv: Level): boolean {
  const s = new Sim(lv)
  const b = new Bot(s, 1.0, 0.02, 3)
  while (s.state === PLAYING && s.time < 400) {
    b.step(STEP)
    s.events.clear()
  }
  return s.state === WON
}

/** The smallest distances between parts of the paths: side by side, above each other, and to a door. */
class Clear {
  lane = 99
  under = 99
  door = 99
  constructor(tracks: Track[]) {
    for (let a = 0; a < tracks.length; a++) {
      for (let b = a; b < tracks.length; b++) {
        const s = tracks[a]
        const t = tracks[b]
        for (let d = 0; d < s.length; d += 0.3) {
          s.at(d)
          const x = s.x
          const y = s.y
          const z = s.z
          for (let k: number = a === b ? d + 2.4 : 0; k < t.length; k += 0.3) {
            t.at(k)
            const far = Math.sqrt((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z))
            const high = Math.abs(t.y - y)
            if (high > 0.9) {
              if (far < 0.35) {
                this.under = Math.min(this.under, high)
              }
              continue
            }
            this.lane = Math.min(this.lane, far)
            if (
              (k > t.length - 0.6 && (a !== b || d < t.length - 3)) ||
              (a !== b && d > s.length - 0.6)
            ) {
              this.door = Math.min(this.door, far)
            }
          }
        }
      }
    }
  }
}

it('every level is complete and keeps the lantern clear', () => {
  expect(ROOMS * 5).toBe(LEVELS)
  for (let i = 0; i < LEVELS; i++) {
    const lv = campaign(i, 1)
    expect(levelName(i).length).toBeGreaterThan(0)
    expect(lv.colors).toBeGreaterThanOrEqual(3)
    expect(lv.colors).toBeLessThanOrEqual(5)
    for (let k = 0; k < lv.tracks.length; k++) {
      const t = lv.tracks[k]
      t.at(0)
      expect(t.hidden).toBe(true)
      expect(lowest(t)).toBeGreaterThanOrEqual(0)
      expect(nearest(t, lv.lanternX, lv.lanternZ)).toBeGreaterThan(CLEAR)
    }
  }
})
it('ghosts have room beside, under and at the end of every path', () => {
  for (let i = 0; i < LEVELS; i++) {
    const c = new Clear(campaign(i, 1).tracks)
    expect(c.lane).toBeGreaterThan(1.3)
    expect(c.under).toBeGreaterThan(1.6)
    expect(c.door).toBeGreaterThan(1.9)
  }
})
it('the daily run is the same for one day and differs between days', () => {
  const a = new Sim(seeded(DAILY, 500, 1))
  const b = new Sim(seeded(DAILY, 500, 1))
  const c = new Sim(seeded(DAILY, 501, 1))
  for (let i = 0; i < 1200; i++) {
    a.step()
    b.step()
    c.step()
  }
  expect(a.hash() === b.hash()).toBe(true)
  expect(a.hash() === c.hash()).toBe(false)
})
it('no level sends a long row of one color', () => {
  let longest = 0
  for (let i = 0; i < LEVELS; i++) {
    const s = new Sim(campaign(i, 1))
    const line = s.lines[0]
    let row = 0
    for (let k = 0; k < 900; k++) {
      s.step()
    }
    for (let k = 0; k < line.count; k++) {
      const g = line.ghosts[k]
      row = k > 0 && g.color === line.ghosts[k - 1].color ? row + 1 : 1
      if (row > longest) {
        longest = row
      }
    }
  }
  expect(longest < 6).toBe(true) // the boss carries color 0, so it can add one
})
it('weekly twist 1 can be won', () => {
  expect(wins(seeded(WEEKLY, 1, 1))).toBe(true)
})
it('weekly twist 2 can be won', () => {
  expect(wins(seeded(WEEKLY, 2, 1))).toBe(true)
})
it('weekly twist 3 can be won', () => {
  expect(wins(seeded(WEEKLY, 3, 1))).toBe(true)
})
it('weekly twist 4 can be won', () => {
  expect(wins(seeded(WEEKLY, 4, 1))).toBe(true)
})
it('the first level can be won', () => {
  expect(wins(campaign(0, 1))).toBe(true)
})
it('the last level can be won', () => {
  // One deal can be unlucky, also for a good player.
  let won = false
  for (let deal = 0; deal < 3 && !won; deal++) {
    const lv = campaign(LEVELS - 1, 1)
    lv.seed += deal
    won = wins(lv)
  }
  expect(won).toBe(true)
})
it('the endless night gets harder', () => {
  const s = new Sim(seeded(ENDLESS, 3, 1))
  expect(s.colors).toBe(3)
  s.freed = 130
  s.step()
  expect(s.colors).toBe(5)
})
