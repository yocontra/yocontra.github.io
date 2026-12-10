/**
 * Shared DSP and path helpers for the shipped out west 3D audio recipes (`recipes.ts`,
 * `recipes-music.ts`, `frontier-recipes.ts`).
 */
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { beatGrid, gallop } from './beats.ts'
import {
  type Ch,
  events,
  fade,
  filt,
  gain,
  linToDb,
  load,
  loopify,
  loudness,
  mixInto,
  onset,
  type Packed,
  pack,
  peak,
  secs,
  silence,
  slice,
} from './dsp.ts'
import { findLoop, findLoopAmong } from './loops.ts'

export const HERE = import.meta.dir
const RAW = resolve(HERE, 'raw')
const ROOT = resolve(HERE, '../..')
/** The redesign commit the 2019 / CC0 originals are read from, so a rebuild never re-processes its own output. */
const ORIGIN = 'ed10ef6'

export interface Recipe {
  /** Output path under `public/experiments/out-west/3d/`. */
  out: string
  /** Loudness target, LUFS (integrated; loudest momentary for one-shots). */
  lufs: number
  /** Most the limiter may take off the peaks, dB. */
  maxGR?: number
  kbps?: number
  credit: string
  make: () => Ch | Packed
}

export interface GridOpts {
  n: number
  step: number
  len: number
  minGap: number
}

export const raw = (id: string) => `${RAW}/${id}.mp3`
/** A Lyria take (`generate.ts`: take N is seed + N − 1). */
export const lyriaTake = (id: string, take: number) =>
  `${RAW}/${id}${take > 1 ? `.t${take}` : ''}.wav`

/** An original from the repo at ORIGIN, extracted once into raw/orig. */
function orig(path: string): string {
  const out = `${RAW}/orig/${path.replaceAll('/', '_')}`
  if (!existsSync(out)) {
    mkdirSync(dirname(out), { recursive: true })
    const p = Bun.spawnSync(['git', 'show', `${ORIGIN}:${path}`], { cwd: ROOT, stdout: 'pipe' })
    if (p.exitCode !== 0) {
      throw new Error(`git show ${ORIGIN}:${path} failed`)
    }
    Bun.write(out, p.stdout)
  }
  return out
}
export const OLD = (f: string) => orig(`public/experiments/out-west/assets/${f}`)
export const OLD3D = (f: string) => orig(`public/experiments/out-west/3d/sfx/${f}`)

/** Normalise to a sample peak, so layer gains below mean something. */
export const norm = (ch: Ch, db = 0) => gain(ch, db - linToDb(peak(ch)))

/** Cut from just before the attack, keep `len` s, fade the end. */
export function shot(ch: Ch, len: number, fadeOut = Math.min(0.25, len * 0.4), rel = -30): Ch {
  const o = Math.max(0, onset(ch, rel) - 0.003)
  return fade(slice(ch, o, o + len), 0.002, fadeOut)
}

/** Lay `n` separate events from a performance onto a fixed grid (`step` s apart, `len` s each). */
export function grid(ch: Ch, opts: GridOpts): Ch {
  const { n, step, len, minGap } = opts
  const at = events(ch, n, minGap)
  let out = silence(step * n, 1)
  at.forEach((t, i) => {
    const one = fade(slice(ch, Math.max(0, t - 0.008), t + len), 0.003, len * 0.45)
    out = mixInto(out, norm(one, -1), i * step)
  })
  return out
}

/** Seamless streamed loop from a take that is already loop-shaped (ElevenLabs `--loop`). */
export function bed(ch: Ch, x = 1, post = 2): Packed {
  const body = loopify(ch, 0, secs(ch), x)
  return pack(body, slice(body, secs(body) - post), post)
}

