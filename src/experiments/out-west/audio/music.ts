import { loadAudioPack } from './cache.ts'
import {
  BUFFER_LOOPS,
  DUEL_CUE,
  type FileName,
  LOOPS,
  type LoopName,
  SFX_FILES,
  SONG_TURNS,
  SONGS,
  type SongName,
  STINGS,
  type StingName,
} from './catalog.ts'
import { createPanner } from './graph.ts'
import { db, glide, smooth } from './math.ts'
import { Stream } from './stream.ts'
import {
  type AudioRuntime,
  type BedName,
  type Bus,
  clampParam,
  DECKS,
  GAIN_MAX,
  type Loop,
  SONG_ENTRY,
  type Vec3,
} from './types.ts'

const isBufferLoop = (name: LoopName): name is keyof typeof BUFFER_LOOPS =>
  Object.hasOwn(BUFFER_LOOPS, name)

function openStream(
  rt: AudioRuntime,
  spec: { url: string; points?: { start: number; end: number } },
): Stream | null {
  if (!(rt.ctx && rt.pool)) {
    return null
  }
  const s = new Stream(rt.ctx, rt.pool, spec, rt.dbg)
  rt.streams.add(s)
  rt.ticker ??= setInterval(() => tickStreams(rt), 30)
  return s
}

function tickStreams(rt: AudioRuntime): void {
  for (const s of rt.streams) {
    if (s.alive) {
      s.tick()
    } else {
      rt.streams.delete(s)
    }
  }
  if (rt.streams.size === 0 && rt.ticker) {
    clearInterval(rt.ticker)
    rt.ticker = null
  }
}

/** Pause streams while hidden; re-bless and retry blocked streams on any later gesture (iOS). */
export function watchPageVisibility(rt: AudioRuntime): void {
  if (typeof document === 'undefined') {
    return
  }
  document.addEventListener('visibilitychange', () => {
    for (const s of rt.streams) {
      if (document.hidden) {
        s.pause()
      } else {
        s.resume()
      }
    }
  })
  const retry = () => {
    if (rt.ctx?.state !== 'running') {
      return
    }
    rt.pool?.bless(DECKS)
    for (const s of rt.streams) {
      s.retry()
    }
  }
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) {
    globalThis.addEventListener(ev, retry, { capture: true, passive: true })
  }
}

export interface LoopOpts {
  name: LoopName
  gain: number
  bus: Bus
  pos?: Vec3 | undefined
}

