import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'
import type { TowerType } from '../types.ts'
import {
  type AudioBeat,
  cueAlchSplash,
  cueFireCast,
  cueGhostBanishBoss,
  cueGhostBanishStandard,
  cueGoldenWispCatch,
  cueHitImpact,
  cueIceBreakCombo,
  cueIceChime,
  cueShockChainCombo,
  cueSniperCrack,
  cueSunBlast,
  cueSunCast,
  cueSwordClash,
  cueTowerBuild,
  cueTowerSell,
  cueTowerUpgrade,
  cueWaveClear,
  cueZapArc,
  synthBlip,
  synthNoiseBurst,
  varyPitch,
} from './audioCues.ts'

class GameAudio extends WebAudioEngineBase {
  popChainStep = 0
  private lastPopAt = -10
  private readonly lastSfxTime: Record<string, number> = {}

  constructor() {
    super()
    this.setVolume(0.78)
  }

  protected override configureChain({ ctx, master, sfxMaster, compressor }: AudioBusNodes): void {
    compressor.threshold.setValueAtTime(-14, ctx.currentTime)
    compressor.knee.setValueAtTime(18, ctx.currentTime)
    compressor.ratio.setValueAtTime(4.5, ctx.currentTime)
    compressor.attack.setValueAtTime(0.004, ctx.currentTime)
    compressor.release.setValueAtTime(0.14, ctx.currentTime)

    // Subtle warm haunted-courtyard acoustic echo bus
    const echoSend = ctx.createGain()
    const delay = ctx.createDelay(0.5)
    const echoFilter = ctx.createBiquadFilter()
    const echoFeedback = ctx.createGain()
    delay.delayTime.setValueAtTime(0.075, ctx.currentTime)
    echoFilter.type = 'lowpass'
    echoFilter.frequency.setValueAtTime(2200, ctx.currentTime)
    echoFeedback.gain.setValueAtTime(0.24, ctx.currentTime)
    echoSend.gain.setValueAtTime(0.16, ctx.currentTime)

    sfxMaster.connect(compressor)
    sfxMaster.connect(echoSend)
    echoSend.connect(delay)
    delay.connect(echoFilter)
    echoFilter.connect(compressor)
    echoFilter.connect(echoFeedback)
    echoFeedback.connect(delay)

    compressor.connect(master)
    master.connect(ctx.destination)
  }

  resume(): void {
    this.unlock()
  }

  getMuteState(): boolean {
    return this.isMuted()
  }

  private begin(): AudioBeat | null {
    return this.ready()
  }

  private canPlay(tag: string, minGapSec: number, now: number): boolean {
    const prev = this.lastSfxTime[tag] ?? -10
    if (now - prev < minGapSec) {
      return false
    }
    this.lastSfxTime[tag] = now
    return true
  }

  playTone(o: {
    type?: OscillatorType
    freq: number
    freqTo?: number
    dur?: number
    gain?: number
  }): void {
    const b = this.begin()
    if (!b) {
      return
    }
    synthBlip(b, b.now, {
      type: o.type,
      freq: o.freq,
      freqTo: o.freqTo,
      dur: o.dur ?? 0.15,
      gain: o.gain,
    })
  }

  playSwordClash(): void {
    const b = this.begin()
    if (b) {
      cueSwordClash(b)
    }
  }

  playFireCast(level = 1): void {
    const b = this.begin()
    if (b && this.canPlay('fire', 0.065, b.now)) {
      cueFireCast(b, level)
    }
  }

  playIceChime(level = 1): void {
    const b = this.begin()
    if (b && this.canPlay('ice', 0.075, b.now)) {
      cueIceChime(b, level)
    }
  }

  playZapArc(jumps = 2): void {
    const b = this.begin()
    if (b && this.canPlay('zap', 0.07, b.now)) {
      cueZapArc(b, jumps)
    }
  }

  playSunCast(): void {
    const b = this.begin()
    if (b && this.canPlay('suncast', 0.08, b.now)) {
      cueSunCast(b)
    }
  }

  playSunBlast(level = 1): void {
    const b = this.begin()
    if (b && this.canPlay('sun', 0.08, b.now)) {
      cueSunBlast(b, level)
    }
  }

  playSniperCrack(level = 1): void {
    const b = this.begin()
    if (b && this.canPlay('sniper', 0.055, b.now)) {
      cueSniperCrack(b, level)
    }
  }

  playAlchSplash(level = 1): void {
    const b = this.begin()
    if (b && this.canPlay('alch', 0.07, b.now)) {
      cueAlchSplash(b, level)
    }
  }