/** Pseudo-stereo from mono: two different short early-reflection patterns, one per side. */
export function widen(m: Ch, a = '23|61', b = '37|79'): Ch {
  const l = filt(m, `aecho=1:0.7:${a}:0.22|0.14`)[0]
  const r = filt(m, `aecho=1:0.7:${b}:0.22|0.14`)[0]
  const n = Math.min(l?.length ?? 0, r?.length ?? 0)
  return [l?.slice(0, n) ?? new Float32Array(0), r?.slice(0, n) ?? new Float32Array(0)]
}

/** Pitch by semitones, keeping tempo (`keep`) or letting it follow like tape (darker, slower). */
export function pitch(path: string, ch: 1 | 2, semis: number, keep: boolean): Ch {
  const r = 2 ** (semis / 12)
  const tempo = keep ? `,atempo=${(1 / r).toFixed(6)}` : ''
  return load(path, ch, `asetrate=${Math.round(48_000 * r)},aresample=48000${tempo}`)
}

/** A through-composed theme: play from the top, loop [start, end) found by `findLoop`. */
export function theme(path: string, sMax: number, endBy: number): Packed {
  const ch = load(path, 2)
  const lp = findLoop(ch, { sMin: 2, sMax, minLen: endBy * 0.6, eMax: endBy })
  const body = loopify(ch, lp.start, lp.end, 0.35)
  const intro = slice(ch, 0, lp.start)
  return pack(body, fade(intro, 0.01, 0), 2)
}

/** Lyria takes end mid-phrase: a loop must close this long before the end (plus `findLoop`'s 4 s window). */
const LYRIA_TAIL = 0.6

/**
 * A Lyria theme looped on whole bars: the beat grid (`beats.ts`) gives the downbeats, and the loop
 * is the best-matching (start downbeat, whole-bar length) pair that leaves room for the comparison
 * window, the longest few lengths preferred. `hot` lays the galloping streak layer on the beats:
 * its grid is fitted to the loop exactly (whole bars), so it wraps with the music.
 */
export function act(take: string, hot: boolean): Packed {
  const ch = load(take, 2)
  const g = beatGrid(ch)
  const bar = g.period * 4
  const last = secs(ch) - LYRIA_TAIL - 4
  const downs = g.beats.filter((t, i) => i % 4 === g.first % 4 && t >= 0.25 && t <= 7)
  const most = Math.floor((last - (downs[0] ?? 0)) / bar)
  const pairs: [number, number][] = []
  for (const s of downs) {
    for (let n = Math.max(4, most - 2); s + n * bar <= last; n++) {
      pairs.push([s, s + n * bar])
    }
  }
  const lp = findLoopAmong(ch, pairs)
  const bars = Math.round((lp.end - lp.start) / bar)
  console.log(
    `  ${take.split('/').pop()}: ${g.bpm.toFixed(1)} bpm, loop ${lp.start.toFixed(2)}–${lp.end.toFixed(2)} s (${bars} bars, match ${lp.score.toFixed(3)})`,
  )
  let body = loopify(ch, lp.start, lp.end, 0.25)
  let intro = fade(slice(ch, 0, lp.start), 0.01, 0)
  if (hot) {
    // beats every (loop / whole beats) s from the body's first sample, so the layer wraps exactly
    const p = secs(body) / (bars * 4)
    const layer = (len: number, downbeat: number) => gallop(len, downbeat, p)
    const level = loudness(body).lufs - 7
    const drums = layer(secs(body), 0)
    const k = level - loudness(drums).lufs
    body = mixInto(body, drums, 0, k)
    const lead = layer(secs(intro), secs(intro))
    intro = mixInto(intro, fade(lead, Math.min(2, secs(intro)), 0), 0, k)
  }
  return pack(body, intro, 2)
}

export const LYRIA = 'generated (Lyria 2, Google)'
export const GEN = 'generated (ElevenLabs)'
/** Wind takes are mostly sub-80 Hz rumble that phone speakers can't play: thin it, add air. */
export const WIND_AIR = 'highpass=f=55,equalizer=f=900:t=q:w=1:g=3,highshelf=f=2500:g=6'
