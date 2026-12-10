/**
 * Shared types, accounting counters, and stats snapshot builder for `Lobby`.
 */
import type { Player } from '../../../src/experiments/out-west/ffa/sim/types.ts'
import type { LobbyCore } from './core.ts'

export interface NativeVisit {
  sessionId: string
  lobbyId: string
}

export interface PendingXp {
  xp: number
  flushIndex: number
  stats: Player['stats']
  flags: number
  flagNow: boolean
  leftAt: number | null
}

export interface LobbyStats {
  lobbyId: string
  running: boolean
  humans: number
  bodies: number
  ticks: number
  bytesOut: number
  msgsIn: number
  msgsOut: number
  droppedIn: number
  links: { playerId: number; rtt: number[]; tcpRtt: number | null }[]
  tickMs: { p50: number; p95: number; p99: number; max: number; samples: number }
  minted: number
  burned: number
}

export class LobbyAccounting {
  occupiedSince = 0
  private msgsReported = 0
  private mintedReported = 0
  private burnedReported = 0
  private depositedSinceReport = 0
  private killsSinceReport = 0
  private peakHumans = 0
  readonly arrived: string[] = []
  readonly departed: string[] = []
  private lastDirectoryReport = 0
  readonly tickDurations: number[] = []

  recordDeposit(amount: number): void {
    this.depositedSinceReport += amount
  }

  recordKill(): void {
    this.killsSinceReport++
  }

  recordPeak(humans: number): void {
    this.peakHumans = Math.max(this.peakHumans, humans)
  }

  sampleMinute(core: LobbyCore, now: number, active: boolean) {
    const seconds = this.occupiedSince > 0 ? Math.max(0, (now - this.occupiedSince) / 1000) : 0
    this.occupiedSince = now
    const msgs = core.metrics.msgsIn - this.msgsReported
    this.msgsReported = core.metrics.msgsIn
    const minted = core.world.minted - this.mintedReported
    const burned = core.world.burned - this.burnedReported
    this.mintedReported = core.world.minted
    this.burnedReported = core.world.burned
    const deposited = this.depositedSinceReport
    const kills = this.killsSinceReport
    this.depositedSinceReport = 0
    this.killsSinceReport = 0
    this.peakHumans = core.humans()
    if (!active) {
      this.msgsReported = 0
      this.mintedReported = 0
      this.burnedReported = 0
    }
    return { seconds, msgs, minted, burned, deposited, kills, peakHumans: this.peakHumans }
  }

  takeDirectoryReport(
    lobbyId: string,
    humans: number,
    force: boolean,
    debounceMs: number,
  ): { lobbyId: string; humans: number; arrived: string[]; departed: string[] } | null {
    const now = Date.now()
    const changed = this.arrived.length > 0 || this.departed.length > 0
    if (!(force || (changed && now - this.lastDirectoryReport >= debounceMs))) {
      return null
    }
    this.lastDirectoryReport = now
    return {
      lobbyId,
      humans,
      arrived: this.arrived.splice(0),
      departed: this.departed.splice(0),
    }
  }
}

export function buildLobbyStats(params: {
  lobbyId: string
  running: boolean
  core: LobbyCore | null
  tickDurations: readonly number[]
}): LobbyStats {
  const { lobbyId, running, core, tickDurations } = params
  const sorted = tickDurations.toSorted((a, b) => a - b)
  const pct = (p: number): number =>
    sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))] ?? 0
  return {
    lobbyId,
    running,
    humans: core?.humans() ?? 0,
    bodies: core ? core.world.players.filter(Boolean).length : 0,
    ticks: core?.metrics.ticks ?? 0,
    bytesOut: core?.metrics.bytesOut ?? 0,
    msgsIn: core?.metrics.msgsIn ?? 0,
    msgsOut: core?.metrics.msgsOut ?? 0,
    droppedIn: core?.metrics.droppedIn ?? 0,
    links: [...(core?.sessions.values() ?? [])].map((session) => ({
      playerId: session.playerId,
      rtt: [...session.rtt],
      tcpRtt: session.tcpRtt,
    })),
    tickMs: {
      p50: pct(0.5),
      p95: pct(0.95),
      p99: pct(0.99),
      max: sorted.at(-1) ?? 0,
      samples: sorted.length,
    },
    minted: core?.world.minted ?? 0,
    burned: core?.world.burned ?? 0,
  }
}
