/**
 * Spectral Sort — procedural Web Audio score engine.
 *
 * Every campaign level (0..299, 12 chapters x 25 levels), every menu, and every
 * mode gets a deterministic, unique gothic score synthesized in the browser:
 * warm detuned pad, formant choir, organ, celesta/music-box bells, harp
 * arpeggios, warm bass, heartbeat/drum/brush percussion, chimes, stereo
 * panning, procedural convolution reverb, tempo-synced delay, compressor and
 * gentle master filtering. No samples, no dependencies, SSR-safe.
 *
 * Integration:
 *   const music = new MusicEngine()
 *   music.setTrack(levelId)            // safe before any gesture / during SSR
 *   music.setMuted(save.muted)         // persisted desired state
 *   pointerdown / keydown -> music.resume()
 *   music.dispose() on unmount
 */
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic score generator + Web Audio engine
// biome-ignore-all lint/complexity/noExcessiveLinesPerFunction: voice scheduling helpers keep envelope math together
// biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: score generators and graph teardown read linearly with explicit branches
// biome-ignore-all lint/complexity/useMaxParams: synthesis helpers mirror their voice parameters
// biome-ignore-all lint/suspicious/noBitwiseOperators: FNV-1a score hashing and mulberry32 seeded RNG
// biome-ignore-all lint/suspicious/noUnnecessaryConditions: Biome mis-analyzes mutable engine state; guards are runtime-required

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type TrackKind =
  | 'campaign'
  | 'tutorial'
  | 'title'
  | 'chapters'
  | 'levels'
  | 'album'
  | 'daily'
  | 'weekly'
  | 'endless'
  | 'custom'

export type ModeName =
  | 'ionian'
  | 'aeolian'
  | 'dorian'
  | 'phrygian'
  | 'harmonicMinor'
  | 'lydian'
  | 'locrian'
  | 'melodicMinor'
  | 'mixolydian'
  | 'phrygianDominant'
  | 'dorianSharp4'
  | 'hungarianMinor'
  | 'doubleHarmonic'

export type ArpPatternName = 'up' | 'updown' | 'broken' | 'pedal' | 'cascade' | 'wave'

export type PercKind = 'heart' | 'drum' | 'brush' | 'tick' | 'chime'

export interface NoteEvent {
  /** 16th-note step inside the 16-bar looping phrase (0..255). */
  step: number
  /** Absolute MIDI note number. */
  midi: number
  /** Gate length in 16th-note steps (used by sustained voices). */
  durSteps: number
  /** 0..1 dynamic. */
  velocity: number
  /** Stereo placement, -1 (left) .. 1 (right). */
  pan: number
}

export interface PadChordEvent {
  step: number
  durSteps: number
  /** Pad voicing (MIDI notes). */
  notes: readonly number[]
  /** Choir voicing (empty when the chapter has no choir). */
  choir: readonly number[]
  /** Organ voicing (empty when the chapter has no organ). */
  organ: readonly number[]
  gain: number
  seventh: boolean
}

export interface PercEvent {
  step: number
  kind: PercKind
  velocity: number
  pan: number
  /** Present for pitched chimes; 0 for unpitched hits. */
  midi: number
}

export interface TimbreSpec {
  pad: number
  padCutoff: number
  padWave: 'sawtooth' | 'triangle'
  padDetune: number
  choir: number
  organ: number
  bell: number
  bellCutoff: number
  harp: number
  harpCutoff: number
  bass: number
  bassCutoff: number
  perc: number
  percStyle: PercStyle
  chime: number
  reverb: number
  delay: number
  density: number
  melodyDensity: number
  melodyBase: number
  melodySpan: number
  arpRateSteps: number
  arpOctave: number
  arpPattern: ArpPatternName
}

export type PercStyle = 'heart' | 'waltz' | 'march' | 'tick' | 'drone' | 'bell' | 'drive'

export interface TrackPatternInfo {
  melodyMotif: string
  arpPattern: ArpPatternName
  arpRateSteps: number
  bellRegister: number
  density: number
  tempoVariant: number
  rootVariant: number
  progressionRotation: number
  progressionReversed: boolean
}

export interface TrackScore {
  track: number
  kind: TrackKind
  chapter: number
  chapterName: string
  title: string
  seed: number
  bpm: number
  root: number
  rootName: string
  mode: string
  modeKey: ModeName
  scale: readonly number[]
  bars: number
  beatsPerBar: number
  stepsPerBar: number
  totalSteps: number
  baseProgression: readonly number[]
  progression: readonly number[]
  timbre: TimbreSpec
  pattern: TrackPatternInfo
  pads: readonly PadChordEvent[]
  bass: readonly NoteEvent[]
  melody: readonly NoteEvent[]
  arp: readonly NoteEvent[]
  perc: readonly PercEvent[]
  melodyHash: string
  progressionHash: string
  hash: string
}

export interface TrackDescription {
  track: number
  kind: TrackKind
  chapter: number
  chapterName: string
  title: string
  seed: number
  bpm: number
  root: number
  rootName: string
  mode: string
  modeKey: ModeName
  bars: number
  progression: readonly number[]
  melodyMotif: string
  arpPattern: ArpPatternName
  arpRateSteps: number
  bellRegister: number
  density: number
  progressionHash: string
  melodyHash: string
  hash: string
}

export interface MusicDebugInfo {
  track: number
  kind: TrackKind
  bpm: number
  root: number
  rootName: string
  mode: string
  chapter: number
  ctxState: string
  masterGain: number
  muted: boolean
  intensity: number
  scheduledSteps: number
  analyserRms: number
  activeVoices: number
  scoreHash: string
  seed: number
  started: boolean
  disposed: boolean
}

// ---------------------------------------------------------------------------
// Score constants
// ---------------------------------------------------------------------------

const STEPS_PER_BAR = 16
const BARS = 16
const TOTAL_STEPS = STEPS_PER_BAR * BARS
const BARS_PER_SLOT = 2
const SLOT_COUNT = BARS / BARS_PER_SLOT
const CHAPTER_COUNT = 12
const LEVELS_PER_CHAPTER = 25
const CAMPAIGN_LEVELS = CHAPTER_COUNT * LEVELS_PER_CHAPTER

const MASTER_LEVEL = 0.32
const FADE_SECONDS = 0.7
const LOOKAHEAD_SECONDS = 1.8
const SCHEDULER_INTERVAL_MS = 40
const DELAY_WET_BASE = 0.32

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const MODE_DEFS: Record<ModeName, { name: string; intervals: readonly number[] }> = {
  ionian: { name: 'Ionian', intervals: [0, 2, 4, 5, 7, 9, 11] },
  aeolian: { name: 'Aeolian', intervals: [0, 2, 3, 5, 7, 8, 10] },
  dorian: { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  phrygian: { name: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10] },
  harmonicMinor: { name: 'Harmonic minor', intervals: [0, 2, 3, 5, 7, 8, 11] },
  lydian: { name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
  locrian: { name: 'Locrian', intervals: [0, 1, 3, 5, 6, 8, 10] },
  melodicMinor: { name: 'Melodic minor', intervals: [0, 2, 3, 5, 7, 9, 11] },
  mixolydian: { name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10] },
  phrygianDominant: { name: 'Phrygian dominant', intervals: [0, 1, 4, 5, 7, 8, 10] },
  dorianSharp4: { name: 'Dorian #4', intervals: [0, 2, 3, 6, 7, 9, 10] },
  hungarianMinor: { name: 'Hungarian minor', intervals: [0, 2, 3, 6, 7, 8, 11] },
  doubleHarmonic: { name: 'Double harmonic', intervals: [0, 1, 4, 5, 7, 8, 11] },
}

const ARP_PATTERNS: Record<ArpPatternName, readonly number[]> = {
  up: [0, 1, 2, 3],
  updown: [0, 1, 2, 3, 2, 1],
  broken: [0, 2, 1, 3, 0, 3, 1, 2],
  pedal: [0, 2, 0, 1, 0, 3, 0, 2],
  cascade: [3, 2, 1, 0, 1, 2, 3, 2],
  wave: [0, 2, 1, 3, 2, 3, 1, 2],
}

/** Chord-tone degree offsets relative to the chord root (root, third, fifth, octave). */
const CHORD_TONE_OFFSETS: readonly number[] = [0, 2, 4, 7]

const RHYTHM_CELLS: readonly (readonly number[])[] = [
  [0, 8],
  [0, 4, 8, 12],
  [0, 3, 6, 8, 12],
  [0, 6, 8, 14],
  [2, 6, 10, 12],
  [0, 4, 7, 10, 14],
  [0, 2, 8, 10, 12],
  [4, 8, 12],
  [0, 8, 10, 12],
  [0, 5, 10],
  [0, 4, 8, 11, 14],
  [0, 2, 6, 8, 12, 14],
]

const SPARSE_CELL_INDEXES: readonly number[] = [0, 1, 3, 4, 7, 8, 9]
const BUSY_CELL_INDEXES: readonly number[] = [2, 5, 6, 10, 11]

const TEMPO_SHIFTS: readonly number[] = [-4, -2, 0, 2, 4]
const ROOT_SHIFTS: readonly number[] = [-4, -2, 0, 2, 4]

// ---------------------------------------------------------------------------
// Chapter palette (12 distinct modes, tempos, roots, progressions, timbres)
// ---------------------------------------------------------------------------

interface ChapterSpec {
  name: string
  mode: ModeName
  root: number
  bpm: number
  progression: readonly number[]
  timbre: Partial<TimbreSpec>
}

const BASE_TIMBRE: TimbreSpec = {
  pad: 0.7,
  padCutoff: 1400,
  padWave: 'sawtooth',
  padDetune: 7,
  choir: 0.4,
  organ: 0,
  bell: 0.6,
  bellCutoff: 3800,
  harp: 0.55,
  harpCutoff: 2800,
  bass: 0.65,
  bassCutoff: 460,
  perc: 0.4,
  percStyle: 'heart',
  chime: 0.45,
  reverb: 0.55,
  delay: 0.45,
  density: 0.7,
  melodyDensity: 0.6,
  melodyBase: 14,
  melodySpan: 4,
  arpRateSteps: 2,
  arpOctave: 1,
  arpPattern: 'updown',
}

