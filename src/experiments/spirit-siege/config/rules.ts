import type { DifficultyId } from '../types.ts'
import { STORY_MAPS } from './maps.ts'

export const STORY_CAMPAIGN_ROUNDS = 20
export const CENTURY_MILESTONE_ROUND = 100
/** A continued run holds the field for this long before the ghosts walk again. */
export const CONTINUE_GRACE_SEC = 2

const num = (
  value: number,
  label: string,
  group: string,
  bounds?: readonly [number, number, number],
) => ({
  value,
  type: 'number' as const,
  label,
  group,
  ...(bounds ? { min: bounds[0], max: bounds[1], step: bounds[2] } : {}),
})
const fld = <T extends string | boolean>(
  value: T,
  type: T extends boolean ? 'boolean' : 'string' | 'color',
  label: string,
  group: string,
) => ({
  value,
  type,
  label,
  group,
})

/** Game configuration schema. */
export const CONFIG = {
  title: fld('Spirit Siege', 'string', 'Game Title', 'Game'),
  baseCanvasWidth: num(1280, 'Base Canvas Width', 'Game'),
  baseCanvasHeight: num(720, 'Base Canvas Height', 'Game'),
  startingHouseHealth: num(20, 'House Health', 'Rules', [5, 30, 1]),
  startingCoins: num(180, 'Starting Ghost Coins', 'Rules', [90, 260, 10]),
  ghostSpeedScale: num(1.0, 'Ghost Speed', 'Rules', [0.6, 1.6, 0.1]),
  towerDamageScale: num(1.0, 'Tower Power', 'Rules', [0.6, 1.8, 0.1]),
  shockBellCooldown: num(14, 'Shock Bell Recharge (s)', 'Rules', [10, 36, 2]),
  speedBoostCooldown: num(16, 'Speed Boost Recharge (s)', 'Rules', [12, 40, 2]),
  autoStartWaves: fld(false, 'boolean', 'Auto-Start Waves', 'Rules'),
  fov: num(46, 'Field of View', 'Camera', [30, 80, 2]),
  cameraX: num(0, 'Camera X', 'Camera'),
  cameraY: num(27, 'Camera Y', 'Camera'),
  cameraZ: num(25, 'Camera Z', 'Camera'),
  backgroundColor: fld('#1b3054', 'color', 'Background Color', 'Visuals'),
  primaryColor: fld('#fbbf24', 'color', 'Primary Color', 'Visuals'),
  fontFamily: fld(
    "'Crimson Pro', 'Spectral', Georgia, 'Times New Roman', serif",
    'string',
    'Font Family',
    'Visuals',
  ),
  ambientColor: fld('#384e7d', 'color', 'Ambient Light Color', 'Visuals'),
  ambientIntensity: num(0.36, 'Ambient Intensity', 'Visuals', [0.1, 4.0, 0.1]),
  sunColor: fld('#f5e6cc', 'color', 'Moonlight Color', 'Visuals'),
  sunIntensity: num(6.4, 'Moonlight Intensity', 'Visuals', [3.0, 9.0, 0.2]),
  hemiSkyColor: fld('#7296e6', 'color', 'Hemisphere Sky Color', 'Visuals'),
  hemiGroundColor: fld('#241f3c', 'color', 'Hemisphere Ground Color', 'Visuals'),
  hemiIntensity: num(0.5, 'Hemisphere Intensity', 'Visuals', [0.1, 3.0, 0.1]),
  cameraPanSpeed: num(14, 'Camera Pan Speed', 'CONTROLS', [6, 24, 1]),
  touchDeadZone: num(0.14, 'Touch Dead Zone', 'CONTROLS'),
  touchSteerExpo: num(1.5, 'Touch Response Curve', 'CONTROLS'),
  gravity: num(-9.81, 'Gravity', 'Physics', [-30, 0, 0.5]),
  targetFPS: num(60, 'Target FPS', 'System'),
  stepMs: num(1000 / 60, 'Step MS', 'System'),
  maxSubSteps: num(5, 'Max Sub Steps', 'System'),
  defaultMusicVolume: num(0.26, 'Default Music Volume', 'Audio', [0, 1, 0.05]),
  defaultSfxVolume: num(0.78, 'Default SFX Volume', 'Audio', [0, 1, 0.05]),
}

/** Gets a configuration value by key. */
export function getConfig<K extends keyof typeof CONFIG>(key: K): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value
}

export const TOTAL_STORY_LEVELS = STORY_MAPS.length

export interface DifficultySpec {
  id: DifficultyId
  label: string
  houseHpScale: number
  ghostHpScale: number
  ghostSpeedScale: number
  costScale: number
  scoreMult: number
  gemMult: number
  accentColor: string
}

export const DIFFICULTY_SPECS = Object.fromEntries(
  [
    'normal|Normal|1|1|1|1|1|1|#38bdf8',
    'hard|Hard|0.6|1.28|1.15|1.1|1.5|1.5|#fb923c',
    'nightmare|Nightmare|0.25|1.55|1.26|1.2|2.2|2|#f87171',
  ].map((row) => {
    const [id, label, ...vals] = row.split('|')
    const [houseHpScale, ghostHpScale, ghostSpeedScale, costScale, scoreMult, gemMult] =
      vals.map(Number)
    return [
      id,
      {
        id,
        label,
        houseHpScale,
        ghostHpScale,
        ghostSpeedScale,
        costScale,
        scoreMult,
        gemMult,
        accentColor: vals[6],
      },
    ]
  }),
) as Record<DifficultyId, DifficultySpec>

export const DIFFICULTY_ORDER: DifficultyId[] = ['normal', 'hard', 'nightmare']
