/**
 * Streamed audio: music and ambience beds play from `<audio>` elements routed into the Web Audio
 * graph, avoiding full-track decode memory. Two decks per stream crossfade at loop points.
 */
import { glide } from './math.ts'
export interface Deck {
  el: HTMLAudioElement
  gain: GainNode
  free: boolean
}
let silentUrl: string | null = null
function silence(): string {
  if (silentUrl) {
    return silentUrl
  }
  const n = 400
  const buf = new DataView(new ArrayBuffer(44 + n * 2))
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      buf.setUint8(o + i, s.charCodeAt(i))
    }
  }
  w(0, 'RIFF')
  buf.setUint32(4, 36 + n * 2, true)
  w(8, 'WAVEfmt ')
  buf.setUint32(16, 16, true)
  buf.setUint16(20, 1, true)
  buf.setUint16(22, 1, true)
  buf.setUint32(24, 8000, true)
  buf.setUint32(28, 16_000, true)
  buf.setUint16(32, 2, true)
  buf.setUint16(34, 16, true)
  w(36, 'data')
  buf.setUint32(40, n * 2, true)
  silentUrl = `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(buf.buffer)))}`
  return silentUrl
}
export interface DeckPool {
  bless: (n: number) => void
  take: () => Deck
  give: (d: Deck) => void
  readonly size: number
  readonly busy: number
}
export function createDeckPool(ctx: AudioContext): DeckPool {
  const decks: Deck[] = []
  const make = (): Deck => {
    const el = new Audio()
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    el.setAttribute('playsinline', '')
    el.setAttribute('aria-hidden', 'true')
    el.style.display = 'none'
    document.body.append(el)
    el.preservesPitch = false
    const gain = ctx.createGain()
    gain.gain.value = 0
    ctx.createMediaElementSource(el).connect(gain)
    const d: Deck = { el, gain, free: true }
    decks.push(d)
    return d
  }
  return {
    bless(n) {
      while (decks.length < n) {
        make()
      }
      for (const d of decks) {
        if (d.free && !d.el.src) {
          d.el.src = silence()
          d.el.play().then(
            () => d.el.pause(),
            () => undefined,
          )
        }
      }
    },
    take() {
      const d = decks.find((x) => x.free) ?? make()
      d.free = false
      return d
    },
    give(d) {
      if (!decks.includes(d)) {
        return
      }
      d.el.pause()
      d.el.playbackRate = 1
      d.gain.disconnect()
      d.gain.gain.cancelScheduledValues(0)
      d.gain.gain.value = 0
      d.free = true
    },
    get size() {
      return decks.length
    },
    get busy() {
      return decks.filter((d) => !d.free).length
    },
  }
}
export interface StreamSpec {
  url: string
  points?: { start: number; end: number } | undefined
}
export interface StreamDebug {
  log: (name: string, ...args: unknown[]) => void
}
const LEAD = 1.2
const XF = 0.06
const SCHEDULE = 0.12
const RATE_NUDGE = 0.05
const POST_ROLL = 1.5
function load(d: Deck, url: string, at: number): void {
  if (d.el.dataset.url !== url) {
    d.el.dataset.url = url
    d.el.src = url
  }
  d.el.currentTime = Math.max(0, at)
}
const CURVES = [true, false].map((up) =>
  Float32Array.from({ length: 32 }, (_, i) => (up ? Math.sin : Math.cos)(((i / 31) * Math.PI) / 2)),
)

