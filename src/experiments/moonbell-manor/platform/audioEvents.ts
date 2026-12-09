import { type AudioBeat, noiseBurst, playArpeggio, vary, warmTone } from './audioCues.ts'

/** Authentic heavy antique brass Spectral Bell with shimmering beat-partials + sonar sub-pulse. */
export function cueSpectralBell(b: AudioBeat): void {
  const base = 783.99 * vary(0.015)
  warmTone(b, b.now, {
    type: 'sine',
    freq: 146.83,
    freqTo: 98.0,
    dur: 0.42,
    attack: 0.008,
    gain: 0.13,
  })
  const partials: readonly [number, number, number, number][] = [
    [1.0, 0.15, 1.25, 0],
    [1.0, 0.09, 1.15, 7],
    [2.0, 0.085, 0.85, -5],
    [2.42, 0.055, 0.65, 4],
    [3.01, 0.045, 0.5, 0],
    [4.22, 0.025, 0.3, 0],
  ]
  for (const [ratio, gain, dur, detune] of partials) {
    warmTone(b, b.now, { type: 'sine', freq: base * ratio, dur, attack: 0.003, gain, detune })
  }
  noiseBurst(b, b.now, { dur: 0.028, gain: 0.065, from: 5600, to: 2200 })
}

function brewSoulflame(b: AudioBeat, v: number): void {
  noiseBurst(b, b.now, { dur: 0.14, gain: 0.085, from: 700, to: 2600 })
  warmTone(b, b.now + 0.045, {
    type: 'sine',
    freq: 290 * v,
    freqTo: 740 * v,
    dur: 0.075,
    attack: 0.003,
    gain: 0.16,
    reverb: false,
  })
  warmTone(b, b.now + 0.06, {
    type: 'triangle',
    freq: 440.0 * v,
    dur: 0.34,
    attack: 0.006,
    gain: 0.12,
  })
  warmTone(b, b.now + 0.12, { type: 'sine', freq: 659.25 * v, dur: 0.42, attack: 0.006, gain: 0.1 })
  warmTone(b, b.now + 0.17, {
    type: 'sine',
    freq: 1108.73 * v,
    dur: 0.36,
    attack: 0.005,
    gain: 0.06,
  })
}

function brewEctoElixir(b: AudioBeat, v: number): void {
  warmTone(b, b.now, { type: 'sine', freq: 2480 * v, dur: 0.06, attack: 0.002, gain: 0.07 })
  for (let i = 0; i < 5; i++) {
    const f = 250 + i * 105 + Math.random() * 35
    warmTone(b, b.now + i * 0.036, {
      type: 'sine',
      freq: f,
      freqTo: f * 1.55,
      dur: 0.07,
      attack: 0.004,
      gain: 0.085,
      reverb: false,
    })
  }
  warmTone(b, b.now + 0.08, {
    type: 'triangle',
    freq: 493.88 * v,
    dur: 0.34,
    attack: 0.006,
    gain: 0.11,
  })
  warmTone(b, b.now + 0.14, {
    type: 'sine',
    freq: 739.99 * v,
    dur: 0.4,
    attack: 0.006,
    gain: 0.095,
  })
}

function brewSeanceIncense(b: AudioBeat, v: number): void {
  noiseBurst(b, b.now, { dur: 0.04, gain: 0.06, from: 4800, to: 2600 })
  noiseBurst(b, b.now + 0.03, { dur: 0.22, gain: 0.065, from: 1800, to: 520 })
  for (const [i, f] of [349.23, 523.25, 698.46, 1046.5].entries()) {
    warmTone(b, b.now + 0.03 + i * 0.04, {
      type: i === 0 ? 'triangle' : 'sine',
      freq: f * v,
      dur: 0.54,
      attack: 0.012,
      gain: 0.09 - i * 0.012,
      detune: i % 2 === 0 ? 4 : -4,
    })
  }
}

/** Distinct, ultra-tactile ritual conjuring foley for each of the 3 Occult Altars. */
export function cueTeaBrew(b: AudioBeat, offeringIndex = 0): void {
  const v = vary(0.02)
  if (offeringIndex === 0) {
    brewSoulflame(b, v)
  } else if (offeringIndex === 1) {
    brewEctoElixir(b, v)
  } else {
    brewSeanceIncense(b, v)
  }
}

