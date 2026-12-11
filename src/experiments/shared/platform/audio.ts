import { getHostBridge } from '../host/bridge.ts'
import { playUnlockSilence, reportAudioSessionState, setAudioSessionMode } from './audioSession.ts'

export interface AudioBusNodes {
  readonly ctx: AudioContext
  readonly master: GainNode
  readonly sfxMaster: GainNode
  readonly compressor: DynamicsCompressorNode
}

function resumeCtx(ctx: AudioContext, muted: boolean): void {
  void ctx
    .resume()
    .then(() => reportAudioSessionState({ active: !muted && ctx.state === 'running', muted }))
    .catch(() => undefined)
}

function suspendCtx(ctx: AudioContext, muted: boolean): void {
  void ctx
    .suspend()
    .then(() => reportAudioSessionState({ active: false, muted }))
    .catch(() => undefined)
}

/** Shared Web Audio foundation with iOS/Android gesture unlock and lifecycle pause/resume. */
export abstract class WebAudioEngineBase {
  protected ctx: AudioContext | null = null
  protected master: GainNode | null = null
  protected sfxMaster: GainNode | null = null
  private muted: boolean
  private volume: number
  private unlockAttached: boolean
  private lifecycleAttached: boolean

  constructor() {
    this.muted = false
    this.volume = 0.75
    this.unlockAttached = false
    this.lifecycleAttached = false
  }

  protected abstract configureChain(nodes: AudioBusNodes): void

  protected ensureContext(): AudioContext | null {
    if (this.ctx) {
      return this.ctx
    }
    const Ctor =
      typeof globalThis.AudioContext === 'undefined'
        ? (Reflect.get(globalThis, 'webkitAudioContext') as typeof AudioContext | undefined)
        : globalThis.AudioContext
    if (!Ctor) {
      return null
    }
    setAudioSessionMode('playback')
    const ctx = new Ctor()
    const master = ctx.createGain()
    const sfxMaster = ctx.createGain()
    const compressor = ctx.createDynamicsCompressor()
    master.gain.setValueAtTime(this.volume, ctx.currentTime)
    sfxMaster.gain.setValueAtTime(this.muted ? 0 : 1, ctx.currentTime)
    this.ctx = ctx
    this.master = master
    this.sfxMaster = sfxMaster
    this.configureChain({ ctx, master, sfxMaster, compressor })
    this.attachUnlock()
    this.attachLifecycle()
    return ctx
  }

  private attachUnlock(): void {
    if (this.unlockAttached || typeof globalThis.addEventListener !== 'function') {
      return
    }
    this.unlockAttached = true
    const unlock = (): void => {
      const st = this.ctx?.state as string | undefined
      if (this.ctx && (st === 'suspended' || st === 'interrupted')) {
        resumeCtx(this.ctx, this.muted)
        playUnlockSilence(this.ctx)
      }
    }
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) {
      globalThis.addEventListener(ev, unlock, { passive: true })
    }
  }

  private attachLifecycle(): void {
    if (this.lifecycleAttached) {
      return
    }
    this.lifecycleAttached = true
    getHostBridge().lifecycle.subscribe((state) => {
      if (!this.ctx) {
        return
      }
      if (state === 'background') {
        if (this.ctx.state === 'running') {
          suspendCtx(this.ctx, this.muted)
        }
      } else if (!this.muted && this.ctx.state !== 'running') {
        resumeCtx(this.ctx, this.muted)
      }
    })
  }

  protected ready(): { ctx: AudioContext; out: GainNode; now: number } | null {
    const ctx = this.ensureContext()
    if (!(ctx && this.sfxMaster) || this.muted) {
      return null
    }
    if (ctx.state === 'running') {
      reportAudioSessionState({ active: true, muted: false })
    } else {
      resumeCtx(ctx, this.muted)
    }
    return { ctx, out: this.sfxMaster, now: ctx.currentTime }
  }

  setVolume(next: number): void {
    this.volume = Math.max(0, Math.min(1, next))
    this.master?.gain.setTargetAtTime(this.volume, this.master.context.currentTime, 0.02)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    reportAudioSessionState({ active: !muted && this.ctx?.state === 'running', muted })
    this.sfxMaster?.gain.setTargetAtTime(muted ? 0 : 1, this.sfxMaster.context.currentTime, 0.02)
  }

  isMuted(): boolean {
    return this.muted
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted)
    return this.muted
  }

  unlock(): void {
    const ctx = this.ensureContext()
    if (ctx && ctx.state !== 'running') {
      resumeCtx(ctx, this.muted)
    }
  }
}
