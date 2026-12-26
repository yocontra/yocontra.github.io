import { type AudioBusNodes, WebAudioEngineBase } from '../../shared/platform/audio.ts'

const FILES = import.meta.glob<string>('../assets/audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
})
const url = (name: string): string | undefined => FILES[`../assets/audio/${name}.mp3`]

const FADE = 0.8 // seconds to change the song
const EFFECTS = 0.62 // leaves room for about ten sounds at once
const MUSIC = 0.38
const AT_ONCE = 20
const UNLOCK = ['pointerdown', 'touchend', 'keydown', 'click'] as const

interface Deck {
  readonly element: HTMLAudioElement
  gain: GainNode | null
  level: number
  song: string
}

/** Plays effects and crossfades the songs. A song streams, so it starts at once and needs little memory. */
export class Sound extends WebAudioEngineBase {
  effects = 0.9
  music = 0.7
  /** Lowers the music for a moment. */
  duck = 1
  private readonly buffers = new Map<string, AudioBuffer | null>()
  private readonly decks: Deck[] = []
  private now = 0
  private song = ''
  private playing = 0
  private touched = false
  private asleep = false

  protected configureChain({ ctx, master, sfxMaster, compressor }: AudioBusNodes): void {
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
      this.connectDecks()
      if (first) {
        // Both players must start inside this event, or iOS keeps the second one silent.
        for (const d of this.decks) {
          void d.element.play().catch(() => undefined)
        }
        this.preload()
      }
      this.playSong()
    }
    for (const name of UNLOCK) {
      globalThis.addEventListener(name, start, { passive: true })
    }
    return () => {
      for (const name of UNLOCK) {
        globalThis.removeEventListener(name, start)
      }
      for (const d of this.decks) {
        d.element.pause()
      }
    }
  }

  private connectDecks(): void {
    const { ctx, master } = this
    if (!(ctx && master) || this.decks.length > 0) {
      return
    }
    for (let i = 0; i < 2; i++) {
      const element = new Audio()
      element.loop = true
      element.preload = 'auto'
      const gain = ctx.createGain()
      gain.gain.value = 0
      ctx.createMediaElementSource(element).connect(gain)
      gain.connect(master)
      this.decks.push({ element, gain, level: 0, song: '' })
    }
    const now = this.decks[this.now]
    if (now && this.song) {
      this.cue(now, this.song)
    }
  }

  private cue(d: Deck, song: string): void {
    const file = url(song)
    if (file && d.song !== song) {
      d.song = song
      d.element.src = file
    }
  }

  private playSong(): void {
    const d = this.decks[this.now]
    if (d?.song && d.element.paused && this.music > 0 && !this.asleep) {
      void d.element.play().catch(() => undefined)
    }
  }

  private preload(): void {
    for (const path of Object.keys(FILES)) {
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
    if (name === this.song) {
      return
    }
    this.song = name
    this.now = 1 - this.now
    const d = this.decks[this.now]
    if (d) {
      d.level = 0
      this.cue(d, name)
      this.playSong()
    }
  }

  /** Stops the song while the page is hidden. */
  sleep(on: boolean): void {
    this.asleep = on
    if (on) {
      for (const d of this.decks) {
        d.element.pause()
      }
    } else {
      this.playSong()
    }
  }

  tick(dt: number): void {
    this.duck = Math.min(1, this.duck + dt * 0.7)
    const { ctx } = this
    if (!ctx) {
      return
    }
    this.decks.forEach((d, i) => {
      const live = i === this.now && this.music > 0
      d.level = Math.max(0, Math.min(1, d.level + (live ? dt : -dt) / FADE))
      d.gain?.gain.setTargetAtTime(d.level * this.music * MUSIC * this.duck, ctx.currentTime, 0.02)
      if (d.level === 0 && !d.element.paused) {
        d.element.pause()
      }
    })
    this.playSong()
  }
}

export const sound = new Sound()
