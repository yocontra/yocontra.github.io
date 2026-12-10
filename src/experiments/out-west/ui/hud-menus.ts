/**
 * Pause menu, key remapping and end-of-run ledger helpers for `hud.ts`.
 */
import { money } from '../data/economy.ts'
import { type Action, keyLabel } from '../engine/input.ts'
import type { Settings } from '../save.ts'
import { openSettings } from './settings-sheet.ts'

export function hudEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  parent: HTMLElement,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) {
    e.textContent = text
  }
  parent.appendChild(e)
  return e
}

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

interface CaptureKeyOpts {
  button: HTMLButtonElement
  action: Action
  settings: Settings
  change: (settings: Settings) => void
  setCancel: (fn: (() => void) | undefined) => void
}

function captureKey(o: CaptureKeyOpts): void {
  const { button, action, settings, change, setCancel } = o
  const controller = new AbortController()
  const options = { signal: controller.signal }
  const cancel = () => {
    controller.abort()
    setCancel(undefined)
    button.textContent = settings.keys[action].map(keyLabel).join(' / ')
  }
  setCancel(cancel)
  button.textContent = 'press a key…'
  button.focus()
  button.addEventListener('blur', cancel, options)
  button.addEventListener(
    'keydown',
    (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) {
        settings.keys[action] = [event.code]
        cancel()
        change(settings)
      }
    },
    options,
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        cancel()
      }
    },
    options,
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
  hudEl('h2', 'ow-menu-title', m, 'Paused')
  const btns = hudEl('div', 'ow-menu-btns', m)
  const resume = hudEl('button', 'ow-btn ow-btn-primary', btns, 'Resume')
  resume.type = 'button'
  resume.title = 'Resume duel'
  resume.addEventListener('click', handlers.resume)
  const settingsBtn = hudEl('button', 'ow-btn', btns, 'Settings')
  settingsBtn.type = 'button'
  settingsBtn.title = 'Open settings'
  settingsBtn.addEventListener('click', () => {
    remap.cancel()
    openSettings(root, () => handlers.change(s))
  })
  const restart = hudEl('button', 'ow-btn', btns, 'Restart')
  restart.type = 'button'
  restart.title = 'Restart duel'
  restart.addEventListener('click', handlers.restart)
  if (handlers.saloon) {
    const saloon = hudEl('button', 'ow-btn', btns, 'Quit')
    saloon.type = 'button'
    saloon.title = 'Back to the menu. Your run is saved.'
    saloon.addEventListener('click', handlers.saloon)
  }
  const list = hudEl('div', 'ow-menu-list', m)
  const row = hudEl('label', 'ow-toggle', list)
  const assist = hudEl('input', '', row)
  assist.type = 'checkbox'
  assist.checked = s.assist
  hudEl('span', 'ow-toggle-label', row, 'Assist')
  hudEl('span', 'ow-toggle-hint', row, '150 ms extra to react. Shown on your results.')
  assist.addEventListener('change', () => {
    s.assist = assist.checked
    handlers.change(s)
  })
  // a phone has no keys to remap
  const keys = hudEl('div', 'ow-keys desktop-only', m)
  hudEl('div', 'ow-keys-title', keys, 'Keys · click to remap')
  for (const [a, label] of KEY_ACTIONS) {
    const r = hudEl('div', 'ow-key-row', keys)
    hudEl('span', '', r, label)
    const b = hudEl('button', 'ow-key', r, s.keys[a].map(keyLabel).join(' / '))
    b.type = 'button'
    b.title = `Click to remap ${label} key`
    b.addEventListener('click', () => {
      remap.cancel()
      captureKey({
        button: b,
        action: a,
        settings: s,
        change: handlers.change,
        setCancel: remap.setCancel,
      })
    })
  }
  resume.focus()
}

