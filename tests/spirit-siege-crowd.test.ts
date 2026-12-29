import { expect, test } from 'bun:test'
import { CROWDS, crowdShare } from '../src/experiments/spirit-siege/scene/crowd.ts'

const glow = (x: number, life: number) => ({ active: true, x, z: 0, life })

test('one kill is bright and a pack shares the light', () => {
  const free = { ...glow(0, 0.5), active: false }
  expect(crowdShare([glow(0, 0.5), free], 0, CROWDS.souls)).toBe(1)
  const pack = Array.from({ length: 10 }, () => glow(0, 0.5))
  const total = pack.reduce((sum, _, i) => sum + crowdShare(pack, i, CROWDS.souls), 0)
  expect(total).toBeCloseTo(1, 5)
})

test('a far or a fading effect takes nothing', () => {
  expect(crowdShare([glow(0, 0.42), glow(9, 0.42)], 0, CROWDS.rings)).toBe(1)
  expect(crowdShare([glow(0, 0.42), glow(0, 0)], 0, CROWDS.rings)).toBe(1)
})
