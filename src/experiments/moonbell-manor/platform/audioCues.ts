export interface AudioBeat {
  readonly ctx: AudioContext
  readonly out: GainNode
  readonly reverbSend: GainNode | null
  readonly now: number
}

export interface ToneOptions {
  readonly freq: number
  readonly freqTo?: number
  readonly dur: number
  readonly attack?: number
  readonly type?: OscillatorType
  readonly gain?: number
  readonly reverb?: boolean
  readonly detune?: number
}

export interface NoiseOptions {
  readonly dur: number
  readonly gain?: number
  readonly from?: number
  readonly to?: number
}

export interface ArpeggioOptions {
  readonly startAt: number
  readonly stepSec: number
  readonly notes: readonly number[]
  readonly dur: number
  readonly attack?: number
  readonly gain?: number
  readonly gainStep?: number
  readonly freqScale?: number
  readonly alternateType?: boolean
  readonly type?: OscillatorType
  readonly detuneAlt?: number
  readonly reverb?: boolean
}

/** Small random multiplier so rapid-fire sounds do not feel robotic. */
export function vary(amount = 0.05): number {
  return 1 + (Math.random() * 2 - 1) * amount
}

/** Schedule a warm envelope-shaped oscillator tone with optional reverb send. */
export function warmTone(b: AudioBeat, at: number, o: ToneOptions): void {
  const { ctx, out, reverbSend } = b
  const startAt = Math.max(0, at)
  const attack = Math.min(o.attack ?? 0.01, o.dur * 0.4)
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(Math.max(1, o.freq), startAt)
  if (o.detune) {
    osc.detune.setValueAtTime(o.detune, startAt)
  }
  if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), startAt + o.dur)
  }
  const peak = Math.max(0.0001, o.gain ?? 0.1)
  g.gain.setValueAtTime(0.0001, startAt)
  g.gain.linearRampToValueAtTime(peak, startAt + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + o.dur)

  osc.connect(g)
  g.connect(out)
  if (o.reverb !== false && reverbSend) {
    g.connect(reverbSend)
  }
  osc.start(startAt)
  osc.stop(startAt + o.dur + 0.04)
}

/** Schedule a stepped arpeggio or chord sequence via `warmTone`. */
export function playArpeggio(b: AudioBeat, opts: ArpeggioOptions): void {
  const scale = opts.freqScale ?? 1
  const baseGain = opts.gain ?? 0.09
  const gainStep = opts.gainStep ?? 0
  const detuneAlt = opts.detuneAlt ?? 0
  for (const [i, freq] of opts.notes.entries()) {
    let toneType: OscillatorType = opts.type ?? 'sine'
    if (opts.alternateType) {
      toneType = i % 2 === 0 ? 'triangle' : 'sine'
    }
    let detune = 0
    if (detuneAlt !== 0) {
      detune = i % 2 === 0 ? detuneAlt : -detuneAlt
    }
    warmTone(b, opts.startAt + i * opts.stepSec, {
      type: toneType,
      freq: freq * scale,
      dur: opts.dur,
      attack: opts.attack,
      gain: baseGain + i * gainStep,
      reverb: opts.reverb ?? true,
      detune,
    })
  }
}

/** Schedule a filtered white-noise burst (impacts, air whooshes, hearth crackle). */
export function noiseBurst(b: AudioBeat, at: number, o: NoiseOptions): void {
  if (!(Number.isFinite(at) && Number.isFinite(o.dur)) || o.dur <= 0) {
    return
  }
  const { ctx, out } = b
  const startAt = Math.max(0, at)
  const dur = o.dur
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1
  }

  const src = ctx.createBufferSource()
  src.buffer = buffer

  const fromFreq = o.from !== undefined && Number.isFinite(o.from) ? Math.max(1, o.from) : 1000
  const toFreq = o.to !== undefined && Number.isFinite(o.to) ? Math.max(1, o.to) : 80
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(fromFreq, startAt)
  filter.frequency.exponentialRampToValueAtTime(toFreq, startAt + dur)

  const peak = o.gain !== undefined && Number.isFinite(o.gain) ? Math.max(0.0001, o.gain) : 0.18
  const g = ctx.createGain()
  g.gain.setValueAtTime(peak, startAt)
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur)

  src.connect(filter)
  filter.connect(g)
  g.connect(out)
  src.start(startAt)
  src.stop(startAt + dur)
}

