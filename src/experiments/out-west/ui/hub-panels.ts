/**
 * The saloon hub's poster strip, ledger list, licence gate and account sheet (`hub.ts`).
 */
import { getHostBridge } from '../../shared/host/bridge.ts'
import type { DuelStatsResponse } from '../contract/duel.ts'
import type { LedgerKind, MeResponse } from '../contract/economy.ts'
import { money } from '../data/economy.ts'
import { licenceCopy, licenceStatus } from '../data/licence.ts'
import { bountyForLevel, canPrestige, levelProgress, titleFor } from '../data/progression.ts'
import { fetchDuelSettings, fetchDuelStats, fetchLedger, saveDuelSettings } from '../net/api.ts'
import { currentPlayer } from '../net/auth.ts'
import { mountAccount } from './account.ts'
import { cog, type IconName, icon } from './icons.ts'
import { mountBlocks, mountNameChange } from './identity.ts'
import type { HubMetaUi } from './meta-hub.ts'
import { openSaloon, rideAgain } from './saloon.ts'
import { addBtn, button, el, listRow, panelSheet, setBar, signedMoney, toggleRow } from './sheet.ts'

const LEDGER_LABEL = new Map<LedgerKind | string, string>([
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
/** Your name on the plate, sized by its length so it always fits (see hub.css). */
function nameplate(strip: HTMLElement, name: string): void {
  el('div', 'ow-hub-name', strip, name).style.setProperty(
    '--ow-name-len',
    String(Math.max(1, [...name].length)),
  )
}
function statChip(
  parent: HTMLElement,
  c: { cls: string; ic: IconName; label: string; val: string; title: string },
): void {
  const span = el('span', c.cls, parent, { title: c.title, ariaLabel: `${c.label} ${c.val}` })
  span.append(icon(c.ic), el('small', '', null, c.label), c.val)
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
      addBtn(
        strip,
        'Sign in',
        { className: 'ow-btn ow-btn-primary ow-hub-signin', title: 'Sign in or create an account' },
        o.openAccount,
      )
    }
    return
  }
  const prog = levelProgress(me.xp)
  nameplate(strip, me.name)
  const stars = me.prestige > 0 ? ` · ${'★'.repeat(me.prestige)}` : ''
  el('div', 'ow-hub-meta', strip, {
    text: `Lv ${me.level} · ${me.title || titleFor(me.level)}${stars}`,
    ariaLabel: `Level ${me.level}${me.prestige > 0 ? `, ${me.prestige} prestige stars` : ''}`,
  })
  const xp = el('div', 'ow-xp', strip, {
    role: 'progressbar',
    ariaLabel: 'Experience',
    attrs: { 'aria-valuenow': prog.into, 'aria-valuemax': prog.next },
  })
  setBar(el('div', 'ow-xp-fill', xp), prog.next > 0 ? prog.into / prog.next : 1)
  const nums = el('div', 'ow-hub-nums', strip)
  statChip(nums, {
    cls: 'ow-hub-purse',
    ic: 'money',
    label: 'Purse',
    val: money(me.purse),
    title: 'Purse: your money, won in duels. Spend it at the Outfitter.',
  })
  statChip(nums, {
    cls: 'ow-hub-bounty',
    ic: 'bounty',
    label: 'Bounty',
    val: money(me.bounty || bountyForLevel(me.level)),
    title: 'Bounty: the reward for beating you. It grows with your level and win streak.',
  })
  if (canPrestige(me.level, me.prestige)) {
    addBtn(
      strip,
      'Prestige',
      {
        className: 'ow-btn ow-btn-primary ow-feat-prestige',
        title: 'Prestige to reset to level 1 with a star and higher bounty',
      },
      () => rideAgain(o.parent, me, o.onPrestige),
    )
  }
}
export interface LicenceGateOpts {
  parent: HTMLElement
  me: MeResponse | null
  title: string
  line: string
  onPlayRanked: () => void
}
export type LicensedMode = 'bounty' | 'frontier'
const WISH_KEY = 'out-west-after-licence'
const wishStore = () => {
  const b = getHostBridge()
  return b.kind === 'web' ? sessionStorage : b.storage
}
export function licenceWish(): LicensedMode | null {
  try {
    const v = wishStore().getItem(WISH_KEY)
    return v === 'bounty' || v === 'frontier' ? v : null
  } catch {
    return null
  }
}
export function setLicenceWish(m: LicensedMode | null): void {
  try {
    if (m) {
      wishStore().setItem(WISH_KEY, m)
    } else {
      wishStore().removeItem(WISH_KEY)
    }
  } catch {
    // private mode: the gate just shows again later
  }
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
  addBtn(row, 'Not now', { title: 'Close without playing ranked' }, () => s.close())
  const playBtn = addBtn(
    row,
    'Play ranked',
    { primary: true, title: 'Start a ranked Gauntlet run to earn your licence' },
    () => {
      s.close()
      onPlayRanked()
    },
  )
  playBtn.focus()
  return true
}
function recordLine(s: DuelStatsResponse): string {
  const streak = s.streak > 1 ? ` · ${s.streak}-win streak` : ''
  const best = s.bestStreak > 1 ? ` (best ${s.bestStreak})` : ''
  return `${s.wins} W · ${s.losses} L · ${s.draws} T${streak}${best} · Early draws: ${s.cowardice}`
}
function mountStanding(host: HTMLElement): void {
  if (!currentPlayer()) {
    return
  }
  const box = el('section', 'ow-standing', host)
  el('h3', 'ow-standing-h', box, 'Bounty Hunt')
  const rec = el('p', 'ow-hub-note', box, 'Loading…')
  fetchDuelStats()
    .then((r) => {
      rec.textContent = r.ok ? `Record ${recordLine(r.value)}` : 'No duels yet.'
    })
    .catch(() => undefined)
  const input = toggleRow(box, {
    label: 'Let others duel my ghost',
    hint: 'When no one is online, players can duel a recording of you. You earn money when your ghost wins.',
    checked: true,
    disabled: true,
    labelCls: '',
    onChange: (on) => {
      input.disabled = true
      saveDuelSettings({ ghostOptOut: !on })
        .then((r) => {
          input.checked = r.ok ? !r.value.ghostOptOut : !on
          input.disabled = false
        })
        .catch(() => undefined)
    },
  })
  fetchDuelSettings()
    .then((r) => {
      if (r.ok) {
        input.checked = !r.value.ghostOptOut
        input.disabled = false
      }
    })
    .catch(() => undefined)
}
export function renderAccountSheet(
  body: HTMLElement,
  me: MeResponse | null,
  opts: { onClose: () => void; onPatch: (patch: Partial<MeResponse>) => void },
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
        listRow(list, [
          ['span', '', LEDGER_LABEL.get(row.kind) ?? row.kind],
          ['b', row.amount < 0 ? 'neg' : 'pos', row.amount ? signedMoney(row.amount) : ''],
          ['i', '', row.xp ? `+${row.xp} XP` : ''],
          ['time', '', new Date(row.createdAt).toLocaleDateString()],
        ])
      }
    })
    .catch(() => undefined)
}
export function hubTools(parent: HTMLElement, o: { account: () => void; settings: () => void }) {
  const row = el('div', 'ow-hub-tools', parent)
  for (const [label, art, run] of [
    ['Account', icon('bank'), o.account],
    ['Settings', cog(), o.settings],
  ] as const) {
    addBtn(row, '', { className: 'ow-hub-tool', ariaLabel: label, title: label }, run).append(art)
  }
  return row
}
export function openHubMore(opts: {
  parent: HTMLElement
  meta: HubMetaUi | null
  me: () => MeResponse | null
  onPatch: (patch: Partial<MeResponse>) => void
  onLedger: () => void
}): void {
  const s = panelSheet(opts.parent, { title: 'More', cls: 'ow-hub-more' })
  const list = el('div', 'ow-hub-more-list', s.body)
  const links: readonly { label: string; open: () => void }[] = [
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
  ]
  for (const l of links) {
    button(list, l.label, () => {
      s.close()
      l.open()
    }).title = `Open ${l.label}`
  }
}
