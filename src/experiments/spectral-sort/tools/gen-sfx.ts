/**
 * Spectral Sort — deterministic séance-table SFX synthesis (v4 quality uplift).
 *
 * Run from the project root:
 *   bun tools/gen-sfx.ts
 *
 * Writes 39 16-bit signed PCM mono WAV files into ../game/audio/.
 * Toolkit: additive modal synthesis (inharmonic struck glass/bell partials,
 * pitch-dropping brass/membrane drums, wooden body taps), additive formant choir
 * and bowed-glass voices, filtered/swept/fluttered noise, tanh saturation, a mono
 * 4-line FDN (Hadamard) reverb with damping, a soft-knee limiter and peak
 * normalization. Everything is seeded and deterministic: no samples, no deps,
 * no async, no nondeterministic randomness.
 */
// biome-ignore-all lint/complexity/useMaxParams: deterministic synthesis helpers mirror the voice parameters
// biome-ignore-all lint/style/noNonNullAssertion: DSP buffer helpers index into freshly allocated arrays
// biome-ignore-all lint/suspicious/noConsole: CLI build tool prints its report
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic synthesizer for every game sound
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 44_100
const AMBIENT_SR = 32_000
const AMBIENT_DURATION = 10
/** main.as restarts ambient when its timer crosses 9.85 s; the loop bed is built on this period. */
const AMBIENT_LOOP_DURATION = 9.85
const OUTPUT_PEAK_DB = -2.0
const AMBIENT_PEAK_DB = -12.0
const MIN_FADE = 0.002
const MAX_PARTIAL_FREQ = 14_000
const TWO_PI = Math.PI * 2
/** Soft-limiter knee for one-shots: tames transient spikes, lifts body after normalization. */
const ONESHOT_KNEE = 0.48
const HIT_FADE_IN = 0.002
const HIT_FADE_OUT = 0.075

const DUR = {
  hit: 0.32,
  wild: 0.58,
  crack: 0.4,
  manifest: 1.0,
  miss: 0.32,
  candle: 0.72,
  win: 2.0,
  lose: 1.8,
  star: 0.45,
  uiClick: 0.11,
  uiBack: 0.15,
  uiStart: 0.7,
  ambient: AMBIENT_DURATION,
} as const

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

function dbToGain(db: number): number {
  return 10 ** (db / 20)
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

function makeBuffer(duration: number, sampleRate = SR): Float64Array {
  return new Float64Array(Math.round(duration * sampleRate))
}

// ---------------------------------------------------------------------------
// Biquad noise sources
// ---------------------------------------------------------------------------

type FilterType = 'bandpass' | 'lowpass' | 'highpass'

interface Biquad {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}

function designBiquad(sampleRate: number, type: FilterType, freq: number, q: number): Biquad {
  const cutoff = Math.min(Math.max(freq, 12), sampleRate * 0.45)
  const w0 = (TWO_PI * cutoff) / sampleRate
  const cos = Math.cos(w0)
  const alpha = Math.sin(w0) / (2 * Math.max(0.2, q))
  let b0: number
  let b1: number
  let b2: number
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2
    b1 = 1 - cos
    b2 = (1 - cos) / 2
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2
    b1 = -(1 + cos)
    b2 = (1 + cos) / 2
  } else {
    b0 = alpha
    b1 = 0
    b2 = -alpha
  }
  const a0 = 1 + alpha
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cos) / a0, a2: (1 - alpha) / a0 }
}

/** White noise through an RBJ biquad, RMS-normalized to 1. */
function makeFilteredNoise(
  count: number,
  sampleRate: number,
  rng: () => number,
  type: FilterType,
  freq: number,
  q: number,
): Float64Array {
  const result = new Float64Array(count)
  const c = designBiquad(sampleRate, type, freq, q)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  let sumSq = 0
  for (let i = 0; i < count; i++) {
    const x = rng() * 2 - 1
    const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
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

/**
 * Loop-periodic filtered noise: the same white-noise buffer is passed through a
 * biquad twice, and the second pass is recorded. Because the input is exactly
 * periodic, the stable filter reaches its periodic steady state, so the output
 * wraps with no seam discontinuity (the startup transient of pass 1 has decayed).
 */
function makeCircularNoise(
  count: number,
  sampleRate: number,
  rng: () => number,
  type: FilterType,
  freq: number,
  q: number,
): Float64Array {
  const input = new Float64Array(count)
  for (let i = 0; i < count; i++) {
    input[i] = rng() * 2 - 1
  }
  const c = designBiquad(sampleRate, type, freq, q)
  const result = new Float64Array(count)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  let sumSq = 0
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < count; i++) {
      const x = input[i]!
      const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      if (pass === 1) {
        result[i] = y
        sumSq += y * y
      }
    }
  }
  const rms = Math.sqrt(sumSq / Math.max(1, count))
  if (rms > 1e-12) {
    for (let i = 0; i < count; i++) {
      result[i]! /= rms
    }
  }
  return result
}

// ---------------------------------------------------------------------------
// Modal / pitched voice primitives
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

interface MembranePartial {
  ratio: number
  amp: number
  decayScale?: number
  phase?: number
}

interface MembraneSpec {
  start?: number
  freq: number
  amp: number
  decay: number
  attack?: number
  /** Initial pitch multiplier (e.g. 1.5 = 50% sharp at the strike) that relaxes to 1. */
  drop?: number
  dropTime?: number
  partials: readonly MembranePartial[]
}

/** Membrane / brass-drum voice with a pitch drop at the strike and per-mode damping. */
function addMembrane(out: Float64Array, sampleRate: number, spec: MembraneSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0004, spec.attack ?? 0.003)
  const drop = spec.drop ?? 1
  const dropTime = Math.max(0.002, spec.dropTime ?? 0.03)

  for (const partial of spec.partials) {
    const freq = spec.freq * partial.ratio
    if (freq <= 0 || freq > sampleRate * 0.45) {
      continue
    }
    const decay = Math.max(0.005, spec.decay * (partial.decayScale ?? 1))
    const amp = spec.amp * partial.amp
    let phase = partial.phase ?? 0
    for (let i = 0; i < available; i++) {
      const t = i / sampleRate
      const env = smoothAttack(t, attack) * Math.exp(-t / decay)
      if (t > attack && env < 1e-6) {
        break
      }
      const bend = 1 + (drop - 1) * Math.exp(-t / dropTime)
      out[startSample + i]! += amp * env * Math.sin(phase)
      phase += (TWO_PI * freq * bend) / sampleRate
    }
  }
}

interface BowedSpec {
  start?: number
  freq: number
  amp: number
  duration: number
  attack: number
  release: number
  decay?: number
  partials: readonly PartialSpec[]
  vibratoHz?: number
  vibratoCents?: number
  vibratoPhase?: number
  tremoloHz?: number
  tremoloDepth?: number
  tremoloPhase?: number
}

/** Bowed-glass / sustained bowed string voice: slow swell, vibrato FM, optional tremolo. */
function addBowedTone(out: Float64Array, sampleRate: number, spec: BowedSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const count = Math.min(out.length - startSample, Math.round(spec.duration * sampleRate))
  if (count <= 2) {
    return
  }
  const total = count / sampleRate
  const vibHz = spec.vibratoHz ?? 0
  const vibPhase = spec.vibratoPhase ?? 0
  const tremHz = spec.tremoloHz ?? 0
  const tremDepth = spec.tremoloDepth ?? 0
  const tremPhase = spec.tremoloPhase ?? 0

  for (const partial of spec.partials) {
    const detune = partial.detuneCents ? 2 ** (partial.detuneCents / 1200) : 1
    const freq = spec.freq * partial.ratio * detune
    if (freq <= 0 || freq > MAX_PARTIAL_FREQ || freq > sampleRate * 0.45) {
      continue
    }
    const decay = spec.decay ? Math.max(0.01, spec.decay * (partial.decayScale ?? 1)) : undefined
    const vibDepth =
      spec.vibratoCents && vibHz > 0 ? (freq * (2 ** (spec.vibratoCents / 1200) - 1)) / vibHz : 0
    const amp = spec.amp * partial.amp
    const inc = (TWO_PI * freq) / sampleRate
    let phase = partial.phase ?? 0

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate
      let env = 1
      if (spec.attack > 0 && t < spec.attack) {
        env = smoothAttack(t, spec.attack)
      } else if (spec.release > 0 && t > total - spec.release) {
        env = smoothAttack(total - t, spec.release)
      }
      if (decay) {
        env *= Math.exp(-t / decay)
      }
      if (tremDepth !== 0) {
        env *= 1 + tremDepth * Math.sin(TWO_PI * tremHz * t + tremPhase)
      }
      const vib = vibDepth === 0 ? 0 : vibDepth * Math.sin(TWO_PI * vibHz * t + vibPhase)
      out[startSample + i]! += amp * env * Math.sin(phase + vib)
      phase += inc
      if (t > spec.attack && env < 1e-6) {
        break
      }
    }
  }
}

const WOOD_BAR_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.01, amp: 0.2, decayScale: 0.55, phase: 0.25 },
  { ratio: 3.9, amp: 0.07, decayScale: 0.36, phase: 0.55 },
  { ratio: 5.75, amp: 0.025, decayScale: 0.25, phase: 0.15 },
]

interface WoodSpec {
  start?: number
  freq: number
  amp: number
  decay: number
  attack?: number
  modes?: readonly PartialSpec[]
  knock?: {
    center: number
    q?: number
    amp: number
    decay: number
    type?: FilterType
    flutter?: FlutterSpec
  }
}

/** Struck wood / ivory body: damped bar modes plus a short filtered mallet knock. */
function addWoodBody(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: WoodSpec,
): void {
  addChime(out, sampleRate, {
    start: spec.start,
    freq: spec.freq,
    amp: spec.amp,
    decay: spec.decay,
    attack: spec.attack ?? 0.0024,
    partials: spec.modes ?? WOOD_BAR_PARTIALS,
  })
  if (spec.knock) {
    addBandNoise(out, sampleRate, rng, {
      start: spec.start,
      center: spec.knock.center,
      q: spec.knock.q ?? 0.95,
      type: spec.knock.type ?? 'bandpass',
      amp: spec.knock.amp,
      decay: spec.knock.decay,
      attack: 0.0012,
      flutter: spec.knock.flutter,
    })
  }
}

// ---------------------------------------------------------------------------
// Air / breath / noise primitives
// ---------------------------------------------------------------------------

interface FlutterSpec {
  hz: number
  depth: number
  phase?: number
}

interface NoiseBurstSpec {
  start?: number
  /** RMS scale relative to a unit-amplitude sine (peaks land around 2–3× this). */
  amp: number
  decay: number
  attack?: number
  center: number
  q?: number
  type?: FilterType
  flutter?: FlutterSpec
}

/** Short filtered noise tick (mallet felt, wooden knock, glass tinkle dust, ice snap). */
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
  const noise = makeFilteredNoise(
    count,
    sampleRate,
    rng,
    spec.type ?? 'bandpass',
    spec.center,
    spec.q ?? 1.1,
  )
  const tail = Math.min(64, Math.floor(count / 4))
  const flutter = spec.flutter

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    let env = smoothAttack(t, attack) * Math.exp(-t / spec.decay)
    if (flutter) {
      env *= 1 + flutter.depth * Math.sin(TWO_PI * flutter.hz * t + (flutter.phase ?? 0))
    }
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
  type?: FilterType
  flutter?: FlutterSpec
}

/** Airy filtered noise that swells in and out (sheen under chimes, bells, ice hiss). */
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
  const noise = makeFilteredNoise(
    count,
    sampleRate,
    rng,
    spec.type ?? 'bandpass',
    spec.center,
    spec.q ?? 1.0,
  )
  const actualDuration = count / sampleRate
  const flutter = spec.flutter

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    let env = smoothAttack(t, spec.attack) * smoothAttack(actualDuration - t, spec.release)
    if (flutter) {
      env *= 1 + flutter.depth * Math.sin(TWO_PI * flutter.hz * t + (flutter.phase ?? 0))
    }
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
  flutter?: FlutterSpec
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
  const flutter = spec.flutter

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    const rise = smoothAttack(t, spec.attack)
    const fall = smoothAttack(duration - t, spec.release)
    const body = mode === 'puff' ? Math.exp(-Math.max(0, t - spec.attack) / decay) : 1
    let env = rise * body * fall
    if (flutter) {
      env *= 1 + flutter.depth * Math.sin(TWO_PI * flutter.hz * t + (flutter.phase ?? 0))
    }
    out[startSample + i]! += noise[i]! * spec.amp * env
  }
}

// ---------------------------------------------------------------------------
// Choral formant voice
// ---------------------------------------------------------------------------

interface Formant {
  freq: number
  bw: number
  gain: number
}

const VOWEL_AH: readonly Formant[] = [
  { freq: 760, bw: 120, gain: 1 },
  { freq: 1220, bw: 150, gain: 0.52 },
  { freq: 2800, bw: 260, gain: 0.2 },
]

const VOWEL_OH: readonly Formant[] = [
  { freq: 520, bw: 100, gain: 1 },
  { freq: 880, bw: 130, gain: 0.42 },
  { freq: 2550, bw: 240, gain: 0.12 },
]

