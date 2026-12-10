import { type Pack, type SfxName, SONGS, type SongName } from './catalog.ts'
import type { AudioDebug } from './debug.ts'
import type { DeckPool } from './deck-pool.ts'
import type { Stream } from './stream.ts'

/** `call` carries only the call's bell: past the SFX slider, so no setting can silence the cue. */
export type Bus = 'sfx' | 'amb' | 'music' | 'voice' | 'chat' | 'call'
/** What the player's volume sliders scale (ambience follows SFX). */
export type VolumeKind = 'music' | 'sfx' | 'voice' | 'chat'
export type BedName = 'wind' | 'windDusk' | 'windNight' | 'crickets'

export interface Vec3 {
  x: number
  y: number
  z: number
}

/** A live remote voice stream routed through one positional panner. */
export interface VoiceChatNode {
  setPose: (x: number, y: number, z: number) => void
  setGain: (v: number) => void
  dispose: () => void
}

export interface PlayOpts {
  gain?: number
  rate?: number
  /** World position for spatial panning. */
  pos?: Vec3
  /** Stereo pan when no position is given (-1..1). */
  pan?: number
  /** AudioContext time to start; defaults to now. */
  when?: number
  offset?: number
  duration?: number
  bus?: Bus
  reverb?: number
  lowpass?: number
  /** Voices with priority survive pool pressure (bell, shots). */
  priority?: boolean
}

export interface Voice {
  stop: (at?: number) => void
  readonly gain: GainNode
}

export interface Loop {
  set: (value: number, ramp?: number) => void
  stop: () => void
}

export interface NumBounds {
  fallback: number
  lo: number
  hi: number
}

export interface SpeakingVoice {
  src: AudioBufferSourceNode
  gain: GainNode
}

export interface Starts {
  /** Scheduled start times of recent accepted voices. */
  times: number[]
  /** Newest accepted voice, handed back to callers whose request was dropped. */
  voice: Voice
  /** Settings of the newest request, and when it was for. */
  sig: string
  last: number
}

export interface ActiveVoice {
  name: SfxName
  src: AudioBufferSourceNode
  gain: GainNode
  peak: number
  end: number
  priority: boolean
  done: boolean
}

export interface HeartVoice {
  t: number
  v: Voice
}

export interface AudioGraph {
  master: GainNode
  buses: Record<Bus, GainNode>
  sliders: Record<VolumeKind, GainNode>
  musicFilter: BiquadFilterNode
  musicGain: GainNode
  voiceDuck: GainNode
  reverbIn: GainNode
  slapIn: GainNode
  voiceRoom: GainNode
  noise: AudioBuffer
}

export interface AudioRuntime {
  ctx: AudioContext | null
  graph: AudioGraph | null
  pool: DeckPool | null
  dbg: AudioDebug | null
  paused: boolean
  roomAmount: number
  volumes: Record<VolumeKind, number>
  raw: Map<string, Promise<ArrayBuffer | null>>
  buffers: Map<string, AudioBuffer>
  decoding: Map<string, Promise<AudioBuffer | null>>
  retryAudioAt: Map<string, number>
  packs: Set<Pack>
  speaking: Map<string, SpeakingVoice>
  chatNodes: Map<number, VoiceChatNode>
  voices: ActiveVoice[]
  starts: Map<SfxName, Starts>
  heartVoices: HeartVoice[]
  listener: Vec3
  heartBpm: number
  heartNext: number
  lastCall: number
  uiHushed: boolean
  streams: Set<Stream>
  ticker: ReturnType<typeof setInterval> | null
  song: { name: SongName; stream: Stream } | null
  wantSong: SongName | null
  section: 'full' | 'duel'
  turns: Map<SongName, number>
  turnOf: Map<SongName, SongName>
  songOffset: Map<SongName, number>
  sting: Stream | null
  beds: Partial<Record<BedName, Loop>>
}

