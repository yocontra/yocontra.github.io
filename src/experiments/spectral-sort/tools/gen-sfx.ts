/**
 * Spectral Sort — deterministic séance-table SFX synthesis.
 *
 * Run from the repo root:
 *   bun src/experiments/spectral-sort/tools/gen-sfx.ts
 *
 * Writes 16-bit signed PCM mono WAV files into ../game/audio/.
 * Everything is additive / modal synthesis plus seeded filtered noise: no samples,
 * no dependencies, no async, and no nondeterministic randomness.
 */
// biome-ignore-all lint/complexity/useMaxParams: deterministic synthesis helpers mirror the voice parameters
// biome-ignore-all lint/style/noNonNullAssertion: DSP buffer helpers index into freshly allocated arrays
// biome-ignore-all lint/suspicious/noConsole: CLI build tool prints its report
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic synthesizer for every game sound
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 44_100
const AMBIENT_SR = 22_050
const OUTPUT_PEAK = 0.495 // -6.11 dBFS
const AMBIENT_PEAK = 0.25 // -12.04 dBFS
const MIN_FADE = 0.002
const MAX_PARTIAL_FREQ = 10_000 // keeps every partial comfortably below Nyquist
const HIT_DURATION = 0.26
const TWO_PI = Math.PI * 2

const here = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(here, '..', 'game', 'audio')

// ---------------------------------------------------------------------------
// Deterministic RNG + small math helpers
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

function seedFor(name: string): number {
  let hash = 2_166_136_261
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i)
    hash = Math.imul(hash, 16_777_619)
  }
  return hash >>> 0
}

function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/** Raised-cosine ramp from 0 to 1 over `attack` seconds. */
function smoothAttack(t: number, attack: number): number {
  if (t <= 0) {
    return 0
  }
  if (t >= attack) {
    return 1
  }
  return 0.5 - 0.5 * Math.cos((Math.PI * t) / attack)
}

// ---------------------------------------------------------------------------
// Voice primitives
// ---------------------------------------------------------------------------

interface PartialSpec {
  /** Frequency multiplier against the voice fundamental. */
  ratio: number
  /** Linear amplitude relative to the voice amplitude. */
  amp: number
  /** Multiplier on the voice decay time. Lower partials can ring longer or shorter. */
  decayScale?: number
  detuneCents?: number
  phase?: number
}

interface ChimeSpec {
  start?: number
  freq: number
  amp: number
  decay: number
  attack?: number
  partials: readonly PartialSpec[]
}

/**
 * Sum a bank of exponentially damped partials into `out`.
 * The smooth attack and exponential decay give a soft mallet / glass-bell onset
 * with natural modal ring-out; each partial has its own decay time.
 */
function addChime(out: Float64Array, sampleRate: number, spec: ChimeSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0004, spec.attack ?? 0.004)

  for (const partial of spec.partials) {
    const detune = partial.detuneCents ? 2 ** (partial.detuneCents / 1200) : 1
    const freq = spec.freq * partial.ratio * detune
    if (freq <= 0 || freq > MAX_PARTIAL_FREQ || freq > sampleRate * 0.45) {
      continue
    }
    const decay = Math.max(0.005, spec.decay * (partial.decayScale ?? 1))
    const amp = spec.amp * partial.amp
    const inc = (TWO_PI * freq) / sampleRate
    let phase = partial.phase ?? 0

    for (let i = 0; i < available; i++) {
      const t = i / sampleRate
      const env = smoothAttack(t, attack) * Math.exp(-t / decay)
      if (t > attack && env < 1e-6) {
        break
      }
      out[startSample + i]! += amp * env * Math.sin(phase)
      phase += inc
    }
  }
}

/** RBJ band-pass biquad applied to white noise, then RMS-normalized to 1. */
function makeBandNoise(
  count: number,
  sampleRate: number,
  rng: () => number,
  center: number,
  q: number,
): Float64Array {
  const result = new Float64Array(count)
  const w0 = (TWO_PI * Math.min(center, sampleRate * 0.42)) / sampleRate
  const alpha = Math.sin(w0) / (2 * Math.max(0.3, q))
  const a0 = 1 + alpha
  const a1 = -2 * Math.cos(w0)
  const a2 = 1 - alpha
  const b0 = alpha
  const b2 = -alpha
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  let sumSq = 0

  for (let i = 0; i < count; i++) {
    const x = rng() * 2 - 1
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    result[i] = y
    sumSq += y * y
  }

  const rms = Math.sqrt(sumSq / Math.max(1, count))
  if (rms > 1e-12) {
    for (let i = 0; i < count; i++) {
      result[i]! /= rms
    }
  }
  return result
}

interface NoiseBurstSpec {
  start?: number
  /** RMS scale relative to a unit-amplitude sine (peaks land around 2–3× this). */
  amp: number
  decay: number
  attack?: number
  center: number
  q?: number
}

/** Short band-limited noise tick (soft mallet felt, wooden knock, glass tinkle dust). */
function addBandNoise(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: NoiseBurstSpec,
): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const attack = Math.max(0.0005, spec.attack ?? 0.0018)
  const count = Math.min(
    out.length - startSample,
    Math.max(24, Math.ceil((attack + spec.decay * 7) * sampleRate)),
  )
  const noise = makeBandNoise(count, sampleRate, rng, spec.center, spec.q ?? 1.1)
  const tail = Math.min(64, Math.floor(count / 4))

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    let env = smoothAttack(t, attack) * Math.exp(-t / spec.decay)
    if (tail > 0 && i >= count - tail) {
      const u = (count - 1 - i) / tail
      env *= 0.5 - 0.5 * Math.cos(Math.PI * u)
    }
    out[startSample + i]! += noise[i]! * spec.amp * env
  }
}

interface NoiseSwellSpec {
  start?: number
  duration: number
  amp: number
  attack: number
  release: number
  center: number
  q?: number
}

/** Airy band-limited noise that swells in and out (sheen under chimes and bells). */
function addNoiseSwell(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: NoiseSwellSpec,
): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const count = Math.min(out.length - startSample, Math.round(spec.duration * sampleRate))
  if (count <= 2) {
    return
  }
  const noise = makeBandNoise(count, sampleRate, rng, spec.center, spec.q ?? 1.0)
  const actualDuration = count / sampleRate

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    const env = smoothAttack(t, spec.attack) * smoothAttack(actualDuration - t, spec.release)
    out[startSample + i]! += noise[i]! * spec.amp * env
  }
}