const VOWEL_OO: readonly Formant[] = [
  { freq: 390, bw: 85, gain: 1 },
  { freq: 740, bw: 115, gain: 0.3 },
  { freq: 2400, bw: 220, gain: 0.07 },
]

interface FormantVoiceSpec {
  start?: number
  freq: number
  amp: number
  duration: number
  attack: number
  release: number
  decay?: number
  formants: readonly Formant[]
  /** >1 boosts upper harmonics (open/bright vowel), <1 darkens. */
  brightness?: number
  vibratoHz?: number
  vibratoCents?: number
  vibratoPhase?: number
  tremoloHz?: number
  tremoloDepth?: number
  tremoloPhase?: number
  maxHarmonic?: number
  phase?: number
}

/**
 * Additive choir voice: a harmonic series weighted by vocal formants, with
 * optional vibrato FM and tremolo. Normalized harmonic weights keep the level
 * predictable while brightness/formants reshape the timbre.
 */
function addFormantVoice(out: Float64Array, sampleRate: number, spec: FormantVoiceSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const count = Math.min(out.length - startSample, Math.round(spec.duration * sampleRate))
  if (count <= 2) {
    return
  }
  const total = count / sampleRate
  const maxAllowed = Math.min(MAX_PARTIAL_FREQ, sampleRate * 0.45)
  const hLimit = Math.min(spec.maxHarmonic ?? 16, Math.floor(maxAllowed / spec.freq))
  if (hLimit < 1) {
    return
  }
  const bright = spec.brightness ?? 1
  const weights = new Float64Array(hLimit)
  let weightSum = 0
  for (let h = 1; h <= hLimit; h++) {
    const fh = spec.freq * h
    let w = 0.1 / h ** 1.1
    for (const f of spec.formants) {
      const d = (fh - f.freq) / f.bw
      w += f.gain / (1 + d * d)
    }
    w *= bright ** Math.log2(h + 1)
    weights[h - 1] = w
    weightSum += w
  }
  for (let h = 0; h < hLimit; h++) {
    weights[h]! /= weightSum
  }

  const vibHz = spec.vibratoHz ?? 0
  const vibDepth =
    spec.vibratoCents && vibHz > 1e-9
      ? (spec.freq * (2 ** (spec.vibratoCents / 1200) - 1)) / vibHz
      : 0
  const vibPhase = spec.vibratoPhase ?? 0
  const tremHz = spec.tremoloHz ?? 0
  const tremDepth = spec.tremoloDepth ?? 0
  const tremPhase = spec.tremoloPhase ?? 0
  const inc = (TWO_PI * spec.freq) / sampleRate
  let phase = spec.phase ?? 0

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    let env = 1
    if (spec.attack > 0 && t < spec.attack) {
      env = smoothAttack(t, spec.attack)
    } else if (spec.release > 0 && t > total - spec.release) {
      env = smoothAttack(total - t, spec.release)
    }
    if (spec.decay) {
      env *= Math.exp(-t / spec.decay)
    }
    if (tremDepth !== 0) {
      env *= 1 + tremDepth * Math.sin(TWO_PI * tremHz * t + tremPhase)
    }
    const vib = vibDepth === 0 ? 0 : vibDepth * Math.sin(TWO_PI * vibHz * t + vibPhase)
    const carrier = phase + vib
    let sum = 0
    for (let h = 1; h <= hLimit; h++) {
      sum += weights[h - 1]! * Math.sin(h * carrier)
    }
    out[startSample + i]! += spec.amp * env * sum
    phase += inc
    if (t > spec.attack && env < 1e-6 && spec.release === 0) {
      break
    }
  }
}

// ---------------------------------------------------------------------------
// Saturation + mono 4-line FDN reverb
// ---------------------------------------------------------------------------

/** Gentle tanh saturation with unity small-signal gain, blended by `mix`. */
function applySaturation(out: Float64Array, drive: number, mix: number): void {
  if (mix <= 0 || drive <= 0) {
    return
  }
  for (let i = 0; i < out.length; i++) {
    const x = out[i]!
    const shaped = Math.tanh(drive * x) / drive
    out[i] = x + (shaped - x) * mix
  }
}

type RoomPreset = 'table' | 'chamber' | 'hall'

interface ReverbOptions {
  preset: RoomPreset
  /** Wet RMS relative to the dry buffer RMS, in dB. */
  wetDb: number
  decay?: number
  damping?: number
  preDelay?: number
  size?: number
  /** Loop-periodic chamber: settle the FDN over two passes of the periodic buffer. */
  circular?: boolean
}

interface RoomConfig {
  delays: readonly number[]
  decay: number
  damping: number
  preDelay: number
}

const ROOM_PRESETS: Record<RoomPreset, RoomConfig> = {
  table: {
    delays: [0.0083, 0.0117, 0.0149, 0.0187],
    decay: 0.42,
    damping: 7600,
    preDelay: 0.0015,
  },
  chamber: {
    delays: [0.0211, 0.0263, 0.0307, 0.0353],
    decay: 0.95,
    damping: 5600,
    preDelay: 0.0095,
  },
  hall: {
    delays: [0.0397, 0.0479, 0.0551, 0.0637],
    decay: 2.1,
    damping: 4500,
    preDelay: 0.0155,
  },
}

interface FdnSettings {
  delays: readonly number[]
  decay: number
  damping: number
  preDelay: number
  size: number
  passes: number
}

/**
 * Mono 4-line feedback delay network with Hadamard feedback mixing, one-pole
 * damping in each line, two input diffusion allpasses and a pre-delay.
 * With passes > 1 the same input is fed repeatedly (used to reach the exact
 * loop-periodic steady state for the 9.85 s ambient bed).
 */
function processFdn(input: Float64Array, sampleRate: number, settings: FdnSettings): Float64Array {
  const n = input.length
  const wet = new Float64Array(n)
  const lengths = settings.delays.map((d) =>
    Math.max(1, Math.round(d * settings.size * sampleRate)),
  )
  const bufs = lengths.map((len) => new Float64Array(len))
  const gains = lengths.map((len) => 10 ** ((-3 * (len / sampleRate)) / settings.decay))
  const dampA = 1 - Math.exp((-TWO_PI * settings.damping) / sampleRate)
  const preLen = Math.max(1, Math.round(settings.preDelay * sampleRate))
  const preBuf = new Float64Array(preLen)
  const ap1Len = Math.max(1, Math.round(0.0023 * sampleRate))
  const ap2Len = Math.max(1, Math.round(0.0007 * sampleRate))
  const ap1Buf = new Float64Array(ap1Len)
  const ap2Buf = new Float64Array(ap2Len)
  const gAp = 0.58
  let preIdx = 0
  let ap1Idx = 0
  let ap2Idx = 0
  let lp0 = 0
  let lp1 = 0
  let lp2 = 0
  let lp3 = 0
  const b0 = bufs[0]!
  const b1 = bufs[1]!
  const b2 = bufs[2]!
  const b3 = bufs[3]!
  const l0 = lengths[0]!
  const l1 = lengths[1]!
  const l2 = lengths[2]!
  const l3 = lengths[3]!
  const g0 = gains[0]!
  const g1 = gains[1]!
  const g2 = gains[2]!
  const g3 = gains[3]!
  let i0 = 0
  let i1 = 0
  let i2 = 0
  let i3 = 0
  let wetSq = 0

  for (let pass = 0; pass < settings.passes; pass++) {
    const record = pass === settings.passes - 1
    for (let i = 0; i < n; i++) {
      const raw = input[i]!
      const delayed = preBuf[preIdx]!
      preBuf[preIdx] = raw
      preIdx = preIdx + 1 === preLen ? 0 : preIdx + 1

      const r1 = ap1Buf[ap1Idx]!
      const v1 = delayed - gAp * r1
      ap1Buf[ap1Idx] = delayed + gAp * v1
      ap1Idx = ap1Idx + 1 === ap1Len ? 0 : ap1Idx + 1

      const r2 = ap2Buf[ap2Idx]!
      const v2 = v1 - gAp * r2
      ap2Buf[ap2Idx] = v1 + gAp * v2
      ap2Idx = ap2Idx + 1 === ap2Len ? 0 : ap2Idx + 1

      const d0 = b0[i0]!
      const d1 = b1[i1]!
      const d2 = b2[i2]!
      const d3 = b3[i3]!
      lp0 += dampA * (d0 - lp0)
      lp1 += dampA * (d1 - lp1)
      lp2 += dampA * (d2 - lp2)
      lp3 += dampA * (d3 - lp3)

      const m0 = 0.5 * (lp0 + lp1 + lp2 + lp3)
      const m1 = 0.5 * (lp0 - lp1 + lp2 - lp3)
      const m2 = 0.5 * (lp0 + lp1 - lp2 - lp3)
      const m3 = 0.5 * (lp0 - lp1 - lp2 + lp3)
      b0[i0] = v2 + g0 * m0
      b1[i1] = v2 + g1 * m1
      b2[i2] = v2 + g2 * m2
      b3[i3] = v2 + g3 * m3
      i0 = i0 + 1 === l0 ? 0 : i0 + 1
      i1 = i1 + 1 === l1 ? 0 : i1 + 1
      i2 = i2 + 1 === l2 ? 0 : i2 + 1
      i3 = i3 + 1 === l3 ? 0 : i3 + 1

      if (record) {
        const out = 0.5 * (lp0 - lp1 + lp2 - lp3)
        wet[i] = out
        wetSq += out * out
      }
    }
  }
  // Normalize wet RMS to 1 here so addReverb can scale by the requested wet dB.
  const wetRms = Math.sqrt(wetSq / Math.max(1, n))
  if (wetRms > 1e-12) {
    for (let i = 0; i < n; i++) {
      wet[i]! /= wetRms
    }
  }
  return wet
}

/** Mix a deterministic FDN reverb tail into `dry` in place and return it. */
function addReverb(dry: Float64Array, sampleRate: number, opts: ReverbOptions): Float64Array {
  const cfg = ROOM_PRESETS[opts.preset]
  const wet = processFdn(dry, sampleRate, {
    delays: cfg.delays,
    decay: opts.decay ?? cfg.decay,
    damping: opts.damping ?? cfg.damping,
    preDelay: opts.preDelay ?? cfg.preDelay,
    size: opts.size ?? 1,
    passes: opts.circular ? 2 : 1,
  })
  let drySq = 0
  for (let i = 0; i < dry.length; i++) {
    drySq += dry[i]! * dry[i]!
  }
  const dryRms = Math.sqrt(drySq / Math.max(1, dry.length))
  if (dryRms < 1e-12) {
    return dry
  }
  const scale = dryRms * dbToGain(opts.wetDb)
  for (let i = 0; i < dry.length; i++) {
    dry[i]! += wet[i]! * scale
  }
  return dry
}

// ---------------------------------------------------------------------------
// Timbre banks
// ---------------------------------------------------------------------------

/** C-major pentatonic per family/tier: every mixed hit stays consonant. */
const HIT_NOTES: readonly (readonly number[])[] = [
  [60, 62, 64, 67, 69], // 0 amber: C4..A4 — warm bell / brass
  [76, 79, 81, 84, 86], // 1 teal: E5..D6 — struck crystal / glass
  [64, 67, 69, 72, 74], // 2 violet: E4..D5 — choir / bowed glass
  [55, 57, 60, 62, 64], // 3 crimson: G3..E4 (+sub octave) — low wood / brass drum
  [84, 86, 88, 91, 93], // 4 bone: C6..A6 — ivory chime / celesta
]

// Amber: warm cast-bell partial series (hum, prime, tierce, quint, nominal + upper).
const AMBER_BELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.28, decayScale: 1.14, phase: 0.15 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.14, decayScale: 1.06, detuneCents: 2.6, phase: 1.1 },
  { ratio: 1.19, amp: 0.3, decayScale: 0.85, phase: 0.4 },
  { ratio: 1.5, amp: 0.19, decayScale: 0.64, phase: 0.25 },
  { ratio: 2.0, amp: 0.32, decayScale: 0.62, phase: 0.1 },
  { ratio: 2.51, amp: 0.15, decayScale: 0.45, phase: 0.55 },
  { ratio: 3.0, amp: 0.1, decayScale: 0.36, phase: 0.3 },
  { ratio: 4.16, amp: 0.06, decayScale: 0.28, phase: 0.7 },
  { ratio: 5.43, amp: 0.036, decayScale: 0.22, phase: 0.2 },
  { ratio: 6.81, amp: 0.02, decayScale: 0.18, phase: 0.5 },
]

// Teal: crystal goblet / struck glass shards (2.32, 4.25, 6.63, 9.38 inharmonic).
const TEAL_CRYSTAL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.12, decayScale: 1.05, detuneCents: 4.5, phase: 1.2 },
  { ratio: 2.32, amp: 0.52, decayScale: 0.68, phase: 0.3 },
  { ratio: 4.25, amp: 0.27, decayScale: 0.45, phase: 0.6 },
  { ratio: 6.63, amp: 0.13, decayScale: 0.3, phase: 0.15 },
  { ratio: 9.38, amp: 0.06, decayScale: 0.2, phase: 0.4 },
  { ratio: 12.6, amp: 0.025, decayScale: 0.14, phase: 0.7 },
]

