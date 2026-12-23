/**
 * Spectral Sort — deterministic séance-table SFX synthesis (v5 quality uplift).
 *
 * Run from the audio workdir:
 *   bun tools/gen-sfx.ts
 *
 * Writes 44 16-bit signed PCM mono WAV files into ./audio/.
 * Toolkit: additive modal synthesis (inharmonic struck glass/bell partials,
 * pitch-dropping brass/membrane drums, wooden body taps), liquid-glass bubble
 * chirps, Hertzian glass-marble clacks, 2-operator FM bells/celesta, soft
 * sub-bass thumps, plucked Victorian harp strings, parlor harmonium/organ,
 * additive formant choir and bowed-glass voices, filtered/swept/fluttered noise,
 * gentle high-pass cleanup, tanh saturation, a mono 4-line FDN (Hadamard)
 * reverb with damping, a soft-knee limiter, and peak normalization. Everything is
 * seeded and deterministic: no samples, no external deps, no async.
 */
// biome-ignore-all lint/complexity/useMaxParams: deterministic synthesis helpers mirror the voice parameters
// biome-ignore-all lint/style/noNonNullAssertion: DSP buffer helpers index into freshly allocated arrays
// biome-ignore-all lint/suspicious/noConsole: CLI build tool prints its report
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic synthesizer for every game sound
import { createHash } from 'node:crypto'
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
const ONESHOT_KNEE = 0.5
const HIT_FADE_IN = 0.002
const HIT_FADE_OUT = 0.068

const DUR = {
  hitByTier: [0.26, 0.31, 0.36, 0.42, 0.5] as readonly number[],
  wild: 0.66,
  crack: 0.44,
  manifest: 1.25,
  miss: 0.24,
  drain: 0.62,
  candle: 0.78,
  win: 2.35,
  lose: 2.05,
  star: [0.44, 0.5, 0.64] as readonly number[],
  uiClick: 0.1,
  uiBack: 0.13,
  uiStart: 0.8,
  launch: 0.27,
  insert: 0.11,
  swap: 0.15,
  veil: 1.05,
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

/** Simple 1-pole high-pass filter to clear sub-audible DC/rumble on bright one-shots. */
function applyHighPass(out: Float64Array, sampleRate: number, cutoffHz: number): void {
  if (cutoffHz <= 0) {
    return
  }
  const rc = 1 / (TWO_PI * cutoffHz)
  const dt = 1 / sampleRate
  const alpha = rc / (rc + dt)
  let prevX = out[0] ?? 0
  let prevY = 0
  for (let i = 0; i < out.length; i++) {
    const x = out[i]!
    const y = alpha * (prevY + x - prevX)
    prevX = x
    prevY = y
    out[i] = y
  }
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

/** Loop-periodic filtered noise (2 passes so filter reaches periodic steady state). */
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
// Modal / pitched / liquid-glass voice primitives
// ---------------------------------------------------------------------------

interface PartialSpec {
  ratio: number
  amp: number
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

interface BubbleSpec {
  start?: number
  fStart: number
  fEnd: number
  chirpTime?: number
  amp: number
  decay: number
  attack?: number
  harmonic2?: number
  detuneCents?: number
}

/**
 * Resonant liquid-glass bubble pop with exponential pitch chirp.
 * Upward chirps (fEnd > fStart) give juicy jewel-pop feedback; downward chirps
 * produce soft liquid plips.
 */
function addLiquidBubble(out: Float64Array, sampleRate: number, spec: BubbleSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0006, spec.attack ?? 0.0016)
  const decay = Math.max(0.008, spec.decay)
  const chirpTime = Math.max(0.004, spec.chirpTime ?? decay * 0.85)
  const ratio = spec.fEnd / Math.max(10, spec.fStart)
  const h2 = spec.harmonic2 ?? 0.14
  const detune = spec.detuneCents ? 2 ** (spec.detuneCents / 1200) : 1
  let phase = 0
  let phase2 = 0

  for (let i = 0; i < available; i++) {
    const t = i / sampleRate
    const env = smoothAttack(t, attack) * Math.exp(-t / decay)
    if (t > attack && env < 1e-6) {
      break
    }
    const f = Math.min(MAX_PARTIAL_FREQ, spec.fStart * ratio ** (1 - Math.exp(-t / chirpTime)))
    const sample =
      Math.sin(phase) + (h2 > 0 ? h2 * Math.sin(phase2) * Math.exp(-t / (decay * 0.55)) : 0)
    out[startSample + i]! += spec.amp * env * sample
    phase += (TWO_PI * f) / sampleRate
    phase2 += (TWO_PI * f * 2 * detune) / sampleRate
  }
}

interface MarbleClackSpec {
  start?: number
  amp: number
  /** Hertzian impact body frequency (750–1250 Hz typical). */
  bodyFreq?: number
  /** Primary glass shell resonance (2300–3500 Hz typical). */
  shellFreq?: number
  /** Scales the shell/body decay times; 1.0 gives a crisp ~8 ms marble clack. */
  decayScale?: number
  /** Level of tiny high-frequency contact noise transient. */
  clickAmp?: number
}

/**
 * Physically modeled glass-marble collision: short Hertzian contact pulse,
 * tight inharmonic glass-shell modes, and a brief high-frequency snap transient.
 */
function addMarbleClack(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: MarbleClackSpec,
): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const dScale = spec.decayScale ?? 1
  const bodyFreq = spec.bodyFreq ?? 960
  const shellFreq = spec.shellFreq ?? 2750

  // Short Hertzian contact impulse (fast pitch-settled damped sinusoid).
  addMembrane(out, sampleRate, {
    start: spec.start,
    freq: bodyFreq,
    amp: spec.amp * 0.62,
    decay: 0.0048 * dScale,
    attack: 0.0005,
    drop: 1.45,
    dropTime: 0.0022,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.1 },
      { ratio: 1.92, amp: 0.35, decayScale: 0.65, phase: 0.4 },
    ],
  })

  // Tight inharmonic glass-shell ring (pitchless perceptual clack).
  addChime(out, sampleRate, {
    start: spec.start,
    freq: shellFreq,
    amp: spec.amp * 0.54,
    decay: 0.0095 * dScale,
    attack: 0.0004,
    partials: [
      { ratio: 1.0, amp: 1.0, decayScale: 1.0, phase: 0 },
      { ratio: 1.71, amp: 0.62, decayScale: 0.72, phase: 0.35 },
      { ratio: 2.53, amp: 0.34, decayScale: 0.52, phase: 0.7 },
      { ratio: 3.49, amp: 0.15, decayScale: 0.38, phase: 1.05 },
    ],
  })

  // Tiny contact transient.
  const clickAmp = spec.clickAmp ?? spec.amp * 0.24
  if (clickAmp > 0) {
    addBandNoise(out, sampleRate, rng, {
      start: spec.start,
      amp: clickAmp,
      decay: 0.0024 * dScale,
      attack: 0.0005,
      center: 3400,
      q: 1.15,
    })
  }
}

interface FmBellSpec {
  start?: number
  freq: number
  amp: number
  decay: number
  attack?: number
  modRatio?: number
  modIndex?: number
  modDecay?: number
  chorusCents?: number
  chorusAmp?: number
  phase?: number
}

/**
 * 2-operator FM bell/celesta/crystal voice. Fast decaying modulation index
 * produces a silky glassy transient shimmer that settles into a pure tone.
 */
function addFmBell(out: Float64Array, sampleRate: number, spec: FmBellSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0005, spec.attack ?? 0.0024)
  const decay = Math.max(0.008, spec.decay)
  const modRatio = spec.modRatio ?? 2.756
  const modIndex = spec.modIndex ?? 1.4
  const modDecay = Math.max(0.004, spec.modDecay ?? decay * 0.32)
  if (spec.freq <= 0 || spec.freq > MAX_PARTIAL_FREQ || spec.freq > sampleRate * 0.45) {
    return
  }

  const cInc = (TWO_PI * spec.freq) / sampleRate
  const mInc = (TWO_PI * Math.min(MAX_PARTIAL_FREQ, spec.freq * modRatio)) / sampleRate
  const chorusAmp = spec.chorusAmp ?? 0
  const chorusFactor = spec.chorusCents ? 2 ** (spec.chorusCents / 1200) : 1
  const c2Inc = cInc * chorusFactor
  const m2Inc = mInc * chorusFactor

  let cPhase = spec.phase ?? 0
  let mPhase = 0
  let c2Phase = (spec.phase ?? 0) + 1.05
  let m2Phase = 0.4

  for (let i = 0; i < available; i++) {
    const t = i / sampleRate
    const env = smoothAttack(t, attack) * Math.exp(-t / decay)
    if (t > attack && env < 1e-6) {
      break
    }
    const idx = modIndex * Math.exp(-t / modDecay)
    let sample = Math.sin(cPhase + idx * Math.sin(mPhase))
    if (chorusAmp > 0) {
      sample += chorusAmp * Math.sin(c2Phase + idx * 0.72 * Math.sin(m2Phase))
      c2Phase += c2Inc
      m2Phase += m2Inc
    }
    out[startSample + i]! += spec.amp * env * sample
    cPhase += cInc
    mPhase += mInc
  }
}

interface SubThumpSpec {
  start?: number
  fStart: number
  fEnd: number
  dropTime?: number
  amp: number
  decay: number
  attack?: number
  harmonic2?: number
}

/** Clean soft sub-bass thump with optional 2nd-harmonic warmth for small speakers. */
function addSubThump(out: Float64Array, sampleRate: number, spec: SubThumpSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.001, spec.attack ?? 0.0025)
  const decay = Math.max(0.015, spec.decay)
  const dropTime = Math.max(0.005, spec.dropTime ?? 0.032)
  const h2 = spec.harmonic2 ?? 0.1
  let phase = 0
  let phase2 = 0

  for (let i = 0; i < available; i++) {
    const t = i / sampleRate
    const env = smoothAttack(t, attack) * Math.exp(-t / decay)
    if (t > attack && env < 1e-6) {
      break
    }
    const f = spec.fEnd + (spec.fStart - spec.fEnd) * Math.exp(-t / dropTime)
    out[startSample + i]! += spec.amp * env * (Math.sin(phase) + h2 * Math.sin(phase2))
    phase += (TWO_PI * f) / sampleRate
    phase2 += (TWO_PI * f * 2) / sampleRate
  }
}

interface HarpPluckSpec {
  start?: number
  freq: number
  amp: number
  decay: number
  harmonics?: number
  attack?: number
  brightness?: number
  pluckNoise?: number
}

/** Victorian harp / zither plucked string with organic upper-harmonic mellowing. */
function addHarpPluck(
  out: Float64Array,
  sampleRate: number,
  rng: () => number,
  spec: HarpPluckSpec,
): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0008, spec.attack ?? 0.002)
  const harmonics = spec.harmonics ?? 10
  const bright = spec.brightness ?? 1.0
  const maxAllowed = Math.min(MAX_PARTIAL_FREQ, sampleRate * 0.45)

  for (let h = 1; h <= harmonics; h++) {
    const baseFreq = spec.freq * h
    if (baseFreq > maxAllowed) {
      break
    }
    const hAmp = (spec.amp / h ** 1.25) * (h === 1 ? 1 : bright)
    const hDecay = Math.max(0.012, spec.decay / h ** 0.72)
    let phase = h * 0.37
    for (let i = 0; i < available; i++) {
      const t = i / sampleRate
      const env = smoothAttack(t, attack) * Math.exp(-t / hDecay)
      if (t > attack && env < 1e-6) {
        break
      }
      const tension = 1 + 0.012 * Math.exp(-t / 0.011)
      out[startSample + i]! += hAmp * env * Math.sin(phase)
      phase += (TWO_PI * baseFreq * tension) / sampleRate
    }
  }

  const noiseAmp = spec.pluckNoise ?? spec.amp * 0.04
  if (noiseAmp > 0) {
    addBandNoise(out, sampleRate, rng, {
      start: spec.start,
      amp: noiseAmp,
      decay: 0.0032,
      attack: 0.0006,
      center: Math.min(4800, Math.max(900, spec.freq * 3.5)),
      q: 1.3,
    })
  }
}

