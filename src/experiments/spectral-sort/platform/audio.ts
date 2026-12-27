import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'
import { SOUNDS } from '../assets/files.ts'

const url = (name: string): string | undefined => SOUNDS[`./audio/${name}.mp3`]

const FADE = 0.8 // seconds to change the song
const AGAIN = 3 // seconds before a failed song or a stopped output gets a new try
const EFFECTS = 0.62 // leaves room for about ten sounds at once
const MUSIC = 0.38
const AT_ONCE = 20
const UNLOCK = ['pointerdown', 'touchend', 'keydown', 'click'] as const

interface Voice {
  readonly song: string
  readonly source: AudioBufferSourceNode
  readonly gain: GainNode
  level: number
}

/**
 * Plays effects and crossfades the songs. A song is complete in memory before it starts, so a lost
 * network cannot stop it. The old song continues until the new one is ready.
 */
export class Sound extends WebAudioEngineBase {
  effects = 0.9
  music = 0.7
  /** Lowers the music for a moment. */
  duck = 1
  private readonly buffers = new Map<string, AudioBuffer | null>()
  private readonly songs = new Map<string, AudioBuffer | null>()
  private voices: Voice[] = []
  private song = ''
  private wait = 0
  private playing = 0
  private touched = false
  private asleep = false

  protected override configureChain({ ctx, master, sfxMaster, compressor }: AudioBusNodes): void {
    compressor.threshold.value = -14
    compressor.ratio.value = 5
    compressor.attack.value = 0.004
    compressor.release.value = 0.18
    sfxMaster.connect(master)
    master.connect(compressor)
    compressor.connect(ctx.destination)
  }

  /** Browsers permit sound only after a touch or a key. */
  listen(): () => void {
    const start = () => {
      const first = !this.touched
      this.touched = true
      this.ready()
      if (first) {
        this.preload()
      }
    }
    for (const name of UNLOCK) {
      globalThis.addEventListener(name, start, { passive: true })
    }
    return () => {
      for (const name of UNLOCK) {
        globalThis.removeEventListener(name, start)
      }
      this.stopSongs()
    }
  }

  private stopSongs(): void {
    for (const v of this.voices) {
      v.source.stop()
      v.gain.disconnect()
    }
    this.voices = []
  }

  /** Starts the wanted song as soon as it is in memory. */
  private playSong(ctx: AudioContext, out: GainNode): void {
    const { song } = this
    if (!song || this.voices.at(-1)?.song === song) {
      return
    }
    const buffer = this.songs.get(song)
    if (!buffer) {
      this.loadSong(ctx, song)
      return
    }
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.value = 0
    source.connect(gain).connect(out)
    source.start()
    this.voices.push({ song, source, gain, level: 0 })
    // A song is large, so only the current one stays in memory.
    for (const name of this.songs.keys()) {
      if (name !== song) {
        this.songs.delete(name)
      }
    }
  }

  private loadSong(ctx: AudioContext, song: string): void {
    const file = url(song)
    if (!file || this.songs.has(song) || this.wait > 0) {
      return
    }
    this.songs.set(song, null)
    void fetch(file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => this.songs.set(song, b))
      .catch(() => {
        this.songs.delete(song)
        this.wait = AGAIN
      })
  }

  private preload(): void {
    for (const path of Object.keys(SOUNDS)) {
      const name = path.slice(path.lastIndexOf('/') + 1, -4)
      if (!name.startsWith('music')) {
        this.load(name)
      }
    }
  }

  private load(name: string): void {
    const { ctx } = this
    const file = url(name)
    if (!(ctx && file) || this.buffers.has(name)) {
      return
    }
    this.buffers.set(name, null)
    void fetch(file)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => this.buffers.set(name, b))
      .catch(() => this.buffers.delete(name))
  }

  play(name: string, volume = 1): void {
    if (this.effects <= 0 || !this.touched || this.playing >= AT_ONCE) {
      return
    }
    const r = this.ready()
    const buffer = this.buffers.get(name)
    if (!(r && buffer)) {
      this.load(name)
      return
    }
    const source = r.ctx.createBufferSource()
    const gain = r.ctx.createGain()
    source.buffer = buffer
    gain.gain.value = volume * this.effects * EFFECTS
    source.connect(gain).connect(r.out)
    this.playing++
    source.onended = () => {
      this.playing--
      gain.disconnect()
    }
    source.start()
  }

  track(name: string): void {
    this.song = name
  }

  /** Stops all sound while the page is hidden. */
  sleep(on: boolean): void {
    this.asleep = on
    if (on) {
      void this.ctx?.suspend().catch(() => undefined)
    } else if (this.touched) {
      this.ready()
    }
  }

  tick(dt: number): void {
    this.duck = Math.min(1, this.duck + dt * 0.7)
    this.wait = Math.max(0, this.wait - dt)
    const { ctx, master } = this
    if (!(ctx && master && this.touched) || this.asleep) {
      return
    }
    if (ctx.state !== 'running') {
      // A call or another app can stop the output. It must start again without a touch.
      if (this.wait === 0) {
        this.wait = AGAIN
        this.ready()
      }
      return
    }
    if (this.music > 0) {
      this.playSong(ctx, master)
    }
    const last = this.voices.at(-1)
    this.voices = this.voices.filter((v) => {
      const live = v === last && this.music > 0
      v.level = Math.max(0, Math.min(1, v.level + (live ? dt : -dt) / FADE))
      v.gain.gain.setTargetAtTime(v.level * this.music * MUSIC * this.duck, ctx.currentTime, 0.02)
      if (live || v.level > 0) {
        return true
      }
      v.source.stop()
      v.gain.disconnect()
      return false
    })
  }
}

export const sound = new Sound()
