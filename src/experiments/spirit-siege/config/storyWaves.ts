import type { MapTier, WaveDef } from '../types.ts'

interface StoryWaveCtx {
  tier: MapTier
  isAdv: boolean
  p: (i: number) => number
  c: (n: number) => number
  iv: (base: number) => number
}

function buildActOneWaves({ p, c, iv }: StoryWaveCtx): WaveDef[] {
  return [
    {
      clearBonus: 28,
      groups: [
        { type: 'lantern', count: c(7), interval: iv(0.92), pathIndex: p(0) },
        { type: 'fast', count: c(4), interval: iv(0.76), pathIndex: p(1) },
      ],
    },
    {
      clearBonus: 32,
      groups: [
        { type: 'lantern', count: c(9), interval: iv(0.76), pathIndex: p(0) },
        { type: 'fast', count: c(7), interval: iv(0.62), pathIndex: p(1) },
      ],
    },
    {
      clearBonus: 36,
      groups: [
        { type: 'lantern', count: c(9), interval: iv(0.7), pathIndex: p(0) },
        { type: 'iron', count: c(5), interval: iv(0.95), pathIndex: p(1) },
        { type: 'fast', count: c(6), interval: iv(0.56), pathIndex: p(0) },
      ],
    },
    {
      clearBonus: 40,
      groups: [
        { type: 'sneaky', count: c(7), interval: iv(0.72), pathIndex: p(0) },
        { type: 'fast', count: c(9), interval: iv(0.5), pathIndex: p(1) },
        { type: 'lantern', count: c(7), interval: iv(0.64), pathIndex: p(2) },
      ],
    },
    {
      clearBonus: 48,
      groups: [
        { type: 'ember', count: c(6), interval: iv(0.76), pathIndex: p(0) },
        { type: 'frost', count: c(6), interval: iv(0.76), pathIndex: p(1) },
        { type: 'heavy', count: c(3), interval: iv(1.15), pathIndex: p(0) },
      ],
    },
  ]
}

function buildActTwoWaves({ tier, isAdv, p, c, iv }: StoryWaveCtx): WaveDef[] {
  const nonBeg = tier !== 'beginner'
  return [
    {
      clearBonus: 50,
      groups: [
        { type: 'regen', count: c(7), interval: iv(0.7), pathIndex: p(0) },
        { type: 'iron', count: c(6), interval: iv(0.74), pathIndex: p(1), armored: true },
        { type: 'fast', count: c(12), interval: iv(0.42), pathIndex: p(2) },
        { type: 'heavy', count: c(2), interval: iv(1.05), pathIndex: p(0) },
      ],
    },
    {
      clearBonus: 54,
      groups: [
        { type: 'split', count: c(7), interval: iv(0.72), pathIndex: p(0) },
        { type: 'sneaky', count: c(8), interval: iv(0.54), pathIndex: p(1), cloaked: true },
        { type: 'fast', count: c(12), interval: iv(0.38), pathIndex: p(2), cloaked: isAdv },
        { type: 'ember', count: c(6), interval: iv(0.62), pathIndex: p(0) },
      ],
    },
    {
      clearBonus: 58,
      groups: [
        { type: 'heavy', count: c(4), interval: iv(0.95), pathIndex: p(0), armored: true },
        { type: 'ember', count: c(8), interval: iv(0.58), pathIndex: p(1), armored: nonBeg },
        { type: 'frost', count: c(8), interval: iv(0.58), pathIndex: p(2), cloaked: true },
        { type: 'iron', count: c(7), interval: iv(0.64), pathIndex: p(0), armored: true },
        { type: 'regen', count: c(6), interval: iv(0.68), pathIndex: p(1) },
      ],
    },
    {
      clearBonus: 62,
      groups: [
        { type: 'heavy', count: c(6), interval: iv(0.88), pathIndex: p(0), armored: true },
        { type: 'split', count: c(8), interval: iv(0.64), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(7),
          interval: iv(0.6),
          pathIndex: p(2),
          armored: true,
          cloaked: nonBeg,
        },
        { type: 'sneaky', count: c(9), interval: iv(0.46), pathIndex: p(0) },
      ],
    },
    {
      clearBonus: 76,
      groups: [
        {
          type: 'ship',
          count: tier === 'expert' ? 2 : 1,
          interval: 2.6,
          pathIndex: p(0),
          armored: isAdv,
        },
        { type: 'heavy', count: c(5), interval: iv(0.86), pathIndex: p(1), armored: true },
        { type: 'ember', count: c(7), interval: iv(0.56), pathIndex: p(2), armored: true },
        { type: 'fast', count: c(12), interval: iv(0.36), pathIndex: p(0), cloaked: true },
      ],
    },
  ]
}

