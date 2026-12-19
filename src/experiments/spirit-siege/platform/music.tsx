import { useCallback, useEffect, useRef } from 'react'
import { useAppLifecycle } from '../../shared/platform/device.ts'
import { createNoiseBuffer } from '../../shared/platform/synth.ts'
import { type MusicIntensity, scheduleScoreStep } from './musicScore.ts'

export type { MusicIntensity } from './musicScore.ts'

interface AdaptiveMusicProps {
  readonly isPlaying: boolean
  readonly isMuted?: boolean
  readonly volume?: number
  readonly intensity?: MusicIntensity
  readonly boosted?: boolean
  readonly speedMult?: 1 | 2 | 3
}

const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'] as const
const BPM_BY_MODE: Record<MusicIntensity, number> = { prep: 108, battle: 124, boss: 136 }
const resumeCtx = (ctx: AudioContext): void => void ctx.resume().catch(() => undefined)
const suspendCtx = (ctx: AudioContext): void => void ctx.suspend().catch(() => undefined)
const isPausedState = (ctx: AudioContext | null): boolean => {
  const st = ctx?.state as string | undefined
  return st === 'suspended' || st === 'interrupted'
}

export function AdaptiveMusic({
  isPlaying,
  isMuted = false,
  volume = 0.28,
  intensity = 'prep',
  boosted = false,
  speedMult = 1,
}: AdaptiveMusicProps): null {
  const ctxRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const noiseBufRef = useRef<AudioBuffer | null>(null)
  const timerRef = useRef(0)
  const nextStepTimeRef = useRef(0)
  const stepRef = useRef(0)
  const inBgRef = useRef(false)
  const stateRef = useRef({ isPlaying, muted: isMuted, volume, intensity, boosted, speedMult })
  stateRef.current = { isPlaying, muted: isMuted, volume, intensity, boosted, speedMult }

  const ensureAudio = useCallback((): AudioContext | null => {
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      return ctxRef.current
    }
    const Ctor = (
      typeof globalThis.AudioContext === 'undefined'
        ? Reflect.get(globalThis, 'webkitAudioContext')
        : globalThis.AudioContext
    ) as typeof AudioContext | undefined
    if (!Ctor) {
      return null
    }
    try {
      const ctx = new Ctor()
      const master = ctx.createGain()
      master.gain.setValueAtTime(
        stateRef.current.muted ? 0 : stateRef.current.volume,
        ctx.currentTime,
      )
      master.connect(ctx.destination)
      ctxRef.current = ctx
      masterRef.current = master
      noiseBufRef.current = createNoiseBuffer(ctx, 0.25)
      return ctx
    } catch {
      return null
    }
  }, [])

  useAppLifecycle(
    () => {
      inBgRef.current = true
      if (ctxRef.current?.state === 'running') {
        suspendCtx(ctxRef.current)
      }
    },
    () => {
      inBgRef.current = false
      const ctx = ctxRef.current
      if (ctx && stateRef.current.isPlaying && isPausedState(ctx)) {
        resumeCtx(ctx)
      }
    },
  )

  useEffect(() => {
    const [ctx, master] = [ctxRef.current, masterRef.current]
    if (ctx && master && ctx.state !== 'closed') {
      master.gain.setTargetAtTime(
        isMuted ? 0 : Math.max(0, Math.min(1, volume)),
        Math.max(0, ctx.currentTime),
        0.04,
      )
    }
  }, [isMuted, volume])

  useEffect(() => {
    const unlock = (): void => {
      const ctx = ensureAudio()
      if (ctx && isPausedState(ctx) && stateRef.current.isPlaying) {
        resumeCtx(ctx)
      }
    }
    for (const ev of UNLOCK_EVENTS) {
      globalThis.addEventListener(ev, unlock, { passive: true })
    }
    timerRef.current = globalThis.setInterval(() => {
      const [s, ctx, master] = [stateRef.current, ctxRef.current, masterRef.current]
      if (
        !s.isPlaying ||
        s.muted ||
        inBgRef.current ||
        !(ctx && master) ||
        ctx.state !== 'running'
      ) {
        return
      }
      let speedScale = 1.0
      if (s.speedMult === 3) {
        speedScale = 1.5
      } else if (s.speedMult === 2) {
        speedScale = 1.25
      }
      const stepSec = 60 / (BPM_BY_MODE[s.intensity] * speedScale) / 4
      if (nextStepTimeRef.current < ctx.currentTime - 0.15) {
        nextStepTimeRef.current = ctx.currentTime + 0.05
      }
      while (nextStepTimeRef.current < ctx.currentTime + 0.14) {
        scheduleScoreStep(ctx, master, {
          noiseBuf: noiseBufRef.current,
          step: stepRef.current,
          time: nextStepTimeRef.current,
          mode: s.intensity,
          isBoost: s.boosted,
        })
        nextStepTimeRef.current += stepSec
        stepRef.current = (stepRef.current + 1) % 128
      }
    }, 35)
    return () => {
      globalThis.clearInterval(timerRef.current)
      for (const ev of UNLOCK_EVENTS) {
        globalThis.removeEventListener(ev, unlock)
      }
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => undefined)
        ctxRef.current = null
      }
    }
  }, [ensureAudio])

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