interface OrganSpec {
  start?: number
  freq: number
  amp: number
  duration: number
  attack: number
  release: number
  vibratoHz?: number
  vibratoCents?: number
  tremoloHz?: number
  tremoloDepth?: number
  brightness?: number
}

const ORGAN_WEIGHTS = [1.0, 0.55, 0.34, 0.18, 0.09, 0.04] as const

/** Warm Victorian parlor harmonium / soft pipe organ tone. */
function addOrganTone(out: Float64Array, sampleRate: number, spec: OrganSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const count = Math.min(out.length - startSample, Math.round(spec.duration * sampleRate))
  if (count <= 2) {
    return
  }
  const total = count / sampleRate
  const bright = spec.brightness ?? 1.0
  const maxAllowed = Math.min(MAX_PARTIAL_FREQ, sampleRate * 0.45)

  const partials: PartialSpec[] = []
  let weightSum = 0
  for (let h = 1; h <= ORGAN_WEIGHTS.length; h++) {
    if (spec.freq * h > maxAllowed) {
      break
    }
    const w = ORGAN_WEIGHTS[h - 1]! * (h === 1 ? 1 : bright)
    weightSum += w
    partials.push({ ratio: h, amp: w, decayScale: 1, phase: h * 0.41 })
    if (h <= 3) {
      partials.push({
        ratio: h,
        amp: w * 0.35,
        decayScale: 1,
        detuneCents: 4.0,
        phase: h * 1.17 + 0.5,
      })
      weightSum += w * 0.35
    }
  }
  if (weightSum <= 0) {
    return
  }
  const norm = spec.amp / weightSum
  const vibHz = spec.vibratoHz ?? 4.2
  const vibDepth =
    spec.vibratoCents && vibHz > 0 ? (spec.freq * (2 ** (spec.vibratoCents / 1200) - 1)) / vibHz : 0
  const tremHz = spec.tremoloHz ?? 0
  const tremDepth = spec.tremoloDepth ?? 0

  for (const p of partials) {
    const detune = p.detuneCents ? 2 ** (p.detuneCents / 1200) : 1
    const f = spec.freq * p.ratio * detune
    const inc = (TWO_PI * f) / sampleRate
    let phase = p.phase ?? 0
    const amp = norm * p.amp
    for (let i = 0; i < count; i++) {
      const t = i / sampleRate
      let env = 1
      if (spec.attack > 0 && t < spec.attack) {
        env = smoothAttack(t, spec.attack)
      } else if (spec.release > 0 && t > total - spec.release) {
        env = smoothAttack(total - t, spec.release)
      }
      if (tremDepth !== 0) {
        env *= 1 + tremDepth * Math.sin(TWO_PI * tremHz * t)
      }
      const vib = vibDepth === 0 ? 0 : vibDepth * Math.sin(TWO_PI * vibHz * t + 0.3)
      out[startSample + i]! += amp * env * Math.sin(phase + vib)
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
  drop?: number
  dropTime?: number
  partials: readonly MembranePartial[]
}

function addMembrane(out: Float64Array, sampleRate: number, spec: MembraneSpec): void {
  const startSample = Math.max(0, Math.round((spec.start ?? 0) * sampleRate))
  if (startSample >= out.length) {
    return
  }
  const available = out.length - startSample
  const attack = Math.max(0.0004, spec.attack ?? 0.003)
  const drop = spec.drop ?? 1
  const dropTime = Math.max(0.0015, spec.dropTime ?? 0.03)

  for (const partial of spec.partials) {
    const freq = spec.freq * partial.ratio
    if (freq <= 0 || freq > sampleRate * 0.45) {
      continue
    }
    const decay = Math.max(0.003, spec.decay * (partial.decayScale ?? 1))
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
    attack: spec.attack ?? 0.0022,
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
      attack: 0.001,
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
  amp: number
  decay: number
  attack?: number
  center: number
  q?: number
  type?: FilterType
  flutter?: FlutterSpec
}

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
  decay?: number
  release: number
  f0: number
  f1: number
  q?: number
  mode?: 'puff' | 'swell'
  flutter?: FlutterSpec
}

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
  wetDb: number
  decay?: number
  damping?: number
  preDelay?: number
  size?: number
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
    damping: 7200,
    preDelay: 0.0015,
  },
  chamber: {
    delays: [0.0211, 0.0263, 0.0307, 0.0353],
    decay: 0.95,
    damping: 5500,
    preDelay: 0.0095,
  },
  hall: {
    delays: [0.0397, 0.0479, 0.0551, 0.0637],
    decay: 2.2,
    damping: 4400,
    preDelay: 0.016,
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
  const wetRms = Math.sqrt(wetSq / Math.max(1, n))
  if (wetRms > 1e-12) {
    for (let i = 0; i < n; i++) {
      wet[i]! /= wetRms
    }
  }
  return wet
}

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

/** C-major pentatonic per family/tier: simultaneous combo pops always stay consonant. */
const HIT_NOTES: readonly (readonly number[])[] = [
  [60, 62, 64, 67, 69], // 0 amber:   C4..A4 — warm honey-brass bell + celesta
  [67, 69, 72, 74, 76], // 1 teal:    G4..E5 — liquid-crystal goblet + droplet
  [64, 67, 69, 72, 74], // 2 violet:  E4..D5 — amethyst bowed glass + choir halo
  [55, 57, 60, 62, 64], // 3 crimson: G3..E4 — ruby wood/brass body + punchy sub
  [72, 74, 76, 79, 81], // 4 pearl:   C5..A5 — opalescent celesta + music-box FM
]

const AMBER_BELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.24, decayScale: 1.15, phase: 0.15 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.15, decayScale: 1.07, detuneCents: 3.1, phase: 1.1 },
  { ratio: 1.19, amp: 0.2, decayScale: 0.8, phase: 0.4 },
  { ratio: 1.5, amp: 0.18, decayScale: 0.65, phase: 0.25 },
  { ratio: 2.0, amp: 0.34, decayScale: 0.62, phase: 0.1 },
  { ratio: 2.51, amp: 0.13, decayScale: 0.44, phase: 0.55 },
  { ratio: 3.0, amp: 0.09, decayScale: 0.36, phase: 0.3 },
  { ratio: 4.02, amp: 0.05, decayScale: 0.26, phase: 0.7 },
]

const TEAL_CRYSTAL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.14, decayScale: 1.06, detuneCents: 4.2, phase: 1.2 },
  { ratio: 2.32, amp: 0.44, decayScale: 0.66, phase: 0.3 },
  { ratio: 4.25, amp: 0.2, decayScale: 0.42, phase: 0.6 },
  { ratio: 6.63, amp: 0.085, decayScale: 0.28, phase: 0.15 },
]

const VIOLET_BOWED_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.14, decayScale: 1.07, detuneCents: 3.8, phase: 1.1 },
  { ratio: 2.006, amp: 0.34, decayScale: 0.72, phase: 0.3 },
  { ratio: 3.01, amp: 0.17, decayScale: 0.5, phase: 0.6 },
  { ratio: 4.12, amp: 0.085, decayScale: 0.35, phase: 0.15 },
]

const CRIMSON_SHELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1.5, amp: 0.32, decayScale: 0.62, phase: 0.3 },
  { ratio: 2.01, amp: 0.26, decayScale: 0.5, phase: 0.55 },
  { ratio: 3.0, amp: 0.11, decayScale: 0.32, phase: 0.2 },
]

const PEARL_CHIME_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.08, decayScale: 1.14, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.13, decayScale: 1.06, detuneCents: 3.2, phase: 1 },
  { ratio: 2.004, amp: 0.38, decayScale: 0.68, phase: 0.3 },
  { ratio: 3.008, amp: 0.19, decayScale: 0.46, phase: 0.65 },
  { ratio: 4.015, amp: 0.1, decayScale: 0.32, phase: 0.1 },
  { ratio: 5.02, amp: 0.05, decayScale: 0.24, phase: 0.5 },
]

const WILD_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.13, decayScale: 1.08, detuneCents: 3.4, phase: 1.1 },
  { ratio: 2.32, amp: 0.25, decayScale: 0.68, phase: 0.35 },
  { ratio: 4.25, amp: 0.085, decayScale: 0.44, phase: 0.7 },
]

const STAR_GLASS_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.12, decayScale: 1.06, detuneCents: 2.8, phase: 1.2 },
  { ratio: 2.004, amp: 0.32, decayScale: 0.7, phase: 0.35 },
  { ratio: 3.01, amp: 0.15, decayScale: 0.48, phase: 0.7 },
  { ratio: 4.12, amp: 0.075, decayScale: 0.32, phase: 0.15 },
  { ratio: 5.43, amp: 0.032, decayScale: 0.24, phase: 0.55 },
]

const SHIMMER_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.004, amp: 0.24, decayScale: 0.68, phase: 0.3 },
  { ratio: 3.01, amp: 0.07, decayScale: 0.46, phase: 0.7 },
]

const TINKLE_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.02, amp: 0.18, decayScale: 0.55, phase: 0.3 },
  { ratio: 3.06, amp: 0.045, decayScale: 0.36, phase: 0.6 },
]

const CELESTA_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.09, decayScale: 1.15, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.12, decayScale: 1.06, detuneCents: 2.7, phase: 1 },
  { ratio: 2.004, amp: 0.32, decayScale: 0.7, phase: 0.3 },
  { ratio: 3.01, amp: 0.14, decayScale: 0.5, phase: 0.65 },
  { ratio: 4.12, amp: 0.1, decayScale: 0.34, phase: 0.15 },
  { ratio: 5.43, amp: 0.048, decayScale: 0.24, phase: 0.5 },
]

const DARK_BELL_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.34, decayScale: 1.18, phase: 0.15 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 1, amp: 0.13, decayScale: 1.06, detuneCents: 3.1, phase: 1.1 },
  { ratio: 1.5, amp: 0.18, decayScale: 0.74, phase: 0.3 },
  { ratio: 2.0, amp: 0.22, decayScale: 0.62, phase: 0.45 },
  { ratio: 2.76, amp: 0.075, decayScale: 0.42, phase: 0.7 },
]

const WARM_SOFT_PARTIALS: readonly PartialSpec[] = [
  { ratio: 0.5, amp: 0.1, decayScale: 1.08, phase: 0.2 },
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.0, amp: 0.15, decayScale: 0.6, phase: 0.3 },
  { ratio: 3.0, amp: 0.04, decayScale: 0.4, phase: 0.6 },
]

