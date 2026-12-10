import { AudioDebug, audioDebugMode } from './debug.ts'
import { DeckPool } from './deck-pool.ts'
import { db, softClipCurve, taper } from './math.ts'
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

function makeImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4
      d[i] = lp * (1 - t) ** 3.2 * (i < 400 ? i / 400 : 1)
    }
  }
  return buf
}

function makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    d[i] = Math.random() * 2 - 1
  }
  return buf
}

/**
 * Dry TTS floats on top of a scene; a voice in the street comes back off the facades. Every line
 * sends into a slap (95 ms, band-limited like timber and adobe) and a short, dark room (0.6 s),
 * both returning on the voice bus so the voice slider still owns them. Sends: `VOICE_ROOM`.
 */
function buildVoiceRoom(ctx: AudioContext, voiceBus: GainNode): GainNode {
  const voiceRoom = ctx.createGain()
  const slap = ctx.createDelay(0.3)
  slap.delayTime.value = 0.095
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 350
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 3200
  const slapGain = ctx.createGain()
  slapGain.gain.value = db(-15)
  voiceRoom.connect(slap).connect(hp).connect(lp).connect(slapGain).connect(voiceBus)
  const room = ctx.createConvolver()
  room.buffer = makeImpulse(ctx, 0.6)
  const roomLp = ctx.createBiquadFilter()
  roomLp.type = 'lowpass'
  roomLp.frequency.value = 4500
  const roomGain = ctx.createGain()
  roomGain.gain.value = db(-17)
  voiceRoom.connect(room).connect(roomLp).connect(roomGain).connect(voiceBus)
  return voiceRoom
}

function tapDebugMeters(
  ctx: AudioContext,
  dbg: AudioDebug,
  clip: WaveShaperNode,
  buses: Record<Bus, GainNode>,
): void {
  dbg.tap('out', clip)
  dbg.tap('music', buses.music)
  // the meters read the bell as SFX, as they always have: sum the call's own bus in
  const sfx = ctx.createGain()
  buses.sfx.connect(sfx)
  buses.call.connect(sfx)
  dbg.tap('sfx', sfx)
  dbg.tap('amb', buses.amb)
  dbg.tap('voice', buses.voice)
}

export function buildAudioGraph(
  ctx: AudioContext,
  volumes: Readonly<Record<VolumeKind, number>>,
  roomAmount: number,
  dbg: AudioDebug | null,
): AudioGraph {
  // Headroom: master at -3 dB into a gentle glue compressor, then a brickwall limiter.
  const glue = ctx.createDynamicsCompressor()
  glue.threshold.value = -16
  glue.knee.value = 10
  glue.ratio.value = 3
  glue.attack.value = 0.005
  glue.release.value = 0.2
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -2
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.001
  limiter.release.value = 0.08
  const trim = ctx.createGain()
  trim.gain.value = db(-2)
  const master = ctx.createGain()
  master.gain.value = db(-3)
  // Backstop only: a transparent soft clipper after the limiter, so nothing
  // that slips past it can ever reach the DAC as a hard-clipped square.
  const clip = ctx.createWaveShaper()
  clip.curve = softClipCurve()
  clip.oversample = '2x'
  master.connect(glue).connect(trim).connect(limiter).connect(clip).connect(ctx.destination)

  const gainTo = (v: number, to: AudioNode) => {
    const g = ctx.createGain()
    g.gain.value = v
    g.connect(to)
    return g
  }
  const sliders: Record<VolumeKind, GainNode> = {
    music: gainTo(taper(volumes.music), master),
    sfx: gainTo(taper(volumes.sfx), master),
    voice: gainTo(taper(volumes.voice), master),
    chat: gainTo(taper(volumes.chat), master),
  }
  const makeBus = (b: Bus) => {
    const kind = BUS_VOLUME[b]
    return gainTo(BUS_LEVELS[b], kind ? sliders[kind] : master)
  }
  const buses: Record<Bus, GainNode> = {
    sfx: makeBus('sfx'),
    amb: makeBus('amb'),
    music: makeBus('music'),
    voice: makeBus('voice'),
    chat: makeBus('chat'),
    call: makeBus('call'),
  }

  const musicFilter = ctx.createBiquadFilter()
  musicFilter.type = 'lowpass'
  musicFilter.frequency.value = 18_000
  musicFilter.Q.value = 0.5
  const musicGain = ctx.createGain()
  const voiceDuck = ctx.createGain()
  musicFilter.connect(musicGain).connect(voiceDuck).connect(buses.music)

  const reverb = ctx.createConvolver()
  reverb.buffer = makeImpulse(ctx, 1.4)
  const reverbIn = ctx.createGain()
  reverbIn.gain.value = 0.16 + roomAmount * 0.42
  reverbIn.connect(reverb).connect(buses.sfx)

  const slap = ctx.createDelay(0.5)
  slap.delayTime.value = 0.14
  const slapFilter = ctx.createBiquadFilter()
  slapFilter.type = 'bandpass'
  slapFilter.frequency.value = 1400
  slapFilter.Q.value = 0.6
  const slapGain = ctx.createGain()
  slapGain.gain.value = 0.25
  const slapIn = ctx.createGain()
  slapIn.connect(slap).connect(slapFilter).connect(slapGain).connect(buses.sfx)
  const voiceRoom = buildVoiceRoom(ctx, buses.voice)

  if (dbg) {
    tapDebugMeters(ctx, dbg, clip, buses)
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
    noise: makeNoise(ctx, 1),
  }
}

