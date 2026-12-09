import type { TowerType } from '../types.ts'

export interface AudioBeat {
  ctx: AudioContext
  out: GainNode
  now: number
}

const TOWER_BUILD_DYADS: Record<TowerType, [number, number]> = {
  fire: [440, 659.25],
  ice: [659.25, 987.77],
  zap: [587.33, 880],
  sun: [523.25, 783.99],
  sniper: [392, 783.99],
  alch: [349.23, 523.25],
}

const UPGRADE_SCALES: Record<number, number[]> = {
  2: [523.25, 659.25, 783.99],
  3: [440, 554.37, 659.25, 880, 1108.73],
  4: [523.25, 659.25, 783.99, 1046.5, 1318.51],
  5: [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760],
}

const BANISH_PENTATONIC = [587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66, 1396.91, 1567.98]

/** Small random multiplier so rapid-fire sounds do not feel robotic. */
export function varyPitch(amount = 0.05): number {
  return 1 + (Math.random() * 2 - 1) * amount
}

/** Schedule one enveloped oscillator. */
export function synthBlip(
  b: AudioBeat,
  at: number,
  o: {
    freq: number
    freqTo?: number
    dur: number
    type?: OscillatorType
    gain?: number
    glide?: 'exp' | 'lin'
  },
): void {
  if (!(Number.isFinite(at) && Number.isFinite(o.freq) && Number.isFinite(o.dur)) || o.dur <= 0) {
    return
  }
  const { ctx, out } = b
  const startAt = Math.max(0, at)
  const dur = o.dur
  const isLinear = (o.glide ?? 'exp') === 'lin'
  const startFreq = isLinear ? o.freq : Math.max(1, o.freq)
  const osc = ctx.createOscillator()
  const g = ctx.createGain()

  osc.type = o.type ?? 'square'
  osc.frequency.setValueAtTime(startFreq, startAt)
  if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
    if (isLinear) {
      osc.frequency.linearRampToValueAtTime(o.freqTo, startAt + dur)
    } else {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), startAt + dur)
    }
  }

  const peak = o.gain !== undefined && Number.isFinite(o.gain) ? Math.max(0.0001, o.gain) : 0.15
  g.gain.setValueAtTime(peak, startAt)
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur)

  osc.connect(g)
  g.connect(out)
  osc.start(startAt)
  osc.stop(startAt + dur + 0.02)
}

