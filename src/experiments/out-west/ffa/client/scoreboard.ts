import type { RosterEntry } from '../../contract/town.ts'
import { NONE } from '../../contract/town.ts'
import { el } from '../../ui/sheet.ts'
export interface ScoreDeps {
  roster: () => ReadonlyMap<number, RosterEntry>
  you: () => number
  mostWanted: () => number
}
const row = (cls: string, cells: readonly string[]): HTMLElement => {
  const r = el('div', cls)
  for (const c of cells) {
    el('span', '', r, c)
  }
  return r
}

export class Scoreboard {
  private readonly el: HTMLElement
  private readonly body: HTMLElement
  private readonly deps: ScoreDeps
  private readonly tally = new Map<number, { kills: number; deaths: number }>()
  private timer: ReturnType<typeof setInterval> | null = null
  constructor(parent: HTMLElement, deps: ScoreDeps) {
    this.deps = deps
    this.el = el('div', 'fr-score', parent)
    this.el.hidden = true
    const card = el('div', 'fr-score-card', this.el)
    el('h2', 'fr-score-title', card, 'Scoreboard')
    el('div', 'fr-score-sub', card, 'Kills and deaths this match')
    this.body = el('div', 'fr-score-rows', card)
  }
  kill(killer: number, victim: number): void {
    this.get(victim).deaths++
    if (killer !== NONE && killer !== victim) {
      this.get(killer).kills++
    }
  }
  forget(id: number): void {
    this.tally.delete(id)
  }
  private get(id: number) {
    let t = this.tally.get(id)
    if (!t) {
      t = { kills: 0, deaths: 0 }
      this.tally.set(id, t)
    }
    return t
  }
  get open(): boolean {
    return !this.el.hidden
  }
  show(on: boolean): void {
    if (on === this.open) {
      return
    }
    this.el.hidden = !on
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (on) {
      this.render()
      this.timer = setInterval(() => this.render(), 500)
    }
  }
  private render(): void {
    const you = this.deps.you()
    const mw = this.deps.mostWanted()
    const rows = [...this.deps.roster().values()]
      .map((r) => ({ r, t: this.tally.get(r.id) ?? { kills: 0, deaths: 0 } }))
      .sort((a, b) => b.t.kills - a.t.kills || a.t.deaths - b.t.deaths || a.r.id - b.r.id)
    this.body.replaceChildren(
      row('fr-score-row fr-score-head', ['', 'Player', 'Lvl', 'K', 'D']),
      ...rows.map(({ r, t }, i) =>
        row(`fr-score-row${r.id === you ? ' you' : ''}`, [
          String(i + 1),
          `${r.id === mw ? '★ ' : ''}${r.name}${r.bot ? ' (bot)' : ''}`,
          String(r.level),
          String(t.kills),
          String(t.deaths),
        ]),
      ),
    )
  }
  dispose(): void {
    this.show(false)
    this.el.remove()
  }
}