export function createPanner(ctx: AudioContext, pos: Vec3): PannerNode {
  const p = ctx.createPanner()
  p.panningModel = 'equalpower'
  p.distanceModel = 'inverse'
  p.refDistance = 4
  p.rolloffFactor = 0.7
  p.positionX.value = pos.x
  p.positionY.value = pos.y
  p.positionZ.value = pos.z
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
  // Short smoothing so camera cuts don't step the panners (zipper noise).
  const t = ctx.currentTime
  const k = 0.015
  l.positionX.setTargetAtTime(px, t, k)
  l.positionY.setTargetAtTime(py, t, k)
  l.positionZ.setTargetAtTime(pz, t, k)
  l.forwardX.setTargetAtTime(fx / len, t, k)
  l.forwardY.setTargetAtTime(fy / len, t, k)
  l.forwardZ.setTargetAtTime(fz / len, t, k)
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
  const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0)
  return ctx.currentTime + (perfMs - performance.now()) / 1000 - lat - GRAPH_DELAY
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
  const stream = new MediaStream([track])
  const source = ctx.createMediaStreamSource(stream)
  const panner = ctx.createPanner()
  panner.panningModel = 'equalpower'
  panner.distanceModel = 'inverse'
  panner.refDistance = 5
  panner.maxDistance = 28
  panner.rolloffFactor = 0.8
  const gain = ctx.createGain()
  gain.gain.value = 1
  source.connect(panner).connect(gain).connect(chatBus)
  const node: VoiceChatNode = {
    setPose: (x, y, z) => {
      const t = ctx.currentTime
      panner.positionX.setTargetAtTime(x, t, 0.02)
      panner.positionY.setTargetAtTime(y, t, 0.02)
      panner.positionZ.setTargetAtTime(z, t, 0.02)
    },
    setGain: (v) => {
      gain.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, 0.03)
    },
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
  const mode = audioDebugMode()
  rt.dbg = mode === null ? null : new AudioDebug(ctx, mode, stats)
  rt.dbg?.log('unlock', ctx.sampleRate)
  if (rt.dbg) {
    // Debug only: lets a test drive songs and loops directly (`#audiodebug`).
    Reflect.set(globalThis, '__owAudioEngine', engine)
  }
  rt.graph = buildAudioGraph(ctx, rt.volumes, rt.roomAmount, rt.dbg)
  rt.pool = new DeckPool(ctx)
  rt.pool.bless(DECKS)
  return true
}