/** Euphoric multi-layer streak-escalating Serving Payoff. */
export function cueServeChime(b: AudioBeat, streak = 1): void {
  const semitones = [0, 2, 4, 7, 9, 12, 14]
  const shift = semitones[Math.min(semitones.length - 1, Math.max(0, streak - 1))]
  const transpose = 2 ** (shift / 12)

  warmTone(b, b.now, {
    type: 'sine',
    freq: 2350 * vary(0.03),
    dur: 0.055,
    attack: 0.002,
    gain: 0.065,
    reverb: false,
  })
  warmTone(b, b.now, {
    type: 'sine',
    freq: 146.83 * transpose,
    freqTo: 110.0,
    dur: 0.24,
    attack: 0.006,
    gain: 0.14,
    reverb: false,
  })

  const notes =
    streak >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5]
  for (const [i, n] of notes.entries()) {
    warmTone(b, b.now + i * 0.045, {
      type: i === 0 ? 'triangle' : 'sine',
      freq: n * transpose,
      dur: 0.48,
      attack: 0.004,
      gain: 0.1 - i * 0.008,
      detune: i % 2 === 0 ? 3 : -3,
    })
  }

  const coinAt = b.now + 0.19
  warmTone(b, coinAt, {
    type: 'sine',
    freq: 1567.98 * transpose,
    dur: 0.18,
    attack: 0.003,
    gain: 0.06,
  })
  warmTone(b, coinAt + 0.065, {
    type: 'sine',
    freq: 2093.0 * transpose,
    dur: 0.26,
    attack: 0.003,
    gain: 0.065,
  })
}

/** Shimmering antique music-box discovery swell when picking up a Lost Keepsake. */
export function cueKeepsakePickup(b: AudioBeat): void {
  noiseBurst(b, b.now, { dur: 0.03, gain: 0.04, from: 3200, to: 1400 })
  for (const [i, f] of [659.25, 880.0, 1174.66, 1318.51].entries()) {
    warmTone(b, b.now + i * 0.048, {
      type: 'sine',
      freq: f,
      dur: 0.44,
      attack: 0.003,
      gain: 0.085,
      detune: i * 2,
    })
  }
}

/** Golden harp & celesta ascension cascade when reuniting a Lost Keepsake. */
export function cueKeepsakeAscend(b: AudioBeat): void {
  warmTone(b, b.now, { type: 'sine', freq: 146.83, dur: 1.4, attack: 0.025, gain: 0.18 })
  playArpeggio(b, {
    startAt: b.now,
    stepSec: 0.044,
    notes: [293.66, 369.99, 440.0, 554.37, 587.33, 739.99, 880.0, 1108.73, 1174.66, 1479.98],
    dur: 0.78,
    attack: 0.005,
    gain: 0.085,
    alternateType: true,
    detuneAlt: 4,
  })
  noiseBurst(b, b.now + 0.24, { dur: 0.55, gain: 0.04, from: 2800, to: 6400 })
}

/** Weighted wooden chair slam + 2 rhythmic micro-bounces + calming sparkle chord. */
export function cueChairSnap(b: AudioBeat): void {
  const v = vary(0.03)
  warmTone(b, b.now, {
    type: 'sine',
    freq: 780 * v,
    freqTo: 210 * v,
    dur: 0.07,
    attack: 0.003,
    gain: 0.08,
    reverb: false,
  })
  warmTone(b, b.now + 0.045, {
    type: 'triangle',
    freq: 168 * v,
    freqTo: 44 * v,
    dur: 0.18,
    attack: 0.002,
    gain: 0.24,
    reverb: false,
  })
  noiseBurst(b, b.now + 0.045, { dur: 0.085, gain: 0.13, from: 1150, to: 210 })
  warmTone(b, b.now + 0.17, {
    type: 'triangle',
    freq: 145 * v,
    freqTo: 58 * v,
    dur: 0.08,
    attack: 0.002,
    gain: 0.11,
    reverb: false,
  })
  warmTone(b, b.now + 0.27, {
    type: 'triangle',
    freq: 130 * v,
    freqTo: 62 * v,
    dur: 0.055,
    attack: 0.002,
    gain: 0.06,
    reverb: false,
  })
  playArpeggio(b, {
    startAt: b.now + 0.075,
    stepSec: 0.045,
    notes: [587.33, 880.0, 1174.66],
    dur: 0.42,
    attack: 0.005,
    gain: 0.085,
    gainStep: -0.012,
  })
}

/** Eerie rattling wood-creak flutter when a restless spirit levitates their chair. */
export function cueHauntAlert(b: AudioBeat): void {
  const v = vary(0.05)
  warmTone(b, b.now, {
    type: 'triangle',
    freq: 190 * v,
    freqTo: 340 * v,
    dur: 0.16,
    attack: 0.015,
    gain: 0.085,
  })
  warmTone(b, b.now + 0.09, {
    type: 'sine',
    freq: 466.16 * v,
    freqTo: 622.25 * v,
    dur: 0.24,
    attack: 0.015,
    gain: 0.07,
  })
  noiseBurst(b, b.now, { dur: 0.12, gain: 0.045, from: 700, to: 1600 })
}

