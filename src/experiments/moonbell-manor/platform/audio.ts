import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'
import { playNoise, playTone } from '../../shared/platform/synth.ts'

interface AudioBeat {
  readonly ctx: AudioContext
  readonly out: GainNode
  readonly reverbSend: GainNode | null
  readonly now: number
}

export type EchoBusSpec = readonly [number, number, number, number, number, number, number]

export function createEchoBus(ctx: AudioContext, dest: AudioNode, spec: EchoBusSpec): GainNode {
  const now = ctx.currentTime
  const mkD = (t: number) => {
    const n = ctx.createDelay(0.8)
    n.delayTime.setValueAtTime(t, now)
    return n
  }
  const mkG = (v: number) => {
    const n = ctx.createGain()
    n.gain.setValueAtTime(v, now)
    return n
  }
  const [da, db, fbA, fbB, wet, send] = [
    mkD(spec[0]),
    mkD(spec[1]),
    mkG(spec[2]),
    mkG(spec[3]),
    mkG(spec[5]),
    mkG(spec[6]),
  ]
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(spec[4], now)
  for (const d of [da, db]) {
    send.connect(d)
    d.connect(lp)
  }
  lp.connect(fbA)
  lp.connect(fbB)
  fbA.connect(db)
  fbB.connect(da)
  lp.connect(wet).connect(dest)
  return send
}

type ToneFlag = '' | 't' | 'r' | 'tr'
type ToneTuple = readonly [number, number, number, number?, number?, ToneFlag?, number?, number?]
type NoiseSpec = readonly [number, number?, number?, number?]

const reverbBusCache = new WeakMap<GainNode, GainNode>()

function getToneDest(b: AudioBeat, reverb: boolean): AudioNode {
  if (!(reverb && b.reverbSend)) {
    return b.out
  }
  let bus = reverbBusCache.get(b.reverbSend)
  if (!bus) {
    bus = b.ctx.createGain()
    bus.connect(b.out)
    bus.connect(b.reverbSend)
    reverbBusCache.set(b.reverbSend, bus)
  }
  return bus
}

const vary = (amount = 0.05): number => 1 + (Math.random() * 2 - 1) * amount

function playTones(b: AudioBeat, baseTime: number, specs: readonly ToneTuple[]): void {
  for (const [delay, freq, dur, gain = 0.1, to, flag = '', atk = 0.01, det = 0] of specs) {
    const detScale = det ? 2 ** (det / 1200) : 1
    playTone(b.ctx, getToneDest(b, !flag.includes('r')), {
      start: Math.max(0, baseTime + delay),
      dur,
      attack: Math.min(atk, dur * 0.4),
      type: flag.includes('t') ? 'triangle' : 'sine',
      freq: Math.max(1, freq) * detScale,
      endFreq: to !== undefined && Number.isFinite(to) ? Math.max(1, to) * detScale : undefined,
      gain: Math.max(0.0001, gain),
      endGain: 0.0001,
      expFreq: true,
      expGain: true,
    })
  }
}

function noiseBurst(b: AudioBeat, at: number, [dur, gain, from, to]: NoiseSpec): void {
  if (!(Number.isFinite(at) && Number.isFinite(dur)) || dur <= 0) {
    return
  }
  playNoise(b.ctx, b.out, {
    start: Math.max(0, at),
    dur,
    gain: gain !== undefined && Number.isFinite(gain) ? Math.max(0.0001, gain) : 0.18,
    endGain: 0.0001,
    filterType: 'lowpass',
    freq: from !== undefined && Number.isFinite(from) ? Math.max(1, from) : 1000,
    endFreq: to !== undefined && Number.isFinite(to) ? Math.max(20, to) : 80,
  })
}

interface ArpOpts {
  readonly a?: number
  readonly g?: number
  readonly s?: number
  readonly m?: 'alt' | 'first' | 't'
  readonly da?: number
  readonly ds?: number
}

