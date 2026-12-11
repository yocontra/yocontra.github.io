import { LOOP_POINTS } from './loop-points.ts'

const SFX_DIR = '/experiments/out-west/3d/sfx'
const MUSIC_DIR = '/experiments/out-west/3d/music'

export type Pack = 'core' | 'frontier'

export interface FileSfx {
  url: string
  pack: Pack
  trim: number
  start?: number
  loop?: { start: number; end: number }
  grid?: { count: number; step: number; len: number }
}

export interface Layer {
  of: FileName
  trim?: number
  rate?: number
  delay?: number
  diffuse?: boolean
}

const f = (
  name: string,
  trim: number,
  pack: Pack = 'core',
  extra: Partial<FileSfx> = {},
): FileSfx => ({
  url: `${SFX_DIR}/${name}.m4a`,
  pack,
  trim,
  ...extra,
})
const g = (count: number, step: number, len: number) => ({ grid: { count, step, len } })

const FILES = {
  bell: f('bell', 0, 'core', { start: 0.246 }),
  revClose: f('rev_close', 4),
  revTail: f('rev_tail', -3),
  cocking: f('cock', 6),
  hammer: f('hammer', 3),
  holster: f('holster', 4),
  whip: f('whip', 2),
  hitBody: f('hit_body', 1),
  hitWood: f('hit_wood', 0),
  hitDirt: f('hit_dirt', -1),
  ricochet: f('ricochet', 1, 'core', g(4, 1, 0.8)),
  flyby: f('flyby', 0),
  bodyfall: f('bodyfall', 0),
  dirtsteps: f('dirtsteps', 2, 'core', g(6, 0.6, 0.5)),
  woodsteps: f('woodsteps', 2, 'core', g(6, 0.6, 0.5)),
  spursteps: f('spursteps', -5, 'core', g(8, 1, 0.7)),
  shout: f('shout', 2),
  gasp: f('gasp', 0),
  crow: f('crow', 2),
  dog: f('dog', 1),
  hawk: f('hawk', 1.5),
  horse: f('horse', 0),
  door: f('door', 0),
  bottle: f('bottle', 0),
  piano: f('piano', -2),
  heart: f('heart', 1),
  coin: f('coin', 0),
  coins: f('coins', -2),
  register: f('register', -2, 'frontier'),
  deposit: f('deposit', 0, 'frontier'),
  uiPaper: f('ui_paper', 0),
  uiStamp: f('ui_stamp', 2),
  uiTick: f('ui_tick', -6),
  uiBuy: f('ui_buy', 0),
  queueFound: f('queue_found', 0),
  levelUp: f('levelup', -2),
  ghost: f('ghost', 0),
  ghostVanish: f('ghost_vanish', 0),
  respawn: f('respawn', 0, 'frontier'),
  rifle: f('rifle', 4, 'frontier'),
  rifleLever: f('rifle_lever', 0, 'frontier'),
  shotgun: f('shotgun', 3, 'frontier'),
  shotgunLoad: f('shotgun_load', 0, 'frontier'),
  explosion: f('explosion', 4, 'frontier'),
  fuse: f('fuse', -6, 'frontier', { loop: LOOP_POINTS.fuse }),
} as const satisfies Record<string, FileSfx>

export type FileName = keyof typeof FILES

const LAYERED = {
  fire: [{ of: 'revClose' }, { of: 'revTail', delay: 0.012, diffuse: true }],
  fireBig: [
    { of: 'revClose', rate: 0.9, trim: 1 },
    { of: 'revTail', rate: 0.94, trim: 2, delay: 0.015, diffuse: true },
  ],
  rifleFire: [{ of: 'rifle' }, { of: 'revTail', rate: 0.97, trim: -4, delay: 0.02, diffuse: true }],
  shotgunFire: [
    { of: 'shotgun' },
    { of: 'revTail', rate: 0.86, trim: -1, delay: 0.02, diffuse: true },
  ],
} as const satisfies Record<string, readonly Layer[]>

export type SfxName = FileName | keyof typeof LAYERED
export const SFX_FILES: Readonly<Record<FileName, FileSfx>> = FILES
export const SFX_LAYERS: Readonly<Partial<Record<SfxName, readonly Layer[]>>> = LAYERED
export const layersOf = (name: SfxName): readonly Layer[] =>
  SFX_LAYERS[name] ?? [{ of: name as FileName }]

export const PRIORITY: ReadonlySet<SfxName> = new Set<SfxName>([
  'bell',
  'fire',
  'fireBig',
  'revClose',
  'revTail',
  'rifleFire',
  'shotgunFire',
  'explosion',
])

