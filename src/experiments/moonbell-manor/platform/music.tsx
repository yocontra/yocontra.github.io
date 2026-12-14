import { useCallback, useEffect, useRef } from 'react'
import { useAppLifecycle } from '../../shared/platform/device.ts'
import { createNoiseBuffer, playTone } from '../../shared/platform/synth.ts'
import { createEchoBus } from './audio.ts'
import { titleMusic } from './titleMusic.ts'

interface HauntedMusicProps {
  isHome: boolean
  isPlaying: boolean
  isMuted: boolean
  volume?: number
  shiftLevel?: number
  witchingHour?: boolean
}

const PITCH_SEMI: Record<string, number> = { C: 0, Cs: 1, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10 }

function noteHz(name: string | null | undefined): number {
  if (!name) {
    return 0
  }
  const semi = PITCH_SEMI[name.slice(0, -1)]
  const oct = Number(name.slice(-1))
  return semi === undefined || !Number.isFinite(oct)
    ? 0
    : 440 * 2 ** (((oct + 1) * 12 + semi - 69) / 12)
}

type BarDef = readonly [
  bass: string,
  chord: readonly [string, string, string],
  melody: readonly (string | null)[],
  theremin?: string,
]

// 8-bar (24 beats in 3/4 waltz) eerie Victorian haunted mansion progression
const BARS: readonly BarDef[] = [
  ['D2', ['D3', 'F3', 'A3'], ['A4', 'F4', 'D5', 'A4', 'Bb4', 'A4']],
  ['A2', ['Cs3', 'E3', 'A3'], ['G4', 'E4', 'Cs5', 'A4', 'G4', 'E4']],
  ['D2', ['D3', 'F3', 'A3'], ['F4', 'A4', 'D5', 'F5', 'E5', 'D5'], 'A5'],
  ['G2', ['G3', 'Bb3', 'D4'], ['Bb4', 'G4', 'D5', 'Bb4', 'A4', 'G4']],
  ['Bb2', ['D3', 'F3', 'Bb3'], ['F4', 'D4', 'Bb4', 'A4', 'G4', 'F4']],
  ['G2', ['G3', 'Bb3', 'D4'], ['G4', 'Bb4', 'D5', 'G5', 'F5', 'E5'], 'Bb5'],
  ['A2', ['Cs3', 'E3', 'A3'], ['E5', 'Cs5', 'A4', 'G4', 'A4', 'Cs5']],
  ['A2', ['D3', 'F3', 'A3'], ['D5', null, 'A4', 'F4', 'E4', null]],
]

interface MusicAudioNodes {
  ctx: AudioContext
  master: GainNode
  echoSend: GainNode
  title: ReturnType<typeof titleMusic>
}

function createMusicAudioGraph(): MusicAudioNodes | null {
  const Ctor = (Reflect.get(globalThis, 'AudioContext') ??
    Reflect.get(globalThis, 'webkitAudioContext')) as typeof AudioContext | undefined
  if (!Ctor) {
    return null
  }
  const ctx = new Ctor()
  const now = ctx.currentTime
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.0001, now)
  master.connect(ctx.destination)
  const echoSend = createEchoBus(ctx, master, [0.24, 0.39, 0.32, 0.26, 1950, 0.42, 0.7])
  const noiseSrc = ctx.createBufferSource()
  noiseSrc.buffer = createNoiseBuffer(ctx, 2)
  noiseSrc.loop = true
  const windFilter = ctx.createBiquadFilter()
  windFilter.type = 'bandpass'
  windFilter.frequency.setValueAtTime(420, now)
  windFilter.Q.setValueAtTime(4.2, now)
  const windGain = ctx.createGain()
  windGain.gain.setValueAtTime(0.018, now)
  noiseSrc.connect(windFilter).connect(windGain).connect(master)
  noiseSrc.start()
  return { ctx, master, echoSend, title: titleMusic(ctx) }
}

const CUTOFF: Partial<Record<OscillatorType, number>> = { sawtooth: 950, square: 1400 }
type VoiceSpec = readonly [number, number, number, OscillatorType, number?]

function playMusicVoice(
  { ctx, master, echoSend }: MusicAudioNodes,
  [freq, dur, gain, type, attack = 0.015]: VoiceSpec,
  useEcho = true,
  endFreq?: number,
): void {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(CUTOFF[type] ?? 3200, ctx.currentTime)
  filter.connect(master)
  if (useEcho) {
    filter.connect(echoSend)
  }
  playTone(ctx, filter, {
    freq,
    endFreq,
    dur,
    gain,
    endGain: 0.0001,
    type,
    attack,
    expFreq: true,
    expGain: true,
  })
}

function playChord(
  nodes: MusicAudioNodes,
  chord: readonly [string, string, string],
  scale: number,
  [, dur, gain, type, attack]: VoiceSpec,
): void {
  for (const cn of chord) {
    const cf = noteHz(cn)
    if (cf > 0) {
      playMusicVoice(nodes, [cf * scale, dur, gain, type, attack])
    }
  }
}

