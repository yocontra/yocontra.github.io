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
  loadAudioPack,
  SONG_ENTRY,
  type Vec3,
} from './types.ts'

function openStream(
  rt: AudioRuntime,
  spec: { url: string; points?: { start: number; end: number } },
): Stream | null {
  if (!(rt.ctx && rt.pool)) {
    return null
  }
  const s = new Stream(rt.ctx, rt.pool, spec, rt.dbg)
  rt.streams.add(s)
  rt.ticker ??= setInterval(() => {
    for (const st of rt.streams) {
      if (st.alive) {
        st.tick()
      } else {
        rt.streams.delete(st)
      }
    }
    if (rt.streams.size === 0 && rt.ticker) {
      clearInterval(rt.ticker)
      rt.ticker = null
    }
  }, 30)
  return s
}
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
const connectBus = (ctx: AudioContext, src: AudioNode, busNode: AudioNode, pos?: Vec3) =>
  pos ? src.connect(createPanner(ctx, pos)).connect(busNode) : src.connect(busNode)
function makeLoopHandle(
  dbg: AudioRuntime['dbg'],
  label: string,
  initial: number,
  hooks: { apply: (v: number, ramp: number) => void; onStop: () => void },
): Loop {
  let target = initial
  return {
    set: (v: number, ramp = 0.3) => {
      const value = clampParam(dbg, 'loop gain', v, [target, 0, GAIN_MAX])
      if (Math.abs(value - target) < 0.002) {
        return
      }
      target = value
      hooks.apply(value, clampParam(dbg, 'loop ramp', ramp, [0.3, 0, 30]))
    },
    stop: () => {
      dbg?.log('loopStop', label)
      hooks.onStop()
    },
  }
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
    clampParam(dbg, 'loop gain', gain, [0, 0, GAIN_MAX]) * trim,
    ctx.currentTime,
    0.05,
  )
  src.connect(g)
  connectBus(ctx, g, graph.buses[bus], pos)
  src.start(ctx.currentTime, src.loopStart + Math.random() * (src.loopEnd - src.loopStart))
  return makeLoopHandle(dbg, file, gain, {
    apply: (v, r) => glide(g.gain, v * trim, ctx.currentTime, r),
    onStop: () => {
      glide(g.gain, 0, ctx.currentTime, 0.15)
      src.stop(ctx.currentTime + 0.3)
    },
  })
}
export function createLoop(rt: AudioRuntime, opts: LoopOpts): Loop | null {
  const { name, gain, bus, pos } = opts
  const { ctx, graph, dbg } = rt
  dbg?.log('loop', name, gain, bus)
  if (Object.hasOwn(BUFFER_LOOPS, name)) {
    return createBufferLoop(rt, {
      file: BUFFER_LOOPS[name as keyof typeof BUFFER_LOOPS],
      gain,
      bus,
      pos,
    })
  }
  const def = LOOPS[name as keyof typeof LOOPS]
  const s = openStream(rt, def)
  if (!(s && ctx && graph)) {
    return null
  }
  connectBus(ctx, s.out, graph.buses[bus], pos)
  const trim = db(def.trim)
  const target = clampParam(dbg, 'loop gain', gain, [0, 0, GAIN_MAX])
  s.start(
    target * trim,
    def.points.start + Math.random() * (def.points.end - def.points.start) * 0.8,
    1.2,
  )
  return makeLoopHandle(dbg, name, target, {
    apply: (v, r) => s.level(v * trim, r),
    onStop: () => s.stop(1),
  })
}
export function updateTimeOfDay(
  rt: AudioRuntime,
  opts: { day: number; level: number; ramp: number },
): void {
  const d = clampParam(rt.dbg, 'day', opts.day, [0, 0, 1])
  const k = clampParam(rt.dbg, 'amb level', opts.level, [1, 0, GAIN_MAX])
  const r = clampParam(rt.dbg, 'amb ramp', opts.ramp, [1.5, 0, 30])
  const dayW = 1 - smooth((d - 0.42) / 0.22)
  const nightW = smooth((d - 0.7) / 0.18)
  const want: Record<BedName, number> = {
    wind: dayW * 0.35,
    windDusk: Math.max(0, 1 - dayW - nightW) * 0.35,
    windNight: nightW * 0.4,
    crickets: smooth((d - 0.68) / 0.2) * 0.35,
  }
  for (const key of ['wind', 'windDusk', 'windNight', 'crickets'] as const) {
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
    startSongStream(
      rt,
      (section === 'duel' ? DUEL_CUE[want] : undefined) ?? rt.turnOf.get(want) ?? want,
    )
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
    dB === Number.NEGATIVE_INFINITY ? 0 : db(clampParam(dbg, 'musicLevel', dB, [0, -120, 12]))
  if (gain >= db(-1)) {
    setMusicSection(rt, 'full')
  }
  glide(
    graph.musicGain.gain,
    gain,
    ctx.currentTime,
    clampParam(dbg, 'musicLevel ramp', ramp, [0.4, 0, 30]),
  )
}
export function setMusicLowpass(rt: AudioRuntime, hz: number, ramp: number): void {
  rt.dbg?.log('musicLowpass', hz, ramp)
  const { ctx, graph, dbg } = rt
  if (!(ctx && graph)) {
    return
  }
  const f = clampParam(dbg, 'musicLowpass', hz, [
    18_000,
    40,
    Math.min(18_000, ctx.sampleRate * 0.45),
  ])
  glide(
    graph.musicFilter.frequency,
    f,
    ctx.currentTime,
    clampParam(dbg, 'musicLowpass ramp', ramp, [0.6, 0, 30]),
  )
}
