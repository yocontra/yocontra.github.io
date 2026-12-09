import type { DailyTwistId, HouseMapDef, WaveDef, WaveSpawnGroup } from '../types.ts'

export const STORY_CAMPAIGN_ROUNDS = 20
export const CENTURY_MILESTONE_ROUND = 100

interface EndlessWaveCtx {
  roundNumber: number
  extra: number
  tight: number
  isWallEra: boolean
  p: (i: number) => number
}

function buildCenturyWave(p: (i: number) => number): WaveDef {
  return {
    clearBonus: 500,
    groups: [
      { type: 'dreadnought', count: 6, interval: 1.55, pathIndex: p(0), armored: true },
      { type: 'boss', count: 4, interval: 1.85, pathIndex: p(1), armored: true },
      { type: 'wraith_knight', count: 14, interval: 0.36, pathIndex: p(2), armored: true },
      { type: 'ship', count: 6, interval: 1.25, pathIndex: p(3), armored: true },
      {
        type: 'porcelain',
        count: 12,
        interval: 0.32,
        pathIndex: p(0),
        armored: true,
        cloaked: true,
      },
    ],
  }
}

function buildMegaFleetWave({
  roundNumber,
  extra,
  isWallEra,
  p,
}: EndlessWaveCtx): WaveSpawnGroup[] {
  return [
    {
      type: 'dreadnought',
      count: Math.min(8, 2 + Math.floor(extra / 12)),
      interval: Math.max(1.35, 2.9 - extra * 0.022),
      pathIndex: p(0),
      armored: roundNumber >= 30,
    },
    {
      type: 'wraith_knight',
      count: Math.min(16, 4 + Math.floor(extra * 0.18)),
      interval: Math.max(0.32, 0.86 - extra * 0.008),
      pathIndex: p(1),
      armored: roundNumber >= 30,
    },
    {
      type: 'boss',
      count: Math.min(5, 1 + Math.floor(extra / 16)),
      interval: Math.max(1.4, 2.6 - extra * 0.018),
      pathIndex: p(2),
      armored: roundNumber >= 40,
    },
    {
      type: 'porcelain',
      count: Math.min(14, 7 + Math.floor(extra * 0.12)),
      interval: Math.max(0.3, 0.62 - extra * 0.005),
      pathIndex: p(3),
      armored: true,
      cloaked: isWallEra,
    },
  ]
}

function buildBossRoundWave(
  roundNumber: number,
  extra: number,
  p: (i: number) => number,
): WaveSpawnGroup[] {
  return [
    {
      type: 'dreadnought',
      count: Math.min(6, 1 + Math.floor(extra / 14)),
      interval: Math.max(1.5, 3.1 - extra * 0.022),
      pathIndex: p(0),
      armored: roundNumber >= 35,
    },
    {
      type: 'ship',
      count: Math.min(7, 2 + Math.floor(extra / 11)),
      interval: Math.max(1.15, 2.0 - extra * 0.012),
      pathIndex: p(1),
      armored: true,
    },
    {
      type: 'boss',
      count: Math.min(4, 1 + Math.floor(extra / 22)),
      interval: 2.1,
      pathIndex: p(2),
      armored: roundNumber >= 55,
    },
    {
      type: 'wraith_knight',
      count: Math.min(12, 3 + Math.floor(extra * 0.14)),
      interval: Math.max(0.38, 0.78 - extra * 0.006),
      pathIndex: p(0),
      armored: roundNumber >= 45,
    },
  ]
}

function buildThemeOneGroups({
  roundNumber,
  extra,
  tight,
  isWallEra,
  p,
}: EndlessWaveCtx): WaveSpawnGroup[] {
  const groups: WaveSpawnGroup[] = [
    {
      type: 'porcelain',
      count: Math.min(14, 6 + Math.floor(extra * 0.14)),
      interval: Math.max(0.32, tight * 1.1),
      pathIndex: p(0),
      armored: true,
      cloaked: isWallEra,
    },
    {
      type: 'ember',
      count: Math.min(14, 8 + Math.floor(extra * 0.12)),
      interval: Math.max(0.24, tight * 0.85),
      pathIndex: p(1),
      armored: true,
    },
    {
      type: 'frost',
      count: Math.min(14, 8 + Math.floor(extra * 0.12)),
      interval: Math.max(0.24, tight * 0.85),
      pathIndex: p(2),
      cloaked: true,
      armored: roundNumber >= 50,
    },
    {
      type: 'iron',
      count: Math.min(12, 6 + Math.floor(extra * 0.1)),
      interval: 0.44,
      pathIndex: p(0),
      armored: true,
      cloaked: roundNumber >= 60,
    },
  ]
  if (isWallEra) {
    groups.push({
      type: 'dreadnought',
      count: Math.min(4, 1 + Math.floor((roundNumber - 70) / 10)),
      interval: 2.2,
      pathIndex: p(1),
      armored: true,
    })
  }
  return groups
}