function arp(
  b: AudioBeat,
  notes: readonly number[],
  [startAt, stepSec, dur, baseGain]: readonly [number, number, number, number],
  o: ArpOpts = {},
): void {
  const scale = o.s ?? 1
  playTones(
    b,
    startAt,
    notes.map((freq, i): ToneTuple => {
      const tri = o.m === 't' || (o.m === 'alt' && i % 2 === 0) || (o.m === 'first' && i === 0)
      const altDet = i % 2 === 0 ? (o.da ?? 0) : -(o.da ?? 0)
      return [
        i * stepSec,
        freq * scale,
        dur,
        baseGain + i * (o.g ?? 0),
        undefined,
        tri ? 't' : '',
        o.a,
        o.da ? altDet : (o.ds ?? 0) * i,
      ]
    }),
  )
}

const BELL_PARTIALS = [
  [1, 1.25, 0.15, 0],
  [1, 1.15, 0.09, 7],
  [2, 0.85, 0.085, -5],
  [2.42, 0.65, 0.055, 4],
  [3.01, 0.5, 0.045, 0],
  [4.22, 0.3, 0.025, 0],
] as const
const FANFARE = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66]
const DEFEAT = [349.23, 329.63, 293.66, 220]
const sc =
  (vAmt: number, tones: (v: number) => ToneTuple[], noise?: readonly [number, NoiseSpec]) =>
  (b: AudioBeat): void => {
    playTones(b, b.now, tones(vAmt ? vary(vAmt) : 1))
    if (noise) {
      noiseBurst(b, b.now + noise[0], noise[1])
    }
  }