// Violet: bowed-glass slow onset partials (paired with the formant choir voice).
const VIOLET_BOWED_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.12, decayScale: 1.06, detuneCents: 3.5, phase: 1.1 },
  { ratio: 2.01, amp: 0.36, decayScale: 0.7, phase: 0.3 },
  { ratio: 3.02, amp: 0.2, decayScale: 0.5, phase: 0.6 },
  { ratio: 4.12, amp: 0.11, decayScale: 0.35, phase: 0.15 },
  { ratio: 5.43, amp: 0.06, decayScale: 0.26, phase: 0.5 },
  { ratio: 6.8, amp: 0.03, decayScale: 0.2, phase: 0.75 },
]

const CRIMSON_MEMBRANE_PARTIALS: readonly MembranePartial[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1.5, amp: 0.32, decayScale: 0.52, phase: 0.2 },
  { ratio: 2.02, amp: 0.22, decayScale: 0.4, phase: 0.45 },
  { ratio: 2.73, amp: 0.1, decayScale: 0.28, phase: 0.7 },
]

const CRIMSON_SHELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1.5, amp: 0.34, decayScale: 0.6, phase: 0.3 },
  { ratio: 2.1, amp: 0.22, decayScale: 0.45, phase: 0.55 },
  { ratio: 3.35, amp: 0.1, decayScale: 0.3, phase: 0.2 },
]

// Bone: bright harmonic ivory/celesta chime with a singing 2nd/3rd/4th species.
const BONE_CHIME_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.05, decayScale: 1.12, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.12, decayScale: 1.05, detuneCents: 3, phase: 1 },
  { ratio: 2.005, amp: 0.44, decayScale: 0.7, phase: 0.3 },
  { ratio: 3.01, amp: 0.26, decayScale: 0.5, phase: 0.65 },
  { ratio: 4.02, amp: 0.17, decayScale: 0.38, phase: 0.1 },
  { ratio: 5.02, amp: 0.1, decayScale: 0.3, phase: 0.5 },
  { ratio: 6.27, amp: 0.055, decayScale: 0.24, phase: 0.2 },
  { ratio: 7.55, amp: 0.03, decayScale: 0.2, phase: 0.6 },
]

const WILD_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.11, decayScale: 1.07, detuneCents: 3, phase: 1.1 },
  { ratio: 2.32, amp: 0.28, decayScale: 0.68, phase: 0.35 },
  { ratio: 4.25, amp: 0.1, decayScale: 0.45, phase: 0.7 },
  { ratio: 6.63, amp: 0.035, decayScale: 0.3, phase: 0.15 },
]

const STAR_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.1, decayScale: 1.06, detuneCents: 2.6, phase: 1.2 },
  { ratio: 2.004, amp: 0.35, decayScale: 0.7, phase: 0.35 },
  { ratio: 3.01, amp: 0.18, decayScale: 0.48, phase: 0.7 },
  { ratio: 4.12, amp: 0.1, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.05, decayScale: 0.25, phase: 0.55 },
  { ratio: 6.3, amp: 0.025, decayScale: 0.2, phase: 0.2 },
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
  { ratio: 2.32, amp: 0.24, decayScale: 0.58, phase: 0.3 },
  { ratio: 4.25, amp: 0.085, decayScale: 0.4, phase: 0.65 },
  { ratio: 6.63, amp: 0.03, decayScale: 0.3, phase: 0.2 },
]

const CELESTA_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.07, decayScale: 1.15, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.1, decayScale: 1.06, detuneCents: 2.4, phase: 1 },
  { ratio: 2.004, amp: 0.34, decayScale: 0.7, phase: 0.3 },
  { ratio: 3.01, amp: 0.15, decayScale: 0.5, phase: 0.65 },
  { ratio: 4.12, amp: 0.15, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.075, decayScale: 0.25, phase: 0.5 },
  { ratio: 6.3, amp: 0.04, decayScale: 0.2, phase: 0.2 },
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

/** Brighten upper partials with combo tier while keeping the warm fundamental. */
function tierPartials(partials: readonly PartialSpec[], upperScale: number): PartialSpec[] {
  return partials.map((p) => (p.ratio > 1.2 ? { ...p, amp: p.amp * upperScale } : p))
}

function tierMembranePartials(upperScale: number): MembranePartial[] {
  return CRIMSON_MEMBRANE_PARTIALS.map((p) =>
    p.ratio > 1.2 ? { ...p, amp: p.amp * upperScale } : p,
  )
}

/** Choose a hit peak within -3..-1 dBFS that levels its RMS toward the target. */
function hitPeakDbFor(raw: Float64Array, targetRmsDb: number): number {
  let peak = 0
  let sumSq = 0
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i]!
    sumSq += v * v
    const a = Math.abs(v)
    if (a > peak) {
      peak = a
    }
  }
  if (!(peak > 0) || sumSq <= 0) {
    return OUTPUT_PEAK_DB
  }
  const rmsAtMinus2 = -2 + 20 * Math.log10(Math.sqrt(sumSq / raw.length) / peak)
  let peakDb = Math.min(-1, Math.max(-3, -2 + (targetRmsDb - rmsAtMinus2)))
  // Refine against the real master chain (fade + soft limiter + normalization) so the
  // hit RMS lands on target whenever the -3..-1 dBFS peak window allows it.
  for (let iter = 0; iter < 3; iter++) {
    const copy = raw.slice()
    finalize(copy, SR, {
      peak: dbToGain(peakDb),
      fadeIn: HIT_FADE_IN,
      fadeOut: HIT_FADE_OUT,
      knee: ONESHOT_KNEE,
    })
    let sq = 0
    for (let i = 0; i < copy.length; i++) {
      sq += copy[i]! * copy[i]!
    }
    const measuredDb = 10 * Math.log10(sq / copy.length)
    const err = targetRmsDb - measuredDb
    if (Math.abs(err) < 0.03) {
      break
    }
    const next = Math.min(-1, Math.max(-3, peakDb + err))
    if (Math.abs(next - peakDb) < 1e-4) {
      break
    }
    peakDb = next
  }
  return peakDb
}

// ---------------------------------------------------------------------------
// Hit recipes (5 families × 5 tiers)
// ---------------------------------------------------------------------------

function synthHit(color: number, tier: number): Float64Array {
  const out = makeBuffer(DUR.hit)
  const rng = mulberry32(seedFor(`hit_${color}_${tier}`))
  const note = HIT_NOTES[color]![tier]!
  const freq = midiToFreq(note)
  const baseMidi = HIT_NOTES[color]![0]!
  const t01 = tier / 4
  const upper = 0.75 + 1.05 * t01
  const shimmer = 0.3 + 0.7 * t01
  const noteScale = (midiToFreq(baseMidi) / freq) ** 0.2

  if (color === 0) {
    // Amber — warm cast bell / brass bloom.
    const decay = 0.13 * noteScale * (1 + 0.02 * t01)
    const partials = tierPartials(AMBER_BELL_PARTIALS, upper)
    if (t01 > 0) {
      partials.push(
        { ratio: 7.15, amp: 0.05 * t01, decayScale: 0.16, phase: 0.3 },
        { ratio: 9.1, amp: 0.025 * t01, decayScale: 0.14, phase: 0.7 },
      )
    }
    addChime(out, SR, {
      freq,
      amp: 1,
      decay,
      attack: 0.0046 - 0.0008 * t01,
      partials,
    })
    addBandNoise(out, SR, rng, {
      start: 0,
      amp: 0.028 + 0.012 * t01,
      decay: 0.0065,
      attack: 0.0015,
      center: 900 + 300 * t01,
      q: 0.85,
    })
    addNoiseSwell(out, SR, rng, {
      start: 0.004,
      duration: 0.26,
      amp: 0.02 + 0.025 * shimmer,
      attack: 0.014,
      release: 0.19,
      center: 2600 + 1100 * t01,
      q: 0.9,
      flutter: { hz: 4.7, depth: 0.12, phase: 0.4 },
    })
    applySaturation(out, 1.35, 0.35)
    addReverb(out, SR, {
      preset: 'table',
      wetDb: -14.5 + 1.2 * t01,
      decay: 0.4 + 0.12 * t01,
    })
  } else if (color === 1) {
    // Teal — struck crystal glass with an octave shimmer ping.
    const decay = 0.17 * (midiToFreq(76) / freq) ** 0.18 * (1 + 0.02 * t01)
    const partials = tierPartials(TEAL_CRYSTAL_PARTIALS, upper)
    if (t01 > 0) {
      partials.push(
        { ratio: 7.88, amp: 0.045 * t01, decayScale: 0.18, phase: 0.25 },
        { ratio: 11.2, amp: 0.02 * t01, decayScale: 0.14, phase: 0.65 },
        { ratio: 13.4, amp: 0.01 * t01, decayScale: 0.12, phase: 0.45 },
      )
    }
    addChime(out, SR, {
      freq,
      amp: 1,
      decay,
      attack: 0.0022 - 0.0004 * t01,
      partials,
    })
    addChime(out, SR, {
      start: 0.03,
      freq: freq * 2,
      amp: 0.06 + 0.1 * t01,
      decay: 0.085 * noteScale,
      attack: 0.0018,
      partials: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.32, amp: 0.28, decayScale: 0.65, phase: 0.4 },
        { ratio: 4.25, amp: 0.12, decayScale: 0.42, phase: 0.7 },
      ],
    })
    addBandNoise(out, SR, rng, {
      start: 0,
      amp: 0.03 + 0.02 * t01,
      decay: 0.0038,
      attack: 0.001,
      center: 5600 + 900 * t01,
      q: 2.0,
    })
    addNoiseSwell(out, SR, rng, {
      start: 0.006,
      duration: 0.27,
      amp: 0.012 + 0.03 * shimmer,
      attack: 0.012,
      release: 0.2,
      center: 7100 + 1200 * t01,
      q: 1.0,
      flutter: { hz: 6.1, depth: 0.18, phase: 0.2 },
    })
    applySaturation(out, 1.08, 0.12)
    addReverb(out, SR, {
      preset: 'table',
      wetDb: -13.2 + 1.2 * t01,
      decay: 0.42,
      damping: 8600,
    })
  } else if (color === 2) {
    // Violet — bowed glass + open-formant choir swell.
    const decay = 0.115 * (midiToFreq(64) / freq) ** 0.14 * (1 + 0.02 * t01)
    addBowedTone(out, SR, {
      freq,
      amp: 0.58,
      duration: DUR.hit,
      attack: 0.022 - 0.006 * t01,
      release: 0.08,
      decay,
      partials: tierPartials(VIOLET_BOWED_PARTIALS, upper),
      vibratoHz: 4.6,
      vibratoCents: 7,
      vibratoPhase: 0.3,
      tremoloHz: 5.4,
      tremoloDepth: 0.06,
      tremoloPhase: 0.8,
    })
    addFormantVoice(out, SR, {
      freq,
      amp: 0.46,
      duration: DUR.hit,
      attack: 0.026 - 0.006 * t01,
      release: 0.08,
      decay: decay * 1.1,
      formants: VOWEL_AH,
      brightness: 0.85 + 0.55 * t01,
      vibratoHz: 4.6,
      vibratoCents: 9,
      vibratoPhase: 0.9,
      maxHarmonic: 12,
      phase: 0.25,
    })
    addFormantVoice(out, SR, {
      freq: freq * 2 ** (4 / 1200),
      amp: 0.26,
      duration: DUR.hit,
      attack: 0.032 - 0.006 * t01,
      release: 0.08,
      decay: decay * 0.95,
      formants: VOWEL_OH,
      brightness: 0.78 + 0.48 * t01,
      vibratoHz: 4.75,
      vibratoCents: 6,
      vibratoPhase: 2.1,
      maxHarmonic: 10,
      phase: 1.3,
    })
    addNoiseSwell(out, SR, rng, {
      start: 0.01,
      duration: 0.28,
      amp: 0.016 + 0.016 * shimmer,
      attack: 0.03,
      release: 0.2,
      center: 2600 + 1400 * t01,
      q: 0.9,
      flutter: { hz: 5.3, depth: 0.15, phase: 0.2 },
    })
    addBandNoise(out, SR, rng, {
      start: 0,
      amp: 0.016,
      decay: 0.007,
      attack: 0.002,
      center: 1900,
      q: 1.2,
    })
    applySaturation(out, 1.14, 0.2)
    addReverb(out, SR, {
      preset: 'chamber',
      wetDb: -15.5 + 1.5 * t01,
      decay: 0.62,
      preDelay: 0.006,
      damping: 6000,
      size: 0.75,
    })
  } else if (color === 3) {
    // Crimson — low wooden frame body + brass-drum membrane and shell.
    const sub = freq * 0.5
    const decay = 0.105 * (midiToFreq(55) / freq) ** 0.18 * (1 + 0.02 * t01)
    addMembrane(out, SR, {
      freq: sub,
      amp: 1,
      decay,
      attack: 0.0028,
      drop: 1.5 - 0.18 * t01,
      dropTime: 0.026,
      partials: tierMembranePartials(upper),
    })
    addWoodBody(out, SR, rng, {
      freq,
      amp: 0.55 + 0.12 * t01,
      decay: 0.062 * noteScale,
      attack: 0.0028,
      modes: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.01, amp: 0.24, decayScale: 0.55, phase: 0.25 },
        { ratio: 3.9, amp: 0.09, decayScale: 0.35, phase: 0.55 },
      ],
      knock: {
        center: 560 + 220 * t01,
        q: 0.85,
        amp: 0.07 + 0.06 * t01,
        decay: 0.009 + 0.003 * t01,
      },
    })
    addChime(out, SR, {
      start: 0.002,
      freq: freq * 2,
      amp: 0.08 + 0.15 * t01,
      decay: 0.085,
      attack: 0.0018,
      partials: CRIMSON_SHELL_PARTIALS,
    })
    addBandNoise(out, SR, rng, {
      start: 0.002,
      amp: 0.01 + 0.03 * t01,
      decay: 0.018,
      attack: 0.002,
      center: 3800 + 900 * t01,
      q: 2.2,
    })
    applySaturation(out, 1.5, 0.4)
    addReverb(out, SR, {
      preset: 'table',
      wetDb: -15.2 + 1 * t01,
      decay: 0.4,
      damping: 5200,
    })
  } else {
    // Bone — ivory/celesta chime with a sparkling octave grace.
    const decay = 0.16 * (midiToFreq(84) / freq) ** 0.14 * (1 + 0.02 * t01)
    const partials = tierPartials(BONE_CHIME_PARTIALS, upper)
    if (t01 > 0) {
      partials.push(
        { ratio: 7.1, amp: 0.045 * t01, decayScale: 0.18, phase: 0.4 },
        { ratio: 8.95, amp: 0.022 * t01, decayScale: 0.15, phase: 0.1 },
      )
    }
    addChime(out, SR, {
      freq,
      amp: 1,
      decay,
      attack: 0.0026 - 0.0003 * t01,
      partials,
    })
    addChime(out, SR, {
      start: 0.027,
      freq: freq * 2,
      amp: 0.06 + 0.13 * t01,
      decay: 0.08 * noteScale,
      attack: 0.0018,
      partials: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.005, amp: 0.18, decayScale: 0.6, phase: 0.3 },
        { ratio: 3.01, amp: 0.06, decayScale: 0.4, phase: 0.6 },
      ],
    })
    addBandNoise(out, SR, rng, {
      start: 0,
      amp: 0.016 + 0.01 * t01,
      decay: 0.0038,
      attack: 0.001,
      center: 3800 + 800 * t01,
      q: 1.3,
    })
    addNoiseSwell(out, SR, rng, {
      start: 0.006,
      duration: 0.26,
      amp: 0.008 + 0.024 * shimmer,
      attack: 0.01,
      release: 0.19,
      center: 7400 + 1200 * t01,
      q: 1.15,
      flutter: { hz: 6.4, depth: 0.16, phase: 0.3 },
    })
    applySaturation(out, 1.08, 0.12)
    addReverb(out, SR, {
      preset: 'table',
      wetDb: -13.3 + 1.2 * t01,
      decay: 0.45,
      damping: 9000,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
// Event one-shot recipes
// ---------------------------------------------------------------------------

function synthWild(): Float64Array {
  const out = makeBuffer(DUR.wild)
  const rng = mulberry32(seedFor('wild'))

  // Golden Cmaj9 glass cascade: C6 E6 G6 B6 D7 G7.
  const notes = [
    { midi: 84, start: 0.0, amp: 0.5, decay: 0.2 },
    { midi: 88, start: 0.05, amp: 0.58, decay: 0.19 },
    { midi: 91, start: 0.1, amp: 0.55, decay: 0.18 },
    { midi: 95, start: 0.15, amp: 0.45, decay: 0.155 },
    { midi: 98, start: 0.2, amp: 0.36, decay: 0.14 },
    { midi: 103, start: 0.255, amp: 0.28, decay: 0.12 },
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
    // Ethereal second voice a fifth above, softer, for shimmer depth.
    addChime(out, SR, {
      start: note.start + 0.018,
      freq: midiToFreq(note.midi) * 1.5,
      amp: note.amp * 0.16,
      decay: note.decay * 0.8,
      attack: 0.004,
      partials: SHIMMER_PARTIALS,
    })
  }
  const tinkles = [
    { start: 0.32, midi: 96, amp: 0.1, decay: 0.11 },
    { start: 0.39, midi: 100, amp: 0.07, decay: 0.1 },
    { start: 0.46, midi: 103, amp: 0.055, decay: 0.09 },
  ]
  for (const tinkle of tinkles) {
    addChime(out, SR, {
      start: tinkle.start,
      freq: midiToFreq(tinkle.midi),
      amp: tinkle.amp,
      decay: tinkle.decay,
      attack: 0.003,
      partials: TINKLE_PARTIALS,
    })
  }
  addFormantVoice(out, SR, {
    freq: midiToFreq(84),
    amp: 0.035,
    duration: 0.52,
    attack: 0.12,
    release: 0.26,
    decay: 0.5,
    formants: VOWEL_AH,
    brightness: 1.25,
    vibratoHz: 4.8,
    vibratoCents: 5,
    vibratoPhase: 0.4,
    maxHarmonic: 10,
    phase: 0.2,
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.56,
    amp: 0.14,
    attack: 0.1,
    release: 0.3,
    f0: 520,
    f1: 5400,
    q: 1.5,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0.02,
    duration: 0.52,
    amp: 0.075,
    attack: 0.11,
    release: 0.28,
    f0: 1300,
    f1: 7200,
    q: 1.8,
    mode: 'swell',
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.02,
    duration: 0.52,
    amp: 0.034,
    attack: 0.13,
    release: 0.28,
    center: 6200,
    q: 0.85,
    flutter: { hz: 7.2, depth: 0.18, phase: 0.3 },
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.04,
    duration: 0.46,
    amp: 0.018,
    attack: 0.11,
    release: 0.25,
    center: 2500,
    q: 0.85,
  })
  applySaturation(out, 1.15, 0.2)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.2,
    decay: 0.95,
    preDelay: 0.01,
    damping: 6500,
  })
  return out
}

