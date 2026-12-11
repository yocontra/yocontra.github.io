import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'
import { playNoise, playTone } from '../../shared/platform/synth.ts'
import type { TowerType } from '../types.ts'

interface Beat {
  ctx: AudioContext
  out: GainNode
  now: number
}
type OscKey = 's' | 't' | 'w' | 'q' | OscillatorType
type ArpOver = readonly [number, number, number, OscKey?]
type ArpCfg = readonly [number, number, number, OscKey?, number?, number?, ArpOver?]
type CueSpec = string | readonly [string, number?, string?, number?]

const OSC_MAP: Record<string, OscillatorType> = {
  s: 'sine',
  t: 'triangle',
  w: 'sawtooth',
  q: 'square',
}
const oscType = (k: OscKey = 's'): OscillatorType => OSC_MAP[k] ?? (k as OscillatorType)
const vary = (amt = 0.05): number => 1 + (Math.random() * 2 - 1) * amt
const DYADS = Object.fromEntries(
  'fire:440,659.25|ice:659.25,987.77|zap:587.33,880|sun:523.25,783.99|sniper:392,783.99|alch:349.23,523.25'
    .split('|')
    .map((r) => {
      const [k, v] = r.split(':')
      return [k, v.split(',').map(Number)]
    }),
) as unknown as Record<TowerType, readonly [number, number]>
const UPGRADE_SCALES: Record<number, string> = {
  2: '523.25 659.25 783.99',
  3: '440 554.37 659.25 880 1108.73',
  4: '523.25 659.25 783.99 1046.5 1318.51',
  5: '293.66 440 587.33 739.99 880 1174.66 1479.98 1760',
}
const BANISH_PENTA = [587.33, 698.46, 783.99, 880, 1046.5, 1174.66, 1396.91, 1567.98]
const comboVary = (streak: number) => vary(0.03) * 1.06 ** Math.min(4, Math.max(0, streak - 1))

function tone(
  b: Beat,
  at: number,
  [kind, freq, dur, gain, endFreq]: readonly [OscKey, number, number, number, number?],
): void {
  if (Number.isFinite(at) && Number.isFinite(freq) && Number.isFinite(dur) && dur > 0) {
    playTone(b.ctx, b.out, {
      start: Math.max(0, at),
      type: oscType(kind),
      freq: Math.max(1, freq),
      endFreq: endFreq !== undefined && Number.isFinite(endFreq) ? endFreq : undefined,
      expFreq: true,
      dur,
      gain: Number.isFinite(gain) ? Math.max(0.0001, gain) : 0.15,
    })
  }
}

function ns(b: Beat, at: number, p: readonly [number, number?, number?, number?]): void {
  const [dur, gain = 0.18, from = 1000, to = 80] = p
  if (Number.isFinite(at) && Number.isFinite(dur) && dur > 0) {
    playNoise(b.ctx, b.out, {
      start: Math.max(0, at),
      dur,
      gain: Number.isFinite(gain) ? Math.max(0.0001, gain) : 0.18,
      filterType: 'lowpass',
      freq: Number.isFinite(from) ? Math.max(1, from) : 1000,
      endFreq: Number.isFinite(to) ? Math.max(1, to) : 80,
    })
  }
}

function arp(b: Beat, at: number, freqs: readonly number[] | string, o: ArpCfg): void {
  const list = typeof freqs === 'string' ? freqs.split(' ').map(Number) : freqs
  const [step, dur, gain, kind = 's', v = 1, glide, over] = o
  for (let i = 0; i < list.length; i++) {
    const [f, t] = [list[i] * v, at + i * step]
    tone(b, t, [kind, f, dur, gain, glide ? f * glide : undefined])
    if (over) {
      tone(b, t, [over[3] ?? 's', f * over[0], over[1], over[2]])
    }
  }
}

function bl(b: Beat, at: number, spec: string, v = 1): void {
  const sc = (s: string) => (s.startsWith('=') ? Number(s.slice(1)) : Number(s) * v)
  for (const row of spec.split('|')) {
    const p = row.split(',')
    const n = (i: number) => Number(p[i])
    if (p[1] === 'n') {
      ns(b, at + n(0), [n(2), n(3), n(4), n(5)])
    } else if (p[1] === 'a' || p[1] === 'A') {
      const ov = p[7]?.split(':')
      arp(b, at + n(0), p[6], [
        n(2),
        n(3),
        n(4),
        (p[5] || 's') as OscKey,
        p[1] === 'A' ? 1 : v,
        undefined,
        ov ? [Number(ov[0]), Number(ov[1]), Number(ov[2]), ov[3] as OscKey | undefined] : undefined,
      ])
    } else {
      tone(b, at + n(0), [p[1] as OscKey, sc(p[2]), n(3), n(4), p[5] ? sc(p[5]) : undefined])
    }
  }
}