const SIMPLE_CUES = {
  crispClick: sc(0.03, (v) => [
    [0, 920 * v, 0.032, 0.09, 480 * v, 'tr', 0.002],
    [0, 1960 * v, 0.024, 0.045, undefined, 'r', 0.002],
  ]),
  confirmSelect: sc(0.02, (v) => [
    [0, 587.33 * v, 0.16, 0.095, undefined, 't', 0.004],
    [0.065, 880 * v, 0.24, 0.11, undefined, '', 0.004],
  ]),
  coinPickup: sc(0.025, (v) => [
    [0, 1174.66 * v, 0.18, 0.08, undefined, '', 0.003],
    [0.065, 1760 * v, 0.32, 0.09, undefined, '', 0.003],
  ]),
  powerupChime: (b: AudioBeat) =>
    arp(b, [587.33, 739.99, 880, 1174.66, 1479.98], [b.now, 0.052, 0.28, 0.075], {
      a: 0.004,
      s: vary(0.02),
      m: 'alt',
    }),
  levelUpStinger: (b: AudioBeat) => {
    playTones(b, b.now, [[0, 146.83, 1.1, 0.14, undefined, '', 0.015]])
    arp(b, FANFARE, [b.now, 0.062, 0.48, 0.08], { a: 0.005, m: 'alt' })
    noiseBurst(b, b.now + FANFARE.length * 0.062, [0.5, 0.032, 2800, 5800])
  },
  errorBuzz: sc(0.03, (v) => [
    [0, 195 * v, 0.12, 0.14, 120 * v, 'tr', 0.004],
    [0.11, 155 * v, 0.16, 0.13, 92 * v, 'tr', 0.004],
  ]),
  victoryFanfare: (b: AudioBeat) => {
    playTones(b, b.now, [[0, 146.83, 1.8, 0.18, undefined, '', 0.02]])
    arp(b, FANFARE.slice(0, 4), [b.now, 0.08, 0.65, 0.095], { a: 0.006, m: 't' })
    arp(b, FANFARE.slice(4), [b.now + 0.32, 0.08, 0.65, 0.095], { a: 0.006 })
    arp(b, [293.66, 440, 587.33, 739.99, 1174.66], [b.now + 0.56, 0, 1.35, 0.075], {
      a: 0.015,
      m: 't',
    })
  },
  defeatMotif: (b: AudioBeat) => {
    arp(b, DEFEAT, [b.now, 0.17, 0.55, 0.11], { a: 0.018, m: 't' })
    arp(b, DEFEAT, [b.now, 0.17, 0.65, 0.09], { a: 0.02, s: 0.5 })
  },
  dashReady: sc(0, () => [
    [0, 1046.5, 0.09, 0.035, undefined, '', 0.003],
    [0.045, 1567.98, 0.14, 0.04, undefined, '', 0.003],
  ]),
  upgradeBuild: (b: AudioBeat) => {
    playTones(b, b.now, [[0, 165, 0.14, 0.16, 65, 'tr', 0.003]])
    arp(b, [392, 493.88, 587.33, 783.99, 987.77, 1174.66], [b.now + 0.04, 0.055, 0.52, 0.095], {
      a: 0.005,
      m: 'alt',
    })
  },
  hearthTick: (b: AudioBeat) =>
    noiseBurst(b, b.now, [0.028, 0.018 * vary(0.35), 2400 * vary(0.25), 750]),
  midnightChime: (b: AudioBeat) => {
    for (const off of [0, 0.54]) {
      playTones(b, b.now + off, [
        [0, 146.83, 1.75, 0.2, undefined, '', 0.008],
        [0, 293.66, 1.35, 0.11, undefined, 't', 0.006],
        [0, 440 * 1.006, 0.95, 0.07, undefined, '', 0.005],
      ])
      noiseBurst(b, b.now + off, [0.035, 0.06, 2600, 800])
    }
  },
  dashWhoosh: sc(
    0.04,
    (v) => [
      [0, 185 * v, 0.09, 0.14, 72 * v, 'r', 0.003],
      [0.015, 280 * v, 0.17, 0.075, 660 * v, '', 0.008],
    ],
    [0, [0.22, 0.1, 620, 2600]],
  ),
  spectralBell: sc(
    0.015,
    (v) => [
      [0, 146.83, 0.42, 0.13, 98, '', 0.008],
      ...BELL_PARTIALS.map(([r, d, g, det]): ToneTuple => [
        0,
        783.99 * v * r,
        d,
        g,
        undefined,
        '',
        0.003,
        det,
      ]),
    ],
    [0, [0.028, 0.065, 5600, 2200]],
  ),
  keepsakePickup: (b: AudioBeat) => {
    noiseBurst(b, b.now, [0.03, 0.04, 3200, 1400])
    arp(b, [659.25, 880, 1174.66, 1318.51], [b.now, 0.048, 0.44, 0.085], { a: 0.003, ds: 2 })
  },
  keepsakeAscend: (b: AudioBeat) => {
    playTones(b, b.now, [[0, 146.83, 1.4, 0.18, undefined, '', 0.025]])
    arp(
      b,
      [293.66, 369.99, 440, 554.37, 587.33, 739.99, 880, 1108.73, 1174.66, 1479.98],
      [b.now, 0.044, 0.78, 0.085],
      { a: 0.005, m: 'alt', da: 4 },
    )
    noiseBurst(b, b.now + 0.24, [0.55, 0.04, 2800, 6400])
  },
  chairSnap: (b: AudioBeat) => {
    const v = vary(0.03)
    playTones(b, b.now, [
      [0, 780 * v, 0.07, 0.08, 210 * v, 'r', 0.003],
      [0.045, 168 * v, 0.18, 0.24, 44 * v, 'tr', 0.002],
      [0.17, 145 * v, 0.08, 0.11, 58 * v, 'tr', 0.002],
      [0.27, 130 * v, 0.055, 0.06, 62 * v, 'tr', 0.002],
    ])
    noiseBurst(b, b.now + 0.045, [0.085, 0.13, 1150, 210])
    arp(b, [587.33, 880, 1174.66], [b.now + 0.075, 0.045, 0.42, 0.085], { a: 0.005, g: -0.012 })
  },
  hauntAlert: sc(
    0.05,
    (v) => [
      [0, 190 * v, 0.16, 0.085, 340 * v, 't', 0.015],
      [0.09, 466.16 * v, 0.24, 0.07, 622.25 * v, '', 0.015],
    ],
    [0, [0.12, 0.045, 700, 1600]],
  ),
  ectoSplat: sc(0.06, (v) => [
    [0, 320 * v, 0.11, 0.1, 135 * v, 'r', 0.005],
    [0.08, 220 * v, 0.12, 0.08, 480 * v, '', 0.006],
  ]),
  ghostSad: sc(0, () => [
    [0, 415.3, 0.48, 0.11, 233.08, '', 0.025],
    [0.15, 311.13, 0.52, 0.09, 185, 't', 0.025],
  ]),
  ectoCleanse: sc(
    0,
    () => [
      ...[310, 440, 610, 820, 1080, 1420].map((f, i): ToneTuple => {
        const v = f * vary(0.04)
        return [i * 0.03, v, 0.11, 0.095, v * 1.55, '', 0.004]
      }),
      [0.18, 1567.98, 0.28, 0.08, undefined, '', 0.003],
    ],
    [0.02, [0.22, 0.065, 1900, 5200]],
  ),
  feverIgnite: (b: AudioBeat) => {
    playTones(b, b.now, [[0, 146.83, 0.55, 0.16, 220, '', 0.015]])
    arp(b, [440, 554.37, 659.25, 880, 1108.73, 1318.51], [b.now, 0.04, 0.62, 0.095], {
      a: 0.006,
      m: 'alt',
      da: 4,
    })
    noiseBurst(b, b.now + 0.12, [0.38, 0.045, 2400, 5800])
  },
} as const