function synthCrack(): Float64Array {
  const out = makeBuffer(DUR.crack)
  const rng = mulberry32(seedFor('crack'))

  // Glassy snap: resonant crack noise with icy highpass edge and low-mid body.
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.2,
    decay: 0.019,
    attack: 0.0012,
    center: 3100,
    q: 1.1,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.075,
    decay: 0.012,
    attack: 0.001,
    center: 6200,
    q: 1.35,
  })
  addBandNoise(out, SR, rng, {
    start: 0.003,
    amp: 0.045,
    decay: 0.03,
    attack: 0.002,
    center: 1450,
    q: 0.9,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.05,
    decay: 0.011,
    attack: 0.0008,
    center: 5400,
    q: 0.8,
    type: 'highpass',
  })

  // Initial crystalline fracture modes.
  const body = [
    { start: 0, midi: 86, amp: 0.25, decay: 0.058 },
    { start: 0.003, midi: 91, amp: 0.3, decay: 0.05 },
    { start: 0, midi: 98, amp: 0.22, decay: 0.038 },
    { start: 0.008, midi: 103, amp: 0.18, decay: 0.03 },
    { start: 0, midi: 79, amp: 0.15, decay: 0.046 },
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

  // Scattered ice shards.
  const tinkles = [
    { start: 0.04, midi: 100, amp: 0.23, decay: 0.07 },
    { start: 0.072, midi: 105, amp: 0.17, decay: 0.06 },
    { start: 0.112, midi: 96, amp: 0.2, decay: 0.075 },
    { start: 0.152, midi: 103, amp: 0.14, decay: 0.055 },
    { start: 0.2, midi: 105, amp: 0.13, decay: 0.06 },
    { start: 0.238, midi: 98, amp: 0.11, decay: 0.055 },
    { start: 0.282, midi: 103, amp: 0.075, decay: 0.05 },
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
  addNoiseSwell(out, SR, rng, {
    start: 0.035,
    duration: 0.34,
    amp: 0.014,
    attack: 0.045,
    release: 0.24,
    center: 6800,
    q: 0.85,
    flutter: { hz: 9.5, depth: 0.22, phase: 0.4 },
  })
  applySaturation(out, 1.08, 0.12)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.5,
    decay: 0.75,
    preDelay: 0.006,
    damping: 7200,
  })
  return out
}

function synthManifest(): Float64Array {
  const out = makeBuffer(DUR.manifest)
  const rng = mulberry32(seedFor('manifest'))

  // Low brass-drum bloom under the warm C3 gong.
  addMembrane(out, SR, {
    freq: midiToFreq(36),
    amp: 0.28,
    decay: 0.5,
    attack: 0.012,
    drop: 1.35,
    dropTime: 0.05,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2, amp: 0.15, decayScale: 0.6, phase: 0.3 },
    ],
  })
  const gongPartials: readonly PartialSpec[] = [
    { ratio: 0.5, amp: 0.3, decayScale: 1.15, phase: 0.15 },
    { ratio: 0.75, amp: 0.12, decayScale: 1.05, phase: 0.6 },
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
    amp: 0.8,
    decay: 0.46,
    attack: 0.0048,
    partials: gongPartials,
  })
  // Bright bell/chime chord answers the gong so the manifestation reads clearly.
  addChime(out, SR, {
    start: 0.006,
    freq: midiToFreq(60),
    amp: 0.34,
    decay: 0.5,
    attack: 0.005,
    partials: AMBER_BELL_PARTIALS,
  })
  addChime(out, SR, {
    start: 0.018,
    freq: midiToFreq(67),
    amp: 0.2,
    decay: 0.46,
    attack: 0.005,
    partials: CELESTA_PARTIALS,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.045,
    decay: 0.022,
    attack: 0.0025,
    center: 480,
    q: 0.9,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.014,
    decay: 0.012,
    attack: 0.0018,
    center: 1700,
    q: 1.1,
  })

  // Choir bed swelling in under the gong: C3 G3 C4 E4 G4 D5.
  const choir = [
    { midi: 48, amp: 0.1, vowel: VOWEL_OH },
    { midi: 55, amp: 0.095, vowel: VOWEL_OH },
    { midi: 60, amp: 0.095, vowel: VOWEL_AH },
    { midi: 64, amp: 0.085, vowel: VOWEL_AH },
    { midi: 67, amp: 0.072, vowel: VOWEL_AH },
    { midi: 72, amp: 0.05, vowel: VOWEL_AH },
    { midi: 74, amp: 0.048, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < choir.length; i++) {
    const v = choir[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.manifest,
      attack: 0.24,
      release: 0.5,
      formants: v.vowel,
      brightness: 1.05,
      vibratoHz: 4.4 + i * 0.13,
      vibratoCents: 6,
      vibratoPhase: i * 0.9,
      maxHarmonic: 12,
      phase: i * 0.7,
    })
  }

  // Ascending C major pentatonic shimmer tail.
  const shimmer = [84, 86, 88, 91, 93, 96, 98, 100]
  for (let i = 0; i < shimmer.length; i++) {
    const u = i / (shimmer.length - 1)
    addChime(out, SR, {
      start: 0.14 + i * 0.056,
      freq: midiToFreq(shimmer[i]!),
      amp: 0.17 + 0.08 * u,
      decay: 0.23 - 0.007 * i,
      attack: 0.0045,
      partials: SHIMMER_PARTIALS,
    })
  }
  addNoiseSwell(out, SR, rng, {
    start: 0.12,
    duration: 0.82,
    amp: 0.046,
    attack: 0.27,
    release: 0.35,
    center: 3900,
    q: 0.85,
    flutter: { hz: 4.2, depth: 0.14, phase: 0.2 },
  })
  addWhoosh(out, SR, rng, {
    start: 0.04,
    duration: 0.82,
    amp: 0.09,
    attack: 0.28,
    release: 0.34,
    f0: 380,
    f1: 2400,
    q: 1.2,
    mode: 'swell',
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.14,
    duration: 0.58,
    amp: 0.024,
    attack: 0.2,
    release: 0.26,
    center: 7200,
    q: 1.1,
  })
  applySaturation(out, 1.25, 0.28)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -10.8,
    decay: 2.1,
    preDelay: 0.016,
    damping: 5000,
  })
  return out
}