const DISTANT_CHIME_PARTIALS: readonly PartialSpec[] = [
  { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
  { ratio: 2.004, amp: 0.22, decayScale: 0.65, phase: 0.3 },
  { ratio: 2.76, amp: 0.06, decayScale: 0.44, phase: 0.6 },
  { ratio: 4.1, amp: 0.025, decayScale: 0.3, phase: 0.15 },
]

function tierPartials(partials: readonly PartialSpec[], upperScale: number): PartialSpec[] {
  return partials.map((p) => (p.ratio > 1.2 ? { ...p, amp: p.amp * upperScale } : p))
}

function hitPeakDbFor(raw: Float64Array, targetRmsDb: number, fadeOut: number): number {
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
  let peakDb = Math.min(-1.05, Math.max(-2.95, -2 + (targetRmsDb - rmsAtMinus2)))
  for (let iter = 0; iter < 3; iter++) {
    const copy = raw.slice()
    finalize(copy, SR, {
      peak: dbToGain(peakDb),
      fadeIn: HIT_FADE_IN,
      fadeOut,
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
    const next = Math.min(-1.05, Math.max(-2.95, peakDb + err))
    if (Math.abs(next - peakDb) < 1e-4) {
      break
    }
    peakDb = next
  }
  return peakDb
}

// ---------------------------------------------------------------------------
// Hit recipes (5 hues × 5 combo tiers)
// ---------------------------------------------------------------------------

function synthHit(color: number, tier: number): Float64Array {
  const dur = DUR.hitByTier[tier]!
  const out = makeBuffer(dur)
  const rng = mulberry32(seedFor(`hit_${color}_${tier}`))
  const note = HIT_NOTES[color]![tier]!
  const freq = midiToFreq(note)
  const t01 = tier / 4
  const upper = 0.78 + 0.72 * t01
  const baseDecay = 0.095 + 0.095 * t01

  // Shared tactile foundation: subtle glass-marble micro-clack + soft sub/air pop.
  const shellFreqs = [2580, 3040, 2760, 2320, 3360] as const
  const bodyFreqs = [920, 1080, 990, 810, 1180] as const
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.22 + 0.05 * t01,
    bodyFreq: bodyFreqs[color]!,
    shellFreq: shellFreqs[color]! + tier * 90,
    decayScale: 0.85,
    clickAmp: 0.055 + 0.015 * t01,
  })

  // Crisp upward liquid-glass bubble pop tuned per hue.
  const bubbleStart = [280, 380, 320, 240, 440][color]! * (1 + 0.14 * t01)
  const bubbleEnd = [640, 960, 780, 560, 1120][color]! * (1 + 0.18 * t01)
  addLiquidBubble(out, SR, {
    start: 0.001,
    fStart: bubbleStart,
    fEnd: bubbleEnd,
    chirpTime: 0.02 + 0.006 * t01,
    amp: 0.34 + 0.08 * t01,
    decay: 0.03 + 0.01 * t01,
    attack: 0.0014,
    harmonic2: 0.15 + 0.06 * t01,
    detuneCents: 4,
  })

  // Tier 4 secondary droplet bubble for a juicy, sparkling pop.
  if (tier >= 4) {
    addLiquidBubble(out, SR, {
      start: 0.026,
      fStart: bubbleStart * 1.35,
      fEnd: bubbleEnd * 1.5,
      chirpTime: 0.024,
      amp: 0.22,
      decay: 0.034,
      attack: 0.0016,
      harmonic2: 0.18,
    })
  }

  // Gentle soft sub thump anchors every pop without mud.
  addSubThump(out, SR, {
    start: 0,
    fStart: color === 3 ? 98 : 112 + color * 4,
    fEnd: color === 3 ? 48 : 58 + color * 3,
    dropTime: 0.028,
    amp: (color === 3 ? 0.42 : 0.22) + 0.08 * t01,
    decay: (color === 3 ? 0.072 : 0.044) + 0.026 * t01,
    attack: 0.0022,
    harmonic2: color === 3 ? 0.15 : 0.09,
  })

  // Hue-specific tuned bell / celesta / crystal core.
  if (color === 0) {
    // Amber: warm honey-brass bell + golden FM celesta.
    addChime(out, SR, {
      freq,
      amp: 0.78,
      decay: baseDecay * 1.05,
      attack: 0.0032 - 0.0005 * t01,
      partials: tierPartials(AMBER_BELL_PARTIALS, upper),
    })
    addFmBell(out, SR, {
      freq,
      amp: 0.28 + 0.14 * t01,
      decay: baseDecay * 0.9,
      modRatio: 2.0,
      modIndex: 0.9 + 0.6 * t01,
      modDecay: 0.032 + 0.02 * t01,
      chorusCents: 3.8,
      chorusAmp: 0.25,
    })
  } else if (color === 1) {
    // Teal: liquid-crystal goblet + bright aquamarine FM shimmer.
    addChime(out, SR, {
      freq,
      amp: 0.72,
      decay: baseDecay * 1.08,
      attack: 0.0022,
      partials: tierPartials(TEAL_CRYSTAL_PARTIALS, upper),
    })
    addFmBell(out, SR, {
      freq,
      amp: 0.3 + 0.16 * t01,
      decay: baseDecay * 0.95,
      modRatio: 2.756,
      modIndex: 1.1 + 0.75 * t01,
      modDecay: 0.028 + 0.02 * t01,
      chorusCents: 4.5,
      chorusAmp: 0.28,
    })
  } else if (color === 2) {
    // Violet: amethyst bowed glass + spectral choir halo.
    addBowedTone(out, SR, {
      freq,
      amp: 0.44,
      duration: dur,
      attack: 0.016 - 0.004 * t01,
      release: 0.075,
      decay: baseDecay * 1.18,
      partials: tierPartials(VIOLET_BOWED_PARTIALS, upper),
      vibratoHz: 4.7,
      vibratoCents: 6.5,
      vibratoPhase: 0.3,
      tremoloHz: 5.2,
      tremoloDepth: 0.06,
      tremoloPhase: 0.6,
    })
    addFormantVoice(out, SR, {
      freq,
      amp: 0.34 + 0.1 * t01,
      duration: dur,
      attack: 0.022 - 0.004 * t01,
      release: 0.08,
      decay: baseDecay * 1.25,
      formants: VOWEL_AH,
      brightness: 0.88 + 0.4 * t01,
      vibratoHz: 4.8,
      vibratoCents: 8,
      vibratoPhase: 0.9,
      maxHarmonic: 11,
    })
    addFmBell(out, SR, {
      freq,
      amp: 0.26 + 0.1 * t01,
      decay: baseDecay * 0.85,
      modRatio: 3.0,
      modIndex: 0.85 + 0.5 * t01,
      modDecay: 0.028,
      chorusCents: 3.6,
      chorusAmp: 0.22,
    })
  } else if (color === 3) {
    // Crimson: ruby marimba-bell body + singing octave ruby overtone.
    addWoodBody(out, SR, rng, {
      freq,
      amp: 0.66,
      decay: baseDecay * 0.72,
      attack: 0.0022,
      modes: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.01, amp: 0.28, decayScale: 0.58, phase: 0.25 },
        { ratio: 3.85, amp: 0.1, decayScale: 0.36, phase: 0.55 },
      ],
      knock: {
        center: 620 + 180 * t01,
        q: 0.9,
        amp: 0.06 + 0.03 * t01,
        decay: 0.0075,
      },
    })
    addChime(out, SR, {
      start: 0.002,
      freq: freq * 2,
      amp: 0.26 + 0.16 * t01,
      decay: baseDecay * 0.9,
      attack: 0.002,
      partials: CRIMSON_SHELL_PARTIALS,
    })
    addFmBell(out, SR, {
      freq: freq * 2,
      amp: 0.14 + 0.12 * t01,
      decay: baseDecay * 0.76,
      modRatio: 2.0,
      modIndex: 1.0 + 0.55 * t01,
      modDecay: 0.026,
      chorusCents: 3.2,
      chorusAmp: 0.22,
    })
  } else {
    // Pearl: opalescent celesta + music-box FM bell (gentle upper rolloff).
    addChime(out, SR, {
      freq,
      amp: 0.74,
      decay: baseDecay * 1.08,
      attack: 0.0024,
      partials: tierPartials(PEARL_CHIME_PARTIALS, Math.min(1.3, upper)),
    })
    addFmBell(out, SR, {
      freq,
      amp: 0.3 + 0.14 * t01,
      decay: baseDecay * 0.92,
      modRatio: 3.0,
      modIndex: 0.75 + 0.45 * t01,
      modDecay: 0.026 + 0.015 * t01,
      chorusCents: 3.4,
      chorusAmp: 0.26,
    })
  }

  // Combo tier harmonic escalation (same hue character, richer euphoria each tier).
  if (tier >= 1) {
    // Soft octave grace ping.
    addFmBell(out, SR, {
      start: 0.022,
      freq: Math.min(freq * 2, 4200),
      amp: 0.12 + 0.06 * t01,
      decay: baseDecay * 0.72,
      modRatio: color === 1 ? 2.756 : 2.0,
      modIndex: 0.8 + 0.4 * t01,
      modDecay: 0.025,
      chorusCents: 3.5,
      chorusAmp: 0.2,
    })
  }
  if (tier >= 2) {
    // Consonant fifth bloom + subtle airy sheen.
    addChime(out, SR, {
      start: 0.016,
      freq: freq * 1.5,
      amp: 0.18 + 0.06 * t01,
      decay: baseDecay * 0.88,
      attack: 0.003,
      partials: SHIMMER_PARTIALS,
    })
    addNoiseSwell(out, SR, rng, {
      start: 0.004,
      duration: dur * 0.78,
      amp: 0.012 + 0.016 * t01,
      attack: 0.016,
      release: dur * 0.45,
      center: Math.min(6200, 3200 + color * 450 + tier * 350),
      q: 1.0,
      flutter: { hz: 5.8, depth: 0.15, phase: color * 0.5 },
    })
  }
  if (tier >= 3) {
    // Euphoric pentatonic color tone (major 9th / 10th) + gentle rising sparkle.
    const ninth = midiToFreq(note + 14)
    addChime(out, SR, {
      start: 0.044,
      freq: Math.min(ninth, 4400),
      amp: 0.16 + 0.05 * t01,
      decay: baseDecay * 0.86,
      attack: 0.003,
      partials: CELESTA_PARTIALS,
    })
    addChime(out, SR, {
      start: 0.032,
      freq: Math.min(freq * 2, 4200),
      amp: 0.15,
      decay: baseDecay * 0.9,
      attack: 0.0028,
      partials: STAR_GLASS_PARTIALS,
    })
  }
  if (tier >= 4) {
    // Near-magical full stack: ethereal choir halo + diamond tinkle dust.
    addFormantVoice(out, SR, {
      start: 0.01,
      freq: color === 4 ? freq * 0.5 : freq,
      amp: 0.16,
      duration: dur - 0.02,
      attack: 0.045,
      release: 0.18,
      formants: color === 3 ? VOWEL_OH : VOWEL_AH,
      brightness: 1.05,
      vibratoHz: 4.9,
      vibratoCents: 6,
      maxHarmonic: 10,
    })
    const tinkles = [
      { start: 0.075, freq: Math.min(midiToFreq(note + 19), 5200), amp: 0.11, decay: 0.14 },
      { start: 0.118, freq: Math.min(midiToFreq(note + 24), 5600), amp: 0.085, decay: 0.125 },
      { start: 0.162, freq: Math.min(midiToFreq(note + 28), 6000), amp: 0.06, decay: 0.11 },
    ]
    for (const tk of tinkles) {
      addChime(out, SR, {
        start: tk.start,
        freq: tk.freq,
        amp: tk.amp,
        decay: tk.decay,
        attack: 0.0022,
        partials: TINKLE_PARTIALS,
      })
    }
  }

  // Tiny air transient for crisp tactile bite.
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.018 + 0.01 * t01,
    decay: 0.0042,
    attack: 0.001,
    center: color === 3 ? 1100 : 3200 + color * 450,
    q: 1.25,
  })

  if (color !== 3) {
    applyHighPass(out, SR, 30)
  }
  applySaturation(
    out,
    color === 0 || color === 3 ? 1.32 : 1.12,
    color === 0 || color === 3 ? 0.28 : 0.14,
  )

  if (tier <= 1) {
    addReverb(out, SR, {
      preset: 'table',
      wetDb: -15.5 + 1.8 * t01,
      decay: 0.34 + 0.12 * t01,
      damping: color === 3 ? 5200 : 7200,
    })
  } else {
    addReverb(out, SR, {
      preset: 'chamber',
      wetDb: -14.8 + 2.4 * t01,
      decay: 0.58 + 0.32 * t01,
      preDelay: 0.006 + 0.003 * t01,
      damping: color === 3 ? 5000 : 6600,
      size: 0.72 + 0.24 * t01,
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

  // Tactile prismatic release pop + soft sub bloom.
  addLiquidBubble(out, SR, {
    start: 0,
    fStart: 360,
    fEnd: 980,
    chirpTime: 0.028,
    amp: 0.28,
    decay: 0.044,
    harmonic2: 0.2,
  })
  addSubThump(out, SR, {
    start: 0,
    fStart: 120,
    fEnd: 58,
    dropTime: 0.036,
    amp: 0.24,
    decay: 0.09,
    harmonic2: 0.1,
  })

  // Prismatic ascending Cmaj9 sparkle arpeggio: C5 E5 G5 B5 D6 E6 G6 C7.
  const notes = [
    { midi: 72, start: 0.0, amp: 0.36, decay: 0.24 },
    { midi: 76, start: 0.038, amp: 0.4, decay: 0.23 },
    { midi: 79, start: 0.076, amp: 0.42, decay: 0.22 },
    { midi: 83, start: 0.114, amp: 0.4, decay: 0.21 },
    { midi: 86, start: 0.154, amp: 0.38, decay: 0.2 },
    { midi: 88, start: 0.194, amp: 0.36, decay: 0.19 },
    { midi: 91, start: 0.236, amp: 0.32, decay: 0.175 },
    { midi: 96, start: 0.282, amp: 0.26, decay: 0.16 },
  ]
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i]!
    const f = midiToFreq(n.midi)
    addChime(out, SR, {
      start: n.start,
      freq: f,
      amp: n.amp,
      decay: n.decay,
      attack: 0.0028,
      partials: WILD_GLASS_PARTIALS,
    })
    addFmBell(out, SR, {
      start: n.start,
      freq: f,
      amp: n.amp * 0.35,
      decay: n.decay * 0.88,
      modRatio: 2.756,
      modIndex: 1.2 + i * 0.08,
      modDecay: 0.035,
      chorusCents: 4.2,
      chorusAmp: 0.26,
    })
    // Staggered soft fifth shimmer.
    addChime(out, SR, {
      start: n.start + 0.02,
      freq: Math.min(f * 1.5, 6200),
      amp: n.amp * 0.14,
      decay: n.decay * 0.78,
      attack: 0.0035,
      partials: SHIMMER_PARTIALS,
    })
  }

  // High twinkling dust tail.
  const dust = [
    { start: 0.36, midi: 96, amp: 0.11, decay: 0.13 },
    { start: 0.42, midi: 100, amp: 0.085, decay: 0.12 },
    { start: 0.49, midi: 103, amp: 0.065, decay: 0.11 },
  ]
  for (const d of dust) {
    addChime(out, SR, {
      start: d.start,
      freq: midiToFreq(d.midi),
      amp: d.amp,
      decay: d.decay,
      attack: 0.0025,
      partials: TINKLE_PARTIALS,
    })
  }

  // Delicate choir halo + velvety rising whoosh.
  addFormantVoice(out, SR, {
    freq: midiToFreq(72),
    amp: 0.055,
    duration: 0.58,
    attack: 0.12,
    release: 0.3,
    formants: VOWEL_AH,
    brightness: 1.2,
    vibratoHz: 4.9,
    vibratoCents: 5,
    maxHarmonic: 10,
  })
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.62,
    amp: 0.12,
    attack: 0.11,
    release: 0.32,
    f0: 480,
    f1: 5600,
    q: 1.45,
    mode: 'swell',
  })
  addNoiseSwell(out, SR, rng, {
    start: 0.04,
    duration: 0.55,
    amp: 0.025,
    attack: 0.14,
    release: 0.28,
    center: 5800,
    q: 0.9,
    flutter: { hz: 6.8, depth: 0.18, phase: 0.3 },
  })
  applyHighPass(out, SR, 25)
  applySaturation(out, 1.15, 0.18)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -10.8,
    decay: 1.0,
    preDelay: 0.01,
    damping: 6400,
  })
  return out
}

