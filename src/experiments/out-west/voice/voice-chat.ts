/** Local microphone standby and short game-server speaking leases; RTK is strictly on demand. */
import {
  VOICE_HEARTBEAT_MS,
  type VoiceClientControl,
  type VoiceServerControl,
} from '../contract/voice.ts'
import {
  availableMicrophones,
  getMicrophoneInput,
  onMicrophoneInput,
  setMicrophoneInput,
  systemDefaultMoved,
} from './input-device.ts'
import { captureMicrophone } from './meeting.ts'
import type { MicrophoneActivity, VoiceAudio, VoiceMicrophone } from './native-audio.ts'
import type { VoicePeer } from './rank.ts'
import { VoiceTransport } from './transport.ts'

const RESTART_WINDOW_MS = 5000

export type { VoiceCredentials } from './meeting.ts'
export type VoiceState = 'off' | 'connecting' | 'standby' | 'live' | 'listening' | 'error'
export interface VoiceSettings {
  voiceChat: boolean
  voicePushToTalk: boolean
}
export interface VoiceChatOptions {
  audio: VoiceAudio | null
  microphone: (track: MediaStreamTrack) => VoiceMicrophone | null
  activity: (track: MediaStreamTrack, interrupted: () => void) => MicrophoneActivity | null
  audioRunning: () => boolean
  send: (control: VoiceClientControl) => void
  settings: () => VoiceSettings
  listening: () => boolean
  muted?: (id: number) => boolean
  onState?: (state: VoiceState, message?: string) => void
}