/** Chamberlin state-variable band-pass with an exponentially swept center frequency. */
function makeSweepNoise(
  count: number,
  sampleRate: number,
  rng: () => number,
  startFreq: number,
  endFreq: number,
  q: number,
): Float64Array {
  const result = new Float64Array(count)
  const damping = 1 / Math.max(0.6, q)
  const ratio = endFreq / startFreq
  let low = 0
  let band = 0
  let sumSq = 0

  for (let i = 0; i < count; i++) {
    const u = count > 1 ? i / (count - 1) : 0
    const fc = startFreq * ratio ** u
    const f = 2 * Math.sin((Math.PI * Math.min(fc, sampleRate * 0.2)) / sampleRate)
    const x = rng() * 2 - 1
    low += f * band
    const high = x - low - damping * band
    band += f * high
    result[i] = band
    sumSq += band * band
  }

  const rms = Math.sqrt(sumSq / Math.max(1, count))
  if (rms > 1e-12) {
    for (let i = 0; i < count; i++) {
      result[i]! /= rms
    }
  }
  return result
}

interface WhooshSpec {
  start?: number
  duration: number
  amp: number
  attack: number
  /** Required in 'puff' mode: exponential relaxation after the attack peak. */
  decay?: number
  release: number
  f0: number
  f1: number
  q?: number
  mode?: 'puff' | 'swell'
}

/** Soft breathy whoosh or rising shimmer wind with a smoothed release. */
function addWhoosh(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: WhooshSpec,
): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const count = Math.min(out.length - startSample, Math.round(spec.duration * sampleRate))
  if (count <= 2) {
    return
  }
  const noise = makeSweepNoise(count, sampleRate, rng, spec.f0, spec.f1, spec.q ?? 1.2)
  const duration = count / sampleRate
  const mode = spec.mode ?? 'puff'
  const decay = Math.max(0.01, spec.decay ?? 0.16)

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    const rise = smoothAttack(t, spec.attack)
    const fall = smoothAttack(duration - t, spec.release)
    const body = mode === 'puff' ? Math.exp(-Math.max(0, t - spec.attack) / decay) : 1
    out[startSample + i]! += noise[i]! * spec.amp * rise * body * fall
  }
}

// ---------------------------------------------------------------------------
// Timbre banks
// ---------------------------------------------------------------------------

interface HitProfile {
  attack: number
  decay: number
  partials: readonly PartialSpec[]
  tick: { center: number; q: number; amp: number; decay: number }
}

/**
 * Hue profiles:
 * 0 amber — warm and mellow, soft sub-octave and gentle highs
 * 1 teal  — glassy, quick sparkle and a tight detuned unison
 * 2 violet — bell-like, prominent inharmonic 2.76 / 4.07 / 5.4 modes
 * 3 crimson — woodier mallet, rounder fundamental and a low felt knock
 * 4 bone  — brightest celesta-like bell, stronger upper partials
 */
const HIT_PROFILES: readonly HitProfile[] = [
  {
    attack: 0.0038,
    decay: 0.115,
    partials: [
      { ratio: 0.5, amp: 0.13, decayScale: 1.05, phase: 0.2 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.11, decayScale: 1.08, detuneCents: 2.8, phase: 0.9 },
      { ratio: 2.0, amp: 0.17, decayScale: 0.67, phase: 0.25 },
      { ratio: 3.0, amp: 0.05, decayScale: 0.44, phase: 0.6 },
      { ratio: 4.11, amp: 0.014, decayScale: 0.28, phase: 0.1 },
    ],
    tick: { center: 1050, q: 0.95, amp: 0.018, decay: 0.007 },
  },
  {
    attack: 0.003,
    decay: 0.105,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.13, decayScale: 1.06, detuneCents: 3.4, phase: 1.2 },
      { ratio: 2.01, amp: 0.25, decayScale: 0.72, phase: 0.4 },
      { ratio: 3.02, amp: 0.095, decayScale: 0.5, phase: 0.8 },
      { ratio: 4.14, amp: 0.06, decayScale: 0.36, phase: 0.15 },
      { ratio: 6.3, amp: 0.022, decayScale: 0.22, phase: 0.7 },
    ],
    tick: { center: 3200, q: 1.5, amp: 0.02, decay: 0.0045 },
  },
  {
    attack: 0.0033,
    decay: 0.12,
    partials: [
      { ratio: 0.5, amp: 0.12, decayScale: 1.12, phase: 0.3 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.09, decayScale: 1.1, detuneCents: 2.2, phase: 1.5 },
      { ratio: 2.0, amp: 0.3, decayScale: 0.7, phase: 0.2 },
      { ratio: 2.76, amp: 0.21, decayScale: 0.5, phase: 0.55 },
      { ratio: 4.07, amp: 0.085, decayScale: 0.33, phase: 0.1 },
      { ratio: 5.4, amp: 0.032, decayScale: 0.24, phase: 0.85 },
    ],
    tick: { center: 1700, q: 1.2, amp: 0.018, decay: 0.0055 },
  },
  {
    attack: 0.004,
    decay: 0.088,
    partials: [
      { ratio: 0.5, amp: 0.06, decayScale: 0.95, phase: 0.4 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.02, amp: 0.105, decayScale: 0.55, phase: 0.3 },
      { ratio: 3.0, amp: 0.035, decayScale: 0.36, phase: 0.7 },
      { ratio: 4.55, amp: 0.022, decayScale: 0.22, phase: 0.2 },
    ],
    tick: { center: 560, q: 0.9, amp: 0.026, decay: 0.0085 },
  },
  {
    attack: 0.0028,
    decay: 0.098,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.005, amp: 0.34, decayScale: 0.72, phase: 0.35 },
      { ratio: 3.01, amp: 0.155, decayScale: 0.5, phase: 0.75 },
      { ratio: 4.02, amp: 0.06, decayScale: 0.35, phase: 0.1 },
      { ratio: 5.43, amp: 0.03, decayScale: 0.27, phase: 0.6 },
      { ratio: 6.27, amp: 0.018, decayScale: 0.2, phase: 0.2 },
    ],
    tick: { center: 3900, q: 1.4, amp: 0.02, decay: 0.004 },
  },
]

const WILD_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.11, decayScale: 1.07, detuneCents: 3, phase: 1.1 },
  { ratio: 2.004, amp: 0.27, decayScale: 0.7, phase: 0.35 },
  { ratio: 3.01, amp: 0.09, decayScale: 0.48, phase: 0.7 },
  { ratio: 4.12, amp: 0.042, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.018, decayScale: 0.25, phase: 0.55 },
]

const STAR_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.1, decayScale: 1.06, detuneCents: 2.6, phase: 1.2 },
  { ratio: 2.004, amp: 0.3, decayScale: 0.7, phase: 0.35 },
  { ratio: 3.01, amp: 0.125, decayScale: 0.48, phase: 0.7 },
  { ratio: 4.12, amp: 0.06, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.028, decayScale: 0.25, phase: 0.55 },
  { ratio: 6.3, amp: 0.015, decayScale: 0.2, phase: 0.2 },
]