function synthCrack(): Float64Array {
  const out = makeBuffer(DUR.crack)
  const rng = mulberry32(seedFor('crack'))

  // Crisp non-harsh two-stage glass fracture.
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.52,
    bodyFreq: 980,
    shellFreq: 2950,
    decayScale: 1.25,
    clickAmp: 0.12,
  })
  addMarbleClack(out, SR, rng, {
    start: 0.018,
    amp: 0.34,
    bodyFreq: 1120,
    shellFreq: 3420,
    decayScale: 0.95,
    clickAmp: 0.08,
  })
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.13,
    decay: 0.016,
    attack: 0.001,
    center: 2800,
    q: 1.2,
  })
  addBandNoise(out, SR, rng, {
    start: 0.004,
    amp: 0.065,
    decay: 0.012,
    attack: 0.001,
    center: 5200,
    q: 1.5,
  })

  // Dainty glass shard tinkles (gently rolled off above ~7 kHz).
  const shards = [
    { start: 0.036, midi: 96, amp: 0.2, decay: 0.068 },
    { start: 0.068, midi: 100, amp: 0.16, decay: 0.06 },
    { start: 0.106, midi: 93, amp: 0.17, decay: 0.07 },
    { start: 0.148, midi: 98, amp: 0.12, decay: 0.058 },
    { start: 0.195, midi: 103, amp: 0.09, decay: 0.055 },
  ]
  for (const s of shards) {
    addChime(out, SR, {
      start: s.start,
      freq: midiToFreq(s.midi),
      amp: s.amp,
      decay: s.decay,
      attack: 0.002,
      partials: TINKLE_PARTIALS,
    })
  }

  // Gratifying warm-mystical release chime: G5 -> C6 -> E6.
  const releaseNotes = [
    { midi: 79, start: 0.02, amp: 0.26, decay: 0.22 },
    { midi: 84, start: 0.062, amp: 0.34, decay: 0.24 },
    { midi: 88, start: 0.108, amp: 0.3, decay: 0.24 },
  ]
  for (const n of releaseNotes) {
    const f = midiToFreq(n.midi)
    addChime(out, SR, {
      start: n.start,
      freq: f,
      amp: n.amp,
      decay: n.decay,
      attack: 0.003,
      partials: CELESTA_PARTIALS,
    })
    addFmBell(out, SR, {
      start: n.start,
      freq: f,
      amp: n.amp * 0.35,
      decay: n.decay * 0.85,
      modRatio: 2.0,
      modIndex: 0.9,
      modDecay: 0.028,
      chorusCents: 3.5,
      chorusAmp: 0.22,
    })
  }

  // Faint warm sub nudge + soft airy exhale.
  addSubThump(out, SR, {
    start: 0.002,
    fStart: 108,
    fEnd: 56,
    dropTime: 0.03,
    amp: 0.2,
    decay: 0.065,
    harmonic2: 0.1,
  })
  addWhoosh(out, SR, rng, {
    start: 0.02,
    duration: 0.36,
    amp: 0.055,
    attack: 0.035,
    decay: 0.12,
    release: 0.14,
    f0: 3600,
    f1: 1100,
    q: 1.25,
    mode: 'puff',
  })
  applyHighPass(out, SR, 25)
  applySaturation(out, 1.12, 0.14)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.4,
    decay: 0.78,
    preDelay: 0.007,
    damping: 6500,
  })
  return out
}

function synthManifest(): Float64Array {
  const out = makeBuffer(DUR.manifest)
  const rng = mulberry32(seedFor('manifest'))

  // 0.00s: deep velvet sub bloom + bronze C3 gong + tactile crystal strike.
  addSubThump(out, SR, {
    start: 0,
    fStart: 88,
    fEnd: 42,
    dropTime: 0.055,
    amp: 0.44,
    decay: 0.34,
    attack: 0.008,
    harmonic2: 0.14,
  })
  const gongPartials: readonly PartialSpec[] = [
    { ratio: 0.5, amp: 0.28, decayScale: 1.18, phase: 0.15 },
    { ratio: 0.75, amp: 0.12, decayScale: 1.05, phase: 0.6 },
    { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
    { ratio: 1, amp: 0.16, decayScale: 1.12, detuneCents: 3.4, phase: 1.1 },
    { ratio: 1.5, amp: 0.26, decayScale: 0.82, phase: 0.3 },
    { ratio: 2.0, amp: 0.2, decayScale: 0.68, phase: 0.5 },
    { ratio: 2.38, amp: 0.08, decayScale: 0.5, phase: 0.8 },
    { ratio: 2.76, amp: 0.06, decayScale: 0.42, phase: 0.2 },
    { ratio: 3.5, amp: 0.03, decayScale: 0.32, phase: 0.55 },
  ]
  addChime(out, SR, {
    freq: midiToFreq(48),
    amp: 0.72,
    decay: 0.58,
    attack: 0.005,
    partials: gongPartials,
  })
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.26,
    bodyFreq: 960,
    shellFreq: 2800,
    decayScale: 1.1,
    clickAmp: 0.06,
  })

  // 0.03–0.65s: rising dual spectral whoosh sweep + lush gothic choir swell.
  addWhoosh(out, SR, rng, {
    start: 0.03,
    duration: 0.82,
    amp: 0.095,
    attack: 0.26,
    release: 0.36,
    f0: 300,
    f1: 3200,
    q: 1.25,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0.06,
    duration: 0.78,
    amp: 0.06,
    attack: 0.28,
    release: 0.32,
    f0: 950,
    f1: 4800,
    q: 1.6,
    mode: 'swell',
    flutter: { hz: 5.4, depth: 0.14, phase: 0.2 },
  })
  const choir = [
    { midi: 48, amp: 0.1, vowel: VOWEL_OH },
    { midi: 55, amp: 0.09, vowel: VOWEL_OH },
    { midi: 60, amp: 0.09, vowel: VOWEL_AH },
    { midi: 64, amp: 0.08, vowel: VOWEL_AH },
    { midi: 67, amp: 0.072, vowel: VOWEL_AH },
    { midi: 71, amp: 0.052, vowel: VOWEL_AH },
    { midi: 74, amp: 0.05, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < choir.length; i++) {
    const v = choir[i]!
    addFormantVoice(out, SR, {
      start: 0.03,
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.manifest - 0.04,
      attack: 0.24,
      release: 0.56,
      formants: v.vowel,
      brightness: 1.04,
      vibratoHz: 4.35 + i * 0.12,
      vibratoCents: 6,
      vibratoPhase: i * 0.85,
      maxHarmonic: 12,
      phase: i * 0.65,
    })
  }

  // 0.08–0.85s: luminous bell cluster (C5 E5 G5) + ascending harp/celesta sparkle sweep.
  const cluster = [
    { midi: 72, start: 0.08, amp: 0.28, decay: 0.56 },
    { midi: 76, start: 0.105, amp: 0.24, decay: 0.52 },
    { midi: 79, start: 0.13, amp: 0.26, decay: 0.54 },
  ]
  for (const c of cluster) {
    addChime(out, SR, {
      start: c.start,
      freq: midiToFreq(c.midi),
      amp: c.amp,
      decay: c.decay,
      attack: 0.004,
      partials: AMBER_BELL_PARTIALS,
    })
  }
  const sweep = [72, 76, 79, 83, 84, 86, 88, 91, 96]
  for (let i = 0; i < sweep.length; i++) {
    const u = i / (sweep.length - 1)
    const f = midiToFreq(sweep[i]!)
    addHarpPluck(out, SR, rng, {
      start: 0.12 + i * 0.056,
      freq: f,
      amp: 0.18 + 0.05 * u,
      decay: 0.36 - 0.015 * i,
      harmonics: 8,
      brightness: 0.9,
      pluckNoise: 0.012,
    })
    addFmBell(out, SR, {
      start: 0.14 + i * 0.058,
      freq: f,
      amp: 0.13 + 0.06 * u,
      decay: 0.28 - 0.01 * i,
      modRatio: 2.756,
      modIndex: 1.0,
      modDecay: 0.035,
      chorusCents: 3.6,
      chorusAmp: 0.22,
    })
  }

  addNoiseSwell(out, SR, rng, {
    start: 0.14,
    duration: 0.96,
    amp: 0.036,
    attack: 0.28,
    release: 0.44,
    center: 4200,
    q: 0.85,
    flutter: { hz: 4.3, depth: 0.14, phase: 0.2 },
  })
  applySaturation(out, 1.24, 0.26)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -10.2,
    decay: 2.2,
    preDelay: 0.016,
    damping: 5000,
  })
  return out
}

