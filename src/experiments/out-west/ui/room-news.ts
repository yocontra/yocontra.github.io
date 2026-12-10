/**
 * Room news after a Bounty Hunt verdict, held until the results sheet opens so late rematch votes
 * or a closing room aren't lost during the kill cam.
 */
import type { ResultsPanel } from './results.ts'

export interface Votes {
  votes: readonly [boolean, boolean]
  left: number
}

/**
 * What the room says after its verdict, for the receipt. The kill cam is often still playing when
 * the rematch votes arrive or the room closes; the receipt opens with them instead of dropping
 * them (and offering a Rematch that can't happen).
 */
export class RoomNews {
  private votes: Votes | null = null
  private closed: string | null = null
  private panel: ResultsPanel | null = null

  /** A new duel: a rematch, or the first hello. */
  reset(): void {
    this.votes = null
    this.closed = null
    this.panel = null
  }

  /** The receipt is up: tell it everything so far. */
  attach(panel: ResultsPanel, seat: 0 | 1): void {
    this.panel = panel
    if (this.votes) {
      panel.setVotes(this.votes.votes, seat, this.votes.left)
    }
    if (this.closed !== null) {
      this.close(this.closed)
    }
  }

  vote(v: Votes, seat: 0 | 1): void {
    this.votes = { votes: v.votes, left: v.left }
    this.panel?.setVotes(v.votes, seat, v.left)
  }

  /** The room closed (or the line died) after the verdict. */
  close(reason: string): void {
    this.closed = reason
    this.panel?.disableRematch()
    if (reason) {
      this.panel?.say(reason)
    }
  }
}
