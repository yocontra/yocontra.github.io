/**
 * One Frontier lobby: the authoritative 20 Hz tick, **only while a human is present**. When the
 * last online human leaves, the loop stops immediately, everything is flushed and the object
 * goes idle, so an empty lobby costs nothing. Bots never keep it awake. Owned by stream F.
 *
 * Money: deposits are settled in D1 every 2 s (each idempotent under its own key, persisted to DO
 * storage first so a failed batch retries under the same key). Carried cash lives in memory only.
 */

import { DurableObject } from 'cloudflare:workers'
import type { CloudflareClient } from 'colyseus-cloudflare/transport'
import { budgetState } from '../budget.ts'
import type { Env } from '../env.ts'
import type { NativeFrontierRoom } from '../game/room.ts'
import { NativeSeats } from '../game/seats.ts'
import { blockAccounts } from '../moderation/flags.ts'
import { eitherBlocks } from '../moderation/reports.ts'
import type { VoiceCoordinator, VoiceStorage } from '../voice/coordinator.ts'
import { CalloutBlocks } from './callout-blocks.ts'
import {
  type Departure,
  LobbyCore,
  type Session,
  type SettledDeposit,
  type TickOutput,
} from './core.ts'
import {
  computeNextAlarmAt,
  handleLobbyFetch,
  issueNativeSeat,
  openLobbyNativeRoom,
  recordMinuteUsage,
  renewNativeRoomLease,
  reportLobbyDirectory,
  retireNativeRuntime,
  startNativeRoomLease,
} from './lobby-native.ts'
import {
  closeRecordedVisits,
  flushPendingDeposits,
  loadPersistedDeposits,
  processTickSettlement,
  queueXpFlush,
  recordJoinSession,
} from './lobby-settlement.ts'
import { LobbyAccounting, type NativeVisit, type PendingXp } from './lobby-stats.ts'
import { createLobbyVoice, handleLobbyVoiceText } from './lobby-voice.ts'

const DIRECTORY_DEBOUNCE_MS = 5000
const DIRECTORY = 'dir:global'

export type { LobbyStats } from './lobby-stats.ts'