export interface StreamDef {
  url: string
  trim: number
  points?: { start: number; end: number }
}
export interface LoopDef extends StreamDef {
  points: { start: number; end: number }
}

const amb = (file: keyof typeof LOOP_POINTS, trim: number): LoopDef => ({
  url: `${SFX_DIR}/${file}.m4a`,
  trim,
  points: LOOP_POINTS[file],
})

export const LOOPS = {
  wind: amb('amb_wind_day', -7),
  windDusk: amb('amb_wind_dusk', -7),
  windNight: amb('amb_wind_night', -6),
  crickets: amb('amb_crickets', -4),
  saloon: amb('amb_saloon', -8),
  saloonPiano: amb('amb_piano', -6),
  fire_loop: amb('amb_fire', -7),
} as const satisfies Record<string, LoopDef>

export const BUFFER_LOOPS = { fuse: 'fuse' } as const satisfies Record<string, FileName>
export type LoopName = keyof typeof LOOPS | keyof typeof BUFFER_LOOPS

export const MUSIC_TRIM = 5
const song = (file: string, points: { start: number; end: number }, trim = 0): LoopDef => ({
  url: `${MUSIC_DIR}/${file}.m4a`,
  trim: MUSIC_TRIM + trim,
  points,
})

export const SONGS = {
  intro: song('title', LOOP_POINTS.m_title),
  saloon: song('saloon', LOOP_POINTS.m_saloon),
  saloonB: song('saloon_b', LOOP_POINTS.m_saloon_b),
  actDay: song('act_day', LOOP_POINTS.m_act_day),
  actDusk: song('act_dusk', LOOP_POINTS.m_act_dusk),
  actNight: song('act_night', LOOP_POINTS.m_act_night),
  actDayHot: song('act_day_hot', LOOP_POINTS.m_act_day_hot),
  actDuskHot: song('act_dusk_hot', LOOP_POINTS.m_act_dusk_hot),
  actNightHot: song('act_night_hot', LOOP_POINTS.m_act_night_hot),
  duelDay: song('duel_day', LOOP_POINTS.m_duel_day),
  duelDusk: song('duel_dusk', LOOP_POINTS.m_duel_dusk),
  duelNight: song('duel_night', LOOP_POINTS.m_duel_night),
  boss: song('boss', LOOP_POINTS.m_boss),
  tension: song('tension', LOOP_POINTS.m_tension, -3),
  frontier: song('frontier', LOOP_POINTS.m_frontier, -1),
} as const satisfies Record<string, LoopDef>

export type SongName = keyof typeof SONGS

export const DUEL_CUE: Partial<Record<SongName, SongName>> = {
  actDay: 'duelDay',
  actDayHot: 'duelDay',
  actDusk: 'duelDusk',
  actDuskHot: 'duelDusk',
  actNight: 'duelNight',
  actNightHot: 'duelNight',
  boss: 'duelNight',
}

export const SONG_TURNS: Partial<Record<SongName, readonly SongName[]>> = {
  saloon: ['intro', 'saloon', 'saloonB'],
}
export const STREAK_HOT = 3

export function actSong(level: number, day: number, streak = 0): SongName {
  if (level >= 15) {
    return 'boss'
  }
  const band = ['Day', 'Dusk', 'Night'][Number(day >= 0.4) + Number(day >= 0.8)]
  return `act${band}${streak >= STREAK_HOT ? 'Hot' : ''}` as SongName
}

export function winStreak(
  level: number,
  attempts: Readonly<Record<number, number>>,
  best: Readonly<Record<number, unknown>>,
): number {
  if ((attempts[level] ?? 0) > 0) {
    return 0
  }
  let n = 0
  for (let k = level - 1; k >= 0 && attempts[k] === 1 && best[k]; k--) {
    n++
  }
  return n
}

const sting = (file: string): StreamDef => ({ url: `${MUSIC_DIR}/${file}.m4a`, trim: MUSIC_TRIM })
export const STINGS = {
  victoryBig: sting('victory_big'),
  victory: sting('victory'),
  victoryLucky: sting('victory_lucky'),
  defeat: sting('defeat'),
} as const satisfies Record<string, StreamDef>
export type StingName = keyof typeof STINGS

export function victorySting(grade: string): StingName {
  if (grade === 'LIGHTNING' || grade === 'DEADEYE') {
    return 'victoryBig'
  }
  return grade === 'QUICK' || grade === 'STEADY' ? 'victory' : 'victoryLucky'
}

export type UiName =
  | 'uiPaper'
  | 'uiStamp'
  | 'uiTick'
  | 'uiBuy'
  | 'queueFound'
  | 'levelUp'
  | 'ghost'
  | 'ghostVanish'
