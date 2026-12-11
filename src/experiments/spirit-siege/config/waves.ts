import type { DailyTwistId, GhostType, HouseMapDef, WaveDef, WaveSpawnGroup } from '../types.ts'

export const STORY_CAMPAIGN_ROUNDS = 20
export const CENTURY_MILESTONE_ROUND = 100

type GrpRow = readonly [GhostType, number, number, number, boolean?, boolean?]
const toGrps = (rows: readonly (GrpRow | false)[]): WaveSpawnGroup[] =>
  rows
    .filter((r): r is GrpRow => Boolean(r))
    .map(([type, count, interval, pathIndex, armored, cloaked]) => ({
      type,
      count,
      interval,
      pathIndex,
      ...(armored === undefined ? {} : { armored }),
      ...(cloaked === undefined ? {} : { cloaked }),
    }))

function buildEndlessGroups(r: number, ex: number, p: (i: number) => number): WaveSpawnGroup[] {
  const tight = Math.max(0.18, 0.54 - ex * 0.0055)
  const isWall = r >= 75
  const mn = Math.min
  const mx = Math.max
  const fl = Math.floor
  if (r % 10 === 0) {
    return toGrps([
      ['dreadnought', mn(8, 2 + fl(ex / 12)), mx(1.35, 2.9 - ex * 0.022), p(0), r >= 30],
      ['wraith_knight', mn(16, 4 + fl(ex * 0.18)), mx(0.32, 0.86 - ex * 0.008), p(1), r >= 30],
      ['boss', mn(5, 1 + fl(ex / 16)), mx(1.4, 2.6 - ex * 0.018), p(2), r >= 40],
      ['porcelain', mn(14, 7 + fl(ex * 0.12)), mx(0.3, 0.62 - ex * 0.005), p(3), true, isWall],
    ])
  }
  if (r % 5 === 0) {
    return toGrps([
      ['dreadnought', mn(6, 1 + fl(ex / 14)), mx(1.5, 3.1 - ex * 0.022), p(0), r >= 35],
      ['ship', mn(7, 2 + fl(ex / 11)), mx(1.15, 2 - ex * 0.012), p(1), true],
      ['boss', mn(4, 1 + fl(ex / 22)), 2.1, p(2), r >= 55],
      ['wraith_knight', mn(12, 3 + fl(ex * 0.14)), mx(0.38, 0.78 - ex * 0.006), p(0), r >= 45],
    ])
  }
  const theme = r % 5
  if (theme === 1) {
    return toGrps([
      ['porcelain', mn(14, 6 + fl(ex * 0.14)), mx(0.32, tight * 1.1), p(0), true, isWall],
      ['ember', mn(14, 8 + fl(ex * 0.12)), mx(0.24, tight * 0.85), p(1), true],
      ['frost', mn(14, 8 + fl(ex * 0.12)), mx(0.24, tight * 0.85), p(2), r >= 50, true],
      ['iron', mn(12, 6 + fl(ex * 0.1)), 0.44, p(0), true, r >= 60],
      isWall && ['dreadnought', mn(4, 1 + fl((r - 70) / 10)), 2.2, p(1), true],
    ])
  }
  if (theme === 2) {
    return toGrps([
      ['ship', mn(8, 2 + fl(ex / 9)), mx(1.05, 2.35 - ex * 0.018), p(0), r >= 26],
      r >= 27 && [
        'dreadnought',
        mn(5, 1 + fl((r - 25) / 16)),
        mx(1.7, 2.9 - ex * 0.016),
        p(1),
        r >= 47,
      ],
      ['split', mn(14, 8 + fl(ex * 0.12)), 0.38, p(2), r >= 55, true],
      ['porcelain', mn(12, 5 + fl(ex * 0.12)), 0.52, p(0), true],
    ])
  }
  if (theme === 3) {
    return toGrps([
      ['wraith_knight', mn(16, 4 + fl(ex * 0.2)), mx(0.34, 0.96 - ex * 0.01), p(0), r >= 28],
      ['sneaky', mn(16, 10 + fl(ex * 0.12)), 0.28, p(1), true],
      ['regen', mn(14, 8 + fl(ex * 0.12)), 0.4, p(2), true, true],
      r >= 53 && ['ship', mn(6, 2 + fl((r - 50) / 14)), 1.6, p(3), true],
    ])
  }
  return toGrps([
    ['dreadnought', mn(6, 1 + fl(ex / 13)), mx(1.6, 2.8 - ex * 0.018), p(0), r >= 34],
    ['porcelain', mn(14, 7 + fl(ex * 0.12)), mx(0.3, tight * 0.95), p(1), true, isWall],
    ['regen', mn(14, 8 + fl(ex * 0.12)), 0.38, p(2), true, r >= 44],
    ['wraith_knight', mn(12, 3 + fl(ex * 0.14)), mx(0.42, 0.82 - ex * 0.006), p(3), r >= 40],
  ])
}

/** Generates any Round 1..Infinity for the 20-Round Campaign and Endless Freeplay. */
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
  const p = (i: number): number => i % mapDef.paths.length
  if (roundNumber === CENTURY_MILESTONE_ROUND) {
    return {
      clearBonus: 500,
      groups: toGrps([
        ['dreadnought', 6, 1.55, p(0), true],
        ['boss', 4, 1.85, p(1), true],
        ['wraith_knight', 14, 0.36, p(2), true],
        ['ship', 6, 1.25, p(3), true],
        ['porcelain', 12, 0.32, p(0), true, true],
      ]),
    }
  }
  const groups = buildEndlessGroups(roundNumber, extra, p)
  if (dailyTwist === 'foggy_night') {
    groups.push(
      ...toGrps([['sneaky', Math.min(10, 5 + Math.floor(extra * 0.1)), 0.46, p(roundNumber)]]),
    )
  }
  return { groups, clearBonus: 48 + Math.min(115, Math.round(roundNumber * 1.6)) }
}
