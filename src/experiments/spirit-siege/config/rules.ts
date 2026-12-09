import type { DifficultyId } from '../types.ts'
import { STORY_MAPS } from './maps.ts'

export const STORY_CAMPAIGN_ROUNDS = 20
export const CENTURY_MILESTONE_ROUND = 100

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Spirit Siege',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'Game',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'Game',
  },

  // --- Rules ---
  startingHouseHealth: {
    value: 20,
    type: 'number',
    label: 'Sanctuary Health',
    group: 'Rules',
    min: 5,
    max: 30,
    step: 1,
  },
  startingCoins: {
    value: 140,
    type: 'number',
    label: 'Starting Ghost Coins',
    group: 'Rules',
    min: 90,
    max: 260,
    step: 10,
  },
  ghostSpeedScale: {
    value: 1.0,
    type: 'number',
    label: 'Ghost Speed',
    group: 'Rules',
    min: 0.6,
    max: 1.6,
    step: 0.1,
  },
  towerDamageScale: {
    value: 1.0,
    type: 'number',
    label: 'Tower Power',
    group: 'Rules',
    min: 0.6,
    max: 1.8,
    step: 0.1,
  },
  shockBellCooldown: {
    value: 20,
    type: 'number',
    label: 'Shock Bell Recharge (s)',
    group: 'Rules',
    min: 10,
    max: 36,
    step: 2,
  },
  speedBoostCooldown: {
    value: 24,
    type: 'number',
    label: 'Speed Boost Recharge (s)',
    group: 'Rules',
    min: 12,
    max: 40,
    step: 2,
  },
  autoStartWaves: {
    value: false,
    type: 'boolean',
    label: 'Auto-Start Waves',
    group: 'Rules',
  },

  // --- Camera ---
  fov: {
    value: 46,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 30,
    max: 80,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 27,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 25,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals ---
  backgroundColor: {
    value: '#0e172e',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  primaryColor: {
    value: '#fbbf24',
    type: 'color',
    label: 'Primary Color',
    group: 'Visuals',
  },
  fontFamily: {
    value: "'Crimson Pro', 'Spectral', Georgia, 'Times New Roman', serif",
    type: 'string',
    label: 'Font Family',
    group: 'Visuals',
  },
  ambientColor: {
    value: '#253559',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.5,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 4.0,
    step: 0.1,
  },
  sunColor: {
    value: '#d8e9ff',
    type: 'color',
    label: 'Moonlight Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 4.8,
    type: 'number',
    label: 'Moonlight Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 7.0,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#6d94de',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#182133',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.15,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 3.0,
    step: 0.1,
  },

  // --- Controls ---
  cameraPanSpeed: {
    value: 14,
    type: 'number',
    label: 'Camera Pan Speed',
    group: 'CONTROLS',
    min: 6,
    max: 24,
    step: 1,
  },
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Response Curve',
    group: 'CONTROLS',
  },

  // --- Physics ---
  gravity: {
    value: -9.81,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: 0,
    step: 0.5,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'System',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'System',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'System',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.26,
    type: 'number',
    label: 'Default Music Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.78,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
}

/** Type helper for reading values in game code. */
type ConfigKey = keyof typeof CONFIG

/** Gets a configuration value by key. */
export function getConfig<K extends ConfigKey>(key: K): (typeof CONFIG)[K]['value'] {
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

export const DIFFICULTY_SPECS: Record<DifficultyId, DifficultySpec> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    houseHpScale: 1.0,
    ghostHpScale: 1.0,
    ghostSpeedScale: 1.0,
    costScale: 1.0,
    scoreMult: 1.0,
    gemMult: 1.0,
    accentColor: '#38bdf8',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    houseHpScale: 0.6,
    ghostHpScale: 1.28,
    ghostSpeedScale: 1.15,
    costScale: 1.1,
    scoreMult: 1.5,
    gemMult: 1.5,
    accentColor: '#fb923c',
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    houseHpScale: 0.25,
    ghostHpScale: 1.55,
    ghostSpeedScale: 1.26,
    costScale: 1.2,
    scoreMult: 2.2,
    gemMult: 2.0,
    accentColor: '#f87171',
  },
}

export const DIFFICULTY_ORDER: DifficultyId[] = ['normal', 'hard', 'nightmare']