function synthMiss(): Float64Array {
  const out = makeBuffer(DUR.miss)
  const rng = mulberry32(seedFor('miss'))

  // Soft downward liquid bubble plip.
  addLiquidBubble(out, SR, {
    start: 0,
    fStart: 480,
    fEnd: 210,
    chirpTime: 0.038,
    amp: 0.42,
    decay: 0.048,
    attack: 0.0022,
    harmonic2: 0.12,
  })
  // Soft wooden table thud + gentle low membrane.
  addWoodBody(out, SR, rng, {
    start: 0.002,
    freq: 220,
    amp: 0.62,
    decay: 0.036,
    attack: 0.0028,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1.48, amp: 0.3, decayScale: 0.52, phase: 0.3 },
      { ratio: 2.12, amp: 0.12, decayScale: 0.34, phase: 0.6 },
    ],
    knock: {
      center: 620,
      q: 0.85,
      amp: 0.075,
      decay: 0.014,
    },
  })
  addSubThump(out, SR, {
    start: 0,
    fStart: 95,
    fEnd: 62,
    dropTime: 0.025,
    amp: 0.34,
    decay: 0.05,
    attack: 0.003,
    harmonic2: 0.08,
  })
  // Tiny muted glass clink (quiet and never annoying).
  addChime(out, SR, {
    start: 0.014,
    freq: midiToFreq(76),
    amp: 0.14,
    decay: 0.032,
    attack: 0.0022,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.32, amp: 0.16, decayScale: 0.48, phase: 0.3 },
    ],
  })
  applySaturation(out, 1.28, 0.24)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -16.2,
    decay: 0.24,
    damping: 4200,
  })
  return out
}

function synthDrain(): Float64Array {
  const out = makeBuffer(DUR.drain)
  const rng = mulberry32(seedFor('drain'))

  // Hollow basin inhale as the track-end seal opens.
  addWhoosh(out, SR, rng, {
    start: 0.004,
    duration: 0.4,
    amp: 0.17,
    attack: 0.03,
    decay: 0.11,
    release: 0.15,
    f0: 1500,
    f1: 190,
    q: 1.15,
    mode: 'puff',
    flutter: { hz: 8.4, depth: 0.2, phase: 0.3 },
  })
  addSubThump(out, SR, {
    start: 0.008,
    fStart: 88,
    fEnd: 44,
    dropTime: 0.16,
    amp: 0.42,
    decay: 0.2,
    attack: 0.008,
    harmonic2: 0.14,
  })

  // Four descending liquid gulp-plops, each lower and slightly deeper.
  const plops = [
    { at: 0.018, f0: 460, f1: 210, amp: 0.4, decay: 0.055 },
    { at: 0.102, f0: 390, f1: 175, amp: 0.36, decay: 0.064 },
    { at: 0.186, f0: 320, f1: 140, amp: 0.32, decay: 0.074 },
    { at: 0.266, f0: 250, f1: 108, amp: 0.27, decay: 0.088 },
  ]
  for (const p of plops) {
    addLiquidBubble(out, SR, {
      start: p.at,
      fStart: p.f0,
      fEnd: p.f1,
      chirpTime: 0.05,
      amp: p.amp,
      decay: p.decay,
      attack: 0.0024,
      harmonic2: 0.13,
    })
  }

  // Porcelain/brass lip knocks as pearls pass the basin collar.
  addMarbleClack(out, SR, rng, {
    start: 0.02,
    amp: 0.16,
    bodyFreq: 760,
    shellFreq: 2360,
    decayScale: 0.85,
    clickAmp: 0.035,
  })
  addMarbleClack(out, SR, rng, {
    start: 0.188,
    amp: 0.1,
    bodyFreq: 640,
    shellFreq: 2040,
    decayScale: 0.95,
    clickAmp: 0.022,
  })
  // Eerie low glint as the well closes.
  addChime(out, SR, {
    start: 0.3,
    freq: midiToFreq(52),
    amp: 0.16,
    decay: 0.17,
    attack: 0.008,
    partials: [
      { ratio: 0.5, amp: 0.22, decayScale: 1.1, phase: 0.2 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.01, amp: 0.16, decayScale: 0.48, phase: 0.4 },
      { ratio: 2.74, amp: 0.06, decayScale: 0.3, phase: 0.6 },
    ],
  })

  applyHighPass(out, SR, 32)
  applySaturation(out, 1.22, 0.2)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -13.0,
    decay: 0.36,
    damping: 5200,
  })
  return out
}

function synthCandle(): Float64Array {
  const out = makeBuffer(DUR.candle)
  const rng = mulberry32(seedFor('candle'))

  // Distinct soft sad parlor-clock tick (0.012s) and gentler tock (0.34s).
  addWoodBody(out, SR, rng, {
    start: 0.012,
    freq: 1080,
    amp: 0.42,
    decay: 0.014,
    attack: 0.0014,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.3, amp: 0.22, decayScale: 0.5, phase: 0.3 },
    ],
    knock: {
      center: 2050,
      q: 1.4,
      amp: 0.07,
      decay: 0.004,
    },
  })
  addWoodBody(out, SR, rng, {
    start: 0.34,
    freq: 760,
    amp: 0.28,
    decay: 0.016,
    attack: 0.0016,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.2, amp: 0.2, decayScale: 0.5, phase: 0.3 },
    ],
    knock: {
      center: 1450,
      q: 1.3,
      amp: 0.048,
      decay: 0.0045,
    },
  })

  // Breathy candle-snuff puff in two warm fluttered sweeps (never harsh).
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.48,
    amp: 0.2,
    attack: 0.045,
    decay: 0.13,
    release: 0.14,
    f0: 1600,
    f1: 240,
    q: 1.1,
    mode: 'puff',
    flutter: { hz: 10.2, depth: 0.16, phase: 0.3 },
  })
  addWhoosh(out, SR, rng, {
    start: 0.008,
    duration: 0.38,
    amp: 0.1,
    attack: 0.035,
    decay: 0.095,
    release: 0.11,
    f0: 3600,
    f1: 950,
    q: 1.25,
    mode: 'puff',
    flutter: { hz: 13.4, depth: 0.18, phase: 0.8 },
  })

  // Six subtle dying-wick ember sizzles.
  for (let i = 0; i < 6; i++) {
    addBandNoise(out, SR, rng, {
      start: 0.06 + i * 0.048 + rng() * 0.018,
      amp: 0.02 + 0.016 * rng(),
      decay: 0.0045 + 0.005 * rng(),
      attack: 0.0008,
      center: 2800 + 2400 * rng(),
      q: 1.3,
    })
  }

  // Mournful low brassy gong/bell: A2 hum + A3 dark cast-bell + faint C4 shadow + hushed "oh" sigh.
  addChime(out, SR, {
    start: 0.045,
    freq: midiToFreq(57),
    amp: 0.62,
    decay: 0.32,
    attack: 0.0055,
    partials: [
      { ratio: 0.5, amp: 0.28, decayScale: 1.18, phase: 0.2 },
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 1, amp: 0.12, decayScale: 1.06, detuneCents: 2.9, phase: 1.1 },
      { ratio: 1.19, amp: 0.09, decayScale: 0.82, phase: 0.4 },
      { ratio: 1.5, amp: 0.14, decayScale: 0.64, phase: 0.5 },
      { ratio: 2.0, amp: 0.18, decayScale: 0.52, phase: 0.2 },
      { ratio: 2.76, amp: 0.055, decayScale: 0.34, phase: 0.6 },
    ],
  })
  addChime(out, SR, {
    start: 0.062,
    freq: midiToFreq(60),
    amp: 0.15,
    decay: 0.26,
    attack: 0.007,
    partials: WARM_SOFT_PARTIALS,
  })
  addFormantVoice(out, SR, {
    start: 0.055,
    freq: midiToFreq(57),
    amp: 0.14,
    duration: 0.66,
    attack: 0.09,
    release: 0.26,
    decay: 0.42,
    formants: VOWEL_OH,
    brightness: 0.62,
    vibratoHz: 4.1,
    vibratoCents: 4.5,
    maxHarmonic: 10,
  })

  applySaturation(out, 1.18, 0.2)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.5,
    decay: 1.05,
    preDelay: 0.01,
    damping: 5800,
  })
  return out
}

function synthWin(): Float64Array {
  const out = makeBuffer(DUR.win)
  const rng = mulberry32(seedFor('win'))

  // 0.00–0.62s: sweeping Victorian harp run (C4..E6).
  const harpMidi = [60, 64, 67, 71, 72, 74, 76, 79, 83, 84, 88]
  for (let i = 0; i < harpMidi.length; i++) {
    const start = i * 0.055
    addHarpPluck(out, SR, rng, {
      start,
      freq: midiToFreq(harpMidi[i]!),
      amp: 0.28 + 0.012 * i,
      decay: 0.85 - i * 0.025,
      harmonics: 9,
      brightness: 0.92,
      pluckNoise: 0.018,
    })
  }

  // 0.15–2.35s: warm choir pad + soft parlor organ/bowed sub anchor (C2 G2).
  addOrganTone(out, SR, {
    start: 0.15,
    freq: midiToFreq(36),
    amp: 0.14,
    duration: DUR.win - 0.18,
    attack: 0.5,
    release: 0.9,
    brightness: 0.72,
    vibratoHz: 3.9,
    vibratoCents: 3.5,
  })
  addBowedTone(out, SR, {
    start: 0.15,
    freq: midiToFreq(43),
    amp: 0.1,
    duration: DUR.win - 0.18,
    attack: 0.52,
    release: 0.92,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0.4 },
      { ratio: 2, amp: 0.18, decayScale: 1, phase: 0.7 },
    ],
    tremoloHz: 0.2,
    tremoloDepth: 0.07,
  })

  const pad = [
    { midi: 48, amp: 0.095, vowel: VOWEL_OH },
    { midi: 55, amp: 0.082, vowel: VOWEL_OH },
    { midi: 60, amp: 0.074, vowel: VOWEL_AH },
    { midi: 62, amp: 0.052, vowel: VOWEL_AH },
    { midi: 64, amp: 0.066, vowel: VOWEL_AH },
    { midi: 67, amp: 0.048, vowel: VOWEL_AH },
    { midi: 71, amp: 0.032, vowel: VOWEL_AH },
    { midi: 72, amp: 0.03, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < pad.length; i++) {
    const v = pad[i]!
    addFormantVoice(out, SR, {
      start: 0.15,
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.win - 0.18,
      attack: 0.58,
      release: 0.95,
      formants: v.vowel,
      brightness: 0.9,
      vibratoHz: 4.3 + i * 0.11,
      vibratoCents: 6,
      vibratoPhase: i * 0.8,
      tremoloHz: 0.18 + i * 0.025,
      tremoloDepth: 0.05,
      maxHarmonic: 10,
      phase: i * 0.65,
    })
  }

  // 0.48–1.05s: resonant bells + celesta cadence (G5 -> A5 -> B5 -> Cmaj9 chord).
  const lead = [
    { midi: 79, start: 0.48, amp: 0.34, decay: 0.48 },
    { midi: 81, start: 0.64, amp: 0.36, decay: 0.48 },
    { midi: 83, start: 0.8, amp: 0.38, decay: 0.46 },
  ]
  for (const n of lead) {
    addChime(out, SR, {
      start: n.start,
      freq: midiToFreq(n.midi),
      amp: n.amp,
      decay: n.decay,
      attack: 0.004,
      partials: CELESTA_PARTIALS,
    })
  }
  const resolveChord = [
    { midi: 72, amp: 0.24, decay: 0.78 },
    { midi: 76, amp: 0.19, decay: 0.74 },
    { midi: 79, amp: 0.22, decay: 0.76 },
    { midi: 84, amp: 0.2, decay: 0.72 },
    { midi: 86, amp: 0.12, decay: 0.68 },
  ]
  for (const n of resolveChord) {
    addChime(out, SR, {
      start: 0.95,
      freq: midiToFreq(n.midi),
      amp: n.amp,
      decay: n.decay,
      attack: 0.0045,
      partials: AMBER_BELL_PARTIALS,
    })
  }

  // 1.15–1.65s: delicate crystal sparkle tail floating into hall reverb.
  const sparkles = [
    { start: 1.15, midi: 88, amp: 0.13, decay: 0.5 },
    { start: 1.29, midi: 91, amp: 0.11, decay: 0.46 },
    { start: 1.44, midi: 95, amp: 0.095, decay: 0.42 },
    { start: 1.6, midi: 96, amp: 0.085, decay: 0.4 },
  ]
  for (const s of sparkles) {
    addFmBell(out, SR, {
      start: s.start,
      freq: midiToFreq(s.midi),
      amp: s.amp,
      decay: s.decay,
      modRatio: 2.0,
      modIndex: 0.75,
      modDecay: 0.04,
      chorusCents: 3.5,
      chorusAmp: 0.25,
    })
  }

  addNoiseSwell(out, SR, rng, {
    start: 0.2,
    duration: 1.9,
    amp: 0.03,
    attack: 0.6,
    release: 0.85,
    center: 4100,
    q: 0.85,
    flutter: { hz: 4.5, depth: 0.12, phase: 0.2 },
  })
  applySaturation(out, 1.22, 0.22)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -9.5,
    decay: 2.5,
    preDelay: 0.018,
    damping: 5200,
  })
  return out
}