export class VoiceChat {
  private readonly live = {
    enabled: false as boolean,
    connected: false as boolean,
    linked: true as boolean,
    foreground: !document.hidden,
    sequence: 0,
    capturing: false as boolean,
    talking: false as boolean,
    intent: false as boolean,
    silenced: false as boolean,
    micMuted: false as boolean,
    requested: false as boolean,
    listeners: 0,
    generation: -1,
    heartbeatAt: 0,
    sampleAt: 0,
    restartedAt: Number.NEGATIVE_INFINITY,
  }
  private readonly o: VoiceChatOptions
  private readonly transport: VoiceTransport
  private state: VoiceState = 'off'
  private playbackMessage: string | undefined
  private microphoneMessage: string | undefined
  private microphone: MediaStreamTrack | null = null
  private pendingMicrophone: MediaStreamTrack | null = null
  private activity: MicrophoneActivity | null = null
  private readonly localMuted = new Set<number>()
  private peers: readonly VoicePeer[] = []
  private preference = ''
  private readonly ac = new AbortController()
  private readonly offInput: () => void
  constructor(options: VoiceChatOptions) {
    this.o = options
    this.transport = new VoiceTransport({
      audio: options.audio,
      microphone: options.microphone,
      muted: (id) => this.localMuted.has(id) || options.muted?.(id) === true,
      onState: (s, m) => this.onTransportState(s, m),
    })
    const blur = () => {
      this.live.foreground = false
      this.quiet()
    }
    const focus = () => {
      this.live.foreground = !document.hidden
    }
    const opt = { signal: this.ac.signal }
    globalThis.addEventListener('blur', blur, opt)
    globalThis.addEventListener('focus', focus, opt)
    document.addEventListener('visibilitychange', () => (document.hidden ? blur() : focus()), opt)
    this.offInput = onMicrophoneInput(() => this.restartCapture())
    const dev = () => void this.followDevices().catch(() => undefined)
    navigator.mediaDevices?.addEventListener('devicechange', dev, opt)
  }
  private onTransportState(state: 'live' | 'error', msg?: string): void {
    if (state === 'error') {
      this.stopCapture()
      this.setState('error', msg ?? 'Voice connection lost. Retry voice.')
      return
    }
    if (!(this.live.enabled && this.live.requested)) {
      return
    }
    this.live.connected = true
    this.playbackMessage = msg
    if (!this.microphone) {
      this.setState('live', msg)
      return
    }
    const { sequence, generation } = this.live
    const cur = () =>
      this.live.enabled &&
      this.live.connected &&
      sequence === this.live.sequence &&
      generation === this.live.generation
    void this.transport
      .replaceMicrophone(this.microphone, cur)
      .then(() => cur() && this.setState('live', msg))
      .catch((e: unknown) => cur() && this.captureFailed(e))
  }
  get current(): VoiceState {
    return this.state
  }
  get isLive(): boolean {
    return this.live.connected
  }
  setEnabled(on: boolean): void {
    if (this.live.enabled === on) {
      this.refreshInterest()
      return
    }
    this.live.enabled = on
    if (on) {
      this.retry()
      return
    }
    this.stopCapture()
    this.setState('off')
  }
  retry(): void {
    if (!this.live.enabled || this.live.capturing) {
      return
    }
    this.o.audio?.resume?.()
    this.transport.resumeReceive()
    this.microphoneMessage = undefined
    this.setState(this.live.connected ? 'live' : 'standby')
    this.refreshInterest(true)
    if (this.microphone?.readyState !== 'live') {
      void this.capture()
    }
  }
  setLinked(on: boolean): void {
    if (on === this.live.linked) {
      return
    }
    this.live.linked = on
    this.dropLink()
    if (this.live.enabled) {
      if (on) {
        this.refreshInterest(true)
      }
      this.setState('standby', on ? undefined : 'Waiting for the game connection…')
    }
  }
  setTalking(on: boolean): void {
    this.live.talking = on
    if (on) {
      this.o.audio?.resume?.()
      this.transport.resumeReceive()
    }
    this.sample(true)
  }
  setMicMuted(on: boolean): void {
    this.transport.resumeReceive()
    this.live.micMuted = on
    this.sample(true)
  }
  setSilenced(on: boolean): void {
    if (this.live.silenced === on) {
      return
    }
    this.live.silenced = on
    if (on) {
      this.quiet()
    }
    this.refreshInterest()
  }
  setMuted(id: number, on: boolean): void {
    if (on) {
      this.localMuted.add(id)
    } else {
      this.localMuted.delete(id)
    }
    this.refreshInterest()
  }
  receive(c: VoiceServerControl): void {
    if (!(this.live.enabled && this.live.requested)) {
      return
    }
    if (c.type === 'voice_error') {
      this.stopCapture()
      this.setState('error', c.message)
    } else if (c.type === 'voice_status') {
      this.live.listeners = c.listeners
      this.transport.setSpeakers(c.speakers)
      this.setState(this.state)
    } else if (c.type === 'voice_standby') {
      this.live.generation = -1
      this.live.connected = false
      void this.transport.stop()
      this.setState('standby')
    } else if (c.generation !== this.live.generation) {
      this.live.generation = c.generation
      this.setState('connecting', 'Connecting to nearby players…')
      void this.transport.connect(c, null)
    }
  }
  update(peers: readonly VoicePeer[], own?: { x: number; z: number }): void {
    if (!this.live.enabled) {
      return
    }
    this.peers = peers
    this.sample(false)
    this.refreshInterest()
    if (this.live.connected) {
      this.transport.update(peers, own, this.live.silenced)
    }
  }
  async dispose(): Promise<void> {
    this.live.enabled = false
    this.stopCapture()
    this.ac.abort()
    this.offInput()
    await this.transport.stop()
    this.setState('off')
  }
  private async capture(): Promise<void> {
    this.live.capturing = true
    const seq = ++this.live.sequence
    const deviceId = getMicrophoneInput()
    const active = () => this.live.enabled && seq === this.live.sequence
    let cand: MediaStreamTrack | undefined
    if (!this.live.connected) {
      this.setState(
        'connecting',
        'Allow microphone access to talk. Nearby voice remains available.',
      )
    }
    try {
      cand = await captureMicrophone(deviceId)
      cand.enabled = false
      if (!active()) {
        return
      }
      this.pendingMicrophone = cand
      const reused = await this.transport.replaceMicrophone(cand, active)
      if (!active()) {
        return
      }
      const track = cand
      this.pendingMicrophone = null
      cand = undefined
      this.microphone = track
      track.addEventListener('ended', this.microphoneEnded)
      // Safari can end the track while the transport swap is pending; its event is already gone.
      if (track.readyState === 'ended') {
        this.microphoneEnded()
        return
      }
      this.activity = this.o.activity(track, () => this.quiet())
      this.refreshInterest(true)
      this.microphoneMessage = undefined
      this.setState(reused || this.live.connected ? 'live' : 'standby')
      this.sample(true)
    } catch (e) {
      if (active()) {
        const missing =
          deviceId &&
          e instanceof Error &&
          e.cause instanceof DOMException &&
          ['NotFoundError', 'OverconstrainedError'].includes(e.cause.name)
        if (missing) {
          setMicrophoneInput('')
        } else {
          this.captureFailed(e)
        }
      }
    } finally {
      if (this.pendingMicrophone === cand) {
        this.pendingMicrophone = null
      }
      cand?.stop()
      this.live.capturing = false
      if (this.live.enabled && seq !== this.live.sequence && this.state !== 'error') {
        this.retry()
      }
    }
  }
  private readonly microphoneEnded = () => {
    if (getMicrophoneInput()) {
      setMicrophoneInput('')
      return
    }
    // iOS ends a fresh track when capture cannot hold the device; reopening it at once can loop.
    const now = performance.now()
    if (now - this.live.restartedAt < RESTART_WINDOW_MS) {
      this.captureFailed(new Error('Microphone disconnected. Retry microphone.'))
      return
    }
    this.live.restartedAt = now
    this.restartCapture()
  }
  private async followDevices(): Promise<void> {
    const inputs = await availableMicrophones()
    const track = this.microphone
    if (!(inputs && track?.readyState === 'live') || getMicrophoneInput() || this.live.capturing) {
      return
    }
    const devices = await navigator.mediaDevices.enumerateDevices()
    if (track === this.microphone && systemDefaultMoved(track.getSettings(), devices)) {
      this.restartCapture()
    }
  }
  private restartCapture(): void {
    if (!this.live.enabled) {
      return
    }
    this.live.sequence++
    this.quiet()
    this.releaseMicrophone()
    this.retry()
  }
  private captureFailed(error: unknown): void {
    if (!this.live.enabled) {
      return
    }
    this.quiet()
    this.releaseMicrophone()
    this.microphoneMessage = error instanceof Error ? error.message : 'Microphone could not start.'
    this.refreshInterest()
    this.setState(this.live.connected ? 'live' : 'standby')
  }
  private dropLink(): void {
    this.quiet()
    this.live.requested = false
    this.preference = ''
    this.live.generation = -1
    this.live.connected = false
    void this.transport.stop()
  }
  private stopCapture(): void {
    this.live.sequence++
    if (this.live.requested && this.live.linked) {
      this.o.send({ type: 'voice_off' })
    }
    this.microphoneMessage = undefined
    this.releaseMicrophone()
    this.dropLink()
  }
  private releaseMicrophone(): void {
    this.pendingMicrophone?.stop()
    this.pendingMicrophone = null
    this.activity?.dispose()
    this.activity = null
    this.microphone?.removeEventListener('ended', this.microphoneEnded)
    this.microphone?.stop()
    this.microphone = null
    const seq = this.live.sequence
    const ok = () => this.live.enabled && seq === this.live.sequence
    void this.transport.replaceMicrophone(null, ok).catch(() => undefined)
  }
  private quiet(): void {
    this.live.talking = false
    if (this.microphone) {
      this.microphone.enabled = false
    }
    this.sendIntent(false)
  }
  private sample(force: boolean): void {
    const now = performance.now()
    if (!force && now < this.live.sampleAt) {
      return
    }
    this.live.sampleAt = now + 100
    const l = this.live
    const permitted =
      l.enabled && l.linked && l.foreground && !l.silenced && !l.micMuted && this.o.audioRunning()
    const ptt = this.o.settings().voicePushToTalk
    if (this.microphone) {
      this.microphone.enabled = permitted && (!ptt || l.talking)
    }
    const speaking = permitted && (ptt ? l.talking : this.activity?.speaking() === true)
    this.sendIntent(speaking && this.microphone?.readyState === 'live')
  }
  private sendIntent(on: boolean): void {
    const now = performance.now()
    this.transport.setSending(on)
    if (
      this.live.requested &&
      this.live.linked &&
      (on !== this.live.intent || (on && now >= this.live.heartbeatAt))
    ) {
      this.o.send({ type: 'voice_talk', talking: on })
      this.live.heartbeatAt = now + VOICE_HEARTBEAT_MS
    }
    this.live.intent = on
  }
  private refreshInterest(force = false): void {
    if (!(this.live.enabled && this.live.linked) || this.state === 'error') {
      return
    }
    const muted = this.peers
      .filter((p) => this.localMuted.has(p.id) || this.o.muted?.(p.id))
      .map((p) => p.id)
    const control = {
      type: 'voice_on' as const,
      listening: !this.live.silenced && this.o.listening(),
      muted,
    }
    const pref = JSON.stringify(control)
    if (force || pref !== this.preference) {
      this.preference = pref
      this.live.requested = true
      this.o.send(control)
    }
  }
  private setState(next: VoiceState, message?: string): void {
    const ro =
      (next === 'standby' || next === 'live' || next === 'listening') && this.microphoneMessage
    const state = ro ? 'listening' : next
    this.state = state
    if (state !== 'live') {
      this.playbackMessage = undefined
    }
    let status = message ?? (state === 'live' ? this.playbackMessage : undefined)
    if (ro) {
      status = `Listening only. ${this.microphoneMessage}`
    } else if (!status && state === 'standby') {
      status = this.live.listeners > 0 ? 'Ready · nearby listeners' : 'Ready · no nearby listeners'
    }
    this.o.onState?.(state, status)
  }
}