const SHIMMER_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.004, amp: 0.25, decayScale: 0.68, phase: 0.3 },
  { ratio: 3.01, amp: 0.075, decayScale: 0.46, phase: 0.7 },
  { ratio: 4.12, amp: 0.03, decayScale: 0.32, phase: 0.15 },
]

const TINKLE_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.03, amp: 0.2, decayScale: 0.55, phase: 0.3 },
  { ratio: 3.08, amp: 0.055, decayScale: 0.38, phase: 0.6 },
  { ratio: 4.19, amp: 0.018, decayScale: 0.28, phase: 0.2 },
]

const CRACK_BODY_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.03, amp: 0.24, decayScale: 0.58, phase: 0.3 },
  { ratio: 3.08, amp: 0.085, decayScale: 0.4, phase: 0.65 },
  { ratio: 4.19, amp: 0.03, decayScale: 0.3, phase: 0.2 },
]

const CELESTA_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.07, decayScale: 1.15, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.1, decayScale: 1.06, detuneCents: 2.4, phase: 1.0 },
  { ratio: 2.004, amp: 0.27, decayScale: 0.7, phase: 0.3 },
  { ratio: 3.01, amp: 0.095, decayScale: 0.5, phase: 0.65 },
  { ratio: 4.12, amp: 0.042, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.016, decayScale: 0.25, phase: 0.5 },
]

const DARK_BELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.32, decayScale: 1.18, phase: 0.15 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.11, decayScale: 1.05, detuneCents: 2.8, phase: 1.1 },
  { ratio: 1.5, amp: 0.16, decayScale: 0.72, phase: 0.3 },
  { ratio: 2.0, amp: 0.2, decayScale: 0.62, phase: 0.45 },
  { ratio: 2.76, amp: 0.07, decayScale: 0.42, phase: 0.7 },
  { ratio: 3.6, amp: 0.028, decayScale: 0.3, phase: 0.2 },
]

const WARM_SOFT_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.08, decayScale: 1.08, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.0, amp: 0.14, decayScale: 0.6, phase: 0.3 },
  { ratio: 3.0, amp: 0.04, decayScale: 0.4, phase: 0.6 },
]

const DISTANT_CHIME_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.004, amp: 0.22, decayScale: 0.65, phase: 0.3 },
  { ratio: 2.76, amp: 0.06, decayScale: 0.44, phase: 0.6 },
  { ratio: 4.1, amp: 0.025, decayScale: 0.3, phase: 0.15 },
]

// ---------------------------------------------------------------------------
// SFX recipes
// ---------------------------------------------------------------------------

function synthHit(color: number, tier: number): Float64Array {
  const midiBase = [72, 74, 76, 79, 81][color]!
  const tierSemitones = [0, 1, 2, 3, 5][tier]!
  const freq = midiToFreq(midiBase + tierSemitones)
  const profile = HIT_PROFILES[color]!
  const out = new Float64Array(Math.round(HIT_DURATION * SR))
  const rng = mulberry32(seedFor(`hit_${color}_${tier}`))

  // Higher pitches and higher tiers naturally ring a little shorter.
  const decay = profile.decay * (midiToFreq(72) / freq) ** 0.16 * (1 - 0.03 * tier)
  addChime(out, SR, {
    freq,
    amp: 1,
    decay,
    attack: profile.attack,
    partials: profile.partials,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: profile.tick.amp,
    decay: profile.tick.decay,
    attack: 0.0018,
    center: profile.tick.center,
    q: profile.tick.q,
  })
  return out
}

function synthWild(): Float64Array {
  const out = new Float64Array(Math.round(0.55 * SR))
  const rng = mulberry32(seedFor('wild'))

  // Cmaj9 golden cascade: C6 E6 G6 B6 D7 G7.
  const notes = [
    { midi: 84, start: 0.0, amp: 0.58, decay: 0.2 },
    { midi: 88, start: 0.05, amp: 0.68, decay: 0.19 },
    { midi: 91, start: 0.1, amp: 0.64, decay: 0.18 },
    { midi: 95, start: 0.15, amp: 0.52, decay: 0.155 },
    { midi: 98, start: 0.2, amp: 0.42, decay: 0.14 },
    { midi: 103, start: 0.255, amp: 0.32, decay: 0.12 },
  ]
  for (const note of notes) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.003,
      partials: WILD_GLASS_PARTIALS,
    })
  }

  addNoiseSwell(out, SR, rng, {
    start: 0.015,
    duration: 0.5,
    amp: 0.024,
    attack: 0.12,
    release: 0.27,
    center: 4700,
    q: 0.9,
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.03,
    duration: 0.48,
    amp: 0.014,
    attack: 0.1,
    release: 0.26,
    center: 2400,
    q: 0.85,
  })
  return out
}

function synthCrack(): Float64Array {
  const out = new Float64Array(Math.round(0.35 * SR))
  const rng = mulberry32(seedFor('crack'))

  // Short glassy burst: resonant crack noise with a low-mid glass body.
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.22,
    decay: 0.021,
    attack: 0.0012,
    center: 3100,
    q: 1.1,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.085,
    decay: 0.014,
    attack: 0.001,
    center: 6100,
    q: 1.35,
  })
  addBandNoise(out, SR, rng, {
    start: 0.004,
    amp: 0.055,
    decay: 0.034,
    attack: 0.002,
    center: 1450,
    q: 0.9,
  })

  // Initial crystalline modes, slightly spread so the snap blooms instead of clicking.
  const body = [
    { start: 0, midi: 86, amp: 0.27, decay: 0.058 },
    { start: 0.004, midi: 91, amp: 0.34, decay: 0.05 },
    { start: 0, midi: 98, amp: 0.23, decay: 0.036 },
    { start: 0.008, midi: 103, amp: 0.19, decay: 0.028 },
    { start: 0, midi: 79, amp: 0.16, decay: 0.044 },
  ]
  for (const note of body) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.0016,
      partials: CRACK_BODY_PARTIALS,
    })
  }

  // Scattered high tinkles — upper partials above ~10 kHz are automatically skipped.
  const tinkles = [
    { start: 0.042, midi: 100, amp: 0.26, decay: 0.07 },
    { start: 0.078, midi: 105, amp: 0.19, decay: 0.06 },
    { start: 0.12, midi: 96, amp: 0.22, decay: 0.075 },
    { start: 0.164, midi: 107, amp: 0.15, decay: 0.055 },
    { start: 0.214, midi: 103, amp: 0.17, decay: 0.065 },
    { start: 0.255, midi: 110, amp: 0.09, decay: 0.045 },
  ]
  for (const tinkle of tinkles) {
    addChime(out, SR, {
      start: tinkle.start,
      freq: midiToFreq(tinkle.midi),
      amp: tinkle.amp,
      decay: tinkle.decay,
      attack: 0.0022,
      partials: TINKLE_PARTIALS,
    })
  }
  return out
}

