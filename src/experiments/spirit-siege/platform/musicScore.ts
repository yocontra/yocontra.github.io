export type MusicIntensity = 'prep' | 'battle' | 'boss'

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/**
 * 64-step (4-bar, 16th-note) Gothic-Arcade Score in D Harmonic Minor.
 * Chord progression: Dm | Bb | Gm | A7 (loop A & B variation).
 */
export const BASS_STEPS_A: readonly (number | null)[] = [
  38,
  null,
  null,
  null,
  45,
  null,
  null,
  null,
  41,
  null,
  null,
  null,
  45,
  null,
  43,
  null,
  34,
  null,
  null,
  null,
  41,
  null,
  null,
  null,
  38,
  null,
  null,
  null,
  41,
  null,
  40,
  null,
  43,
  null,
  null,
  null,
  38,
  null,
  null,
  null,
  46,
  null,
  null,
  null,
  38,
  null,
  41,
  null,
  45,
  null,
  null,
  null,
  40,
  null,
  null,
  null,
  43,
  null,
  45,
  null,
  37,
  null,
  40,
  null,
]

export const MELODY_STEPS_A: readonly (number | null)[] = [
  62,
  null,
  65,
  null,
  69,
  null,
  65,
  64,
  62,
  null,
  69,
  null,
  70,
  null,
  69,
  null,
  70,
  null,
  69,
  null,
  65,
  null,
  62,
  null,
  65,
  null,
  69,
  null,
  70,
  null,
  74,
  null,
  74,
  null,
  70,
  null,
  67,
  null,
  70,
  74,
  79,
  null,
  77,
  null,
  74,
  null,
  70,
  null,
  73,
  null,
  69,
  null,
  64,
  null,
  69,
  null,
  73,
  null,
  76,
  null,
  73,
  null,
  69,
  null,
]

export const MELODY_STEPS_B: readonly (number | null)[] = [
  74,
  null,
  77,
  null,
  81,
  null,
  77,
  76,
  74,
  null,
  70,
  null,
  69,
  null,
  65,
  null,
  70,
  null,
  74,
  null,
  77,
  null,
  74,
  null,
  70,
  null,
  69,
  null,
  65,
  null,
  62,
  null,
  67,
  null,
  70,
  null,
  74,
  null,
  77,
  null,
  79,
  null,
  74,
  null,
  70,
  null,
  67,
  null,
  69,
  null,
  73,
  null,
  76,
  null,
  81,
  null,
  79,
  null,
  76,
  null,
  73,
  null,
  69,
  null,
]

const ARP_CHORDS: readonly number[][] = [
  [62, 65, 69, 74],
  [58, 62, 65, 70],
  [55, 58, 62, 67],
  [57, 61, 64, 69],
]

const BOSS_CHORDS: readonly number[][] = [
  [50, 57, 62],
  [46, 53, 58],
  [43, 50, 55],
  [45, 52, 57],
]

interface ToneArgs {
  time: number
  freq: number
  dur: number
  vol: number
  type: OscillatorType
  cutoff?: number
}

function playScoreTone(ctx: AudioContext, out: AudioNode, args: ToneArgs): void {
  const cutoff = args.cutoff ?? 2600
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = args.type
  osc.frequency.setValueAtTime(args.freq, args.time)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(cutoff, args.time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.28), args.time + args.dur)

  gain.gain.setValueAtTime(0.0001, args.time)
  gain.gain.linearRampToValueAtTime(args.vol, args.time + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, args.time + args.dur)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  osc.start(args.time)
  osc.stop(args.time + args.dur + 0.02)
}

function playScoreKick(ctx: AudioContext, out: AudioNode, time: number, vol: number): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(135, time)
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11)
  gain.gain.setValueAtTime(vol, time)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14)
  osc.connect(gain)
  gain.connect(out)
  osc.start(time)
  osc.stop(time + 0.16)
}

function playScorePerc(
  ctx: AudioContext,
  out: AudioNode,
  opts: { noiseBuf: AudioBuffer | null; time: number; isSnare: boolean; vol: number },
): void {
  if (!opts.noiseBuf) {
    return
  }
  const src = ctx.createBufferSource()
  src.buffer = opts.noiseBuf
  const filter = ctx.createBiquadFilter()
  filter.type = opts.isSnare ? 'bandpass' : 'highpass'
  filter.frequency.setValueAtTime(opts.isSnare ? 1900 : 6200, opts.time)
  const gain = ctx.createGain()
  const dur = opts.isSnare ? 0.11 : 0.045
  gain.gain.setValueAtTime(opts.vol, opts.time)
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.time + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  src.start(opts.time)
  src.stop(opts.time + dur + 0.01)
}