export class Lobby extends DurableObject<Env> {
  private readonly seats: NativeSeats
  private readonly calloutBlocks = new CalloutBlocks({
    core: () => this.core,
    readAccount: (id) => blockAccounts(this.env, id),
    readPair: (a, b) => eitherBlocks(this.env, a, b),
  })
  private nativeLeaseId = ''
  private nativeLeaseTimer: ReturnType<typeof setTimeout> | undefined
  private nativeLeaseWatchdog: ReturnType<typeof setTimeout> | undefined
  private nativeLeaseMessages = 0
  private native: NativeFrontierRoom | undefined
  private nativeInitializing: Promise<NativeFrontierRoom> | undefined
  private readonly nativeClients = new Map<WebSocket, CloudflareClient>()
  private readonly nativeVisits = new Map<string, NativeVisit>()
  private readonly staleVisits = new Map<string, NativeVisit>()
  private readonly xpFlushes = new WeakMap<Session, Promise<void>>()
  private readonly pendingXp = new WeakMap<Session, PendingXp>()
  private settlementRetryMs = 5000
  private alarmAt: number | undefined
  private core: LobbyCore | null = null
  private lobbyId = ''
  private readonly pending = new Map<string, SettledDeposit>()
  /** Sessions whose aimbot flag has been written to `accounts.flags` already. */
  private readonly aimbotFlagged = new Set<string>()
  private flushing: boolean
  private readonly accounting = new LobbyAccounting()
  private readonly voice: VoiceCoordinator

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.voice = createLobbyVoice({
      ctx,
      env,
      getCore: () => this.core,
      getLobbyId: () => this.lobbyId,
      reschedule: () => this.scheduleSettlementRetry(false),
    })
    this.seats = new NativeSeats(ctx.storage)
    this.flushing = false
    const restored = ctx.blockConcurrencyWhile(async () => {
      this.alarmAt = (await ctx.storage.getAlarm()) ?? undefined
      const loaded = await loadPersistedDeposits(ctx, this.pending)
      this.lobbyId ||= loaded.lobbyId
      await this.voice.restore(await ctx.storage.get<VoiceStorage>('voice'))
      return loaded.visits
    })
    // Native worlds are transient; seats are durable. Close only this DO's recorded visits after a restart.
    ctx.waitUntil(
      restored.then((visits) => {
        for (const visit of visits) {
          this.staleVisits.set(visit.sessionId, visit)
        }
        return Promise.all([this.recoverPersistedState(), this.voice.retry()])
      }),
    )
  }

  /** Internal social Worker RPC. Account IDs come from the authenticated write route. */
  refreshCalloutBlock(accountA: string, accountB: string): Promise<void> {
    return this.calloutBlocks.refresh(accountA, accountB)
  }

  /** Authenticated HTTP admission persists only a one-use seat, without a native room. */
  async reserveNative(lobbyId: string, accountId: string, protocol: number) {
    if (!(this.native?.running || (await this.directory().canLeaseRoom()).ok)) {
      return { refused: 'over_budget' as const }
    }
    const reservation = await issueNativeSeat({
      ctx: this.ctx,
      env: this.env,
      seats: this.seats,
      lobbyId,
      accountId,
      protocol,
    })
    await this.scheduleSettlementRetry(false)
    return reservation
  }

  private isCurrentCore(core: LobbyCore): boolean {
    return this.core === core
  }

  private isActiveLease(core: LobbyCore, id: string): boolean {
    return this.core === core && this.nativeLeaseId === id
  }

  private takeNativeLeaseId(): string {
    const id = this.nativeLeaseId
    this.nativeLeaseId = ''
    return id
  }

  private nativeRoom(lobbyId: string): Promise<NativeFrontierRoom> {
    this.lobbyId = lobbyId
    this.core ??= new LobbyCore(lobbyId, crypto.getRandomValues(new Uint32Array(1))[0] ?? 1)
    const core = this.core
    this.nativeInitializing ??= openLobbyNativeRoom({
      id: this.ctx.id.toString(),
      core,
      onTick: (out) => {
        this.handle(out)
        this.afterNativeStep(core)
      },
      onStart: () => this.startNative(core),
      readJoinBlocks: (id) => this.calloutBlocks.readJoin(id),
      onJoin: (session) => this.onNativeJoin(core, session),
      onLeave: (session) => this.onDisconnect(core, session.playerId),
      onEmpty: () => this.stop(core, Date.now()),
      onControl: (session, text, gameNow) => {
        if (!handleLobbyVoiceText(this.voice, this.isCurrentCore(core), session.playerId, text)) {
          core.onText(session.playerId, text, gameNow, true)
        }
      },
      isCurrentCore: () => this.isCurrentCore(core),
      onCreated: (created) => {
        this.native = created
      },
      onFailed: () => {
        this.nativeInitializing = undefined
      },
    })
    return this.nativeInitializing
  }

  private async onNativeJoin(core: LobbyCore, session: Session) {
    const active = await recordJoinSession({
      ctx: this.ctx,
      env: this.env,
      core,
      lobbyId: this.lobbyId,
      session,
      isCurrentCore: () => this.isCurrentCore(core),
      xpFlushes: this.xpFlushes,
      pendingXp: this.pendingXp,
      nativeVisits: this.nativeVisits,
      staleVisits: this.staleVisits,
      flushXp: (dep, at) => this.flushXp(dep, at),
      closeVisits: (visits, at) => this.closeNativeVisits(visits, at),
    })
    if (!active) {
      return
    }
    this.accounting.arrived.push(session.accountId)
    this.reportDirectory(true)
    this.accounting.recordPeak(core.humans())
  }

  private startNative(core: LobbyCore): Promise<void> {
    return startNativeRoomLease({
      directory: this.directory(),
      isCurrentCore: () => this.isCurrentCore(core),
      setLeaseId: (id) => {
        this.nativeLeaseId = id
      },
      isActiveLease: (id) => this.isActiveLease(core, id),
      onGranted: (observedAt) => {
        this.accounting.occupiedSince = observedAt
        this.armNativeLease(core)
      },
    })
  }

  override webSocketMessage(socket: WebSocket, message: ArrayBuffer | string) {
    const client = this.nativeClients.get(socket)
    if (!client) {
      socket.close(1012, 'The room restarted. Reconnect with a fresh ticket.')
      return
    }
    if (this.core) {
      this.core.metrics.msgsIn++
    }
    client.dispatch(message)
  }

  override webSocketClose(socket: WebSocket, code: number, reason: string) {
    // A hibernatable socket must acknowledge the close frame. Otherwise browsers wait
    // for their close timeout before reconnecting, beyond the avatar's linger grace.
    socket.close(code === 1005 || code === 1006 ? 1000 : code, reason)
    this.nativeClients.get(socket)?.disconnected(code, reason)
    this.nativeClients.delete(socket)
  }

  override webSocketError(socket: WebSocket) {
    this.webSocketClose(socket, 1011, 'Connection unavailable')
  }

  private directory() {
    return this.env.LOBBY_DIR.get(this.env.LOBBY_DIR.idFromName(DIRECTORY))
  }

  private armNativeLease(core: LobbyCore) {
    clearTimeout(this.nativeLeaseTimer)
    this.nativeLeaseTimer = setTimeout(() => {
      if (!this.isCurrentCore(core)) {
        return
      }
      this.nativeLeaseWatchdog = setTimeout(() => this.stop(core, Date.now()), 5000)
      this.ctx.waitUntil(this.renewNativeLease(core))
    }, 30_000)
  }

  private renewNativeLease(core: LobbyCore): Promise<void> {
    const id = this.nativeLeaseId
    const messages = core.metrics.msgsIn - this.nativeLeaseMessages
    this.nativeLeaseMessages = core.metrics.msgsIn
    return renewNativeRoomLease({
      directory: this.directory(),
      leaseId: id,
      messages,
      lobbyId: this.lobbyId,
      humans: core.humans(),
      accounts: core.accounts(),
      isActiveLease: () => this.isActiveLease(core, id),
      onRenewed: () => {
        clearTimeout(this.nativeLeaseWatchdog)
        this.nativeLeaseWatchdog = undefined
        this.armNativeLease(core)
      },
      onExpired: (observedAt) => {
        clearTimeout(this.nativeLeaseWatchdog)
        this.nativeLeaseWatchdog = undefined
        core.notice('Today’s free hosting allowance is exhausted. Practice remains open.')
        this.stop(core, observedAt)
      },
      onError: () => this.stop(core, Date.now()),
    })
  }

  private afterNativeStep(core: LobbyCore) {
    const now = Date.now()
    this.voice.update()
    this.accounting.recordPeak(core.humans())
    if (core.world.tick % 40 === 0) {
      void this.flushDeposits()
    }
    if (core.world.tick % 1200 === 0) {
      this.ctx.waitUntil(
        this.minute(core, now).then(async () => {
          const budget = await budgetState(this.env)
          if (this.isCurrentCore(core) && !budget.frontierOpen) {
            core.notice('Town has reached today’s free hosting allowance. Practice is still open.')
            this.stop(core, Date.now())
          }
        }),
      )
    }
    this.reportDirectory(false)
  }

  override fetch(request: Request): Promise<Response> {
    return handleLobbyFetch({
      ctx: this.ctx,
      request,
      seats: this.seats,
      nativeClients: this.nativeClients,
      scheduleRetry: () => this.scheduleSettlementRetry(false),
      openNativeRoom: (lobbyId) => this.nativeRoom(lobbyId),
      getCore: () => this.core,
      getStatsParams: () => ({
        lobbyId: this.lobbyId,
        running: Boolean(this.native && this.core?.connectedHumans()),
        core: this.core,
        tickDurations: this.accounting.tickDurations,
      }),
    })
  }

  /**
   * Flush at disconnect, not only when the 10 s linger ends: with no sockets left the runtime may
   * evict the object before the linger finishes, and stats or usage must not be lost with it.
   */
  private onDisconnect(core: LobbyCore, playerId: number): void {
    this.voice.drop(playerId)
    const s = core.sessionOf(playerId)
    const p = core.world.players[playerId]
    if (s && p) {
      void this.flushXp({ session: s, player: p }, Date.now())
    }
    if (core.connectedHumans() === 0) {
      void this.flushDeposits()
      void this.minute(core, Date.now())
    }
  }

  private handle(out: TickOutput): void {
    processTickSettlement({
      ctx: this.ctx,
      core: this.core,
      lobbyId: this.lobbyId,
      out,
      pending: this.pending,
      nativeVisits: this.nativeVisits,
      departed: this.accounting.departed,
      onDeposit: (total) => this.accounting.recordDeposit(total),
      onKill: () => this.accounting.recordKill(),
      // Begin the durable alarm write in this callback: Workers output gates hold outgoing
      // deposit state until storage commits, including if the process dies before its next tick.
      onFirstPending: () => this.ctx.waitUntil(this.scheduleSettlementRetry()),
      flushXp: (dep, at) => this.flushXp(dep, at),
      closeVisits: (visits, at) => this.closeNativeVisits(visits, at),
    })
  }

  private stop(core: LobbyCore, now: number): void {
    if (!this.isCurrentCore(core)) {
      return
    }
    this.core = null
    this.accounting.departed.push(...core.accounts())
    void this.flushDeposits()
    const visits = [...this.nativeVisits.values()]
    this.ctx.waitUntil(this.minute(core, now).then(() => this.closeNativeVisits(visits, now)))
    this.accounting.occupiedSince = 0
    this.reportDirectory(true)
    retireNativeRuntime({
      ctx: this.ctx,
      directory: this.directory(),
      leaseId: this.takeNativeLeaseId(),
      msgsDelta: core.metrics.msgsIn - this.nativeLeaseMessages,
      leaseTimer: this.nativeLeaseTimer,
      leaseWatchdog: this.nativeLeaseWatchdog,
      native: this.native,
    })
    this.nativeLeaseTimer = undefined
    this.nativeLeaseWatchdog = undefined
    this.nativeLeaseMessages = 0
    this.native = undefined
    this.nativeInitializing = undefined
    this.ctx.waitUntil(this.voice.close())
  }

  private async closeNativeVisits(visits: readonly NativeVisit[], now: number) {
    if (visits.length === 0) {
      return
    }
    let failed = true
    try {
      await closeRecordedVisits({
        ctx: this.ctx,
        env: this.env,
        visits,
        now,
        nativeVisits: this.nativeVisits,
        staleVisits: this.staleVisits,
      })
      failed = false
    } finally {
      await this.scheduleSettlementRetry(failed)
    }
  }

  private async scheduleSettlementRetry(advanceBackoff = false) {
    const hasSettlement = this.pending.size > 0 || this.staleVisits.size > 0
    // Publish the deadline before the first await: concurrent seats cannot postpone economic recovery.
    this.alarmAt = computeNextAlarmAt({
      hasSettlement,
      seatExpiry: this.seats.nextExpiry(),
      voiceRetry: this.voice.nextRetry,
      settlementRetryMs: this.settlementRetryMs,
      currentAlarmAt: this.alarmAt,
      now: Date.now(),
    })
    await (this.alarmAt === undefined
      ? this.ctx.storage.deleteAlarm()
      : this.ctx.storage.setAlarm(this.alarmAt))
    if (!hasSettlement) {
      this.settlementRetryMs = 5000
    } else if (advanceBackoff) {
      this.settlementRetryMs = Math.min(3_600_000, this.settlementRetryMs * 2)
    }
  }

  private async recoverPersistedState() {
    await this.flushDeposits()
    await this.closeNativeVisits([...this.staleVisits.values()], Date.now()).catch((error) => {
      console.error('ffa visit recovery failed; will retry', error)
    })
  }

  private async flushDeposits(): Promise<void> {
    if (this.flushing || this.pending.size === 0) {
      return
    }
    this.flushing = true
    try {
      await flushPendingDeposits({
        ctx: this.ctx,
        env: this.env,
        lobbyId: this.lobbyId,
        pending: this.pending,
        confirm: (d, ok) => this.core?.confirmDeposit(d, ok),
      })
    } finally {
      this.flushing = false
      await this.scheduleSettlementRetry(this.pending.size > 0)
    }
  }

  override async alarm() {
    this.alarmAt = undefined
    this.seats.expire()
    await this.voice.retry()
    await this.recoverPersistedState()
    await this.scheduleSettlementRetry(false)
  }

  private flushXp(dep: Departure, leftAt: number | null): Promise<void> {
    return queueXpFlush({
      env: this.env,
      dep,
      leftAt,
      xpFlushes: this.xpFlushes,
      pendingXp: this.pendingXp,
      aimbotFlagged: this.aimbotFlagged,
    })
  }

  /** Once a minute (and on stop): XP flushes, usage for the budget meter, lobby stats. */
  private minute(core: LobbyCore, now: number): Promise<void> {
    const flushes = [...core.sessions.values()].flatMap((s) => {
      const p = core.world.players[s.playerId]
      return p ? [this.flushXp({ session: s, player: p }, null)] : []
    })
    const summary = this.accounting.sampleMinute(core, now, this.isCurrentCore(core))
    return recordMinuteUsage({ env: this.env, lobbyId: this.lobbyId, ...summary, flushes })
  }

  private reportDirectory(force: boolean): void {
    const report = this.accounting.takeDirectoryReport(
      this.lobbyId,
      this.core?.humans() ?? 0,
      force,
      DIRECTORY_DEBOUNCE_MS,
    )
    if (report) {
      reportLobbyDirectory({ ctx: this.ctx, env: this.env, directoryName: DIRECTORY, report })
    }
  }
}