function synthManifest(): Float64Array {
  const out = new Float64Array(Math.round(0.9 * SR))
  const rng = mulberry32(seedFor('manifest'))

  // Warm C3 gong with C2/G2 sub-hum and a handful of mellow inharmonic modes.
  const gongPartials: readonly PartialSpec[] = [
    { ratio: 0.5, amp: 0.5, decayScale: 1.15, phase: 0.15 },
    { ratio: 0.75, amp: 0.18, decayScale: 1.05, phase: 0.6 },
    { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
    { ratio: 1, amp: 0.14, decayScale: 1.1, detuneCents: 3.2, phase: 1.1 },
    { ratio: 1.5, amp: 0.25, decayScale: 0.8, phase: 0.3 },
    { ratio: 2.0, amp: 0.18, decayScale: 0.65, phase: 0.5 },
    { ratio: 2.38, amp: 0.08, decayScale: 0.5, phase: 0.8 },
    { ratio: 2.76, amp: 0.065, decayScale: 0.42, phase: 0.2 },
    { ratio: 3.5, amp: 0.032, decayScale: 0.32, phase: 0.55 },
    { ratio: 4.07, amp: 0.026, decayScale: 0.25, phase: 0.1 },
  ]
  addChime(out, SR, {
    freq: midiToFreq(48),
    amp: 1,
    decay: 0.46,
    attack: 0.0048,
    partials: gongPartials,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.05,
    decay: 0.022,
    attack: 0.0025,
    center: 480,
    q: 0.9,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.016,
    decay: 0.012,
    attack: 0.0018,
    center: 1700,
    q: 1.1,
  })

  // Ascending C major pentatonic shimmer tail, growing gently into the release.
  const shimmer = [84, 86, 88, 91, 93, 96, 98, 100]
  for (let i = 0; i < shimmer.length; i++) {
    const u = i / (shimmer.length - 1)
    addChime(out, SR, {
      start: 0.16 + i * 0.058,
      freq: midiToFreq(shimmer[i]!),
      amp: 0.145 + 0.06 * u,
      decay: 0.22 - 0.008 * i,
      attack: 0.0045,
      partials: SHIMMER_PARTIALS,
    })
  }
  addNoiseSwell(out, SR, rng, {
    start: 0.14,
    duration: 0.7,
    amp: 0.028,
    attack: 0.24,
    release: 0.28,
    center: 3800,
    q: 0.85,
  })
  return out
}

function synthMiss(): Float64Array {
  const out = new Float64Array(Math.round(0.28 * SR))
  const rng = mulberry32(seedFor('miss'))

  // Low wooden knock: damped sine pair plus soft band-limited thud and mallet felt.
  addChime(out, SR, {
    freq: 82,
    amp: 0.95,
    decay: 0.058,
    attack: 0.0035,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1.57, amp: 0.34, decayScale: 0.58, phase: 0.25 },
      { ratio: 2.4, amp: 0.12, decayScale: 0.34, phase: 0.55 },
    ],
  })
  addChime(out, SR, {
    start: 0.004,
    freq: 58,
    amp: 0.5,
    decay: 0.08,
    attack: 0.005,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.1 },
      { ratio: 2, amp: 0.12, decayScale: 0.6, phase: 0.5 },
    ],
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.105,
    decay: 0.02,
    attack: 0.0025,
    center: 430,
    q: 0.85,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.032,
    decay: 0.011,
    attack: 0.002,
    center: 950,
    q: 1.1,
  })
  return out
}

function synthCandle(): Float64Array {
  const out = new Float64Array(Math.round(0.7 * SR))
  const rng = mulberry32(seedFor('candle'))

  // Breath leaving a snuffed flame: down-swept band noise in three layers.
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.58,
    amp: 0.27,
    attack: 0.065,
    decay: 0.15,
    release: 0.16,
    f0: 1900,
    f1: 320,
    q: 1.12,
    mode: 'puff',
  })
  addWhoosh(out, SR, rng, {
    start: 0.015,
    duration: 0.48,
    amp: 0.18,
    attack: 0.05,
    decay: 0.16,
    release: 0.14,
    f0: 850,
    f1: 180,
    q: 1.0,
    mode: 'puff',
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.3,
    amp: 0.06,
    attack: 0.04,
    decay: 0.09,
    release: 0.08,
    f0: 4300,
    f1: 1500,
    q: 1.35,
    mode: 'puff',
  })

  // Low A-minor bell: A3 with a C4 minor third and a soft A2 hum.
  const bellStart = 0.045
  addChime(out, SR, {
    start: bellStart,
    freq: midiToFreq(57),
    amp: 0.82,
    decay: 0.25,
    attack: 0.005,
    partials: [
      { ratio: 0.5, amp: 0.24, decayScale: 1.12, phase: 0.2 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.1, decayScale: 1.05, detuneCents: 2.6, phase: 1.1 },
      { ratio: 1.5, amp: 0.09, decayScale: 0.6, phase: 0.5 },
      { ratio: 2, amp: 0.14, decayScale: 0.5, phase: 0.2 },
      { ratio: 2.76, amp: 0.035, decayScale: 0.3, phase: 0.6 },
    ],
  })
  addChime(out, SR, {
    start: bellStart + 0.014,
    freq: midiToFreq(60),
    amp: 0.22,
    decay: 0.21,
    attack: 0.006,
    partials: WARM_SOFT_PARTIALS,
  })
  return out
}

interface PadVoice {
  midi: number
  amp: number
  detuneHz: number
  h2: number
  phase: number
}

/** Slow-breathing pad envelope: raised-cosine rise, soft arch, raised-cosine fall. */
function padEnvelope(
  t: number,
  total: number,
  attack: number,
  release: number,
  archDepth: number,
  tremoloHz: number,
  tremoloDepth: number,
): number {
  let env = 1
  if (t < attack) {
    env = smoothAttack(t, attack)
  } else if (t > total - release) {
    env = smoothAttack(total - t, release)
  }
  const arch = 1 - archDepth * (1 - Math.sin((Math.PI * t) / total))
  const tremolo = 1 + tremoloDepth * Math.sin(TWO_PI * tremoloHz * t)
  return env * arch * tremolo
}

