import { useCallback, useEffect, useRef } from 'react'
import { useAppLifecycle } from '../../shared/platform/device.ts'

interface HauntedMusicProps {
  isPlaying: boolean
  isMuted: boolean
  volume?: number
  shiftLevel?: number
  witchingHour?: boolean
}

// D Harmonic Minor haunted-house waltz frequencies (Hz)
const NOTE: Record<string, number> = {
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  Cs4: 277.18,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  Cs5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
}

// 8-bar (24 beats in 3/4 waltz) eerie Victorian haunted mansion progression
const BARS: readonly {
  bass: string
  chord: readonly [string, string, string]
  melody: readonly (string | null)[]
  theremin?: string
}[] = [
  {
    bass: 'D2',
    chord: ['D3', 'F3', 'A3'],
    melody: ['A4', 'F4', 'D5', 'A4', 'Bb4', 'A4'],
  },
  {
    bass: 'A2',
    chord: ['Cs3', 'E3', 'A3'],
    melody: ['G4', 'E4', 'Cs5', 'A4', 'G4', 'E4'],
  },
  {
    bass: 'D2',
    chord: ['D3', 'F3', 'A3'],
    melody: ['F4', 'A4', 'D5', 'F5', 'E5', 'D5'],
    theremin: 'A5',
  },
  {
    bass: 'G2',
    chord: ['G3', 'Bb3', 'D4'],
    melody: ['Bb4', 'G4', 'D5', 'Bb4', 'A4', 'G4'],
  },
  {
    bass: 'Bb2',
    chord: ['D3', 'F3', 'Bb3'],
    melody: ['F4', 'D4', 'Bb4', 'A4', 'G4', 'F4'],
  },
  {
    bass: 'G2',
    chord: ['G3', 'Bb3', 'D4'],
    melody: ['G4', 'Bb4', 'D5', 'G5', 'F5', 'E5'],
    theremin: 'Bb5',
  },
  {
    bass: 'A2',
    chord: ['Cs3', 'E3', 'A3'],
    melody: ['E5', 'Cs5', 'A4', 'G4', 'A4', 'Cs5'],
  },
  {
    bass: 'A2',
    chord: ['D3', 'F3', 'A3'],
    melody: ['D5', null, 'A4', 'F4', 'E4', null],
  },
]

interface MusicAudioNodes {
  ctx: AudioContext
  master: GainNode
  echoSend: GainNode
}

function getAudioConstructor(): typeof AudioContext | undefined {
  if (typeof globalThis.AudioContext !== 'undefined') {
    return globalThis.AudioContext
  }
  return Reflect.get(globalThis, 'webkitAudioContext') as typeof AudioContext | undefined
}

function createMusicAudioGraph(): MusicAudioNodes | null {
  const Ctor = getAudioConstructor()
  if (!Ctor) {
    return null
  }
  const ctx = new Ctor()
  const now = ctx.currentTime
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.0001, now)
  master.connect(ctx.destination)

  // Dark gothic hall delay/echo network
  const d1 = ctx.createDelay(0.8)
  const d2 = ctx.createDelay(0.8)
  d1.delayTime.setValueAtTime(0.24, now)
  d2.delayTime.setValueAtTime(0.39, now)
  const fb1 = ctx.createGain()
  const fb2 = ctx.createGain()
  fb1.gain.setValueAtTime(0.32, now)
  fb2.gain.setValueAtTime(0.26, now)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(1950, now)
  const wet = ctx.createGain()
  wet.gain.setValueAtTime(0.42, now)
  const echoSend = ctx.createGain()
  echoSend.gain.setValueAtTime(0.7, now)

  echoSend.connect(d1)
  echoSend.connect(d2)
  d1.connect(lp)
  d2.connect(lp)
  lp.connect(fb1)
  lp.connect(fb2)
  fb1.connect(d2)
  fb2.connect(d1)
  lp.connect(wet)
  wet.connect(master)

  // Subtle continuous haunted-house draft whisper
  const bufLen = ctx.sampleRate * 2
  const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
  const ch = noiseBuf.getChannelData(0)
  for (let i = 0; i < bufLen; i++) {
    ch[i] = Math.random() * 2 - 1
  }
  const noiseSrc = ctx.createBufferSource()
  noiseSrc.buffer = noiseBuf
  noiseSrc.loop = true
  const windFilter = ctx.createBiquadFilter()
  windFilter.type = 'bandpass'
  windFilter.frequency.setValueAtTime(420, now)
  windFilter.Q.setValueAtTime(4.2, now)
  const windGain = ctx.createGain()
  windGain.gain.setValueAtTime(0.018, now)
  noiseSrc.connect(windFilter)
  windFilter.connect(windGain)
  windGain.connect(master)
  noiseSrc.start()

  return { ctx, master, echoSend }
}

