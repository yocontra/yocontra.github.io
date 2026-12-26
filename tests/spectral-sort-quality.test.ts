import { describe, expect, test as it } from 'bun:test'
import { Quality } from '../src/experiments/spectral-sort/platform/quality.ts'

/** Plays for some seconds. The device draws as fast as the ratio permits. */
function run(q: Quality, seconds: number, fps: (ratio: number) => number): void {
  for (let t = 0; t < seconds;) {
    const dt = 1 / fps(q.ratio)
    q.frame(dt)
    t += dt
  }
}

describe('spectral-sort picture quality', () => {
  it('stays sharp on a fast device', () => {
    const q = new Quality(2)
    run(q, 60, () => 60)
    expect(q.ratio).toBe(2)
  })

  it('goes down more than one step when the first step changes nothing', () => {
    const q = new Quality(1.75)
    run(q, 12, (r) => (r > 1.25 ? 30 : 60))
    expect(q.ratio).toBeLessThanOrEqual(1.25)
  })

  it('goes back to a sharp picture when pixels are not the limit, and tries again in the next room', () => {
    const q = new Quality(1.75)
    run(q, 30, () => 30)
    expect(q.ratio).toBe(1.75)
    q.rest()
    run(q, 12, (r) => (r > 1.5 ? 40 : 60))
    expect(q.ratio).toBeLessThanOrEqual(1.5)
  })

  it('never draws more pixels than the screen has', () => {
    const q = new Quality(0.67)
    const first = q.ratio
    run(q, 30, () => 20)
    expect(q.ratio).toBeLessThanOrEqual(first)
    expect(first).toBeLessThanOrEqual(0.8)
  })
})
