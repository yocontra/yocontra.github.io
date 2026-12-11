import { type Pack, SFX_FILES, type SfxName, SONGS, type SongName } from './catalog.ts'
import type { AudioDebug } from './graph.ts'
import type { DeckPool, Stream } from './stream.ts'
export type Bus = 'sfx' | 'amb' | 'music' | 'voice' | 'chat' | 'call'
export type VolumeKind = 'music' | 'sfx' | 'voice' | 'chat'
export type BedName = 'wind' | 'windDusk' | 'windNight' | 'crickets'
export interface Vec3 {
  x: number
  y: number
  z: number
}
export interface VoiceChatNode {
  setPose: (x: number, y: number, z: number) => void
  setGain: (v: number) => void
  dispose: () => void
}
export interface PlayOpts {
  gain?: number
  rate?: number
  pos?: Vec3
  pan?: number
  when?: number
  offset?: number
  duration?: number
  bus?: Bus
  reverb?: number
  lowpass?: number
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
export interface SpeakingVoice {
  src: AudioBufferSourceNode
  gain: GainNode
}
export interface Starts {
  times: number[]
  voice: Voice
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
  heartVoices: { t: number; v: Voice }[]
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
export const createAudioRuntime = (
  raw: Map<string, Promise<ArrayBuffer | null>>,
  decoding: Map<string, Promise<AudioBuffer | null>>,
): AudioRuntime => ({
  ctx: null,
  graph: null,
  pool: null,
  dbg: null,
  paused: false,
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
})
export const BUS_LEVELS: Readonly<Record<Bus, number>> = {
  sfx: 0.72,
  amb: 0.5,
  music: 1.15,
  voice: 1.2,
  chat: 1,
  call: 0.72,
}
export const BUS_VOLUME: Readonly<Record<Bus, VolumeKind | null>> = {
  sfx: 'sfx',
  amb: 'sfx',
  music: 'music',
  voice: 'voice',
  chat: 'chat',
  call: null,
}
export const CALL_DUCK: readonly (readonly [Bus, number])[] = [
  ['music', 0.18],
  ['amb', 0.25],
  ['voice', 0.25],
]
export const VOICE_FADE = 0.03
export const VOICE_DUCK = 0.5
export const VOICE_ROOM = { outlaw: 1, player: 0.35 } as const
export const VOICE_PAN = 0.12
export const CALL_DUCK_SONG: Partial<Record<SongName, number>> = {
  tension: 0.05,
  duelDay: 0.06,
  duelDusk: 0.06,
  duelNight: 0.06,
}
export const SONG_ENTRY: Partial<Record<SongName, number>> = { boss: SONGS.boss.points.start }
export const CALL_DUCK_HOLD = 0.7
export const CALL_CLEAR = 0.35
export const GRAPH_DELAY = 0.0124
export const DECKS = 10
export const RATE_MIN = 0.25
export const RATE_MAX = 4
export const GAIN_MAX = 4
export const FADE = 0.006
export function clampParam(
  dbg: AudioDebug | null,
  label: string,
  v: number | undefined,
  [fallback, lo, hi]: readonly [number, number, number],
): number {
  if (v === undefined) {
    return fallback
  }
  if (!Number.isFinite(v)) {
    dbg?.warn(label, v)
    return fallback
  }
  if (v < lo || v > hi) {
    dbg?.warn(label, v)
    return Math.min(hi, Math.max(lo, v))
  }
  return v
}
const AUDIO_RETRY_MS = 2000
const NO_AUDIO = Promise.resolve(null)
const BELL_URL = /(?:^|\/)bell\.[a-z0-9]+$/iu
const CORE_ORDER: readonly string[] = [
  'bell',
  'cocking',
  'hammer',
  'holster',
  'revClose',
  'revTail',
  'dirtsteps',
  'woodsteps',
  'spursteps',
  'uiTick',
  'uiPaper',
  'uiStamp',
  'uiBuy',
  'heart',
]
const coolingDown = (rt: AudioRuntime, url: string): boolean => {
  const until = rt.retryAudioAt.get(url)
  return until !== undefined && performance.now() < until
}
export const bellUrl = (): string | undefined =>
  Object.values(SFX_FILES).find((s) => s.pack === 'core' && BELL_URL.test(s.url))?.url
export function fetchRawAudio(rt: AudioRuntime, url: string): Promise<ArrayBuffer | null> {
  const have = rt.raw.get(url)
  if (have) {
    return have
  }
  if (rt.buffers.has(url) || coolingDown(rt, url)) {
    return NO_AUDIO
  }
  rt.retryAudioAt.delete(url)
  const request = fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((data) => {
      if (!data) {
        rt.raw.delete(url)
        rt.retryAudioAt.set(url, performance.now() + AUDIO_RETRY_MS)
      }
      return data
    })
  rt.raw.set(url, request)
  return request
}
export function decodeAudio(rt: AudioRuntime, url: string): Promise<AudioBuffer | null> {
  const have = rt.decoding.get(url)
  if (have) {
    return have
  }
  const ctx = rt.ctx
  if (!ctx || ctx.state === 'closed' || coolingDown(rt, url)) {
    return NO_AUDIO
  }
  const active = () => rt.ctx === ctx && ctx.state !== 'closed'
  const raw = fetchRawAudio(rt, url)
  const request = raw.then(async (data) => {
    try {
      if (data && active()) {
        const buffer = await ctx.decodeAudioData(data)
        if (active()) {
          rt.buffers.set(url, buffer)
          return buffer
        }
      }
    } catch {
      if (active()) {
        rt.retryAudioAt.set(url, performance.now() + AUDIO_RETRY_MS)
      }
    } finally {
      if (rt.raw.get(url) === raw) {
        rt.raw.delete(url)
      }
    }
    rt.decoding.delete(url)
    return null
  })
  rt.decoding.set(url, request)
  return request
}
export function loadAudioPack(rt: AudioRuntime, pack: Pack): Promise<void> {
  rt.packs.add(pack)
  const files = Object.entries(SFX_FILES).filter(([, s]) => s.pack === pack)
  if (!rt.ctx) {
    for (const [, s] of files) {
      void fetchRawAudio(rt, s.url)
    }
    return Promise.resolve()
  }
  const rank = (name: string) => {
    const i = CORE_ORDER.indexOf(name)
    return i < 0 ? CORE_ORDER.length : i
  }
  files.sort(([a], [b]) => rank(a) - rank(b))
  const ordered = files.map(([, s]) => s.url)
  const head = pack === 'core' ? ordered.slice(0, CORE_ORDER.length) : ordered
  const tail = pack === 'core' ? ordered.slice(CORE_ORDER.length) : []
  const headDone = Promise.all(head.map((url) => decodeAudio(rt, url))).then(() => undefined)
  const tailDone =
    tail.length === 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          setTimeout(() => {
            Promise.all(tail.map((url) => decodeAudio(rt, url))).then(
              () => resolve(),
              () => resolve(),
            )
          }, 1200)
        })
  return Promise.all([headDone, tailDone]).then(() => undefined)
}
export function decodedMemoryBytes(buffers: Map<string, AudioBuffer>): number {
  let bytes = 0
  for (const b of buffers.values()) {
    bytes += b.length * b.numberOfChannels * 4
  }
  return bytes
}