function addPadChord(
  out: Float64Array,
  sampleRate: number,
  voices: readonly PadVoice[],
  total: number,
  attack: number,
  release: number,
  archDepth: number,
  tremoloHz: number,
  tremoloDepth: number,
  start = 0,
): void {
  const startSample = Math.max(0, Math.round(start * sampleRate))
  const count = out.length - startSample

  for (const voice of voices) {
    const f = midiToFreq(voice.midi)
    const fundInc = (TWO_PI * f) / sampleRate
    const detuneInc = (TWO_PI * (f + voice.detuneHz)) / sampleRate
    const h2Inc = (TWO_PI * 2 * f) / sampleRate
    let fundPhase = voice.phase
    let detunePhase = voice.phase + 1.3
    let h2Phase = voice.phase * 0.5 + 0.4

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate
      const env = padEnvelope(t, total, attack, release, archDepth, tremoloHz, tremoloDepth)
      const tone = Math.sin(fundPhase) + 0.55 * Math.sin(detunePhase) + voice.h2 * Math.sin(h2Phase)
      out[startSample + i]! += voice.amp * env * tone
      fundPhase += fundInc
      detunePhase += detuneInc
      h2Phase += h2Inc
    }
  }
}

function synthWin(): Float64Array {
  const out = new Float64Array(Math.round(1.8 * SR))
  const rng = mulberry32(seedFor('win'))
  const total = 1.8

  // Warm C(add9) pad swell under the arpeggio.
  const padVoices: readonly PadVoice[] = [
    { midi: 48, amp: 0.25, detuneHz: 0.14, h2: 0.12, phase: 0.25 }, // C3
    { midi: 55, amp: 0.16, detuneHz: 0.19, h2: 0.09, phase: 1.4 }, // G3
    { midi: 60, amp: 0.12, detuneHz: 0.27, h2: 0.07, phase: 2.2 }, // C4
    { midi: 62, amp: 0.075, detuneHz: 0.21, h2: 0.04, phase: 0.7 }, // D4 add9
    { midi: 64, amp: 0.1, detuneHz: 0.33, h2: 0.055, phase: 1.9 }, // E4
    { midi: 72, amp: 0.035, detuneHz: 0.45, h2: 0.02, phase: 0.4 }, // C5 halo
    { midi: 76, amp: 0.025, detuneHz: 0.51, h2: 0.015, phase: 1.1 }, // E5 halo
  ]
  addPadChord(out, SR, padVoices, total, 0.75, 0.58, 0.15, 0.21, 0.035)

  // Luminous resolving celesta arpeggio: C5 E5 G5 C6 D6 E6 G6 C7.
  const arp = [
    { midi: 72, start: 0.0, amp: 0.58, decay: 0.62 },
    { midi: 76, start: 0.115, amp: 0.64, decay: 0.58 },
    { midi: 79, start: 0.23, amp: 0.68, decay: 0.55 },
    { midi: 84, start: 0.35, amp: 0.66, decay: 0.54 },
    { midi: 86, start: 0.48, amp: 0.58, decay: 0.5 },
    { midi: 88, start: 0.62, amp: 0.52, decay: 0.44 },
    { midi: 91, start: 0.78, amp: 0.42, decay: 0.38 },
    { midi: 96, start: 0.96, amp: 0.3, decay: 0.31 },
  ]
  for (const note of arp) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.0048,
      partials: CELESTA_PARTIALS,
    })
  }

  addNoiseSwell(out, SR, rng, {
    start: 0.2,
    duration: 1.35,
    amp: 0.018,
    attack: 0.55,
    release: 0.55,
    center: 3600,
    q: 0.85,
  })
  return out
}

function synthLose(): Float64Array {
  const out = new Float64Array(Math.round(1.6 * SR))
  const rng = mulberry32(seedFor('lose'))
  const total = 1.6

  // Dark C-minor pad with a low C2 anchor.
  const padVoices: readonly PadVoice[] = [
    { midi: 36, amp: 0.3, detuneHz: 0.09, h2: 0.16, phase: 0.2 }, // C2
    { midi: 48, amp: 0.25, detuneHz: 0.16, h2: 0.12, phase: 1.2 }, // C3
    { midi: 51, amp: 0.13, detuneHz: 0.19, h2: 0.06, phase: 2.1 }, // Eb3
    { midi: 55, amp: 0.13, detuneHz: 0.21, h2: 0.06, phase: 0.5 }, // G3
    { midi: 60, amp: 0.075, detuneHz: 0.25, h2: 0.035, phase: 1.7 }, // C4
    { midi: 63, amp: 0.038, detuneHz: 0.29, h2: 0.02, phase: 0.9 }, // Eb4
  ]
  addPadChord(out, SR, padVoices, total, 0.32, 0.55, 0.18, 0.17, 0.045)

  // Descending C-minor toll: G4 → Eb4 → C4 → G3 → C3.
  const toll = [
    { midi: 67, start: 0.02, amp: 0.52, decay: 0.44 },
    { midi: 63, start: 0.26, amp: 0.56, decay: 0.48 },
    { midi: 60, start: 0.5, amp: 0.6, decay: 0.52 },
    { midi: 55, start: 0.76, amp: 0.66, decay: 0.56 },
    { midi: 48, start: 1.02, amp: 0.82, decay: 0.52 },
  ]
  for (const note of toll) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.006,
      partials: DARK_BELL_PARTIALS,
    })
  }
  // A faint minor-third shadow reinforces the final low C toll.
  addChime(out, SR, {
    start: 1.035,
    freq: midiToFreq(63),
    amp: 0.12,
    decay: 0.4,
    attack: 0.007,
    partials: WARM_SOFT_PARTIALS,
  })
  addBandNoise(out, SR, rng, {
    start: 1.02,
    amp: 0.028,
    decay: 0.032,
    attack: 0.003,
    center: 240,
    q: 0.9,
  })
  return out
}

function synthStar(index: number): Float64Array {
  const out = new Float64Array(Math.round(0.4 * SR))
  const rng = mulberry32(seedFor(`star_${index + 1}`))
  const midi = [84, 88, 91][index]!
  const decay = [0.195, 0.18, 0.163][index]!

  addChime(out, SR, {
    freq: midiToFreq(midi),
    amp: 1,
    decay,
    attack: 0.0032,
    partials: STAR_GLASS_PARTIALS,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.02,
    decay: 0.0032,
    attack: 0.0012,
    center: 5200,
    q: 1.5,
  })
  return out
}

function synthUiClick(): Float64Array {
  const out = new Float64Array(Math.round(0.09 * SR))
  const rng = mulberry32(seedFor('ui_click'))

  // Soft wax/wood contact with a tiny tonal body.
  addChime(out, SR, {
    freq: 415,
    amp: 0.55,
    decay: 0.018,
    attack: 0.0018,
    partials: [
      { ratio: 0.5, amp: 0.22, decayScale: 1.08, phase: 0.15 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.0, amp: 0.26, decayScale: 0.52, phase: 0.3 },
      { ratio: 3.72, amp: 0.075, decayScale: 0.3, phase: 0.55 },
    ],
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.1,
    decay: 0.0045,
    attack: 0.001,
    center: 1220,
    q: 1.2,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.052,
    decay: 0.0065,
    attack: 0.0012,
    center: 640,
    q: 0.9,
  })
  return out
}