interface MusicVoiceOptions {
  readonly freq: number
  readonly dur: number
  readonly peak: number
  readonly type: OscillatorType
  readonly attack?: number
  readonly useEcho?: boolean
  readonly freqTo?: number
}

function lowpassCutoffForOsc(type: OscillatorType): number {
  if (type === 'sawtooth') {
    return 950
  }
  if (type === 'square') {
    return 1400
  }
  return 3200
}

function playMusicVoice(nodes: MusicAudioNodes, opts: MusicVoiceOptions): void {
  const { ctx, master, echoSend } = nodes
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const attack = opts.attack ?? 0.015
  const useEcho = opts.useEcho ?? true

  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.freq, now)
  if (opts.freqTo) {
    osc.frequency.exponentialRampToValueAtTime(opts.freqTo, now + opts.dur)
  }

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(lowpassCutoffForOsc(opts.type), now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(opts.peak, now + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  if (useEcho) {
    gain.connect(echoSend)
  }
  osc.start(now)
  osc.stop(now + opts.dur + 0.05)
}

function scheduleBarStep(nodes: MusicAudioNodes, stepIndex: number, lvl: number): void {
  const step = stepIndex % (BARS.length * 6)
  const barIdx = Math.floor(step / 6)
  const sub = step % 6
  const bar = BARS[barIdx]

  // 1. Eerie Music-Box Celesta
  const melNote = bar.melody[sub]
  if (melNote && NOTE[melNote]) {
    const f = NOTE[melNote]
    playMusicVoice(nodes, { freq: f, dur: 0.72, peak: 0.14, type: 'sine', attack: 0.005 })
    playMusicVoice(nodes, {
      freq: f * 2.004,
      dur: 0.32,
      peak: 0.032,
      type: 'triangle',
      attack: 0.004,
    })
  }

  // 2. Pizzicato Haunted Waltz Bass & Chords
  if (sub === 0) {
    const bf = NOTE[bar.bass]
    if (bf) {
      playMusicVoice(nodes, {
        freq: bf,
        dur: 0.45,
        peak: 0.24,
        type: 'triangle',
        attack: 0.008,
        useEcho: false,
      })
      for (const cn of bar.chord) {
        const cf = NOTE[cn]
        if (cf) {
          playMusicVoice(nodes, {
            freq: cf,
            dur: 1.55,
            peak: 0.032,
            type: 'sawtooth',
            attack: 0.16,
          })
        }
      }
    }
  } else if (sub === 2 || sub === 4) {
    for (const cn of bar.chord) {
      const cf = NOTE[cn]
      if (cf) {
        playMusicVoice(nodes, {
          freq: cf * 2,
          dur: 0.26,
          peak: 0.045,
          type: 'triangle',
          attack: 0.006,
        })
      }
    }
  }

  // 3. Spooky Ghostly Theremin Glide
  if (sub === 0 && bar.theremin && NOTE[bar.theremin]) {
    const tf = NOTE[bar.theremin]
    playMusicVoice(nodes, {
      freq: tf * 0.94,
      dur: 1.35,
      peak: lvl >= 2 ? 0.038 : 0.022,
      type: 'sine',
      attack: 0.3,
      freqTo: tf * 1.02,
    })
  }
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

/**
 * Procedural Web Audio spooky haunted-house midnight waltz:
 * eerie music-box celesta, gothic pipe organ pads, pizzicato bass,
 * subtle spectral theremin & haunted hallway breeze.
 */
export function HauntedMusic({
  isPlaying,
  isMuted,
  volume = 0.34,
  shiftLevel = 1,
  witchingHour = false,
}: HauntedMusicProps): null {
  const nodesRef = useRef<MusicAudioNodes | null>(null)
  const stepRef = useRef(0)
  const stateRef = useRef({ isPlaying, isMuted, volume, shiftLevel, witchingHour })
  stateRef.current = { isPlaying, isMuted, volume, shiftLevel, witchingHour }

  const handleBackground = useCallback(() => {
    const ctx = nodesRef.current?.ctx
    if (ctx && ctx.state === 'running') {
      suspendCtx(ctx)
    }
  }, [])

  const handleForeground = useCallback(() => {
    const ctx = nodesRef.current?.ctx
    if (ctx && stateRef.current.isPlaying && !stateRef.current.isMuted && ctx.state !== 'running') {
      resumeCtx(ctx)
    }
  }, [])

  useAppLifecycle(handleBackground, handleForeground)

  useEffect(() => {
    let timerId: ReturnType<typeof globalThis.setTimeout> | null = null
    let disposed = false

    const ensureAudio = (): MusicAudioNodes | null => {
      if (disposed) {
        return null
      }
      if (!nodesRef.current) {
        nodesRef.current = createMusicAudioGraph()
      }
      const nodes = nodesRef.current
      if (nodes && nodes.ctx.state === 'suspended') {
        resumeCtx(nodes.ctx)
      }
      return nodes
    }

    const tick = (): void => {
      if (disposed) {
        return
      }
      const {
        isPlaying: active,
        isMuted: muted,
        volume: vol,
        shiftLevel: lvl,
        witchingHour: witching,
      } = stateRef.current
      const nodes = nodesRef.current

      if (nodes) {
        const targetGain = active && !muted ? Math.max(0.001, vol * 0.72) : 0.0001
        nodes.master.gain.setTargetAtTime(targetGain, nodes.ctx.currentTime, 0.12)
      }

      if (active && !muted && nodes && nodes.ctx.state === 'running') {
        scheduleBarStep(nodes, stepRef.current, lvl)
        stepRef.current += 1
      }

      const baseStepMs = Math.max(265, 322 - (lvl - 1) * 12)
      const stepMs = witching ? Math.max(205, baseStepMs - 52) : baseStepMs
      timerId = globalThis.setTimeout(tick, stepMs)
    }

    const unlock = (): void => {
      ensureAudio()
    }

    globalThis.addEventListener('pointerdown', unlock, { passive: true })
    globalThis.addEventListener('keydown', unlock, { passive: true })

    if (stateRef.current.isPlaying && !stateRef.current.isMuted) {
      ensureAudio()
    }
    timerId = globalThis.setTimeout(tick, 180)

    return () => {
      disposed = true
      if (timerId !== null) {
        globalThis.clearTimeout(timerId)
      }
      globalThis.removeEventListener('pointerdown', unlock)
      globalThis.removeEventListener('keydown', unlock)
      if (nodesRef.current) {
        void nodesRef.current.ctx.close().catch(() => {
          // Ignore close rejections on unmount.
        })
        nodesRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const nodes = nodesRef.current
    if (!nodes) {
      return
    }
    if (isPlaying && !isMuted && nodes.ctx.state === 'suspended') {
      resumeCtx(nodes.ctx)
    }
    const target = isPlaying && !isMuted ? Math.max(0.001, volume * 0.72) : 0.0001
    nodes.master.gain.setTargetAtTime(target, nodes.ctx.currentTime, 0.1)
  }, [isPlaying, isMuted, volume])

  return null
}
