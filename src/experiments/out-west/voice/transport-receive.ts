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

async function unsubscribePeers(
  meeting: Client,
  peerIds: readonly string[],
  current: () => boolean,
  index = 0,
): Promise<boolean> {
  const peerId = peerIds[index]
  if (peerId === undefined) {
    return true
  }
  await meeting.participants.unsubscribe([peerId], ['audio']).catch(() => undefined)
  if (!current()) {
    return false
  }
  return await unsubscribePeers(meeting, peerIds, current, index + 1)
}

interface ReceiveState {
  generation: number
  silenced: boolean
  lastReconcile: number
  reconciling: boolean
  reconcileAgain: boolean
}

export class VoiceReceiveController {
  private readonly o: ReceiveOptions
  private readonly state: ReceiveState = {
    generation: 0,
    silenced: false,
    lastReconcile: 0,
    reconciling: false,
    reconcileAgain: false,
  }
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
    this.state.silenced = silenced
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
    hooks?: {
      add: (p: RTKParticipant) => void
      drop: (p: RTKParticipant) => void
    },
  ): () => void {
    const joined = meeting.participants.joined
    const add = (p: RTKParticipant) => {
      if (hooks) {
        hooks.add(p)
      } else {
        this.addParticipant(p)
      }
      this.reconcile(true)
    }
    const drop = (p: RTKParticipant) => {
      if (hooks) {
        hooks.drop(p)
      } else {
        this.dropParticipant(p)
      }
      this.reconcile(true)
    }
    const reconcile = () => this.reconcile(true)
    joined.on('participantJoined', add)
    joined.on('participantLeft', drop)
    joined.on('participantsUpdate', reconcile)
    for (const p of joined.values()) {
      if (hooks) {
        hooks.add(p)
      } else {
        this.addParticipant(p)
      }
    }
    return () => {
      joined.off('participantJoined', add)
      joined.off('participantLeft', drop)
      joined.off('participantsUpdate', reconcile)
    }
  }

  reset(): void {
    this.state.generation++
    for (const [id, participant] of this.participants) {
      this.removeParticipant(id, participant)
    }
    this.state.reconciling = false
    this.state.reconcileAgain = false
    this.state.lastReconcile = 0
  }

  addParticipant(p: RTKParticipant): void {
    const id = gameId(p.customParticipantId)
    if (id === null) {
      return
    }
    const previous = this.participants.get(id)
    if (previous === p) {
      return
    }
    if (previous) {
      this.removeParticipant(id, previous)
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
    if (id === null || this.participants.get(id) !== p) {
      return
    }
    this.removeParticipant(id, p)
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
    const existing = this.nodes.get(id)
    if (existing && this.tracks.get(id) === track) {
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
    const node = this.nodes.get(id)
    if (node) {
      node.dispose()
      this.nodes.delete(id)
      this.tracks.delete(id)
    }
    this.receiveState()
  }

  private receiveState(): void {
    if (this.o.hasMeeting()) {
      this.o.onState(
        'live',
        [...this.playouts.values()].some((playout) => playout.state === 'blocked')
          ? 'Tap the voice button to hear nearby players.'
          : undefined,
      )
    }
  }

  reconcile(force: boolean): void {
    const meeting = this.o.hasMeeting()
    if (!meeting) {
      return
    }
    const now = performance.now()
    if (this.state.reconciling) {
      this.state.reconcileAgain ||= force
      return
    }
    if (!force && now - this.state.lastReconcile < RECONCILE_MS) {
      return
    }
    this.state.lastReconcile = now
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
    this.state.reconciling = true
    const generation = this.state.generation
    const current = () => this.o.hasMeeting() === meeting && generation === this.state.generation
    void this.syncSubscriptions(meeting, subscribed, wanted, current)
  }

  private selectWantedPeers(now: number): void {
    const muted = new Set<number>()
    for (const id of this.participants.keys()) {
      if (this.o.muted(id)) {
        muted.add(id)
      }
    }
    this.wanted.clear()
    for (const id of rankVoicePeers(
      new Map(
        [...this.peers].filter(
          ([peerId]) => this.participants.has(peerId) && this.speakers.has(peerId),
        ),
      ),
      this.own,
      {
        max: 4,
        inRange: 24,
        outRange: 28,
        keepMs: DEFAULT_KEEP_MS,
        now,
        muted,
        keepUntil: this.keepUntil,
      },
    )) {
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
      const toUnsubscribe = [...subscribed].filter((id) => !wanted.has(id))
      if (toUnsubscribe.length > 0 && !(await unsubscribePeers(meeting, toUnsubscribe, current))) {
        return
      }
      const pending = this.subscribePeers({
        meeting,
        entries: [...wanted.entries()],
        subscribed,
        current,
      })
      if (pending) {
        await pending
      }
    } finally {
      if (current()) {
        this.finishReconcile()
      }
    }
  }

  private subscribePeers(
    ctx: {
      meeting: Client
      entries: readonly [string, { id: number; participant: RTKParticipant }][]
      subscribed: Set<string>
      current: () => boolean
    },
    startIndex = 0,
  ): Promise<void> | undefined {
    for (let i = startIndex; i < ctx.entries.length; i++) {
      const entry = ctx.entries[i]
      if (!entry) {
        continue
      }
      const [peerId, { id, participant }] = entry
      const stillWanted = () => this.participants.get(id) === participant && this.wanted.has(id)
      if (!stillWanted()) {
        continue
      }
      if (!ctx.subscribed.has(peerId)) {
        return ctx.meeting.participants
          .subscribe([peerId], ['audio'])
          .catch(() => undefined)
          .then(() => {
            if (!ctx.current()) {
              return
            }
            if (stillWanted()) {
              this.attach(id, safeTrack(participant))
            }
            return this.subscribePeers(ctx, i + 1)
          })
      }
      this.attach(id, safeTrack(participant))
    }
    return undefined
  }

  private finishReconcile(): void {
    this.state.reconciling = false
    if (this.state.reconcileAgain) {
      this.state.reconcileAgain = false
      this.reconcile(true)
    }
  }

  applyGains(): void {
    for (const [id, node] of this.nodes) {
      node.setGain(
        !(this.wanted.has(id) && this.speakers.has(id)) || this.state.silenced || this.o.muted(id)
          ? 0
          : 1,
      )
    }
  }
}