function synthUiBack(): Float64Array {
  const out = new Float64Array(Math.round(0.12 * SR))
  const rng = mulberry32(seedFor('ui_back'))

  // Lower, rounder, slower-onset cousin of ui_click.
  addChime(out, SR, {
    freq: 280,
    amp: 0.6,
    decay: 0.03,
    attack: 0.003,
    partials: [
      { ratio: 0.5, amp: 0.25, decayScale: 1.08, phase: 0.15 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.0, amp: 0.15, decayScale: 0.5, phase: 0.3 },
      { ratio: 3.02, amp: 0.04, decayScale: 0.3, phase: 0.55 },
    ],
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.072,
    decay: 0.008,
    attack: 0.0018,
    center: 520,
    q: 0.9,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.026,
    decay: 0.0055,
    attack: 0.002,
    center: 1050,
    q: 1.0,
  })
  return out
}

function synthUiStart(): Float64Array {
  const out = new Float64Array(Math.round(0.6 * SR))
  const rng = mulberry32(seedFor('ui_start'))

  // Rising glass arpeggio that opens the table.
  const notes = [
    { midi: 72, start: 0.02, amp: 0.37, decay: 0.28 },
    { midi: 76, start: 0.07, amp: 0.4, decay: 0.27 },
    { midi: 79, start: 0.12, amp: 0.43, decay: 0.25 },
    { midi: 84, start: 0.17, amp: 0.4, decay: 0.23 },
    { midi: 88, start: 0.22, amp: 0.36, decay: 0.21 },
    { midi: 91, start: 0.27, amp: 0.31, decay: 0.19 },
    { midi: 96, start: 0.33, amp: 0.23, decay: 0.16 },
  ]
  for (const note of notes) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.004,
      partials: WILD_GLASS_PARTIALS,
    })
  }

  // Warm body underneath plus three rising wind layers.
  addChime(out, SR, {
    start: 0.005,
    freq: midiToFreq(60),
    amp: 0.2,
    decay: 0.35,
    attack: 0.018,
    partials: WARM_SOFT_PARTIALS,
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.55,
    amp: 0.24,
    attack: 0.25,
    release: 0.22,
    f0: 280,
    f1: 3000,
    q: 1.35,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.52,
    amp: 0.16,
    attack: 0.2,
    release: 0.2,
    f0: 520,
    f1: 1900,
    q: 1.15,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.5,
    amp: 0.06,
    attack: 0.22,
    release: 0.2,
    f0: 1500,
    f1: 4000,
    q: 1.4,
    mode: 'swell',
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.05,
    duration: 0.5,
    amp: 0.014,
    attack: 0.25,
    release: 0.2,
    center: 3600,
    q: 0.85,
  })
  return out
}

/** Add one periodic sine component whose value is exactly zero at the loop seam. */
function addPeriodicTone(
  out: Float64Array,
  cyclesAcrossLoop: number,
  amp: number,
  phase: number,
  modCycles = 0,
  modPhase = 0,
  modDepth = 0,
): void {
  const n = out.length
  const phaseStep = (TWO_PI * cyclesAcrossLoop) / n
  const modStep = (TWO_PI * modCycles) / n
  const baseOffset = Math.sin(phase)
  let ph = phase
  let mod = modPhase

  for (let i = 0; i < n; i++) {
    const envelope = modDepth === 0 ? 1 : 1 + modDepth * Math.sin(mod)
    out[i]! += amp * envelope * (Math.sin(ph) - baseOffset)
    ph += phaseStep
    mod += modStep
  }
}

