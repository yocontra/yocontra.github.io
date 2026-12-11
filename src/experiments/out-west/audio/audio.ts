import {
  type LoopName,
  layersOf,
  MUSIC_TRIM,
  type Pack,
  SFX_FILES,
  type SfxName,
  SONGS,
  type SongName,
  type StingName,
  type UiName,
  victorySting,
} from './catalog.ts'
import {
  applyListenerPose,
  createVoiceChatNode,
  initEngineAudio,
  type ListenerPose,
  measureOutputLatencyMs,
  perfTimeToCtx,
  setMonoOutput,
} from './graph.ts'
import { db, glide, taper } from './math.ts'
import {
  createLoop,
  playMusicSong,
  playMusicSting,
  setMusicLevel,
  setMusicLowpass,
  setMusicSection,
  stopAllAmbience,
  updateTimeOfDay,
  watchPageVisibility,
} from './music.ts'
import {
  fadeStopNode,
  type IMPACT,
  loadCharacterVoice,
  playImpact,
  playSfx,
  playUi,
  playWhizz,
  setHeartbeatBpm,
  speakEffort,
  speakKind,
  speakLine,
  triggerCall,
  updateHeartbeat,
} from './sfx.ts'
import {
  type Bus,
  bellUrl,
  clampParam,
  createAudioRuntime,
  DECKS,
  decodeAudio,
  decodedMemoryBytes,
  fetchRawAudio,
  type Loop,
  loadAudioPack,
  type PlayOpts,
  type Vec3,
  type Voice,
  type VoiceChatNode,
  type VolumeKind,
} from './types.ts'
import type { EffortKind, VoiceKind } from './voices.ts'

export type { LoopName, Pack, SfxName, SongName, StingName, UiName } from './catalog.ts'
export type { Bus, Loop, PlayOpts, Voice, VoiceChatNode, VolumeKind } from './types.ts'
export type { EffortKind, VoiceKind } from './voices.ts'