export class Stream {
  readonly out: GainNode
  readonly spec: StreamSpec
  private readonly ctx: AudioContext
  private readonly pool: DeckPool
  private readonly dbg: StreamDebug | null
  private a: Deck | null = null
  private b: Deck | null = null
  private handoverAt = 0
  private dead = false as boolean
  private wasPlaying = false as boolean
  constructor(ctx: AudioContext, pool: DeckPool, spec: StreamSpec, dbg: StreamDebug | null) {
    this.ctx = ctx
    this.pool = pool
    this.spec = spec
    this.dbg = dbg
    this.out = ctx.createGain()
    this.out.gain.value = 0
  }
  get alive(): boolean {
    return !this.dead
  }
  get position(): number {
    return this.a?.el.currentTime ?? 0
  }
  start(level: number, offset = 0, fadeIn = 0.4): void {
    const d = this.pool.take()
    d.gain.connect(this.out)
    d.gain.gain.value = 1
    load(d, this.spec.url, offset)
    this.play(d)
    this.a = d
    const t = this.ctx.currentTime
    this.out.gain.cancelScheduledValues(t)
    this.out.gain.setValueAtTime(0, t)
    this.out.gain.linearRampToValueAtTime(level, t + Math.max(0.01, fadeIn))
  }
  private play(d: Deck): void {
    d.el.play().catch((e: unknown) => this.dbg?.log('streamBlocked', this.spec.url, String(e)))
  }
  level(v: number, ramp = 0.3): void {
    glide(this.out.gain, v, this.ctx.currentTime, ramp)
  }
  stop(fade = 1): void {
    if (this.dead) {
      return
    }
    this.dead = true
    this.level(0, fade)
    const decks = [this.a, this.b]
    this.a = null
    this.b = null
    setTimeout(
      () => {
        for (const d of decks) {
          if (d) {
            this.pool.give(d)
          }
        }
        this.out.disconnect()
      },
      (fade + 0.3) * 1000,
    )
  }
  pause(): void {
    this.wasPlaying = this.a !== null && !this.a.el.paused
    this.a?.el.pause()
    if (this.b) {
      this.pool.give(this.b)
      this.b = null
      this.handoverAt = 0
    }
  }
  resume(): void {
    if (this.wasPlaying && this.a && !this.dead) {
      this.play(this.a)
    }
  }
  retry(): void {
    if (this.a?.el.paused && !this.dead && !this.a.el.ended) {
      this.play(this.a)
    }
  }
  tick(): void {
    const a = this.a
    if (this.dead || !a) {
      return
    }
    const pts = this.spec.points
    if (!pts) {
      if (a.el.ended) {
        this.stop(0.05)
      }
      return
    }
    if (a.el.ended) {
      load(a, this.spec.url, pts.start)
      this.play(a)
      return
    }
    if (this.handoverAt > 0) {
      if (this.ctx.currentTime > this.handoverAt + 0.05) {
        const old = this.a
        this.a = this.b
        this.b = null
        this.handoverAt = 0
        if (old) {
          this.pool.give(old)
        }
      }
      return
    }
    const remaining = pts.end - a.el.currentTime
    if (!this.b && remaining <= LEAD && remaining > -0.5) {
      const b = this.pool.take()
      b.gain.connect(this.out)
      b.gain.gain.value = 0
      load(b, this.spec.url, pts.start - remaining)
      this.play(b)
      this.b = b
    } else if (this.b) {
      this.steer(this.b, a, remaining)
    }
  }
  private steer(b: Deck, a: Deck, remaining: number): void {
    const pts = this.spec.points
    if (!pts) {
      return
    }
    const ready = !b.el.paused && b.el.readyState >= 3
    const err = b.el.currentTime - pts.start - (a.el.currentTime - pts.end)
    if (!ready) {
      if (remaining > -POST_ROLL) {
        return
      }
    } else if (remaining > SCHEDULE + 0.05) {
      b.el.playbackRate = Math.min(1 + RATE_NUDGE, Math.max(1 - RATE_NUDGE, 1 - err / remaining))
      return
    } else if (remaining > SCHEDULE) {
      return
    }
    b.el.playbackRate = 1
    const now = this.ctx.currentTime
    const start = Math.max(now, now + remaining + 0.02 - XF / 2)
    for (const [d, up] of [
      [a, 1],
      [b, 0],
    ] as const) {
      d.gain.gain.cancelScheduledValues(now)
      d.gain.gain.setValueCurveAtTime(CURVES[up] as Float32Array<ArrayBuffer>, start, XF)
    }
    this.handoverAt = start + XF
    this.dbg?.log('loopSeam', this.spec.url.split('/').pop(), Math.round(err * 1000), ready)
  }
}
