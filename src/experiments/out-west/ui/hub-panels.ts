/**
 * The saloon hub's poster strip, ledger list, licence gate and account sheet (`hub.ts`).
 */
import type { LedgerKind, MeResponse } from '../contract/economy.ts'
import { money } from '../data/economy.ts'
import { licenceCopy, licenceStatus } from '../data/licence.ts'
import { bountyForLevel, canPrestige, levelProgress, titleFor } from '../data/progression.ts'
import { fetchLedger } from '../net/api.ts'
import { currentPlayer } from '../net/auth.ts'
import { mountAccount } from './account.ts'
import { openMore } from './hub-more.ts'
import { icon } from './icons.ts'
import { mountBlocks, mountNameChange } from './identity.ts'
import type { HubMetaUi } from './meta-hub.ts'
import { openSaloon, rideAgain } from './saloon.ts'
import { button, el, panelSheet, setBar, signedMoney } from './sheet.ts'
import { mountStanding } from './standing.ts'

const LEDGER_LABEL = new Map<LedgerKind, string>([
  ['start_grant', 'Starting money'],
  ['gauntlet_clear', 'Gauntlet bounty'],
  ['duel_win', 'Bounty Hunt win'],
  ['duel_loss', 'Bounty Hunt loss'],
  ['duel_draw', 'Standoff: tie'],
  ['duel_froze', 'Standoff: no one drew'],
  ['ghost_win', 'Ghost duel'],
  ['ghost_royalty', 'Ghost winnings'],
  ['ffa_kill_mint', 'Frontier kill'],
  ['ffa_deposit', 'Banked in Frontier'],
  ['ffa_strongbox', 'Strongbox'],
  ['ffa_commission', 'Bank fee'],
  ['store_purchase', 'Outfitter'],
  ['level_reward', 'Level reward'],
  ['admin_adjust', 'Adjustment'],
  ['dye_job', 'Dye job'],
  ['name_change', 'Name change'],
  ['house_round', 'Bought a round'],
  ['medal', 'Medal'],
  ['challenge', 'Challenge'],
  ['daily_outlaw', 'Daily Outlaw'],
  ['guest_migration', 'Guest purse'],
])

/** Kinds the server books that this contract version doesn't list yet (sinks). */
const SINK_LABEL = new Map<string, string>([
  ['dye_job', 'Dye job'],
  ['name_change', 'Name change'],
  ['house_round', 'Bought a round'],
])

/** Your name on the plate, sized by its length so it always fits (see hub.css). */
function nameplate(strip: HTMLElement, name: string): void {
  el('div', 'ow-hub-name', strip, name).style.setProperty(
    '--ow-name-len',
    String(Math.max(1, [...name].length)),
  )
}

export interface StripOpts {
  strip: HTMLElement
  parent: HTMLElement
  me: MeResponse | null
  signedIn: boolean
  guestLine: string | null
  openAccount: () => void
  onPrestige: (next: Partial<MeResponse>) => void
}

export function renderHubStrip(o: StripOpts): void {
  const { strip, me, signedIn } = o
  strip.replaceChildren()
  if (!me) {
    nameplate(strip, signedIn ? (currentPlayer()?.name ?? '') : 'Guest')
    // a guest's line only when it carries something (the guest purse); "Stranger" and the Sign
    // in button already say you're a guest
    const line = signedIn ? 'Couldn’t reach the server. Quick Draw still works.' : o.guestLine
    if (line) {
      el('div', 'ow-hub-meta', strip, line)
    }
    if (!signedIn) {
      const signIn = button(strip, 'Sign in', o.openAccount, true)
      signIn.classList.add('ow-hub-signin')
      signIn.title = 'Sign in or create an account'
    }
    return
  }
  const prog = levelProgress(me.xp)
  nameplate(strip, me.name)
  const stars = me.prestige > 0 ? ` · ${'★'.repeat(me.prestige)}` : ''
  el(
    'div',
    'ow-hub-meta',
    strip,
    `Lv ${me.level} · ${me.title || titleFor(me.level)}${stars}`,
  ).setAttribute(
    'aria-label',
    `Level ${me.level}${me.prestige > 0 ? `, ${me.prestige} prestige stars` : ''}`,
  )
  const xp = el('div', 'ow-xp', strip)
  xp.setAttribute('role', 'progressbar')
  xp.setAttribute('aria-label', 'Experience')
  xp.setAttribute('aria-valuenow', String(prog.into))
  xp.setAttribute('aria-valuemax', String(prog.next))
  setBar(el('div', 'ow-xp-fill', xp), prog.next > 0 ? prog.into / prog.next : 1)
  const nums = el('div', 'ow-hub-nums', strip)
  const purse = el('span', 'ow-hub-purse', nums)
  purse.setAttribute('aria-label', `Purse ${money(me.purse)}`)
  purse.title = 'Purse: your money, won in duels. Spend it at the Outfitter.'
  purse.append(icon('money'), el('small', '', null, 'Purse'), money(me.purse))
  const bounty = el('span', 'ow-hub-bounty', nums)
  const b = money(me.bounty || bountyForLevel(me.level))
  bounty.setAttribute('aria-label', `Bounty ${b}`)
  bounty.title = 'Bounty: the reward for beating you. It grows with your level and win streak.'
  bounty.append(icon('bounty'), el('small', '', null, 'Bounty'), b)
  if (canPrestige(me.level, me.prestige)) {
    const prestigeBtn = button(strip, 'Prestige', () => rideAgain(o.parent, me, o.onPrestige), true)
    prestigeBtn.classList.add('ow-feat-prestige')
    prestigeBtn.title = 'Prestige to reset to level 1 with a star and higher bounty'
  }
}

