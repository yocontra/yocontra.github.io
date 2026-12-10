import { loadAudioPack } from './cache.ts'
import {
  type FileName,
  type Layer,
  layersOf,
  PRIORITY,
  SFX_FILES,
  type SfxName,
} from './catalog.ts'
import type { AudioDebug } from './debug.ts'
import { createPanner } from './graph.ts'
import { db, glide } from './math.ts'
import {
  type ActiveVoice,
  type AudioRuntime,
  clampParam,
  FADE,
  GAIN_MAX,
  type PlayOpts,
  RATE_MAX,
  RATE_MIN,
  type Vec3,
  type Voice,
} from './types.ts'

/** Max simultaneous one-shot voices. */
const MAX_VOICES = 24
/**
 * Re-trigger guard. The same sample with the same settings asked for again
 * within this long of the previous request is one sound requested every
 * frame. Copies stacked a frame apart comb-filter into a loud metallic screech,
 * so the repeat is dropped and the original handle is returned. The window
 * slides with each request, so a per-frame caller gets exactly one voice.
 */
const RETRIGGER = 0.15
/** Whatever the settings, at most this many starts of one sample inside BURST seconds. */
const BURST_COUNT = 4
const BURST = 0.25
/** And at most this many live non-priority voices of one sample; the oldest is faded out. */
const MAX_PER_NAME = 4

export function fadeStopNode(g: GainNode, src: AudioBufferSourceNode, at: number): void {
  try {
    glide(g.gain, 0, at, 0.04)
    src.stop(at + 0.08)
  } catch {
    // already stopped
  }
}

/** Free a pool slot: fade out the oldest non-priority voice. */
function reclaimVoices(rt: AudioRuntime, now: number, name: SfxName | null): void {
  for (let i = rt.voices.length - 1; i >= 0; i--) {
    const v = rt.voices[i]
    if (v && (v.done || v.end < now)) {
      rt.voices.splice(i, 1)
    }
  }
  // Long priority tails (a tolling bell) may overlap freely; others are capped per sample.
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

/**
 * Returns the existing handle when this request re-triggers a sample that is
 * already sounding: the same settings again within RETRIGGER of the previous
 * request (the window slides, so a per-frame caller gets one voice), or past
 * the BURST budget. Otherwise null and the voice plays.
 */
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

/** Spatial (equal-power panner), stereo pan, or straight through. */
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
    const p = createPanner(ctx, pos)
    g.connect(p)
    return p
  }
  if (o.pan) {
    const p = ctx.createStereoPanner()
    p.pan.value = clampParam(dbg, 'pan', o.pan, { fallback: 0, lo: -1, hi: 1 })
    g.connect(p)
    return p
  }
  return g
}

function recordStart(
  rt: AudioRuntime,
  name: FileName,
  entry: { when: number; sig: string; voice: Voice },
): void {
  const rec = rt.starts.get(name)
  if (rec) {
    rec.times.push(entry.when)
    rec.voice = entry.voice
    rec.sig = entry.sig
    rec.last = entry.when
  } else {
    rt.starts.set(name, {
      times: [entry.when],
      voice: entry.voice,
      sig: entry.sig,
      last: entry.when,
    })
  }
}

