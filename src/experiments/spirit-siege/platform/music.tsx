import { useCallback, useEffect, useRef } from 'react'
import { useAppLifecycle } from '../../shared/platform/device.ts'
import { type MusicIntensity, scheduleScoreStep } from './musicScore.ts'

export type { MusicIntensity } from './musicScore.ts'

interface AdaptiveMusicProps {
  readonly isPlaying: boolean
  readonly isMuted?: boolean
  readonly volume?: number
  readonly intensity?: MusicIntensity
  readonly boosted?: boolean
}

function getWebkitAudioCtor(): typeof AudioContext | undefined {
  return Reflect.get(globalThis, 'webkitAudioContext') as typeof AudioContext | undefined
}

function resumeCtx(ctx: AudioContext): void {
  void ctx.resume().catch(() => {
    // Ignore resume rejections before user gesture.
  })
}

function suspendCtx(ctx: AudioContext): void {
  void ctx.suspend().catch(() => {
    // Ignore suspend rejections during teardown.
  })
}

export function AdaptiveMusic({
  isPlaying,
  isMuted = false,
  volume = 0.28,
  intensity = 'prep',
  boosted = false,
}: AdaptiveMusicProps): null {
  const ctxRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const noiseBufRef = useRef<AudioBuffer | null>(null)
  const timerRef = useRef<number>(0)
  const nextStepTimeRef = useRef<number>(0)
  const stepRef = useRef<number>(0)
  const inBackgroundRef = useRef(false)

  const stateRef = useRef({
    isPlaying,
    muted: isMuted,
    volume,
    intensity,
    boosted,
  })
  stateRef.current = { isPlaying, muted: isMuted, volume, intensity, boosted }

  const ensureAudio = useCallback((): AudioContext | null => {
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      return ctxRef.current
    }
    const Ctor =
      typeof globalThis.AudioContext === 'undefined'
        ? getWebkitAudioCtor()
        : globalThis.AudioContext
    if (!Ctor) {
      return null
    }

    try {
      const ctx = new Ctor()
      const master = ctx.createGain()
      const initVol = stateRef.current.muted ? 0 : stateRef.current.volume
      master.gain.setValueAtTime(initVol, ctx.currentTime)
      master.connect(ctx.destination)

      const len = Math.floor(ctx.sampleRate * 0.25)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1
      }

      ctxRef.current = ctx
      masterRef.current = master
      noiseBufRef.current = buf
      return ctx
    } catch {
      return null
    }
  }, [])

  // Pause and resume cleanly across browser tab switches and native host backgrounding.
  useAppLifecycle(
    () => {
      inBackgroundRef.current = true
      const ctx = ctxRef.current
      if (ctx && ctx.state === 'running') {
        suspendCtx(ctx)
      }
    },
    () => {
      inBackgroundRef.current = false
      const ctx = ctxRef.current
      const st = ctx?.state as string | undefined
      if (ctx && stateRef.current.isPlaying && (st === 'suspended' || st === 'interrupted')) {
        resumeCtx(ctx)
      }
    },
  )

  // Smooth volume / mute transitions.
  useEffect(() => {
    const ctx = ctxRef.current
    const master = masterRef.current
    if (!(ctx && master) || ctx.state === 'closed') {
      return
    }
    const target = isMuted ? 0 : Math.max(0, Math.min(1, volume))
    master.gain.setTargetAtTime(target, Math.max(0, ctx.currentTime), 0.04)
  }, [isMuted, volume])

  // Global first-gesture WebKit unlock + lookahead scheduler lifecycle.
  useEffect(() => {
    const unlock = (): void => {
      const ctx = ensureAudio()
      const st = ctx?.state as string | undefined
      if (ctx && (st === 'suspended' || st === 'interrupted') && stateRef.current.isPlaying) {
        resumeCtx(ctx)
      }
    }
    globalThis.addEventListener('pointerdown', unlock, { passive: true })
    globalThis.addEventListener('keydown', unlock, { passive: true })
    globalThis.addEventListener('touchstart', unlock, { passive: true })
    globalThis.addEventListener('touchend', unlock, { passive: true })
    globalThis.addEventListener('click', unlock, { passive: true })

    timerRef.current = globalThis.setInterval(() => {
      if (!stateRef.current.isPlaying || stateRef.current.muted || inBackgroundRef.current) {
        return
      }
      const ctx = ctxRef.current
      const master = masterRef.current
      if (!(ctx && master) || ctx.state !== 'running') {
        return
      }

      let bpm = 108
      if (stateRef.current.intensity === 'boss') {
        bpm = 136
      } else if (stateRef.current.intensity === 'battle') {
        bpm = 124
      }
      const stepSec = 60 / bpm / 4

      if (nextStepTimeRef.current < ctx.currentTime - 0.15) {
        nextStepTimeRef.current = ctx.currentTime + 0.05
      }
      while (nextStepTimeRef.current < ctx.currentTime + 0.14) {
        scheduleScoreStep(ctx, master, {
          noiseBuf: noiseBufRef.current,
          step: stepRef.current,
          time: nextStepTimeRef.current,
          mode: stateRef.current.intensity,
          isBoost: stateRef.current.boosted,
        })
        nextStepTimeRef.current += stepSec
        stepRef.current = (stepRef.current + 1) % 128
      }
    }, 35)

    return () => {
      globalThis.clearInterval(timerRef.current)
      globalThis.removeEventListener('pointerdown', unlock)
      globalThis.removeEventListener('keydown', unlock)
      globalThis.removeEventListener('touchstart', unlock)
      globalThis.removeEventListener('touchend', unlock)
      globalThis.removeEventListener('click', unlock)
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {
          // Ignore close rejections on unmount.
        })
        ctxRef.current = null
      }
    }
  }, [ensureAudio])

  // Suspend/resume cleanly on play/pause changes.
  useEffect(() => {
    const ctx = isPlaying ? ensureAudio() : ctxRef.current
    if (!ctx || ctx.state === 'closed') {
      return
    }
    if (isPlaying) {
      if (ctx.state === 'suspended') {
        resumeCtx(ctx)
      }
      nextStepTimeRef.current = ctx.currentTime + 0.05
    } else if (ctx.state === 'running') {
      suspendCtx(ctx)
    }
  }, [isPlaying, ensureAudio])

  return null
}
