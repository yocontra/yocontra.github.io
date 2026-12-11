import { createNoiseBuffer } from '../../shared/platform/synth.ts'
import { db, filterNode, gainNode, impulseBuffer, masterLimiterChain, taper } from './math.ts'
import { createDeckPool } from './stream.ts'
import {
  type AudioGraph,
  type AudioRuntime,
  BUS_LEVELS,
  BUS_VOLUME,
  type Bus,
  DECKS,
  GRAPH_DELAY,
  type Vec3,
  type VoiceChatNode,
  type VolumeKind,
} from './types.ts'
export interface MeterFrame {
  t: number
  tap: string
  peak: number
  rms: number
  hf: number
  bad: boolean
}
export interface AudioEvent {
  t: number
  name: string
  args: string
}
interface Tap {
  name: string
  node: AnalyserNode
  time: Float32Array<ArrayBuffer>
  freq: Float32Array<ArrayBuffer>
}
const toDb = (v: number) => (v > 0 ? 20 * Math.log10(v) : -200)
const fmt = (a: unknown): string => {
  if (typeof a === 'number') {
    return Number.isFinite(a) ? String(Math.round(a * 1000) / 1000) : String(a)
  }
  if (typeof a === 'object' && a !== null) {
    try {
      return JSON.stringify(a)
    } catch {
      return '[obj]'
    }
  }
  return String(a)
}

