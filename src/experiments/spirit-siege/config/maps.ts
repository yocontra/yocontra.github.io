import type { DailyTwistId, HouseMapDef } from '../types.ts'
import { ADVANCED_MAPS } from './mapsAdvanced.ts'
import { BEGINNER_MAPS } from './mapsBeginner.ts'
import { EXPERT_MAPS } from './mapsExpert.ts'
import { INTERMEDIATE_MAPS } from './mapsIntermediate.ts'

/**
 * 24 Handcrafted, Structurally Unique Haunted House Estates across 4 Difficulty Tiers & 6 Biomes.
 * Every waypoint sits on exact even grid coordinates (col * 2, row * 2) in [-16..16] x [-10..10].
 */
export const STORY_MAPS: HouseMapDef[] = [
  ...BEGINNER_MAPS,
  ...INTERMEDIATE_MAPS,
  ...ADVANCED_MAPS,
  ...EXPERT_MAPS,
]

export function getMapForLevel(level: number, dailyTwist: DailyTwistId = 'none'): HouseMapDef {
  const idx = Math.max(0, Math.min(STORY_MAPS.length - 1, level - 1))
  const base = STORY_MAPS[idx] ?? STORY_MAPS[0]
  if (!base) {
    throw new Error('Spirit Siege requires at least one story map')
  }
  if (dailyTwist === 'none') {
    return base
  }

  const waves = base.waves.map((w, wIdx) => {
    const groups = w.groups.map((g) => ({ ...g }))
    if (dailyTwist === 'foggy_night' && wIdx >= 2 && wIdx % 2 === 0) {
      groups.push({
        type: 'sneaky',
        count: Math.min(10, 3 + Math.floor(wIdx * 0.45)),
        interval: 0.72,
        pathIndex: wIdx % base.paths.length,
      })
    }
    if (dailyTwist === 'double_boss' && (wIdx === 14 || wIdx === base.waves.length - 1)) {
      groups.push({
        type: 'boss',
        count: 1,
        interval: 2.4,
        pathIndex: base.paths.length > 1 ? 1 : 0,
      })
    }
    return { ...w, groups }
  })

  return { ...base, waves }
}
