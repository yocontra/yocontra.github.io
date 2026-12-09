import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'
import {
  type AudioBeat,
  cueCoinPickup,
  cueConfirmSelect,
  cueContextDetent,
  cueCrispClick,
  cueDashReady,
  cueDashWhoosh,
  cueDefeatMotif,
  cueErrorBuzz,
  cueFootstepSoft,
  cueHearthTick,
  cueLevelUpStinger,
  cueMidnightChime,
  cuePowerupChime,
  cueUpgradeBuild,
  cueVictoryFanfare,
} from './audioCues.ts'
import {
  cueChairSnap,
  cueEctoCleanse,
  cueEctoSplat,
  cueFeverIgnite,
  cueGhostArrive,
  cueGhostSad,
  cueHauntAlert,
  cueKeepsakeAscend,
  cueKeepsakePickup,
  cueRiftTear,
  cueServeChime,
  cueSpectralBell,
  cueTeaBrew,
} from './audioEvents.ts'

/**
 * Procedural Web Audio SFX engine for Moonbell Manor, extending the shared
 * lifecycle-aware `WebAudioEngineBase` with the manor compressor, low-end warmth,
 * and stereo-spread wooden-manor reverb/echo bus.
 */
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

    // Lush stereo-spread wooden-manor reverb/echo bus
    const delayA = ctx.createDelay(0.6)
    const delayB = ctx.createDelay(0.6)
    delayA.delayTime.setValueAtTime(0.135, now)
    delayB.delayTime.setValueAtTime(0.245, now)
    const fbA = ctx.createGain()
    const fbB = ctx.createGain()
    fbA.gain.setValueAtTime(0.32, now)
    fbB.gain.setValueAtTime(0.26, now)
    const toneFilter = ctx.createBiquadFilter()
    toneFilter.type = 'lowpass'
    toneFilter.frequency.setValueAtTime(2750, now)
    const wetGain = ctx.createGain()
    wetGain.gain.setValueAtTime(0.38, now)
    const reverbSend = ctx.createGain()
    reverbSend.gain.setValueAtTime(0.72, now)

    reverbSend.connect(delayA)
    reverbSend.connect(delayB)
    delayA.connect(toneFilter)
    delayB.connect(toneFilter)
    toneFilter.connect(fbA)
    toneFilter.connect(fbB)
    fbA.connect(delayB)
    fbB.connect(delayA)
    toneFilter.connect(wetGain)
    wetGain.connect(sfxMaster)

    sfxMaster.connect(warmth)
    warmth.connect(compressor)
    compressor.connect(master)
    master.connect(ctx.destination)

    this.reverbSend = reverbSend
  }

  private beat(): AudioBeat | null {
    const r = this.ready()
    if (!r) {
      return null
    }
    return { ctx: r.ctx, out: r.out, reverbSend: this.reverbSend, now: r.now }
  }

  playCrispClick(): void {
    const b = this.beat()
    if (b) {
      cueCrispClick(b)
    }
  }

  playConfirmSelect(): void {
    const b = this.beat()
    if (b) {
      cueConfirmSelect(b)
    }
  }

  playCoinPickup(): void {
    const b = this.beat()
    if (b) {
      cueCoinPickup(b)
    }
  }

  playPowerupChime(): void {
    const b = this.beat()
    if (b) {
      cuePowerupChime(b)
    }
  }

  playLevelUpStinger(): void {
    const b = this.beat()
    if (b) {
      cueLevelUpStinger(b)
    }
  }

  playErrorBuzz(): void {
    const b = this.beat()
    if (b) {
      cueErrorBuzz(b)
    }
  }

  playVictoryFanfare(): void {
    const b = this.beat()
    if (b) {
      cueVictoryFanfare(b)
    }
  }

  playDefeatMotif(): void {
    const b = this.beat()
    if (b) {
      cueDefeatMotif(b)
    }
  }

  playContextDetent(bright = false): void {
    const b = this.beat()
    if (b) {
      cueContextDetent(b, bright)
    }
  }

  playDashReady(): void {
    const b = this.beat()
    if (b) {
      cueDashReady(b)
    }
  }

  playSpectralBell(): void {
    const b = this.beat()
    if (b) {
      cueSpectralBell(b)
    }
  }

  playTeaBrew(offeringIndex = 0): void {
    const b = this.beat()
    if (b) {
      cueTeaBrew(b, offeringIndex)
    }
  }

  playServeChime(streak = 1): void {
    const b = this.beat()
    if (b) {
      cueServeChime(b, streak)
    }
  }

  playKeepsakePickup(): void {
    const b = this.beat()
    if (b) {
      cueKeepsakePickup(b)
    }
  }

  playKeepsakeAscend(): void {
    const b = this.beat()
    if (b) {
      cueKeepsakeAscend(b)
    }
  }

  playChairSnap(): void {
    const b = this.beat()
    if (b) {
      cueChairSnap(b)
    }
  }

  playHauntAlert(): void {
    const b = this.beat()
    if (b) {
      cueHauntAlert(b)
    }
  }

  playEctoSplat(): void {
    const b = this.beat()
    if (b) {
      cueEctoSplat(b)
    }
  }

  playGhostArrive(isVip = false): void {
    const b = this.beat()
    if (b) {
      cueGhostArrive(b, isVip)
    }
  }

  playGhostSad(): void {
    const b = this.beat()
    if (b) {
      cueGhostSad(b)
    }
  }

  playDashWhoosh(): void {
    const b = this.beat()
    if (b) {
      cueDashWhoosh(b)
    }
  }

  playFootstepSoft(inEctoplasm = false): void {
    const b = this.beat()
    if (b) {
      cueFootstepSoft(b, inEctoplasm)
    }
  }

  playUpgradeBuild(): void {
    const b = this.beat()
    if (b) {
      cueUpgradeBuild(b)
    }
  }

  playHearthTick(): void {
    const b = this.beat()
    if (b) {
      cueHearthTick(b)
    }
  }

  playMidnightChime(): void {
    const b = this.beat()
    if (b) {
      cueMidnightChime(b)
    }
  }

  playEctoCleanse(): void {
    const b = this.beat()
    if (b) {
      cueEctoCleanse(b)
    }
  }

  playFeverIgnite(): void {
    const b = this.beat()
    if (b) {
      cueFeverIgnite(b)
    }
  }

  playRiftTear(isVip = false): void {
    const b = this.beat()
    if (b) {
      cueRiftTear(b, isVip)
    }
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio()