/** Seamless 10 s room tone at 22.05 kHz. All periodic partials use integer cycles per loop. */
function synthAmbient(): Float64Array {
  const sampleRate = AMBIENT_SR
  const duration = 10
  const n = sampleRate * duration
  const total = duration
  const out = new Float64Array(n)
  const rng = mulberry32(seedFor('ambient'))

  // Low warm C2 / G2 / C3 drone. Slightly split pairs beat slowly across the 10 s loop.
  const drone: readonly [number, number, number, number, number, number][] = [
    // cycles (×0.1 Hz), amp, phase, modCycles, modPhase, modDepth
    [654, 0.5, 0.25, 1, 0.4, 0.16], // C2 65.4
    [655, 0.36, 1.9, 1, 2.1, 0.18], // C2 65.5
    [978, 0.23, 2.6, 2, 1.2, 0.22], // G2 97.8
    [980, 0.21, 0.4, 2, 2.9, 0.2], // G2 98.0
    [1307, 0.2, 1.15, 1, 1.8, 0.15], // C3 130.7
    [1309, 0.14, 2.8, 1, 0.2, 0.13], // C3 130.9
    [1960, 0.06, 0.7, 2, 0.9, 0.2], // G3 196.0
    [2616, 0.028, 1.6, 1, 2.4, 0.24], // C4 colour
    [2612, 0.022, 2.3, 2, 0.7, 0.2], // C4 colour, slightly flat
  ]
  for (const [cycles, amp, phase, modCycles, modPhase, modDepth] of drone) {
    addPeriodicTone(out, cycles, amp, phase, modCycles, modPhase, modDepth)
  }

  // Gentle airy breath: a periodic band-limited noise-like texture built from 72 sines.
  const air = new Float64Array(n)
  const airComponents = 72
  for (let j = 0; j < airComponents; j++) {
    const rawFreq = 200 + rng() * 1500
    const cycles = Math.max(1, Math.round(rawFreq * total))
    const freq = cycles / total
    const shape = Math.exp(-0.5 * (Math.log(freq / 650) / 0.6) ** 2)
    const amp = (0.35 + 0.65 * rng()) * shape
    const phase = rng() * TWO_PI
    const phaseStep = (TWO_PI * cycles) / n
    const baseOffset = Math.sin(phase)
    let ph = phase
    for (let i = 0; i < n; i++) {
      air[i]! += amp * (Math.sin(ph) - baseOffset)
      ph += phaseStep
    }
  }
  let airSumSq = 0
  for (let i = 0; i < n; i++) {
    airSumSq += air[i]! * air[i]!
  }
  const airRms = Math.sqrt(airSumSq / n) || 1
  for (let i = 0; i < n; i++) {
    const u = i / n // phase fraction through the loop
    const breath =
      0.56 +
      0.26 * Math.sin(TWO_PI * 2 * u - Math.PI / 2 + 0.35) +
      0.13 * Math.sin(TWO_PI * 3 * u + 1.1) +
      0.05 * Math.sin(TWO_PI * 7 * u + 0.4)
    out[i]! += (air[i]! / airRms) * 0.15 * breath
  }

  // Three distant, very soft high chimes, each fully inside the loop.
  const chimes = [
    { start: 2.2, midi: 88, amp: 0.08, decay: 0.8 },
    { start: 4.85, midi: 91, amp: 0.065, decay: 0.75 },
    { start: 7.15, midi: 84, amp: 0.075, decay: 0.9 },
  ]
  for (const chime of chimes) {
    addChime(out, sampleRate, {
      start: chime.start,
      freq: midiToFreq(chime.midi),
      amp: chime.amp,
      decay: chime.decay,
      attack: 0.012,
      partials: DISTANT_CHIME_PARTIALS,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
// Finalization, WAV encoding, validation
// ---------------------------------------------------------------------------

interface FinalizeOptions {
  peak: number
  fadeIn: number
  fadeOut: number
}

function fadeWeight(
  index: number,
  n: number,
  fadeInSamples: number,
  fadeOutSamples: number,
): number {
  let weight = 1
  if (index < fadeInSamples) {
    const x = index / fadeInSamples
    weight *= 0.5 - 0.5 * Math.cos(Math.PI * x)
  }
  if (index >= n - fadeOutSamples) {
    const x = (n - 1 - index) / fadeOutSamples
    weight *= 0.5 - 0.5 * Math.cos(Math.PI * x)
  }
  return weight
}

/**
 * Apply clean boundary fades, remove DC exactly through the same taper, and peak-normalize.
 * Because DC is removed as (sample - d) * weight, the taper removes the mean while keeping
 * both endpoints at exact zero. No clipping or limiter is needed.
 */
function finalize(input: Float64Array, sampleRate: number, opts: FinalizeOptions): Float64Array {
  const n = input.length
  if (n < 16) {
    throw new Error('Buffer is too short to finalize')
  }
  if (opts.fadeIn < MIN_FADE - 1e-9 || opts.fadeOut < MIN_FADE - 1e-9) {
    throw new Error(`Fades must be at least ${MIN_FADE * 1000} ms`)
  }
  const fadeInSamples = Math.max(1, Math.round(opts.fadeIn * sampleRate))
  const fadeOutSamples = Math.max(1, Math.round(opts.fadeOut * sampleRate))
  const weights = new Float64Array(n)
  let sumWeights = 0
  let sumWeighted = 0

  for (let i = 0; i < n; i++) {
    const w = fadeWeight(i, n, fadeInSamples, fadeOutSamples)
    weights[i] = w
    sumWeights += w
    sumWeighted += input[i]! * w
  }
  if (sumWeights <= 1e-9) {
    throw new Error('Fade window covers the entire buffer')
  }
  const dc = sumWeighted / sumWeights

  let peak = 0
  for (let i = 0; i < n; i++) {
    const value = (input[i]! - dc) * weights[i]!
    input[i] = value
    const abs = Math.abs(value)
    if (abs > peak) {
      peak = abs
    }
  }
  if (!(peak > 0)) {
    throw new Error('Cannot normalize a silent buffer')
  }

  const scale = opts.peak / peak
  for (let i = 0; i < n; i++) {
    input[i]! *= scale
  }
  input[0] = 0
  input[n - 1] = 0
  return input
}

function encodeWav(samples: Float64Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2
  const bytes = new Uint8Array(44 + dataBytes)
  const view = new DataView(bytes.buffer)
  const tag = (offset: number, text: string): void => {
    for (let i = 0; i < 4; i++) {
      bytes[offset + i] = text.charCodeAt(i)
    }
  }

  tag(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  tag(36, 'data')
  view.setUint32(40, dataBytes, true)

  for (let i = 0; i < samples.length; i++) {
    // Deterministic round-to-nearest quantization; no dither so endpoints stay exactly zero.
    const value = Math.max(-32_768, Math.min(32_767, Math.round(samples[i]! * 32_767)))
    view.setInt16(44 + i * 2, value, true)
  }
  return bytes
}

interface WavStats {
  format: number
  channels: number
  bitsPerSample: number
  sampleRate: number
  samples: number
  bytes: number
  peakAbs: number
  peakDb: number
  dcOffset: number
  maxInt: number
  minInt: number
  first: number
  last: number
}

function inspectWav(path: string): WavStats {
  const data = readFileSync(path)
  if (data.length < 44) {
    throw new Error(`${path}: shorter than a WAV header`)
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const tag = (offset: number): string =>
    String.fromCharCode(data[offset]!, data[offset + 1]!, data[offset + 2]!, data[offset + 3]!)

  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(12) !== 'fmt ' || tag(36) !== 'data') {
    throw new Error(`${path}: unexpected WAV chunk layout`)
  }
  const format = view.getUint16(20, true)
  const channels = view.getUint16(22, true)
  const sampleRate = view.getUint32(24, true)
  const bitsPerSample = view.getUint16(34, true)
  const dataBytes = view.getUint32(40, true)
  if (dataBytes !== data.length - 44) {
    throw new Error(`${path}: data chunk size mismatch`)
  }
  if (dataBytes % 2 !== 0) {
    throw new Error(`${path}: odd PCM data length`)
  }

  const samples = dataBytes / 2
  let maxInt = 0
  let minInt = 0
  let maxAbsInt = 0
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const sample = view.getInt16(44 + i * 2, true)
    if (sample > maxInt) {
      maxInt = sample
    }
    if (sample < minInt) {
      minInt = sample
    }
    const abs = Math.abs(sample)
    if (abs > maxAbsInt) {
      maxAbsInt = abs
    }
    sum += sample
  }
  const peakAbs = maxAbsInt / 32_767
  return {
    format,
    channels,
    bitsPerSample,
    sampleRate,
    samples,
    bytes: data.length,
    peakAbs,
    peakDb: peakAbs > 0 ? 20 * Math.log10(peakAbs) : Number.NEGATIVE_INFINITY,
    dcOffset: samples > 0 ? sum / samples / 32_767 : 0,
    maxInt,
    minInt,
    first: samples > 0 ? view.getInt16(44, true) : 0,
    last: samples > 0 ? view.getInt16(44 + (samples - 1) * 2, true) : 0,
  }
}

interface EmitOptions {
  duration: number
  sampleRate?: number
  peak?: number
  fadeIn?: number
  fadeOut: number
  ambient?: boolean
}

interface GeneratedRow {
  name: string
  stats: WavStats
}

const generated: GeneratedRow[] = []

function emitAsset(name: string, raw: Float64Array, opts: EmitOptions): void {
  const sampleRate = opts.sampleRate ?? SR
  const expectedSamples = Math.round(opts.duration * sampleRate)
  if (raw.length !== expectedSamples) {
    throw new Error(`${name}: synth produced ${raw.length} samples, expected ${expectedSamples}`)
  }
  const targetPeak = opts.peak ?? OUTPUT_PEAK
  const buf = finalize(raw, sampleRate, {
    peak: targetPeak,
    fadeIn: opts.fadeIn ?? MIN_FADE,
    fadeOut: opts.fadeOut,
  })
  const wav = encodeWav(buf, sampleRate)
  const path = join(outDir, `${name}.wav`)
  writeFileSync(path, wav)
  const stats = inspectWav(path)
  const problems: string[] = []

  if (stats.format !== 1) {
    problems.push(`format ${stats.format} is not PCM`)
  }
  if (stats.channels !== 1) {
    problems.push(`channels ${stats.channels} is not mono`)
  }
  if (stats.bitsPerSample !== 16) {
    problems.push(`bits ${stats.bitsPerSample} is not 16`)
  }
  if (stats.sampleRate !== sampleRate) {
    problems.push(`sample rate ${stats.sampleRate} != ${sampleRate}`)
  }
  if (stats.samples !== expectedSamples) {
    problems.push(`samples ${stats.samples} != ${expectedSamples}`)
  }
  if (!(stats.peakAbs > 0.2 && stats.peakAbs <= 0.5)) {
    problems.push(`peak ${stats.peakAbs.toFixed(5)} outside (0.2, 0.5]`)
  }
  if (Math.abs(stats.peakAbs - targetPeak) > 0.001) {
    problems.push(`peak ${stats.peakAbs.toFixed(5)} far from target ${targetPeak}`)
  }
  if (stats.first !== 0 || stats.last !== 0) {
    problems.push(`endpoints are not exact zero (first ${stats.first}, last ${stats.last})`)
  }
  if (Math.abs(stats.dcOffset) > 2e-4) {
    problems.push(`DC offset ${stats.dcOffset.toFixed(6)}`)
  }
  if (stats.maxInt >= 32_767 || stats.minInt <= -32_768) {
    problems.push('PCM sample reached full-scale clip')
  }
  // Seam continuity: both endpoints zero and the wrap step has no jump.
  if (opts.ambient && stats.first !== stats.last) {
    problems.push('ambient loop seam mismatch')
  }
  if (problems.length > 0) {
    throw new Error(`${name}.wav validation failed: ${problems.join('; ')}`)
  }

  generated.push({ name: `${name}.wav`, stats })
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  mkdirSync(outDir, { recursive: true })

  // Orb absorbs: 5 hues × 5 tiers.
  for (let color = 0; color < 5; color++) {
    for (let tier = 0; tier < 5; tier++) {
      emitAsset(`hit_${color}_${tier}`, synthHit(color, tier), {
        duration: HIT_DURATION,
        fadeIn: 0.002,
        fadeOut: 0.045,
      })
    }
  }

  emitAsset('wild', synthWild(), { duration: 0.55, fadeOut: 0.055 })
  emitAsset('crack', synthCrack(), { duration: 0.35, fadeOut: 0.04 })
  emitAsset('manifest', synthManifest(), { duration: 0.9, fadeOut: 0.06 })
  emitAsset('miss', synthMiss(), { duration: 0.28, fadeOut: 0.045 })
  emitAsset('candle', synthCandle(), { duration: 0.7, fadeOut: 0.06 })
  emitAsset('win', synthWin(), { duration: 1.8, fadeOut: 0.1 })
  emitAsset('lose', synthLose(), { duration: 1.6, fadeOut: 0.12 })

  for (let i = 0; i < 3; i++) {
    emitAsset(`star_${i + 1}`, synthStar(i), {
      duration: 0.4,
      fadeIn: 0.002,
      fadeOut: 0.06,
    })
  }

  emitAsset('ui_click', synthUiClick(), { duration: 0.09, fadeIn: 0.002, fadeOut: 0.022 })
  emitAsset('ui_back', synthUiBack(), { duration: 0.12, fadeIn: 0.0025, fadeOut: 0.028 })
  emitAsset('ui_start', synthUiStart(), { duration: 0.6, fadeOut: 0.055 })
  emitAsset('ambient', synthAmbient(), {
    duration: 10,
    sampleRate: AMBIENT_SR,
    peak: AMBIENT_PEAK,
    fadeIn: 0.003,
    fadeOut: 0.003,
    ambient: true,
  })

  const nameWidth = Math.max(16, ...generated.map((row) => row.name.length))
  const lines: string[] = []
  lines.push('Spectral Sort — séance SFX synthesis')
  lines.push(
    `${'file'.padEnd(nameWidth)}  ${'rate'.padStart(5)}  ${'dur(s)'.padStart(6)}  ${'bytes'.padStart(7)}  ${'maxAbs'.padStart(7)}  ${'dBFS'.padStart(7)}  ${'DC'.padStart(10)}  status`,
  )
  for (const row of generated) {
    const s = row.stats
    const ok =
      s.format === 1 &&
      s.channels === 1 &&
      s.bitsPerSample === 16 &&
      s.peakAbs > 0.2 &&
      s.peakAbs <= 0.5 &&
      s.first === 0 &&
      s.last === 0 &&
      Math.abs(s.dcOffset) <= 2e-4
    const dcValue = Math.abs(s.dcOffset) < 5e-7 ? 0 : s.dcOffset
    const dc = `${dcValue >= 0 ? '+' : ''}${dcValue.toFixed(6)}`
    lines.push(
      `${row.name.padEnd(nameWidth)}  ${String(s.sampleRate).padStart(5)}  ${(s.samples / s.sampleRate).toFixed(3).padStart(6)}  ${String(s.bytes).padStart(7)}  ${s.peakAbs.toFixed(4).padStart(7)}  ${s.peakDb.toFixed(2).padStart(7)}  ${dc.padStart(10)}  ${ok ? 'ok' : 'FAIL'}`,
    )
  }

  const totalBytes = generated.reduce((sum, row) => sum + row.stats.bytes, 0)
  lines.push('')
  lines.push(`Generated ${generated.length} files in ${outDir}`)
  lines.push(
    `Total bytes: ${totalBytes.toLocaleString('en-US')} (${(totalBytes / 1024).toFixed(1)} KiB, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB)`,
  )
  lines.push('Format: 16-bit signed PCM, mono; 44.1 kHz (ambient 22.05 kHz).')
  lines.push(
    'Peak check: PASS — every maxAbs printed above is > 0.2 and <= 0.5; first and last samples are exactly 0; DC offset is negligible.',
  )
  lines.push('Deterministic fixed seeds; rerunning overwrites byte-identical files.')
  console.log(lines.join('\n'))
}

main()