function scheduleBarStep(nodes: MusicAudioNodes, stepIndex: number, lvl: number): void {
  const step = stepIndex % (BARS.length * 6)
  const [bass, chord, melody, theremin] = BARS[Math.floor(step / 6)]
  const sub = step % 6
  const melHz = noteHz(melody[sub])
  if (melHz > 0) {
    playMusicVoice(nodes, [melHz, 0.72, 0.14, 'sine', 0.005])
    playMusicVoice(nodes, [melHz * 2.004, 0.32, 0.032, 'triangle', 0.004])
  }
  if (sub === 0) {
    const bf = noteHz(bass)
    if (bf > 0) {
      playMusicVoice(nodes, [bf, 0.45, 0.24, 'triangle', 0.008], false)
      playChord(nodes, chord, 1, [0, 1.55, 0.032, 'sawtooth', 0.16])
    }
    const tf = noteHz(theremin)
    if (tf > 0) {
      playMusicVoice(
        nodes,
        [tf * 0.94, 1.35, lvl >= 2 ? 0.038 : 0.022, 'sine', 0.3],
        true,
        tf * 1.02,
      )
    }
  } else if (sub === 2 || sub === 4) {
    playChord(nodes, chord, 2, [0, 0.26, 0.045, 'triangle', 0.006])
  }
}

const safeAudioState = (promise: Promise<void>) => void promise.catch(() => undefined)
const INPUT_EVS = ['pointerdown', 'keydown', 'touchend', 'click'] as const

/** Procedural Web Audio haunted-house midnight waltz. */
export function HauntedMusic({
  isHome,
  isPlaying,
  isMuted,
  volume = 0.34,
  shiftLevel = 1,
  witchingHour = false,
}: HauntedMusicProps): null {
  const nodesRef = useRef<MusicAudioNodes | null>(null)
  const stepRef = useRef(0)
  const stateRef = useRef({ isHome, isPlaying, isMuted, volume, shiftLevel, witchingHour })
  stateRef.current = { isHome, isPlaying, isMuted, volume, shiftLevel, witchingHour }

  const background = useRef<boolean>(false)
  const sync = useCallback(
    (
      s: Pick<HauntedMusicProps, 'isHome' | 'isPlaying' | 'isMuted'> & {
        volume: number
      } = stateRef.current,
    ) => {
      const nodes = nodesRef.current
      if (!nodes) {
        return
      }
      const music = !s.isMuted && (s.isPlaying || s.isHome)
      if (music && !background.current && !document.hidden && nodes.ctx.state !== 'running') {
        safeAudioState(nodes.ctx.resume())
      }
      nodes.title.set(s.isHome && music ? s.volume : 0, s.isPlaying)
      const target = music && !s.isHome ? s.volume * 0.72 : 0
      nodes.master.gain.setTargetAtTime(target, nodes.ctx.currentTime, 0.025)
    },
    [],
  )

  useAppLifecycle(
    useCallback(() => {
      background.current = true
      if (nodesRef.current?.ctx.state === 'running') {
        safeAudioState(nodesRef.current.ctx.suspend())
      }
    }, []),
    useCallback(() => {
      background.current = false
      sync()
    }, [sync]),
  )

  useEffect(() => {
    let timerId: ReturnType<typeof globalThis.setTimeout> | null = null
    let disposed = false
    const unlock = () => {
      if (!(disposed || background.current || document.hidden)) {
        nodesRef.current ??= createMusicAudioGraph()
        sync()
      }
    }
    const tick = (): void => {
      if (disposed) {
        return
      }
      const s = stateRef.current
      const nodes = nodesRef.current
      if (
        !(background.current || document.hidden) &&
        s.isPlaying &&
        !s.isHome &&
        !s.isMuted &&
        nodes?.ctx.state === 'running' &&
        nodes.title.silent()
      ) {
        scheduleBarStep(nodes, stepRef.current++, s.shiftLevel)
      }
      const baseStepMs = Math.max(265, 322 - (s.shiftLevel - 1) * 12)
      timerId = globalThis.setTimeout(
        tick,
        s.witchingHour ? Math.max(205, baseStepMs - 52) : baseStepMs,
      )
    }
    for (const ev of INPUT_EVS) {
      globalThis.addEventListener(ev, unlock, { passive: true, capture: true })
    }
    if (navigator.userActivation?.hasBeenActive) {
      unlock()
    }
    timerId = globalThis.setTimeout(tick, 180)
    return () => {
      disposed = true
      if (timerId !== null) {
        globalThis.clearTimeout(timerId)
      }
      for (const ev of INPUT_EVS) {
        globalThis.removeEventListener(ev, unlock, true)
      }
      if (nodesRef.current) {
        nodesRef.current.title.close()
        safeAudioState(nodesRef.current.ctx.close())
        nodesRef.current = null
      }
    }
  }, [sync])

  useEffect(
    () => sync({ isHome, isPlaying, isMuted, volume }),
    [sync, isPlaying, isHome, isMuted, volume],
  )
  return null
}
