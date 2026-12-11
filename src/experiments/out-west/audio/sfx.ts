import {
  type FileName,
  type Layer,
  layersOf,
  PRIORITY,
  SFX_FILES,
  type SfxName,
  type UiName,
} from './catalog.ts'
import { type AudioDebug, createPanner } from './graph.ts'
import { db, filterNode, gainNode, glide, lineKey } from './math.ts'
import {
  type ActiveVoice,
  type AudioRuntime,
  BUS_LEVELS,
  CALL_CLEAR,
  CALL_DUCK,
  CALL_DUCK_HOLD,
  CALL_DUCK_SONG,
  clampParam,
  decodeAudio,
  FADE,
  fetchRawAudio,
  GAIN_MAX,
  loadAudioPack,
  type PlayOpts,
  RATE_MAX,
  RATE_MIN,
  type SpeakingVoice,
  VOICE_DUCK,
  VOICE_FADE,
  VOICE_PAN,
  VOICE_ROOM,
  type Voice,
} from './types.ts'
import {
  type EffortKind,
  PLAYER_VOICE,
  VOICE_CAST,
  type VoiceKind,
  type VoiceLine,
} from './voices.ts'

const MAX_VOICES = 24
const RETRIGGER = 0.15
const BURST_COUNT = 4
const BURST = 0.25
const MAX_PER_NAME = 4
export const IMPACT = {
  body: 'hitBody',
  wood: 'hitWood',
  dirt: 'hitDirt',
  metal: 'ricochet',
} as const
function clampWhen(rt: AudioRuntime, when: number | undefined, label = 'when'): number {
  const now = rt.ctx?.currentTime ?? 0
  return Math.max(clampParam(rt.dbg, label, when, [now, 0, now + 30]), now)
}
function applyEnvelope(g: GainNode, range: readonly [number, number], peak: number, tail: number) {
  const [when, end] = range
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(peak, when + FADE)
  g.gain.setValueAtTime(peak, Math.max(when + FADE, end - tail))
  g.gain.linearRampToValueAtTime(0, end)
}
function duckParam(p: AudioParam, level: number, at: number, hold: number): void {
  p.cancelScheduledValues(at)
  p.setTargetAtTime(level, at, hold)
  p.setTargetAtTime(1, at + (hold < 0.02 ? CALL_DUCK_HOLD : hold), 0.25)
}
export function fadeStopNode(g: GainNode, src: AudioBufferSourceNode, at: number): void {
  try {
    glide(g.gain, 0, at, 0.04)
    src.stop(at + 0.08)
  } catch {
    // already stopped
  }
}
function reclaimVoices(rt: AudioRuntime, now: number, name: SfxName | null): void {
  for (let i = rt.voices.length - 1; i >= 0; i--) {
    const v = rt.voices[i]
    if (v && (v.done || v.end < now)) {
      rt.voices.splice(i, 1)
    }
  }
  const same = name === null || rt.dbg?.raw ? [] : rt.voices.filter((v) => v.name === name)
  for (let i = 0; i <= same.length - MAX_PER_NAME; i++) {
    const v = same[i]
    if (v) {
      rt.voices.splice(rt.voices.indexOf(v), 1)
      fadeStopNode(v.gain, v.src, now)
    }
  }
  while (rt.voices.length >= MAX_VOICES) {
    const idx = rt.voices.findIndex((voice) => !voice.priority)
    const v = rt.voices.splice(Math.max(idx, 0), 1)[0]
    if (v) {
      fadeStopNode(v.gain, v.src, now)
    }
  }
}
function checkRetrigger(rt: AudioRuntime, name: SfxName, sig: string, when: number): Voice | null {
  const rec = rt.starts.get(name)
  if (!rec || rt.dbg?.raw) {
    return null
  }
  if (rec.sig === sig && Math.abs(when - rec.last) < RETRIGGER) {
    rec.last = Math.max(rec.last, when)
    return rec.voice
  }
  rec.times = rec.times.filter((t) => Math.abs(t - when) < BURST)
  return rec.times.length >= BURST_COUNT ? rec.voice : null
}
function routeVoice(
  ctx: AudioContext,
  g: GainNode,
  o: PlayOpts,
  dbg: AudioDebug | null,
): AudioNode {
  const pos = o.pos && [o.pos.x, o.pos.y, o.pos.z].every(Number.isFinite) ? o.pos : undefined
  if (o.pos && !pos) {
    dbg?.warn('pos', o.pos)
  }
  if (pos) {
    return g.connect(createPanner(ctx, pos))
  }
  if (o.pan) {
    const p = ctx.createStereoPanner()
    p.pan.value = clampParam(dbg, 'pan', o.pan, [0, -1, 1])
    return g.connect(p)
  }
  return g
}
function playFile(rt: AudioRuntime, name: FileName, o: PlayOpts): Voice | null {
  const { ctx, graph, dbg } = rt
  const def = SFX_FILES[name]
  const buf = rt.buffers.get(def.url)
  if (!(ctx && graph && buf) || rt.paused) {
    if (ctx && !buf) {
      void loadAudioPack(rt, def.pack)
    }
    return null
  }
  const now = ctx.currentTime
  const when = clampWhen(rt, o.when)
  const sig = [o.gain, o.rate, o.offset, o.duration, o.bus, o.lowpass, o.pan, o.reverb].join('|')
  const dup = checkRetrigger(rt, name, sig, when)
  if (dup) {
    dbg?.log('dedupe', name)
    return dup
  }
  const priority = o.priority ?? false
  reclaimVoices(rt, now, priority ? null : name)
  const rate = clampParam(dbg, 'rate', o.rate, [1, RATE_MIN, RATE_MAX])
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = ctx.createGain()
  const peak = clampParam(dbg, 'gain', o.gain, [1, 0, GAIN_MAX]) * db(def.trim)
  let node: AudioNode = src
  if (o.lowpass) {
    node = node.connect(
      filterNode(
        ctx,
        'lowpass',
        clampParam(dbg, 'lowpass', o.lowpass, [18_000, 20, ctx.sampleRate * 0.45]),
      ),
    )
  }
  node.connect(g)
  const out = routeVoice(ctx, g, o, dbg)
  out.connect(graph.buses[o.bus ?? 'sfx'])
  if (o.reverb) {
    const s = gainNode(ctx, clampParam(dbg, 'reverb', o.reverb, [0, 0, 1.5]))
    out.connect(s)
    s.connect(graph.reverbIn)
    s.connect(graph.slapIn)
  }
  const start = def.start ?? 0
  const grid = def.grid && o.offset === undefined ? def.grid : null
  const pick = grid ? Math.floor(Math.random() * grid.count) * grid.step : o.offset
  const offset =
    start + clampParam(dbg, 'offset', pick, [0, 0, Math.max(0, buf.duration - start - 0.02)])
  const len = Math.max(
    0.02,
    clampParam(dbg, 'duration', o.duration ?? grid?.len, [buf.duration - offset, 0, 600]),
  )
  const end = when + len / rate
  applyEnvelope(g, [when, end], peak, 0.02)
  src.start(when, offset)
  src.stop(end + 0.01)
  const active: ActiveVoice = { name, src, gain: g, peak, end, priority, done: false }
  src.onended = () => {
    active.done = true
    src.disconnect()
  }
  rt.voices.push(active)
  const voice: Voice = {
    gain: g,
    stop: (at?: number) => {
      active.done = true
      fadeStopNode(g, src, Math.max(at ?? ctx.currentTime, ctx.currentTime))
    },
  }
  const rec = rt.starts.get(name)
  if (rec) {
    rec.times.push(when)
    rec.voice = voice
    rec.sig = sig
    rec.last = when
  } else {
    rt.starts.set(name, { times: [when], sig, voice, last: when })
  }
  return voice
}
function playLayer(rt: AudioRuntime, l: Layer, o: PlayOpts, priority: boolean): Voice | null {
  const rate = (o.rate ?? 1) * (l.rate ?? 1)
  const when = l.delay ? (o.when ?? rt.ctx?.currentTime ?? 0) + l.delay : o.when
  const { pos, ...rest } = o
  const diffuse = Boolean(pos && l.diffuse)
  const lo: PlayOpts = { ...rest, rate, priority, gain: (o.gain ?? 1) * db(l.trim ?? 0) }
  if (when !== undefined) {
    lo.when = when
  }
  if (pos && !diffuse) {
    lo.pos = pos
  }
  const rawD = pos
    ? Math.hypot(pos.x - rt.listener.x, pos.y - rt.listener.y, pos.z - rt.listener.z)
    : 0
  const d = Number.isFinite(rawD) ? rawD : 0
  if (diffuse) {
    lo.gain = (lo.gain ?? 1) * Math.min(1, 14 / (d + 10))
    lo.lowpass = Math.min(o.lowpass ?? 18_000, 9000 * Math.min(1, 30 / Math.max(30, d)))
  } else if (pos && d > 25) {
    lo.lowpass = Math.min(o.lowpass ?? 18_000, Math.max(1800, 18_000 * (25 / d) ** 1.4))
  }
  return playFile(rt, l.of, lo)
}
export function playSfx(rt: AudioRuntime, name: SfxName, o: PlayOpts = {}): Voice | null {
  rt.dbg?.log('play', name, o)
  const priority = o.priority ?? PRIORITY.has(name)
  let first: Voice | null = null
  for (const l of layersOf(name)) {
    first ??= playLayer(rt, l, o, priority)
  }
  return first
}
export const playImpact = (
  rt: AudioRuntime,
  surface: keyof typeof IMPACT,
  o: PlayOpts = {},
): Voice | null =>
  playSfx(rt, IMPACT[surface], { ...o, rate: (o.rate ?? 1) * (0.92 + Math.random() * 0.16) })
