import '../../ui/tokens.css'
import '../../ui/controls.css'
import '../../ui/sheets.css'
import '../../ui/pvp.css'
import '../../ui/features.css'
import type { RosterEntry } from '../../contract/town.ts'
import { currentPlayer } from '../../net/auth.ts'
import { blockedNames } from '../../net/social.ts'
import { openProfile } from '../../ui/profile.ts'
import { button, el, panelSheet } from '../../ui/sheet.ts'
import { RiderBlocks } from './rider-blocks.ts'
export interface RidersDeps {
  root: HTMLElement
  roster: () => ReadonlyMap<number, RosterEntry>
  you: () => number
  lobbyId: () => string
  onBlocksChanged: () => void
}

export class Riders {
  private readonly deps: RidersDeps
  private readonly blocked: RiderBlocks
  constructor(deps: RidersDeps) {
    this.deps = deps
    this.blocked = new RiderBlocks(
      this.live ? blockedNames() : Promise.resolve(new Set<string>()),
      deps.onBlocksChanged,
    )
  }
  get live(): boolean {
    return this.deps.lobbyId() !== 'loopback' && currentPlayer() !== null
  }
  blocksName = (name: string | undefined): boolean => this.blocked.has(name)
  person(id: number): RosterEntry | null {
    const r = this.deps.roster().get(id)
    return r && !r.bot && id !== this.deps.you() ? r : null
  }
  poster(name: string): void {
    openProfile(this.deps.root, name, {
      context: this.deps.lobbyId(),
      onBlockChange: (confirmedName, blocked) => this.blocked.apply(confirmedName, blocked),
    })
  }
  open(): void {
    const sheet = panelSheet(this.deps.root, { title: 'Players' })
    const people = [...this.deps.roster().values()]
      .filter((r) => !r.bot && r.id !== this.deps.you())
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
    const bots = this.deps.roster().size - people.length - 1
    el(
      'p',
      'ow-hub-note',
      sheet.body,
      people.length > 0
        ? 'Tap a name to see their poster, report or block.'
        : 'No other players. Only bots.',
    )
    const list = el('ul', 'ow-ledger-list ow-feat-record', sheet.body)
    for (const r of people) {
      const li = el('li', '', list)
      const name = el('button', 'ow-feat-name', li)
      name.type = 'button'
      name.textContent = this.blocked.has(r.name) ? `${r.name} (blocked)` : r.name
      el('b', '', li, `Lv ${r.level}${r.prestige > 0 ? ` ${'★'.repeat(r.prestige)}` : ''}`)
      if (this.live) {
        name.addEventListener('click', (e) => {
          e.stopPropagation()
          this.poster(r.name)
        })
      } else {
        name.disabled = true
      }
    }
    if (bots > 0) {
      el('p', 'ow-hub-note', sheet.body, `Plus ${bots} bot${bots === 1 ? '' : 's'}.`)
    }
    button(el('div', 'ow-hub-row', sheet.body), 'Close', () => sheet.close(), true)
  }
}