const CHAPTERS: readonly ChapterSpec[] = [
  {
    name: 'The Drawing Room',
    mode: 'aeolian',
    root: 50,
    bpm: 72,
    progression: [0, 5, 2, 6, 0, 3, 5, 4],
    timbre: {
      padWave: 'sawtooth',
      padCutoff: 1250,
      choir: 0.35,
      organ: 0.22,
      bell: 0.62,
      harp: 0.55,
      bass: 0.68,
      perc: 0.38,
      percStyle: 'heart',
      chime: 0.45,
      arpPattern: 'updown',
      melodyDensity: 0.62,
    },
  },
  {
    name: 'The Conservatory',
    mode: 'lydian',
    root: 55,
    bpm: 78,
    progression: [0, 1, 5, 6, 0, 1, 4, 5],
    timbre: {
      padWave: 'triangle',
      padCutoff: 1700,
      pad: 0.55,
      choir: 0.42,
      bell: 0.52,
      bellCutoff: 4400,
      harp: 0.82,
      harpCutoff: 3300,
      bass: 0.55,
      perc: 0.28,
      percStyle: 'tick',
      chime: 0.55,
      arpRateSteps: 1,
      arpPattern: 'cascade',
      arpOctave: 2,
      melodyDensity: 0.58,
      density: 0.82,
    },
  },
  {
    name: 'The Library',
    mode: 'dorian',
    root: 48,
    bpm: 68,
    progression: [0, 3, 6, 3, 0, 5, 3, 4],
    timbre: {
      padCutoff: 1150,
      pad: 0.6,
      choir: 0.28,
      organ: 0.5,
      bell: 0.35,
      harp: 0.72,
      harpCutoff: 2600,
      bass: 0.62,
      perc: 0.26,
      percStyle: 'tick',
      chime: 0.32,
      arpPattern: 'broken',
      arpRateSteps: 2,
      melodyDensity: 0.52,
      density: 0.68,
    },
  },
  {
    name: 'The Ballroom',
    mode: 'harmonicMinor',
    root: 52,
    bpm: 88,
    progression: [0, 5, 4, 0, 3, 5, 4, 0],
    timbre: {
      padCutoff: 1550,
      pad: 0.8,
      padDetune: 9,
      choir: 0.34,
      organ: 0.2,
      bell: 0.45,
      harp: 0.5,
      bass: 0.8,
      bassCutoff: 540,
      perc: 0.55,
      percStyle: 'waltz',
      chime: 0.42,
      arpPattern: 'wave',
      arpRateSteps: 2,
      melodyDensity: 0.68,
      density: 0.8,
    },
  },
  {
    name: 'The Chapel',
    mode: 'phrygian',
    root: 53,
    bpm: 64,
    progression: [0, 5, 1, 0, 0, 3, 1, 0],
    timbre: {
      padWave: 'triangle',
      padCutoff: 1100,
      pad: 0.62,
      choir: 0.72,
      organ: 0.82,
      bell: 0.5,
      bellCutoff: 3400,
      harp: 0.3,
      bass: 0.58,
      perc: 0.18,
      percStyle: 'drone',
      chime: 0.5,
      reverb: 0.72,
      delay: 0.35,
      arpPattern: 'pedal',
      arpRateSteps: 2,
      melodyDensity: 0.42,
      density: 0.58,
    },
  },
  {
    name: 'The Nursery',
    mode: 'melodicMinor',
    root: 57,
    bpm: 76,
    progression: [0, 3, 5, 4, 0, 2, 5, 4],
    timbre: {
      padCutoff: 1300,
      pad: 0.44,
      choir: 0.25,
      organ: 0.15,
      bell: 0.86,
      bellCutoff: 4200,
      harp: 0.45,
      bass: 0.5,
      perc: 0.2,
      percStyle: 'tick',
      chime: 0.6,
      arpPattern: 'updown',
      arpRateSteps: 2,
      arpOctave: 2,
      melodyBase: 15,
      melodyDensity: 0.7,
      density: 0.64,
    },
  },
  {
    name: 'The Observatory',
    mode: 'dorianSharp4',
    root: 58,
    bpm: 80,
    progression: [0, 4, 2, 1, 0, 5, 2, 4],
    timbre: {
      padWave: 'triangle',
      padCutoff: 1850,
      pad: 0.55,
      choir: 0.4,
      organ: 0.18,
      bell: 0.8,
      bellCutoff: 4600,
      harp: 0.66,
      harpCutoff: 3400,
      bass: 0.5,
      perc: 0.24,
      percStyle: 'tick',
      chime: 0.62,
      reverb: 0.66,
      arpPattern: 'cascade',
      arpRateSteps: 1,
      arpOctave: 2,
      melodyBase: 15,
      melodyDensity: 0.64,
      density: 0.78,
    },
  },
  {
    name: 'The Parlor',
    mode: 'mixolydian',
    root: 54,
    bpm: 74,
    progression: [0, 3, 6, 0, 0, 5, 3, 6],
    timbre: {
      padCutoff: 1350,
      pad: 0.74,
      padDetune: 8,
      choir: 0.3,
      organ: 0.2,
      bell: 0.48,
      harp: 0.7,
      bass: 0.64,
      bassCutoff: 480,
      perc: 0.42,
      percStyle: 'heart',
      chime: 0.38,
      arpPattern: 'broken',
      arpRateSteps: 2,
      melodyDensity: 0.6,
      density: 0.7,
    },
  },
  {
    name: 'The Cellar',
    mode: 'locrian',
    root: 47,
    bpm: 62,
    progression: [0, 6, 1, 0, 0, 3, 1, 0],
    timbre: {
      padWave: 'sawtooth',
      padCutoff: 820,
      pad: 0.68,
      padDetune: 11,
      choir: 0.38,
      organ: 0.4,
      bell: 0.42,
      bellCutoff: 3000,
      harp: 0.3,
      bass: 0.9,
      bassCutoff: 360,
      perc: 0.34,
      percStyle: 'drone',
      chime: 0.45,
      reverb: 0.76,
      delay: 0.32,
      arpPattern: 'pedal',
      arpRateSteps: 4,
      melodyBase: 12,
      melodyDensity: 0.4,
      density: 0.55,
    },
  },
  {
    name: 'The Gallery',
    mode: 'hungarianMinor',
    root: 51,
    bpm: 84,
    progression: [0, 5, 3, 4, 0, 2, 5, 4],
    timbre: {
      padCutoff: 1450,
      pad: 0.78,
      padDetune: 8,
      choir: 0.46,
      organ: 0.24,
      bell: 0.62,
      bellCutoff: 3800,
      harp: 0.54,
      bass: 0.68,
      bassCutoff: 500,
      perc: 0.44,
      percStyle: 'march',
      chime: 0.44,
      arpPattern: 'wave',
      arpRateSteps: 2,
      melodyDensity: 0.64,
      density: 0.76,
    },
  },
  {
    name: 'The Bell Tower',
    mode: 'doubleHarmonic',
    root: 57,
    bpm: 70,
    progression: [0, 1, 0, 4, 0, 5, 1, 0],
    timbre: {
      padCutoff: 1200,
      pad: 0.56,
      choir: 0.55,
      organ: 0.64,
      bell: 0.94,
      bellCutoff: 4000,
      harp: 0.38,
      bass: 0.62,
      perc: 0.38,
      percStyle: 'bell',
      chime: 0.8,
      reverb: 0.72,
      arpPattern: 'updown',
      arpRateSteps: 2,
      melodyBase: 14,
      melodyDensity: 0.58,
      density: 0.68,
    },
  },
  {
    name: 'The Hollow Hour',
    mode: 'phrygianDominant',
    root: 56,
    bpm: 92,
    progression: [0, 1, 0, 5, 0, 3, 1, 0],
    timbre: {
      padCutoff: 1600,
      pad: 0.8,
      padDetune: 9,
      choir: 0.42,
      organ: 0.25,
      bell: 0.5,
      harp: 0.62,
      bass: 0.86,
      bassCutoff: 560,
      perc: 0.64,
      percStyle: 'drive',
      chime: 0.38,
      arpPattern: 'cascade',
      arpRateSteps: 1,
      melodyDensity: 0.66,
      density: 0.88,
    },
  },
]

// ---------------------------------------------------------------------------
// Deterministic RNG / hashing helpers
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function hashMix(h: number, value: number): number {
  let x = h ^ Math.imul(value | 0, 0x9e_37_79_b1)
  x = Math.imul(x ^ (x >>> 16), 0x85_eb_ca_6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2_b2_ae_35)
  return (x ^ (x >>> 16)) >>> 0
}

function hashString(text: string, seed = 0x81_1c_9d_c5): number {
  let h = seed >>> 0
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01_00_01_93)
  }
  return h >>> 0
}