export function playUi(rt: AudioRuntime, name: UiName, gain = 1): Voice | null {
  if (rt.uiHushed || (rt.ctx?.currentTime ?? 0) < rt.lastCall + CALL_DUCK_HOLD) {
    rt.dbg?.log('uiHushed', name)
    return null
  }
  return playSfx(rt, name, { gain, rate: name === 'uiTick' ? 0.94 + Math.random() * 0.12 : 1 })
}
export function playWhizz(rt: AudioRuntime, pan: number, when?: number): void {
  rt.dbg?.log('whizz', pan, when)
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph) || rt.paused) {
    return
  }
  const t = clampWhen(rt, when, 'whizz when')
  const side = clampParam(dbg, 'whizz pan', pan, [0, -1, 1])
  const src = ctx.createBufferSource()
  src.buffer = graph.noise
  const f = filterNode(ctx, 'bandpass', 3800, 6)
  f.frequency.setValueAtTime(3800, t)
  f.frequency.exponentialRampToValueAtTime(900, t + 0.22)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(1.2, t + 0.09)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
  const p = ctx.createStereoPanner()
  p.pan.setValueAtTime(-side, t)
  p.pan.linearRampToValueAtTime(side, t + 0.25)
  src.connect(f).connect(g).connect(p).connect(graph.buses.sfx)
  src.start(t, Math.random() * 0.5, 0.3)
  src.onended = () => src.disconnect()
  playSfx(rt, 'flyby', { gain: 0.7, pan: side, when: t + 0.06 })
}
export function triggerCall(rt: AudioRuntime, when?: number): Voice | null {
  const { ctx, graph } = rt
  if (!(ctx && graph)) {
    return null
  }
  const at = clampWhen(rt, when)
  const songName = rt.song?.name ?? null
  for (const [bus, duck] of CALL_DUCK) {
    const level = (bus === 'music' && songName ? CALL_DUCK_SONG[songName] : undefined) ?? duck
    const g = graph.buses[bus].gain
    const base = BUS_LEVELS[bus]
    g.cancelScheduledValues(at)
    g.setTargetAtTime(base * level, at, 0.012)
    g.setTargetAtTime(base, at + CALL_DUCK_HOLD, 0.25)
  }
  rt.lastCall = at
  for (const h of rt.heartVoices) {
    if (h.t > at - 0.03 && h.t < at + CALL_CLEAR) {
      h.v.stop(Math.max(ctx.currentTime, Math.min(h.t, at) - 0.005))
    }
  }
  return playSfx(rt, 'bell', {
    gain: 1.25,
    when: at,
    pan: 0,
    reverb: 0.35,
    priority: true,
    bus: 'call',
  })
}
export function setHeartbeatBpm(rt: AudioRuntime, bpm: number): void {
  const b = clampParam(rt.dbg, 'heartbeat', bpm, [0, 0, 240])
  if (b > 0 && rt.heartBpm === 0) {
    rt.heartNext = (rt.ctx?.currentTime ?? 0) + 0.05
  }
  rt.heartBpm = b
}
export function updateHeartbeat(rt: AudioRuntime): void {
  const ctx = rt.ctx
  if (!ctx || rt.heartBpm <= 0 || rt.paused) {
    return
  }
  const now = ctx.currentTime
  rt.heartNext = Math.max(rt.heartNext, now + 0.02)
  if (rt.heartNext >= now + 0.12) {
    return
  }
  const t = rt.heartNext
  rt.heartNext += 60 / rt.heartBpm
  if (t > rt.lastCall - 0.03 && t < rt.lastCall + CALL_CLEAR) {
    return
  }
  rt.heartVoices.splice(0, rt.heartVoices.length, ...rt.heartVoices.filter((h) => h.t > now - 1))
  for (const [at, gain, rate, lowpass] of [
    [t, 1.1, 1, 900],
    [t + 0.16, 0.6, 0.92, 700],
  ] as const) {
    const v = playSfx(rt, 'heart', { gain, when: at, rate, lowpass })
    if (v) {
      rt.heartVoices.push({ t: at, v })
    }
  }
}
function speakSegment(
  rt: AudioRuntime,
  opts: { who: string; url: string; line: VoiceLine; delay: number; pan?: number },
): boolean {
  const { who, url, line, delay, pan = VOICE_PAN } = opts
  const { ctx, graph, dbg } = rt
  const buf = rt.buffers.get(url)
  if (!(ctx && graph && buf) || rt.paused) {
    if (ctx && !buf) {
      void decodeAudio(rt, url)
    }
    return false
  }
  const when = ctx.currentTime + clampParam(dbg, 'voice delay', delay, [0, 0, 10])
  const prev = rt.speaking.get(who)
  if (prev) {
    fadeStopNode(prev.gain, prev.src, when)
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  const g = ctx.createGain()
  const end = when + line.len
  applyEnvelope(g, [when, end], 1, VOICE_FADE)
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  src.connect(g).connect(p).connect(graph.buses.voice)
  const send = gainNode(ctx, who ? VOICE_ROOM.outlaw : VOICE_ROOM.player)
  p.connect(send).connect(graph.voiceRoom)
  src.start(when, line.at, line.len + 0.01)
  const mine: SpeakingVoice = { src, gain: g }
  rt.speaking.set(who, mine)
  if (who) {
    duckParam(graph.voiceDuck.gain, VOICE_DUCK, when, end - when)
  }
  src.onended = () => {
    src.disconnect()
    setTimeout(() => send.disconnect(), 1000)
    if (rt.speaking.get(who) === mine) {
      rt.speaking.delete(who)
    }
  }
  dbg?.log('voice', who || 'player', line.text || line.kind)
  return true
}
export function loadCharacterVoice(rt: AudioRuntime, who: string): void {
  const cast = VOICE_CAST[who]
  const load = rt.ctx ? decodeAudio : fetchRawAudio
  for (const url of cast ? [cast.url, PLAYER_VOICE.url] : [PLAYER_VOICE.url]) {
    void load(rt, url)
  }
}
export function speakLine(rt: AudioRuntime, who: string, text: string): boolean {
  const cast = VOICE_CAST[who]
  const key = lineKey(text)
  const line = cast?.lines.find((l) => lineKey(l.text) === key)
  return cast && line ? speakSegment(rt, { who, url: cast.url, line, delay: 0 }) : false
}
export function speakKind(rt: AudioRuntime, who: string, kind: VoiceKind, delay: number): boolean {
  const cast = VOICE_CAST[who]
  const pool = cast?.lines.filter((l) => l.kind === kind) ?? []
  const line = pool[Math.floor(Math.random() * pool.length)]
  return cast && line ? speakSegment(rt, { who, url: cast.url, line, delay }) : false
}
export function speakEffort(rt: AudioRuntime, kind: EffortKind, delay: number): boolean {
  const pool = PLAYER_VOICE.efforts[kind]
  const line = pool[Math.floor(Math.random() * pool.length)]
  return line ? speakSegment(rt, { who: '', url: PLAYER_VOICE.url, line, delay, pan: 0 }) : false
}