export class AudioEngine {
  private readonly raw = new Map<string, Promise<ArrayBuffer | null>>()
  private readonly decoding = new Map<string, Promise<AudioBuffer | null>>()
  private readonly rt = createAudioRuntime(this.raw, this.decoding)
  get ctx(): AudioContext | null {
    return this.rt.ctx
  }
  set ctx(value: AudioContext | null) {
    this.rt.ctx = value
  }
  get ready(): boolean {
    return this.rt.ctx !== null
  }
  get now(): number {
    return this.rt.ctx?.currentTime ?? 0
  }
  get outputLatencyMs(): number {
    return measureOutputLatencyMs(this.rt.ctx)
  }
  get currentSong(): SongName | null {
    return this.rt.wantSong
  }
  get volume(): Readonly<Record<VolumeKind, number>> {
    return this.rt.volumes
  }
  prefetch(): void {
    const url = bellUrl()
    if (url) {
      void this.fetchRaw(url)
    }
  }
  private fetchRaw(url: string): Promise<ArrayBuffer | null> {
    return fetchRawAudio(this.rt, url)
  }
  private decode(url: string): Promise<AudioBuffer | null> {
    return decodeAudio(this.rt, url)
  }
  loadPack = (pack: Pack): Promise<void> => loadAudioPack(this.rt, pack)
  loadPacks = (): Promise<void> =>
    Promise.all([...this.rt.packs].map((p) => loadAudioPack(this.rt, p))).then(() => undefined)
  unlock(): void {
    if (this.rt.ctx) {
      if (this.rt.ctx.state !== 'running') {
        void this.rt.ctx.resume()
      }
      this.rt.pool?.bless(DECKS)
      return
    }
    if (!initEngineAudio(this.rt, this, () => this.stats())) {
      return
    }
    watchPageVisibility(this.rt)
    this.rt.packs.add('core')
    const url = bellUrl()
    if (url) {
      void this.decode(url)
    }
  }
  preloadSong(name: SongName): void {
    this.rt.dbg?.log('preloadSong', name)
    void fetch(SONGS[name].url)
      .then((r) => r.blob())
      .catch(() => null)
  }
  perfToCtx = (perfMs: number): number => perfTimeToCtx(this.rt.ctx, perfMs)
  setListener = (...pose: ListenerPose): void => {
    if (this.rt.ctx) {
      applyListenerPose(this.rt.ctx, pose, this.rt.listener, this.rt.dbg)
    }
  }
  has = (name: SfxName): boolean =>
    layersOf(name).every((l) => this.rt.buffers.has(SFX_FILES[l.of].url))
  duration = (name: SfxName): number => {
    const first = layersOf(name)[0]
    return first ? (this.rt.buffers.get(SFX_FILES[first.of].url)?.duration ?? 0) : 0
  }
  play = (name: SfxName, o: PlayOpts = {}): Voice | null => playSfx(this.rt, name, o)
  impact = (surface: keyof typeof IMPACT, o: PlayOpts = {}): Voice | null =>
    playImpact(this.rt, surface, o)
  ui = (name: UiName, gain = 1): Voice | null => playUi(this.rt, name, gain)
  hushUi(on: boolean): void {
    if (this.rt.uiHushed !== on) {
      this.rt.dbg?.log('hushUi', on)
    }
    this.rt.uiHushed = on
  }
  loop = (name: LoopName, gain: number, bus: Bus = 'amb', pos?: Vec3): Loop | null =>
    createLoop(this.rt, { name, gain, bus, pos })
  setTimeOfDay = (day: number, level = 1, ramp = 1.5): void =>
    updateTimeOfDay(this.rt, { day, level, ramp })
  stopAmbience = (): void => stopAllAmbience(this.rt)
  whizz = (pan: number, when?: number): void => playWhizz(this.rt, pan, when)
  playSong = (name: SongName): void => playMusicSong(this.rt, name)
  musicSection = (section: 'full' | 'duel'): void => setMusicSection(this.rt, section)
  playSting = (name: StingName): void => playMusicSting(this.rt, name)
  playVictory(grade: string): void {
    this.playSting(victorySting(grade))
    this.effort('win', 0.5)
  }
  setMusicVolume = (x: number): void => this.setVolume('music', x)
  setSfxVolume = (x: number): void => this.setVolume('sfx', x)
  setVoiceVolume = (x: number): void => this.setVolume('voice', x)
  setVoiceChatVolume = (x: number): void => this.setVolume('chat', x)
  attachVoiceChat(id: number, track: MediaStreamTrack): VoiceChatNode | null {
    const { ctx, graph } = this.rt
    if (!(ctx && graph)) {
      return null
    }
    const prev = this.rt.chatNodes.get(id)
    if (prev) {
      prev.dispose()
      this.rt.chatNodes.delete(id)
    }
    return createVoiceChatNode({
      ctx,
      chatBus: graph.buses.chat,
      chatNodes: this.rt.chatNodes,
      id,
      track,
    })
  }
  private setVolume(kind: VolumeKind, x: number): void {
    const v = clampParam(this.rt.dbg, `${kind} volume`, x, [this.rt.volumes[kind], 0, 1])
    this.rt.volumes[kind] = v
    if (this.rt.ctx && this.rt.graph) {
      glide(this.rt.graph.sliders[kind].gain, taper(v), this.rt.ctx.currentTime, 0.08)
    }
  }
  loadVoice = (who: string): void => loadCharacterVoice(this.rt, who)
  voiceLine = (who: string, text: string): boolean => speakLine(this.rt, who, text)
  voice = (who: string, kind: VoiceKind, delay = 0): boolean => speakKind(this.rt, who, kind, delay)
  effort = (kind: EffortKind, delay = 0): boolean => speakEffort(this.rt, kind, delay)
  musicLevel = (dB: number, ramp = 0.4): void => setMusicLevel(this.rt, dB, ramp)
  call = (when?: number): Voice | null => triggerCall(this.rt, when)
  musicLowpass = (hz: number, ramp = 0.6): void => setMusicLowpass(this.rt, hz, ramp)
  heartbeat = (bpm: number): void => setHeartbeatBpm(this.rt, bpm)
  update = (): void => updateHeartbeat(this.rt)
  setMono = (on: boolean): void => setMonoOutput(this.rt.ctx, on)
  suspend(): void {
    this.rt.dbg?.log('suspend')
    const { ctx, graph } = this.rt
    this.rt.paused = true
    if (!(ctx && graph)) {
      return
    }
    const t = ctx.currentTime
    glide(graph.master.gain, 0, t, 0.1)
    for (const v of this.rt.voices) {
      fadeStopNode(v.gain, v.src, t)
    }
    this.rt.voices.length = 0
    for (const s of this.rt.speaking.values()) {
      fadeStopNode(s.gain, s.src, t)
    }
    this.rt.speaking.clear()
  }
  resume(): void {
    this.rt.dbg?.log('resume')
    const ctx = this.rt.ctx
    this.rt.paused = false
    if (!ctx) {
      return
    }
    if (ctx.state !== 'running') {
      void ctx.resume()
    }
    if (this.rt.graph) {
      glide(this.rt.graph.master.gain, db(-3), ctx.currentTime, 0.2)
    }
  }
  stats(): Record<string, number> {
    return {
      decodedMB: Math.round((decodedMemoryBytes(this.rt.buffers) / 1_048_576) * 100) / 100,
      buffers: this.rt.buffers.size,
      voices: this.rt.voices.filter((v) => !v.done).length,
      streams: this.rt.streams.size,
      decks: this.rt.pool?.size ?? 0,
      decksBusy: this.rt.pool?.busy ?? 0,
      musicTrimDb: MUSIC_TRIM,
    }
  }
}
