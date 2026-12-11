/** RealtimeKit owns WebRTC; this adapter owns only native game track routing/subscriptions. */
import type Client from '@cloudflare/realtimekit'
import type { RTKParticipant } from '@cloudflare/realtimekit'
import {
  microphoneFailure,
  prepareVoiceMeeting,
  publishVoiceMicrophone,
  releaseVoiceMeeting,
  type VoiceCredentials,
} from './meeting.ts'
import type { VoiceAudio, VoiceMicrophone } from './native-audio.ts'
import type { VoicePeer } from './rank.ts'
import { VoiceReceiveController } from './transport-receive.ts'

interface Options {
  audio: VoiceAudio | null
  microphone: (track: MediaStreamTrack) => VoiceMicrophone | null
  muted: (id: number) => boolean
  onState: (state: 'live' | 'error', message?: string) => void
}

export class VoiceTransport {
  private sequence = 0
  private sending = false
  private readonly o: Options
  private readonly receive: VoiceReceiveController
  private meeting: Client | null = null
  private joining: Client | null = null
  private unbindMeeting: (() => void) | undefined
  private mic: VoiceMicrophone | null = null
  private pendingMicrophone: VoiceMicrophone | null = null
  private microphoneSwitch: Promise<unknown> = Promise.resolve()
  private connection: Promise<void> = Promise.resolve()
  private sourceMicrophone: MediaStreamTrack | null = null
  constructor(options: Options) {
    this.o = options
    this.receive = new VoiceReceiveController({
      audio: options.audio,
      muted: options.muted,
      onState: options.onState,
      hasMeeting: () => this.meeting,
    })
  }
  connect(credentials: VoiceCredentials, microphone: MediaStreamTrack | null): Promise<void> {
    this.connection = this.join(credentials, microphone)
    return this.connection
  }
  private async join(
    credentials: VoiceCredentials,
    microphone: MediaStreamTrack | null,
  ): Promise<void> {
    const prev = this.stop()
    const seq = this.sequence
    await prev
    if (seq !== this.sequence) {
      return
    }
    let candidate: Client | null = null
    let channel: VoiceMicrophone | null = null
    try {
      const alive = () => this.sequence === seq
      candidate = await prepareVoiceMeeting(credentials, alive)
      if (!candidate) {
        return
      }
      this.joining = candidate
      await candidate.join()
      if (!alive()) {
        return
      }
      await candidate.participants.setViewMode('MANUAL')
      if (!alive()) {
        return
      }
      if (microphone?.readyState === 'live') {
        channel = await this.publish(candidate, microphone, alive)
      }
      if (!alive()) {
        return
      }
      this.meeting = candidate
      this.joining = null
      this.mic = channel
      this.sourceMicrophone = channel ? microphone : null
      channel = null
      this.bindMeeting(candidate)
      this.setSending(this.sending)
      this.receive.reconcile(true)
      candidate = null
      this.o.onState('live')
    } catch (error) {
      if (seq === this.sequence) {
        const msg = error instanceof Error ? error.message : 'Voice connection failed. Retry voice.'
        this.o.onState('error', msg)
      }
    } finally {
      channel?.dispose()
      if (candidate) {
        if (this.joining === candidate) {
          this.joining = null
        }
        await releaseVoiceMeeting(candidate)
      }
    }
  }
  setSending(on: boolean): void {
    this.sending = on
    this.mic?.setSending(on)
  }
  private async publish(
    meeting: Client,
    microphone: MediaStreamTrack,
    active: () => boolean,
  ): Promise<VoiceMicrophone | null> {
    const channel = this.o.microphone(microphone)
    if (!channel) {
      throw new Error(microphoneFailure(undefined))
    }
    this.pendingMicrophone = channel
    let adopted = false
    try {
      adopted = await publishVoiceMicrophone(meeting, channel.track, active)
      return adopted ? channel : null
    } finally {
      if (this.pendingMicrophone === channel) {
        this.pendingMicrophone = null
        if (!adopted) {
          channel.dispose()
        }
      }
    }
  }
  /** Serialize native producer changes on the current meeting; never touch a replacement meeting. */
  async replaceMicrophone(
    microphone: MediaStreamTrack | null,
    active: () => boolean,
  ): Promise<boolean> {
    const seq = this.sequence
    await this.connection
    const meeting = this.meeting
    if (!(active() && meeting && this.sequence === seq)) {
      return false
    }
    const current = () => active() && this.meeting === meeting && this.sequence === seq
    const change = this.microphoneSwitch.then(async () => {
      if (!current()) {
        return false
      }
      const sameSource = microphone === this.sourceMicrophone
      if (sameSource && (!microphone || this.mic?.track.readyState === 'live')) {
        return true
      }
      const previous = this.mic
      this.mic = null
      this.sourceMicrophone = null
      previous?.setSending(false)
      try {
        await meeting.self.disableAudio()
      } finally {
        previous?.dispose()
      }
      if (!current()) {
        return false
      }
      if (microphone?.readyState !== 'live') {
        return true
      }
      const channel = await this.publish(meeting, microphone, current)
      if (!(channel && current())) {
        channel?.dispose()
        return false
      }
      this.mic = channel
      this.sourceMicrophone = microphone
      this.setSending(this.sending)
      return true
    })
    this.microphoneSwitch = change.catch(() => undefined)
    return change.catch((error: unknown) => {
      if (current()) {
        throw error
      }
      return false
    })
  }
  resumeReceive(): void {
    this.receive.resume()
  }
  setSpeakers(ids: readonly number[]): void {
    this.receive.setSpeakers(ids)
  }
  update(
    peers: readonly VoicePeer[],
    own: { x: number; z: number } | undefined,
    silenced: boolean,
  ): void {
    this.receive.update(peers, own, silenced)
  }
  private addParticipant(p: RTKParticipant): void {
    this.receive.addParticipant(p)
  }
  private dropParticipant(p: RTKParticipant): void {
    this.receive.dropParticipant(p)
  }
  private bindMeeting(meeting: Client): void {
    const unbindJoined = this.receive.bindJoined(meeting, {
      add: (p) => this.addParticipant(p),
      drop: (p) => this.dropParticipant(p),
    })
    const left = () => {
      if (this.meeting === meeting) {
        const stopped = this.stop()
        const seq = this.sequence
        void stopped.then(() => {
          if (seq === this.sequence) {
            this.o.onState('error', 'Voice connection lost. Retry voice.')
          }
        })
      }
    }
    meeting.self.on('roomLeft', left)
    this.unbindMeeting = () => {
      unbindJoined()
      meeting.self.off('roomLeft', left)
    }
  }
  async stop(): Promise<void> {
    const meeting = this.meeting ?? this.joining
    this.meeting = null
    this.joining = null
    this.sequence++
    this.microphoneSwitch = Promise.resolve()
    this.mic?.dispose()
    this.mic = null
    this.pendingMicrophone?.dispose()
    this.pendingMicrophone = null
    this.sourceMicrophone = null
    this.unbindMeeting?.()
    this.unbindMeeting = undefined
    this.receive.reset()
    if (meeting) {
      await releaseVoiceMeeting(meeting)
    }
  }
}