export class AudioDebug {
  readonly frames: MeterFrame[] = []
  readonly events: AudioEvent[] = []
  readonly raw: boolean
  private readonly taps: Tap[] = []
  private readonly warned = new Set<string>()
  private readonly ctx: AudioContext
  private readonly statsOf: () => Record<string, number>
  constructor(ctx: AudioContext, mode: string, stats: () => Record<string, number> = () => ({})) {
    this.ctx = ctx
    this.statsOf = stats
    this.raw = mode === 'raw'
    const tick = () => {
      this.sample()
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    Reflect.set(globalThis, '__owAudio', this)
  }
  tap(name: string, src: AudioNode): void {
    const node = this.ctx.createAnalyser()
    node.fftSize = 2048
    node.smoothingTimeConstant = 0
    src.connect(node)
    this.taps.push({
      name,
      node,
      time: new Float32Array(node.fftSize),
      freq: new Float32Array(node.frequencyBinCount),
    })
  }
  log(name: string, ...args: unknown[]): void {
    this.events.push({ t: this.ctx.currentTime, name, args: args.map((a) => fmt(a)).join(', ') })
    if (this.events.length > 4000) {
      this.events.shift()
    }
  }
  warn(label: string, value: unknown): void {
    this.log('BAD', label, value)
    if (!this.warned.has(label)) {
      this.warned.add(label)
      console.warn(`[audio] bad value for ${label}:`, value)
    }
  }
  private sample(): void {
    const t = this.ctx.currentTime
    const binHz = this.ctx.sampleRate / 2048
    const lo = Math.floor(4000 / binHz)
    const hi = Math.ceil(12_000 / binHz)
    for (const tap of this.taps) {
      tap.node.getFloatTimeDomainData(tap.time)
      let peak = 0
      let sum = 0
      let bad = false
      for (const s of tap.time) {
        if (!Number.isFinite(s)) {
          bad = true
          continue
        }
        peak = Math.max(peak, Math.abs(s))
        sum += s * s
      }
      tap.node.getFloatFrequencyData(tap.freq)
      let e = 0
      for (let i = lo; i <= hi; i++) {
        e += 10 ** ((tap.freq[i] ?? -200) / 10)
      }
      this.frames.push({
        t,
        tap: tap.name,
        peak: toDb(peak),
        rms: toDb(Math.sqrt(sum / tap.time.length)),
        hf: 10 * Math.log10(e / (hi - lo + 1) + 1e-30),
        bad,
      })
    }
    if (this.frames.length > 40_000) {
      this.frames.splice(0, this.frames.length - 40_000)
    }
  }
  stats = (): Record<string, number> => this.statsOf()
  clear(): void {
    this.frames.length = 0
    this.events.length = 0
  }
}
function buildAudioGraph(
  ctx: AudioContext,
  volumes: Readonly<Record<VolumeKind, number>>,
  dbg: AudioDebug | null,
): AudioGraph {
  const { master, clip } = masterLimiterChain(ctx, -16, 3, -2)
  const sliders = {
    music: gainNode(ctx, taper(volumes.music), master),
    sfx: gainNode(ctx, taper(volumes.sfx), master),
    voice: gainNode(ctx, taper(volumes.voice), master),
    chat: gainNode(ctx, taper(volumes.chat), master),
  }
  const makeBus = (b: Bus) => {
    const kind = BUS_VOLUME[b]
    return gainNode(ctx, BUS_LEVELS[b], kind ? sliders[kind] : master)
  }
  const buses: Record<Bus, GainNode> = {
    sfx: makeBus('sfx'),
    amb: makeBus('amb'),
    music: makeBus('music'),
    voice: makeBus('voice'),
    chat: makeBus('chat'),
    call: makeBus('call'),
  }
  const musicFilter = filterNode(ctx, 'lowpass', 18_000, 0.5)
  const musicGain = ctx.createGain()
  const voiceDuck = ctx.createGain()
  musicFilter.connect(musicGain).connect(voiceDuck).connect(buses.music)
  const reverb = ctx.createConvolver()
  reverb.buffer = impulseBuffer(ctx, 1.4, { lpMix: 0.6, pow: 3.2, fadeIn: 400 })
  const reverbIn = gainNode(ctx, 0.16)
  reverbIn.connect(reverb).connect(buses.sfx)
  const slap = ctx.createDelay(0.5)
  slap.delayTime.value = 0.14
  const slapIn = ctx.createGain()
  slapIn
    .connect(slap)
    .connect(filterNode(ctx, 'bandpass', 1400, 0.6))
    .connect(gainNode(ctx, 0.25, buses.sfx))
  const voiceRoom = ctx.createGain()
  const vSlap = ctx.createDelay(0.3)
  vSlap.delayTime.value = 0.095
  voiceRoom
    .connect(vSlap)
    .connect(filterNode(ctx, 'highpass', 350))
    .connect(filterNode(ctx, 'lowpass', 3200))
    .connect(gainNode(ctx, db(-15), buses.voice))
  const vRoom = ctx.createConvolver()
  vRoom.buffer = impulseBuffer(ctx, 0.6, { lpMix: 0.6, pow: 3.2, fadeIn: 400 })
  voiceRoom
    .connect(vRoom)
    .connect(filterNode(ctx, 'lowpass', 4500))
    .connect(gainNode(ctx, db(-17), buses.voice))
  if (dbg) {
    dbg.tap('out', clip)
    dbg.tap('music', buses.music)
    const sfx = ctx.createGain()
    buses.sfx.connect(sfx)
    buses.call.connect(sfx)
    dbg.tap('sfx', sfx)
    dbg.tap('amb', buses.amb)
    dbg.tap('voice', buses.voice)
  }
  return {
    master,
    buses,
    sliders,
    musicFilter,
    musicGain,
    voiceDuck,
    reverbIn,
    slapIn,
    voiceRoom,
    noise: createNoiseBuffer(ctx, 1),
  }
}
export function createPanner(
  ctx: AudioContext,
  pos?: Vec3,
  maxDist?: number,
  rolloff = 0.7,
): PannerNode {
  const p = ctx.createPanner()
  p.panningModel = 'equalpower'
  p.distanceModel = 'inverse'
  p.refDistance = maxDist ? 5 : 4
  if (maxDist) {
    p.maxDistance = maxDist
  }
  p.rolloffFactor = rolloff
  if (pos) {
    p.positionX.value = pos.x
    p.positionY.value = pos.y
    p.positionZ.value = pos.z
  }
  return p
}
export type ListenerPose = readonly [
  px: number,
  py: number,
  pz: number,
  fx: number,
  fy: number,
  fz: number,
]
const setTarget3 = (
  x: AudioParam,
  y: AudioParam,
  z: AudioParam,
  v: readonly [number, number, number, number, number],
): void => {
  x.setTargetAtTime(v[0], v[3], v[4])
  y.setTargetAtTime(v[1], v[3], v[4])
  z.setTargetAtTime(v[2], v[3], v[4])
}
export function applyListenerPose(
  ctx: AudioContext,
  pose: ListenerPose,
  listener: Vec3,
  dbg: AudioDebug | null,
): void {
  const [px, py, pz, fx, fy, fz] = pose
  const l = ctx.listener
  if (!l.positionX) {
    return
  }
  const len = Math.hypot(fx, fy, fz)
  if (!([px, py, pz].every(Number.isFinite) && Number.isFinite(len)) || len < 1e-6) {
    dbg?.warn('listener', [px, py, pz, fx, fy, fz])
    return
  }
  listener.x = px
  listener.y = py
  listener.z = pz
  const t = ctx.currentTime
  setTarget3(l.positionX, l.positionY, l.positionZ, [px, py, pz, t, 0.015])
  setTarget3(l.forwardX, l.forwardY, l.forwardZ, [fx / len, fy / len, fz / len, t, 0.015])
  if (l.upY.value !== 1) {
    l.upX.value = 0
    l.upY.value = 1
    l.upZ.value = 0
  }
}
export function measureOutputLatencyMs(ctx: AudioContext | null): number {
  const s = ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0
  return Number.isFinite(s) ? Math.min(1000, Math.max(0, s * 1000)) : 0
}
export function perfTimeToCtx(ctx: AudioContext | null, perfMs: number): number {
  if (!ctx) {
    return 0
  }
  const ts = ctx.getOutputTimestamp?.()
  if (ts && ts.contextTime !== undefined && ts.performanceTime && ts.contextTime > 0) {
    return ts.contextTime + (perfMs - ts.performanceTime) / 1000 - GRAPH_DELAY
  }
  return (
    ctx.currentTime +
    (perfMs - performance.now()) / 1000 -
    ((ctx.outputLatency || 0) + (ctx.baseLatency || 0)) -
    GRAPH_DELAY
  )
}
export function setMonoOutput(ctx: AudioContext | null, on: boolean): void {
  if (!ctx) {
    return
  }
  try {
    ctx.destination.channelCount = on ? 1 : Math.min(2, ctx.destination.maxChannelCount)
    ctx.destination.channelCountMode = 'explicit'
  } catch {
    // ignore
  }
}
export interface ChatAttachOpts {
  ctx: AudioContext
  chatBus: GainNode
  chatNodes: Map<number, VoiceChatNode>
  id: number
  track: MediaStreamTrack
}
export function createVoiceChatNode(opts: ChatAttachOpts): VoiceChatNode {
  const { ctx, chatBus, chatNodes, id, track } = opts
  const source = ctx.createMediaStreamSource(new MediaStream([track]))
  const panner = createPanner(ctx, undefined, 28, 0.8)
  const gain = gainNode(ctx, 1)
  source.connect(panner).connect(gain).connect(chatBus)
  const node: VoiceChatNode = {
    setPose: (x, y, z) =>
      setTarget3(panner.positionX, panner.positionY, panner.positionZ, [
        x,
        y,
        z,
        ctx.currentTime,
        0.02,
      ]),
    setGain: (v) => gain.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, 0.03),
    dispose: () => {
      source.disconnect()
      panner.disconnect()
      gain.disconnect()
      chatNodes.delete(id)
    },
  }
  chatNodes.set(id, node)
  return node
}
export function initEngineAudio(
  rt: AudioRuntime,
  engine: object,
  stats: () => Record<string, number>,
): boolean {
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) {
    return false
  }
  const ctx = new Ctor({ latencyHint: 'interactive' })
  rt.ctx = ctx
  void ctx.resume().catch(() => undefined)
  const mode =
    typeof location === 'undefined'
      ? null
      : new URLSearchParams(location.hash.slice(1)).get('audiodebug')
  rt.dbg = mode === null ? null : new AudioDebug(ctx, mode, stats)
  rt.dbg?.log('unlock', ctx.sampleRate)
  if (rt.dbg) {
    Reflect.set(globalThis, '__owAudioEngine', engine)
  }
  rt.graph = buildAudioGraph(ctx, rt.volumes, rt.dbg)
  rt.pool = createDeckPool(ctx)
  rt.pool.bless(DECKS)
  return true
}