function synthLose(): Float64Array {
  const out = makeBuffer(DUR.lose)
  const rng = mulberry32(seedFor('lose'))

  // 0.00–2.05s: warm low parlor organ (C2 G2) + dark C-minor choir.
  addOrganTone(out, SR, {
    freq: midiToFreq(36),
    amp: 0.22,
    duration: DUR.lose,
    attack: 0.26,
    release: 0.85,
    brightness: 0.68,
    vibratoHz: 3.8,
    vibratoCents: 4,
    tremoloHz: 0.2,
    tremoloDepth: 0.06,
  })
  addOrganTone(out, SR, {
    freq: midiToFreq(43),
    amp: 0.13,
    duration: DUR.lose,
    attack: 0.3,
    release: 0.88,
    brightness: 0.62,
    vibratoHz: 4.0,
    vibratoCents: 3.5,
  })

  const pad = [
    { midi: 48, amp: 0.09, vowel: VOWEL_OH },
    { midi: 51, amp: 0.08, vowel: VOWEL_OH },
    { midi: 55, amp: 0.072, vowel: VOWEL_OH },
    { midi: 60, amp: 0.048, vowel: VOWEL_OO },
  ]
  for (let i = 0; i < pad.length; i++) {
    const v = pad[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.lose,
      attack: 0.28,
      release: 0.86,
      formants: v.vowel,
      brightness: 0.56,
      vibratoHz: 4.0 + i * 0.11,
      vibratoCents: 5,
      vibratoPhase: i * 0.9,
      maxHarmonic: 10,
      phase: i * 0.7,
    })
  }

  // 0.02–1.02s: falling "veil" tones (G4 -> F4 -> Eb4 -> D4 -> C4).
  const veil = [
    { midi: 67, start: 0.02, amp: 0.38, decay: 0.42 },
    { midi: 65, start: 0.22, amp: 0.36, decay: 0.42 },
    { midi: 63, start: 0.42, amp: 0.4, decay: 0.46 },
    { midi: 62, start: 0.62, amp: 0.38, decay: 0.44 },
    { midi: 60, start: 0.8, amp: 0.42, decay: 0.5 },
  ]
  for (const note of veil) {
    const f = midiToFreq(note.midi)
    addChime(out, SR, {
      start: note.start,
      freq: f,
      amp: note.amp,
      decay: note.decay,
      attack: 0.008,
      partials: DARK_BELL_PARTIALS,
    })
    addBowedTone(out, SR, {
      start: note.start,
      freq: f,
      amp: note.amp * 0.28,
      duration: 0.42,
      attack: 0.05,
      release: 0.24,
      partials: VIOLET_BOWED_PARTIALS.slice(0, 3),
      vibratoHz: 4.1,
      vibratoCents: 6,
    })
  }

  // 0.92s: soft low resonant gong (C3) + gentle C2 sub bloom + hushed Eb4 shadow.
  addChime(out, SR, {
    start: 0.92,
    freq: midiToFreq(48),
    amp: 0.64,
    decay: 0.68,
    attack: 0.008,
    partials: DARK_BELL_PARTIALS,
  })
  addSubThump(out, SR, {
    start: 0.92,
    fStart: 86,
    fEnd: 46,
    dropTime: 0.06,
    amp: 0.4,
    decay: 0.42,
    attack: 0.012,
    harmonic2: 0.12,
  })
  addChime(out, SR, {
    start: 0.955,
    freq: midiToFreq(63),
    amp: 0.13,
    decay: 0.48,
    attack: 0.009,
    partials: WARM_SOFT_PARTIALS,
  })

  // Hushed falling air veil whoosh.
  addWhoosh(out, SR, rng, {
    start: 0.04,
    duration: 1.65,
    amp: 0.048,
    attack: 0.48,
    release: 0.72,
    f0: 680,
    f1: 170,
    q: 1.0,
    mode: 'swell',
  })
  applySaturation(out, 1.28, 0.28)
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
  const dur = DUR.star[index]!
  const out = makeBuffer(dur)
  const rng = mulberry32(seedFor(`star_${index + 1}`))
  const configs = [
    { notes: [84], starts: [0], decays: [0.22], cores: [72], amp: 0.85 },
    { notes: [84, 88], starts: [0, 0.048], decays: [0.22, 0.24], cores: [76], amp: 0.78 },
    {
      notes: [88, 91, 96],
      starts: [0, 0.042, 0.084],
      decays: [0.22, 0.24, 0.28],
      cores: [72, 79],
      amp: 0.72,
    },
  ] as const
  const cfg = configs[index]!

  for (let i = 0; i < cfg.notes.length; i++) {
    const f = midiToFreq(cfg.notes[i]!)
    addChime(out, SR, {
      start: cfg.starts[i]!,
      freq: f,
      amp: cfg.amp,
      decay: cfg.decays[i]!,
      attack: 0.0026 - 0.0003 * index,
      partials: STAR_GLASS_PARTIALS,
    })
    addFmBell(out, SR, {
      start: cfg.starts[i]!,
      freq: f,
      amp: cfg.amp * 0.34,
      decay: cfg.decays[i]! * 0.88,
      modRatio: 2.0,
      modIndex: 0.85 + 0.2 * index,
      modDecay: 0.032,
      chorusCents: 3.4,
      chorusAmp: 0.24,
    })
  }
  for (const core of cfg.cores) {
    addChime(out, SR, {
      freq: midiToFreq(core),
      amp: 0.2,
      decay: 0.24 + 0.04 * index,
      attack: 0.004,
      partials: WARM_SOFT_PARTIALS,
    })
  }
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.14 + 0.03 * index,
    bodyFreq: 1120,
    shellFreq: 3250 + index * 200,
    decayScale: 0.7,
    clickAmp: 0.04,
  })

  if (index === 1) {
    addChime(out, SR, {
      start: 0.15,
      freq: midiToFreq(96),
      amp: 0.075,
      decay: 0.12,
      attack: 0.0024,
      partials: TINKLE_PARTIALS,
    })
  } else if (index === 2) {
    const sparkles = [
      { start: 0.16, midi: 100, amp: 0.1, decay: 0.16 },
      { start: 0.23, midi: 103, amp: 0.078, decay: 0.14 },
      { start: 0.31, midi: 100, amp: 0.048, decay: 0.12 },
    ]
    for (const s of sparkles) {
      addChime(out, SR, {
        start: s.start,
        freq: midiToFreq(s.midi),
        amp: s.amp,
        decay: s.decay,
        attack: 0.0022,
        partials: TINKLE_PARTIALS,
      })
    }
    addNoiseSwell(out, SR, rng, {
      start: 0.03,
      duration: 0.48,
      amp: 0.02,
      attack: 0.06,
      release: 0.28,
      center: 6200,
      q: 1.0,
      flutter: { hz: 7.2, depth: 0.16, phase: 0.3 },
    })
  }

  applyHighPass(out, SR, 30)
  applySaturation(out, 1.08, 0.12)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -12 + 0.8 * index,
    decay: 0.78 + 0.18 * index,
    preDelay: 0.007,
    damping: 6800,
  })
  return out
}

function synthUiClick(): Float64Array {
  const out = makeBuffer(DUR.uiClick)
  const rng = mulberry32(seedFor('ui_click'))

  // Refined wooden/brass tick + tiny E6 glass shimmer.
  addWoodBody(out, SR, rng, {
    freq: 620,
    amp: 0.56,
    decay: 0.015,
    attack: 0.0014,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.15, amp: 0.28, decayScale: 0.52, phase: 0.3 },
      { ratio: 3.6, amp: 0.1, decayScale: 0.34, phase: 0.6 },
    ],
    knock: {
      center: 1650,
      q: 1.25,
      amp: 0.065,
      decay: 0.004,
    },
  })
  // Brief brass harmonic ping.
  addFmBell(out, SR, {
    freq: 1240,
    amp: 0.16,
    decay: 0.016,
    modRatio: 2.0,
    modIndex: 0.7,
    modDecay: 0.007,
  })
  // Tiny E6 glass shimmer.
  addChime(out, SR, {
    start: 0.001,
    freq: midiToFreq(88),
    amp: 0.18,
    decay: 0.022,
    attack: 0.0012,
    partials: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.32, amp: 0.2, decayScale: 0.48, phase: 0.3 },
    ],
  })
  applyHighPass(out, SR, 35)
  applySaturation(out, 1.15, 0.14)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -17.5,
    decay: 0.16,
    damping: 7200,
  })
  return out
}

function synthUiBack(): Float64Array {
  const out = makeBuffer(DUR.uiBack)
  const rng = mulberry32(seedFor('ui_back'))

  // Lower, softer wooden tick + gentle descending glass whisper (G5 -> E5).
  addWoodBody(out, SR, rng, {
    freq: 340,
    amp: 0.62,
    decay: 0.022,
    attack: 0.0022,
    modes: [
      { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
      { ratio: 2.02, amp: 0.2, decayScale: 0.5, phase: 0.3 },
      { ratio: 3.35, amp: 0.07, decayScale: 0.32, phase: 0.55 },
    ],
    knock: {
      center: 880,
      q: 1.0,
      amp: 0.05,
      decay: 0.0055,
    },
  })
  addChime(out, SR, {
    start: 0,
    freq: midiToFreq(79),
    amp: 0.14,
    decay: 0.048,
    attack: 0.0026,
    partials: WILD_GLASS_PARTIALS,
  })
  addChime(out, SR, {
    start: 0.032,
    freq: midiToFreq(76),
    amp: 0.12,
    decay: 0.058,
    attack: 0.003,
    partials: WILD_GLASS_PARTIALS,
  })
  applyHighPass(out, SR, 30)
  applySaturation(out, 1.15, 0.16)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -17.5,
    decay: 0.2,
    damping: 6500,
  })
  return out
}

function synthUiStart(): Float64Array {
  const out = makeBuffer(DUR.uiStart)
  const rng = mulberry32(seedFor('ui_start'))

  // Soft sub bloom anchor.
  addSubThump(out, SR, {
    start: 0,
    fStart: 96,
    fEnd: 48,
    dropTime: 0.048,
    amp: 0.28,
    decay: 0.22,
    attack: 0.012,
    harmonic2: 0.12,
  })

  // Silky rising swoosh.
  addWhoosh(out, SR, rng, {
    start: 0,
    duration: 0.72,
    amp: 0.15,
    attack: 0.28,
    release: 0.3,
    f0: 240,
    f1: 3600,
    q: 1.3,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0.02,
    duration: 0.68,
    amp: 0.075,
    attack: 0.26,
    release: 0.28,
    f0: 780,
    f1: 4200,
    q: 1.5,
    mode: 'swell',
    flutter: { hz: 6.2, depth: 0.14, phase: 0.3 },
  })

  // Warm ascending celesta/harp chime: C5 E5 G5 B5 D6 G6.
  const notes = [
    { midi: 72, start: 0.02, amp: 0.3, decay: 0.34 },
    { midi: 76, start: 0.078, amp: 0.32, decay: 0.32 },
    { midi: 79, start: 0.136, amp: 0.34, decay: 0.3 },
    { midi: 83, start: 0.194, amp: 0.32, decay: 0.28 },
    { midi: 86, start: 0.256, amp: 0.29, decay: 0.26 },
    { midi: 91, start: 0.322, amp: 0.24, decay: 0.24 },
  ]
  for (const n of notes) {
    const f = midiToFreq(n.midi)
    addHarpPluck(out, SR, rng, {
      start: n.start,
      freq: f,
      amp: n.amp * 0.55,
      decay: n.decay * 1.15,
      harmonics: 8,
      brightness: 0.88,
      pluckNoise: 0.014,
    })
    addChime(out, SR, {
      start: n.start,
      freq: f,
      amp: n.amp * 0.72,
      decay: n.decay,
      attack: 0.0035,
      partials: CELESTA_PARTIALS,
    })
  }

  // Soft choir breath.
  const choir = [
    { midi: 48, amp: 0.065, vowel: VOWEL_OH },
    { midi: 55, amp: 0.055, vowel: VOWEL_OH },
    { midi: 60, amp: 0.05, vowel: VOWEL_AH },
    { midi: 64, amp: 0.04, vowel: VOWEL_AH },
  ]
  for (let i = 0; i < choir.length; i++) {
    const v = choir[i]!
    addFormantVoice(out, SR, {
      freq: midiToFreq(v.midi),
      amp: v.amp,
      duration: DUR.uiStart,
      attack: 0.26,
      release: 0.42,
      formants: v.vowel,
      brightness: 0.86,
      vibratoHz: 4.5 + i * 0.12,
      vibratoCents: 5,
      maxHarmonic: 10,
      phase: i * 0.6,
    })
  }

  applySaturation(out, 1.18, 0.2)
  addReverb(out, SR, {
    preset: 'chamber',
    wetDb: -11.2,
    decay: 1.25,
    preDelay: 0.012,
    damping: 6000,
  })
  return out
}

