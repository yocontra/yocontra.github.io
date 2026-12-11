import { playNoise, playTone } from '../../shared/platform/synth.ts'

export type MusicIntensity = 'prep' | 'battle' | 'boss'

const WS_RE = /\s+/u
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)
const parseSteps = (s: string): readonly (number | null)[] =>
  s
    .trim()
    .split(WS_RE)
    .map((t) => (t === '-' ? null : Number(t)))

export const BASS_STEPS_A = parseSteps(
  '38 - - - 45 - - - 41 - - - 45 - 43 - 34 - - - 41 - - - 38 - - - 41 - 40 - 43 - - - 38 - - - 46 - - - 38 - 41 - 45 - - - 40 - - - 43 - 45 - 37 - 40 -',
)
export const MELODY_STEPS_A = parseSteps(
  '62 - 65 - 69 - 65 64 62 - 69 - 70 - 69 - 70 - 69 - 65 - 62 - 65 - 69 - 70 - 74 - 74 - 70 - 67 - 70 74 79 - 77 - 74 - 70 - 73 - 69 - 64 - 69 - 73 - 76 - 73 - 69 -',
)
export const MELODY_STEPS_B = parseSteps(
  '74 - 77 - 81 - 77 76 74 - 70 - 69 - 65 - 70 - 74 - 77 - 74 - 70 - 69 - 65 - 62 - 67 - 70 - 74 - 77 - 79 - 74 - 70 - 67 - 69 - 73 - 76 - 81 - 79 - 76 - 73 - 69 -',
)
const ARP_CHORDS = [
  [62, 65, 69, 74],
  [58, 62, 65, 70],
  [55, 58, 62, 67],
  [57, 61, 64, 69],
]
const BOSS_CHORDS = [
  [50, 57, 62],
  [46, 53, 58],
  [43, 50, 55],
  [45, 52, 57],
]
const BASS_VOL: Record<MusicIntensity, number> = { prep: 0.14, battle: 0.2, boss: 0.24 }

type ToneSpec = readonly [number, number, number, number, OscillatorType, number?]

function scoreTone(
  ctx: AudioContext,
  out: AudioNode,
  [time, freq, dur, vol, type, cutoff = 2600]: ToneSpec,
): void {
  const [osc, filter, gain] = [ctx.createOscillator(), ctx.createBiquadFilter(), ctx.createGain()]
  osc.type = type
  osc.frequency.setValueAtTime(freq, time)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(cutoff, time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.28), time + dur)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vol, time + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)
  osc.connect(filter).connect(gain).connect(out)
  osc.start(time)
  osc.stop(time + dur + 0.02)
}

export interface ScoreStepArgs {
  noiseBuf: AudioBuffer | null
  step: number
  time: number
  mode: MusicIntensity
  isBoost: boolean
}

function schedulePerc(ctx: AudioContext, out: AudioNode, a: ScoreStepArgs, inBar: number): void {
  const isBoss = a.mode === 'boss'
  if (inBar === 0 || inBar === 8 || (isBoss && inBar === 10)) {
    playTone(ctx, out, {
      start: a.time,
      type: 'sine',
      freq: 135,
      endFreq: 42,
      expFreq: true,
      dur: 0.11,
      gain: isBoss ? 0.28 : 0.21,
    })
  }
  if ((inBar === 4 || inBar === 12) && a.noiseBuf) {
    playNoise(ctx, out, {
      buffer: a.noiseBuf,
      start: a.time,
      dur: 0.11,
      gain: isBoss ? 0.13 : 0.095,
      filterType: 'bandpass',
      freq: 1900,
    })
  }
  if ((inBar % 2 === 0 || isBoss) && a.noiseBuf) {
    playNoise(ctx, out, {
      buffer: a.noiseBuf,
      start: a.time,
      dur: 0.045,
      gain: inBar % 4 === 2 ? 0.055 : 0.028,
      filterType: 'highpass',
      freq: 6200,
    })
  }
  if (isBoss && (inBar === 0 || inBar === 8)) {
    for (const n of BOSS_CHORDS[Math.floor((a.step % 64) / 16)]) {
      scoreTone(ctx, out, [a.time, hz(n), 0.65, 0.055, 'sawtooth', 1450])
    }
  }
}

export function scheduleScoreStep(ctx: AudioContext, out: AudioNode, a: ScoreStepArgs): void {
  const barStep = a.step % 64
  const [chordIdx, inBar] = [Math.floor(barStep / 16), barStep % 16]
  const bassNote = BASS_STEPS_A[barStep]
  if (bassNote !== null) {
    scoreTone(ctx, out, [a.time, hz(bassNote), 0.22, BASS_VOL[a.mode], 'triangle', 720])
  }
  const leadNote = (Math.floor(a.step / 64) % 2 === 1 ? MELODY_STEPS_B : MELODY_STEPS_A)[barStep]
  if (leadNote !== null) {
    const [vol, type, cut] = [
      a.mode === 'prep' ? 0.075 : 0.11,
      a.mode === 'prep' ? 'sine' : 'sawtooth',
      a.mode === 'boss' ? 3200 : 2100,
    ] as const
    scoreTone(ctx, out, [a.time, hz(leadNote), 0.26, vol, type, cut])
    scoreTone(ctx, out, [a.time, hz(leadNote + 12), 0.14, vol * 0.35, 'triangle', 3600])
  }
  if ((a.mode !== 'prep' || a.isBoost) && inBar % 2 === 1) {
    const chord = ARP_CHORDS[chordIdx]
    const arpNote = chord[Math.floor(inBar / 2) % chord.length] + (a.isBoost ? 12 : 0)
    scoreTone(ctx, out, [a.time, hz(arpNote), 0.14, a.isBoost ? 0.065 : 0.042, 'triangle', 3400])
  }
  if (a.mode === 'battle' || a.mode === 'boss') {
    schedulePerc(ctx, out, a, inBar)
  }
}
