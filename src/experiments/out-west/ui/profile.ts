/**
 * A player's public wanted poster (`GET /players/:name`): their poster, kit, Bounty Hunt and
 * Frontier records and Most Wanted months, with Report and Block (spec §11.4: on every poster).
 * Opened from the Most Wanted board, the Bounty Hunt results sheet and Frontier's riders list and
 * death card. Blocking is private; a blocked player is never matched with you and never shown.
 */
import {
  type PlayerPoster,
  REPORT_LABELS,
  REPORT_REASONS,
  type ReportReason,
} from '../contract/social.ts'
import { money } from '../data/economy.ts'
import { monthName } from '../data/sinks.ts'
import { currentPlayer } from '../net/auth.ts'
import { block, fetchPoster, report, setBlocked, unblock } from '../net/social.ts'
import {
  addBtn,
  button,
  el,
  listRow,
  panelSheet,
  radioGroup,
  statusLine,
  toggleRow,
  withBusy,
} from './sheet.ts'
import { posterEl } from './wanted.ts'
export interface ProfileOpts {
  /** The match or lobby the report is about, if any. */
  context?: string
  /** Called after a block or unblock (lists that hide blocked players refresh). */
  onBlockChange?: (name: string, blocked: boolean) => void
}
const joined = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
function recordLines(body: HTMLElement, p: PlayerPoster): void {
  const list = el('ul', 'ow-ledger-list ow-feat-record', body)
  const d = p.duel
  const f = p.frontier
  const entries: [string, string][] = [
    ['Bounty Hunt', `${d.wins} W · ${d.losses} L · ${d.draws} T`],
    ['Best streak', d.bestStreak > 0 ? `${d.bestStreak} wins` : '—'],
    ['Early draws', String(d.cowardice)],
    ['Frontier', `${f.kills} kills · ${f.deaths} deaths`],
    ['Banked in Frontier', money(f.banked)],
    ...p.mostWanted.map((w): [string, string] => [
      `Most Wanted, ${monthName(w.month)}`,
      `#${w.rank}`,
    ]),
    ['Joined', joined.format(new Date(p.joinedAt))],
  ]
  for (const [k, v] of entries) {
    listRow(list, [
      ['span', '', k],
      ['b', '', v],
    ])
  }
}
/** The report form: a reason, an optional block, then one POST. */
export function reportSheet(root: HTMLElement, name: string, o: ProfileOpts = {}): void {
  const sheet = panelSheet(root, { title: `Report ${name}` })
  el('p', 'ow-hub-note', sheet.body, 'They won’t see your report. What’s wrong?')
  let reason: ReportReason | null = null
  const { sync } = radioGroup(sheet.body, {
    cls: 'ow-hub-choices',
    itemCls: 'ow-choice',
    activeCls: 'primary',
    current: null,
    items: REPORT_REASONS.map((id) => ({
      id,
      label: REPORT_LABELS[id],
      title: `Select reason: ${REPORT_LABELS[id]}`,
    })),
    onPick: (r) => {
      reason = r
      sync(r)
      send.disabled = false
      send.title = 'Submit report'
    },
  })
  let doBlock = true
  toggleRow(sheet.body, {
    label: 'Also block them',
    hint: 'You’ll never be matched with them or see them again.',
    checked: true,
    onChange: (on) => {
      doBlock = on
    },
  })
  const say = statusLine(sheet.body)
  const row = el('div', 'ow-hub-row', sheet.body)
  addBtn(row, 'Cancel', { title: 'Cancel report' }, () => sheet.close())
  const send = addBtn(
    row,
    'Send report',
    { primary: true, disabled: true, title: 'Select a reason above before sending' },
    () => {
      if (!reason) {
        return
      }
      void withBusy(send, 'Sending report…', async () => {
        say('Sending…')
        const r = await report({
          name,
          reason: reason as ReportReason,
          block: doBlock,
          ...(o.context ? { context: o.context } : {}),
        })
        if (!r.ok) {
          say(r.error, 'error')
          return
        }
        if (r.value.blocked) {
          setBlocked(null)
          o.onBlockChange?.(name, true)
        }
        say(r.value.blocked ? 'Reported and blocked. Thank you.' : 'Reported. Thank you.', 'ok')
        setTimeout(() => sheet.close(), 1200)
      }).catch(() => undefined)
    },
  )
}
function actions(root: HTMLElement, body: HTMLElement, p: PlayerPoster, o: ProfileOpts): void {
  if (!currentPlayer()) {
    el('p', 'ow-hub-note', body, 'Sign in with a passkey to report or block.')
    return
  }
  if (p.blockedByYou === null) {
    // it's you
    return
  }
  const say = statusLine(body)
  const row = el('div', 'ow-hub-row ow-feat-actions', body)
  let blocked = p.blockedByYou
  const label = () => (blocked ? 'Unblock' : 'Block')
  const tip = () => (blocked ? `Unblock ${p.name}` : `Block ${p.name}`)
  const toggle = button(row, label(), () => {
    void withBusy(toggle, blocked ? 'Unblocking…' : 'Blocking…', async () => {
      const r = await (blocked ? unblock(p.name) : block(p.name))
      if (!r.ok) {
        say(r.error, 'error')
        return
      }
      blocked = !blocked
      setBlocked(r.value.blocked)
      toggle.textContent = label()
      say(blocked ? `${p.name} is blocked.` : `${p.name} is unblocked.`, 'ok')
      o.onBlockChange?.(p.name, blocked)
    })
      .then(() => {
        toggle.title = tip()
      })
      .catch(() => undefined)
  })
  toggle.title = tip()
  addBtn(row, 'Report…', { kind: 'danger', title: `Report ${p.name}` }, () =>
    reportSheet(root, p.name, o),
  )
}
/** Open `name`'s public poster over `root`. */
export function openProfile(root: HTMLElement, name: string, o: ProfileOpts = {}): void {
  const sheet = panelSheet(root, { title: 'Wanted poster', cls: 'ow-feat-profile' })
  const say = statusLine(sheet.body)
  say('Loading…')
  fetchPoster(name)
    .then((r) => {
      if (!r.ok) {
        say(r.error, 'error')
        return
      }
      say('')
      const p = r.value
      const card = posterEl(
        {
          kind: 'human',
          name: p.name,
          level: p.level,
          prestige: p.prestige,
          bounty: p.bounty,
          streak: p.duel.streak,
          cowardice: p.duel.cowardice,
          loadout: p.loadout,
        },
        'them',
      )
      card.classList.add('ow-feat-poster')
      const stars = p.prestige > 0 ? ` · ${'★'.repeat(p.prestige)}` : ''
      sheet.body.append(card)
      el(
        'p',
        'ow-hub-note ow-feat-title',
        sheet.body,
        `${p.title}${stars}${p.licensed ? '' : ' · unlicensed'}`,
      )
      recordLines(sheet.body, p)
      actions(root, sheet.body, p, o)
    })
    .catch(() => undefined)
}
