import React, { useEffect, useRef } from 'react'

export type MusicIntensity = 'prep' | 'battle' | 'boss'

export interface AdaptiveMusicProps {
  readonly isPlaying: boolean
  readonly isMuted?: boolean
  readonly volume?: number
  readonly intensity?: MusicIntensity
  readonly boosted?: boolean
}

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext
}

// MIDI note helper -> frequency in Hz
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/**
 * Catchy 64-step (4-bar, 16th-note) Gothic-Arcade Score in D Harmonic Minor!
 * Inspired by playful haunted-mansion arcade defense soundtracks:
 * Bouncy pizzicato upright bass, mischievous harpsichord/celesta melody,
 * sparkling high bell counter-arpeggio, snappy drums, and dramatic boss organ chords.
 */
// Chord progression (each 16 steps = 1 bar): Dm | Bb | Gm | A7 (loop A & B variation)
const BASS_STEPS_A: (number | null)[] = [
  // Bar 1 (Dm: D2 - A2 - F2 - A2)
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
  // Bar 2 (Bb: Bb1 - F2 - D2 - F2)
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
  // Bar 3 (Gm: G2 - D2 - Bb2 - D2)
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
  // Bar 4 (A7: A2 - E2 - G2 - C#2)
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

// Playful haunted harpsichord / celesta lead motif (64 steps)
const MELODY_STEPS_A: (number | null)[] = [
  // Bar 1 (Dm)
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
  // Bar 2 (Bb)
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
  // Bar 3 (Gm)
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
  // Bar 4 (A7)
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

// B-section variation (more triumphant & adventurous so the loop feels rich and fresh)
const MELODY_STEPS_B: (number | null)[] = [
  // Bar 5 (Dm high)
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
  // Bar 6 (Bb)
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
  // Bar 7 (Gm)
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
  // Bar 8 (A7 turnaround)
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

// Crisp sparkling bell arpeggio (plays on off-beats during battle & boss)
const ARP_CHORDS: number[][] = [
  [62, 65, 69, 74], // Dm
  [58, 62, 65, 70], // Bb
  [55, 58, 62, 67], // Gm
  [57, 61, 64, 69], // A7
]

// Pipe organ power chords for Boss waves
const BOSS_CHORDS: number[][] = [
  [50, 57, 62], // Dm
  [46, 53, 58], // Bb
  [43, 50, 55], // Gm
  [45, 52, 57], // A
]

export function AdaptiveMusic({
  isPlaying,
  isMuted = false,
  volume = 0.28,
  intensity = 'prep',
  boosted = false,
}: AdaptiveMusicProps) {
  const ctxRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const noiseBufRef = useRef<AudioBuffer | null>(null)
  const timerRef = useRef<number>(0)
  const nextStepTimeRef = useRef<number>(0)
  const stepRef = useRef<number>(0)

  const stateRef = useRef({
    isPlaying,
    muted: isMuted,
    volume,
    intensity,
    boosted,
  })
  stateRef.current = {
    isPlaying,
    muted: isMuted,
    volume,
    intensity,
    boosted,
  }

  // Ensure AudioContext & shared white-noise drum buffer exist
  const ensureAudio = (): AudioContext | null => {
    if (typeof window === 'undefined') return null
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      return ctxRef.current
    }
    const AC = window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext
    if (!AC) return null

    try {
      const ctx = new AC()
      const master = ctx.createGain()
      const initVol = stateRef.current.muted ? 0 : stateRef.current.volume
      master.gain.setValueAtTime(initVol, ctx.currentTime)
      master.connect(ctx.destination)

      // Shared short noise buffer for crisp brushed snare & hi-hat percussion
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
  }

  // Smooth volume / mute transitions
  useEffect(() => {
    const ctx = ctxRef.current
    const master = masterRef.current
    if (!ctx || !master || ctx.state === 'closed') return
    const target = isMuted ? 0 : Math.max(0, Math.min(1, volume))
    master.gain.setTargetAtTime(target, Math.max(0, ctx.currentTime), 0.04)
  }, [isMuted, volume])

  // Global first-gesture iOS/iPadOS/WebKit unlock + scheduler lifecycle
  useEffect(() => {
    const unlock = () => {
      const ctx = ensureAudio()
      const st = ctx?.state as string | undefined
      if (ctx && (st === 'suspended' || st === 'interrupted') && stateRef.current.isPlaying) {
        void ctx.resume().catch(() => {})
      }
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    window.addEventListener('touchstart', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    window.addEventListener('click', unlock, { passive: true })

    const onVisibility = () => {
      const ctx = ctxRef.current
      if (!ctx) return
      const st = ctx.state as string
      if (document.hidden) {
        if (st === 'running') void ctx.suspend().catch(() => {})
      } else if (stateRef.current.isPlaying) {
        if (st === 'suspended' || st === 'interrupted') void ctx.resume().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    // Synthesize individual instrument voices cleanly
    const playTone = (
      ctx: AudioContext,
      out: AudioNode,
      time: number,
      freq: number,
      dur: number,
      vol: number,
      type: OscillatorType,
      cutoff = 2600,
    ) => {
      const osc = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, time)
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(cutoff, time)
      filter.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.28), time + dur)

      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.linearRampToValueAtTime(vol, time + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(out)
      osc.start(time)
      osc.stop(time + dur + 0.02)
    }

    const playKick = (ctx: AudioContext, out: AudioNode, time: number, vol: number) => {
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

    const playHatOrSnare = (
      ctx: AudioContext,
      out: AudioNode,
      time: number,
      isSnare: boolean,
      vol: number,
    ) => {
      const buf = noiseBufRef.current
      if (!buf) return
      const src = ctx.createBufferSource()
      src.buffer = buf
      const filter = ctx.createBiquadFilter()
      filter.type = isSnare ? 'bandpass' : 'highpass'
      filter.frequency.setValueAtTime(isSnare ? 1900 : 6200, time)
      const gain = ctx.createGain()
      const dur = isSnare ? 0.11 : 0.045
      gain.gain.setValueAtTime(vol, time)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)
      src.connect(filter)
      filter.connect(gain)
      gain.connect(out)
      src.start(time)
      src.stop(time + dur + 0.01)
    }

    const scheduleStep = (ctx: AudioContext, out: AudioNode, step: number, time: number) => {
      const { intensity: mode, boosted: isBoost } = stateRef.current
      const barStep = step % 64
      const sectionB = Math.floor(step / 64) % 2 === 1
      const chordIdx = Math.floor(barStep / 16)
      const inBar = barStep % 16

      // 1. Bouncy Pizzicato Upright Bass (always active, deeper in Battle/Boss)
      const bassNote = BASS_STEPS_A[barStep]
      if (bassNote !== null) {
        const bassVol = mode === 'prep' ? 0.14 : mode === 'boss' ? 0.24 : 0.2
        playTone(ctx, out, time, midiToHz(bassNote), 0.22, bassVol, 'triangle', 720)
      }

      // 2. Spooky Harpsichord / Celesta Lead Melody
      const melodyArr = sectionB ? MELODY_STEPS_B : MELODY_STEPS_A
      const leadNote = melodyArr[barStep]
      if (leadNote !== null) {
        // Playful celesta bell layer + crisp harpsichord pluck
        const leadVol = mode === 'prep' ? 0.075 : 0.11
        playTone(
          ctx,
          out,
          time,
          midiToHz(leadNote),
          0.26,
          leadVol,
          mode === 'prep' ? 'sine' : 'sawtooth',
          mode === 'boss' ? 3200 : 2100,
        )
        playTone(ctx, out, time, midiToHz(leadNote + 12), 0.14, leadVol * 0.35, 'triangle', 3600)
      }

      // 3. Sparkling Off-Beat Bell Arpeggio (Active during Battle, Boss, or Speed Boost!)
      if (mode !== 'prep' || isBoost) {
        if (inBar % 2 === 1) {
          const chord = ARP_CHORDS[chordIdx]
          const arpNote = chord[Math.floor(inBar / 2) % chord.length] + (isBoost ? 12 : 0)
          playTone(
            ctx,
            out,
            time,
            midiToHz(arpNote),
            0.14,
            isBoost ? 0.065 : 0.042,
            'triangle',
            3400,
          )
        }
      }

      // 4. Snappy Arcade Percussion Groove (Battle & Boss)
      if (mode === 'battle' || mode === 'boss') {
        if (inBar === 0 || inBar === 8 || (mode === 'boss' && inBar === 10)) {
          playKick(ctx, out, time, mode === 'boss' ? 0.28 : 0.21)
        }
        if (inBar === 4 || inBar === 12) {
          playHatOrSnare(ctx, out, time, true, mode === 'boss' ? 0.13 : 0.095)
        }
        if (inBar % 2 === 0 || mode === 'boss') {
          playHatOrSnare(ctx, out, time, false, inBar % 4 === 2 ? 0.055 : 0.028)
        }
      }

      // 5. Dramatic Gothic Organ Chords on Downbeats during Boss Waves!
      if (mode === 'boss' && (inBar === 0 || inBar === 8)) {
        const chord = BOSS_CHORDS[chordIdx]
        for (const n of chord) {
          playTone(ctx, out, time, midiToHz(n), 0.65, 0.055, 'sawtooth', 1450)
        }
      }
    }

    // Lookahead scheduler runs every 35ms for rock-solid jitter-free musical timing
    timerRef.current = window.setInterval(() => {
      if (!stateRef.current.isPlaying || stateRef.current.muted || document.hidden) return
      const ctx = ctxRef.current
      const master = masterRef.current
      if (!ctx || !master || ctx.state !== 'running') return

      const bpm =
        stateRef.current.intensity === 'boss'
          ? 136
          : stateRef.current.intensity === 'battle'
            ? 124
            : 108
      const stepSec = 60 / bpm / 4 // 16th note duration

      if (nextStepTimeRef.current < ctx.currentTime - 0.15) {
        nextStepTimeRef.current = ctx.currentTime + 0.05
      }
      while (nextStepTimeRef.current < ctx.currentTime + 0.14) {
        scheduleStep(ctx, master, stepRef.current, nextStepTimeRef.current)
        nextStepTimeRef.current += stepSec
        stepRef.current = (stepRef.current + 1) % 128
      }
    }, 35)

    return () => {
      window.clearInterval(timerRef.current)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('touchend', unlock)
      window.removeEventListener('click', unlock)
      document.removeEventListener('visibilitychange', onVisibility)
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {})
        ctxRef.current = null
      }
    }
  }, [])

  // Suspend/resume cleanly on play/pause changes
  useEffect(() => {
    const ctx = isPlaying ? ensureAudio() : ctxRef.current
    if (!ctx || ctx.state === 'closed') return
    if (isPlaying) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }
      nextStepTimeRef.current = ctx.currentTime + 0.05
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => {})
    }
  }, [isPlaying])

  return null
}

export default AdaptiveMusic
