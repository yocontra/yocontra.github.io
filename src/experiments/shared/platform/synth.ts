export interface ToneOptions {
  readonly freq: number
  readonly endFreq?: number
  readonly type?: OscillatorType
  readonly gain?: number
  readonly endGain?: number
  readonly start?: number
  readonly dur: number
  readonly attack?: number
  readonly expFreq?: boolean
  readonly expGain?: boolean
}

export interface NoiseOptions {
  readonly buffer?: AudioBuffer
  readonly dur: number
  readonly start?: number
  readonly gain?: number
  readonly endGain?: number
  readonly filterType?: BiquadFilterType
  readonly freq?: number
  readonly endFreq?: number
  readonly q?: number
}

export function createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1
  }
  return buffer
}

export function playTone(ctx: AudioContext, dest: AudioNode, o: ToneOptions): void {
  const t0 = o.start ?? ctx.currentTime
  const t1 = t0 + o.dur
  const peak = o.gain ?? 0.2
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.freq, t0)
  if (o.endFreq !== undefined) {
    if (o.expFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.endFreq), t1)
    } else {
      osc.frequency.linearRampToValueAtTime(o.endFreq, t1)
    }
  }
  if (o.attack && o.attack > 0) {
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(peak, t0 + o.attack)
  } else {
    g.gain.setValueAtTime(peak, t0)
  }
  if (o.expGain === false) {
    g.gain.linearRampToValueAtTime(o.endGain ?? 0, t1)
  } else {
    g.gain.exponentialRampToValueAtTime(Math.max(o.endGain ?? 0.0001, 0.0001), t1)
  }
  osc.connect(g).connect(dest)
  osc.start(t0)
  osc.stop(t1 + 0.01)
}

export function playNoise(ctx: AudioContext, dest: AudioNode, o: NoiseOptions): void {
  const t0 = o.start ?? ctx.currentTime
  const t1 = t0 + o.dur
  const src = ctx.createBufferSource()
  src.buffer = o.buffer ?? createNoiseBuffer(ctx, o.dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(o.gain ?? 0.15, t0)
  g.gain.exponentialRampToValueAtTime(Math.max(o.endGain ?? 0.0001, 0.0001), t1)
  if (o.filterType) {
    const f = ctx.createBiquadFilter()
    f.type = o.filterType
    f.frequency.setValueAtTime(o.freq ?? 1000, t0)
    if (o.endFreq !== undefined) {
      f.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), t1)
    }
    if (o.q !== undefined) {
      f.Q.setValueAtTime(o.q, t0)
    }
    src.connect(f).connect(g)
  } else {
    src.connect(g)
  }
  g.connect(dest)
  src.start(t0)
  src.stop(t1 + 0.01)
}