/** Crisp wooden-and-glass Apple-Taptic UI click. */
export function cueCrispClick(b: AudioBeat): void {
  const v = vary(0.03)
  warmTone(b, b.now, {
    type: 'triangle',
    freq: 920 * v,
    freqTo: 480 * v,
    dur: 0.032,
    attack: 0.002,
    gain: 0.09,
    reverb: false,
  })
  warmTone(b, b.now, {
    type: 'sine',
    freq: 1960 * v,
    dur: 0.024,
    attack: 0.002,
    gain: 0.045,
    reverb: false,
  })
}

/** Warm musical two-tone UI confirmation chime. */
export function cueConfirmSelect(b: AudioBeat): void {
  const v = vary(0.02)
  warmTone(b, b.now, { type: 'triangle', freq: 587.33 * v, dur: 0.16, attack: 0.004, gain: 0.095 })
  warmTone(b, b.now + 0.065, {
    type: 'sine',
    freq: 880.0 * v,
    dur: 0.24,
    attack: 0.004,
    gain: 0.11,
  })
}

export function cueCoinPickup(b: AudioBeat): void {
  const v = vary(0.025)
  warmTone(b, b.now, { type: 'sine', freq: 1174.66 * v, dur: 0.18, attack: 0.003, gain: 0.08 })
  warmTone(b, b.now + 0.065, {
    type: 'sine',
    freq: 1760.0 * v,
    dur: 0.32,
    attack: 0.003,
    gain: 0.09,
  })
}

export function cuePowerupChime(b: AudioBeat): void {
  playArpeggio(b, {
    startAt: b.now,
    stepSec: 0.052,
    notes: [587.33, 739.99, 880.0, 1174.66, 1479.98],
    dur: 0.28,
    attack: 0.004,
    gain: 0.075,
    freqScale: vary(0.02),
    alternateType: true,
  })
}

export function cueLevelUpStinger(b: AudioBeat): void {
  const notes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
  warmTone(b, b.now, { type: 'sine', freq: 146.83, dur: 1.1, attack: 0.015, gain: 0.14 })
  playArpeggio(b, {
    startAt: b.now,
    stepSec: 0.062,
    notes,
    dur: 0.48,
    attack: 0.005,
    gain: 0.08,
    alternateType: true,
  })
  noiseBurst(b, b.now + notes.length * 0.062, { dur: 0.5, gain: 0.032, from: 2800, to: 5800 })
}

/** Tactile muted wooden "nope" double-knock (firm, never harsh buzzer). */
export function cueErrorBuzz(b: AudioBeat): void {
  const v = vary(0.03)
  warmTone(b, b.now, {
    type: 'triangle',
    freq: 195 * v,
    freqTo: 120 * v,
    dur: 0.12,
    attack: 0.004,
    gain: 0.14,
    reverb: false,
  })
  warmTone(b, b.now + 0.11, {
    type: 'triangle',
    freq: 155 * v,
    freqTo: 92 * v,
    dur: 0.16,
    attack: 0.004,
    gain: 0.13,
    reverb: false,
  })
}

/** Lush triumphant Manor Victory fanfare with warm brass, celesta & cathedral chimes. */
export function cueVictoryFanfare(b: AudioBeat): void {
  const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
  warmTone(b, b.now, { type: 'sine', freq: 146.83, dur: 1.8, attack: 0.02, gain: 0.18 })
  for (const [i, freq] of fanfare.entries()) {
    warmTone(b, b.now + i * 0.08, {
      type: i < 4 ? 'triangle' : 'sine',
      freq,
      dur: 0.65,
      attack: 0.006,
      gain: 0.095,
    })
  }
  playArpeggio(b, {
    startAt: b.now + fanfare.length * 0.08,
    stepSec: 0,
    notes: [293.66, 440.0, 587.33, 739.99, 1174.66],
    dur: 1.35,
    attack: 0.015,
    gain: 0.075,
    type: 'triangle',
  })
}

/** Moody gothic minor cello/music-box descent on Game Over. */
export function cueDefeatMotif(b: AudioBeat): void {
  const notes = [349.23, 329.63, 293.66, 220.0]
  for (const [i, freq] of notes.entries()) {
    warmTone(b, b.now + i * 0.17, { type: 'triangle', freq, dur: 0.55, attack: 0.018, gain: 0.11 })
    warmTone(b, b.now + i * 0.17, {
      type: 'sine',
      freq: freq * 0.5,
      dur: 0.65,
      attack: 0.02,
      gain: 0.09,
    })
  }
}