function synthMiss(): Float64Array {
  const out = makeBuffer(DUR.miss)
  const rng = mulberry32(seedFor('miss'))

  addMembrane(out, SR, {
    freq: 95,
    amp: 0.45,
    decay: 0.05,
    attack: 0.004,
    drop: 1.35,
    dropTime: 0.022,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1.6, amp: 0.4, decayScale: 0.55, phase: 0.25 },
      { ratio: 2.3, amp: 0.2, decayScale: 0.34, phase: 0.55 },
    ],
  })
  addChime(out, SR, {
    start: 0.004,
    freq: 58,
    amp: 0.1,
    decay: 0.07,
    attack: 0.006,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.1 },
      { ratio: 2, amp: 0.1, decayScale: 0.6, phase: 0.5 },
    ],
  })
  addWoodBody(out, SR, rng, {
    freq: 240,
    amp: 0.75,
    decay: 0.04,
    attack: 0.003,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1.47, amp: 0.38, decayScale: 0.55, phase: 0.3 },
      { ratio: 2.09, amp: 0.18, decayScale: 0.36, phase: 0.6 },
    ],
    knock: {
      center: 700,
      q: 0.95,
      amp: 0.12,
      decay: 0.016,
    },
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.12,
    decay: 0.022,
    attack: 0.002,
    center: 1450,
    q: 1.3,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.07,
    decay: 0.015,
    attack: 0.002,
    center: 2300,
    q: 1.8,
  })
  addBandNoise(out, SR, rng, {
    start: 0.002,
    amp: 0.08,
    decay: 0.02,
    attack: 0.002,
    center: 900,
    q: 1.0,
  })
  // Dull, damped crack of the missed orb's glass.
  addChime(out, SR, {
    start: 0.018,
    freq: midiToFreq(79),
    amp: 0.12,
    decay: 0.045,
    attack: 0.002,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.32, amp: 0.2, decayScale: 0.5, phase: 0.3 },
    ],
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.03,
    decay: 0.022,
    attack: 0.003,
    center: 300,
    q: 0.7,
  })
  applySaturation(out, 1.35, 0.3)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -16,
    decay: 0.25,
    damping: 4200,
  })
  return out
}

function synthCandle(): Float64Array {
  const out = makeBuffer(DUR.candle)
  const rng = mulberry32(seedFor('candle'))

  // Snuffed wick breath in three fluttered layers.
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.6,
    amp: 0.22,
    attack: 0.065,
    decay: 0.15,
    release: 0.17,
    f0: 2100,
    f1: 330,
    q: 1.15,
    mode: 'puff',
    flutter: { hz: 11.3, depth: 0.16, phase: 0.3 },
  })
  addWhoosh(out, SR, rng, {
    start: 0.015,
    duration: 0.5,
    amp: 0.12,
    attack: 0.05,
    decay: 0.16,
    release: 0.15,
    f0: 900,
    f1: 190,
    q: 1.0,
    mode: 'puff',
    flutter: { hz: 8.4, depth: 0.14, phase: 1.1 },
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.34,
    amp: 0.11,
    attack: 0.04,
    decay: 0.09,
    release: 0.09,
    f0: 5200,
    f1: 1500,
    q: 1.4,
    mode: 'puff',
    flutter: { hz: 14.2, depth: 0.2, phase: 0.5 },
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.26,
    amp: 0.05,
    attack: 0.035,
    decay: 0.07,
    release: 0.09,
    f0: 7800,
    f1: 2800,
    q: 1.6,
    mode: 'puff',
    flutter: { hz: 16.8, depth: 0.22, phase: 0.9 },
  })
  addBandNoise(out, SR, rng, {
    start: 0.012,
    amp: 0.06,
    decay: 0.055,
    attack: 0.02,
    center: 2800,
    q: 0.9,
  })

  // Low A-minor bell: A3 + C4 minor third with a soft A2 hum.
  const bellStart = 0.045
  addChime(out, SR, {
    start: bellStart,
    freq: midiToFreq(57),
    amp: 0.6,
    decay: 0.27,
    attack: 0.005,
    partials: [
      { ratio: 0.5, amp: 0.15, decayScale: 1.12, phase: 0.2 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.1, decayScale: 1.05, detuneCents: 2.6, phase: 1.1 },
      { ratio: 1.19, amp: 0.06, decayScale: 0.8, phase: 0.4 },
      { ratio: 1.5, amp: 0.09, decayScale: 0.6, phase: 0.5 },
      { ratio: 2, amp: 0.14, decayScale: 0.5, phase: 0.2 },
      { ratio: 2.76, amp: 0.045, decayScale: 0.3, phase: 0.6 },
      { ratio: 3.9, amp: 0.03, decayScale: 0.25, phase: 0.3 },
    ],
  })
  addChime(out, SR, {
    start: bellStart + 0.014,
    freq: midiToFreq(60),
    amp: 0.16,
    decay: 0.22,
    attack: 0.006,
    partials: WARM_SOFT_PARTIALS,
  })
  addFormantVoice(out, SR, {
    start: 0.05,
    freq: midiToFreq(57),
    amp: 0.13,
    duration: 0.62,
    attack: 0.09,
    release: 0.22,
    decay: 0.42,
    formants: VOWEL_OH,
    brightness: 0.62,
    vibratoHz: 4.2,
    vibratoCents: 4,
    vibratoPhase: 0.7,
    maxHarmonic: 10,
    phase: 0.5,
  })

  // Ember sizzle crackles as the wick dies.
  for (let i = 0; i < 14; i++) {
    const start = 0.07 + rng() * 0.3
    addBandNoise(out, SR, rng, {
      start,
      amp: 0.018 + 0.024 * rng(),
      decay: 0.004 + 0.007 * rng(),
      attack: 0.0008,
      center: 3400 + 3600 * rng(),
      q: 1.2 + 0.8 * rng(),
    })
  }
  addNoiseSwell(out, SR, rng, {
    start: 0.04,
    duration: 0.5,
    amp: 0.024,
    attack: 0.05,
    release: 0.34,
    center: 6500,
    q: 0.9,
    flutter: { hz: 9.1, depth: 0.2, phase: 0.6 },
  })
  applySaturation(out, 1.1, 0.15)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.5,
    decay: 1.0,
    preDelay: 0.01,
    damping: 6500,
  })
  return out
}

function synthWin(): Float64Array {
  const out = makeBuffer(DUR.win)
  const rng = mulberry32(seedFor('win'))

  // Warm sub pad: bowed C2/G2 anchor.
  addBowedTone(out, SR, {
    freq: midiToFreq(36),
    amp: 0.15,
    duration: DUR.win,
    attack: 0.55,
    release: 0.85,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.2 },
      { ratio: 2, amp: 0.2, decayScale: 1, phase: 0.5 },
      { ratio: 3, amp: 0.06, decayScale: 1, phase: 0.8 },
    ],
    tremoloHz: 0.17,
    tremoloDepth: 0.08,
    tremoloPhase: 0.3,
  })
  addBowedTone(out, SR, {
    freq: midiToFreq(43),
    amp: 0.085,
    duration: DUR.win,
    attack: 0.55,
    release: 0.85,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.7 },
      { ratio: 2, amp: 0.16, decayScale: 1, phase: 0.2 },
    ],
    tremoloHz: 0.19,
    tremoloDepth: 0.07,
    tremoloPhase: 1.4,
  })

  // Choir pad swell: C(add9) C3 G3 C4 D4 E4 G4 C5 E5.
  const pad = [
    { midi: 48, amp: 0.095, vowel: VOWEL_OH },
    { midi: 55, amp: 0.08, vowel: VOWEL_OH },
    { midi: 60, amp: 0.07, vowel: VOWEL_AH },
    { midi: 62, amp: 0.045, vowel: VOWEL_AH },
    { midi: 64, amp: 0.06, vowel: VOWEL_AH },
    { midi: 67, amp: 0.042, vowel: VOWEL_AH },
    { midi: 72, amp: 0.022, vowel: VOWEL_AH },
    { midi: 76, amp: 0.016, vowel: VOWEL_AH },
    { midi: 79, amp: 0.014, vowel: VOWEL_AH },
    { midi: 84, amp: 0.01, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < pad.length; i++) {
    const v = pad[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.win,
      attack: 0.62,
      release: 0.88,
      formants: v.vowel,
      brightness: 0.9,
      vibratoHz: 4.3 + i * 0.11,
      vibratoCents: 6,
      vibratoPhase: i * 0.8,
      tremoloHz: 0.18 + i * 0.025,
      tremoloDepth: 0.055,
      tremoloPhase: i * 0.6,
      maxHarmonic: 10,
      phase: i * 0.65,
    })
  }

  // Luminous resolving celesta arpeggio: C5 E5 G5 C6 D6 E6 G6 C7.
  const arp = [
    { midi: 72, start: 0.0, amp: 0.5, decay: 0.7 },
    { midi: 76, start: 0.115, amp: 0.54, decay: 0.66 },
    { midi: 79, start: 0.23, amp: 0.57, decay: 0.62 },
    { midi: 84, start: 0.35, amp: 0.55, decay: 0.58 },
    { midi: 86, start: 0.48, amp: 0.48, decay: 0.54 },
    { midi: 88, start: 0.62, amp: 0.43, decay: 0.48 },
    { midi: 91, start: 0.78, amp: 0.35, decay: 0.42 },
    { midi: 96, start: 0.96, amp: 0.26, decay: 0.36 },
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
  // Soft resonant bell chord at the turn of the phrase.
  const bell = [
    { midi: 84, amp: 0.16, decay: 0.55 },
    { midi: 88, amp: 0.11, decay: 0.5 },
    { midi: 91, amp: 0.12, decay: 0.52 },
  ]
  for (const note of bell) {
    addChime(out, SR, {
      start: 0.56,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.004,
      partials: AMBER_BELL_PARTIALS,
    })
  }
  // High sparkle answer.
  const sparkles = [
    { start: 1.06, midi: 96, amp: 0.12, decay: 0.46 },
    { start: 1.15, midi: 100, amp: 0.09, decay: 0.42 },
    { start: 1.24, midi: 103, amp: 0.07, decay: 0.38 },
  ]
  for (const note of sparkles) {
    addChime(out, SR, {
      start: note.start,
      freq: midiToFreq(note.midi),
      amp: note.amp,
      decay: note.decay,
      attack: 0.0035,
      partials: TINKLE_PARTIALS,
    })
  }

  addNoiseSwell(out, SR, rng, {
    start: 0.16,
    duration: 1.7,
    amp: 0.036,
    attack: 0.6,
    release: 0.75,
    center: 3800,
    q: 0.85,
    flutter: { hz: 4.6, depth: 0.12, phase: 0.2 },
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.25,
    duration: 1.35,
    amp: 0.036,
    attack: 0.5,
    release: 0.6,
    center: 7000,
    q: 1.05,
    flutter: { hz: 5.3, depth: 0.16, phase: 0.8 },
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.18,
    duration: 1.3,
    amp: 0.03,
    attack: 0.48,
    release: 0.58,
    center: 5500,
    q: 0.9,
    flutter: { hz: 4.9, depth: 0.14, phase: 0.2 },
  })
  applySaturation(out, 1.25, 0.25)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -9.5,
    decay: 2.4,
    preDelay: 0.018,
    damping: 5200,
  })
  return out
}

function synthLose(): Float64Array {
  const out = makeBuffer(DUR.lose)
  const rng = mulberry32(seedFor('lose'))

  // Dark low bowed anchor.
  addBowedTone(out, SR, {
    freq: midiToFreq(36),
    amp: 0.16,
    duration: DUR.lose,
    attack: 0.3,
    release: 0.72,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.2 },
      { ratio: 2, amp: 0.22, decayScale: 1, phase: 0.5 },
      { ratio: 3, amp: 0.07, decayScale: 1, phase: 0.9 },
    ],
    tremoloHz: 0.19,
    tremoloDepth: 0.09,
    tremoloPhase: 0.2,
  })

  // Dark C-minor choir pad: C3 Eb3 G3 C4 Eb4.
  const pad = [
    { midi: 48, amp: 0.085, vowel: VOWEL_OH },
    { midi: 51, amp: 0.075, vowel: VOWEL_OH },
    { midi: 55, amp: 0.07, vowel: VOWEL_OH },
    { midi: 60, amp: 0.045, vowel: VOWEL_OO },
    { midi: 63, amp: 0.032, vowel: VOWEL_OH },
  ]
  for (let i = 0; i < pad.length; i++) {
    const v = pad[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.lose,
      attack: 0.3,
      release: 0.74,
      formants: v.vowel,
      brightness: 0.56,
      vibratoHz: 4.0 + i * 0.12,
      vibratoCents: 5,
      vibratoPhase: i * 0.9,
      tremoloHz: 0.17 + i * 0.03,
      tremoloDepth: 0.06,
      tremoloPhase: i * 0.5,
      maxHarmonic: 10,
      phase: i * 0.7,
    })
  }

  // Descending C-minor toll: G4 → Eb4 → C4 → G3 → C3.
  const toll = [
    { midi: 67, start: 0.02, amp: 0.44, decay: 0.46 },
    { midi: 63, start: 0.26, amp: 0.48, decay: 0.5 },
    { midi: 60, start: 0.5, amp: 0.52, decay: 0.54 },
    { midi: 55, start: 0.76, amp: 0.58, decay: 0.58 },
    { midi: 48, start: 1.02, amp: 0.7, decay: 0.62 },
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
  // Sub bloom + minor-third shadow at the final low C toll.
  addMembrane(out, SR, {
    start: 1.03,
    freq: midiToFreq(36),
    amp: 0.5,
    decay: 0.48,
    attack: 0.012,
    drop: 1.35,
    dropTime: 0.05,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2, amp: 0.14, decayScale: 0.6, phase: 0.3 },
    ],
  })
  addChime(out, SR, {
    start: 1.055,
    freq: midiToFreq(63),
    amp: 0.12,
    decay: 0.42,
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
  addWhoosh(out, SR, rng, {
    start: 0.06,
    duration: 1.55,
    amp: 0.045,
    attack: 0.5,
    release: 0.7,
    f0: 520,
    f1: 160,
    q: 1.0,
    mode: 'swell',
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.1,
    duration: 1.6,
    amp: 0.014,
    attack: 0.55,
    release: 0.75,
    center: 850,
    q: 0.65,
    flutter: { hz: 2.4, depth: 0.15, phase: 0.4 },
  })
  applySaturation(out, 1.35, 0.35)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -9.5,
    decay: 2.5,
    preDelay: 0.02,
    damping: 3600,
  })
  return out
}