function renderEndStats(e: HTMLElement, stats: EndScreenSpec['stats']): void {
  const s = hudEl('div', 'ow-end-stats', e)
  hudEl(
    'div',
    'ow-end-purse',
    s,
    stats.total >= stats.best && stats.total > 0 ? 'A new best purse' : `Best ${money(stats.best)}`,
  )
  hudEl(
    'div',
    '',
    s,
    `Average reaction: ${stats.avg === null ? '—' : `${Math.round(stats.avg)} ms`}`,
  )
  hudEl(
    'div',
    '',
    s,
    stats.cowardice === 1 ? 'Drew early: 1 time' : `Drew early: ${stats.cowardice} times`,
  )
  if (stats.assist) {
    hudEl('div', '', s, 'Assist mode was on (+150 ms).')
  }
  if (stats.legend) {
    hudEl('div', '', s, 'Legend mode: the original 2019 speeds.')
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
  const note = hudEl(
    'div',
    'ow-end-confirm',
    e,
    ranked
      ? 'Legend mode starts a new run. Submit this run to the leaderboard first, or start anyway.'
      : 'Legend mode starts a new run. The 2019 speeds are faster.',
  )
  const row = hudEl('div', 'ow-menu-btns ow-end-confirm-row', note)
  const yes = hudEl('button', 'ow-btn ow-btn-primary', row, 'Start Legend run')
  yes.type = 'button'
  yes.title = 'Start a new Legend mode run'
  yes.addEventListener('click', onLegend)
  if (ranked) {
    const submitFirst = hudEl('button', 'ow-btn', row, 'Submit first')
    submitFirst.type = 'button'
    submitFirst.title = 'Submit this run to the leaderboard first'
    submitFirst.addEventListener('click', onBoard)
  }
  const no = hudEl('button', 'ow-btn', row, 'Cancel')
  no.type = 'button'
  no.title = 'Keep viewing this ledger'
  no.addEventListener('click', () => note.remove())
}

export function renderEndScreen(
  e: HTMLElement,
  rows: readonly EndRow[],
  spec: EndScreenSpec,
): void {
  const { stats, onAgain, onLegend, onBoard } = spec
  e.innerHTML = ''
  e.classList.add('on')
  hudEl('h1', 'ow-end-line', e, 'Fastest hand in the West.')
  if (stats.cowardice >= 10) {
    hudEl('div', 'ow-end-title', e, 'The Yellowest Hand in the West')
  }
  // the ledger scrolls inside its paper under a sticky header, so the page never cuts it off
  const table = hudEl('table', 'ow-ledger', hudEl('div', 'ow-ledger-wrap', e))
  const head = hudEl('tr', '', hudEl('thead', '', table))
  for (const h of ['#', 'Outlaw', 'Best', 'Grade', 'Tries', 'Bounty']) {
    hudEl('th', '', head, h)
  }
  const body = hudEl('tbody', '', table)
  for (const [i, r] of rows.entries()) {
    const tr = hudEl('tr', '', body)
    hudEl('td', '', tr, String(i + 1))
    hudEl('td', '', tr, r.name)
    hudEl('td', '', tr, r.ms === null ? '—' : `${Math.round(r.ms)} ms`)
    hudEl('td', '', tr, r.grade)
    hudEl('td', '', tr, String(r.attempts))
    hudEl('td', '', tr, r.paid === null ? '—' : money(r.paid))
  }
  // the total sits under the scroll, so it stays in view without covering the last rows
  const foot = hudEl('div', 'ow-ledger-foot', e)
  hudEl('span', '', foot, 'Total earned')
  hudEl('b', '', foot, money(stats.total))
  renderEndStats(e, stats)
  const b = hudEl('div', 'ow-menu-btns', e)
  // ranked: banking the purse comes first; practice: another run
  const submit = hudEl(
    'button',
    stats.ranked ? 'ow-btn ow-btn-primary' : 'ow-btn',
    b,
    stats.ranked ? 'Submit to leaderboard' : 'Leaderboard',
  )
  submit.type = 'button'
  submit.title = stats.ranked ? 'Submit your run to the leaderboard' : 'View the leaderboard'
  submit.addEventListener('click', onBoard)
  const again = hudEl('button', stats.ranked ? 'ow-btn' : 'ow-btn ow-btn-primary', b, 'Play again')
  again.type = 'button'
  again.title = 'Start a new Gauntlet run'
  again.addEventListener('click', onAgain)
  if (stats.legendUnlocked) {
    const leg = hudEl('button', 'ow-btn', b, 'Legend mode')
    leg.type = 'button'
    leg.title = 'Start a Legend mode run at 2019 speeds'
    leg.addEventListener('click', () => confirmLegendRun(e, stats.ranked, onLegend, onBoard))
  }
  if (spec.onSaloon) {
    const saloon = hudEl('button', 'ow-btn', b, 'Back')
    saloon.type = 'button'
    saloon.title = 'Return to the saloon'
    saloon.addEventListener('click', spec.onSaloon)
  }
  ;(stats.ranked ? submit : again).focus()
}
