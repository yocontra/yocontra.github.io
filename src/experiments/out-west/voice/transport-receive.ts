/** Manages remote RealtimeKit participant subscriptions, WebAudio routing and playout. */
import type Client from '@cloudflare/realtimekit'
import type { RTKParticipant } from '@cloudflare/realtimekit'
import type { VoiceChatNode } from '../audio/audio.ts'
import { gameId, safeTrack } from './meeting.ts'
import type { VoiceAudio } from './native-audio.ts'
import { rankVoicePeers, type VoicePeer } from './rank.ts'
import { RemotePlayout } from './remote-playout.ts'
export interface ReceiveOptions {
  audio: VoiceAudio | null
  muted: (id: number) => boolean
  onState: (state: 'live' | 'error', message?: string) => void
  hasMeeting: () => Client | null
}
const RECONCILE_MS = 500
const DEFAULT_KEEP_MS = 2000

export class VoiceReceiveController {
  private readonly o: ReceiveOptions
  private generation = 0
  private silenced = false as boolean
  private lastReconcile = 0
  private reconciling = false as boolean
  private reconcileAgain = false as boolean
  private readonly peers = new Map<number, VoicePeer>()
  private own = { x: 0, z: 0 }
  private readonly participants = new Map<number, RTKParticipant>()
  private readonly audioListeners = new Map<number, (p: { audioTrack: MediaStreamTrack }) => void>()
  private readonly tracks = new Map<number, MediaStreamTrack>()
  private speakers = new Set<number>()
  private readonly nodes = new Map<number, VoiceChatNode>()
  private readonly playouts = new Map<number, RemotePlayout>()
  private readonly wanted = new Set<number>()
  private readonly keepUntil = new Map<number, number>()
  constructor(options: ReceiveOptions) {
    this.o = options
  }
  resume(): void {
    for (const playout of this.playouts.values()) {
      playout.resume()
    }
  }
  setSpeakers(ids: readonly number[]): void {
    this.speakers = new Set(ids)
    this.applyGains()
    this.reconcile(true)
  }
  update(
    peers: readonly VoicePeer[],
    own: { x: number; z: number } | undefined,
    silenced: boolean,
  ): void {
    this.silenced = silenced
    if (own) {
      this.own = own
    }
    this.peers.clear()
    for (const peer of peers) {
      this.peers.set(peer.id, peer)
      this.nodes.get(peer.id)?.setPose(peer.x, peer.y + 1.25, peer.z)
    }
    this.applyGains()
    this.reconcile(false)
  }
  bindJoined(
    meeting: Client,
    hooks: { add?: (p: RTKParticipant) => void; drop?: (p: RTKParticipant) => void } = {},
  ): () => void {
    const joined = meeting.participants.joined
    const add = (p: RTKParticipant) => {
      ;(hooks.add ?? ((x) => this.addParticipant(x)))(p)
      this.reconcile(true)
    }
    const drop = (p: RTKParticipant) => {
      ;(hooks.drop ?? ((x) => this.dropParticipant(x)))(p)
      this.reconcile(true)
    }
    const reconcile = () => this.reconcile(true)
    joined.on('participantJoined', add)
    joined.on('participantLeft', drop)
    joined.on('participantsUpdate', reconcile)
    for (const p of joined.values()) {
      this.addParticipant(p)
    }
    return () => {
      joined.off('participantJoined', add)
      joined.off('participantLeft', drop)
      joined.off('participantsUpdate', reconcile)
    }
  }
  reset(): void {
    this.generation++
    for (const [id, participant] of this.participants) {
      this.removeParticipant(id, participant)
    }
    this.reconciling = false
    this.reconcileAgain = false
    this.lastReconcile = 0
  }
  addParticipant(p: RTKParticipant): void {
    const id = gameId(p.customParticipantId)
    if (id === null) {
      return
    }
    const prev = this.participants.get(id)
    if (prev === p) {
      return
    }
    if (prev) {
      this.removeParticipant(id, prev)
    }
    this.participants.set(id, p)
    const onAudio = ({ audioTrack }: { audioTrack: MediaStreamTrack }) => {
      if (this.participants.get(id) === p) {
        this.attach(id, audioTrack)
      }
    }
    this.audioListeners.set(id, onAudio)
    p.on('audioUpdate', onAudio)
    this.attach(id, safeTrack(p))
  }
  dropParticipant(p: RTKParticipant): void {
    const id = gameId(p.customParticipantId)
    if (id !== null && this.participants.get(id) === p) {
      this.removeParticipant(id, p)
    }
  }
  private removeParticipant(id: number, p: RTKParticipant): void {
    const listener = this.audioListeners.get(id)
    if (listener) {
      p.off('audioUpdate', listener)
      this.audioListeners.delete(id)
    }
    this.participants.delete(id)
    this.detach(id)
    this.wanted.delete(id)
    this.keepUntil.delete(id)
  }
  private attach(id: number, track: MediaStreamTrack | null): void {
    if (!(this.wanted.has(id) && track) || track.readyState === 'ended' || this.o.muted(id)) {
      this.detach(id)
      return
    }
    if (this.nodes.has(id) && this.tracks.get(id) === track) {
      return
    }
    this.detach(id)
    const node = this.o.audio?.attachVoiceChat(id, track)
    if (!node) {
      return
    }
    let playout: RemotePlayout
    try {
      playout = new RemotePlayout(track, (state) => {
        if (this.playouts.get(id) !== playout) {
          return
        }
        if (state === 'ended') {
          this.detach(id)
        } else if (state === 'error') {
          this.o.onState('error', 'Voice playback could not start. Retry voice.')
        } else {
          this.receiveState()
        }
      })
    } catch {
      node.dispose()
      this.o.onState('error', 'Silent voice playback is unavailable in this browser.')
      return
    }
    this.nodes.set(id, node)
    this.tracks.set(id, track)
    this.playouts.set(id, playout)
    this.applyGains()
    playout.resume()
  }
  private detach(id: number): void {
    this.playouts.get(id)?.dispose()
    this.playouts.delete(id)
    this.nodes.get(id)?.dispose()
    this.nodes.delete(id)
    this.tracks.delete(id)
    this.receiveState()
  }
  private receiveState(): void {
    if (this.o.hasMeeting()) {
      const blocked = [...this.playouts.values()].some((p) => p.state === 'blocked')
      this.o.onState('live', blocked ? 'Tap the voice button to hear nearby players.' : undefined)
    }
  }
  reconcile(force: boolean): void {
    const meeting = this.o.hasMeeting()
    if (!meeting) {
      return
    }
    const now = performance.now()
    if (this.reconciling) {
      this.reconcileAgain ||= force
      return
    }
    if (!force && now - this.lastReconcile < RECONCILE_MS) {
      return
    }
    this.lastReconcile = now
    this.selectWantedPeers(now)
    // Free local receive slots before asynchronous SDK unsubscribe work. Late audio events for
    // newly wanted peers must never overlap the previous four decoding elements/nodes.
    for (const id of [...this.nodes.keys()]) {
      if (!this.wanted.has(id)) {
        this.detach(id)
      }
    }
    this.applyGains()
    // RealtimeKit keys its subscriptions by the SDK peer identity. A game slot can be reused.
    const subscribed = new Set(meeting.participants.audioSubscribed.keys())
    const wanted = new Map<string, { id: number; participant: RTKParticipant }>()
    for (const id of this.wanted) {
      const participant = this.participants.get(id)
      if (participant) {
        wanted.set(participant.id, { id, participant })
      }
    }
    this.reconciling = true
    const gen = this.generation
    void this.syncSubscriptions(
      meeting,
      subscribed,
      wanted,
      () => this.o.hasMeeting() === meeting && gen === this.generation,
    )
  }
  private selectWantedPeers(now: number): void {
    const muted = new Set([...this.participants.keys()].filter((id) => this.o.muted(id)))
    const eligible = new Map(
      [...this.peers].filter(([id]) => this.participants.has(id) && this.speakers.has(id)),
    )
    this.wanted.clear()
    for (const id of rankVoicePeers(eligible, this.own, {
      max: 4,
      inRange: 24,
      outRange: 28,
      keepMs: DEFAULT_KEEP_MS,
      now,
      muted,
      keepUntil: this.keepUntil,
    })) {
      this.wanted.add(id)
    }
  }
  private async syncSubscriptions(
    meeting: Client,
    subscribed: Set<string>,
    wanted: Map<string, { id: number; participant: RTKParticipant }>,
    current: () => boolean,
  ): Promise<void> {
    try {
      // RealtimeKit serializes subscription changes.
      for (const peerId of subscribed) {
        if (!wanted.has(peerId)) {
          await meeting.participants.unsubscribe([peerId], ['audio']).catch(() => undefined)
          if (!current()) {
            return
          }
        }
      }
      for (const [peerId, { id, participant }] of wanted) {
        const stillWanted = () => this.participants.get(id) === participant && this.wanted.has(id)
        if (!stillWanted()) {
          continue
        }
        if (!subscribed.has(peerId)) {
          await meeting.participants.subscribe([peerId], ['audio']).catch(() => undefined)
          if (!current()) {
            return
          }
        }
        if (stillWanted()) {
          this.attach(id, safeTrack(participant))
        }
      }
    } finally {
      if (current()) {
        this.reconciling = false
        if (this.reconcileAgain) {
          this.reconcileAgain = false
          this.reconcile(true)
        }
      }
    }
  }
  applyGains(): void {
    for (const [id, node] of this.nodes) {
      const hear =
        this.wanted.has(id) && this.speakers.has(id) && !this.silenced && !this.o.muted(id)
      node.setGain(hear ? 1 : 0)
    }
  }
}