function cueContextDetent(b: AudioBeat, bright: boolean): void {
  const f = bright ? 1320 : 880
  playTones(b, b.now, [[0, f * vary(0.02), 0.036, 0.032, f * 1.12, 'r', 0.002]])
}

function cueFootstepSoft(b: AudioBeat, inEcto = false): void {
  const v = vary(0.09)
  playTones(b, b.now, [
    inEcto
      ? [0, 230 * v, 0.075, 0.065, 420 * v, 'r', 0.006]
      : [0, 140 * v, 0.058, 0.052, 62 * v, 'tr', 0.002],
  ])
  noiseBurst(b, b.now, inEcto ? [0.04, 0.032, 950, 380] : [0.024, 0.026, 720, 250])
}

function cueTeaBrew(b: AudioBeat, offeringIndex = 0): void {
  const v = vary(0.02)
  if (offeringIndex === 0) {
    noiseBurst(b, b.now, [0.14, 0.085, 700, 2600])
    playTones(b, b.now, [
      [0.045, 290 * v, 0.075, 0.16, 740 * v, 'r', 0.003],
      [0.06, 440 * v, 0.34, 0.12, undefined, 't', 0.006],
      [0.12, 659.25 * v, 0.42, 0.1, undefined, '', 0.006],
      [0.17, 1108.73 * v, 0.36, 0.06, undefined, '', 0.005],
    ])
  } else if (offeringIndex === 1) {
    playTones(b, b.now, [
      [0, 2480 * v, 0.06, 0.07, undefined, '', 0.002],
      [0.08, 493.88 * v, 0.34, 0.11, undefined, 't', 0.006],
      [0.14, 739.99 * v, 0.4, 0.095, undefined, '', 0.006],
      ...[0, 1, 2, 3, 4].map((i): ToneTuple => {
        const f = 250 + i * 105 + Math.random() * 35
        return [i * 0.036, f, 0.07, 0.085, f * 1.55, 'r', 0.004]
      }),
    ])
  } else {
    noiseBurst(b, b.now, [0.04, 0.06, 4800, 2600])
    noiseBurst(b, b.now + 0.03, [0.22, 0.065, 1800, 520])
    arp(b, [349.23, 523.25, 698.46, 1046.5], [b.now + 0.03, 0.04, 0.54, 0.09], {
      a: 0.012,
      g: -0.012,
      s: v,
      da: 4,
      m: 'alt',
    })
  }
}

function cueServeChime(b: AudioBeat, streak = 1): void {
  const semitones = [0, 2, 4, 7, 9, 12, 14]
  const tr = 2 ** (semitones[Math.min(semitones.length - 1, Math.max(0, streak - 1))] / 12)
  const notes =
    streak >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5]
  playTones(b, b.now, [
    [0, 2350 * vary(0.03), 0.055, 0.065, undefined, 'r', 0.002],
    [0, 146.83 * tr, 0.24, 0.14, 110, 'r', 0.006],
    [0.19, 1567.98 * tr, 0.18, 0.06, undefined, '', 0.003],
    [0.255, 2093 * tr, 0.26, 0.065, undefined, '', 0.003],
  ])
  arp(b, notes, [b.now, 0.045, 0.48, 0.1], { a: 0.004, g: -0.008, s: tr, m: 'first', da: 3 })
}

function cueGhostArrive(b: AudioBeat, isVip = false): void {
  const root = isVip ? 659.25 : 466.16 * vary(0.06)
  playTones(b, b.now, [
    [0, root * 0.82, 0.32, 0.08, root * 1.18, '', 0.03],
    [0.08, root * 1.25, 0.28, 0.055, root * 1.05, '', 0.025],
    ...(isVip ? [[0.12, root * 1.5, 0.48, 0.085, undefined, 't', 0.01] as ToneTuple] : []),
  ])
}