function buildActThreeWaves({ tier, isAdv, p, c, iv }: StoryWaveCtx, pathCount: number): WaveDef[] {
  const nonBeg = tier !== 'beginner'
  return [
    {
      clearBonus: 74,
      groups: [
        { type: 'fast', count: c(14), interval: iv(0.34), pathIndex: p(0), cloaked: true },
        { type: 'sneaky', count: c(11), interval: iv(0.44), pathIndex: p(1), armored: true },
        {
          type: 'iron',
          count: c(8),
          interval: iv(0.6),
          pathIndex: p(2),
          cloaked: true,
          armored: nonBeg,
        },
        { type: 'frost', count: c(8), interval: iv(0.54), pathIndex: p(0), armored: true },
      ],
    },
    {
      clearBonus: 80,
      groups: [
        { type: 'porcelain', count: c(6), interval: iv(1.02), pathIndex: p(0), armored: nonBeg },
        { type: 'regen', count: c(8), interval: iv(0.56), pathIndex: p(1), armored: true },
        { type: 'ember', count: c(8), interval: iv(0.54), pathIndex: p(2), armored: true },
        { type: 'heavy', count: c(5), interval: iv(0.84), pathIndex: p(0), armored: true },
      ],
    },
    {
      clearBonus: 86,
      groups: [
        {
          type: 'ship',
          count: tier === 'beginner' ? 1 : 2,
          interval: 2.7,
          pathIndex: p(0),
          armored: true,
        },
        { type: 'porcelain', count: c(7), interval: iv(0.92), pathIndex: p(1), armored: true },
        {
          type: 'frost',
          count: c(9),
          interval: iv(0.48),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'split', count: c(8), interval: iv(0.56), pathIndex: p(0), armored: true },
      ],
    },
    {
      clearBonus: 92,
      groups: [
        { type: 'ship', count: 2, interval: 2.5, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(6), interval: iv(0.88), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(9),
          interval: iv(0.5),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'heavy', count: c(6), interval: iv(0.76), pathIndex: p(0), armored: true },
      ],
    },
    {
      clearBonus: 112,
      groups: [
        {
          type: 'boss',
          count: 1,
          interval: 2.8,
          pathIndex: p(pathCount >= 2 ? 1 : 0),
          armored: isAdv,
        },
        { type: 'ship', count: 2, interval: 2.6, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(7), interval: iv(0.82), pathIndex: p(2), armored: true },
        { type: 'sneaky', count: c(10), interval: iv(0.42), pathIndex: p(0), armored: true },
      ],
    },
  ]
}

