/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Moonbell Manor',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Rules ---
  maxHarmony: {
    value: 100,
    type: 'number',
    label: 'Max Manor Harmony',
    group: 'Rules',
    min: 60,
    max: 160,
    step: 10,
  },
  shiftDuration: {
    value: 70,
    type: 'number',
    label: 'Shift Duration (s)',
    group: 'Rules',
    min: 45,
    max: 110,
    step: 5,
  },
  guestPatienceBase: {
    value: 30,
    type: 'number',
    label: 'Guest Patience (s)',
    group: 'Rules',
    min: 18,
    max: 45,
    step: 2,
  },
  hauntIntervalBase: {
    value: 11,
    type: 'number',
    label: 'Poltergeist Interval (s)',
    group: 'Rules',
    min: 6,
    max: 20,
    step: 1,
  },
  playerSpeed: {
    value: 6.8,
    type: 'number',
    label: 'Caretaker Speed',
    group: 'Rules',
    min: 4.5,
    max: 10.0,
    step: 0.5,
  },
  dashSpeedMultiplier: {
    value: 2.1,
    type: 'number',
    label: 'Dash Speed Multiplier',
    group: 'Rules',
    min: 1.5,
    max: 3.0,
    step: 0.1,
  },
  interactRadius: {
    value: 2.75,
    type: 'number',
    label: 'Action Reach Radius',
    group: 'Rules',
    min: 2.0,
    max: 4.0,
    step: 0.25,
  },
  scorePerServe: {
    value: 150,
    type: 'number',
    label: 'Base Offering Score',
    group: 'Rules',
    min: 50,
    max: 300,
    step: 25,
  },

  // --- Controls ---
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
    min: 0.05,
    max: 0.3,
    step: 0.01,
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Stick Curve',
    group: 'CONTROLS',
    min: 1.0,
    max: 2.2,
    step: 0.1,
  },
  steerRate: {
    value: 14,
    type: 'number',
    label: 'Move Acceleration Rate',
    group: 'CONTROLS',
    min: 6,
    max: 24,
    step: 1,
  },
  steerReturnRate: {
    value: 18,
    type: 'number',
    label: 'Move Stop Rate',
    group: 'CONTROLS',
    min: 8,
    max: 28,
    step: 1,
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Stick Radius (px)',
    group: 'CONTROLS',
    min: 44,
    max: 72,
    step: 2,
  },
  dashDuration: {
    value: 0.24,
    type: 'number',
    label: 'Dash Duration (s)',
    group: 'CONTROLS',
  },
  dashCooldown: {
    value: 1.35,
    type: 'number',
    label: 'Dash Cooldown (s)',
    group: 'CONTROLS',
  },
  bellCooldown: {
    value: 1.2,
    type: 'number',
    label: 'Spectral Bell Cooldown (s)',
    group: 'CONTROLS',
  },

  // --- Camera ---
  fov: {
    value: 48,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 35,
    max: 75,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 12.2,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 11.4,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals / Theme ---
  backgroundColor: {
    value: '#0e0b1c',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#f5b041',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Lora', Georgia, 'Times New Roman', serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#2b2242',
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
    max: 4,
    step: 0.1,
  },
  sunColor: {
    value: '#86a2d4',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.0,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 8,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#42528a',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#26182c',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 0.85,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.6,
    max: 2.5,
    step: 0.1,
  },

  // --- Physics ---
  gravity: {
    value: -18,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: -5,
    step: 1,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.34,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.78,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG

export function getConfig<K extends ConfigKey>(key: K): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value
}

// ============================================================================
// MOONBELL MANOR RULES & SHIFT PROGRESSION
// ============================================================================

export const TOTAL_SHIFTS = 5
export const MAX_UPGRADE_LEVEL = 5
export const MAX_BOND_LEVEL = 10

export interface ShiftConfig {
  shift: number
  name: string
  subtitle: string
  durationBonus: number
  targetServes: number
  spawnInterval: number
  maxConcurrentGuests: number
  patienceScale: number
  hauntIntervalScale: number
  keepsakeChance: number
  blessedChance: number
  duoChance: number
  vipGuaranteed: boolean
}

export const SHIFT_CONFIGS: readonly ShiftConfig[] = [
  {
    shift: 1,
    name: 'Candlelight Parlor',
    subtitle: 'Open ritual altar and symmetrical parlor loop.',
    durationBonus: 0,
    targetServes: 5,
    spawnInterval: 6.0,
    maxConcurrentGuests: 2,
    patienceScale: 1.15,
    hauntIntervalScale: 1.25,
    keepsakeChance: 0.24,
    blessedChance: 0.22,
    duoChance: 0.0,
    vipGuaranteed: false,
  },
  {
    shift: 2,
    name: 'Moonlit Conservatory',
    subtitle: 'Central apothecary island with four corner booths.',
    durationBonus: 5,
    targetServes: 7,
    spawnInterval: 5.3,
    maxConcurrentGuests: 3,
    patienceScale: 1.04,
    hauntIntervalScale: 1.02,
    keepsakeChance: 0.24,
    blessedChance: 0.24,
    duoChance: 0.22,
    vipGuaranteed: true,
  },
  {
    shift: 3,
    name: 'Arcane Library',
    subtitle: 'Split alchemy counters and central bookcase divider.',
    durationBonus: 10,
    targetServes: 9,
    spawnInterval: 4.8,
    maxConcurrentGuests: 3,
    patienceScale: 0.96,
    hauntIntervalScale: 0.9,
    keepsakeChance: 0.26,
    blessedChance: 0.26,
    duoChance: 0.26,
    vipGuaranteed: true,
  },
  {
    shift: 4,
    name: 'Phantom Banquet Hall',
    subtitle: 'North/South ritual altars split by a gliding haunted screen.',
    durationBonus: 12,
    targetServes: 11,
    spawnInterval: 4.3,
    maxConcurrentGuests: 4,
    patienceScale: 0.9,
    hauntIntervalScale: 0.8,
    keepsakeChance: 0.26,
    blessedChance: 0.28,
    duoChance: 0.28,
    vipGuaranteed: true,
  },
  {
    shift: 5,
    name: 'Grand Starlight Atrium',
    subtitle: '360° spectral moon-fountain racetrack and tri-point stations.',
    durationBonus: 15,
    targetServes: 13,
    spawnInterval: 3.9,
    maxConcurrentGuests: 4,
    patienceScale: 0.86,
    hauntIntervalScale: 0.74,
    keepsakeChance: 0.28,
    blessedChance: 0.3,
    duoChance: 0.3,
    vipGuaranteed: true,
  },
]