// ---------------------------------------------------------------------------
// NEW gameplay one-shot recipes: launch, insert, swap
// ---------------------------------------------------------------------------

function synthLaunch(): Float64Array {
  const out = makeBuffer(DUR.launch)
  const rng = mulberry32(seedFor('launch'))

  // Quick tactile pluck + crisp marble release micro-clack + light sub thump.
  addHarpPluck(out, SR, rng, {
    start: 0,
    freq: midiToFreq(67), // G4 warm resonant pluck
    amp: 0.56,
    decay: 0.11,
    harmonics: 8,
    attack: 0.0014,
    brightness: 0.92,
    pluckNoise: 0.03,
  })
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.24,
    bodyFreq: 1020,
    shellFreq: 2900,
    decayScale: 0.72,
    clickAmp: 0.055,
  })
  addSubThump(out, SR, {
    start: 0,
    fStart: 115,
    fEnd: 62,
    dropTime: 0.026,
    amp: 0.3,
    decay: 0.05,
    attack: 0.002,
    harmonic2: 0.1,
  })

  // Silky airy spectral whoosh.
  addWhoosh(out, SR, rng, {
    start: 0.004,
    duration: 0.25,
    amp: 0.22,
    attack: 0.018,
    decay: 0.065,
    release: 0.1,
    f0: 450,
    f1: 3400,
    q: 1.35,
    mode: 'puff',
  })

  // Whisper-quiet ghostly harmonic glint.
  addChime(out, SR, {
    start: 0.008,
    freq: midiToFreq(84), // C6
    amp: 0.14,
    decay: 0.072,
    attack: 0.004,
    partials: SHIMMER_PARTIALS,
  })

  applyHighPass(out, SR, 30)
  applySaturation(out, 1.18, 0.16)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -15.5,
    decay: 0.28,
    damping: 6500,
  })
  return out
}

function synthInsert(): Float64Array {
  const out = makeBuffer(DUR.insert)
  const rng = mulberry32(seedFor('insert'))

  // Crisp pitchless glass-marble clack.
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.85,
    bodyFreq: 920,
    shellFreq: 2750,
    decayScale: 1.0,
    clickAmp: 0.22,
  })
  // Subtle secondary settling tick at 14 ms.
  addMarbleClack(out, SR, rng, {
    start: 0.014,
    amp: 0.27,
    bodyFreq: 1060,
    shellFreq: 3180,
    decayScale: 0.68,
    clickAmp: 0.065,
  })
  // Tiny high-mid tick transient.
  addBandNoise(out, SR, rng, {
    start: 0,
    amp: 0.11,
    decay: 0.004,
    attack: 0.0006,
    center: 2200,
    q: 1.5,
  })

  applyHighPass(out, SR, 60)
  applySaturation(out, 1.16, 0.14)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -18.0,
    decay: 0.14,
    damping: 7200,
  })
  return out
}

function synthSwap(): Float64Array {
  const out = makeBuffer(DUR.swap)
  const rng = mulberry32(seedFor('swap'))

  // First crisp glass tink at 0 ms (G5) + micro-marble tap.
  addMarbleClack(out, SR, rng, {
    start: 0,
    amp: 0.26,
    bodyFreq: 1080,
    shellFreq: 3100,
    decayScale: 0.65,
    clickAmp: 0.06,
  })
  addChime(out, SR, {
    start: 0,
    freq: midiToFreq(79), // G5
    amp: 0.6,
    decay: 0.028,
    attack: 0.0014,
    partials: STAR_GLASS_PARTIALS,
  })

  // Second brighter tink at 48 ms (C6) + FM sparkle ping.
  addChime(out, SR, {
    start: 0.048,
    freq: midiToFreq(84), // C6
    amp: 0.68,
    decay: 0.052,
    attack: 0.0016,
    partials: STAR_GLASS_PARTIALS,
  })
  addFmBell(out, SR, {
    start: 0.048,
    freq: midiToFreq(84),
    amp: 0.28,
    decay: 0.048,
    modRatio: 2.756,
    modIndex: 0.95,
    modDecay: 0.018,
    chorusCents: 3.5,
    chorusAmp: 0.22,
  })

  // Soft 65 ms airy flip whoosh bridging both tinks.
  addWhoosh(out, SR, rng, {
    start: 0.005,
    duration: 0.072,
    amp: 0.095,
    attack: 0.016,
    release: 0.036,
    f0: 1800,
    f1: 4200,
    q: 1.6,
    mode: 'swell',
  })

  applyHighPass(out, SR, 40)
  applySaturation(out, 1.1, 0.12)
  addReverb(out, SR, {
    preset: 'table',
    wetDb: -16.0,
    decay: 0.22,
    damping: 7200,
  })
  return out
}

