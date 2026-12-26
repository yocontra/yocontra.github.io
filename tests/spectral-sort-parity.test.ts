import { expect, test as it } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import { campaign, seeded } from '../src/experiments/spectral-sort/config/levels.ts'
import { Bot } from '../src/experiments/spectral-sort/simulation/bot.ts'
import { PLAYING, Sim, STEP } from '../src/experiments/spectral-sort/simulation/sim.ts'

// Recorded runs of the game, so that a change of the code does not change the rules by accident. Each line is
// level, player, hashes after 600, 2400 and 6000 steps, then the end of the run. After a wanted change of the
// rules, record them again: RECORD=1 bun test tests/spectral-sort-parity.test.ts
const FILE = new URL('./fixtures/spectral-sort-runs.txt', import.meta.url)
const RUNS = readFileSync(FILE, 'utf8').trim().split('\n')
const PACE = [0.6, 0.95, 1.4]
const ERROR = [0.01, 0.035, 0.06]
const SIGHT = [1, 0.22, 0.1]
const CAMPAIGN = 60
const MARKS = new Set([600, 2400, 6000])

function play(i: number, k: number): string {
  const level = i < CAMPAIGN ? campaign(i, k) : seeded(1 + ((i - 60) % 3), i - 59, 1)
  const sim = new Sim(level)
  const bot = new Bot(sim, PACE[k] ?? 1, ERROR[k] ?? 0, k + 3, SIGHT[k] ?? 1)
  let out = `${i} ${k}`
  let n = 0
  while (sim.state === PLAYING && n < 24_000) {
    bot.step(STEP)
    sim.events.clear()
    n++
    if (MARKS.has(n)) {
      out += ` ${sim.hash()}`
    }
  }
  return `${out} end ${n} ${sim.state} ${sim.score} ${sim.candles} ${sim.hash()}`
}

if (process.env.RECORD) {
  const all = RUNS.map((line) => play(Number(line.split(' ')[0]), Number(line.split(' ')[1])))
  writeFileSync(FILE, `${all.join('\n')}\n`)
  RUNS.splice(0, RUNS.length, ...all)
}

for (let k = 0; k < PACE.length; k++) {
  it(`every level plays as recorded, player ${k}`, () => {
    const runs = RUNS.filter((line) => Number(line.split(' ')[1]) === k)
    expect(runs.length).toBe(72)
    for (const line of runs) {
      expect(play(Number(line.split(' ')[0]), k)).toBe(line)
    }
  }, 60_000)
}