export interface ScoreStepArgs {
  noiseBuf: AudioBuffer | null
  step: number
  time: number
  mode: MusicIntensity
  isBoost: boolean
}

function scheduleBassAndLead(ctx: AudioContext, out: AudioNode, args: ScoreStepArgs): void {
  const barStep = args.step % 64
  const sectionB = Math.floor(args.step / 64) % 2 === 1
  const bassNote = BASS_STEPS_A[barStep]
  if (bassNote !== null) {
    let bassVol = 0.2
    if (args.mode === 'prep') {
      bassVol = 0.14
    } else if (args.mode === 'boss') {
      bassVol = 0.24
    }
    playScoreTone(ctx, out, {
      time: args.time,
      freq: midiToHz(bassNote),
      dur: 0.22,
      vol: bassVol,
      type: 'triangle',
      cutoff: 720,
    })
  }

  const melodyArr = sectionB ? MELODY_STEPS_B : MELODY_STEPS_A
  const leadNote = melodyArr[barStep]
  if (leadNote !== null) {
    const leadVol = args.mode === 'prep' ? 0.075 : 0.11
    playScoreTone(ctx, out, {
      time: args.time,
      freq: midiToHz(leadNote),
      dur: 0.26,
      vol: leadVol,
      type: args.mode === 'prep' ? 'sine' : 'sawtooth',
      cutoff: args.mode === 'boss' ? 3200 : 2100,
    })
    playScoreTone(ctx, out, {
      time: args.time,
      freq: midiToHz(leadNote + 12),
      dur: 0.14,
      vol: leadVol * 0.35,
      type: 'triangle',
      cutoff: 3600,
    })
  }
}

function schedulePercussion(
  ctx: AudioContext,
  out: AudioNode,
  args: ScoreStepArgs,
  inBar: number,
): void {
  const { mode, time, noiseBuf } = args
  if (mode !== 'battle' && mode !== 'boss') {
    return
  }
  const isBoss = mode === 'boss'
  if (inBar === 0 || inBar === 8 || (isBoss && inBar === 10)) {
    playScoreKick(ctx, out, time, isBoss ? 0.28 : 0.21)
  }
  if (inBar === 4 || inBar === 12) {
    playScorePerc(ctx, out, { noiseBuf, time, isSnare: true, vol: isBoss ? 0.13 : 0.095 })
  }
  if (inBar % 2 === 0 || isBoss) {
    playScorePerc(ctx, out, {
      noiseBuf,
      time,
      isSnare: false,
      vol: inBar % 4 === 2 ? 0.055 : 0.028,
    })
  }
}

function scheduleBossChords(
  ctx: AudioContext,
  out: AudioNode,
  args: ScoreStepArgs,
  chordIdx: number,
): void {
  const inBar = args.step % 16
  if (args.mode !== 'boss' || (inBar !== 0 && inBar !== 8)) {
    return
  }
  for (const n of BOSS_CHORDS[chordIdx]) {
    playScoreTone(ctx, out, {
      time: args.time,
      freq: midiToHz(n),
      dur: 0.65,
      vol: 0.055,
      type: 'sawtooth',
      cutoff: 1450,
    })
  }
}

export function scheduleScoreStep(ctx: AudioContext, out: AudioNode, args: ScoreStepArgs): void {
  const barStep = args.step % 64
  const chordIdx = Math.floor(barStep / 16)
  const inBar = barStep % 16

  scheduleBassAndLead(ctx, out, args)

  if ((args.mode !== 'prep' || args.isBoost) && inBar % 2 === 1) {
    const chord = ARP_CHORDS[chordIdx]
    const arpNote = chord[Math.floor(inBar / 2) % chord.length] + (args.isBoost ? 12 : 0)
    playScoreTone(ctx, out, {
      time: args.time,
      freq: midiToHz(arpNote),
      dur: 0.14,
      vol: args.isBoost ? 0.065 : 0.042,
      type: 'triangle',
      cutoff: 3400,
    })
  }

  schedulePercussion(ctx, out, args, inBar)
  scheduleBossChords(ctx, out, args, chordIdx)
}
