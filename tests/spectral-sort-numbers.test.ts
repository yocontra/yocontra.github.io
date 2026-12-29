import { describe, expect, test as it } from 'bun:test'
import { counted, grouped } from '../src/experiments/spectral-sort/config/numbers.ts'

describe('Spectral Sort numbers', () => {
  it('puts a mark between thousands', () => {
    expect([0, 999, 1000, 1_234_567].map(grouped)).toEqual(['0', '999', '1,000', '1,234,567'])
  })

  it('counts one thing without an s', () => {
    expect([0, 1, 2].map((n) => counted(n, 'candle'))).toEqual([
      '0 candles',
      '1 candle',
      '2 candles',
    ])
  })
})
