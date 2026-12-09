import { useEffect, useRef } from 'react'

export interface HauntedMusicProps {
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
}: HauntedMusicProps) {
  const ctxRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const echoRef = useRef<GainNode | null>(null)
  const stepRef = useRef(0)
  const stateRef = useRef({
    isPlaying,
    isMuted,
    volume,
    shiftLevel,
    witchingHour,
  })
  stateRef.current = { isPlaying, isMuted, volume, shiftLevel, witchingHour }

  useEffect(() => {
    let timerId: number | null = null
    let disposed = false

    const ensureAudio = () => {
      if (disposed) return null
      if (!ctxRef.current && typeof window !== 'undefined') {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AC) return null
        const ctx = new AC()
        const master = ctx.createGain()
        master.gain.setValueAtTime(0.0001, ctx.currentTime)
        master.connect(ctx.destination)

        // Dark gothic hall delay/echo network
        const d1 = ctx.createDelay(0.8)
        const d2 = ctx.createDelay(0.8)
        d1.delayTime.setValueAtTime(0.24, ctx.currentTime)
        d2.delayTime.setValueAtTime(0.39, ctx.currentTime)
        const fb1 = ctx.createGain()
        const fb2 = ctx.createGain()
        fb1.gain.setValueAtTime(0.32, ctx.currentTime)
        fb2.gain.setValueAtTime(0.26, ctx.currentTime)
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(1950, ctx.currentTime)
        const wet = ctx.createGain()
        wet.gain.setValueAtTime(0.42, ctx.currentTime)
        const send = ctx.createGain()
        send.gain.setValueAtTime(0.7, ctx.currentTime)

        send.connect(d1)
        send.connect(d2)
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
        windFilter.frequency.setValueAtTime(420, ctx.currentTime)
        windFilter.Q.setValueAtTime(4.2, ctx.currentTime)
        const windGain = ctx.createGain()
        windGain.gain.setValueAtTime(0.018, ctx.currentTime)
        noiseSrc.connect(windFilter)
        windFilter.connect(windGain)
        windGain.connect(master)
        noiseSrc.start()

        ctxRef.current = ctx
        masterRef.current = master
        echoRef.current = send
      }
      const ctx = ctxRef.current
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
      return ctx
    }

    const playVoice = (
      ctx: AudioContext,
      freq: number,
      dur: number,
      peak: number,
      type: OscillatorType,
      attack = 0.015,
      useEcho = true,
      freqTo?: number,
    ) => {
      const master = masterRef.current
      if (!master) return
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(freq, now)
      if (freqTo) {
        osc.frequency.exponentialRampToValueAtTime(freqTo, now + dur)
      }

      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(
        type === 'sawtooth' ? 950 : type === 'square' ? 1400 : 3200,
        now,
      )

      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(peak, now + attack)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(master)
      if (useEcho && echoRef.current) {
        gain.connect(echoRef.current)
      }
      osc.start(now)
      osc.stop(now + dur + 0.05)
    }

    const tick = () => {
      if (disposed) return
      const {
        isPlaying: active,
        isMuted: muted,
        volume: vol,
        shiftLevel: lvl,
        witchingHour: witching,
      } = stateRef.current
      const ctx = ctxRef.current
      const master = masterRef.current

      if (ctx && master) {
        const targetGain = active && !muted ? Math.max(0.001, vol * 0.72) : 0.0001
        master.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.12)
      }

      if (active && !muted && ctx && ctx.state === 'running') {
        const step = stepRef.current % (BARS.length * 6)
        const barIdx = Math.floor(step / 6)
        const sub = step % 6 // 6 eighth-notes per 3/4 waltz bar
        const bar = BARS[barIdx]

        // 1. Eerie Music-Box Celesta (delicate chime + slightly detuned ghost overtone)
        const melNote = bar.melody[sub]
        if (melNote && NOTE[melNote]) {
          const f = NOTE[melNote]
          playVoice(ctx, f, 0.72, 0.14, 'sine', 0.005, true)
          playVoice(ctx, f * 2.004, 0.32, 0.032, 'triangle', 0.004, true)
        }

        // 2. Pizzicato Haunted Waltz Bass & Chords (Oom - pah - pah)
        if (sub === 0) {
          const bf = NOTE[bar.bass]
          if (bf) {
            playVoice(ctx, bf, 0.45, 0.24, 'triangle', 0.008, false)
            // Soft gothic pipe organ pad sustained across the bar
            bar.chord.forEach((cn) => {
              const cf = NOTE[cn]
              if (cf) {
                playVoice(ctx, cf, 1.55, 0.032, 'sawtooth', 0.16, true)
              }
            })
          }
        } else if (sub === 2 || sub === 4) {
          // Haunted harpsichord/pizzicato off-beat chords
          bar.chord.forEach((cn) => {
            const cf = NOTE[cn]
            if (cf) {
              playVoice(ctx, cf * 2, 0.26, 0.045, 'triangle', 0.006, true)
            }
          })
        }

        // 3. Spooky Ghostly Theremin Glide (enters softly on designated bars)
        if (sub === 0 && bar.theremin && NOTE[bar.theremin]) {
          const tf = NOTE[bar.theremin]
          playVoice(ctx, tf * 0.94, 1.35, lvl >= 2 ? 0.038 : 0.022, 'sine', 0.3, true, tf * 1.02)
        }

        stepRef.current++
      }

      // Livelier tempo on later shifts + dramatic Witching Hour climax boost!
      const baseStepMs = Math.max(265, 322 - (lvl - 1) * 12)
      const stepMs = witching ? Math.max(205, baseStepMs - 52) : baseStepMs
      timerId = window.setTimeout(tick, stepMs)
    }

    const unlock = () => {
      ensureAudio()
    }
    const onVis = () => {
      const ctx = ctxRef.current
      if (!ctx) return
      if (document.hidden) {
        ctx.suspend().catch(() => {})
      } else if (stateRef.current.isPlaying && !stateRef.current.isMuted) {
        ctx.resume().catch(() => {})
      }
    }

    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    document.addEventListener('visibilitychange', onVis)

    // If audio is already unlocked from an earlier gesture, start right away
    if (isPlaying && !isMuted) {
      ensureAudio()
    }
    timerId = window.setTimeout(tick, 180)

    return () => {
      disposed = true
      if (timerId !== null) window.clearTimeout(timerId)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      document.removeEventListener('visibilitychange', onVis)
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {})
        ctxRef.current = null
      }
    }
  }, [])

  // Respond immediately to mute / pause / volume changes
  useEffect(() => {
    const ctx = ctxRef.current
    const master = masterRef.current
    if (!ctx || !master) return
    if (isPlaying && !isMuted && ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    const target = isPlaying && !isMuted ? Math.max(0.001, volume * 0.72) : 0.0001
    master.gain.setTargetAtTime(target, ctx.currentTime, 0.1)
  }, [isPlaying, isMuted, volume])

  return null
}