/** Whisper-quiet Apple Watch-style tactile detent when stepping onto an actionable target. */
export function cueContextDetent(b: AudioBeat, bright: boolean): void {
  const f = bright ? 1320 : 880
  warmTone(b, b.now, {
    type: 'sine',
    freq: f * vary(0.02),
    freqTo: f * 1.12,
    dur: 0.036,
    attack: 0.002,
    gain: 0.032,
    reverb: false,
  })
}

/** Crisp tiny emerald chime when Dash comes off cooldown. */
export function cueDashReady(b: AudioBeat): void {
  warmTone(b, b.now, { type: 'sine', freq: 1046.5, dur: 0.09, attack: 0.003, gain: 0.035 })
  warmTone(b, b.now + 0.045, { type: 'sine', freq: 1567.98, dur: 0.14, attack: 0.003, gain: 0.04 })
}

/** Rich restoration construction chime + gilded sparkle when upgrading your 3D manor. */
export function cueUpgradeBuild(b: AudioBeat): void {
  warmTone(b, b.now, {
    type: 'triangle',
    freq: 165,
    freqTo: 65,
    dur: 0.14,
    attack: 0.003,
    gain: 0.16,
    reverb: false,
  })
  playArpeggio(b, {
    startAt: b.now + 0.04,
    stepSec: 0.055,
    notes: [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66],
    dur: 0.52,
    attack: 0.005,
    gain: 0.095,
    alternateType: true,
  })
}

/** Gentle fireplace ember crackle tick for cozy ambience. */
export function cueHearthTick(b: AudioBeat): void {
  noiseBurst(b, b.now, { dur: 0.028, gain: 0.018 * vary(0.35), from: 2400 * vary(0.25), to: 750 })
}

/** Deep resonant Grandfather Clock cathedral toll for the Midnight Witching Hour. */
export function cueMidnightChime(b: AudioBeat): void {
  for (const offset of [0, 0.54]) {
    const t = b.now + offset
    warmTone(b, t, { type: 'sine', freq: 146.83, dur: 1.75, attack: 0.008, gain: 0.2 })
    warmTone(b, t, { type: 'triangle', freq: 293.66, dur: 1.35, attack: 0.006, gain: 0.11 })
    warmTone(b, t, { type: 'sine', freq: 440.0 * 1.006, dur: 0.95, attack: 0.005, gain: 0.07 })
    noiseBurst(b, t, { dur: 0.035, gain: 0.06, from: 2600, to: 800 })
  }
}

/** Snappy kinetic velvet-cape step-dash with punchy launch & silky air whoosh. */
export function cueDashWhoosh(b: AudioBeat): void {
  const v = vary(0.04)
  warmTone(b, b.now, {
    type: 'sine',
    freq: 185 * v,
    freqTo: 72 * v,
    dur: 0.09,
    attack: 0.003,
    gain: 0.14,
    reverb: false,
  })
  noiseBurst(b, b.now, { dur: 0.22, gain: 0.1, from: 620, to: 2600 })
  warmTone(b, b.now + 0.015, {
    type: 'sine',
    freq: 280 * v,
    freqTo: 660 * v,
    dur: 0.17,
    attack: 0.008,
    gain: 0.075,
  })
}

/** Surface-aware footsteps: crisp oak floorboard heel-tap vs. squishy bubbling Ectoplasm. */
export function cueFootstepSoft(b: AudioBeat, inEctoplasm = false): void {
  const v = vary(0.09)
  if (inEctoplasm) {
    warmTone(b, b.now, {
      type: 'sine',
      freq: 230 * v,
      freqTo: 420 * v,
      dur: 0.075,
      attack: 0.006,
      gain: 0.065,
      reverb: false,
    })
    noiseBurst(b, b.now, { dur: 0.04, gain: 0.032, from: 950, to: 380 })
    return
  }
  warmTone(b, b.now, {
    type: 'triangle',
    freq: 140 * v,
    freqTo: 62 * v,
    dur: 0.058,
    attack: 0.002,
    gain: 0.052,
    reverb: false,
  })
  noiseBurst(b, b.now, { dur: 0.024, gain: 0.026, from: 720, to: 250 })
}
