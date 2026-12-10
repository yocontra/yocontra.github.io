import { getHostBridge } from '../host/bridge.ts'
import { playUnlockSilence, reportAudioSessionState, setAudioSessionMode } from './audioSession.ts'

export interface AudioBusNodes {
  readonly ctx: AudioContext
  readonly master: GainNode
  readonly sfxMaster: GainNode
  readonly compressor: DynamicsCompressorNode
}

function getWebkitAudioCtor(): typeof AudioContext | undefined {
  return Reflect.get(globalThis, 'webkitAudioContext') as typeof AudioContext | undefined
}

function resumeAudioContext(ctx: AudioContext, muted: boolean): void {
  void ctx
    .resume()
    .then(() => {
      reportAudioSessionState({ active: !muted && ctx.state === 'running', muted })
    })
    .catch(() => {
      // Ignore resume rejections before user gesture.
    })
}

function suspendAudioContext(ctx: AudioContext, muted: boolean): void {
  void ctx
    .suspend()
    .then(() => {
      reportAudioSessionState({ active: false, muted })
    })
    .catch(() => {
      // Ignore suspend rejections during teardown.
    })
}

/**
 * Shared Web Audio foundation for procedural game sound engines:
 * - Lazy AudioContext creation
 * - Gesture unlock for iOS Safari / Android WebView
 * - Automatic suspend/resume on app background/foreground lifecycle events
 */
export abstract class WebAudioEngineBase {
  protected ctx: AudioContext | null = null
  protected master: GainNode | null = null
  protected sfxMaster: GainNode | null = null
  private readonly flags: {
    muted: boolean
    volume: number
    unlockAttached: boolean
    lifecycleAttached: boolean
  } = {
    muted: false,
    volume: 0.75,
    unlockAttached: false,
    lifecycleAttached: false,
  }

  protected abstract configureChain(nodes: AudioBusNodes): void

  protected ensureContext(): AudioContext | null {
    if (this.ctx) {
      return this.ctx
    }
    const Ctor =
      typeof globalThis.AudioContext === 'undefined'
        ? getWebkitAudioCtor()
        : globalThis.AudioContext
    if (!Ctor) {
      return null
    }
    setAudioSessionMode('playback')
    const ctx = new Ctor()
    const master = ctx.createGain()
    const sfxMaster = ctx.createGain()
    const compressor = ctx.createDynamicsCompressor()

    master.gain.setValueAtTime(this.flags.volume, ctx.currentTime)
    sfxMaster.gain.setValueAtTime(this.flags.muted ? 0 : 1, ctx.currentTime)

    this.ctx = ctx
    this.master = master
    this.sfxMaster = sfxMaster

    this.configureChain({ ctx, master, sfxMaster, compressor })
    this.attachUnlock()
    this.attachLifecycle()
    return ctx
  }

  private attachUnlock(): void {
    if (this.flags.unlockAttached || typeof globalThis.addEventListener !== 'function') {
      return
    }
    this.flags.unlockAttached = true
    const unlock = (): void => {
      const st = this.ctx?.state as string | undefined
      if (this.ctx && (st === 'suspended' || st === 'interrupted')) {
        resumeAudioContext(this.ctx, this.flags.muted)
        playUnlockSilence(this.ctx)
      }
    }
    globalThis.addEventListener('pointerdown', unlock, { passive: true })
    globalThis.addEventListener('touchend', unlock, { passive: true })
    globalThis.addEventListener('keydown', unlock, { passive: true })
    globalThis.addEventListener('click', unlock, { passive: true })
  }

  private attachLifecycle(): void {
    if (this.flags.lifecycleAttached) {
      return
    }
    this.flags.lifecycleAttached = true
    getHostBridge().lifecycle.subscribe((state) => {
      if (!this.ctx) {
        return
      }
      if (state === 'background') {
        if (this.ctx.state === 'running') {
          suspendAudioContext(this.ctx, this.flags.muted)
        }
      } else if (!this.flags.muted && this.ctx.state !== 'running') {
        resumeAudioContext(this.ctx, this.flags.muted)
      }
    })
  }

  protected ready(): { ctx: AudioContext; out: GainNode; now: number } | null {
    const ctx = this.ensureContext()
    if (!(ctx && this.sfxMaster) || this.flags.muted) {
      return null
    }
    if (ctx.state === 'running') {
      reportAudioSessionState({ active: true, muted: false })
    } else {
      resumeAudioContext(ctx, this.flags.muted)
    }
    return { ctx, out: this.sfxMaster, now: ctx.currentTime }
  }

  setVolume(next: number): void {
    this.flags.volume = Math.max(0, Math.min(1, next))
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.flags.volume, this.ctx.currentTime, 0.02)
    }
  }

  setMuted(muted: boolean): void {
    this.flags.muted = muted
    reportAudioSessionState({
      active: !muted && this.ctx?.state === 'running',
      muted,
    })
    if (this.ctx && this.sfxMaster) {
      this.sfxMaster.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02)
    }
  }

  isMuted(): boolean {
    return this.flags.muted
  }

  toggleMute(): boolean {
    this.setMuted(!this.flags.muted)
    return this.flags.muted
  }

  unlock(): void {
    const ctx = this.ensureContext()
    if (ctx && ctx.state !== 'running') {
      resumeAudioContext(ctx, this.flags.muted)
    }
  }
}