function seedForTrack(track: number): number {
  const hash = hashMix(hashString(`spectral-sort:${track}`), track)
  return hash === 0 ? 0x5e_e0_11 : hash
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function pickOne<T>(list: readonly T[], index: number): T {
  const first = list[0]
  if (first === undefined) {
    throw new Error('empty lookup table')
  }
  return list[mod(index, list.length)] ?? first
}

function pickByRng<T>(rng: () => number, list: readonly T[]): T {
  return pickOne(list, Math.floor(rng() * list.length))
}

function rngInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

function midiName(midi: number): string {
  return `${pickOne(NOTE_NAMES, midi)}${Math.floor(midi / 12) - 1}`
}

/** Semitone offset of a scale degree relative to the tonic (handles degree wrap). */
function scaleOffset(scale: readonly number[], degree: number): number {
  const octave = Math.floor(degree / 7)
  return octave * 12 + (scale[mod(degree, 7)] ?? 0)
}

function midiAtDegree(
  root: number,
  scale: readonly number[],
  degree: number,
  octaveShift: number,
): number {
  return root + octaveShift * 12 + scaleOffset(scale, degree)
}

function mergeTimbre(base: TimbreSpec, overrides: Partial<TimbreSpec>): TimbreSpec {
  return { ...base, ...overrides }
}

// ---------------------------------------------------------------------------
// Score builder helpers
// ---------------------------------------------------------------------------

function rotateProgression(
  base: readonly number[],
  rotation: number,
  reversed: boolean,
): readonly number[] {
  const rotated = base.map((_, i) => pickOne(base, i + rotation))
  return reversed ? rotated.reverse() : rotated
}

function degreeNearCenter(target: number, center: number): number {
  return target + 7 * Math.round((center - target) / 7)
}

function chordToneDegrees(degree: number, center: number): number[] {
  return CHORD_TONE_OFFSETS.map((offset) => degreeNearCenter(degree + offset, center)).sort(
    (a, b) => a - b,
  )
}

function nearestTone(target: number, tones: readonly number[], avoid: number | null): number {
  let best = tones[0] ?? target
  let bestDist = Number.POSITIVE_INFINITY
  const alternatives: number[] = []
  for (const tone of tones) {
    const dist = Math.abs(tone - target)
    if (dist < bestDist) {
      bestDist = dist
      best = tone
      alternatives.length = 0
      alternatives.push(tone)
    } else if (dist === bestDist) {
      alternatives.push(tone)
    }
  }
  if (avoid !== null && best === avoid) {
    const idx = tones.indexOf(best)
    const next = tones[idx + 1] ?? tones[idx - 1]
    if (next !== undefined) {
      return next
    }
  }
  return best
}

function chooseRhythmCell(rng: () => number, density: number): number {
  const useBusy = rng() < clamp((density - 0.5) * 0.9, 0, 0.75)
  const pool = useBusy ? BUSY_CELL_INDEXES : SPARSE_CELL_INDEXES
  return pickByRng(rng, pool)
}

function buildMelody(
  rng: () => number,
  root: number,
  scale: readonly number[],
  progression: readonly number[],
  timbre: TimbreSpec,
): { notes: NoteEvent[]; motif: string } {
  const notes: NoteEvent[] = []
  const center = timbre.melodyBase
  const span = timbre.melodySpan
  const density = clamp(timbre.melodyDensity * (0.82 + rng() * 0.36), 0.25, 1)
  const cellsA = Array.from({ length: 4 }, () => chooseRhythmCell(rng, density))
  const cellsB = Array.from({ length: 4 }, () => chooseRhythmCell(rng, density))
  let cursor = center
  let lastDegree: number | null = null
  let noteCount = 0
  for (let bar = 0; bar < BARS; bar++) {
    const section = Math.floor(bar / 4)
    const isB = section === 2
    const cellIdx = isB ? pickOne(cellsB, bar - 8) : pickOne(cellsA, bar % 4)
    const cell = pickOne(RHYTHM_CELLS, cellIdx)
    const slot = Math.floor(bar / BARS_PER_SLOT) % SLOT_COUNT
    const degree = pickOne(progression, slot)
    const tones = chordToneDegrees(degree, center)
    // Breath bars: sparse sections occasionally rest to let the pad speak.
    const restBar = density < 0.5 && rng() < 0.3
    if (restBar) {
      continue
    }
    const isVariation = section === 1 || section === 3
    for (let i = 0; i < cell.length; i++) {
      const onset = pickOne(cell, i)
      if (isVariation && i === cell.length - 1 && rng() < 0.22) {
        continue
      }
      const strong = onset === 0 || onset % 4 === 0
      if (strong || rng() < 0.45) {
        cursor = nearestTone(cursor, tones, lastDegree)
      } else {
        const step = pickByRng(rng, [-2, -1, -1, 1, 1, 2])
        cursor = clamp(cursor + step, center - span, center + span)
        if (rng() < 0.3) {
          cursor = nearestTone(cursor, tones, lastDegree)
        }
      }
      cursor = clamp(cursor, center - span, center + span)
      const midi = midiAtDegree(root, scale, cursor, 0)
      const nextOnset = i + 1 < cell.length ? pickOne(cell, i + 1) : STEPS_PER_BAR
      const gap = Math.max(1, nextOnset - onset)
      const accent = strong ? 0.12 : 0
      const velocity = clamp(0.52 + rng() * 0.24 + accent, 0.35, 0.94)
      const pan = clamp((rng() * 2 - 1) * 0.35, -0.4, 0.4)
      notes.push({
        step: bar * STEPS_PER_BAR + onset,
        midi,
        durSteps: Math.min(8, gap),
        velocity,
        pan,
      })
      lastDegree = cursor
      noteCount++
    }
  }
  // Guarantee the motif always has a recognizable phrase even at low density.
  if (noteCount === 0) {
    const degree = pickOne(progression, 0)
    const tones = chordToneDegrees(degree, center)
    notes.push({
      step: 0,
      midi: midiAtDegree(root, scale, tones[0] ?? center, 0),
      durSteps: 8,
      velocity: 0.7,
      pan: 0,
    })
  }
  const motif = `A:${cellsA.join('.')}|B:${cellsB.join('.')}`
  return { notes, motif }
}

function buildArp(
  rng: () => number,
  root: number,
  scale: readonly number[],
  progression: readonly number[],
  timbre: TimbreSpec,
): NoteEvent[] {
  const notes: NoteEvent[] = []
  const pattern = ARP_PATTERNS[timbre.arpPattern]
  const patternName = timbre.arpPattern
  const rate = Math.max(1, Math.round(timbre.arpRateSteps))
  const playChance = clamp(0.66 + timbre.density * 0.26, 0.6, 0.98)
  const accentChance = 0.35 + timbre.density * 0.25
  let counter = 0
  for (let step = 0; step < TOTAL_STEPS; step += rate) {
    const bar = Math.floor(step / STEPS_PER_BAR)
    const inBar = step - bar * STEPS_PER_BAR
    const strong = inBar === 0 || inBar === 8
    if (!strong && rng() > playChance) {
      continue
    }
    const slot = Math.floor(bar / BARS_PER_SLOT) % SLOT_COUNT
    const chordDegree = pickOne(progression, slot)
    const toneIndex = pickOne(pattern, counter)
    const offset = pickOne(CHORD_TONE_OFFSETS, toneIndex)
    let midi = midiAtDegree(root, scale, chordDegree + offset, timbre.arpOctave)
    while (midi > 94) {
      midi -= 12
    }
    while (midi < 52) {
      midi += 12
    }
    const velocity = clamp(
      0.34 + rng() * 0.18 + (strong && rng() < accentChance ? 0.12 : 0),
      0.28,
      0.68,
    )
    const side = counter % 2 === 0 ? -1 : 1
    const pan = clamp(side * (0.28 + rng() * 0.22), -0.62, 0.62)
    notes.push({
      step,
      midi,
      durSteps: rate,
      velocity,
      pan,
    })
    counter++
    if (patternName === 'pedal' && counter % 8 === 0 && rng() < 0.25) {
      // Graceful high octave echo on pedal figures.
      notes.push({
        step,
        midi: midi + 12 <= 96 ? midi + 12 : midi,
        durSteps: rate,
        velocity: velocity * 0.55,
        pan: -pan,
      })
    }
  }
  return notes
}

function buildBass(
  rng: () => number,
  root: number,
  scale: readonly number[],
  progression: readonly number[],
  timbre: TimbreSpec,
): NoteEvent[] {
  const events: NoteEvent[] = []
  const bassOctave = root - 12 < 36 ? 0 : -1
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const chordDegree = pickOne(progression, slot)
    let rootMidi = midiAtDegree(root, scale, chordDegree, bassOctave)
    while (rootMidi < 34) {
      rootMidi += 12
    }
    while (rootMidi > 52) {
      rootMidi -= 12
    }
    let fifthMidi = midiAtDegree(root, scale, chordDegree + 4, bassOctave)
    while (fifthMidi < 34) {
      fifthMidi += 12
    }
    while (fifthMidi > 54) {
      fifthMidi -= 12
    }
    const start = slot * BARS_PER_SLOT * STEPS_PER_BAR
    const variant = rngInt(rng, 0, 2)
    const vel = clamp(0.74 + rng() * 0.2, 0.62, 0.95)
    if (variant === 0) {
      events.push({ step: start, midi: rootMidi, durSteps: 28, velocity: vel, pan: 0 })
    } else if (variant === 1) {
      events.push({ step: start, midi: rootMidi, durSteps: 14, velocity: vel, pan: 0 })
      events.push({
        step: start + STEPS_PER_BAR,
        midi: rootMidi,
        durSteps: 14,
        velocity: vel * 0.85,
        pan: 0,
      })
    } else {
      events.push({ step: start, midi: rootMidi, durSteps: 14, velocity: vel, pan: 0 })
      events.push({
        step: start + STEPS_PER_BAR,
        midi: fifthMidi,
        durSteps: 10,
        velocity: vel * 0.75,
        pan: 0,
      })
      if (rng() < 0.5) {
        events.push({
          step: start + 28,
          midi: rootMidi,
          durSteps: 4,
          velocity: vel * 0.65,
          pan: 0,
        })
      }
    }
    // Occasional octave lift adds forward motion without muddying the low end.
    if (timbre.density > 0.8 && rng() < 0.25) {
      events.push({
        step: start + 24,
        midi: rootMidi + 12,
        durSteps: 4,
        velocity: vel * 0.5,
        pan: 0,
      })
    }
  }
  return events
}

function buildPads(
  rng: () => number,
  root: number,
  scale: readonly number[],
  progression: readonly number[],
  timbre: TimbreSpec,
): PadChordEvent[] {
  const events: PadChordEvent[] = []
  const wantChoir = timbre.choir > 0.05
  const wantOrgan = timbre.organ > 0.05
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const degree = pickOne(progression, slot)
    const seventh = rng() < 0.26
    const toneDegrees = seventh
      ? [degree, degree + 2, degree + 4, degree + 6]
      : [degree, degree + 2, degree + 4]
    const notes = toneDegrees.map((d) => midiAtDegree(root, scale, d, 1))
    const choir: number[] = []
    if (wantChoir && (slot % 2 === 0 || rng() < 0.45)) {
      const a = midiAtDegree(root, scale, degree, 1)
      const bOffset = pickByRng(rng, [2, 4, 4, 7])
      const b = midiAtDegree(root, scale, degree + bOffset, 1)
      choir.push(a, b)
    }
    const organ: number[] = []
    if (wantOrgan) {
      organ.push(midiAtDegree(root, scale, degree, 1), midiAtDegree(root, scale, degree + 4, 1))
    }
    events.push({
      step: slot * BARS_PER_SLOT * STEPS_PER_BAR,
      durSteps: BARS_PER_SLOT * STEPS_PER_BAR,
      notes,
      choir,
      organ,
      gain: 0.9 + rng() * 0.18,
      seventh,
    })
  }
  return events
}

function buildPerc(
  rng: () => number,
  root: number,
  scale: readonly number[],
  progression: readonly number[],
  timbre: TimbreSpec,
): PercEvent[] {
  const events: PercEvent[] = []
  const density = clamp(timbre.density, 0.35, 1)
  const add = (step: number, kind: PercKind, velocity: number, pan: number, midi = 0): void => {
    events.push({
      step: mod(step, TOTAL_STEPS),
      kind,
      velocity: clamp(velocity, 0.15, 1),
      pan,
      midi,
    })
  }
  for (let bar = 0; bar < BARS; bar++) {
    const base = bar * STEPS_PER_BAR
    const jitter = (): number => rng() * 0.12 - 0.06
    switch (timbre.percStyle) {
      case 'heart': {
        add(base, 'heart', 0.82 + jitter(), 0)
        add(base + 2, 'heart', 0.52 + jitter(), 0)
        if (rng() < 0.25 * density) {
          add(base + 12, 'brush', 0.42, rng() * 0.5 - 0.25)
        }
        break
      }
      case 'waltz': {
        add(base, 'drum', 0.84 + jitter(), 0)
        add(base + 8, 'drum', 0.62 + jitter(), 0)
        if (rng() < 0.62 * density) {
          add(base + 4, 'brush', 0.5 + jitter(), 0.35)
        }
        if (rng() < 0.45 * density) {
          add(base + 12, 'brush', 0.44 + jitter(), -0.35)
        }
        break
      }
      case 'march': {
        add(base, 'drum', 0.88 + jitter(), 0)
        add(base + 6, 'drum', 0.44 + jitter(), -0.12)
        add(base + 8, 'drum', 0.7 + jitter(), 0)
        add(base + 14, 'drum', 0.42 + jitter(), 0.12)
        if (rng() < 0.55 * density) {
          add(base + 4, 'brush', 0.46, 0.4)
        }
        if (rng() < 0.5 * density) {
          add(base + 12, 'brush', 0.42, -0.4)
        }
        break
      }
      case 'tick': {
        if (bar % 2 === 0) {
          add(base, 'heart', 0.48 + jitter(), 0)
        }
        if (rng() < 0.6 * density) {
          add(base + 4, 'tick', 0.46 + jitter(), 0.3)
        }
        if (rng() < 0.55 * density) {
          add(base + 12, 'tick', 0.42 + jitter(), -0.3)
        }
        if (rng() < 0.22 * density) {
          add(base + 10, 'brush', 0.34, 0.15)
        }
        break
      }
      case 'drone': {
        if (bar % 2 === 0) {
          add(base, 'drum', 0.62 + jitter(), 0)
          add(base + 8, 'heart', 0.46 + jitter(), 0)
        }
        if (rng() < 0.2 * density) {
          add(base + 14, 'brush', 0.3, -0.25)
        }
        break
      }
      case 'bell': {
        add(base, 'drum', 0.72 + jitter(), 0)
        add(base + 8, 'drum', 0.5 + jitter(), 0)
        add(base + 4, 'heart', 0.46 + jitter(), 0)
        if (rng() < 0.4 * density) {
          add(base + 12, 'brush', 0.4, 0.3)
        }
        break
      }
      case 'drive': {
        add(base, 'drum', 0.86 + jitter(), 0)
        add(base + 4, 'drum', 0.46 + jitter(), -0.12)
        add(base + 8, 'drum', 0.72 + jitter(), 0)
        add(base + 12, 'drum', 0.46 + jitter(), 0.12)
        add(base, 'heart', 0.58 + jitter(), 0)
        add(base + 8, 'heart', 0.5 + jitter(), 0)
        add(base + 2, 'brush', 0.4 + jitter(), 0.35)
        add(base + 6, 'brush', 0.42 + jitter(), -0.35)
        add(base + 10, 'brush', 0.4 + jitter(), 0.35)
        add(base + 14, 'brush', 0.42 + jitter(), -0.35)
        break
      }
      default: {
        break
      }
    }
  }
  // Soft high chimes across phrase boundaries and harmonic turns.
  if (timbre.chime > 0.05) {
    const chimeCount = 2 + Math.floor(rng() * 3)
    for (let i = 0; i < chimeCount; i++) {
      const bar = pickByRng(rng, [0, 4, 8, 12, 2, 6, 10, 14])
      const onset = pickByRng(rng, [0, 6, 8, 12])
      const slot = Math.floor(bar / BARS_PER_SLOT) % SLOT_COUNT
      const chordDegree = pickOne(progression, slot)
      const offset = pickByRng(rng, CHORD_TONE_OFFSETS)
      let midi = midiAtDegree(root, scale, chordDegree + offset + 14, 0)
      while (midi > 91) {
        midi -= 12
      }
      while (midi < 72) {
        midi += 12
      }
      add(bar * STEPS_PER_BAR + onset, 'chime', 0.55 + rng() * 0.3, rng() * 1.2 - 0.6, midi)
    }
  }
  return events
}

