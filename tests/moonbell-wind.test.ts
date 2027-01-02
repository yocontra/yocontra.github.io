import { expect, it } from 'bun:test'
import { CROWNS, wind } from '../src/experiments/moonbell-manor/scene/environment/wind.ts'

it('moves every garden tree gently and never in step', () => {
  for (let tick = 0; tick < 7200; tick++) {
    for (const tree of CROWNS.keys()) {
      const [x, , z] = wind(tree, tick / 60)
      // At most 1.3 cm for each metre of height, so a crown stays on its trunk.
      expect(Math.hypot(x, z)).toBeLessThan(0.013)
    }
  }
  expect(Math.abs(wind(0, 3)[2] - wind(1, 3)[2])).toBeGreaterThan(0.001)
})