function buildThemeTwoGroups(
  roundNumber: number,
  extra: number,
  p: (i: number) => number,
): WaveSpawnGroup[] {
  const groups: WaveSpawnGroup[] = [
    {
      type: 'ship',
      count: Math.min(8, 2 + Math.floor(extra / 9)),
      interval: Math.max(1.05, 2.35 - extra * 0.018),
      pathIndex: p(0),
      armored: roundNumber >= 26,
    },
  ]
  if (roundNumber >= 27) {
    groups.push({
      type: 'dreadnought',
      count: Math.min(5, 1 + Math.floor((roundNumber - 25) / 16)),
      interval: Math.max(1.7, 2.9 - extra * 0.016),
      pathIndex: p(1),
      armored: roundNumber >= 47,
    })
  }
  groups.push(
    {
      type: 'split',
      count: Math.min(14, 8 + Math.floor(extra * 0.12)),
      interval: 0.38,
      pathIndex: p(2),
      cloaked: true,
      armored: roundNumber >= 55,
    },
    {
      type: 'porcelain',
      count: Math.min(12, 5 + Math.floor(extra * 0.12)),
      interval: 0.52,
      pathIndex: p(0),
      armored: true,
    },
  )
  return groups
}

function buildThemeThreeGroups(
  roundNumber: number,
  extra: number,
  p: (i: number) => number,
): WaveSpawnGroup[] {
  const groups: WaveSpawnGroup[] = [
    {
      type: 'wraith_knight',
      count: Math.min(16, 4 + Math.floor(extra * 0.2)),
      interval: Math.max(0.34, 0.96 - extra * 0.01),
      pathIndex: p(0),
      armored: roundNumber >= 28,
    },
    {
      type: 'sneaky',
      count: Math.min(16, 10 + Math.floor(extra * 0.12)),
      interval: 0.28,
      pathIndex: p(1),
      armored: true,
    },
    {
      type: 'regen',
      count: Math.min(14, 8 + Math.floor(extra * 0.12)),
      interval: 0.4,
      pathIndex: p(2),
      cloaked: true,
      armored: true,
    },
  ]
  if (roundNumber >= 53) {
    groups.push({
      type: 'ship',
      count: Math.min(6, 2 + Math.floor((roundNumber - 50) / 14)),
      interval: 1.6,
      pathIndex: p(3),
      armored: true,
    })
  }
  return groups
}

function buildThemeFourGroups({
  roundNumber,
  extra,
  tight,
  isWallEra,
  p,
}: EndlessWaveCtx): WaveSpawnGroup[] {
  return [
    {
      type: 'dreadnought',
      count: Math.min(6, 1 + Math.floor(extra / 13)),
      interval: Math.max(1.6, 2.8 - extra * 0.018),
      pathIndex: p(0),
      armored: roundNumber >= 34,
    },
    {
      type: 'porcelain',
      count: Math.min(14, 7 + Math.floor(extra * 0.12)),
      interval: Math.max(0.3, tight * 0.95),
      pathIndex: p(1),
      armored: true,
      cloaked: isWallEra,
    },
    {
      type: 'regen',
      count: Math.min(14, 8 + Math.floor(extra * 0.12)),
      interval: 0.38,
      pathIndex: p(2),
      armored: true,
      cloaked: roundNumber >= 44,
    },
    {
      type: 'wraith_knight',
      count: Math.min(12, 3 + Math.floor(extra * 0.14)),
      interval: Math.max(0.42, 0.82 - extra * 0.006),
      pathIndex: p(3),
      armored: roundNumber >= 40,
    },
  ]
}

function buildThemedEndlessWave(ctx: EndlessWaveCtx): WaveSpawnGroup[] {
  const theme = ctx.roundNumber % 5
  if (theme === 1) {
    return buildThemeOneGroups(ctx)
  }
  if (theme === 2) {
    return buildThemeTwoGroups(ctx.roundNumber, ctx.extra, ctx.p)
  }
  if (theme === 3) {
    return buildThemeThreeGroups(ctx.roundNumber, ctx.extra, ctx.p)
  }
  return buildThemeFourGroups(ctx)
}

/**
 * Generates any Round 1..Infinity for the 20-Round Campaign and Endless Freeplay.
 */
export function getWaveDefForRound(
  mapDef: HouseMapDef,
  roundNumber: number,
  dailyTwist: DailyTwistId = 'none',
): WaveDef {
  if (roundNumber >= 1 && roundNumber <= mapDef.waves.length) {
    const waveDef = mapDef.waves[roundNumber - 1]
    if (waveDef) {
      return waveDef
    }
  }

  const extra = Math.max(1, roundNumber - mapDef.waves.length)
  const paths = mapDef.paths.length
  const p = (i: number): number => i % paths
  const ctx: EndlessWaveCtx = {
    roundNumber,
    extra,
    tight: Math.max(0.18, 0.54 - extra * 0.0055),
    isWallEra: roundNumber >= 75,
    p,
  }

  if (roundNumber === CENTURY_MILESTONE_ROUND) {
    return buildCenturyWave(p)
  }

  let groups: WaveSpawnGroup[]
  if (roundNumber % 10 === 0) {
    groups = buildMegaFleetWave(ctx)
  } else if (roundNumber % 5 === 0) {
    groups = buildBossRoundWave(roundNumber, extra, p)
  } else {
    groups = buildThemedEndlessWave(ctx)
  }

  if (dailyTwist === 'foggy_night') {
    groups.push({
      type: 'sneaky',
      count: Math.min(10, 5 + Math.floor(extra * 0.1)),
      interval: 0.46,
      pathIndex: p(roundNumber),
    })
  }

  return {
    groups,
    clearBonus: 48 + Math.min(115, Math.round(roundNumber * 1.6)),
  }
}