// ---------------------------------------------------------------------------
// Score hashing / caching
// ---------------------------------------------------------------------------

function hashEvents(
  events: readonly {
    step: number
    midi: number
    velocity: number
    durSteps: number
    pan: number
  }[],
): number {
  let h = 0x81_1c_9d_c5
  for (const e of events) {
    h = hashMix(h, e.step)
    h = hashMix(h, e.midi)
    h = hashMix(h, Math.round(e.velocity * 1000))
    h = hashMix(h, e.durSteps)
    h = hashMix(h, Math.round(e.pan * 1000))
  }
  return h >>> 0
}

function toHex(value: number): string {
  return (value >>> 0).toString(16).padStart(8, '0')
}

function computeScoreHashes(score: Omit<TrackScore, 'melodyHash' | 'progressionHash' | 'hash'>): {
  melodyHash: string
  progressionHash: string
  hash: string
} {
  const progressionHashNum = hashEvents([
    ...score.progression.map((degree, i) => ({
      step: i,
      midi: degree,
      velocity: 1,
      durSteps: 0,
      pan: 0,
    })),
    ...score.pads.map((p) => ({
      step: p.step,
      midi: p.notes[0] ?? 0,
      velocity: p.gain,
      durSteps: p.notes.length,
      pan: p.seventh ? 1 : 0,
    })),
  ])
  const melodyHashNum = hashEvents([
    ...score.melody,
    ...score.melody.map((note, i) => ({
      step: i,
      midi: note.midi + 1000,
      velocity: 0,
      durSteps: 0,
      pan: 0,
    })),
  ])
  let h = 0x81_1c_9d_c5
  h = hashMix(h, score.track)
  h = hashMix(h, score.seed)
  h = hashMix(h, Math.round(score.bpm * 100))
  h = hashMix(h, score.root)
  h = hashMix(h, hashString(score.mode))
  h = hashMix(h, score.chapter)
  h = hashMix(h, progressionHashNum)
  h = hashMix(h, melodyHashNum)
  h = hashMix(h, hashEvents(score.arp))
  h = hashMix(h, hashEvents(score.bass))
  for (const p of score.perc) {
    h = hashMix(h, p.step)
    h = hashMix(h, p.midi)
    h = hashMix(h, Math.round(p.velocity * 1000))
    h = hashMix(h, hashString(p.kind))
  }
  for (const p of score.pads) {
    for (const n of p.notes) {
      h = hashMix(h, n)
    }
    for (const n of p.choir) {
      h = hashMix(h, n + 7)
    }
    for (const n of p.organ) {
      h = hashMix(h, n + 13)
    }
  }
  const second = hashString(
    `${score.track}|${score.seed}|${score.bpm}|${score.root}|${score.mode}|${progressionHashNum}|${melodyHashNum}`,
    0x12_34_56_78,
  )
  return {
    melodyHash: toHex(melodyHashNum) + toHex(hashString(score.pattern.melodyMotif)),
    progressionHash: toHex(progressionHashNum),
    hash: toHex(h) + toHex(second),
  }
}

// ---------------------------------------------------------------------------
// Score construction
// ---------------------------------------------------------------------------

interface ScoreDraft {
  track: number
  kind: TrackKind
  chapter: number
  chapterName: string
  title: string
  seed: number
  bpm: number
  root: number
  mode: ModeName
  baseProgression: readonly number[]
  progression: readonly number[]
  timbre: TimbreSpec
  pattern: TrackPatternInfo
}

interface TrackPalette {
  progressions: readonly (readonly number[])[]
  modes: readonly ModeName[]
  roots: readonly number[]
  bpm: number
  timbre: TimbreSpec
}

function makeDraftFromChapter(chapterIndex: number, level: number): ScoreDraft {
  const chapter = pickOne(CHAPTERS, chapterIndex)
  const track = chapterIndex * LEVELS_PER_CHAPTER + level
  const seed = seedForTrack(track)
  const rng = mulberry32(seed)
  const pairIndex = mod(level * 7 + chapterIndex * 11, LEVELS_PER_CHAPTER)
  const tempoVariant = Math.floor(pairIndex / 5)
  const rootVariant = pairIndex % 5
  const bpm = chapter.bpm + pickOne(TEMPO_SHIFTS, tempoVariant)
  const root = chapter.root + pickOne(ROOT_SHIFTS, rootVariant)
  const timbre = mergeTimbre(BASE_TIMBRE, chapter.timbre)
  const rotation = rngInt(rng, 0, SLOT_COUNT - 1)
  const reversed = rng() < 0.2
  const progression = rotateProgression(chapter.progression, rotation, reversed)
  const pattern: TrackPatternInfo = {
    melodyMotif: '',
    arpPattern: timbre.arpPattern,
    arpRateSteps: timbre.arpRateSteps,
    bellRegister: timbre.melodyBase,
    density: clamp(timbre.density * (0.86 + rng() * 0.28), 0.42, 1),
    tempoVariant,
    rootVariant,
    progressionRotation: rotation,
    progressionReversed: reversed,
  }
  return {
    track,
    kind: 'campaign',
    chapter: chapterIndex,
    chapterName: chapter.name,
    title: `${chapter.name} - Level ${level + 1}`,
    seed,
    bpm,
    root,
    mode: chapter.mode,
    baseProgression: chapter.progression,
    progression,
    timbre,
    pattern,
  }
}

function paletteForKind(kind: TrackKind): TrackPalette {
  if (kind === 'title') {
    return {
      progressions: [[0, 5, 3, 4, 0, 5, 2, 4]],
      modes: ['harmonicMinor'],
      roots: [50],
      bpm: 60,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.86,
        padCutoff: 1500,
        padDetune: 9,
        choir: 0.76,
        organ: 0.86,
        bell: 0.84,
        bellCutoff: 3900,
        harp: 0.56,
        bass: 0.78,
        bassCutoff: 520,
        perc: 0.54,
        percStyle: 'waltz',
        chime: 0.62,
        reverb: 0.68,
        delay: 0.5,
        density: 0.82,
        melodyDensity: 0.82,
        melodyBase: 14,
        melodySpan: 4,
        arpRateSteps: 2,
        arpPattern: 'wave',
      }),
    }
  }
  if (kind === 'chapters') {
    return {
      progressions: [[0, 3, 6, 3, 0, 5, 3, 6]],
      modes: ['dorian'],
      roots: [53],
      bpm: 64,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.64,
        padCutoff: 1500,
        padWave: 'triangle',
        choir: 0.46,
        organ: 0.28,
        bell: 0.42,
        bellCutoff: 3600,
        harp: 0.72,
        bass: 0.46,
        perc: 0.16,
        percStyle: 'tick',
        chime: 0.38,
        reverb: 0.64,
        delay: 0.48,
        density: 0.6,
        melodyDensity: 0.5,
        arpPattern: 'updown',
        arpRateSteps: 2,
      }),
    }
  }
  if (kind === 'levels') {
    return {
      progressions: [[0, 5, 3, 4, 0, 5, 1, 4]],
      modes: ['ionian'],
      roots: [55],
      bpm: 66,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.62,
        padCutoff: 1450,
        padWave: 'triangle',
        choir: 0.36,
        organ: 0.22,
        bell: 0.46,
        bellCutoff: 3500,
        harp: 0.7,
        bass: 0.5,
        perc: 0.14,
        percStyle: 'tick',
        chime: 0.28,
        reverb: 0.62,
        delay: 0.44,
        density: 0.58,
        melodyDensity: 0.48,
        arpPattern: 'broken',
        arpRateSteps: 2,
      }),
    }
  }
  if (kind === 'album') {
    return {
      progressions: [[0, 1, 5, 6, 0, 4, 5, 0]],
      modes: ['lydian'],
      roots: [51],
      bpm: 62,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.66,
        padCutoff: 1650,
        padWave: 'triangle',
        choir: 0.56,
        organ: 0.3,
        bell: 0.72,
        bellCutoff: 4300,
        harp: 0.56,
        bass: 0.4,
        perc: 0.14,
        percStyle: 'tick',
        chime: 0.52,
        reverb: 0.7,
        delay: 0.54,
        density: 0.56,
        melodyDensity: 0.56,
        melodyBase: 14,
        arpPattern: 'cascade',
        arpRateSteps: 2,
      }),
    }
  }
  if (kind === 'tutorial') {
    return {
      progressions: [[0, 3, 4, 0, 0, 5, 3, 4]],
      modes: ['ionian'],
      roots: [48],
      bpm: 66,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.62,
        padCutoff: 1500,
        padWave: 'triangle',
        choir: 0.3,
        organ: 0.18,
        bell: 0.5,
        bellCutoff: 3600,
        harp: 0.68,
        bass: 0.48,
        perc: 0.12,
        percStyle: 'heart',
        chime: 0.3,
        reverb: 0.58,
        delay: 0.4,
        density: 0.5,
        melodyDensity: 0.42,
        melodyBase: 14,
        melodySpan: 3,
        arpPattern: 'up',
        arpRateSteps: 2,
      }),
    }
  }
  if (kind === 'daily') {
    return {
      progressions: [
        [0, 5, 3, 4, 0, 2, 5, 4],
        [0, 3, 6, 3, 0, 5, 3, 4],
        [0, 6, 1, 0, 0, 3, 1, 0],
      ],
      modes: ['dorian', 'aeolian', 'phrygian', 'dorianSharp4'],
      roots: [50],
      bpm: 68,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.7,
        padCutoff: 1400,
        padWave: 'sawtooth',
        choir: 0.56,
        organ: 0.36,
        bell: 0.68,
        bellCutoff: 3800,
        harp: 0.48,
        bass: 0.56,
        perc: 0.3,
        percStyle: 'heart',
        chime: 0.54,
        reverb: 0.72,
        delay: 0.52,
        density: 0.62,
        melodyDensity: 0.52,
        melodyBase: 14,
        arpPattern: 'broken',
        arpRateSteps: 2,
      }),
    }
  }
  if (kind === 'weekly') {
    return {
      progressions: [[0, 5, 3, 4, 0, 2, 5, 4]],
      modes: ['hungarianMinor', 'phrygianDominant', 'harmonicMinor'],
      roots: [47],
      bpm: 94,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.82,
        padCutoff: 1550,
        padDetune: 10,
        choir: 0.4,
        organ: 0.42,
        bell: 0.52,
        bellCutoff: 3500,
        harp: 0.56,
        bass: 0.84,
        bassCutoff: 560,
        perc: 0.64,
        percStyle: 'drive',
        chime: 0.34,
        reverb: 0.6,
        delay: 0.42,
        density: 0.84,
        melodyDensity: 0.6,
        arpPattern: 'cascade',
        arpRateSteps: 1,
      }),
    }
  }
  if (kind === 'endless') {
    return {
      progressions: [
        [0, 6, 3, 0, 0, 5, 6, 4],
        [0, 3, 6, 0, 0, 5, 3, 6],
      ],
      modes: ['dorian', 'mixolydian', 'aeolian', 'phrygianDominant'],
      roots: [48],
      bpm: 108,
      timbre: mergeTimbre(BASE_TIMBRE, {
        pad: 0.66,
        padCutoff: 1600,
        padDetune: 8,
        choir: 0.3,
        organ: 0.3,
        bell: 0.44,
        bellCutoff: 3500,
        harp: 0.82,
        harpCutoff: 3100,
        bass: 0.88,
        bassCutoff: 540,
        perc: 0.76,
        percStyle: 'drive',
        chime: 0.3,
        reverb: 0.54,
        delay: 0.48,
        density: 0.92,
        melodyDensity: 0.64,
        arpPattern: 'up',
        arpRateSteps: 1,
      }),
    }
  }
  return {
    progressions: [[0, 5, 3, 4, 0, 2, 5, 4]],
    modes: ['aeolian', 'dorian', 'phrygian', 'harmonicMinor', 'mixolydian'],
    roots: [50],
    bpm: 78,
    timbre: mergeTimbre(BASE_TIMBRE, {
      choir: 0.42,
      bell: 0.58,
      harp: 0.58,
      perc: 0.38,
      chime: 0.42,
      arpPattern: 'wave',
    }),
  }
}