function playFile(rt: AudioRuntime, name: FileName, o: PlayOpts): Voice | null {
  const { ctx, graph, dbg } = rt
  const def = SFX_FILES[name]
  const buf = rt.buffers.get(def.url)
  if (!(ctx && graph && buf) || rt.paused) {
    if (ctx && !buf) {
      // A pack that was never asked for: start loading so the next request plays.
      void loadAudioPack(rt, def.pack)
    }
    return null
  }
  const now = ctx.currentTime
  const when = Math.max(
    clampParam(dbg, 'when', o.when, { fallback: now, lo: Number.NEGATIVE_INFINITY, hi: now + 30 }),
    now,
  )
  const sig = [o.gain, o.rate, o.offset, o.duration, o.bus, o.lowpass, o.pan, o.reverb].join('|')
  const dup = checkRetrigger(rt, name, sig, when)
  if (dup) {
    dbg?.log('dedupe', name)
    return dup
  }
  const priority = o.priority ?? false
  reclaimVoices(rt, now, priority ? null : name)
  const rate = clampParam(dbg, 'rate', o.rate, { fallback: 1, lo: RATE_MIN, hi: RATE_MAX })
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = ctx.createGain()
  const peak = clampParam(dbg, 'gain', o.gain, { fallback: 1, lo: 0, hi: GAIN_MAX }) * db(def.trim)
  // Short attack ramp from silence: no clicks even when starting mid-file.
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(peak, when + FADE)
  let node: AudioNode = src
  if (o.lowpass) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = clampParam(dbg, 'lowpass', o.lowpass, {
      fallback: 18_000,
      lo: 20,
      hi: ctx.sampleRate * 0.45,
    })
    node.connect(f)
    node = f
  }
  node.connect(g)
  const out = routeVoice(ctx, g, o, dbg)
  out.connect(graph.buses[o.bus ?? 'sfx'])
  if (o.reverb) {
    const s = ctx.createGain()
    s.gain.value = clampParam(dbg, 'reverb', o.reverb, { fallback: 0, lo: 0, hi: 1.5 })
    out.connect(s)
    s.connect(graph.reverbIn)
    s.connect(graph.slapIn)
  }
  const start = def.start ?? 0
  // A gridded file played without an offset: one random variant, not the whole run.
  const grid = def.grid && o.offset === undefined ? def.grid : null
  const pick = grid ? Math.floor(Math.random() * grid.count) * grid.step : o.offset
  const offset =
    start +
    clampParam(dbg, 'offset', pick, {
      fallback: 0,
      lo: 0,
      hi: Math.max(0, buf.duration - start - 0.02),
    })
  const len = Math.max(
    0.02,
    clampParam(dbg, 'duration', o.duration ?? grid?.len, {
      fallback: buf.duration - offset,
      lo: 0,
      hi: 600,
    }),
  )
  const end = when + len / rate
  // Fade the tail too, so sprite slices end cleanly.
  g.gain.setValueAtTime(peak, Math.max(when + FADE, end - 0.02))
  g.gain.linearRampToValueAtTime(0, end)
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
  recordStart(rt, name, { when, sig, voice })
  return voice
}

function listenerDistance(listener: Vec3, p: Vec3): number {
  const d = Math.hypot(p.x - listener.x, p.y - listener.y, p.z - listener.z)
  return Number.isFinite(d) ? d : 0
}

function playLayer(rt: AudioRuntime, l: Layer, o: PlayOpts, priority: boolean): Voice | null {
  const trim = db(l.trim ?? 0)
  const rate = (o.rate ?? 1) * (l.rate ?? 1)
  const now = rt.ctx?.currentTime ?? 0
  const when = l.delay ? (o.when ?? now) + l.delay : o.when
  const { pos, ...rest } = o
  const diffuse = Boolean(pos && l.diffuse)
  const lo: PlayOpts = { ...rest, rate, priority, gain: (o.gain ?? 1) * trim }
  if (when !== undefined) {
    lo.when = when
  }
  if (pos && !diffuse) {
    lo.pos = pos
  }
  const d = pos ? listenerDistance(rt.listener, pos) : 0
  if (diffuse) {
    // The town answers from everywhere: no panning, and a far slower falloff than the crack.
    lo.gain = (lo.gain ?? 1) * Math.min(1, 14 / (d + 10))
    lo.lowpass = Math.min(o.lowpass ?? 18_000, 9000 * Math.min(1, 30 / Math.max(30, d)))
  } else if (pos && d > 25) {
    // Air absorption: the far crack loses its top end.
    lo.lowpass = Math.min(o.lowpass ?? 18_000, Math.max(1800, 18_000 * (25 / d) ** 1.4))
  }
  return playFile(rt, l.of, lo)
}

/**
 * Play a sound. Layered sounds (`fire`, `rifleFire`…) fire every layer; for a positioned shot
 * the diffuse town tail plays unpanned and falls off slowly while the direct crack is panned,
 * distance-attenuated and dulled by air, as a gunshot is outdoors.
 */
export function playSfx(rt: AudioRuntime, name: SfxName, o: PlayOpts = {}): Voice | null {
  rt.dbg?.log('play', name, o)
  const layers = layersOf(name)
  const priority = o.priority ?? PRIORITY.has(name)
  let first: Voice | null = null
  for (const l of layers) {
    const v = playLayer(rt, l, o, priority)
    first ??= v
  }
  return first
}