/** Schedule a filtered white-noise burst (impacts, explosions). */
export function synthNoiseBurst(
  b: AudioBeat,
  at: number,
  o: { dur: number; gain?: number; from?: number; to?: number },
): void {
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

export function cueSwordClash(b: AudioBeat): void {
  const v = varyPitch()
  synthBlip(b, b.now, { type: 'sine', freq: 2800 * v, dur: 0.25, gain: 0.05 })
  synthBlip(b, b.now, { type: 'sine', freq: 3420 * v, dur: 0.2, gain: 0.04 })
  synthBlip(b, b.now, { type: 'sine', freq: 4150 * v, dur: 0.15, gain: 0.03 })
  synthBlip(b, b.now, { type: 'sine', freq: 4980 * v, dur: 0.1, gain: 0.02 })
  synthNoiseBurst(b, b.now, { dur: 0.08, gain: 0.08, from: 3000, to: 800 })
}

export function cueFireCast(b: AudioBeat, level: number): void {
  const v = varyPitch(0.07)
  const weight = 1 + (level - 1) * 0.12
  synthBlip(b, b.now, {
    type: 'sine',
    freq: (165 - level * 8) * v,
    freqTo: 40,
    dur: 0.16,
    gain: 0.18 * weight,
  })
  synthNoiseBurst(b, b.now, { dur: 0.12, gain: 0.14, from: 2600 * v, to: 240 })
  synthBlip(b, b.now + 0.015, {
    type: 'triangle',
    freq: 440 * v,
    freqTo: 140 * v,
    dur: 0.09,
    gain: 0.065,
  })
}

export function cueIceChime(b: AudioBeat, level: number): void {
  const v = varyPitch(0.05)
  const root = level >= 3 ? 1174.66 : 1318.5
  synthBlip(b, b.now, { type: 'sine', freq: root * v, dur: 0.28, gain: 0.085 })
  synthBlip(b, b.now, { type: 'triangle', freq: root * 1.5 * v, dur: 0.22, gain: 0.05 })
  synthBlip(b, b.now + 0.028, { type: 'sine', freq: root * 2.0 * v, dur: 0.18, gain: 0.04 })
  synthNoiseBurst(b, b.now, { dur: 0.09, gain: 0.045, from: 6000, to: 2200 })
}

export function cueZapArc(b: AudioBeat, jumps: number): void {
  const v = varyPitch(0.08)
  synthNoiseBurst(b, b.now, { dur: 0.11, gain: 0.15, from: 5800 * v, to: 900 })
  const count = Math.min(4, Math.max(1, jumps))
  for (let i = 0; i < count; i++) {
    const f = (980 + i * 240) * v
    synthBlip(b, b.now + i * 0.022, {
      type: i % 2 === 0 ? 'sawtooth' : 'square',
      freq: f,
      freqTo: f * 0.32,
      dur: 0.085,
      gain: 0.062 / (1 + i * 0.22),
    })
  }
}

export function cueSunCast(b: AudioBeat): void {
  const v = varyPitch(0.05)
  synthBlip(b, b.now, { type: 'sine', freq: 392 * v, freqTo: 784 * v, dur: 0.13, gain: 0.07 })
  synthBlip(b, b.now + 0.02, {
    type: 'triangle',
    freq: 587.33 * v,
    freqTo: 1174.66 * v,
    dur: 0.11,
    gain: 0.04,
  })
}

export function cueSunBlast(b: AudioBeat, level: number): void {
  const v = varyPitch(0.05)
  const boost = 1 + (level - 1) * 0.1
  synthBlip(b, b.now, { type: 'sine', freq: 150 * v, freqTo: 38, dur: 0.28, gain: 0.23 * boost })
  synthNoiseBurst(b, b.now, { dur: 0.22, gain: 0.16, from: 1600 * v, to: 130 })
  synthBlip(b, b.now + 0.015, {
    type: 'triangle',
    freq: 523.25 * v,
    freqTo: 783.99 * v,
    dur: 0.22,
    gain: 0.07,
  })
  synthBlip(b, b.now + 0.035, { type: 'sine', freq: 1046.5 * v, dur: 0.2, gain: 0.045 })
}

export function cueSniperCrack(b: AudioBeat, level: number): void {
  const v = varyPitch(0.06)
  const weight = 1 + (level - 1) * 0.1
  synthNoiseBurst(b, b.now, { dur: 0.07, gain: 0.17 * weight, from: 6200 * v, to: 900 })
  synthBlip(b, b.now, {
    type: 'sawtooth',
    freq: 420 * v,
    freqTo: 72,
    dur: 0.11,
    gain: 0.14 * weight,
  })
  synthBlip(b, b.now + 0.012, {
    type: 'sine',
    freq: 2150 * v,
    freqTo: 1320 * v,
    dur: 0.09,
    gain: 0.05,
  })
}

export function cueAlchSplash(b: AudioBeat, level: number): void {
  const v = varyPitch(0.07)
  const boost = 1 + (level - 1) * 0.08
  synthNoiseBurst(b, b.now, { dur: 0.14, gain: 0.12 * boost, from: 3600 * v, to: 520 })
  synthBlip(b, b.now, { type: 'sine', freq: 520 * v, freqTo: 240 * v, dur: 0.12, gain: 0.09 })
  synthBlip(b, b.now + 0.05, {
    type: 'triangle',
    freq: 680 * v,
    freqTo: 920 * v,
    dur: 0.08,
    gain: 0.055,
  })
}

export function cueHitImpact(b: AudioBeat, type: TowerType, armorBlocked: boolean): void {
  const v = varyPitch(0.08)
  if (armorBlocked) {
    synthBlip(b, b.now, {
      type: 'triangle',
      freq: 1680 * v,
      freqTo: 1420 * v,
      dur: 0.075,
      gain: 0.07,
    })
    synthBlip(b, b.now, { type: 'sine', freq: 2420 * v, dur: 0.055, gain: 0.04 })
    return
  }
  if (type === 'ice') {
    synthBlip(b, b.now, {
      type: 'sine',
      freq: 1960 * v,
      freqTo: 2480 * v,
      dur: 0.06,
      gain: 0.055,
    })
  } else if (type === 'alch') {
    synthNoiseBurst(b, b.now, { dur: 0.08, gain: 0.07, from: 3200, to: 850 })
    synthBlip(b, b.now, { type: 'sine', freq: 380 * v, freqTo: 620 * v, dur: 0.07, gain: 0.06 })
  } else if (type === 'sniper') {
    synthBlip(b, b.now, {
      type: 'triangle',
      freq: 1240 * v,
      freqTo: 420 * v,
      dur: 0.06,
      gain: 0.08,
    })
  } else if (type === 'fire') {
    synthBlip(b, b.now, {
      type: 'triangle',
      freq: 220 * v,
      freqTo: 85 * v,
      dur: 0.07,
      gain: 0.08,
    })
    synthNoiseBurst(b, b.now, { dur: 0.05, gain: 0.06, from: 2200, to: 600 })
  }
}

export function cueIceBreakCombo(b: AudioBeat, streak: number): void {
  const pitchMult = 1.06 ** Math.min(4, Math.max(0, streak - 1))
  const v = varyPitch(0.03) * pitchMult
  synthBlip(b, b.now, { type: 'sine', freq: 185, freqTo: 42, dur: 0.24, gain: 0.24 })
  synthNoiseBurst(b, b.now, { dur: 0.16, gain: 0.16, from: 5600, to: 1100 })
  const notes = [1318.5, 1760, 2349.3, 2959.9, 3520]
  for (let idx = 0; idx < notes.length; idx++) {
    synthBlip(b, b.now + idx * 0.022, {
      type: 'sine',
      freq: notes[idx] * v,
      dur: 0.22,
      gain: 0.055,
    })
  }
}

export function cueShockChainCombo(b: AudioBeat, streak: number): void {
  const pitchMult = 1.06 ** Math.min(4, Math.max(0, streak - 1))
  const v = varyPitch(0.03) * pitchMult
  synthBlip(b, b.now, { type: 'sine', freq: 160, freqTo: 55, dur: 0.18, gain: 0.18 })
  const notes = [587.33, 880, 1174.66, 1567.98, 2093]
  for (let idx = 0; idx < notes.length; idx++) {
    const f = notes[idx]
    synthBlip(b, b.now + idx * 0.025, {
      type: 'sawtooth',
      freq: f * v,
      freqTo: f * 1.18 * v,
      dur: 0.11,
      gain: 0.048,
    })
  }
  synthNoiseBurst(b, b.now, { dur: 0.15, gain: 0.13, from: 4800, to: 1000 })
}

export function cueGhostBanishBoss(b: AudioBeat): void {
  synthBlip(b, b.now, { type: 'sine', freq: 145, freqTo: 26, dur: 0.65, gain: 0.3 })
  synthNoiseBurst(b, b.now, { dur: 0.55, gain: 0.24, from: 2600, to: 80 })
  const bossNotes = [293.66, 440, 587.33, 739.99, 880, 1174.66]
  for (let idx = 0; idx < bossNotes.length; idx++) {
    const f = bossNotes[idx]
    synthBlip(b, b.now + 0.06 + idx * 0.055, { type: 'triangle', freq: f, dur: 0.42, gain: 0.095 })
    synthBlip(b, b.now + 0.06 + idx * 0.055, { type: 'sine', freq: f * 2, dur: 0.26, gain: 0.04 })
  }
}

export function cueGhostBanishStandard(
  b: AudioBeat,
  popChainStep: number,
  ghostType?: string,
): void {
  const v = varyPitch(0.04)
  const chimeFreq = BANISH_PENTATONIC[popChainStep] * v
  synthBlip(b, b.now, { type: 'sine', freq: 290 * v, freqTo: 760 * v, dur: 0.052, gain: 0.14 })
  synthNoiseBurst(b, b.now, { dur: 0.085, gain: 0.075, from: 2600 * v, to: 650 })
  synthBlip(b, b.now + 0.025, { type: 'triangle', freq: chimeFreq, dur: 0.14, gain: 0.08 })
  synthBlip(b, b.now + 0.045, { type: 'sine', freq: chimeFreq * 1.5, dur: 0.12, gain: 0.045 })

  if (ghostType === 'heavy') {
    synthBlip(b, b.now, { type: 'sine', freq: 130, freqTo: 42, dur: 0.16, gain: 0.16 })
    synthBlip(b, b.now + 0.01, { type: 'triangle', freq: 1850 * v, dur: 0.14, gain: 0.05 })
  } else if (ghostType === 'split') {
    synthBlip(b, b.now + 0.055, {
      type: 'sine',
      freq: 340 * v,
      freqTo: 860 * v,
      dur: 0.05,
      gain: 0.1,
    })
  }
}

export function cueTowerBuild(b: AudioBeat, type?: TowerType): void {
  const v = varyPitch(0.03)
  synthBlip(b, b.now, { type: 'sine', freq: 155 * v, freqTo: 40 * v, dur: 0.16, gain: 0.24 })
  synthNoiseBurst(b, b.now, { dur: 0.09, gain: 0.11, from: 480, to: 85 })
  synthBlip(b, b.now + 0.035, {
    type: 'triangle',
    freq: 920 * v,
    freqTo: 480 * v,
    dur: 0.035,
    gain: 0.08,
  })
  const dyad = TOWER_BUILD_DYADS[type ?? 'sun']
  synthBlip(b, b.now + 0.055, { type: 'triangle', freq: dyad[0] * v, dur: 0.18, gain: 0.09 })
  synthBlip(b, b.now + 0.11, { type: 'sine', freq: dyad[1] * v, dur: 0.24, gain: 0.095 })
}

export function cueTowerUpgrade(b: AudioBeat, level: number): void {
  const v = varyPitch(0.02)
  synthBlip(b, b.now, { type: 'sine', freq: 160, freqTo: 46, dur: 0.15, gain: 0.2 })
  synthBlip(b, b.now, { type: 'triangle', freq: 1480 * v, dur: 0.14, gain: 0.065 })

  const notes = UPGRADE_SCALES[level] ?? UPGRADE_SCALES[2]
  const step = level >= 5 ? 0.052 : 0.058
  for (let idx = 0; idx < notes.length; idx++) {
    const f = notes[idx]
    synthBlip(b, b.now + 0.04 + idx * step, {
      type: level >= 3 ? 'triangle' : 'sine',
      freq: f * v,
      dur: level >= 5 ? 0.42 : 0.26,
      gain: 0.085,
    })
    if (level >= 3) {
      synthBlip(b, b.now + 0.04 + idx * step, {
        type: 'sine',
        freq: f * 2 * v,
        dur: 0.18,
        gain: 0.032,
      })
    }
  }
  if (level >= 5) {
    synthBlip(b, b.now + 0.35, {
      type: 'sine',
      freq: 146.83,
      freqTo: 73.42,
      dur: 0.65,
      gain: 0.22,
    })
    synthNoiseBurst(b, b.now + 0.36, { dur: 0.65, gain: 0.06, from: 4200, to: 7200 })
  }
}

export function cueTowerSell(b: AudioBeat): void {
  const v = varyPitch(0.04)
  synthBlip(b, b.now, { type: 'triangle', freq: 180, freqTo: 65, dur: 0.1, gain: 0.14 })
  const coins = [1318.5, 1567.98, 1975.53]
  for (let i = 0; i < coins.length; i++) {
    const f = coins[i]
    synthBlip(b, b.now + 0.04 + i * 0.055, { type: 'sine', freq: f * v, dur: 0.16, gain: 0.085 })
    synthBlip(b, b.now + 0.04 + i * 0.055, {
      type: 'triangle',
      freq: f * 2 * v,
      dur: 0.09,
      gain: 0.03,
    })
  }
}

export function cueGoldenWispCatch(b: AudioBeat): void {
  const notes = [587.33, 739.99, 880, 1174.66, 1479.98, 1760, 2349.32]
  for (let i = 0; i < notes.length; i++) {
    const f = notes[i]
    synthBlip(b, b.now + i * 0.042, { type: 'sine', freq: f, dur: 0.32, gain: 0.09 })
    synthBlip(b, b.now + i * 0.042, { type: 'triangle', freq: f * 1.5, dur: 0.18, gain: 0.035 })
  }
  synthBlip(b, b.now, { type: 'sine', freq: 293.66, dur: 0.45, gain: 0.12 })
}

export function cueWaveClear(b: AudioBeat): void {
  const notes = [392.0, 493.88, 587.33, 783.99]
  for (let i = 0; i < notes.length; i++) {
    const f = notes[i]
    synthBlip(b, b.now + i * 0.075, { type: 'triangle', freq: f, dur: 0.35, gain: 0.09 })
    synthBlip(b, b.now + i * 0.075, { type: 'sine', freq: f * 2, dur: 0.22, gain: 0.04 })
  }
}