function draftForNonCampaign(kind: TrackKind, track: number, index: number): ScoreDraft {
  const palette = paletteForKind(kind)
  const seed = seedForTrack(track)
  const rng = mulberry32(seed)
  const mode = pickByRng(rng, palette.modes)
  const baseRoot = pickByRng(rng, palette.roots)
  const fixedScore =
    kind === 'title' ||
    kind === 'chapters' ||
    kind === 'levels' ||
    kind === 'album' ||
    kind === 'tutorial'
  const variable = !fixedScore && index !== 0
  const rootShift = variable ? rngInt(rng, -3, 3) : 0
  const root = clamp(baseRoot + rootShift, 42, 62)
  const bpmShift = variable ? rngInt(rng, -3, 5) : 0
  const bpm = clamp(palette.bpm + bpmShift, 54, 132)
  const baseProgression = pickByRng(rng, palette.progressions)
  const rotation = fixedScore ? 0 : rngInt(rng, 0, SLOT_COUNT - 1)
  const reversed = rng() < 0.12
  const progression = rotateProgression(baseProgression, rotation, reversed)
  const timbre = palette.timbre
  const pattern: TrackPatternInfo = {
    melodyMotif: '',
    arpPattern: timbre.arpPattern,
    arpRateSteps: timbre.arpRateSteps,
    bellRegister: timbre.melodyBase + (kind === 'daily' && rng() < 0.35 ? 1 : 0),
    density: clamp(timbre.density * (0.88 + rng() * 0.24), 0.42, 1),
    tempoVariant: 0,
    rootVariant: 0,
    progressionRotation: rotation,
    progressionReversed: reversed,
  }
  const names: Record<TrackKind, string> = {
    campaign: '',
    tutorial: 'Tutorial',
    title: 'Spectral Sort - Title Theme',
    chapters: 'Chapters',
    levels: 'Choose a Level',
    album: 'Album',
    daily: 'Daily Seance',
    weekly: 'Weekly Haunt',
    endless: 'Midnight Loop',
    custom: `Track ${track}`,
  }
  return {
    track,
    kind,
    chapter: -1,
    chapterName: kind === 'campaign' ? '' : names[kind],
    title: names[kind],
    seed,
    bpm,
    root,
    mode,
    baseProgression,
    progression,
    timbre,
    pattern,
  }
}

function classifyTrack(track: number): { kind: TrackKind; chapter: number; index: number } {
  if (track >= 0 && track < CAMPAIGN_LEVELS) {
    return {
      kind: 'campaign',
      chapter: Math.floor(track / LEVELS_PER_CHAPTER),
      index: track % LEVELS_PER_CHAPTER,
    }
  }
  if (track === 900) {
    return { kind: 'tutorial', chapter: -1, index: 0 }
  }
  if (track === 1000) {
    return { kind: 'title', chapter: -1, index: 0 }
  }
  if (track === 1001) {
    return { kind: 'chapters', chapter: -1, index: 0 }
  }
  if (track === 1002) {
    return { kind: 'levels', chapter: -1, index: 0 }
  }
  if (track === 1003) {
    return { kind: 'album', chapter: -1, index: 0 }
  }
  if (track >= 2000 && track < 3000) {
    return { kind: 'daily', chapter: -1, index: track - 2000 }
  }
  if (track >= 3000 && track < 4000) {
    return { kind: 'weekly', chapter: -1, index: track - 3000 }
  }
  if (track >= 4000 && track < 5000) {
    return { kind: 'endless', chapter: -1, index: track - 4000 }
  }
  return { kind: 'custom', chapter: -1, index: 0 }
}

function normalizeTrack(track: number): number {
  if (!Number.isFinite(track)) {
    return 0
  }
  return Math.trunc(track)
}

const scoreCache = new Map<number, TrackScore>()

function constructScore(trackInput: number): TrackScore {
  const track = normalizeTrack(trackInput)
  const cached = scoreCache.get(track)
  if (cached) {
    return cached
  }
  const info = classifyTrack(track)
  let draft: ScoreDraft
  if (info.kind === 'campaign') {
    draft = makeDraftFromChapter(info.chapter, info.index)
  } else {
    draft = draftForNonCampaign(info.kind, track, info.index)
  }
  const modeDef = MODE_DEFS[draft.mode]
  const scale = modeDef.intervals
  const rng = mulberry32(hashMix(draft.seed, 0x51_f3_7c))
  const melody = buildMelody(rng, draft.root, scale, draft.progression, {
    ...draft.timbre,
    melodyDensity: draft.pattern.density * draft.timbre.melodyDensity,
  })
  const arp = buildArp(rng, draft.root, scale, draft.progression, {
    ...draft.timbre,
    density: draft.pattern.density,
  })
  const bass = buildBass(rng, draft.root, scale, draft.progression, {
    ...draft.timbre,
    density: draft.pattern.density,
  })
  const pads = buildPads(rng, draft.root, scale, draft.progression, draft.timbre)
  const perc = buildPerc(rng, draft.root, scale, draft.progression, {
    ...draft.timbre,
    density: draft.pattern.density,
  })
  draft.pattern.melodyMotif = melody.motif
  draft.pattern.arpPattern = draft.timbre.arpPattern
  draft.pattern.arpRateSteps = draft.timbre.arpRateSteps
  draft.pattern.bellRegister = draft.timbre.melodyBase
  const base: Omit<TrackScore, 'melodyHash' | 'progressionHash' | 'hash'> = {
    track,
    kind: draft.kind,
    chapter: draft.chapter,
    chapterName: draft.chapterName,
    title: draft.title,
    seed: draft.seed,
    bpm: draft.bpm,
    root: draft.root,
    rootName: midiName(draft.root),
    mode: modeDef.name,
    modeKey: draft.mode,
    scale,
    bars: BARS,
    beatsPerBar: 4,
    stepsPerBar: STEPS_PER_BAR,
    totalSteps: TOTAL_STEPS,
    baseProgression: draft.baseProgression,
    progression: draft.progression,
    timbre: draft.timbre,
    pattern: draft.pattern,
    pads,
    bass,
    melody: melody.notes,
    arp,
    perc,
  }
  const hashes = computeScoreHashes(base)
  const score: TrackScore = { ...base, ...hashes }
  if (scoreCache.size >= 512) {
    const oldest = scoreCache.keys().next().value
    if (oldest !== undefined) {
      scoreCache.delete(oldest)
    }
  }
  scoreCache.set(track, score)
  return score
}

// ---------------------------------------------------------------------------
// Public pure helpers
// ---------------------------------------------------------------------------

/** Build (and cache) the full deterministic score for any track ID. Safe in Bun/SSR. */
export function buildScore(track: number): TrackScore {
  return constructScore(track)
}

/** Compact deterministic description of a track's musical identity. Safe in Bun/SSR. */
export function describeTrack(track: number): TrackDescription {
  const score = constructScore(track)
  return {
    track: score.track,
    kind: score.kind,
    chapter: score.chapter,
    chapterName: score.chapterName,
    title: score.title,
    seed: score.seed,
    bpm: score.bpm,
    root: score.root,
    rootName: score.rootName,
    mode: score.mode,
    modeKey: score.modeKey,
    bars: score.bars,
    progression: score.progression,
    melodyMotif: score.pattern.melodyMotif,
    arpPattern: score.pattern.arpPattern,
    arpRateSteps: score.pattern.arpRateSteps,
    bellRegister: score.pattern.bellRegister,
    density: score.pattern.density,
    progressionHash: score.progressionHash,
    melodyHash: score.melodyHash,
    hash: score.hash,
  }
}

/** List of all 12 chapter display names, in campaign order. */
export function getChapterNames(): readonly string[] {
  return CHAPTERS.map((c) => c.name)
}

// ---------------------------------------------------------------------------
// Web Audio synthesis helpers
// ---------------------------------------------------------------------------

type NoteKind = 'bell' | 'harp' | 'bass'

interface ScheduledNote extends NoteEvent {
  kind: NoteKind
}

interface StepBucket {
  pads: PadChordEvent[]
  notes: ScheduledNote[]
  perc: PercEvent[]
}

interface WaveBank {
  bell: PeriodicWave
  harp: PeriodicWave
  organ: PeriodicWave
  bass: PeriodicWave
}

interface ChannelVoice {
  sources: AudioScheduledSourceNode[]
  nodes: AudioNode[]
  endAt: number
  onCleanup?: (() => void) | undefined
}