export interface LicenceGateOpts {
  parent: HTMLElement
  me: MeResponse | null
  title: string
  line: string
  onPlayRanked: () => void
}

/** Bounty Hunt and Frontier want the licence: say so, with the way to earn it, not a dead end. */
export function openLicenceGate(o: LicenceGateOpts): boolean {
  const { parent, me, title, line, onPlayRanked } = o
  if (!me || licenceStatus(me.gauntletClears).licensed) {
    return false
  }
  const s = panelSheet(parent, { title, cls: 'ow-feat-gate' })
  const copy = licenceCopy(licenceStatus(me.gauntletClears))
  el('p', 'ow-hub-note', s.body, line)
  el('p', 'ow-hub-note', s.body, copy.progress ?? copy.kicker)
  const row = el('div', 'ow-hub-row', s.body)
  button(row, 'Not now', () => s.close()).title = 'Close without playing ranked'
  const playBtn = button(
    row,
    'Play ranked',
    () => {
      s.close()
      onPlayRanked()
    },
    true,
  )
  playBtn.title = 'Start a ranked Gauntlet run to earn your licence'
  playBtn.focus()
  return true
}

export function renderAccountSheet(
  body: HTMLElement,
  me: MeResponse | null,
  opts: {
    onClose: () => void
    onPatch: (patch: Partial<MeResponse>) => void
  },
): { dispose: () => void } {
  const acct = mountAccount(body, {
    onClose: opts.onClose,
    gauntletClears: me?.gauntletClears ?? null,
  })
  mountStanding(body)
  if (me) {
    mountNameChange(body, me, opts.onPatch)
    mountBlocks(body)
  }
  return acct
}

export function renderLedgerSheet(body: HTMLElement): void {
  if (!currentPlayer()) {
    el('p', 'ow-hub-note', body, 'Sign in to see your money and XP history.')
    return
  }
  const note = el('p', 'ow-hub-note', body, 'Loading…')
  fetchLedger(15)
    .then((r) => {
      if (!r.ok) {
        note.textContent = r.error
        return
      }
      note.remove()
      const list = el('ul', 'ow-ledger-list', body)
      if (r.value.length === 0) {
        el('li', '', list, 'No entries yet.')
      }
      for (const row of r.value) {
        const li = el('li', '', list)
        const label = LEDGER_LABEL.get(row.kind) ?? SINK_LABEL.get(row.kind) ?? row.kind
        el('span', '', li, label)
        el('b', row.amount < 0 ? 'neg' : 'pos', li, row.amount ? signedMoney(row.amount) : '')
        el('i', '', li, row.xp ? `+${row.xp} XP` : '')
        el('time', '', li, new Date(row.createdAt).toLocaleDateString())
      }
    })
    .catch(() => undefined)
}

export function openHubMore(opts: {
  parent: HTMLElement
  meta: HubMetaUi | null
  me: () => MeResponse | null
  onPatch: (patch: Partial<MeResponse>) => void
  onLedger: () => void
}): void {
  openMore(opts.parent, [
    ...(opts.meta
      ? [
          { label: 'Gauntlet map', open: opts.meta.map },
          { label: 'Achievements', open: opts.meta.achievements },
        ]
      : []),
    {
      label: 'Chalkboard',
      open: () => openSaloon(opts.parent, { me: opts.me, changed: opts.onPatch }),
    },
    { label: 'Ledger', open: opts.onLedger },
  ])
}
