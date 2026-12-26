const num = (value: number, label: string, group: string, r?: readonly [number, number, number]) =>
  r
    ? { value, type: 'number' as const, label, group, min: r[0], max: r[1], step: r[2] }
    : { value, type: 'number' as const, label, group }
const str = (value: string, label: string, group: string) => ({
  value,
  type: 'string' as const,
  label,
  group,
})
const col = (value: string, label: string, group: string) => ({
  value,
  type: 'color' as const,
  label,
  group,
})

/** Game configuration schema. */
export const CONFIG = {
  title: str('Moonbell Manor', 'Game Title', 'GAME'),
  baseCanvasWidth: num(1280, 'Base Canvas Width', 'GAME'),
  baseCanvasHeight: num(720, 'Base Canvas Height', 'GAME'),

  maxHarmony: num(100, 'Max Manor Harmony', 'Rules', [60, 160, 10]),
  shiftDuration: num(70, 'Shift Duration (s)', 'Rules', [45, 110, 5]),
  guestPatienceBase: num(30, 'Guest Patience (s)', 'Rules', [18, 45, 2]),
  hauntIntervalBase: num(11, 'Poltergeist Interval (s)', 'Rules', [6, 20, 1]),
  playerSpeed: num(6.8, 'Caretaker Speed', 'Rules', [4.5, 10.0, 0.5]),
  dashSpeedMultiplier: num(2.1, 'Dash Speed Multiplier', 'Rules', [1.5, 3.0, 0.1]),
  interactRadius: num(2.75, 'Action Reach Radius', 'Rules', [2.0, 4.0, 0.25]),
  scorePerServe: num(150, 'Base Offering Score', 'Rules', [50, 300, 25]),

  touchDeadZone: num(0.14, 'Touch Dead Zone', 'CONTROLS', [0.05, 0.3, 0.01]),
  touchSteerExpo: num(1.5, 'Touch Stick Curve', 'CONTROLS', [1.0, 2.2, 0.1]),
  steerRate: num(14, 'Move Acceleration Rate', 'CONTROLS', [6, 24, 1]),
  steerReturnRate: num(18, 'Move Stop Rate', 'CONTROLS', [8, 28, 1]),
  stickRadiusPx: num(58, 'Stick Radius (px)', 'CONTROLS', [44, 72, 2]),
  dashDuration: num(0.24, 'Dash Duration (s)', 'CONTROLS'),
  dashCooldown: num(1.35, 'Dash Cooldown (s)', 'CONTROLS'),
  bellCooldown: num(1.2, 'Spectral Bell Cooldown (s)', 'CONTROLS'),

  fov: num(48, 'Field of View', 'Camera', [35, 75, 2]),
  cameraX: num(0, 'Camera X', 'Camera'),
  cameraY: num(12.2, 'Camera Y', 'Camera'),
  cameraZ: num(11.4, 'Camera Z', 'Camera'),

  backgroundColor: col('#0e0b1c', 'Background Color', 'THEME'),
  primaryColor: col('#f5b041', 'Primary Color', 'THEME'),
  fontFamily: str("'Lora', Georgia, 'Times New Roman', serif", 'Font Family', 'THEME'),
  ambientColor: col('#342852', 'Ambient Light Color', 'Visuals'),
  ambientIntensity: num(1.45, 'Ambient Intensity', 'Visuals', [1.2, 4, 0.1]),
  sunColor: col('#86a2d4', 'Sun Color', 'Visuals'),
  sunIntensity: num(2.75, 'Sun Intensity', 'Visuals', [2.5, 8, 0.2]),
  hemiSkyColor: col('#5670b0', 'Hemisphere Sky Color', 'Visuals'),
  hemiGroundColor: col('#5a3420', 'Hemisphere Ground Color', 'Visuals'),
  hemiIntensity: num(1.05, 'Hemisphere Intensity', 'Visuals', [0.6, 2.5, 0.1]),

  gravity: num(-18, 'Gravity', 'Physics', [-30, -5, 1]),

  targetFPS: num(60, 'Target FPS', 'SYSTEM'),
  stepMs: num(1000 / 60, 'Step MS', 'SYSTEM'),
  maxSubSteps: num(5, 'Max Sub Steps', 'SYSTEM'),

  defaultMusicVolume: num(0.34, 'Default Music Volume', 'AUDIO', [0, 1, 0.05]),
  defaultSfxVolume: num(0.78, 'Default SFX Volume', 'AUDIO', [0, 1, 0.05]),
}

export type ConfigKey = keyof typeof CONFIG
export const getConfig = <K extends ConfigKey>(key: K): (typeof CONFIG)[K]['value'] =>
  CONFIG[key].value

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

export const SHIFT_CONFIGS: readonly ShiftConfig[] = (
  [
    [
      1,
      'Candlelight Parlor',
      'Open ritual altar and symmetrical parlor loop.',
      [0, 5, 6.0, 2, 1.15, 1.25, 0.24, 0.22, 0.0, false],
    ],
    [
      2,
      'Moonlit Conservatory',
      'Central apothecary island with four corner booths.',
      [5, 7, 5.3, 3, 1.04, 1.02, 0.24, 0.24, 0.22, true],
    ],
    [
      3,
      'Arcane Library',
      'Split alchemy counters and central bookcase divider.',
      [10, 9, 4.8, 3, 0.96, 0.9, 0.26, 0.26, 0.26, true],
    ],
    [
      4,
      'Phantom Banquet Hall',
      'North/South ritual altars split by a gliding haunted screen.',
      [12, 11, 4.3, 4, 0.9, 0.8, 0.26, 0.28, 0.28, true],
    ],
    [
      5,
      'Grand Starlight Atrium',
      '360° spectral moon-fountain racetrack and tri-point stations.',
      [15, 13, 3.9, 4, 0.86, 0.74, 0.28, 0.3, 0.3, true],
    ],
  ] as const
).map(
  ([
    shift,
    name,
    subtitle,
    [
      durationBonus,
      targetServes,
      spawnInterval,
      maxConcurrentGuests,
      patienceScale,
      hauntIntervalScale,
      keepsakeChance,
      blessedChance,
      duoChance,
      vipGuaranteed,
    ],
  ]) => ({
    shift,
    name,
    subtitle,
    durationBonus,
    targetServes,
    spawnInterval,
    maxConcurrentGuests,
    patienceScale,
    hauntIntervalScale,
    keepsakeChance,
    blessedChance,
    duoChance,
    vipGuaranteed,
  }),
)
