/**
 * DuelRoom: one Bounty Hunt duel (two humans, or a human and a ghost or Town Outlaw), plus its
 * rematches. Server-authoritative; the beat sheet lives in `room-flow.ts`.
 *
 * - Sockets use the WebSocket Hibernation API. During a live duel the 400 ms ping loop and beat
 *   timers keep the object awake; in the rematch window everything timed moves to a storage alarm
 *   and the object may hibernate (only the rest state is persisted).
 * - Settlement is one D1 batch per duel: match row, ledger (`match:<room>:<n>`), stats, ghost
 *   samples, pair stats and any royalty.
 * - Usage: active duel seconds are reported as `duel_seconds`.
 */
import { DurableObject } from 'cloudflare:workers'
import type {
  RoomClientMessage,
  RoomServerMessage,
} from '../../../src/experiments/out-west/contract/duel.ts'
import type { Env } from '../env.ts'
import { rttStats } from '../judge.ts'
import { PING_INTERVAL_MS, RTT_SAMPLES } from '../net/constants.ts'
import type { VoiceCoordinator, VoiceStorage } from '../voice/coordinator.ts'
import { loadGhostTraits } from './ghost.ts'
import type { PvpLink, Seat } from './judge-pvp.ts'
import { type AiOpponent, ghostOpponent, townOutlaw } from './opponents.ts'
import { RoomFlow } from './room-flow.ts'
import { type RoomInit, type StoredRoom, settleRoomDuel } from './room-settle.ts'
import type { RestState } from './room-types.ts'
import {
  createRoomVoice,
  migrateLegacyRoomVoice,
  type RoomAttachment,
  restoreRoomVoiceAttachments,
  sendRoomMessage,
  syncRoomVoiceAttachment,
} from './room-voice.ts'
import { realClock } from './standoff.ts'

export type { RoomInit } from './room-settle.ts'

/** Nobody connected within this long: the room closes without a duel. */
const CONNECT_TIMEOUT_MS = 30_000

function parse(data: string | ArrayBuffer): RoomClientMessage | null {
  if (typeof data !== 'string' || data.length > 1024) {
    return null
  }
  try {
    const value = JSON.parse(data) as unknown
    return typeof value === 'object' && value !== null && 'type' in value
      ? (value as RoomClientMessage)
      : null
  } catch {
    return null
  }
}