function buildActFourWaves({ tier, isAdv, p, c, iv }: StoryWaveCtx, pathCount: number): WaveDef[] {
  const isBeg = tier === 'beginner'
  const isExp = tier === 'expert'
  return [
    {
      clearBonus: 102,
      groups: [
        {
          type: 'wraith_knight',
          count: isBeg ? 3 : c(4),
          interval: iv(1.18),
          pathIndex: p(0),
          armored: true,
        },
        { type: 'sneaky', count: c(12), interval: iv(0.38), pathIndex: p(1), armored: true },
        {
          type: 'split',
          count: c(9),
          interval: iv(0.54),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        { type: 'ember', count: c(9), interval: iv(0.48), pathIndex: p(0), armored: true },
      ],
    },
    {
      clearBonus: 108,
      groups: [
        { type: 'ship', count: 2, interval: 2.3, pathIndex: p(0), armored: true },
        { type: 'porcelain', count: c(9), interval: iv(0.74), pathIndex: p(1), armored: true },
        {
          type: 'regen',
          count: c(10),
          interval: iv(0.46),
          pathIndex: p(2),
          cloaked: true,
          armored: true,
        },
        {
          type: 'iron',
          count: c(9),
          interval: iv(0.5),
          pathIndex: p(3),
          cloaked: true,
          armored: true,
        },
      ],
    },
    {
      clearBonus: 118,
      groups: [
        { type: 'ship', count: isBeg ? 2 : 3, interval: 2.2, pathIndex: p(0), armored: true },
        {
          type: 'wraith_knight',
          count: isBeg ? 4 : c(5),
          interval: iv(0.96),
          pathIndex: p(1),
          armored: true,
        },
        {
          type: 'porcelain',
          count: c(8),
          interval: iv(0.72),
          pathIndex: p(2),
          armored: true,
          cloaked: isAdv,
        },
        {
          type: 'heavy',
          count: c(8),
          interval: iv(0.68),
          pathIndex: p(0),
          armored: true,
          cloaked: true,
        },
      ],
    },
    {
      clearBonus: 132,
      groups: [
        { type: 'dreadnought', count: 1, interval: 3.2, pathIndex: p(0), armored: !isBeg },
        { type: 'ship', count: 2, interval: 2.3, pathIndex: p(1), armored: true },
        {
          type: 'wraith_knight',
          count: isBeg ? 4 : c(6),
          interval: iv(0.92),
          pathIndex: p(2),
          armored: true,
        },
        {
          type: 'regen',
          count: c(10),
          interval: iv(0.45),
          pathIndex: p(0),
          armored: true,
          cloaked: true,
        },
      ],
    },
    {
      clearBonus: 175,
      groups: [
        {
          type: 'dreadnought',
          count: isExp ? 2 : 1,
          interval: 3.0,
          pathIndex: p(0),
          armored: true,
        },
        {
          type: 'boss',
          count: isExp ? 2 : 1,
          interval: 2.8,
          pathIndex: p(pathCount >= 2 ? 1 : 0),
          armored: true,
        },
        { type: 'ship', count: 2, interval: 2.2, pathIndex: p(2), armored: true },
        {
          type: 'wraith_knight',
          count: isBeg ? 5 : c(6),
          interval: iv(0.85),
          pathIndex: p(3),
          armored: true,
        },
        {
          type: 'porcelain',
          count: c(9),
          interval: iv(0.7),
          pathIndex: p(0),
          armored: true,
          cloaked: isAdv,
        },
        {
          type: 'iron',
          count: c(9),
          interval: iv(0.48),
          pathIndex: p(1),
          cloaked: true,
          armored: true,
        },
      ],
    },
  ]
}

function getTierScale(tier: MapTier): number {
  if (tier === 'beginner') {
    return 1.0
  }
  if (tier === 'intermediate') {
    return 1.07
  }
  if (tier === 'advanced') {
    return 1.14
  }
  return 1.22
}

/**
 * Escalating 20-Round Story Campaign across all 4 Estate Tiers.
 */
export function makeStoryWaves(tier: MapTier, pathCount: number): WaveDef[] {
  const m = getTierScale(tier)
  const ctx: StoryWaveCtx = {
    tier,
    isAdv: tier === 'advanced' || tier === 'expert',
    p: (i: number) => i % pathCount,
    c: (n: number) => Math.max(1, Math.round(n * m)),
    iv: (base: number) => Math.max(0.24, Number((base / Math.sqrt(m)).toFixed(2))),
  }
  return [
    ...buildActOneWaves(ctx),
    ...buildActTwoWaves(ctx),
    ...buildActThreeWaves(ctx, pathCount),
    ...buildActFourWaves(ctx, pathCount),
  ]
}