export function createAudioRuntime(
  raw: Map<string, Promise<ArrayBuffer | null>>,
  decoding: Map<string, Promise<AudioBuffer | null>>,
): AudioRuntime {
  return {
    ctx: null,
    graph: null,
    pool: null,
    dbg: null,
    paused: false,
    roomAmount: 0,
    volumes: { music: 1, sfx: 1, voice: 1, chat: 1 },
    raw,
    buffers: new Map(),
    decoding,
    retryAudioAt: new Map(),
    packs: new Set(),
    speaking: new Map(),
    chatNodes: new Map(),
    voices: [],
    starts: new Map(),
    heartVoices: [],
    listener: { x: 0, y: 0, z: 0 },
    heartBpm: 0,
    heartNext: 0,
    lastCall: Number.NEGATIVE_INFINITY,
    uiHushed: false,
    streams: new Set(),
    ticker: null,
    song: null,
    wantSong: null,
    section: 'full',
    turns: new Map(),
    turnOf: new Map(),
    songOffset: new Map(),
    sting: null,
    beds: {},
  }
}

/** Resting bus levels. */
export const BUS_LEVELS: Readonly<Record<Bus, number>> = {
  sfx: 0.72,
  amb: 0.5,
  music: 1.15,
  voice: 1.2,
  chat: 1,
  call: 0.72,
}

/** Which slider each bus answers to (the call answers to none). */
export const BUS_VOLUME: Readonly<Record<Bus, VolumeKind | null>> = {
  sfx: 'sfx',
  amb: 'sfx',
  music: 'music',
  voice: 'voice',
  chat: 'chat',
  call: null,
}

/** How far each bus ducks under the call (linear gain multiplier). */
export const CALL_DUCK: readonly (readonly [Bus, number])[] = [
  ['music', 0.18],
  ['amb', 0.25],
  ['voice', 0.25],
]

/** Breathing room baked between voice lines in a sprite is trimmed off at play: fade out over this. */
export const VOICE_FADE = 0.03
/** How far the score dips under an outlaw's line (linear: −6 dB; `tools/audio/MIX.md`). */
export const VOICE_DUCK = 0.5
/** How much of a line goes to the street's slap and room (the player is close: less). */
export const VOICE_ROOM = { outlaw: 1, player: 0.35 } as const
/** Each speaker's lines play this far off centre (the outlaw stands across the street). */
export const VOICE_PAN = 0.12

/**
 * Songs that duck deeper under the call. The tension bed is low drones that a lowpass can't thin,
 * so at the bell it drops away (on the bell's own clock: never a beat early, which would be a tell).
 */
export const CALL_DUCK_SONG: Partial<Record<SongName, number>> = {
  tension: 0.05,
  // the duel cues sit in the bell's own midrange (guitar, cello), so they clear further for it
  duelDay: 0.06,
  duelDusk: 0.06,
  duelNight: 0.06,
}

/**
 * Where a song starts the first time it plays, s (else 0, its lead-in). The 2019 boss theme opens
 * with 48 s of slow build at about −34 LUFS, 16 dB under every other screen: under the boss duel's
 * walk duck it was inaudible, so the last stand starts where the theme does.
 */
export const SONG_ENTRY: Partial<Record<SongName, number>> = { boss: SONGS.boss.points.start }

/** Seconds the duck holds before music and ambience swell back. */
export const CALL_DUCK_HOLD = 0.7
/** No heartbeat may sound this close after the call's strike (it would blur the bell's attack). */
export const CALL_CLEAR = 0.35

/**
 * How late the master chain delivers anything to the destination, s: each DynamicsCompressorNode
 * (glue and limiter) looks 6 ms ahead (Blink and WebKit alike), and the 2x-oversampled soft clip
 * adds a fraction of a ms. Measured at 12.4 ms on the output tap (`.playwright-mcp/bell-av.ts`).
 */
export const GRAPH_DELAY = 0.0124

/** Media elements blessed in the unlock gesture (2 per looping stream, 1 per sting). */
export const DECKS = 10

export const RATE_MIN = 0.25
export const RATE_MAX = 4
export const GAIN_MAX = 4
/** Fade time on every start/stop, seconds. */
export const FADE = 0.006

/**
 * Every number that reaches an AudioParam goes through here: NaN/Infinity
 * fall back to a safe value and out-of-range values clamp. Debug warns once.
 */
export function clampParam(
  dbg: AudioDebug | null,
  label: string,
  v: number | undefined,
  bounds: NumBounds,
): number {
  if (v === undefined) {
    return bounds.fallback
  }
  if (!Number.isFinite(v)) {
    dbg?.warn(label, v)
    return bounds.fallback
  }
  if (v < bounds.lo || v > bounds.hi) {
    dbg?.warn(label, v)
    return Math.min(bounds.hi, Math.max(bounds.lo, v))
  }
  return v
}