function synthVeil(): Float64Array {
  const out = makeBuffer(DUR.veil)
  const rng = mulberry32(seedFor('veil'))

  // Breach surge: rolling low thump, cold spectral swell and a dying jewel peal.
  addSubThump(out, SR, {
    start: 0,
    fStart: 88,
    fEnd: 46,
    dropTime: 0.22,
    amp: 0.52,
    decay: 0.42,
    attack: 0.01,
    harmonic2: 0.16,
  })
  addWhoosh(out, SR, rng, {
    start: 0.01,
    duration: 0.68,
    amp: 0.19,
    attack: 0.1,
    decay: 0.2,
    release: 0.28,
    f0: 240,
    f1: 2600,
    q: 1.15,
    mode: 'swell',
  })
  addWhoosh(out, SR, rng, {
    start: 0.06,
    duration: 0.46,
    amp: 0.11,
    attack: 0.06,
    decay: 0.16,
    release: 0.2,
    f0: 3400,
    f1: 720,
    q: 1.3,
    mode: 'puff',
    flutter: { hz: 6.2, depth: 0.22, phase: 0.4 },
  })
  addChime(out, SR, {
    start: 0.05,
    freq: midiToFreq(60), // C4
    amp: 0.3,
    decay: 0.34,
    attack: 0.018,
    partials: STAR_GLASS_PARTIALS,
  })
  addChime(out, SR, {
    start: 0.14,
    freq: midiToFreq(55), // G3
    amp: 0.22,
    decay: 0.28,
    attack: 0.018,
    partials: STAR_GLASS_PARTIALS,
  })
  addLiquidBubble(out, SR, {
    start: 0.02,
    fStart: 260,
    fEnd: 84,
    chirpTime: 0.22,
    amp: 0.2,
    decay: 0.2,
    attack: 0.012,
    harmonic2: 0.1,
  })
  applyHighPass(out, SR, 32)
  applySaturation(out, 1.18, 0.18)
  addReverb(out, SR, {
    preset: 'hall',
    wetDb: -10.5,
    decay: 1.9,
    preDelay: 0.014,
    damping: 5200,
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

function synthAmbient(): Float64Array {
  const sampleRate = AMBIENT_SR
  const loopSamples = Math.round(AMBIENT_LOOP_DURATION * sampleRate)
  const loopDuration = loopSamples / sampleRate
  const cyc = new Float64Array(loopSamples)
  const rng = mulberry32(seedFor('ambient'))

  // Warm C-minor(add9) harmonic drone + subtle organ warmth.
  const drone: readonly LoopNoteSpec[] = [
    { freq: 65.41, amp: 0.3, harmonics: 4, rolloff: 1.55 },
    { freq: 98.0, amp: 0.2, harmonics: 3, rolloff: 1.65 },
    { freq: 130.81, amp: 0.145, harmonics: 3, rolloff: 1.6 },
    { freq: 155.56, amp: 0.08, harmonics: 2, rolloff: 1.8 },
    { freq: 196.0, amp: 0.06, harmonics: 2, rolloff: 1.8 },
    { freq: 261.63, amp: 0.036, harmonics: 2, rolloff: 2.0 },
    { freq: 293.66, amp: 0.02, harmonics: 1, rolloff: 2.0 },
  ]
  for (const note of drone) {
    addLoopHarmonicNote(cyc, loopDuration, rng, note)
  }

  // Bowed high glass halo.
  const halo = [
    { freq: 392.0, amp: 0.056, phase: 0.4 },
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
        { ratio: 3.01, amp: 0.05, decayScale: 0.8, phase: 0.7 },
      ],
      vibratoHz: Math.round(4.7 * loopDuration) / loopDuration,
      vibratoCents: 5,
      vibratoPhase: 0.6 + i * 1.3,
      tremoloHz: 2 / loopDuration,
      tremoloDepth: 0.38,
      tremoloPhase: 0.3 + i * 1.8,
    })
  }

  // Choir pad: C3 G3 C4 Eb4 G4 D5.
  const choir = [
    { freq: 130.81, amp: 0.155, vowel: VOWEL_OH, detune: true },
    { freq: 196.0, amp: 0.125, vowel: VOWEL_OH, detune: true },
    { freq: 261.63, amp: 0.11, vowel: VOWEL_OH, detune: true },
    { freq: 311.13, amp: 0.082, vowel: VOWEL_OH, detune: false },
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

  // Soft circular air layers.
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 340,
    q: 0.55,
    amp: 0.038,
    lfo: [
      { cycles: 2, depth: 0.25, phase: 0.3 },
      { cycles: 5, depth: 0.15, phase: 1.2 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 1050,
    q: 0.75,
    amp: 0.036,
    lfo: [
      { cycles: 3, depth: 0.45, phase: 0.5 },
      { cycles: 7, depth: 0.2, phase: 2.0 },
    ],
    reflections: [
      { delay: 0.0097, gain: 0.24 },
      { delay: 0.0163, gain: -0.17 },
    ],
  })
  addLoopNoiseLayer(cyc, sampleRate, rng, {
    type: 'bandpass',
    freq: 4200,
    q: 0.95,
    amp: 0.012,
    lfo: [
      { cycles: 3, depth: 0.5, phase: 1.1 },
      { cycles: 17, depth: 0.18, phase: 0.4 },
    ],
    reflections: [{ delay: 0.0127, gain: -0.18 }],
  })

  // Distant hall chimes.
  const chimeEvents = [
    { time: 1.65, midi: 88, amp: 0.26, decay: 0.85 },
    { time: 4.55, midi: 91, amp: 0.22, decay: 0.8 },
    { time: 7.2, midi: 84, amp: 0.25, decay: 0.92 },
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
      damping: 5000,
    })
    mixWrapped(cyc, tmp, Math.round(ev.time * sampleRate), 1)
  }

  // Gentle distant clock ticks.
  const clockRng = mulberry32(seedFor('ambient_clock'))
  const clockTimes = [0.82, 3.2825, 5.745, 8.2075]
  for (let i = 0; i < clockTimes.length; i++) {
    const isTick = i % 2 === 1
    const tmp = makeBuffer(0.75, sampleRate)
    addWoodBody(tmp, sampleRate, clockRng, {
      freq: isTick ? 1280 : 760,
      amp: isTick ? 0.28 : 0.4,
      decay: isTick ? 0.012 : 0.018,
      attack: 0.0014,
      modes: [
        { ratio: 1, amp: 1, decayScale: 1, phase: 0 },
        { ratio: 2.35, amp: 0.22, decayScale: 0.5, phase: 0.3 },
      ],
      knock: {
        center: isTick ? 2400 : 1400,
        q: 1.5,
        amp: 0.07,
        decay: 0.0035,
      },
    })
    addReverb(tmp, sampleRate, {
      preset: 'chamber',
      wetDb: -4.2,
      decay: 0.85,
      preDelay: 0.012,
      damping: 4400,
      size: 1.12,
    })
    mixWrapped(cyc, tmp, Math.round(clockTimes[i]! * sampleRate), 0.36)
  }

  // Tamed hearth crackles (soft and warm, never peaky).
  const hearthRng = mulberry32(seedFor('ambient_hearth'))
  for (let i = 0; i < 26; i++) {
    const time = 0.2 + ((i + hearthRng() * 0.7) / 26) * 9.2
    const tmp = makeBuffer(0.06, sampleRate)
    addBandNoise(tmp, sampleRate, hearthRng, {
      start: 0,
      amp: 0.18 + 0.22 * hearthRng(),
      decay: 0.0045 + 0.01 * hearthRng(),
      attack: 0.0008,
      center: 680 + 2600 * hearthRng(),
      q: 1.1 + 1.0 * hearthRng(),
    })
    mixWrapped(cyc, tmp, Math.round(time * sampleRate), 0.14)
  }

  // Subtle ghost hum swell (D4 + A4 fifth).
  const ghost = makeBuffer(2.4, sampleRate)
  for (const g of [
    { midi: 62, amp: 0.18, vib: 4.6, phase: 0.3 },
    { midi: 69, amp: 0.1, vib: 4.9, phase: 1.4 },
  ]) {
    addFormantVoice(ghost, sampleRate, {
      freq: midiToFreq(g.midi),
      amp: g.amp,
      duration: 2.2,
      attack: 0.85,
      release: 0.95,
      formants: VOWEL_OH,
      brightness: 0.68,
      vibratoHz: g.vib,
      vibratoCents: 7,
      vibratoPhase: g.phase,
      tremoloHz: 0.42,
      tremoloDepth: 0.16,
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
  mixWrapped(cyc, ghost, Math.round(2.85 * sampleRate), 0.44)

  // Global loop-periodic hall reverb.
  addReverb(cyc, sampleRate, {
    preset: 'hall',
    wetDb: -13.5,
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

  // Exact 10.0 s file: 9.85 s periodic loop core + 0.15 s continuation tail.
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
    const range = 1 - knee
    for (let i = 0; i < n; i++) {
      let v = input[i]! / peak
      const a = Math.abs(v)
      if (a > knee) {
        v = Math.sign(v) * (knee + range * Math.tanh((a - knee) / range))
      }
      input[i] = v
    }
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
  onsetPeak: number
  sha256: string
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
  const onsetWindow = Math.min(samples, Math.round(0.03 * sampleRate))
  let maxInt = 0
  let minInt = 0
  let maxAbsInt = 0
  let onsetMaxInt = 0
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
    if (i < onsetWindow && abs > onsetMaxInt) {
      onsetMaxInt = abs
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
  const sha256 = createHash('sha256').update(data).digest('hex')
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
    onsetPeak: onsetMaxInt / 32_767,
    sha256,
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
const hitBuffers = new Map<string, Float64Array>()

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
  if (name.startsWith('hit_')) {
    hitBuffers.set(name, buf.slice())
  }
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
    if (!(stats.rmsDb >= -28 && stats.rmsDb <= -16)) {
      problems.push(`ambient rms ${stats.rmsDb.toFixed(2)} dBFS outside -28..-16`)
    }
    if (stats.seamAbs > 0.006) {
      problems.push(`ambient loop seam residual ${stats.seamAbs.toFixed(5)} exceeds 0.006`)
    }
    if (stats.bytes > 900_000) {
      problems.push(`ambient is ${stats.bytes} bytes (> 900 KB)`)
    }
  } else {
    if (!(stats.peakAbs >= 0.65 && stats.peakAbs <= 0.92)) {
      problems.push(
        `one-shot peak ${stats.peakAbs.toFixed(5)} (${stats.peakDb.toFixed(2)} dBFS) outside -3..-1 dBFS`,
      )
    }
    if (!(stats.rmsDb >= -26 && stats.rmsDb <= -10)) {
      problems.push(`one-shot rms ${stats.rmsDb.toFixed(2)} dBFS outside -26..-10`)
    }
    if (stats.onsetPeak <= 0.01) {
      problems.push(`leading silence detected (first 30 ms peak ${stats.onsetPeak.toFixed(5)})`)
    }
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
  if (problems.length > 0) {
    throw new Error(`${name}.wav validation failed: ${problems.join('; ')}`)
  }

  generated.push({ name: `${name}.wav`, stats })
}

function verifyUniqueness(): void {
  const seen = new Set<string>()
  for (const row of generated) {
    if (seen.has(row.stats.sha256)) {
      throw new Error(`Duplicate SHA-256 detected for ${row.name}`)
    }
    seen.add(row.stats.sha256)
  }
  const hitNames = Array.from(hitBuffers.keys()).sort((a, b) => a.localeCompare(b))
  let minRmsDiff = Number.POSITIVE_INFINITY
  let minPair = ''
  for (let i = 0; i < hitNames.length; i++) {
    for (let j = i + 1; j < hitNames.length; j++) {
      const a = hitBuffers.get(hitNames[i]!)!
      const b = hitBuffers.get(hitNames[j]!)!
      const len = Math.min(a.length, b.length)
      let sq = 0
      for (let k = 0; k < len; k++) {
        const d = a[k]! - b[k]!
        sq += d * d
      }
      const rmsDiff = Math.sqrt(sq / len)
      if (rmsDiff < minRmsDiff) {
        minRmsDiff = rmsDiff
        minPair = `${hitNames[i]} vs ${hitNames[j]}`
      }
    }
  }
  if (minRmsDiff < 0.04) {
    throw new Error(`Hits too similar: ${minPair} RMS diff ${minRmsDiff.toFixed(4)} < 0.04`)
  }
  console.log(
    `Distinctness check: PASS — all ${generated.length} SHA-256 unique; min hit-pair RMS diff ${minRmsDiff.toFixed(4)} (${minPair}).`,
  )
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  mkdirSync(outDir, { recursive: true })

  // Orb absorbs: 5 hue families × 5 combo tiers; RMS gently rises with combo tier.
  const tierRmsTargets = [-14.6, -14.2, -13.9, -13.5, -13.2] as const
  for (let color = 0; color < 5; color++) {
    for (let tier = 0; tier < 5; tier++) {
      const raw = synthHit(color, tier)
      emitAsset(`hit_${color}_${tier}`, raw, {
        duration: DUR.hitByTier[tier]!,
        peakDb: hitPeakDbFor(raw, tierRmsTargets[tier]!, HIT_FADE_OUT),
        fadeIn: HIT_FADE_IN,
        fadeOut: HIT_FADE_OUT,
      })
    }
  }

  emitAsset('wild', synthWild(), { duration: DUR.wild, peakDb: -1.8, fadeOut: 0.08 })
  emitAsset('crack', synthCrack(), { duration: DUR.crack, peakDb: -1.8, fadeOut: 0.075 })
  emitAsset('manifest', synthManifest(), { duration: DUR.manifest, peakDb: -1.6, fadeOut: 0.12 })
  emitAsset('miss', synthMiss(), { duration: DUR.miss, peakDb: -2.6, fadeOut: 0.055 })
  emitAsset('drain', synthDrain(), { duration: DUR.drain, peakDb: -2.2, fadeOut: 0.09 })
  emitAsset('candle', synthCandle(), { duration: DUR.candle, peakDb: -2.0, fadeOut: 0.085 })
  emitAsset('win', synthWin(), { duration: DUR.win, peakDb: -1.6, fadeOut: 0.22 })
  emitAsset('lose', synthLose(), { duration: DUR.lose, peakDb: -1.8, fadeOut: 0.24 })

  const starPeaks = [-2.0, -1.9, -1.7] as const
  for (let i = 0; i < 3; i++) {
    emitAsset(`star_${i + 1}`, synthStar(i), {
      duration: DUR.star[i]!,
      peakDb: starPeaks[i]!,
      fadeIn: 0.002,
      fadeOut: 0.085 + 0.015 * i,
    })
  }

  emitAsset('ui_click', synthUiClick(), {
    duration: DUR.uiClick,
    peakDb: -2.6,
    fadeIn: 0.002,
    fadeOut: 0.026,
  })
  emitAsset('ui_back', synthUiBack(), {
    duration: DUR.uiBack,
    peakDb: -2.8,
    fadeIn: 0.0022,
    fadeOut: 0.032,
  })
  emitAsset('ui_start', synthUiStart(), { duration: DUR.uiStart, peakDb: -1.8, fadeOut: 0.12 })

  // NEW gameplay one-shots.
  emitAsset('launch', synthLaunch(), { duration: DUR.launch, peakDb: -2.4, fadeOut: 0.055 })
  emitAsset('insert', synthInsert(), { duration: DUR.insert, peakDb: -2.4, fadeOut: 0.024 })
  emitAsset('swap', synthSwap(), { duration: DUR.swap, peakDb: -2.4, fadeOut: 0.032 })
  emitAsset('veil', synthVeil(), { duration: DUR.veil, peakDb: -1.9, fadeOut: 0.16 })

  emitAsset('ambient', synthAmbient(), {
    duration: AMBIENT_DURATION,
    sampleRate: AMBIENT_SR,
    peakDb: AMBIENT_PEAK_DB,
    fadeIn: 0.002,
    fadeOut: 0.002,
    ambient: true,
  })

  if (generated.length !== 44) {
    throw new Error(`Expected 44 generated assets, got ${generated.length}`)
  }
  const totalBytes = generated.reduce((sum, row) => sum + row.stats.bytes, 0)
  if (totalBytes > 3_500_000) {
    throw new Error(`Total audio footprint ${totalBytes} bytes exceeds the 3.5 MB budget`)
  }

  const nameWidth = Math.max(16, ...generated.map((row) => row.name.length))
  const lines: string[] = []
  lines.push('Spectral Sort — séance SFX synthesis (v5)')
  lines.push(
    `${'file'.padEnd(nameWidth)}  ${'rate'.padStart(5)}  ${'dur(s)'.padStart(6)}  ${'bytes'.padStart(7)}  ${'peak'.padStart(7)}  ${'dBFS'.padStart(7)}  ${'rmsDB'.padStart(7)}  ${'DC'.padStart(10)}  ${'sha256'.padEnd(10)}  status`,
  )
  for (const row of generated) {
    const s = row.stats
    const dcValue = Math.abs(s.dcOffset) < 5e-7 ? 0 : s.dcOffset
    const dc = `${dcValue >= 0 ? '+' : ''}${dcValue.toFixed(6)}`
    lines.push(
      `${row.name.padEnd(nameWidth)}  ${String(s.sampleRate).padStart(5)}  ${(s.samples / s.sampleRate).toFixed(3).padStart(6)}  ${String(s.bytes).padStart(7)}  ${s.peakAbs.toFixed(4).padStart(7)}  ${s.peakDb.toFixed(2).padStart(7)}  ${s.rmsDb.toFixed(2).padStart(7)}  ${dc.padStart(10)}  ${s.sha256.slice(0, 10)}  ok`,
    )
  }
  lines.push('')
  lines.push(`Generated ${generated.length} files in ${outDir}`)
  lines.push(
    `Total bytes: ${totalBytes.toLocaleString('en-US')} (${(totalBytes / 1024).toFixed(1)} KiB, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB)`,
  )
  lines.push(
    `Format: 16-bit signed PCM, mono; 41 one-shots at 44.1 kHz, ambient at ${AMBIENT_SR / 1000} kHz (${AMBIENT_DURATION}.0 s).`,
  )
  console.log(lines.join('\n'))
  verifyUniqueness()
}

main()