const CUES: Record<string, CueSpec> = Object.fromEntries(
  `sword~0,s,2800,.25,.05|0,s,3420,.2,.04|0,s,4150,.15,.03|0,s,4980,.1,.02|0,n,.08,.08,3000,800~0.05
sunCast~0,s,392,.13,.07,784|.02,t,587.33,.11,.04,1174.66~0.05~suncast~0.08
sell~0,t,180,.1,.14,65|.04,A,.055,.16,.085,s,1318.5 1567.98 1975.53,2:.09:.03:t~0.04
wisp~0,s,293.66,.45,.12|0,a,.042,.32,.09,s,587.33 739.99 880 1174.66 1479.98 1760 2349.32,1.5:.18:.035:t
waveClear~0,a,.075,.35,.09,t,392 493.88 587.33 783.99,2:.22:.04
shock~0,s,196,1.15,.22|0,t,392,.9,.12|0,s,466.16,.72,.09|0,s,783.99,.5,.06|0,s,1174.66,.34,.04|0,s,118,.42,.28,28|0,n,.35,.2,1800,85~0.025
boost~0,s,146.83,.32,.14,293.66|0,a,.038,.28,.08,t,392 493.88 587.33 783.99 987.77 1174.66 1567.98,2:.18:.035
roar~0,w,98,.72,.12,73.42|0,s,110,.78,.22,55|.05,t,146.83,.65,.1,138.59|0,n,.48,.12,600,110~0~bossroar~0.8
perk~0,n,.05,.08,3200,900|.02,a,.048,.28,.085,t,523.25 659.25 783.99 1046.5 1318.5
horn~0,s,146.83,.48,.14|0,w,196,.45,.065,192|0,t,293.66,.5,.11|.13,s,440,.44,.09|.23,s,587.33,.48,.08
alarm~0,s,118,.28,.3,34|.04,w,185,.28,.13,122|.12,t,155,.26,.1,110|0,n,.2,.2,820,95
click~0,t,920,.022,.11,420|0,s,1840,.014,.045~0.03
confirm~0,s,523.25,.1,.08|.08,s,783.99,.15,.1~0.05
err~0,w,150,.2,.08|0,w,159,.2,.08~0.05
coin~0,q,987.77,.1,.08|.08,q,1318.51,.2,.08~0.05
power~0,a,.06,.15,.06,s,523.25 659.25 783.99 1046.5 1318.51~0.05
defeat~0,a,.15,.3,.08,w,311.13 261.63 246.94 196,.5:.35:.06~0.05`
    .split('\n')
    .map((row) => {
      const [id, spec, v, tag, gap] = row.split('~')
      return [id, [spec, v ? Number(v) : undefined, tag, gap ? Number(gap) : undefined]]
    }),
)

class GameAudio extends WebAudioEngineBase {
  popChainStep = 0
  private lastPopAt = -10
  private readonly lastSfxTime: Record<string, number> = {}

  constructor() {
    super()
    this.setVolume(0.78)
  }

  protected override configureChain({ ctx, master, sfxMaster, compressor }: AudioBusNodes): void {
    const t = ctx.currentTime
    const [echoSend, delay, echoFilter, echoFb] = [
      ctx.createGain(),
      ctx.createDelay(0.5),
      ctx.createBiquadFilter(),
      ctx.createGain(),
    ]
    echoFilter.type = 'lowpass'
    for (const [param, val] of [
      [compressor.threshold, -14],
      [compressor.knee, 18],
      [compressor.ratio, 4.5],
      [compressor.attack, 0.004],
      [compressor.release, 0.14],
      [delay.delayTime, 0.075],
      [echoFilter.frequency, 2200],
      [echoFb.gain, 0.24],
      [echoSend.gain, 0.16],
    ] as const) {
      param.setValueAtTime(val, t)
    }
    for (const [a, b] of [
      [sfxMaster, compressor],
      [sfxMaster, echoSend],
      [echoSend, delay],
      [delay, echoFilter],
      [echoFilter, compressor],
      [echoFilter, echoFb],
      [echoFb, delay],
      [compressor, master],
      [master, ctx.destination],
    ] as const) {
      a.connect(b)
    }
  }

  resume = () => this.unlock()
  getMuteState = () => this.isMuted()

  private canPlay(tag: string, minGapSec: number, now: number): boolean {
    if (now - (this.lastSfxTime[tag] ?? -10) < minGapSec) {
      return false
    }
    this.lastSfxTime[tag] = now
    return true
  }