  playHitImpact(type: TowerType, armorBlocked = false): void {
    const b = this.begin()
    if (!(b && this.canPlay(armorBlocked ? 'clink' : `hit_${type}`, 0.055, b.now))) {
      return
    }
    cueHitImpact(b, type, armorBlocked)
  }

  playIceBreakCombo(streak = 1): void {
    const b = this.begin()
    if (b && this.canPlay('icebreak', 0.09, b.now)) {
      cueIceBreakCombo(b, streak)
    }
  }

  playShockChainCombo(streak = 1): void {
    const b = this.begin()
    if (b && this.canPlay('shockchain', 0.09, b.now)) {
      cueShockChainCombo(b, streak)
    }
  }

  playShockBellPower(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch(0.025)
    synthBlip(b, b.now, { type: 'sine', freq: 196 * v, dur: 1.15, gain: 0.22 })
    synthBlip(b, b.now, { type: 'triangle', freq: 392 * v, dur: 0.9, gain: 0.12 })
    synthBlip(b, b.now, { type: 'sine', freq: 466.16 * v, dur: 0.72, gain: 0.09 })
    synthBlip(b, b.now, { type: 'sine', freq: 783.99 * v, dur: 0.5, gain: 0.06 })
    synthBlip(b, b.now, { type: 'sine', freq: 1174.66 * v, dur: 0.34, gain: 0.04 })
    synthBlip(b, b.now, { type: 'sine', freq: 118 * v, freqTo: 28 * v, dur: 0.42, gain: 0.28 })
    synthNoiseBurst(b, b.now, { dur: 0.35, gain: 0.2, from: 1800, to: 85 })
  }