function synthStar(index: number): Float64Array {
  const out = makeBuffer(DUR.star)
  const rng = mulberry32(seedFor(`star_${index + 1}`))
  const configs = [
    { notes: [84], starts: [0], decays: [0.185], body: 72, amp: 0.95 },
    { notes: [88, 91], starts: [0, 0.056], decays: [0.175, 0.16], body: 76, amp: 0.9 },
    {
      notes: [91, 96, 100],
      starts: [0, 0.05, 0.1],
      decays: [0.165, 0.15, 0.135],
      body: 79,
      amp: 0.86,
    },
  ] as const
  const cfg = configs[index]!

  for (let i = 0; i < cfg.notes.length; i++) {
    addChime(out, SR, {
      start: cfg.starts[i]!,
      freq: midiToFreq(cfg.notes[i]!),
      amp: cfg.amp,
      decay: cfg.decays[i]!,
      attack: 0.003 - 0.0003 * index,
      partials: STAR_GLASS_PARTIALS,
    })
  }
  // Warm celesta core under the glass so the star has body.
  addChime(out, SR, {
    freq: midiToFreq(cfg.body),
    amp: 0.2,
    decay: 0.2,
    attack: 0.004,
    partials: WARM_SOFT_PARTIALS,
  })

  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.018 + 0.005 * index,
    decay: 0.0032,
    attack: 0.001,
    center: 5200 + 600 * index,
    q: 1.6,
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.015,
    duration: 0.36,
    amp: 0.008 + 0.006 * index,
    attack: 0.03,
    release: 0.25,
    center: 6400 + 500 * index,
    q: 1.0,
    flutter: { hz: 6 + index, depth: 0.16, phase: 0.3 },
  })

  if (index >= 1) {
    const tinkles = [
      { start: 0.16, midi: 96, amp: 0.055, decay: 0.09 },
      { start: 0.23, midi: 103, amp: 0.038, decay: 0.08 },
    ]
    for (const tinkle of tinkles) {
      addChime(out, SR, {
        start: tinkle.start,
        freq: midiToFreq(tinkle.midi),
        amp: tinkle.amp * (index === 2 ? 1.2 : 0.8),
        decay: tinkle.decay,
        attack: 0.0025,
        partials: TINKLE_PARTIALS,
      })
    }
  }
  applySaturation(out, 1.08, 0.12)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -12 + 0.4 * index,
    decay: 0.8 + 0.12 * index,
    preDelay: 0.007,
    damping: 7000,
  })
  return out
}

function synthUiClick(): Float64Array {
  const out = makeBuffer(DUR.uiClick)
  const rng = mulberry32(seedFor('ui_click'))

  // Tactile wooden/ivory tap with a tiny glass ping.
  addWoodBody(out, SR, rng, {
    freq: 560,
    amp: 0.42,
    decay: 0.014,
    attack: 0.0018,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.2, amp: 0.25, decayScale: 0.5, phase: 0.3 },
      { ratio: 3.7, amp: 0.08, decayScale: 0.32, phase: 0.6 },
    ],
    knock: {
      center: 1500,
      q: 1.2,
      amp: 0.06,
      decay: 0.0045,
    },
  })
  addChime(out, SR, {
    freq: midiToFreq(88),
    amp: 0.16,
    decay: 0.012,
    attack: 0.0014,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.32, amp: 0.2, decayScale: 0.5, phase: 0.3 },
      { ratio: 3.92, amp: 0.08, decayScale: 0.3, phase: 0.5 },
    ],
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.035,
    decay: 0.008,
    attack: 0.0015,
    center: 420,
    q: 0.8,
  })
  applySaturation(out, 1.15, 0.15)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -17,
    decay: 0.18,
    damping: 8000,
  })
  return out
}

function synthUiBack(): Float64Array {
  const out = makeBuffer(DUR.uiBack)
  const rng = mulberry32(seedFor('ui_back'))

  // Lower, rounder wooden tap with a soft falling third.
  addWoodBody(out, SR, rng, {
    freq: 330,
    amp: 0.55,
    decay: 0.024,
    attack: 0.0026,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.0, amp: 0.18, decayScale: 0.5, phase: 0.3 },
      { ratio: 3.4, amp: 0.06, decayScale: 0.32, phase: 0.55 },
    ],
    knock: {
      center: 900,
      q: 1.0,
      amp: 0.045,
      decay: 0.006,
    },
  })
  addChime(out, SR, {
    start: 0,
    freq: midiToFreq(79),
    amp: 0.13,
    decay: 0.06,
    attack: 0.003,
    partials: WILD_GLASS_PARTIALS,
  })
  addChime(out, SR, {
    start: 0.035,
    freq: midiToFreq(76),
    amp: 0.11,
    decay: 0.075,
    attack: 0.0034,
    partials: WILD_GLASS_PARTIALS,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.03,
    decay: 0.009,
    attack: 0.002,
    center: 300,
    q: 0.7,
  })
  applySaturation(out, 1.15, 0.18)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -17,
    decay: 0.22,
    damping: 7000,
  })
  return out
}

function synthUiStart(): Float64Array {
  const out = makeBuffer(DUR.uiStart)
  const rng = mulberry32(seedFor('ui_start'))

  // Rising glass arpeggio that opens the table.
  const notes = [
    { midi: 72, start: 0.02, amp: 0.32, decay: 0.28 },
    { midi: 76, start: 0.065, amp: 0.36, decay: 0.27 },
    { midi: 79, start: 0.11, amp: 0.39, decay: 0.25 },
    { midi: 84, start: 0.16, amp: 0.37, decay: 0.23 },
    { midi: 88, start: 0.215, amp: 0.33, decay: 0.21 },
    { midi: 91, start: 0.27, amp: 0.28, decay: 0.19 },
    { midi: 96, start: 0.33, amp: 0.2, decay: 0.16 },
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
  addChime(out, SR, {
    start: 0.005,
    freq: midiToFreq(60),
    amp: 0.18,
    decay: 0.35,
    attack: 0.018,
    partials: WARM_SOFT_PARTIALS,
  })
  const choir = [
    { midi: 48, amp: 0.06, vowel: VOWEL_OH },
    { midi: 55, amp: 0.05, vowel: VOWEL_OH },
    { midi: 60, amp: 0.045, vowel: VOWEL_AH },
    { midi: 64, amp: 0.035, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < choir.length; i++) {
    const v = choir[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.uiStart,
      attack: 0.26,
      release: 0.38,
      formants: v.vowel,
      brightness: 0.85,
      vibratoHz: 4.5 + i * 0.12,
      vibratoCents: 5,
      vibratoPhase: i * 0.8,
      maxHarmonic: 10,
      phase: i * 0.6,
    })
  }
  addChime(out, SR, {
    start: 0.36,
    freq: midiToFreq(96),
    amp: 0.08,
    decay: 0.2,
    attack: 0.003,
    partials: TINKLE_PARTIALS,
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.64,
    amp: 0.21,
    attack: 0.27,
    release: 0.24,
    f0: 280,
    f1: 3200,
    q: 1.35,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.6,
    amp: 0.14,
    attack: 0.22,
    release: 0.22,
    f0: 520,
    f1: 2000,
    q: 1.15,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.58,
    amp: 0.055,
    attack: 0.24,
    release: 0.22,
    f0: 1500,
    f1: 4200,
    q: 1.4,
    mode: 'swell',
    flutter: { hz: 7.4, depth: 0.15, phase: 0.3 },
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.05,
    duration: 0.6,
    amp: 0.015,
    attack: 0.27,
    release: 0.24,
    center: 3800,
    q: 0.85,
  })
  applySaturation(out, 1.2, 0.2)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.5,
    decay: 1.2,
    preDelay: 0.011,
    damping: 6000,
  })
  return out
}

// ---------------------------------------------------------------------------
// Ambient séance-room bed (exactly 10.0 s file, periodic 9.85 s loop core)
// ---------------------------------------------------------------------------

interface LoopToneSpec {
  cycles: number
  amp: number
  phase?: number
  modCycles?: number
  modPhase?: number
  modDepth?: number
}

/** One periodic sine component with slow amplitude modulation (integer cycles across the loop). */
function addLoopTone(out: Float64Array, spec: LoopToneSpec): void {
  const n = out.length
  const phaseStep = (TWO_PI * spec.cycles) / n
  const modStep = (TWO_PI * (spec.modCycles ?? 0)) / n
  let phase = spec.phase ?? 0
  let mod = spec.modPhase ?? 0
  const depth = spec.modDepth ?? 0
  for (let i = 0; i < n; i++) {
    const env = depth === 0 ? 1 : 1 + depth * Math.sin(mod)
    out[i]! += spec.amp * env * Math.sin(phase)
    phase += phaseStep
    mod += modStep
  }
}

interface LoopNoteSpec {
  freq: number
  amp: number
  harmonics: number
  rolloff: number
}

/** Warm harmonic drone note: paired detuned partials with independent slow beating/swells. */
function addLoopHarmonicNote(
  out: Float64Array,
  loopDuration: number,
  rng: () => number,
  note: LoopNoteSpec,
): void {
  const baseCycles = Math.max(1, Math.round(note.freq * loopDuration))
  for (let h = 1; h <= note.harmonics; h++) {
    const cycles = baseCycles * h
    const hAmp = note.amp / h ** note.rolloff
    addLoopTone(out, {
      cycles,
      amp: hAmp,
      phase: rng() * TWO_PI,
      modCycles: 1 + Math.floor(rng() * 3),
      modPhase: rng() * TWO_PI,
      modDepth: 0.16 + 0.14 * rng(),
    })
    addLoopTone(out, {
      cycles: cycles + 1,
      amp: hAmp * 0.55,
      phase: rng() * TWO_PI,
      modCycles: 1 + Math.floor(rng() * 3),
      modPhase: rng() * TWO_PI,
      modDepth: 0.14 + 0.14 * rng(),
    })
  }
}

interface LoopLfo {
  cycles: number
  depth: number
  phase: number
}

interface LoopReflection {
  delay: number
  gain: number
}

interface LoopNoiseSpec {
  type: FilterType
  freq: number
  q: number
  amp: number
  lfo: readonly LoopLfo[]
  reflections?: readonly LoopReflection[]
}

/** Seamless circular filtered-noise layer with slow motion LFOs and micro-delay width. */
function addLoopNoiseLayer(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: LoopNoiseSpec,
): void {
  const n = out.length
  const noise = makeCircularNoise(n, sampleRate, rng, spec.type, spec.freq, spec.q)
  const layer = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const u = i / n
    let env = 1
    for (const l of spec.lfo) {
      env += l.depth * Math.sin(TWO_PI * l.cycles * u + l.phase)
    }
    layer[i] = noise[i]! * spec.amp * env
  }
  for (let i = 0; i < n; i++) {
    out[i]! += layer[i]!
  }
  if (spec.reflections) {
    for (const rf of spec.reflections) {
      const d = Math.round(rf.delay * sampleRate) % n
      let idx = d
      for (let i = 0; i < n; i++) {
        out[idx]! += layer[i]! * rf.gain
        idx = idx + 1 === n ? 0 : idx + 1
      }
    }
  }
}

/** Mix `src` into circular buffer `dest` starting at `startSample`, wrapping around the loop. */
function mixWrapped(
  dest: Float64Array,
  src: Float64Array,
  startSample: number,
  gain: number,
): void {
  const n = dest.length
  let idx = ((startSample % n) + n) % n
  for (let i = 0; i < src.length; i++) {
    dest[idx]! += src[i]! * gain
    idx = idx + 1 === n ? 0 : idx + 1
  }
}

/**
 * 10.0 s séance room bed at 32 kHz.
 * The musical bed (drone, choir, air, dust, circular FDN) is built on an exact
 * 9.85 s loop period — matching main.as, which restarts ambient at 9.85 s — with
 * a 0.15 s continuation tail appended so the file is exactly 10.0 s and both
 * endpoints are zero. Short cosine micro-fades (22 ms) de-click the loop seam.
 */