  private run(fn: (b: Beat) => void, tag?: string, gap = 0): void {
    const b = this.ready()
    if (b && (!tag || this.canPlay(tag, gap, b.now))) {
      fn(b)
    }
  }

  private fx(spec: string | ((v: number) => string), vAmt = 0.05, tag?: string, gap = 0): void {
    this.run(
      (b) => {
        const v = vAmt ? vary(vAmt) : 1
        bl(b, b.now, typeof spec === 'function' ? spec(v) : spec, v)
      },
      tag,
      gap,
    )
  }

  private cue(id: keyof typeof CUES): void {
    const raw = CUES[id]
    const [spec, vAmt, tag, gap] = typeof raw === 'string' ? [raw] : raw
    this.fx(spec, vAmt ?? 0, tag, gap)
  }

  playTone(o: {
    type?: OscillatorType
    freq: number
    freqTo?: number
    dur?: number
    gain?: number
  }): void {
    this.run((b) =>
      tone(b, b.now, [o.type ?? 'square', o.freq, o.dur ?? 0.15, o.gain ?? 0.15, o.freqTo]),
    )
  }
  playSwordClash = () => this.cue('sword')
  playSunCast = () => this.cue('sunCast')
  playTowerSell = () => this.cue('sell')
  playGoldenWispCatch = () => this.cue('wisp')
  playWaveClear = () => this.cue('waveClear')
  playShockBellPower = () => this.cue('shock')
  playSpeedBoostPower = () => this.cue('boost')
  playBossRoar = () => this.cue('roar')
  playPerkPick = () => this.cue('perk')
  playWaveHorn = () => this.cue('horn')
  playHouseAlarm = () => this.cue('alarm')
  playCrispClick = () => this.cue('click')
  playConfirmSelect = () => this.cue('confirm')
  playErrorBuzz = () => this.cue('err')
  playCoinPickup = () => this.cue('coin')
  playPowerupChime = () => this.cue('power')
  playDefeatMotif = () => this.cue('defeat')

