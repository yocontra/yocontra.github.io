/**
 * Web Audio mix (design doc §4.5, §10.5). One AudioContext for everything:
 *
 *   one-shots ─┬─ sfx bus ─┐
 *              ├─ reverb + slap-back ─┤
 *   beds (streamed) ─ amb bus ─┼─ master ─ glue comp ─ limiter ─ soft clip ─ out
 *   songs (streamed) ─ lowpass ─ level ─ music bus ─┘
 *   stings (streamed) ──────────────── music bus
 *
 * One-shots are decoded up front per pack (`core` at boot, `frontier` on demand) so nothing
 * decodes mid-duel. Beds and music stream from media elements and are never decoded (`stream.ts`).
 * Voices come from a capped pool, and every start and stop runs a short gain ramp so nothing
 * clicks. The call (`call()`) is the one sound the game hinges on: never positional, never
 * quieter, and everything else steps aside for it.
 */

import {
  bellUrl,
  decodeAudio,
  decodedMemoryBytes,
  fetchRawAudio,
  loadAudioPack,
  waitDecoded,
} from './cache.ts'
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
  type IMPACT,
  playFootstep,
  playImpact,
  playUi,
  playWhizz,
  setHeartbeatBpm,
  triggerCall,
  updateHeartbeat,
} from './cues.ts'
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
import { fadeStopNode, playSfx } from './sfx.ts'
import { loadCharacterVoice, speakEffort, speakKind, speakLine } from './speech.ts'
import {
  type Bus,
  clampParam,
  createAudioRuntime,
  DECKS,
  type Loop,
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

  /** Start fetching the bell before the first gesture; the rest wait for it (see loadPack). */
  prefetch(): void {
    const url = bellUrl()
    if (url) {
      void this.fetchRaw(url)
    }
  }

  /**
   * Fetch and decode a mode's sounds (Frontier's guns, dynamite, bank…). Resolves when decoded.
   * Safe to call before the unlock gesture (it fetches, and decodes on unlock) and repeatedly.
   */
  loadPack(pack: Pack): Promise<void> {
    return loadAudioPack(this.rt, pack)
  }

  private fetchRaw(url: string): Promise<ArrayBuffer | null> {
    return fetchRawAudio(this.rt, url)
  }

  private decode(url: string): Promise<AudioBuffer | null> {
    return decodeAudio(this.rt, url)
  }

  get ready(): boolean {
    return this.rt.ctx !== null
  }

  /** Must be called from inside a user gesture. */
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
    // Only the bell now: it is the one sound a duel cannot wait for. `loadPacks` (called once the
    // title has handed over to the hub) decodes the rest in the background.
    const url = bellUrl()
    if (url) {
      void this.decode(url)
    }
  }

  /** Decode every pack asked for so far (the bell is already in flight). */
  loadPacks(): Promise<void> {
    return Promise.all([...this.rt.packs].map((pack) => this.loadPack(pack))).then(() => undefined)
  }

  /** Resolves once every core sound has decoded or failed. */
  whenDecoded(timeoutMs = 6000): Promise<void> {
    return waitDecoded(this.rt, timeoutMs)
  }

  /** Warm the HTTP cache for a song a little ahead (it streams; nothing is decoded). */
  preloadSong(name: SongName): void {
    this.rt.dbg?.log('preloadSong', name)
    void fetch(SONGS[name].url)
      .then((r) => r.blob())
      .catch(() => null)
  }

  get now(): number {
    return this.rt.ctx?.currentTime ?? 0
  }

  /** What the device adds between scheduling and the ear (output + base latency), ms. */
  get outputLatencyMs(): number {
    return measureOutputLatencyMs(this.rt.ctx)
  }

  /** The AudioContext time to schedule a sound at so it reaches the ear at `perfMs`. */
  perfToCtx(perfMs: number): number {
    return perfTimeToCtx(this.rt.ctx, perfMs)
  }

  /** Listener follows the camera (AudioParams only; no deprecated setters). */
  setListener(...pose: ListenerPose): void {
    if (this.rt.ctx) {
      applyListenerPose(this.rt.ctx, pose, this.rt.listener, this.rt.dbg)
    }
  }

  has(name: SfxName): boolean {
    return layersOf(name).every((l) => this.rt.buffers.has(SFX_FILES[l.of].url))
  }

  duration(name: SfxName): number {
    const first = layersOf(name)[0]
    return first ? (this.rt.buffers.get(SFX_FILES[first.of].url)?.duration ?? 0) : 0
  }

  /** How much room tail the sound effects get: 0 outdoors, 1 in a hollow building. */
  setRoom(amount: number): void {
    const a = Math.min(1, Math.max(0, amount))
    this.rt.roomAmount = a
    if (this.rt.ctx && this.rt.graph) {
      this.rt.graph.reverbIn.gain.setTargetAtTime(0.16 + a * 0.42, this.rt.ctx.currentTime, 0.25)
    }
  }

  /** Play a sound (layered sounds fire every layer; positioned shots attenuate and filter by air). */
  play(name: SfxName, o: PlayOpts = {}): Voice | null {
    return playSfx(this.rt, name, o)
  }

  /** One footstep on `surface` (a random step from its grid), with an optional spur jingle. */
  footstep(surface: 'dirt' | 'wood', o: PlayOpts & { spurs?: boolean } = {}): Voice | null {
    return playFootstep(this.rt, surface, o)
  }

  /** A bullet hitting something. */
  impact(surface: keyof typeof IMPACT, o: PlayOpts = {}): Voice | null {
    return playImpact(this.rt, surface, o)
  }

  /** UI sounds: dry, centred, hushed during a standoff or while the call rings. */
  ui(name: UiName, gain = 1): Voice | null {
    return playUi(this.rt, name, gain)
  }

  /** Hush every UI sound while a standoff waits for the call (and lift it after). */
  hushUi(on: boolean): void {
    if (this.rt.uiHushed !== on) {
      this.rt.dbg?.log('hushUi', on)
    }
    this.rt.uiHushed = on
  }

  /** A looping bed (streamed ambience or decoded buffer loop for `fuse`). */
  loop(name: LoopName, gain: number, bus: Bus = 'amb', pos?: Vec3): Loop | null {
    return createLoop(this.rt, { name, gain, bus, pos })
  }

  /** Ambience by time of day (0 morning … 0.6 sunset … 1 midnight). */
  setTimeOfDay(day: number, level = 1, ramp = 1.5): void {
    updateTimeOfDay(this.rt, { day, level, ramp })
  }

  /** Stop the time-of-day beds. */
  stopAmbience(): void {
    stopAllAmbience(this.rt)
  }

  /** Synth bullet whizz-by: band-passed noise with a doppler sweep. */
  whizz(pan: number, when?: number): void {
    playWhizz(this.rt, pan, when)
  }

  /** Streamed gapless looping song with position resume across transitions. */
  playSong(name: SongName): void {
    playMusicSong(this.rt, name)
  }

  /** Thin the act theme to its duel cue (`duel`) or bring back the full arrangement (`full`). */
  musicSection(section: 'full' | 'duel'): void {
    setMusicSection(this.rt, section)
  }

  /** The song asked for last (whether or not it is audible yet). */
  get currentSong(): SongName | null {
    return this.rt.wantSong
  }

  /** A victory or defeat sting on the music bus; dips the active song and swells back. */
  playSting(name: StingName): void {
    playMusicSting(this.rt, name)
  }

  /** The victory sting for a draw grade, followed by the player's breath of relief. */
  playVictory(grade: string): void {
    this.playSting(victorySting(grade))
    this.effort('win', 0.5)
  }

  /** The player's music slider, 0..1 (squared taper: 0.5 ≈ −12 dB; 0 mutes). */
  setMusicVolume(x: number): void {
    this.setVolume('music', x)
  }

  /** The player's SFX slider, 0..1: effects and ambience. The call's bell is exempt. */
  setSfxVolume(x: number): void {
    this.setVolume('sfx', x)
  }

  /** The player's voice slider, 0..1: outlaws' barks and your own breaths. */
  setVoiceVolume(x: number): void {
    this.setVolume('voice', x)
  }

  /** The player's chat slider, 0..1: other players' proximity voice. */
  setVoiceChatVolume(x: number): void {
    this.setVolume('chat', x)
  }

  /** Put one remote microphone track into the world: a positional panner on the chat bus. */
  attachVoiceChat(id: number, track: MediaStreamTrack): VoiceChatNode | null {
    const { ctx, graph } = this.rt
    if (!(ctx && graph)) {
      return null
    }
    this.detachVoiceChat(id)
    return createVoiceChatNode({
      ctx,
      chatBus: graph.buses.chat,
      chatNodes: this.rt.chatNodes,
      id,
      track,
    })
  }

  private detachVoiceChat(id: number): void {
    const node = this.rt.chatNodes.get(id)
    if (node) {
      node.dispose()
      this.rt.chatNodes.delete(id)
    }
  }

  /** Slider positions as last set (1 until a setting arrives). */
  get volume(): Readonly<Record<VolumeKind, number>> {
    return this.rt.volumes
  }

  private setVolume(kind: VolumeKind, x: number): void {
    const v = clampParam(this.rt.dbg, `${kind} volume`, x, {
      fallback: this.rt.volumes[kind],
      lo: 0,
      hi: 1,
    })
    this.rt.volumes[kind] = v
    if (this.rt.ctx && this.rt.graph) {
      glide(this.rt.graph.sliders[kind].gain, taper(v), this.rt.ctx.currentTime, 0.08)
    }
  }

  /** Fetch and decode an outlaw's voice and the player's efforts ahead of his duel. */
  loadVoice(who: string): void {
    loadCharacterVoice(this.rt, who)
  }

  /** Say a captioned line in its speaker's voice. */
  voiceLine(who: string, text: string): boolean {
    return speakLine(this.rt, who, text)
  }

  /** One of a speaker's barks by kind (`open`, `taunt`, `death`). */
  voice(who: string, kind: VoiceKind, delay = 0): boolean {
    return speakKind(this.rt, who, kind, delay)
  }

  /** The player's own breath and grunts. */
  effort(kind: EffortKind, delay = 0): boolean {
    return speakEffort(this.rt, kind, delay)
  }

  /** Music level in dB with a ramp in seconds; -Infinity silences. Back near 0 dB ends a duel cue. */
  musicLevel(dB: number, ramp = 0.4): void {
    setMusicLevel(this.rt, dB, ramp)
  }

  /** The call: never attenuated by distance, ducks other buses, clears nearby heartbeats. */
  call(when?: number): Voice | null {
    return triggerCall(this.rt, when)
  }

  /** Lowpass sweep on the music; exponential glide, never a jump. */
  musicLowpass(hz: number, ramp = 0.6): void {
    setMusicLowpass(this.rt, hz, ramp)
  }

  /** Heartbeat at the given bpm; 0 stops it. */
  heartbeat(bpm: number): void {
    setHeartbeatBpm(this.rt, bpm)
  }

  /** Per-frame: schedules heartbeats a little ahead on the audio clock. */
  update(): void {
    updateHeartbeat(this.rt)
  }

  setMono(on: boolean): void {
    setMonoOutput(this.rt.ctx, on)
  }

  /** Pause: fade the master rather than suspending the context (no glitches on resume). */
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
      glide(s.gain.gain, 0, t, 0.04)
      s.src.stop(t + 0.08)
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

  /** Memory and voice counts, for `#audiodebug`. */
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