export class DuelRoom extends DurableObject<Env> {
  private stored: StoredRoom | null = null
  private flow: RoomFlow | null = null
  private closed: boolean
  private readonly tcp: [number | null, number | null] = [null, null]
  private readonly rtt: [number[], number[]] = [[], []]
  private readonly pingSentAt = new Map<number, number>()
  private pingSeq = 0
  private pingTimer: ReturnType<typeof setInterval> | undefined
  private startedOnce: boolean
  private readonly voice: VoiceCoordinator
  private gameAlarmAt: number | undefined

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.closed = false
    this.startedOnce = false
    this.voice = createRoomVoice({
      ctx,
      env,
      getStored: () => this.stored,
      isAvailable: () =>
        !this.closed && (this.flow?.beat === 'intro' || this.flow?.beat === 'result'),
      reschedule: () => this.scheduleAlarm(),
    })
    const restored = ctx.blockConcurrencyWhile(async () => {
      this.closed = (await ctx.storage.get<boolean>('closed')) ?? false
      this.gameAlarmAt = await ctx.storage.get<number>('gameAlarmAt')
      if (!this.closed && this.gameAlarmAt === undefined) {
        this.gameAlarmAt = (await ctx.storage.getAlarm()) ?? undefined
      }
      const existingVoice = await ctx.storage.get<VoiceStorage>('voice')
      const voice = await migrateLegacyRoomVoice(ctx, existingVoice)
      await this.voice.restore(voice)
    })
    ctx.waitUntil(restored.then(() => this.voice.retry()))
  }

  // --- RPC from the matchmaker -----------------------------------------------------------------

  async init(init: RoomInit): Promise<void> {
    const traits = init.ghost?.ownerId ? await loadGhostTraits(this.env, init.ghost.ownerId) : null
    this.stored = { init, traits }
    await this.ctx.storage.put('stored', this.stored)
    this.gameAlarmAt = Date.now() + CONNECT_TIMEOUT_MS
    await this.ctx.storage.put('gameAlarmAt', this.gameAlarmAt)
    await this.scheduleAlarm()
  }

  // --- sockets ---------------------------------------------------------------------------------

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 })
    }
    const stored = await this.load()
    if (!stored || this.closed) {
      return new Response('This duel is over.', { status: 410 })
    }
    const seat: Seat = request.headers.get('X-Seat') === '1' ? 1 : 0
    const accountId = request.headers.get('X-Account-Id') ?? ''
    if (stored.init.accounts[seat] !== accountId) {
      return new Response('Not your duel.', { status: 403 })
    }
    const tcp = Number(request.headers.get('X-Tcp-Rtt'))
    this.tcp[seat] = Number.isFinite(tcp) && tcp > 0 ? tcp : null
    for (const old of this.ctx.getWebSockets(`seat:${seat}`)) {
      // A reconnect replaces the old socket.
      old.close(4000, 'Replaced by a new connection')
    }
    const pair = new WebSocketPair()
    const [client, server] = [pair[0], pair[1]]
    this.ctx.acceptWebSocket(server, [`seat:${seat}`])
    server.serializeAttachment({ seat, accountId } satisfies RoomAttachment)

    const flow = this.ensureFlow(stored)
    if (this.startedOnce) {
      sendRoomMessage(server, helloMessage(stored, seat, flow.rematch))
      flow.connect(seat)
    } else {
      // The first arrival starts the intro; `started` sends the hello.
      this.startedOnce = true
      flow.start(0)
      flow.connect(seat)
    }
    this.startPings()
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const stored = await this.load()
    const attachment = ws.deserializeAttachment() as RoomAttachment | null
    const message = parse(data)
    if (!(stored && attachment && message)) {
      return
    }
    if (message.type === 'pong') {
      this.onPong(attachment.seat, message.n)
      return
    }
    if (this.voice.handle(attachment.seat, message)) {
      if (message.type === 'voice_on' || message.type === 'voice_off') {
        syncRoomVoiceAttachment(ws, this.voice, attachment)
      }
      return
    }
    const flow = this.ensureFlow(stored)
    flow.message(attachment.seat, message)
    if (flow.beat !== 'result' && flow.beat !== 'closed') {
      this.startPings()
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.dropped(ws)
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.dropped(ws)
  }

  private async dropped(ws: WebSocket): Promise<void> {
    const stored = await this.load()
    const attachment = ws.deserializeAttachment() as RoomAttachment | null
    if (!(stored && attachment)) {
      return
    }
    // A replaced socket closing is not a drop.
    const live = this.ctx.getWebSockets(`seat:${attachment.seat}`).filter((s) => s !== ws)
    if (live.length === 0) {
      this.voice.drop(attachment.seat)
      this.ensureFlow(stored).disconnect(attachment.seat)
    }
  }

  override async alarm(): Promise<void> {
    await this.voice.retry()
    // An earlier voice cleanup alarm must not expire the duel's independent deadline.
    if (this.closed || this.gameAlarmAt === undefined || Date.now() < this.gameAlarmAt) {
      await this.scheduleAlarm()
      return
    }
    this.gameAlarmAt = undefined
    await this.ctx.storage.delete('gameAlarmAt')
    const stored = await this.load()
    if (stored && !this.closed) {
      const flow = this.ensureFlow(stored)
      if (flow.beat === 'result') {
        flow.rematchExpired()
      } else if (!this.startedOnce && flow.draw === 0) {
        this.finishRoom()
      }
    }
    await this.scheduleAlarm()
  }

  private async scheduleAlarm(): Promise<void> {
    const deadline = Math.min(
      this.gameAlarmAt ?? Number.POSITIVE_INFINITY,
      this.voice.nextRetry ?? Number.POSITIVE_INFINITY,
    )
    if (Number.isFinite(deadline)) {
      await this.ctx.storage.setAlarm(deadline)
    } else {
      await this.ctx.storage.deleteAlarm()
    }
  }

  // --- state -----------------------------------------------------------------------------------

  private async load(): Promise<StoredRoom | null> {
    if (this.stored) {
      return this.stored
    }
    this.stored = (await this.ctx.storage.get<StoredRoom>('stored')) ?? null
    this.closed = (await this.ctx.storage.get<boolean>('closed')) ?? false
    const rest = await this.ctx.storage.get<RestState>('rest')
    if (this.stored && rest && !this.closed) {
      // Woken from hibernation in the rematch window.
      const flow = this.ensureFlow(this.stored)
      const connected = ([0, 1] as const).map((s) => this.ctx.getWebSockets(`seat:${s}`).length > 0)
      flow.restore(rest, [connected[0] ?? false, connected[1] ?? false])
      this.startedOnce = true
    }
    if (!this.closed) {
      restoreRoomVoiceAttachments(this.ctx, this.voice)
    }
    return this.stored
  }

  private ensureFlow(stored: StoredRoom): RoomFlow {
    if (this.flow) {
      return this.flow
    }
    this.flow = new RoomFlow({
      matchId: stored.init.roomId,
      ai: aiFor(stored),
      clock: realClock,
      io: {
        send: (seat, message) => {
          this.voice.update(true, true)
          for (const ws of this.ctx.getWebSockets(`seat:${seat}`)) {
            sendRoomMessage(ws, message)
          }
        },
        link: (seat) => this.link(seat),
        settle: (duel) =>
          settleRoomDuel(this.env, this.ctx, { stored, duel, links: [this.link(0), this.link(1)] }),
        idle: (deadline) => this.idle(deadline),
        close: () => this.finishRoom(),
        requeue: (seat) => this.requeue(stored, seat),
        started: (rematch) => {
          for (const seat of [0, 1] as const) {
            for (const ws of this.ctx.getWebSockets(`seat:${seat}`)) {
              sendRoomMessage(ws, helloMessage(stored, seat, rematch))
            }
          }
          this.gameAlarmAt = undefined
          this.ctx.waitUntil(
            this.ctx.storage.delete(['rest', 'gameAlarmAt']).then(() => this.scheduleAlarm()),
          )
          this.startPings()
        },
      },
    })
    return this.flow
  }

  // --- pings -----------------------------------------------------------------------------------

  private startPings(): void {
    if (this.pingTimer !== undefined) {
      return
    }
    this.pingTimer = setInterval(() => this.ping(), PING_INTERVAL_MS)
  }

  private stopPings(): void {
    clearInterval(this.pingTimer)
    this.pingTimer = undefined
  }

  private ping(): void {
    const n = ++this.pingSeq
    this.pingSentAt.set(n, Date.now())
    if (this.pingSentAt.size > RTT_SAMPLES * 4) {
      const oldest = this.pingSentAt.keys().next().value
      if (oldest !== undefined) {
        this.pingSentAt.delete(oldest)
      }
    }
    const message = JSON.stringify({ type: 'ping', n } satisfies RoomServerMessage)
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(message)
      } catch {
        // ignored
      }
    }
  }

  private onPong(seat: Seat, n: number): void {
    const sentAt = this.pingSentAt.get(n)
    if (sentAt === undefined) {
      return
    }
    const samples = this.rtt[seat]
    samples.push(Date.now() - sentAt)
    if (samples.length > RTT_SAMPLES) {
      samples.shift()
    }
  }

  private link(seat: Seat): PvpLink {
    return { ...rttStats(this.rtt[seat]), tcp: this.tcp[seat] }
  }

  // --- rematch window, close -------------------------------------------------------------------

  private idle(deadline: number): void {
    this.stopPings()
    const rest = this.flow?.rest()
    this.gameAlarmAt = deadline
    if (rest) {
      this.ctx.waitUntil(
        this.ctx.storage.put({ rest, gameAlarmAt: deadline }).then(() => this.scheduleAlarm()),
      )
    }
  }

  private finishRoom(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.stopPings()
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(1000, 'Duel over')
      } catch {
        // ignored
      }
    }
    const accounts = this.stored?.init.accounts.filter((a): a is string => a !== null) ?? []
    this.gameAlarmAt = undefined
    this.stored = null
    this.ctx.waitUntil(
      Promise.all([
        // Keep the durable voice retry ledger even after all gameplay state is retired.
        this.ctx.storage
          .put('closed', true)
          .then(() => this.ctx.storage.delete(['stored', 'rest', 'gameAlarmAt'])),
        this.env.MATCHMAKER.get(this.env.MATCHMAKER.idFromName('mm:global'))
          .release(accounts)
          .catch(() => undefined),
        this.voice.close(),
      ]).then(() => this.scheduleAlarm()),
    )
  }

  private requeue(stored: StoredRoom, seat: Seat): void {
    const accountId = stored.init.accounts[seat]
    if (accountId) {
      this.ctx.waitUntil(
        this.env.MATCHMAKER.get(this.env.MATCHMAKER.idFromName('mm:global'))
          .prioritize(accountId)
          .catch(() => undefined),
      )
    }
  }
}

function helloMessage(stored: StoredRoom, seat: Seat, rematch: number): RoomServerMessage {
  return {
    type: 'hello',
    serverTime: Date.now(),
    matchId: stored.init.roomId,
    mode: stored.init.mode,
    you: seat,
    posters: stored.init.posters,
    rematch,
  }
}

function aiFor(stored: StoredRoom): (() => AiOpponent) | null {
  const ghost = stored.init.ghost
  if (stored.init.mode !== 'ghost' || !ghost) {
    return null
  }
  const traits = stored.traits
  return traits && traits.reactions.length > 0
    ? () => ghostOpponent(traits)
    : () => townOutlaw(ghost.rating)
}