  playFireCast(level = 1): void {
    const [f, g] = [165 - level * 8, 0.18 * (1 + (level - 1) * 0.12)]
    this.fx(
      (v) => `0,s,${f},.16,${g},=40|.015,t,440,.09,.065,140|0,n,.12,.14,${2600 * v},240`,
      0.07,
      'fire',
      0.065,
    )
  }
  playIceChime(level = 1): void {
    const r = level >= 3 ? 1174.66 : 1318.5
    this.fx(
      `0,s,${r},.28,.085|0,t,${r * 1.5},.22,.05|.028,s,${r * 2},.18,.04|0,n,.09,.045,6000,2200`,
      0.05,
      'ice',
      0.075,
    )
  }
  playZapArc(jumps = 2): void {
    this.run(
      (b) => {
        const v = vary(0.08)
        ns(b, b.now, [0.11, 0.15, 5800 * v, 900])
        for (let i = 0; i < Math.min(4, Math.max(1, jumps)); i++) {
          const f = (980 + i * 240) * v
          tone(b, b.now + i * 0.022, [
            i % 2 === 0 ? 'w' : 'q',
            f,
            0.085,
            0.062 / (1 + i * 0.22),
            f * 0.32,
          ])
        }
      },
      'zap',
      0.07,
    )
  }
  playSunBlast(level = 1): void {
    const g = 0.23 * (1 + (level - 1) * 0.1)
    this.fx(
      (v) =>
        `0,s,150,.28,${g},=38|.015,t,523.25,.22,.07,783.99|.035,s,1046.5,.2,.045|0,n,.22,.16,${1600 * v},130`,
      0.05,
      'sun',
      0.08,
    )
  }
  playSniperCrack(level = 1): void {
    const w = 1 + (level - 1) * 0.1
    this.fx(
      (v) =>
        `0,w,420,.11,${0.14 * w},=72|.012,s,2150,.09,.05,1320|0,n,.07,${0.17 * w},${6200 * v},900`,
      0.06,
      'sniper',
      0.055,
    )
  }
  playAlchSplash(level = 1): void {
    this.fx(
      (v) =>
        `0,s,520,.12,.09,240|.05,t,680,.08,.055,920|0,n,.14,${0.12 * (1 + (level - 1) * 0.08)},${3600 * v},520`,
      0.07,
      'alch',
      0.07,
    )
  }
  playHitImpact(type: TowerType, armorBlocked = false): void {
    const hitSpec: Partial<Record<TowerType, string>> = {
      ice: '0,s,1960,.06,.055,2480',
      alch: '0,n,.08,.07,3200,850|0,s,380,.07,.06,620',
      sniper: '0,t,1240,.06,.08,420',
      fire: '0,t,220,.07,.08,85|0,n,.05,.06,2200,600',
    }
    const spec = armorBlocked ? '0,t,1680,.075,.07,1420|0,s,2420,.055,.04' : hitSpec[type]
    if (spec) {
      this.run((b) => bl(b, b.now, spec, vary(0.08)), armorBlocked ? 'clink' : `hit_${type}`, 0.055)
    }
  }
  private comboCue(tag: string, head: string, freqs: string, o: ArpCfg): void {
    this.run(
      (b) => {
        bl(b, b.now, head)
        arp(b, b.now, freqs, o)
      },
      tag,
      0.09,
    )
  }
  playIceBreakCombo(streak = 1): void {
    this.comboCue(
      'icebreak',
      '0,s,185,.24,.24,42|0,n,.16,.16,5600,1100',
      '1318.5 1760 2349.3 2959.9 3520',
      [0.022, 0.22, 0.055, 's', comboVary(streak)],
    )
  }
  playShockChainCombo(streak = 1): void {
    this.comboCue(
      'shockchain',
      '0,s,160,.18,.18,55|0,n,.15,.13,4800,1000',
      '587.33 880 1174.66 1567.98 2093',
      [0.025, 0.11, 0.048, 'w', comboVary(streak), 1.18],
    )
  }
  playTowerBuild(type?: TowerType): void {
    const [d0, d1] = DYADS[type ?? 'sun']
    this.fx(
      `0,s,155,.16,.24,40|.035,t,920,.035,.08,480|.055,t,${d0},.18,.09|.11,s,${d1},.24,.095|0,n,.09,.11,480,85`,
      0.03,
    )
  }
  playTowerUpgrade(level = 2): void {
    this.run((b) => {
      const [v, hi] = [vary(0.02), level >= 5]
      bl(b, b.now, '0,s,=160,.15,.2,=46|0,t,1480,.14,.065', v)
      arp(b, b.now + 0.04, UPGRADE_SCALES[level] ?? UPGRADE_SCALES[2], [
        hi ? 0.052 : 0.058,
        hi ? 0.42 : 0.26,
        0.085,
        level >= 3 ? 't' : 's',
        v,
        undefined,
        level >= 3 ? [2, 0.18, 0.032] : undefined,
      ])
      if (hi) {
        bl(b, b.now + 0.35, '0,s,146.83,.65,.22,73.42|.01,n,.65,.06,4200,7200')
      }
    })
  }
  playGhostBanish(isBoss = false, ghostType?: string): void {
    const b = this.ready()
    if (!(b && (isBoss || this.canPlay('banish', 0.048, b.now)))) {
      return
    }
    if (isBoss) {
      bl(
        b,
        b.now,
        '0,s,145,.65,.3,26|0,n,.55,.24,2600,80|.06,A,.055,.42,.095,t,293.66 440 587.33 739.99 880 1174.66,2:.26:.04',
      )
      return
    }
    this.popChainStep = b.now - this.lastPopAt < 0.72 ? Math.min(7, this.popChainStep + 1) : 0
    this.lastPopAt = b.now
    const [v, cf] = [vary(0.04), BANISH_PENTA[this.popChainStep]]
    bl(
      b,
      b.now,
      `0,s,290,.052,.14,760|.025,t,${cf},.14,.08|.045,s,${cf * 1.5},.12,.045|0,n,.085,.075,${2600 * v},650`,
      v,
    )
    if (ghostType === 'heavy') {
      bl(b, b.now, '0,s,=130,.16,.16,=42|.01,t,1850,.14,.05', v)
    } else if (ghostType === 'split') {
      bl(b, b.now + 0.055, '0,s,340,.05,.1,860', v)
    }
  }
  playLevelUpStinger(): void {
    this.run((b) => {
      const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5]
      arp(b, b.now, notes, [0.07, 0.25, 0.06, 's', vary()])
      const tail = notes.length * 0.07
      ns(b, b.now + tail, [0.8, 0.05, 3000, 6000])
      for (let i = 0; i < 5; i++) {
        tone(b, b.now + tail + i * 0.1, ['s', (2000 + i * 500) * vary(0.1), 0.2, 0.03])
      }
    })
  }
  playVictoryFanfare(): void {
    this.run((b) => {
      const [v, notes] = [vary(), [261.63, 329.63, 392, 523.25]]
      arp(b, b.now, notes, [0.1, 0.4, 0.06, 'w', v, undefined, [1, 0.4, 0.04]])
      for (const f of notes) {
        tone(b, b.now + notes.length * 0.1, ['t', f * v, 0.8, 0.06])
      }
    })
  }
}

export const gameAudio = new GameAudio()