interface TrackChannel {
  score: TrackScore
  bus: GainNode
  reverbSend: GainNode
  delaySend: GainNode
  voices: Set<ChannelVoice>
  buckets: (StepBucket | undefined)[]
  step: number
  nextStepTime: number
  stepDuration: number
}

const PAD_GAIN = 0.058
const CHOIR_GAIN = 0.11
const ORGAN_GAIN = 0.048
const BELL_GAIN = 0.105
const HARP_GAIN = 0.085
const BASS_GAIN = 0.17
const HEART_GAIN = 0.12
const DRUM_GAIN = 0.08
const BRUSH_GAIN = 0.038
const TICK_GAIN = 0.018
const CHIME_GAIN = 0.052

function trackVoice(channel: TrackChannel, voice: ChannelVoice): void {
  channel.voices.add(voice)
  const primary = voice.sources[0]
  if (primary) {
    primary.addEventListener(
      'ended',
      () => {
        releaseVoice(channel, voice)
      },
      { once: true },
    )
  }
}

function releaseVoice(channel: TrackChannel, voice: ChannelVoice): void {
  if (!channel.voices.delete(voice)) {
    return
  }
  if (voice.onCleanup) {
    try {
      voice.onCleanup()
    } catch {
      // Detach cleanup failures (e.g. LFO already gone).
    }
  }
  disconnectNodes(voice.nodes)
}

function buildBuckets(score: TrackScore): (StepBucket | undefined)[] {
  const buckets: (StepBucket | undefined)[] = new Array(score.totalSteps)
  const ensure = (step: number): StepBucket => {
    const idx = mod(step, score.totalSteps)
    let bucket = buckets[idx]
    if (!bucket) {
      bucket = { pads: [], notes: [], perc: [] }
      buckets[idx] = bucket
    }
    return bucket
  }
  for (const pad of score.pads) {
    ensure(pad.step).pads.push(pad)
  }
  for (const note of score.melody) {
    ensure(note.step).notes.push({ ...note, kind: 'bell' })
  }
  for (const note of score.arp) {
    ensure(note.step).notes.push({ ...note, kind: 'harp' })
  }
  for (const note of score.bass) {
    ensure(note.step).notes.push({ ...note, kind: 'bass' })
  }
  for (const perc of score.perc) {
    ensure(perc.step).perc.push(perc)
  }
  return buckets
}

function disconnectNodes(nodes: readonly AudioNode[]): void {
  for (const node of nodes) {
    try {
      node.disconnect()
    } catch {
      // Already disconnected by a prior teardown.
    }
  }
}

function stopSources(sources: readonly AudioScheduledSourceNode[], when: number): void {
  for (const source of sources) {
    try {
      source.stop(when)
    } catch {
      // Source may have ended or been stopped already.
    }
  }
}

function makePeriodicWave(ctx: AudioContext, partials: readonly number[]): PeriodicWave {
  const size = partials.length + 1
  const real = new Float32Array(size)
  const imag = new Float32Array(size)
  for (let i = 0; i < partials.length; i++) {
    imag[i + 1] = partials[i] ?? 0
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false })
}

function buildReverbImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.max(1, Math.floor(rate * seconds))
  const buffer = ctx.createBuffer(2, length, rate)
  const rng = mulberry32(0x5e_ed_1e)
  const fadeIn = Math.max(1, Math.floor(rate * 0.012))
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let lowpass = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const noise = rng() * 2 - 1
      const coeff = 0.34 - 0.26 * t
      lowpass += (noise - lowpass) * coeff
      const envelope = Math.exp(-4.1 * t) * (1 - t)
      const rise = i < fadeIn ? i / fadeIn : 1
      data[i] = lowpass * envelope * rise * 0.85
    }
  }
  return buffer
}

function buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 1.5))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  const rng = mulberry32(0x9a_11_0e)
  for (let i = 0; i < length; i++) {
    data[i] = rng() * 2 - 1
  }
  return buffer
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof globalThis === 'undefined') {
    return null
  }
  const scope = globalThis as unknown as Record<string, unknown>
  const ctor = scope.AudioContext ?? scope.webkitAudioContext
  return typeof ctor === 'function' ? (ctor as typeof AudioContext) : null
}

function createAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor()
  if (!Ctor) {
    return null
  }
  try {
    return new Ctor({ latencyHint: 'interactive' })
  } catch {
    try {
      return new Ctor()
    } catch {
      return null
    }
  }
}

// ---------------------------------------------------------------------------
// MusicEngine
// ---------------------------------------------------------------------------

export class MusicEngine {
  private track = 0
  private muted = false
  private intensity = 0.5
  private started = false
  private hidden = false
  private disposed = false
  private unsupported = false
  private scheduledSteps = 0

  private ctx: AudioContext | null = null
  private mixBus: GainNode | null = null
  private masterGain: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private analyserBuffer: Float32Array<ArrayBuffer> | null = null
  private convolver: ConvolverNode | null = null
  private delayIn: GainNode | null = null
  private delayL: DelayNode | null = null
  private delayR: DelayNode | null = null
  private vibratoLfo: OscillatorNode | null = null
  private vibratoDepth: GainNode | null = null
  private waves: WaveBank | null = null
  private noiseBuffer: AudioBuffer | null = null

  private current: TrackChannel | null = null
  private readonly channels = new Set<TrackChannel>()
  private timer: ReturnType<typeof setInterval> | null = null
  private readonly cleanupTimers = new Set<ReturnType<typeof setTimeout>>()
  private readonly visibilityHandler = (): void => {
    this.onVisibilityChange()
  }