/** Squishy resonant spectral droplet splat when Cap'n Barnacle leaks Ectoplasm. */
export function cueEctoSplat(b: AudioBeat): void {
  const v = vary(0.06)
  warmTone(b, b.now, {
    type: 'sine',
    freq: 320 * v,
    freqTo: 135 * v,
    dur: 0.11,
    attack: 0.005,
    gain: 0.1,
    reverb: false,
  })
  warmTone(b, b.now + 0.08, {
    type: 'sine',
    freq: 220 * v,
    freqTo: 480 * v,
    dur: 0.12,
    attack: 0.006,
    gain: 0.08,
  })
}

/** Playful haunted ghost doorway arrival glide. */
export function cueGhostArrive(b: AudioBeat, isVip = false): void {
  const root = isVip ? 659.25 : 466.16 * vary(0.06)
  warmTone(b, b.now, {
    type: 'sine',
    freq: root * 0.82,
    freqTo: root * 1.18,
    dur: 0.32,
    attack: 0.03,
    gain: 0.08,
  })
  warmTone(b, b.now + 0.08, {
    type: 'sine',
    freq: root * 1.25,
    freqTo: root * 1.05,
    dur: 0.28,
    attack: 0.025,
    gain: 0.055,
  })
  if (isVip) {
    warmTone(b, b.now + 0.12, {
      type: 'triangle',
      freq: root * 1.5,
      dur: 0.48,
      attack: 0.01,
      gain: 0.085,
    })
  }
}

/** Expressive wistful ghost sigh when patience runs out. */
export function cueGhostSad(b: AudioBeat): void {
  warmTone(b, b.now, {
    type: 'sine',
    freq: 415.3,
    freqTo: 233.08,
    dur: 0.48,
    attack: 0.025,
    gain: 0.11,
  })
  warmTone(b, b.now + 0.15, {
    type: 'triangle',
    freq: 311.13,
    freqTo: 185.0,
    dur: 0.52,
    attack: 0.025,
    gain: 0.09,
  })
}

/** Sparkling vaporization pop + bright emerald Dash-Refresh ping. */
export function cueEctoCleanse(b: AudioBeat): void {
  for (const [i, f] of [310, 440, 610, 820, 1080, 1420].entries()) {
    warmTone(b, b.now + i * 0.03, {
      type: 'sine',
      freq: f * vary(0.04),
      freqTo: f * 1.55,
      dur: 0.11,
      attack: 0.004,
      gain: 0.095,
    })
  }
  noiseBurst(b, b.now + 0.02, { dur: 0.22, gain: 0.065, from: 1900, to: 5200 })
  warmTone(b, b.now + 0.18, { type: 'sine', freq: 1567.98, dur: 0.28, attack: 0.003, gain: 0.08 })
}

/** Radiant emerald-gold chord rush when Moonbell Fever ignites. */
export function cueFeverIgnite(b: AudioBeat): void {
  warmTone(b, b.now, {
    type: 'sine',
    freq: 146.83,
    freqTo: 220,
    dur: 0.55,
    attack: 0.015,
    gain: 0.16,
  })
  playArpeggio(b, {
    startAt: b.now,
    stepSec: 0.04,
    notes: [440, 554.37, 659.25, 880, 1108.73, 1318.51],
    dur: 0.62,
    attack: 0.006,
    gain: 0.095,
    alternateType: true,
    detuneAlt: 4,
  })
  noiseBurst(b, b.now + 0.12, { dur: 0.38, gain: 0.045, from: 2400, to: 5800 })
}

/** Spine-tingling dimensional spectral rift-in tear & crystalline portal resonance. */
export function cueRiftTear(b: AudioBeat, isVip = false): void {
  warmTone(b, b.now, { type: 'sine', freq: 110, freqTo: 55, dur: 0.22, attack: 0.015, gain: 0.15 })
  noiseBurst(b, b.now, { dur: 0.38, gain: 0.095, from: 260, to: 3200 })
  const base = isVip ? 329.63 : 220
  warmTone(b, b.now + 0.05, {
    type: 'sine',
    freq: base * 0.72,
    freqTo: base * 2.0,
    dur: 0.44,
    attack: 0.025,
    gain: 0.1,
  })
  playArpeggio(b, {
    startAt: b.now + 0.1,
    stepSec: 0.052,
    notes: isVip ? [659.25, 987.77, 1318.5, 1975.5] : [440, 659.25, 880, 1318.5],
    dur: 0.42,
    attack: 0.006,
    gain: 0.068,
    type: 'triangle',
  })
}