function cueRiftTear(b: AudioBeat, isVip = false): void {
  const base = isVip ? 329.63 : 220
  playTones(b, b.now, [
    [0, 110, 0.22, 0.15, 55, '', 0.015],
    [0.05, base * 0.72, 0.44, 0.1, base * 2, '', 0.025],
  ])
  noiseBurst(b, b.now, [0.38, 0.095, 260, 3200])
  arp(
    b,
    isVip ? [659.25, 987.77, 1318.5, 1975.5] : [440, 659.25, 880, 1318.5],
    [b.now + 0.1, 0.052, 0.42, 0.068],
    { a: 0.006, m: 't' },
  )
}

class GameAudio extends WebAudioEngineBase {
  private reverbSend: GainNode | null = null

  constructor() {
    super()
    this.setVolume(0.72)
  }

  protected configureChain({ ctx, master, sfxMaster, compressor }: AudioBusNodes): void {
    const now = ctx.currentTime
    compressor.threshold.setValueAtTime(-16, now)
    compressor.knee.setValueAtTime(14, now)
    compressor.ratio.setValueAtTime(3.2, now)
    compressor.attack.setValueAtTime(0.004, now)
    compressor.release.setValueAtTime(0.14, now)
    const warmth = ctx.createBiquadFilter()
    warmth.type = 'lowshelf'
    warmth.frequency.setValueAtTime(210, now)
    warmth.gain.setValueAtTime(2.6, now)
    this.reverbSend = createEchoBus(ctx, sfxMaster, [0.135, 0.245, 0.32, 0.26, 2750, 0.38, 0.72])
    sfxMaster.connect(warmth).connect(compressor).connect(master).connect(ctx.destination)
  }

  private emit<A extends unknown[]>(fn: (b: AudioBeat, ...args: A) => void, ...args: A): void {
    const r = this.ready()
    if (r) {
      fn({ ctx: r.ctx, out: r.out, reverbSend: this.reverbSend, now: r.now }, ...args)
    }
  }

  private readonly s = (k: keyof typeof SIMPLE_CUES): void => this.emit(SIMPLE_CUES[k])

  playCrispClick = () => this.s('crispClick')
  playConfirmSelect = () => this.s('confirmSelect')
  playCoinPickup = () => this.s('coinPickup')
  playPowerupChime = () => this.s('powerupChime')
  playLevelUpStinger = () => this.s('levelUpStinger')
  playErrorBuzz = () => this.s('errorBuzz')
  playVictoryFanfare = () => this.s('victoryFanfare')
  playDefeatMotif = () => this.s('defeatMotif')
  playContextDetent = (bright = false) => this.emit(cueContextDetent, bright)
  playDashReady = () => this.s('dashReady')
  playSpectralBell = () => this.s('spectralBell')
  playTeaBrew = (offeringIndex = 0) => this.emit(cueTeaBrew, offeringIndex)
  playServeChime = (streak = 1) => this.emit(cueServeChime, streak)
  playKeepsakePickup = () => this.s('keepsakePickup')
  playKeepsakeAscend = () => this.s('keepsakeAscend')
  playChairSnap = () => this.s('chairSnap')
  playHauntAlert = () => this.s('hauntAlert')
  playEctoSplat = () => this.s('ectoSplat')
  playGhostArrive = (isVip = false) => this.emit(cueGhostArrive, isVip)
  playGhostSad = () => this.s('ghostSad')
  playDashWhoosh = () => this.s('dashWhoosh')
  playFootstepSoft = (inEctoplasm = false) => this.emit(cueFootstepSoft, inEctoplasm)
  playUpgradeBuild = () => this.s('upgradeBuild')
  playHearthTick = () => this.s('hearthTick')
  playMidnightChime = () => this.s('midnightChime')
  playEctoCleanse = () => this.s('ectoCleanse')
  playFeverIgnite = () => this.s('feverIgnite')
  playRiftTear = (isVip = false) => this.emit(cueRiftTear, isVip)
}

export const gameAudio = new GameAudio()