function createBufferLoop(
  rt: AudioRuntime,
  opts: { file: FileName; gain: number; bus: Bus; pos?: Vec3 | undefined },
): Loop | null {
  const { file, gain, bus, pos } = opts
  const { ctx, graph, dbg } = rt
  const def = SFX_FILES[file]
  const buf = rt.buffers.get(def.url)
  if (!(ctx && graph && buf)) {
    void loadAudioPack(rt, def.pack)
    return null
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopStart = def.loop?.start ?? 0
  src.loopEnd = def.loop?.end ?? buf.duration
  const g = ctx.createGain()
  const trim = db(def.trim)
  g.gain.setValueAtTime(0, ctx.currentTime)
  g.gain.setTargetAtTime(
    clampParam(dbg, 'loop gain', gain, { fallback: 0, lo: 0, hi: GAIN_MAX }) * trim,
    ctx.currentTime,
    0.05,
  )
  src.connect(g)
  const out = pos ? createPanner(ctx, pos) : null
  if (out) {
    g.connect(out).connect(graph.buses[bus])
  } else {
    g.connect(graph.buses[bus])
  }
  src.start(ctx.currentTime, src.loopStart + Math.random() * (src.loopEnd - src.loopStart))
  let target = gain
  return {
    set: (v: number, ramp = 0.3) => {
      const value = clampParam(dbg, 'loop gain', v, { fallback: target, lo: 0, hi: GAIN_MAX })
      if (Math.abs(value - target) < 0.002) {
        return
      }
      target = value
      const r = clampParam(dbg, 'loop ramp', ramp, { fallback: 0.3, lo: 0, hi: 30 })
      glide(g.gain, value * trim, ctx.currentTime, r)
    },
    stop: () => {
      dbg?.log('loopStop', file)
      const t = ctx.currentTime
      glide(g.gain, 0, t, 0.15)
      src.stop(t + 0.3)
    },
  }
}

/**
 * A looping bed. Ambience streams from a media element (never decoded); `fuse` loops from its
 * decoded buffer (short, positional, several at once).
 */
export function createLoop(rt: AudioRuntime, opts: LoopOpts): Loop | null {
  const { name, gain, bus, pos } = opts
  const { ctx, graph, dbg } = rt
  dbg?.log('loop', name, gain, bus)
  if (isBufferLoop(name)) {
    return createBufferLoop(rt, { file: BUFFER_LOOPS[name], gain, bus, pos })
  }
  const def = LOOPS[name]
  const s = openStream(rt, def)
  if (!(s && ctx && graph)) {
    return null
  }
  const out = pos ? createPanner(ctx, pos) : null
  if (out) {
    s.out.connect(out).connect(graph.buses[bus])
  } else {
    s.out.connect(graph.buses[bus])
  }
  const trim = db(def.trim)
  const len = def.points.end - def.points.start
  let target = clampParam(dbg, 'loop gain', gain, { fallback: 0, lo: 0, hi: GAIN_MAX })
  s.start(target * trim, def.points.start + Math.random() * len * 0.8, 1.2)
  return {
    set: (v: number, ramp = 0.3) => {
      const value = clampParam(dbg, 'loop gain', v, { fallback: target, lo: 0, hi: GAIN_MAX })
      if (Math.abs(value - target) < 0.002) {
        return
      }
      target = value
      s.level(value * trim, clampParam(dbg, 'loop ramp', ramp, { fallback: 0.3, lo: 0, hi: 30 }))
    },
    stop: () => {
      dbg?.log('loopStop', name)
      s.stop(1)
    },
  }
}

export function updateTimeOfDay(
  rt: AudioRuntime,
  opts: { day: number; level: number; ramp: number },
): void {
  const d = clampParam(rt.dbg, 'day', opts.day, { fallback: 0, lo: 0, hi: 1 })
  const k = clampParam(rt.dbg, 'amb level', opts.level, { fallback: 1, lo: 0, hi: GAIN_MAX })
  const r = clampParam(rt.dbg, 'amb ramp', opts.ramp, { fallback: 1.5, lo: 0, hi: 30 })
  const dayW = 1 - smooth((d - 0.42) / 0.22)
  const nightW = smooth((d - 0.7) / 0.18)
  const want: Record<BedName, number> = {
    wind: dayW * 0.35,
    windDusk: Math.max(0, 1 - dayW - nightW) * 0.35,
    windNight: nightW * 0.4,
    crickets: smooth((d - 0.68) / 0.2) * 0.35,
  }
  const keys: readonly BedName[] = ['wind', 'windDusk', 'windNight', 'crickets']
  for (const key of keys) {
    const v = want[key] * k
    const have = rt.beds[key]
    if (v > 0.002) {
      if (have) {
        have.set(v, r)
      } else {
        const l = createLoop(rt, { name: key, gain: v, bus: 'amb' })
        if (l) {
          rt.beds[key] = l
        }
      }
    } else if (have) {
      have.stop()
      delete rt.beds[key]
    }
  }
}

export function stopAllAmbience(rt: AudioRuntime): void {
  for (const l of Object.values(rt.beds)) {
    l?.stop()
  }
  rt.beds = {}
}

function startSongStream(rt: AudioRuntime, name: SongName): void {
  if (!(rt.ctx && rt.graph) || rt.song?.name === name) {
    return
  }
  const def = SONGS[name]
  const s = openStream(rt, def)
  if (!s) {
    return
  }
  const old = rt.song
  if (old) {
    rt.songOffset.set(old.name, old.stream.position)
    old.stream.stop(1.2)
  }
  s.out.connect(rt.graph.musicFilter)
  const resume = rt.songOffset.get(name) ?? SONG_ENTRY[name] ?? 0
  s.start(db(def.trim), resume < def.points.end ? resume : def.points.start, old ? 1.2 : 0.4)
  rt.song = { name, stream: s }
  rt.dbg?.log('songStart', name, old?.name ?? null)
}

export function playMusicSong(rt: AudioRuntime, name: SongName): void {
  rt.dbg?.log('playSong', name, rt.song?.name ?? null)
  if (rt.wantSong !== name) {
    const alts = SONG_TURNS[name]
    if (alts) {
      const n = rt.turns.get(name) ?? 0
      rt.turns.set(name, n + 1)
      rt.turnOf.set(name, alts[n % alts.length] ?? name)
    }
  }
  rt.wantSong = name
  rt.section = 'full'
  startSongStream(rt, rt.turnOf.get(name) ?? name)
}

export function setMusicSection(rt: AudioRuntime, section: 'full' | 'duel'): void {
  if (rt.section === section) {
    return
  }
  rt.section = section
  const want = rt.wantSong
  if (want) {
    const cue = section === 'duel' ? DUEL_CUE[want] : undefined
    startSongStream(rt, cue ?? rt.turnOf.get(want) ?? want)
  }
}

export function playMusicSting(rt: AudioRuntime, name: StingName): void {
  rt.dbg?.log('sting', name)
  const def = STINGS[name]
  rt.sting?.stop(0.3)
  const s = openStream(rt, def)
  if (!(s && rt.graph)) {
    return
  }
  s.out.connect(rt.graph.buses.music)
  s.start(db(def.trim), 0, 0.01)
  rt.sting = s
  const active = rt.song
  if (active) {
    const { stream, name: songName } = active
    stream.level(db(SONGS[songName].trim - 14), 0.15)
    setTimeout(() => {
      if (rt.song?.stream === stream) {
        stream.level(db(SONGS[songName].trim), 2)
      }
    }, 5000)
  }
}

export function setMusicLevel(rt: AudioRuntime, dB: number, ramp: number): void {
  rt.dbg?.log('musicLevel', dB, ramp)
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph)) {
    return
  }
  const gain =
    dB === Number.NEGATIVE_INFINITY
      ? 0
      : db(clampParam(dbg, 'musicLevel', dB, { fallback: 0, lo: -120, hi: 12 }))
  if (gain >= db(-1)) {
    // the score back at full is the whole arrangement again (after the kill, on a new stage)
    setMusicSection(rt, 'full')
  }
  glide(
    graph.musicGain.gain,
    gain,
    ctx.currentTime,
    clampParam(dbg, 'musicLevel ramp', ramp, { fallback: 0.4, lo: 0, hi: 30 }),
  )
}

export function setMusicLowpass(rt: AudioRuntime, hz: number, ramp: number): void {
  rt.dbg?.log('musicLowpass', hz, ramp)
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph)) {
    return
  }
  const f = clampParam(dbg, 'musicLowpass', hz, {
    fallback: 18_000,
    lo: 40,
    hi: Math.min(18_000, ctx.sampleRate * 0.45),
  })
  glide(
    graph.musicFilter.frequency,
    f,
    ctx.currentTime,
    clampParam(dbg, 'musicLowpass ramp', ramp, { fallback: 0.6, lo: 0, hi: 30 }),
  )
}