  constructor() {
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this.hidden = document.hidden === true
      document.addEventListener('visibilitychange', this.visibilityHandler)
    }
  }

  setTrack(track: number): void {
    if (this.disposed) {
      return
    }
    const next = normalizeTrack(track)
    if (next === this.track) {
      return
    }
    this.track = next
    if (this.ctx && this.started && !this.hidden) {
      this.activateChannel()
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted === true
    this.applyMasterGain(0.25)
  }

  setIntensity(value: number): void {
    if (!Number.isFinite(value)) {
      return
    }
    this.intensity = clamp(value, 0, 1)
  }

  getTrack(): number {
    return this.track
  }

  getMuted(): boolean {
    return this.muted
  }

  resume(): void {
    if (this.disposed || this.hidden) {
      return
    }
    try {
      if (!(this.ctx || this.ensureAudioGraph())) {
        return
      }
      const ctx = this.ctx
      if (!ctx) {
        return
      }
      ctx.resume().catch(() => undefined)
      if (!this.started) {
        this.started = true
        this.applyMasterGain(0.4)
        this.activateChannel()
      } else if (!this.current || this.current.score.track !== this.track) {
        this.activateChannel()
      }
      this.startScheduler()
    } catch {
      // Audio failures are non-fatal; visuals and gameplay continue.
    }
  }

  dispose(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.started = false
    this.stopScheduler()
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.visibilityHandler)
    }
    for (const timer of this.cleanupTimers) {
      clearTimeout(timer)
    }
    this.cleanupTimers.clear()
    for (const channel of [...this.channels]) {
      this.destroyChannel(channel)
    }
    this.current = null
    if (this.vibratoLfo) {
      try {
        this.vibratoLfo.stop()
      } catch {
        // LFO may not have started.
      }
      disconnectNodes([this.vibratoLfo])
    }
    this.vibratoLfo = null
    this.vibratoDepth = null
    const ctx = this.ctx
    if (ctx) {
      const nodes: AudioNode[] = []
      if (this.mixBus) {
        nodes.push(this.mixBus)
      }
      if (this.masterGain) {
        nodes.push(this.masterGain)
      }
      if (this.analyser) {
        nodes.push(this.analyser)
      }
      if (this.convolver) {
        nodes.push(this.convolver)
      }
      if (this.delayIn) {
        nodes.push(this.delayIn)
      }
      if (this.delayL) {
        nodes.push(this.delayL)
      }
      if (this.delayR) {
        nodes.push(this.delayR)
      }
      disconnectNodes(nodes)
      try {
        ctx.close().catch(() => undefined)
      } catch {
        // Context already closed.
      }
    }
    this.mixBus = null
    this.masterGain = null
    this.analyser = null
    this.analyserBuffer = null
    this.convolver = null
    this.delayIn = null
    this.delayL = null
    this.delayR = null
    this.waves = null
    this.noiseBuffer = null
    this.ctx = null
  }

  getDebugInfo(): MusicDebugInfo {
    const score = buildScore(this.track)
    let analyserRms = 0
    if (this.analyser && this.analyserBuffer) {
      try {
        this.analyser.getFloatTimeDomainData(this.analyserBuffer)
        let sum = 0
        for (const sample of this.analyserBuffer) {
          sum += sample * sample
        }
        analyserRms = Math.sqrt(sum / this.analyserBuffer.length)
      } catch {
        analyserRms = 0
      }
    }
    let activeVoices = 0
    for (const channel of this.channels) {
      activeVoices += channel.voices.size
    }
    let ctxState = 'uninitialized'
    if (this.unsupported) {
      ctxState = 'unsupported'
    } else if (this.ctx) {
      ctxState = String(this.ctx.state)
    } else if (this.disposed) {
      ctxState = 'closed'
    }
    return {
      track: score.track,
      kind: score.kind,
      bpm: score.bpm,
      root: score.root,
      rootName: score.rootName,
      mode: score.mode,
      chapter: score.chapter,
      ctxState,
      masterGain: !this.ctx || this.muted ? 0 : MASTER_LEVEL,
      muted: this.muted,
      intensity: this.intensity,
      scheduledSteps: this.scheduledSteps,
      analyserRms,
      activeVoices,
      scoreHash: score.hash,
      seed: score.seed,
      started: this.started,
      disposed: this.disposed,
    }
  }

  // ---- graph setup -------------------------------------------------------

  private ensureAudioGraph(): boolean {
    const ctx = createAudioContext()
    if (!ctx) {
      this.unsupported = true
      return false
    }
    try {
      const mixBus = ctx.createGain()
      mixBus.gain.value = 1
      const highpass = ctx.createBiquadFilter()
      highpass.type = 'highpass'
      highpass.frequency.value = 30
      highpass.Q.value = 0.5
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.knee.value = 18
      compressor.ratio.value = 3.2
      compressor.attack.value = 0.008
      compressor.release.value = 0.28
      const lowpass = ctx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = 10_500
      lowpass.Q.value = 0.5
      const masterGain = ctx.createGain()
      masterGain.gain.value = 0
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.5
      mixBus.connect(highpass)
      highpass.connect(compressor)
      compressor.connect(lowpass)
      lowpass.connect(masterGain)
      masterGain.connect(analyser)
      analyser.connect(ctx.destination)

      const convolver = ctx.createConvolver()
      convolver.normalize = true
      convolver.buffer = buildReverbImpulse(ctx, 2.1)
      const reverbDamp = ctx.createBiquadFilter()
      reverbDamp.type = 'lowpass'
      reverbDamp.frequency.value = 4600
      reverbDamp.Q.value = 0.4
      const reverbReturn = ctx.createGain()
      reverbReturn.gain.value = 0.9
      convolver.connect(reverbDamp)
      reverbDamp.connect(reverbReturn)
      reverbReturn.connect(mixBus)

      const delayIn = ctx.createGain()
      delayIn.gain.value = 1
      const delayL = ctx.createDelay(1.2)
      const delayR = ctx.createDelay(1.2)
      delayL.delayTime.value = 0.31
      delayR.delayTime.value = 0.43
      const dampL = ctx.createBiquadFilter()
      dampL.type = 'lowpass'
      dampL.frequency.value = 2500
      const dampR = ctx.createBiquadFilter()
      dampR.type = 'lowpass'
      dampR.frequency.value = 2100
      const fbL = ctx.createGain()
      fbL.gain.value = 0.27
      const fbR = ctx.createGain()
      fbR.gain.value = 0.25
      const panL = ctx.createStereoPanner()
      panL.pan.value = -0.55
      const panR = ctx.createStereoPanner()
      panR.pan.value = 0.55
      const wetL = ctx.createGain()
      wetL.gain.value = 0.7
      const wetR = ctx.createGain()
      wetR.gain.value = 0.7
      delayIn.connect(delayL)
      delayL.connect(dampL)
      dampL.connect(panL)
      dampL.connect(fbL)
      fbL.connect(delayL)
      panL.connect(wetL)
      wetL.connect(mixBus)
      delayIn.connect(delayR)
      delayR.connect(dampR)
      dampR.connect(panR)
      dampR.connect(fbR)
      fbR.connect(delayR)
      panR.connect(wetR)
      wetR.connect(mixBus)

      const vibratoLfo = ctx.createOscillator()
      vibratoLfo.type = 'sine'
      vibratoLfo.frequency.value = 5.1
      const vibratoDepth = ctx.createGain()
      vibratoDepth.gain.value = 4.5
      vibratoLfo.connect(vibratoDepth)
      vibratoLfo.start()

      this.ctx = ctx
      this.mixBus = mixBus
      this.masterGain = masterGain
      this.analyser = analyser
      this.analyserBuffer = new Float32Array(analyser.fftSize)
      this.convolver = convolver
      this.delayIn = delayIn
      this.delayL = delayL
      this.delayR = delayR
      this.vibratoLfo = vibratoLfo
      this.vibratoDepth = vibratoDepth
      this.noiseBuffer = buildNoiseBuffer(ctx)
      this.waves = {
        bell: makePeriodicWave(ctx, [1, 0.42, 0.2, 0.13, 0.07, 0.04, 0.022, 0.012]),
        harp: makePeriodicWave(ctx, [1, 0.5, 0.28, 0.14, 0.07, 0.03, 0.015]),
        organ: makePeriodicWave(
          ctx,
          [1, 0.6, 0.35, 0.45, 0.15, 0.25, 0.12, 0.18, 0.06, 0.07, 0.03],
        ),
        bass: makePeriodicWave(ctx, [1, 0.45, 0.2, 0.08, 0.03]),
      }
      this.unsupported = false
      return true
    } catch {
      try {
        ctx.close().catch(() => undefined)
      } catch {
        // Ignore close failures.
      }
      this.unsupported = true
      return false
    }
  }

  private applyMasterGain(duration: number): void {
    const ctx = this.ctx
    const master = this.masterGain
    if (!(ctx && master)) {
      return
    }
    const now = ctx.currentTime
    const target = this.muted ? 0 : MASTER_LEVEL
    try {
      const gain = master.gain
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(gain.value, now)
      gain.linearRampToValueAtTime(target, now + duration)
    } catch {
      // Param automation can fail on a closing context; mute state still applies on next start.
    }
  }

  // ---- channel lifecycle -------------------------------------------------

  private createChannel(score: TrackScore, now: number): TrackChannel {
    const ctx = this.ctx
    const mixBus = this.mixBus
    const convolver = this.convolver
    const delayIn = this.delayIn
    if (!(ctx && mixBus && convolver && delayIn)) {
      throw new Error('audio graph missing')
    }
    const bus = ctx.createGain()
    const reverbSend = ctx.createGain()
    const delaySend = ctx.createGain()
    bus.gain.setValueAtTime(0, now)
    bus.gain.linearRampToValueAtTime(1, now + FADE_SECONDS)
    reverbSend.gain.value = clamp(score.timbre.reverb * 0.9, 0, 1)
    delaySend.gain.value = clamp(score.timbre.delay * DELAY_WET_BASE * 2.2, 0, 1)
    bus.connect(mixBus)
    bus.connect(reverbSend)
    reverbSend.connect(convolver)
    bus.connect(delaySend)
    delaySend.connect(delayIn)
    const channel: TrackChannel = {
      score,
      bus,
      reverbSend,
      delaySend,
      voices: new Set(),
      buckets: buildBuckets(score),
      step: 0,
      nextStepTime: now + 0.09,
      stepDuration: 60 / score.bpm / 4,
    }
    this.channels.add(channel)
    this.tuneDelay(score.bpm, now)
    return channel
  }

  private tuneDelay(bpm: number, now: number): void {
    const delayL = this.delayL
    const delayR = this.delayR
    if (!(delayL && delayR)) {
      return
    }
    const beat = 60 / bpm
    try {
      delayL.delayTime.setTargetAtTime(clamp(beat * 0.75, 0.14, 0.75), now, 0.06)
      delayR.delayTime.setTargetAtTime(clamp(beat * 1.0, 0.18, 0.9), now, 0.06)
    } catch {
      // Delay time automation is decorative.
    }
  }

  private activateChannel(): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    try {
      const now = ctx.currentTime
      const score = buildScore(this.track)
      const next = this.createChannel(score, now)
      const old = this.current
      this.current = next
      if (old) {
        this.retireChannel(old, now)
      }
      this.pumpScheduler()
    } catch {
      // Keep whatever channel is playing if a new one could not be built.
    }
  }

  private retireChannel(channel: TrackChannel, now: number): void {
    try {
      const gain = channel.bus.gain
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(gain.value, now)
      gain.linearRampToValueAtTime(0, now + FADE_SECONDS)
      const stopAt = now + FADE_SECONDS + 0.06
      for (const voice of channel.voices) {
        stopSources(voice.sources, stopAt)
      }
    } catch {
      // Fall through to delayed teardown.
    }
    const timer = setTimeout(
      () => {
        this.cleanupTimers.delete(timer)
        this.destroyChannel(channel)
      },
      (FADE_SECONDS + 0.3) * 1000,
    )
    this.cleanupTimers.add(timer)
  }

  private destroyChannel(channel: TrackChannel): void {
    for (const voice of [...channel.voices]) {
      stopSources(voice.sources, 0)
      releaseVoice(channel, voice)
    }
    channel.voices.clear()
    disconnectNodes([channel.bus, channel.reverbSend, channel.delaySend])
    this.channels.delete(channel)
    if (this.current === channel) {
      this.current = null
    }
  }

  // ---- scheduler ---------------------------------------------------------

  private startScheduler(): void {
    if (this.timer !== null || this.disposed || this.hidden) {
      return
    }
    this.timer = setInterval(() => {
      this.pumpScheduler()
    }, SCHEDULER_INTERVAL_MS)
  }

  private stopScheduler(): void {
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  private pumpScheduler(): void {
    const ctx = this.ctx
    const channel = this.current
    if (!(ctx && channel) || this.disposed || this.hidden) {
      return
    }
    if (ctx.state !== 'running') {
      return
    }
    const now = ctx.currentTime
    const stepDuration = 60 / channel.score.bpm / 4
    channel.stepDuration = stepDuration
    if (channel.nextStepTime < now) {
      channel.nextStepTime = now + 0.04
    }
    const horizon = now + LOOKAHEAD_SECONDS
    let guard = 0
    try {
      while (channel.nextStepTime < horizon && guard < 128) {
        this.scheduleStep(channel, channel.step, channel.nextStepTime)
        channel.step = (channel.step + 1) % channel.score.totalSteps
        channel.nextStepTime += stepDuration
        this.scheduledSteps++
        guard++
      }
    } catch {
      // A dropped step must never break the scheduler loop.
    }
  }

  private scheduleStep(channel: TrackChannel, step: number, time: number): void {
    const bucket = channel.buckets[step]
    if (!bucket) {
      return
    }
    for (const pad of bucket.pads) {
      this.playPadChord(channel, pad, time)
    }
    for (const note of bucket.notes) {
      if (note.kind === 'bass') {
        this.playBass(channel, note, time)
      } else if (note.kind === 'harp') {
        this.playHarp(channel, note, time)
      } else {
        this.playBell(channel, note, time)
      }
    }
    for (const perc of bucket.perc) {
      this.playPerc(channel, perc, time)
    }
  }

  // ---- voice synthesis ---------------------------------------------------

  private playPadChord(channel: TrackChannel, event: PadChordEvent, when: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    const timbre = channel.score.timbre
    const duration = event.durSteps * channel.stepDuration
    const attack = clamp(duration * 0.18, 0.4, 1.05)
    const release = clamp(duration * 0.18, 0.65, 1.35)
    const sustainEnd = when + Math.max(attack + 0.1, duration - release * 0.45)
    const stopAt = sustainEnd + release + 0.06
    const count = event.notes.length
    for (let i = 0; i < count; i++) {
      const midi = event.notes[i]
      if (midi === undefined) {
        continue
      }
      const frequency = midiToFreq(midi)
      const oscA = ctx.createOscillator()
      const oscB = ctx.createOscillator()
      oscA.type = timbre.padWave
      oscB.type = timbre.padWave
      oscA.frequency.setValueAtTime(frequency, when)
      oscB.frequency.setValueAtTime(frequency, when)
      const detune = timbre.padDetune
      oscA.detune.setValueAtTime(-detune, when)
      oscB.detune.setValueAtTime(detune * 0.85, when)
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(timbre.padCutoff, when)
      filter.Q.value = 0.8
      const env = ctx.createGain()
      const pan = ctx.createStereoPanner()
      const spread = count > 1 ? (i / (count - 1)) * 2 - 1 : 0
      pan.pan.value = spread * 0.45
      const peak = PAD_GAIN * timbre.pad * event.gain
      env.gain.setValueAtTime(0, when)
      env.gain.linearRampToValueAtTime(peak, when + attack)
      env.gain.setValueAtTime(peak, when + sustainEnd)
      env.gain.linearRampToValueAtTime(0, when + sustainEnd + release)
      oscA.connect(filter)
      oscB.connect(filter)
      filter.connect(env)
      env.connect(pan)
      pan.connect(channel.bus)
      oscA.start(when)
      oscB.start(when)
      oscA.stop(stopAt)
      oscB.stop(stopAt)
      trackVoice(channel, {
        sources: [oscA, oscB],
        nodes: [oscA, oscB, filter, env, pan],
        endAt: stopAt,
      })
    }
    if (event.choir.length > 0 && timbre.choir > 0.05) {
      this.playChoir(channel, event.choir, when, attack, sustainEnd, release, stopAt)
    }
    if (event.organ.length > 0 && timbre.organ > 0.05) {
      this.playOrgan(channel, event.organ, when, attack, sustainEnd, release, stopAt)
    }
  }

  private playChoir(
    channel: TrackChannel,
    midis: readonly number[],
    when: number,
    attack: number,
    sustainEnd: number,
    release: number,
    stopAt: number,
  ): void {
    const ctx = this.ctx
    const vibDepth = this.vibratoDepth
    if (!(ctx && vibDepth)) {
      return
    }
    const timbre = channel.score.timbre
    const choirAttack = clamp(attack * 1.25, 0.6, 1.7)
    const peak = CHOIR_GAIN * timbre.choir
    for (let i = 0; i < midis.length; i++) {
      const midi = midis[i]
      if (midi === undefined) {
        continue
      }
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(midiToFreq(midi), when)
      try {
        vibDepth.connect(osc.detune)
      } catch {
        // Vibrato is optional coloration.
      }
      const formantLow = ctx.createBiquadFilter()
      formantLow.type = 'bandpass'
      formantLow.frequency.value = 760
      formantLow.Q.value = 3.6
      const formantHigh = ctx.createBiquadFilter()
      formantHigh.type = 'bandpass'
      formantHigh.frequency.value = 1180
      formantHigh.Q.value = 4.6
      const mixLow = ctx.createGain()
      mixLow.gain.value = 0.62
      const mixHigh = ctx.createGain()
      mixHigh.gain.value = 0.48
      const env = ctx.createGain()
      env.gain.setValueAtTime(0, when)
      env.gain.linearRampToValueAtTime(peak, when + choirAttack)
      env.gain.setValueAtTime(peak, when + Math.max(choirAttack + 0.05, sustainEnd))
      env.gain.linearRampToValueAtTime(0, when + sustainEnd + release)
      const pan = ctx.createStereoPanner()
      pan.pan.value = i % 2 === 0 ? -0.25 : 0.25
      osc.connect(formantLow)
      osc.connect(formantHigh)
      formantLow.connect(mixLow)
      formantHigh.connect(mixHigh)
      mixLow.connect(env)
      mixHigh.connect(env)
      env.connect(pan)
      pan.connect(channel.bus)
      osc.start(when)
      osc.stop(stopAt)
      trackVoice(channel, {
        sources: [osc],
        nodes: [osc, formantLow, formantHigh, mixLow, mixHigh, env, pan],
        endAt: stopAt,
        onCleanup: () => {
          try {
            vibDepth.disconnect(osc.detune)
          } catch {
            // Param already disconnected.
          }
        },
      })
    }
  }

  private playOrgan(
    channel: TrackChannel,
    midis: readonly number[],
    when: number,
    attack: number,
    sustainEnd: number,
    release: number,
    stopAt: number,
  ): void {
    const ctx = this.ctx
    const waves = this.waves
    if (!(ctx && waves)) {
      return
    }
    const timbre = channel.score.timbre
    const organAttack = clamp(attack * 0.7, 0.25, 0.9)
    const peak = ORGAN_GAIN * timbre.organ
    for (let i = 0; i < midis.length; i++) {
      const midi = midis[i]
      if (midi === undefined) {
        continue
      }
      const osc = ctx.createOscillator()
      osc.setPeriodicWave(waves.organ)
      osc.frequency.setValueAtTime(midiToFreq(midi), when)
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 2500
      filter.Q.value = 0.6
      const env = ctx.createGain()
      env.gain.setValueAtTime(0, when)
      env.gain.linearRampToValueAtTime(peak, when + organAttack)
      env.gain.setValueAtTime(peak, when + Math.max(organAttack + 0.05, sustainEnd))
      env.gain.linearRampToValueAtTime(0, when + sustainEnd + release)
      const pan = ctx.createStereoPanner()
      pan.pan.value = i % 2 === 0 ? -0.18 : 0.18
      osc.connect(filter)
      filter.connect(env)
      env.connect(pan)
      pan.connect(channel.bus)
      osc.start(when)
      osc.stop(stopAt)
      trackVoice(channel, {
        sources: [osc],
        nodes: [osc, filter, env, pan],
        endAt: stopAt,
      })
    }
  }

  private playBell(channel: TrackChannel, note: NoteEvent, when: number): void {
    const ctx = this.ctx
    const waves = this.waves
    if (!(ctx && waves)) {
      return
    }
    const timbre = channel.score.timbre
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(waves.bell)
    osc.frequency.setValueAtTime(midiToFreq(note.midi), when)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = timbre.bellCutoff
    filter.Q.value = 0.6
    const env = ctx.createGain()
    const decay = clamp(2.2 - (note.midi - 60) * 0.032, 0.9, 2.2)
    const attack = 0.006
    const peak = BELL_GAIN * timbre.bell * note.velocity
    env.gain.setValueAtTime(0.0001, when)
    env.gain.linearRampToValueAtTime(peak, when + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = note.pan
    osc.connect(filter)
    filter.connect(env)
    env.connect(pan)
    pan.connect(channel.bus)
    const stopAt = when + attack + decay + 0.06
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, filter, env, pan],
      endAt: stopAt,
    })
  }

  private playHarp(channel: TrackChannel, note: NoteEvent, when: number): void {
    const ctx = this.ctx
    const waves = this.waves
    if (!(ctx && waves)) {
      return
    }
    const timbre = channel.score.timbre
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(waves.harp)
    osc.frequency.setValueAtTime(midiToFreq(note.midi), when)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(timbre.harpCutoff, when)
    filter.Q.value = 0.7
    const env = ctx.createGain()
    const decay = clamp(1.05 - (note.midi - 55) * 0.01, 0.4, 1.05)
    const peak = HARP_GAIN * timbre.harp * note.velocity
    env.gain.setValueAtTime(0.0001, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.005)
    env.gain.exponentialRampToValueAtTime(0.0001, when + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = note.pan
    osc.connect(filter)
    filter.connect(env)
    env.connect(pan)
    pan.connect(channel.bus)
    const stopAt = when + decay + 0.06
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, filter, env, pan],
      endAt: stopAt,
    })
  }

  private playBass(channel: TrackChannel, note: NoteEvent, when: number): void {
    const ctx = this.ctx
    const waves = this.waves
    if (!(ctx && waves)) {
      return
    }
    const timbre = channel.score.timbre
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(waves.bass)
    osc.frequency.setValueAtTime(midiToFreq(note.midi), when)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = timbre.bassCutoff
    filter.Q.value = 0.8
    const env = ctx.createGain()
    const duration = Math.max(0.12, note.durSteps * channel.stepDuration)
    const release = 0.4
    const peak = BASS_GAIN * timbre.bass * note.velocity
    env.gain.setValueAtTime(0, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.085)
    env.gain.setValueAtTime(peak, when + Math.max(0.16, duration - 0.06))
    env.gain.linearRampToValueAtTime(0, when + duration + release)
    osc.connect(filter)
    filter.connect(env)
    env.connect(channel.bus)
    const stopAt = when + duration + release + 0.06
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, filter, env],
      endAt: stopAt,
    })
  }

  private playPerc(channel: TrackChannel, event: PercEvent, when: number): void {
    switch (event.kind) {
      case 'heart': {
        this.playHeart(channel, event, when)
        break
      }
      case 'drum': {
        this.playDrum(channel, event, when)
        break
      }
      case 'brush': {
        this.playNoiseHit(channel, event, when, 1500, 0.9, 0.13, BRUSH_GAIN)
        break
      }
      case 'tick': {
        this.playNoiseHit(channel, event, when, 2900, 1.8, 0.045, TICK_GAIN)
        break
      }
      case 'chime': {
        this.playChime(channel, event, when)
        break
      }
      default: {
        break
      }
    }
  }

  private intensityScale(): number {
    return 0.65 + this.intensity * 0.7
  }

  private playHeart(channel: TrackChannel, event: PercEvent, when: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    const timbre = channel.score.timbre
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(74, when)
    osc.frequency.exponentialRampToValueAtTime(40, when + 0.14)
    const env = ctx.createGain()
    const peak = HEART_GAIN * timbre.perc * this.intensityScale() * event.velocity
    env.gain.setValueAtTime(0, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.014)
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.4)
    osc.connect(env)
    env.connect(channel.bus)
    const stopAt = when + 0.44
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, env],
      endAt: stopAt,
    })
  }

  private playDrum(channel: TrackChannel, event: PercEvent, when: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    const timbre = channel.score.timbre
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(128, when)
    osc.frequency.exponentialRampToValueAtTime(56, when + 0.17)
    const env = ctx.createGain()
    const peak = DRUM_GAIN * timbre.perc * this.intensityScale() * event.velocity
    env.gain.setValueAtTime(0, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.34)
    const pan = ctx.createStereoPanner()
    pan.pan.value = event.pan
    osc.connect(env)
    env.connect(pan)
    pan.connect(channel.bus)
    const stopAt = when + 0.38
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, env, pan],
      endAt: stopAt,
    })
  }

  private playNoiseHit(
    channel: TrackChannel,
    event: PercEvent,
    when: number,
    filterHz: number,
    q: number,
    decay: number,
    baseGain: number,
  ): void {
    const ctx = this.ctx
    const noise = this.noiseBuffer
    if (!(ctx && noise)) {
      return
    }
    const timbre = channel.score.timbre
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = filterHz
    filter.Q.value = q
    const env = ctx.createGain()
    const peak = baseGain * (0.4 + timbre.perc * 0.8) * this.intensityScale() * event.velocity
    env.gain.setValueAtTime(0.0001, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, when + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = event.pan
    source.connect(filter)
    filter.connect(env)
    env.connect(pan)
    pan.connect(channel.bus)
    const offset = (event.step * 0.017) % 1.2
    source.start(when, offset)
    const stopAt = when + decay + 0.05
    source.stop(stopAt)
    trackVoice(channel, {
      sources: [source],
      nodes: [source, filter, env, pan],
      endAt: stopAt,
    })
  }

  private playChime(channel: TrackChannel, event: PercEvent, when: number): void {
    const ctx = this.ctx
    const waves = this.waves
    if (!(ctx && waves)) {
      return
    }
    const timbre = channel.score.timbre
    if (event.midi <= 0 || timbre.chime <= 0.05) {
      return
    }
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(waves.bell)
    osc.frequency.setValueAtTime(midiToFreq(event.midi), when)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 5200
    filter.Q.value = 0.5
    const env = ctx.createGain()
    const peak = CHIME_GAIN * timbre.chime * event.velocity
    const decay = 2.3
    env.gain.setValueAtTime(0.0001, when)
    env.gain.linearRampToValueAtTime(peak, when + 0.02)
    env.gain.exponentialRampToValueAtTime(0.0001, when + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = event.pan
    osc.connect(filter)
    filter.connect(env)
    env.connect(pan)
    pan.connect(channel.bus)
    const stopAt = when + decay + 0.06
    osc.start(when)
    osc.stop(stopAt)
    trackVoice(channel, {
      sources: [osc],
      nodes: [osc, filter, env, pan],
      endAt: stopAt,
    })
  }

  // ---- visibility --------------------------------------------------------

  private onVisibilityChange(): void {
    if (this.disposed || typeof document === 'undefined') {
      return
    }
    if (document.hidden) {
      this.hidden = true
      this.stopScheduler()
      const ctx = this.ctx
      if (ctx && ctx.state === 'running') {
        try {
          ctx.suspend().catch(() => undefined)
        } catch {
          // Ignore suspend failure.
        }
      }
      return
    }
    this.hidden = false
    const ctx = this.ctx
    if (!(ctx && this.started)) {
      return
    }
    try {
      ctx.resume().catch(() => undefined)
      if (!this.current || this.current.score.track !== this.track) {
        this.activateChannel()
      }
      this.startScheduler()
    } catch {
      // Visibility resume failure leaves music paused until the next gesture.
    }
  }
}