function synthAmbient(): Float64Array {
  const sampleRate = AMBIENT_SR
  const loopSamples = Math.round(AMBIENT_LOOP_DURATION * sampleRate)
  const loopDuration = loopSamples / sampleRate
  const cyc = new Float64Array(loopSamples)
  const rng = mulberry32(seedFor('ambient'))

  // Warm C-minor(add9) harmonic drone: C2 G2 C3 Eb3 G3 C4 D4.
  const drone: readonly LoopNoteSpec[] = [
    { freq: 65.41, amp: 0.3, harmonics: 4, rolloff: 1.6 },
    { freq: 98.0, amp: 0.19, harmonics: 3, rolloff: 1.7 },
    { freq: 130.81, amp: 0.135, harmonics: 3, rolloff: 1.6 },
    { freq: 155.56, amp: 0.07, harmonics: 2, rolloff: 1.8 },
    { freq: 196.0, amp: 0.055, harmonics: 2, rolloff: 1.8 },
    { freq: 261.63, amp: 0.032, harmonics: 2, rolloff: 2.0 },
    { freq: 293.66, amp: 0.018, harmonics: 1, rolloff: 2.0 },
  ]
  for (const note of drone) {
    addLoopHarmonicNote(cyc, loopDuration, rng, note)
  }

  // Bowed high glass halo (very quiet, slow swells).
  const halo = [
    { freq: 392.0, amp: 0.054, phase: 0.4 },
    { freq: 587.33, amp: 0.032, phase: 1.7 },
  ]
  for (let i = 0; i < halo.length; i++) {
    const h = halo[i]!
    addBowedTone(cyc, sampleRate, {
      freq: Math.round(h.freq * loopDuration) / loopDuration,
      amp: h.amp,
      duration: loopDuration,
      attack: 0,
      release: 0,
      partials: [
        { ratio: 1, amp: 1, decayScale: 1, phase: h.phase },
        { ratio: 2.005, amp: 0.16, decayScale: 0.9, phase: 0.3 },
        { ratio: 3.01, amp: 0.055, decayScale: 0.8, phase: 0.7 },
      ],
      vibratoHz: Math.round(4.7 * loopDuration) / loopDuration,
      vibratoCents: 5,
      vibratoPhase: 0.6 + i * 1.3,
      tremoloHz: 2 / loopDuration,
      tremoloDepth: 0.4,
      tremoloPhase: 0.3 + i * 1.8,
    })
  }

  // Choir pad: C3 G3 C4 Eb4 G4 D5, slow breathing vowels.
  const choir = [
    { freq: 130.81, amp: 0.15, vowel: VOWEL_OH, detune: true },
    { freq: 196.0, amp: 0.12, vowel: VOWEL_OH, detune: true },
    { freq: 261.63, amp: 0.108, vowel: VOWEL_OH, detune: true },
    { freq: 311.13, amp: 0.08, vowel: VOWEL_OH, detune: false },
    { freq: 392.0, amp: 0.058, vowel: VOWEL_AH, detune: false },
    { freq: 587.33, amp: 0.032, vowel: VOWEL_AH, detune: false },
  ]
  for (let i = 0; i < choir.length; i++) {
    const v = choir[i]!
    const cycles = Math.round(v.freq * loopDuration)
    const baseVoice = {
      amp: v.amp,
      duration: loopDuration,
      attack: 0,
      release: 0,
      formants: v.vowel,
      brightness: 0.78,
      vibratoHz: Math.round((4.4 + i * 0.12) * loopDuration) / loopDuration,
      vibratoCents: 6,
      vibratoPhase: i * 0.9,
      tremoloHz: (1 + (i % 3)) / loopDuration,
      tremoloDepth: 0.22,
      tremoloPhase: i * 0.7,
      maxHarmonic: 9,
      phase: i * 0.65,
    }
    addFormantVoice(cyc, sampleRate, { ...baseVoice, freq: cycles / loopDuration })
    if (v.detune) {
      addFormantVoice(cyc, sampleRate, {
        ...baseVoice,
        freq: (cycles + 1) / loopDuration,
        amp: v.amp * 0.46,
        phase: i * 0.65 + 1.5,
        vibratoPhase: i * 0.9 + 2.1,
        tremoloPhase: i * 0.7 + 1.4,
      })
    }
  }

  // Continuous air / dust / hearth-flutter texture.
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 340,
    q: 0.55,
    amp: 0.04,
    lfo: [
      { cycles: 2, depth: 0.25, phase: 0.3 },
      { cycles: 5, depth: 0.15, phase: 1.2 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 1050,
    q: 0.75,
    amp: 0.04,
    lfo: [
      { cycles: 3, depth: 0.45, phase: 0.5 },
      { cycles: 7, depth: 0.2, phase: 2.0 },
    ],
    reflections: [
      { delay: 0.0097, gain: 0.25 },
      { delay: 0.0163, gain: -0.18 },
      { delay: 0.0271, gain: 0.12 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 1850,
    q: 1.0,
    amp: 0.024,
    lfo: [
      { cycles: 2, depth: 0.5, phase: 2.5 },
      { cycles: 13, depth: 0.18, phase: 0.8 },
    ],
    reflections: [
      { delay: 0.0149, gain: -0.2 },
      { delay: 0.0233, gain: 0.14 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 5000,
    q: 0.9,
    amp: 0.016,
    lfo: [
      { cycles: 3, depth: 0.55, phase: 1.1 },
      { cycles: 21, depth: 0.2, phase: 0.4 },
    ],
    reflections: [
      { delay: 0.0079, gain: 0.25 },
      { delay: 0.0173, gain: -0.16 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 7600,
    q: 1.15,
    amp: 0.008,
    lfo: [
      { cycles: 2, depth: 0.6, phase: 3.2 },
      { cycles: 29, depth: 0.25, phase: 1.9 },
    ],
    reflections: [
      { delay: 0.0127, gain: -0.22 },
      { delay: 0.0241, gain: 0.12 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 390,
    q: 0.8,
    amp: 0.02,
    lfo: [
      { cycles: 17, depth: 0.35, phase: 0.6 },
      { cycles: 29, depth: 0.22, phase: 1.7 },
      { cycles: 41, depth: 0.15, phase: 0.2 },
    ],
  })

  // Distant chimes with long hall tails (rendered into temp buffers, mixed wrapped).
  const chimeEvents = [
    { time: 1.65, midi: 88, amp: 0.28, decay: 0.82 },
    { time: 4.55, midi: 91, amp: 0.22, decay: 0.78 },
    { time: 7.2, midi: 84, amp: 0.26, decay: 0.9 },
  ]
  for (const ev of chimeEvents) {
    const tmp = makeBuffer(2.0, sampleRate)
    addChime(tmp, sampleRate, {
      freq: midiToFreq(ev.midi),
      amp: ev.amp,
      decay: ev.decay,
      attack: 0.02,
      partials: DISTANT_CHIME_PARTIALS,
    })
    addReverb(tmp, sampleRate, {
      preset: 'hall',
      wetDb: -5.5,
      decay: 2.2,
      preDelay: 0.018,
      damping: 5200,
    })
    mixWrapped(cyc, tmp, Math.round(ev.time * sampleRate), 1)
  }

  // Distant clock tick-tock (4 evenly spaced ticks across the loop).
  const clockRng = mulberry32(seedFor('ambient_clock'))
  const clockTimes = [0.82, 3.2825, 5.745, 8.2075]
  for (let i = 0; i < clockTimes.length; i++) {
    const isTick = i % 2 === 1
    const tmp = makeBuffer(0.85, sampleRate)
    const base = isTick ? 1320 : 780
    addWoodBody(tmp, sampleRate, clockRng, {
      freq: base,
      amp: isTick ? 0.35 : 0.5,
      decay: isTick ? 0.012 : 0.018,
      attack: 0.0014,
      modes: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.4, amp: 0.26, decayScale: 0.5, phase: 0.3 },
        { ratio: 4.1, amp: 0.08, decayScale: 0.32, phase: 0.55 },
      ],
      knock: {
        center: isTick ? 2800 : 1500,
        q: 1.6,
        amp: 0.1,
        decay: 0.0035,
      },
    })
    addChime(tmp, sampleRate, {
      freq: isTick ? 2300 : 1310,
      amp: isTick ? 0.04 : 0.032,
      decay: 0.055,
      attack: 0.0015,
      partials: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 1.5, amp: 0.25, decayScale: 0.6, phase: 0.4 },
        { ratio: 2.5, amp: 0.1, decayScale: 0.4, phase: 0.7 },
      ],
    })
    addReverb(tmp, sampleRate, {
      preset: 'chamber',
      wetDb: -3.8,
      decay: 0.85,
      preDelay: 0.012,
      damping: 4600,
      size: 1.15,
    })
    mixWrapped(cyc, tmp, Math.round(clockTimes[i]! * sampleRate), 0.42)
  }

  // Hearth crackle: 34 deterministic embers spread around the loop.
  const hearthRng = mulberry32(seedFor('ambient_hearth'))
  for (let i = 0; i < 34; i++) {
    const time = 0.15 + ((i + hearthRng() * 0.7) / 34) * 9.25
    const tmp = makeBuffer(0.07, sampleRate)
    addBandNoise(tmp, sampleRate, hearthRng, {
      start: 0,
      amp: 0.3 + 0.4 * hearthRng(),
      decay: 0.004 + 0.012 * hearthRng(),
      attack: 0.0008,
      center: 700 + 3600 * hearthRng(),
      q: 1.0 + 1.2 * hearthRng(),
    })
    if (hearthRng() < 0.32) {
      addBandNoise(tmp, sampleRate, hearthRng, {
        start: 0,
        amp: 0.16,
        decay: 0.018,
        attack: 0.0015,
        center: 180 + 120 * hearthRng(),
        q: 0.8,
      })
    }
    mixWrapped(cyc, tmp, Math.round(time * sampleRate), 0.22)
  }

  // Distant whisper movement: three breathy formant-like sweeps plus a ghost "aah".
  const whisperRng = mulberry32(seedFor('ambient_whispers'))
  const whispers = [
    {
      time: 1.15,
      gain: 0.14,
      layers: [
        {
          start: 0,
          dur: 1.5,
          amp: 0.5,
          attack: 0.5,
          release: 0.7,
          f0: 2600,
          f1: 1500,
          q: 2.2,
          fl: 6.5,
        },
        {
          start: 0.15,
          dur: 1.2,
          amp: 0.26,
          attack: 0.42,
          release: 0.55,
          f0: 3600,
          f1: 2200,
          q: 3.0,
          fl: 7.3,
        },
      ],
    },
    {
      time: 4.35,
      gain: 0.13,
      layers: [
        {
          start: 0,
          dur: 1.5,
          amp: 0.5,
          attack: 0.52,
          release: 0.75,
          f0: 1200,
          f1: 620,
          q: 2.4,
          fl: 5.4,
        },
        {
          start: 0.12,
          dur: 1.25,
          amp: 0.25,
          attack: 0.45,
          release: 0.6,
          f0: 1900,
          f1: 900,
          q: 2.8,
          fl: 5.9,
        },
      ],
    },
    {
      time: 7.45,
      gain: 0.11,
      layers: [
        {
          start: 0,
          dur: 1.5,
          amp: 0.42,
          attack: 0.5,
          release: 0.75,
          f0: 4200,
          f1: 2600,
          q: 2.8,
          fl: 8.0,
        },
        {
          start: 0.1,
          dur: 1.3,
          amp: 0.22,
          attack: 0.45,
          release: 0.6,
          f0: 5200,
          f1: 3300,
          q: 3.2,
          fl: 8.7,
        },
      ],
    },
  ]
  for (const w of whispers) {
    const tmp = makeBuffer(2.3, sampleRate)
    for (const l of w.layers) {
      addWhoosh(tmp, sampleRate, whisperRng, {
        start: l.start,
        duration: l.dur,
        amp: l.amp,
        attack: l.attack,
        release: l.release,
        f0: l.f0,
        f1: l.f1,
        q: l.q,
        mode: 'swell',
        flutter: { hz: l.fl, depth: 0.32, phase: whisperRng() * 2 },
      })
    }
    addReverb(tmp, sampleRate, {
      preset: 'chamber',
      wetDb: -4.5,
      decay: 1.3,
      preDelay: 0.016,
      damping: 4200,
      size: 1.3,
    })
    mixWrapped(cyc, tmp, Math.round(w.time * sampleRate), w.gain)
  }

  // Very distant ghost hum swell (D4 + A4 fifth), heavy hall.
  const ghost = makeBuffer(2.4, sampleRate)
  const ghostVoices = [
    { midi: 62, amp: 0.18, vib: 4.6, phase: 0.3 },
    { midi: 69, amp: 0.1, vib: 4.9, phase: 1.4 },
  ]
  for (const g of ghostVoices) {
    addFormantVoice(ghost, sampleRate, {
      freq: midiToFreq(g.midi),
      amp: g.amp,
      duration: 2.2,
      attack: 0.85,
      release: 0.95,
      formants: VOWEL_OH,
      brightness: 0.68,
      vibratoHz: g.vib,
      vibratoCents: 8,
      vibratoPhase: g.phase,
      tremoloHz: 0.42,
      tremoloDepth: 0.16,
      tremoloPhase: g.phase * 0.7,
      maxHarmonic: 9,
      phase: g.phase,
    })
  }
  addReverb(ghost, sampleRate, {
    preset: 'hall',
    wetDb: -4.0,
    decay: 2.2,
    preDelay: 0.02,
    damping: 3800,
  })
  mixWrapped(cyc, ghost, Math.round(2.85 * sampleRate), 0.45)

  // Global hall space, settled to the exact loop-periodic steady state.
  addReverb(cyc, sampleRate, {
    preset: 'hall',
    wetDb: -14.0,
    decay: 2.4,
    preDelay: 0.018,
    damping: 4200,
    circular: true,
  })

  // Remove cycle DC.
  let mean = 0
  for (let i = 0; i < loopSamples; i++) {
    mean += cyc[i]!
  }
  mean /= loopSamples
  for (let i = 0; i < loopSamples; i++) {
    cyc[i]! -= mean
  }

  // Build the exact 10.0 s file: 9.85 s periodic loop core + 0.15 s continuation tail.
  const fileSamples = Math.round(AMBIENT_DURATION * sampleRate)
  const tailSamples = fileSamples - loopSamples
  const file = new Float64Array(fileSamples)
  const seamFade = Math.round(0.022 * sampleRate)
  const tailFade = Math.round(0.012 * sampleRate)
  const seamWeight = (index: number): number => 0.5 - 0.5 * Math.cos((Math.PI * index) / seamFade)

  for (let i = 0; i < loopSamples; i++) {
    let g = 1
    if (i < seamFade) {
      g *= seamWeight(i)
    }
    if (i >= loopSamples - seamFade) {
      g *= seamWeight(loopSamples - 1 - i)
    }
    file[i] = cyc[i]! * g
  }
  for (let j = 0; j < tailSamples; j++) {
    let g = j < seamFade ? seamWeight(j) : 1
    if (j >= tailSamples - tailFade) {
      g *= 0.5 - 0.5 * Math.cos((Math.PI * (tailSamples - 1 - j)) / tailFade)
    }
    file[loopSamples + j] = cyc[j]! * g
  }
  return file
}

// ---------------------------------------------------------------------------
// Finalization, WAV encoding, validation
// ---------------------------------------------------------------------------

interface FinalizeOptions {
  peak: number
  fadeIn: number
  fadeOut: number
  /** Normalized soft-limiter knee (0..1); values above it are tanh-compressed. */
  knee?: number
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
 * Apply clean boundary fades, remove DC exactly through the same taper, run a
 * gentle soft-knee limiter in the normalized domain (taming transient peaks
 * without hard clipping), then normalize to the target peak.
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
  let sumWeights = 0
  let sumWeighted = 0
  for (let i = 0; i < n; i++) {
    const w = fadeWeight(i, n, fadeInSamples, fadeOutSamples)
    sumWeights += w
    sumWeighted += input[i]! * w
  }
  if (sumWeights <= 1e-9) {
    throw new Error('Fade window covers the entire buffer')
  }
  const dc = sumWeighted / sumWeights

  let peak = 0
  for (let i = 0; i < n; i++) {
    const value = (input[i]! - dc) * fadeWeight(i, n, fadeInSamples, fadeOutSamples)
    input[i] = value
    const abs = Math.abs(value)
    if (abs > peak) {
      peak = abs
    }
  }
  if (!(peak > 0)) {
    throw new Error('Cannot normalize a silent buffer')
  }

  const knee = opts.knee ?? 0.82
  if (knee < 1 && peak > 0) {
    let limPeak = 0
    const range = 1 - knee
    for (let i = 0; i < n; i++) {
      let v = input[i]! / peak
      const a = Math.abs(v)
      if (a > knee) {
        v = Math.sign(v) * (knee + range * Math.tanh((a - knee) / range))
      }
      input[i] = v
      const abs = Math.abs(v)
      if (abs > limPeak) {
        limPeak = abs
      }
    }
    // The nonlinear limiter can reintroduce a tiny DC bias; remove the mean through a
    // 2 ms zero-ended taper so both endpoints stay exactly zero.
    const taper = Math.max(2, Math.round(0.002 * sampleRate))
    for (let dcPass = 0; dcPass < 3; dcPass++) {
      let postV = 0
      for (let i = 0; i < n; i++) {
        postV += input[i]!
      }
      const postDc = postV / n
      if (Math.abs(postDc) <= 1e-12) {
        break
      }
      for (let i = 0; i < n; i++) {
        let w = 1
        if (i < taper) {
          w = 0.5 - 0.5 * Math.cos((Math.PI * i) / taper)
        } else if (i >= n - taper) {
          w = 0.5 - 0.5 * Math.cos((Math.PI * (n - 1 - i)) / taper)
        }
        input[i]! -= postDc * w
      }
    }
    let postPeak = 0
    for (let i = 0; i < n; i++) {
      const a = Math.abs(input[i]!)
      if (a > postPeak) {
        postPeak = a
      }
    }
    peak = postPeak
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
  rmsDb: number
  dcOffset: number
  maxInt: number
  minInt: number
  first: number
  last: number
  seamAbs: number
}

function inspectWav(path: string, seamSeconds?: number): WavStats {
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
  let sumSq = 0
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
    sumSq += sample * sample
  }
  let seamAbs = 0
  if (seamSeconds !== undefined) {
    const center = Math.round(seamSeconds * sampleRate)
    const lo = Math.max(0, center - 64)
    const hi = Math.min(samples - 1, center + 64)
    for (let i = lo; i <= hi; i++) {
      const a = Math.abs(view.getInt16(44 + i * 2, true)) / 32_768
      if (a > seamAbs) {
        seamAbs = a
      }
    }
  }
  const peakAbs = maxAbsInt / 32_767
  const rms = samples > 0 ? Math.sqrt(sumSq / samples) / 32_768 : 0
  return {
    format,
    channels,
    bitsPerSample,
    sampleRate,
    samples,
    bytes: data.length,
    peakAbs,
    peakDb: peakAbs > 0 ? 20 * Math.log10(peakAbs) : Number.NEGATIVE_INFINITY,
    rmsDb: rms > 0 ? 20 * Math.log10(rms) : Number.NEGATIVE_INFINITY,
    dcOffset: samples > 0 ? sum / samples / 32_768 : 0,
    maxInt,
    minInt,
    first: samples > 0 ? view.getInt16(44, true) : 0,
    last: samples > 0 ? view.getInt16(44 + (samples - 1) * 2, true) : 0,
    seamAbs,
  }
}

interface EmitOptions {
  duration: number
  sampleRate?: number
  peakDb?: number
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
  const isAmbient = opts.ambient === true
  const sampleRate = opts.sampleRate ?? SR
  const expectedSamples = Math.round(opts.duration * sampleRate)
  if (raw.length !== expectedSamples) {
    throw new Error(`${name}: synth produced ${raw.length} samples, expected ${expectedSamples}`)
  }
  const peakDb = opts.peakDb ?? (isAmbient ? AMBIENT_PEAK_DB : OUTPUT_PEAK_DB)
  const targetPeak = dbToGain(peakDb)
  const buf = finalize(raw, sampleRate, {
    peak: targetPeak,
    fadeIn: opts.fadeIn ?? MIN_FADE,
    fadeOut: opts.fadeOut,
    knee: isAmbient ? 0.86 : ONESHOT_KNEE,
  })
  const wav = encodeWav(buf, sampleRate)
  const path = join(outDir, `${name}.wav`)
  writeFileSync(path, wav)
  const stats = inspectWav(path, isAmbient ? AMBIENT_LOOP_DURATION : undefined)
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
  if (isAmbient) {
    if (sampleRate !== AMBIENT_SR) {
      problems.push(`ambient sample rate ${sampleRate} != ${AMBIENT_SR}`)
    }
    if (Math.abs(opts.duration - AMBIENT_DURATION) > 1e-9) {
      problems.push(`ambient duration ${opts.duration} != ${AMBIENT_DURATION}`)
    }
    if (!(stats.peakAbs > 0.22 && stats.peakAbs <= 0.3)) {
      problems.push(`ambient peak ${stats.peakAbs.toFixed(5)} outside (0.22, 0.3]`)
    }
    if (stats.seamAbs > 0.006) {
      problems.push(`ambient loop seam residual ${stats.seamAbs.toFixed(5)} exceeds 0.006`)
    }
    if (stats.bytes > 900_000) {
      problems.push(`ambient is ${stats.bytes} bytes (> 900 KB)`)
    }
  } else if (!(stats.peakAbs >= 0.65 && stats.peakAbs <= 0.92)) {
    problems.push(
      `one-shot peak ${stats.peakAbs.toFixed(5)} (${stats.peakDb.toFixed(2)} dBFS) outside -3..-1 dBFS`,
    )
  }
  if (Math.abs(stats.peakAbs - targetPeak) > 0.001) {
    problems.push(`peak ${stats.peakAbs.toFixed(5)} far from target ${targetPeak.toFixed(5)}`)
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
  if (isAmbient && stats.first !== stats.last) {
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

  // Orb absorbs: 5 hue families × 5 combo tiers, RMS-leveled with peaks in -3..-1 dBFS.
  const hitTargetRmsDb = -14.2
  for (let color = 0; color < 5; color++) {
    for (let tier = 0; tier < 5; tier++) {
      const raw = synthHit(color, tier)
      emitAsset(`hit_${color}_${tier}`, raw, {
        duration: DUR.hit,
        peakDb: hitPeakDbFor(raw, hitTargetRmsDb),
        fadeIn: HIT_FADE_IN,
        fadeOut: HIT_FADE_OUT,
      })
    }
  }

  emitAsset('wild', synthWild(), { duration: DUR.wild, peakDb: -1.8, fadeOut: 0.07 })
  emitAsset('crack', synthCrack(), { duration: DUR.crack, peakDb: -1.8, fadeOut: 0.07 })
  emitAsset('manifest', synthManifest(), { duration: DUR.manifest, peakDb: -1.8, fadeOut: 0.09 })
  emitAsset('miss', synthMiss(), { duration: DUR.miss, peakDb: -2.6, fadeOut: 0.06 })
  emitAsset('candle', synthCandle(), { duration: DUR.candle, peakDb: -2.0, fadeOut: 0.08 })
  emitAsset('win', synthWin(), { duration: DUR.win, peakDb: -1.6, fadeOut: 0.16 })
  emitAsset('lose', synthLose(), { duration: DUR.lose, peakDb: -1.7, fadeOut: 0.2 })

  for (let i = 0; i < 3; i++) {
    emitAsset(`star_${i + 1}`, synthStar(i), {
      duration: DUR.star,
      peakDb: -2.0,
      fadeIn: 0.002,
      fadeOut: 0.08,
    })
  }

  emitAsset('ui_click', synthUiClick(), {
    duration: DUR.uiClick,
    peakDb: -3.0,
    fadeIn: 0.002,
    fadeOut: 0.03,
  })
  emitAsset('ui_back', synthUiBack(), {
    duration: DUR.uiBack,
    peakDb: -3.0,
    fadeIn: 0.0025,
    fadeOut: 0.035,
  })
  emitAsset('ui_start', synthUiStart(), { duration: DUR.uiStart, peakDb: -2.0, fadeOut: 0.1 })
  emitAsset('ambient', synthAmbient(), {
    duration: AMBIENT_DURATION,
    sampleRate: AMBIENT_SR,
    peakDb: AMBIENT_PEAK_DB,
    fadeIn: 0.002,
    fadeOut: 0.002,
    ambient: true,
  })

  if (generated.length !== 39) {
    throw new Error(`Expected 39 generated assets, got ${generated.length}`)
  }
  const totalBytes = generated.reduce((sum, row) => sum + row.stats.bytes, 0)
  if (totalBytes > 2_200_000) {
    throw new Error(`Total audio footprint ${totalBytes} bytes exceeds the 2.2 MB budget`)
  }

  const nameWidth = Math.max(16, ...generated.map((row) => row.name.length))
  const lines: string[] = []
  lines.push('Spectral Sort — séance SFX synthesis (v4)')
  lines.push(
    `${'file'.padEnd(nameWidth)}  ${'rate'.padStart(5)}  ${'dur(s)'.padStart(6)}  ${'bytes'.padStart(7)}  ${'peak'.padStart(7)}  ${'dBFS'.padStart(7)}  ${'rmsDB'.padStart(7)}  ${'DC'.padStart(10)}  status`,
  )
  for (const row of generated) {
    const s = row.stats
    const dcValue = Math.abs(s.dcOffset) < 5e-7 ? 0 : s.dcOffset
    const dc = `${dcValue >= 0 ? '+' : ''}${dcValue.toFixed(6)}`
    lines.push(
      `${row.name.padEnd(nameWidth)}  ${String(s.sampleRate).padStart(5)}  ${(s.samples / s.sampleRate).toFixed(3).padStart(6)}  ${String(s.bytes).padStart(7)}  ${s.peakAbs.toFixed(4).padStart(7)}  ${s.peakDb.toFixed(2).padStart(7)}  ${s.rmsDb.toFixed(2).padStart(7)}  ${dc.padStart(10)}  ok`,
    )
  }
  lines.push('')
  lines.push(`Generated ${generated.length} files in ${outDir}`)
  lines.push(
    `Total bytes: ${totalBytes.toLocaleString('en-US')} (${(totalBytes / 1024).toFixed(1)} KiB, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB)`,
  )
  lines.push(
    `Format: 16-bit signed PCM, mono; one-shots 44.1 kHz, ambient ${AMBIENT_SR / 1000} kHz (${AMBIENT_DURATION}.0 s).`,
  )
  lines.push(
    'Peak check: PASS — one-shots within -3..-1 dBFS, ambient near -12 dBFS, soft-limited, no clipping.',
  )
  lines.push(
    'Endpoints: exact zero on every file; ambient matches its 9.85 s main.as loop with a 22 ms seam fade and 0.15 s continuation tail.',
  )
  lines.push('Deterministic fixed seeds; rerunning overwrites byte-identical files.')
  console.log(lines.join('\n'))
}

main()