  playSpeedBoostPower(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    synthBlip(b, b.now, { type: 'sine', freq: 146.83, freqTo: 293.66, dur: 0.32, gain: 0.14 })
    const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98]
    for (let idx = 0; idx < notes.length; idx++) {
      const f = notes[idx]
      synthBlip(b, b.now + idx * 0.038, { type: 'triangle', freq: f, dur: 0.28, gain: 0.08 })
      synthBlip(b, b.now + idx * 0.038, { type: 'sine', freq: f * 2, dur: 0.18, gain: 0.035 })
    }
  }

  playGhostBanish(isBoss = false, ghostType?: string): void {
    const b = this.begin()
    if (!(b && (isBoss || this.canPlay('banish', 0.048, b.now)))) {
      return
    }
    if (isBoss) {
      cueGhostBanishBoss(b)
      return
    }
    this.popChainStep = b.now - this.lastPopAt < 0.72 ? Math.min(7, this.popChainStep + 1) : 0
    this.lastPopAt = b.now
    cueGhostBanishStandard(b, this.popChainStep, ghostType)
  }

  playTowerBuild(type?: TowerType): void {
    const b = this.begin()
    if (b) {
      cueTowerBuild(b, type)
    }
  }

  playTowerUpgrade(level = 2): void {
    const b = this.begin()
    if (b) {
      cueTowerUpgrade(b, level)
    }
  }

  playTowerSell(): void {
    const b = this.begin()
    if (b) {
      cueTowerSell(b)
    }
  }

  playGoldenWispCatch(): void {
    const b = this.begin()
    if (b) {
      cueGoldenWispCatch(b)
    }
  }

  playWaveClear(): void {
    const b = this.begin()
    if (b) {
      cueWaveClear(b)
    }
  }

  playBossRoar(): void {
    const b = this.begin()
    if (!(b && this.canPlay('bossroar', 0.8, b.now))) {
      return
    }
    synthBlip(b, b.now, { type: 'sawtooth', freq: 98, freqTo: 73.42, dur: 0.72, gain: 0.12 })
    synthBlip(b, b.now, { type: 'sine', freq: 110, freqTo: 55, dur: 0.78, gain: 0.22 })
    synthBlip(b, b.now + 0.05, {
      type: 'triangle',
      freq: 146.83,
      freqTo: 138.59,
      dur: 0.65,
      gain: 0.1,
    })
    synthNoiseBurst(b, b.now, { dur: 0.48, gain: 0.12, from: 600, to: 110 })
  }

  playPerkPick(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    synthNoiseBurst(b, b.now, { dur: 0.05, gain: 0.08, from: 3200, to: 900 })
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    for (let i = 0; i < notes.length; i++) {
      synthBlip(b, b.now + 0.02 + i * 0.048, {
        type: 'triangle',
        freq: notes[i],
        dur: 0.28,
        gain: 0.085,
      })
    }
  }

  playWaveHorn(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    synthBlip(b, b.now, { type: 'sine', freq: 146.83, dur: 0.48, gain: 0.14 })
    synthBlip(b, b.now, { type: 'sawtooth', freq: 196, freqTo: 192, dur: 0.45, gain: 0.065 })
    synthBlip(b, b.now, { type: 'triangle', freq: 293.66, dur: 0.5, gain: 0.11 })
    synthBlip(b, b.now + 0.13, { type: 'sine', freq: 440, dur: 0.44, gain: 0.09 })
    synthBlip(b, b.now + 0.23, { type: 'sine', freq: 587.33, dur: 0.48, gain: 0.08 })
  }

  playHouseAlarm(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    synthBlip(b, b.now, { type: 'sine', freq: 118, freqTo: 34, dur: 0.28, gain: 0.3 })
    synthNoiseBurst(b, b.now, { dur: 0.2, gain: 0.2, from: 820, to: 95 })
    synthBlip(b, b.now + 0.04, { type: 'sawtooth', freq: 185, freqTo: 122, dur: 0.28, gain: 0.13 })
    synthBlip(b, b.now + 0.12, { type: 'triangle', freq: 155, freqTo: 110, dur: 0.26, gain: 0.1 })
  }

  playCrispClick(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch(0.03)
    synthBlip(b, b.now, {
      type: 'triangle',
      freq: 920 * v,
      freqTo: 420 * v,
      dur: 0.022,
      gain: 0.11,
    })
    synthBlip(b, b.now, { type: 'sine', freq: 1840 * v, dur: 0.014, gain: 0.045 })
  }

  playConfirmSelect(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    synthBlip(b, b.now, { type: 'sine', freq: 523.25 * v, dur: 0.1, gain: 0.08 })
    synthBlip(b, b.now + 0.08, { type: 'sine', freq: 783.99 * v, dur: 0.15, gain: 0.1 })
  }

  playErrorBuzz(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    synthBlip(b, b.now, { type: 'sawtooth', freq: 150 * v, dur: 0.2, gain: 0.08 })
    synthBlip(b, b.now, { type: 'sawtooth', freq: 159 * v, dur: 0.2, gain: 0.08 })
  }

  playCoinPickup(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    synthBlip(b, b.now, { type: 'square', freq: 987.77 * v, dur: 0.1, gain: 0.08 })
    synthBlip(b, b.now + 0.08, { type: 'square', freq: 1318.51 * v, dur: 0.2, gain: 0.08 })
  }

  playPowerupChime(): void {
    const b = this.begin()
    if (b === null) {
      return
    }
    const v = varyPitch()
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]
    for (let i = 0; i < notes.length; i++) {
      synthBlip(b, b.now + i * 0.06, { type: 'sine', freq: notes[i] * v, dur: 0.15, gain: 0.06 })
    }
  }

  playLevelUpStinger(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5]
    for (let i = 0; i < notes.length; i++) {
      synthBlip(b, b.now + i * 0.07, { type: 'sine', freq: notes[i] * v, dur: 0.25, gain: 0.06 })
    }
    const tailTime = notes.length * 0.07
    synthNoiseBurst(b, b.now + tailTime, { dur: 0.8, gain: 0.05, from: 3000, to: 6000 })
    for (let i = 0; i < 5; i++) {
      synthBlip(b, b.now + tailTime + i * 0.1, {
        type: 'sine',
        freq: (2000 + i * 500) * varyPitch(0.1),
        dur: 0.2,
        gain: 0.03,
      })
    }
  }

  playVictoryFanfare(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    const notes = [261.63, 329.63, 392.0, 523.25]
    for (let i = 0; i < notes.length; i++) {
      const freq = notes[i]
      synthBlip(b, b.now + i * 0.1, { type: 'sawtooth', freq: freq * v, dur: 0.4, gain: 0.06 })
      synthBlip(b, b.now + i * 0.1, { type: 'sine', freq: freq * v, dur: 0.4, gain: 0.04 })
    }
    const chordTime = notes.length * 0.1
    for (const freq of notes) {
      synthBlip(b, b.now + chordTime, { type: 'triangle', freq: freq * v, dur: 0.8, gain: 0.06 })
    }
  }

  playDefeatMotif(): void {
    const b = this.begin()
    if (!b) {
      return
    }
    const v = varyPitch()
    const notes = [311.13, 261.63, 246.94, 196.0]
    for (let i = 0; i < notes.length; i++) {
      const freq = notes[i]
      synthBlip(b, b.now + i * 0.15, { type: 'sawtooth', freq: freq * v, dur: 0.3, gain: 0.08 })
      synthBlip(b, b.now + i * 0.15, {
        type: 'sine',
        freq: freq * 0.5 * v,
        dur: 0.35,
        gain: 0.06,
      })
    }
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio()
