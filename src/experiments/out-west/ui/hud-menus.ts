/**
 * Pause menu, key remapping and end-of-run ledger helpers for `hud.ts`.
 */
import { money } from '../data/economy.ts'
import { type Action, keyLabel } from '../engine/input.ts'
import type { Settings } from '../save.ts'
import { openSettings } from './settings-sheet.ts'
import { addBtn, el, toggleRow } from './sheet.ts'
export interface PauseMenuHandlers {
  resume: () => void
  change: (s: Settings) => void
  restart: () => void
  /** Back to the hub, keeping the run's save (absent where there's no hub). */
  saloon?: () => void
}
export interface EndRow {
  name: string
  ms: number | null
  grade: string
  attempts: number
  /** Bounty + bonus collected for him (null if not yet). */
  paid: number | null
}
export interface EndScreenSpec {
  stats: {
    cowardice: number
    avg: number | null
    assist: boolean
    legend: boolean
    legendUnlocked: boolean
    total: number
    best: number
    ranked: boolean
  }
  onAgain: () => void
  onLegend: () => void
  onBoard: () => void
  /** Back to the hub (absent where there's no hub: debug and level-jump loads). */
  onSaloon?: () => void
}
const KEY_ACTIONS: readonly [Action, string][] = [
  ['walk', 'Walk'],
  ['fire', 'Draw / fire'],
  ['pause', 'Pause'],
  ['retry', 'Retry'],
  ['skip', 'Skip poster'],
]
function captureKey(o: {
  button: HTMLButtonElement
  action: Action
  settings: Settings
  change: (settings: Settings) => void
  setCancel: (fn: (() => void) | undefined) => void
}): void {
  const { button, action, settings, change, setCancel } = o
  const ac = new AbortController()
  const opt = { signal: ac.signal }
  const cancel = () => {
    ac.abort()
    setCancel(undefined)
    button.textContent = settings.keys[action].map(keyLabel).join(' / ')
  }
  setCancel(cancel)
  button.textContent = 'press a key…'
  button.focus()
  button.addEventListener('blur', cancel, opt)
  button.addEventListener(
    'keydown',
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) {
        settings.keys[action] = [e.code]
        cancel()
        change(settings)
      }
    },
    opt,
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        cancel()
      }
    },
    opt,
  )
}
export interface PauseMenuOpts {
  menu: HTMLElement
  root: HTMLElement
  settings: Settings
  handlers: PauseMenuHandlers
  remap: { cancel: () => void; setCancel: (fn: (() => void) | undefined) => void }
}
export function renderPauseMenu(o: PauseMenuOpts): void {
  const { menu: m, root, settings: s, handlers, remap } = o
  remap.cancel()
  m.innerHTML = ''
  m.classList.add('on')
  el('h2', 'ow-menu-title', m, 'Paused')
  const btns = el('div', 'ow-menu-btns', m)
  const resume = addBtn(btns, 'Resume', { primary: true, title: 'Resume duel' }, handlers.resume)
  addBtn(btns, 'Settings', { title: 'Open settings' }, () => {
    remap.cancel()
    openSettings(root, () => handlers.change(s))
  })
  addBtn(btns, 'Restart', { title: 'Restart duel' }, handlers.restart)
  if (handlers.saloon) {
    addBtn(btns, 'Quit', { title: 'Back to the menu. Your run is saved.' }, handlers.saloon)
  }
  toggleRow(el('div', 'ow-menu-list', m), {
    label: 'Assist',
    hint: '150 ms extra to react. Shown on your results.',
    checked: s.assist,
    onChange: (on) => {
      s.assist = on
      handlers.change(s)
    },
  })
  // a phone has no keys to remap
  const keys = el('div', 'ow-keys desktop-only', m)
  el('div', 'ow-keys-title', keys, 'Keys · click to remap')
  for (const [a, label] of KEY_ACTIONS) {
    const r = el('div', 'ow-key-row', keys)
    el('span', '', r, label)
    const b = addBtn(
      r,
      s.keys[a].map(keyLabel).join(' / '),
      { className: 'ow-key', title: `Click to remap ${label} key` },
      () => {
        remap.cancel()
        captureKey({
          button: b,
          action: a,
          settings: s,
          change: handlers.change,
          setCancel: remap.setCancel,
        })
      },
    )
  }
  resume.focus()
}
function renderEndStats(e: HTMLElement, stats: EndScreenSpec['stats']): void {
  const s = el('div', 'ow-end-stats', e)
  const purse =
    stats.total >= stats.best && stats.total > 0 ? 'A new best purse' : `Best ${money(stats.best)}`
  el('div', 'ow-end-purse', s, purse)
  el('div', '', s, `Average reaction: ${stats.avg === null ? '—' : `${Math.round(stats.avg)} ms`}`)
  el(
    'div',
    '',
    s,
    stats.cowardice === 1 ? 'Drew early: 1 time' : `Drew early: ${stats.cowardice} times`,
  )
  if (stats.assist) {
    el('div', '', s, 'Assist mode was on (+150 ms).')
  }
  if (stats.legend) {
    el('div', '', s, 'Legend mode: the original 2019 speeds.')
  }
}
function confirmLegendRun(
  e: HTMLElement,
  ranked: boolean,
  onLegend: () => void,
  onBoard: () => void,
): void {
  // a second click, not a single stray one: starting Legend leaves this ledger
  e.querySelector('.ow-end-confirm')?.remove()
  const msg = ranked
    ? 'Legend mode starts a new run. Submit this run to the leaderboard first, or start anyway.'
    : 'Legend mode starts a new run. The 2019 speeds are faster.'
  const note = el('div', 'ow-end-confirm', e, msg)
  const row = el('div', 'ow-menu-btns ow-end-confirm-row', note)
  addBtn(row, 'Start Legend run', { primary: true, title: 'Start a new Legend mode run' }, onLegend)
  if (ranked) {
    addBtn(row, 'Submit first', { title: 'Submit this run to the leaderboard first' }, onBoard)
  }
  addBtn(row, 'Cancel', { title: 'Keep viewing this ledger' }, () => note.remove())
}
export function renderEndScreen(
  e: HTMLElement,
  rows: readonly EndRow[],
  spec: EndScreenSpec,
): void {
  const { stats, onAgain, onLegend, onBoard } = spec
  e.innerHTML = ''
  e.classList.add('on')
  el('h1', 'ow-end-line', e, 'Fastest hand in the West.')
  if (stats.cowardice >= 10) {
    el('div', 'ow-end-title', e, 'The Yellowest Hand in the West')
  }
  // the ledger scrolls inside its paper under a sticky header, so the page never cuts it off
  const table = el('table', 'ow-ledger', el('div', 'ow-ledger-wrap', e))
  const head = el('tr', '', el('thead', '', table))
  for (const h of ['#', 'Outlaw', 'Best', 'Grade', 'Tries', 'Bounty']) {
    el('th', '', head, h)
  }
  const body = el('tbody', '', table)
  for (const [i, r] of rows.entries()) {
    const tr = el('tr', '', body)
    const cells = [
      String(i + 1),
      r.name,
      r.ms === null ? '—' : `${Math.round(r.ms)} ms`,
      r.grade,
      String(r.attempts),
      r.paid === null ? '—' : money(r.paid),
    ]
    for (const c of cells) {
      el('td', '', tr, c)
    }
  }
  // the total sits under the scroll, so it stays in view without covering the last rows
  const foot = el('div', 'ow-ledger-foot', e)
  el('span', '', foot, 'Total earned')
  el('b', '', foot, money(stats.total))
  renderEndStats(e, stats)
  const b = el('div', 'ow-menu-btns', e)
  // ranked: banking the purse comes first; practice: another run
  const submit = addBtn(
    b,
    stats.ranked ? 'Submit to leaderboard' : 'Leaderboard',
    {
      primary: stats.ranked,
      title: stats.ranked ? 'Submit your run to the leaderboard' : 'View the leaderboard',
    },
    onBoard,
  )
  const again = addBtn(
    b,
    'Play again',
    { primary: !stats.ranked, title: 'Start a new Gauntlet run' },
    onAgain,
  )
  if (stats.legendUnlocked) {
    addBtn(b, 'Legend mode', { title: 'Start a Legend mode run at 2019 speeds' }, () =>
      confirmLegendRun(e, stats.ranked, onLegend, onBoard),
    )
  }
  if (spec.onSaloon) {
    addBtn(b, 'Back', { title: 'Return to the saloon' }, spec.onSaloon)
  }
  ;(stats.ranked ? submit : again).focus()
}
