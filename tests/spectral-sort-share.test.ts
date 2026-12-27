import { describe, expect, test as it } from 'bun:test'
import { DAILY, ENDLESS, WEEKLY } from '../src/experiments/spectral-sort/config/levels.ts'
import { runText } from '../src/experiments/spectral-sort/platform/share.ts'

const run = { mode: DAILY, finalScore: 18_400, bestCombo: 4, candles: 2, candlesFull: 3 }

describe('the text of a shared run', () => {
  it('shows the score, the chain and each candle', () => {
    expect(runText(run)).toBe('Spectral Sort Daily: 18,400 · chain x4\n🕯️🕯️▫️')
  })

  it('leaves out a chain of one, and the candles of an endless run', () => {
    expect(runText({ ...run, mode: ENDLESS, bestCombo: 1 })).toBe('Spectral Sort Endless: 18,400')
  })

  it('shows a lost run', () => {
    expect(runText({ ...run, mode: WEEKLY, candles: 0 })).toEndWith('▫️▫️▫️')
  })
})
