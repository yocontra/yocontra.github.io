/**
 * The account panel: sign in with a passkey, sign up with a gunslinger name, the signed-in plate,
 * add a passkey, sign out, and "Hang up your hat" (account deletion) with a typed confirmation
 * built into the panel. The hub mounts it with `mountAccount(host)`.
 */
import './account.css'
import type { PasskeyInfo, Player } from '../contract/auth.ts'
import { licenceCopy, licenceStatus } from '../data/licence.ts'
import { fetchMe } from '../net/api.ts'
import {
  type AuthResult,
  accountInfo,
  addPasskey,
  cancelPendingSignIn,
  currentPlayer,
  deleteAccount,
  onAuthChange,
  passkeysSupported,
  restoreSession,
  signIn,
  signOut,
  signUp,
} from '../net/auth.ts'
import { NAME_MAX, nameProblem, tidyName } from './identity.ts'
import { addBtn, el, listRow, swallow } from './sheet.ts'
export interface AccountPanelOptions {
  /** Shows a close button and handles Escape. */
  onClose?: () => void
  /**
   * The signed-in player's `gauntletClears`, when the host already has their profile (the hub
   * does). Without it the panel asks `/me` itself before it says whether they hold a licence.
   */
  gauntletClears?: number | null
}
export interface AccountPanel {
  dispose: () => void
}
type View = 'guest' | 'player' | 'confirm-delete'
type StatusKind = 'info' | 'error' | 'ok'
const NOT_ALNUM = /[^\p{L}\p{N}]/gu
const MARKS = /\p{M}/gu
const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const key = (name: string): string =>
  name.normalize('NFKD').replace(MARKS, '').toLowerCase().replace(NOT_ALNUM, '')
const TITLES: Record<View, string> = {
  guest: 'Sign in',
  player: 'Signed in',
  'confirm-delete': 'Delete account',
}
function fieldForm(parent: HTMLElement, label: string, props: Readonly<Record<string, unknown>>) {
  const form = el('form', 'ow-acct-form', parent, { props: { noValidate: true } })
  const input = el('input', 'ow-acct-input', el('label', 'ow-acct-label', form, label), {
    props,
  })
  return { form, input }
}
interface Ctx {
  r: HTMLElement
  draftName: string
  passkeys: PasskeyInfo[] | null
  clears: { accountId: string; value: number } | null
  clearsLoading: string | null
  disposed: boolean
  view: View
  status: { text: string; kind: StatusKind }
  setStatus: (text: string, kind?: StatusKind) => void
  show: (next: View, text?: string, kind?: StatusKind) => void
  render: () => void
  run: <T>(pending: string, task: () => Promise<AuthResult<T>>) => Promise<AuthResult<T>>
}
function fillLicence(ctx: Ctx, p: Player | null, kicker: HTMLElement, progress: HTMLElement): void {
  const paint = (n: number): void => {
    const copy = licenceCopy(licenceStatus(n))
    kicker.textContent = copy.kicker
    progress.textContent = copy.progress ?? ''
    progress.hidden = copy.progress === null
  }
  if (!p) {
    return
  }
  if (ctx.clears?.accountId === p.accountId) {
    paint(ctx.clears.value)
    return
  }
  if (ctx.clearsLoading === p.accountId) {
    return
  }
  ctx.clearsLoading = p.accountId
  void fetchMe().then((res) => {
    ctx.clearsLoading = null
    if (ctx.disposed || !res.ok || typeof res.value.gauntletClears !== 'number') {
      return
    }
    ctx.clears = { accountId: p.accountId, value: res.value.gauntletClears }
    if (kicker.isConnected) {
      paint(res.value.gauntletClears)
    } else if (ctx.view === 'player') {
      ctx.render()
    }
  })
}
function fillPasskeys(ctx: Ctx, list: HTMLElement, sub: HTMLElement): void {
  const paint = (keys: PasskeyInfo[]): void => {
    sub.textContent = keys.length === 1 ? '1 passkey' : `${keys.length} passkeys`
    list.replaceChildren()
    for (const [i, k] of keys.entries()) {
      listRow(list, [
        ['span', '', k.label ?? `Passkey ${i + 1}${k.backedUp ? ' · synced' : ''}`],
        [
          'span',
          '',
          k.lastUsedAt
            ? `used ${dateFmt.format(k.lastUsedAt)}`
            : `added ${dateFmt.format(k.createdAt)}`,
        ],
      ])
    }
  }
  if (ctx.passkeys) {
    paint(ctx.passkeys)
    return
  }
  void accountInfo().then((res) => {
    if (res.ok && !ctx.disposed) {
      ctx.passkeys = res.value.passkeys
      paint(res.value.passkeys)
    }
  })
}
function renderGuest(ctx: Ctx): void {
  const { r } = ctx
  if (!passkeysSupported()) {
    el(
      'p',
      'ow-acct-lede',
      r,
      'This browser can’t use passkeys. Online play is off, but Quick Draw works.',
    )
    return
  }
  el('p', 'ow-acct-lede', r, 'Use your face, fingerprint or device PIN. No password or email.')
  const si = addBtn(r, 'Sign in with a passkey', 'primary', () => {
    void ctx
      .run('Waiting for your passkey…', () => signIn())
      .then((res) => {
        ctx.view = res.ok ? 'player' : 'guest'
        ctx.render()
      })
  })
  si.title = 'Sign in with a passkey on this device'
  el('div', 'ow-acct-or', r, 'New here?')
  const { form, input } = fieldForm(r, 'Name', {
    name: 'username',
    autocomplete: 'username webauthn',
    maxLength: NAME_MAX * 2,
    placeholder: 'e.g. Calamity Jane',
    spellcheck: false,
    autocapitalize: 'words',
    enterKeyHint: 'go',
    value: ctx.draftName,
  })
  const hint = el('div', 'ow-acct-hint', form)
  const hintText = el('span', '', hint, "Letters, numbers, spaces, . _ ' -")
  const count = el('span', '', hint)
  const update = (): void => {
    ctx.draftName = input.value
    count.textContent = `${[...tidyName(input.value)].length}/${NAME_MAX}`
    const problem = input.value ? nameProblem(tidyName(input.value)) : null
    input.setAttribute('aria-invalid', problem ? 'true' : 'false')
    hintText.textContent = problem ?? "Letters, numbers, spaces, . _ ' -"
  }
  input.addEventListener('input', update)
  update()
  addBtn(form, 'Sign up', { type: 'submit', title: 'Create your account with a passkey' })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const name = tidyName(input.value)
    const problem = nameProblem(name)
    if (problem) {
      ctx.setStatus(problem, 'error')
      input.focus()
      return
    }
    void ctx
      .run(`Making a passkey for ${name}…`, () => signUp(name))
      .then((res) => {
        if (res.ok) {
          ctx.draftName = ''
          ctx.show('player', `Welcome, ${res.value.name}.`)
          return
        }
        ctx.render()
      })
  })
  el('p', 'ow-acct-note', r, 'Your name is public. Everyone sees it on posters and leaderboards.')
  // Offer saved passkeys in the name field's autofill, too.
  void signIn({ conditional: true }).then((res) => {
    if (res.ok && !ctx.disposed) {
      ctx.show('player', `Welcome back, ${res.value.name}.`)
    }
  })
}
function renderPlayer(ctx: Ctx): void {
  const { r } = ctx
  const p = currentPlayer()
  const plate = el('div', 'ow-acct-plate', r)
  // Never claim a licence we haven't checked: plain "Gunslinger" until the clears are known.
  const kicker = el('span', 'ow-acct-plate-kicker', plate, 'Gunslinger')
  el('span', 'ow-acct-plate-name', plate, p?.name ?? '…')
  const sub = el('span', 'ow-acct-plate-sub', plate, 'Signed in with a passkey')
  const progress = el('span', 'ow-acct-plate-licence', plate, { hidden: true })
  const list = el('ul', 'ow-acct-keys', r, { ariaLabel: 'Your passkeys' })
  fillLicence(ctx, p, kicker, progress)
  fillPasskeys(ctx, list, sub)
  const btns = el('div', 'ow-acct-btns', r)
  addBtn(btns, 'Add a passkey', null, async () => {
    const res = await ctx.run('Waiting for the new passkey…', () => addPasskey())
    if (res.ok) {
      ctx.passkeys = res.value
      ctx.status = { text: 'Passkey added. Sign in with either one.', kind: 'ok' }
    }
    ctx.render()
  })
  addBtn(btns, 'Sign out', null, async () => {
    await ctx.run('Signing out…', async () => {
      await signOut()
      return { ok: true, value: null }
    })
    ctx.show('guest', 'Signed out. Your passkey will sign you back in.')
  })
  const del = addBtn(r, 'Delete account', 'danger ghost', () =>
    ctx.show('confirm-delete', '', 'info'),
  )
  del.title = 'Permanently delete your account and progress'
}
function renderConfirm(ctx: Ctx): void {
  const { r } = ctx
  const name = currentPlayer()?.name ?? ''
  const warn = el('p', 'ow-acct-warn', r)
  el('b', '', warn, 'This can’t be undone. ')
  warn.append(
    `This deletes ${name}’s purse, kit, ghost, passkeys and history. Past duels stay, without your name. No one can take the name for 30 days.`,
  )
  const { form, input } = fieldForm(r, `Type ${name} to confirm`, {
    autocomplete: 'off',
    spellcheck: false,
    autocapitalize: 'off',
  })
  const btns = el('div', 'ow-acct-btns', form)
  const go = addBtn(btns, 'Delete forever', {
    kind: 'danger',
    type: 'submit',
    disabled: true,
    title: 'Type your name above to enable deletion',
  })
  const keep = addBtn(btns, 'Keep my account', null, () => ctx.show('player', '', 'info'))
  keep.title = 'Cancel and keep your account'
  input.addEventListener('input', () => {
    go.disabled = key(input.value) !== key(name) || key(name) === ''
    go.title = go.disabled
      ? 'Type your name above to enable deletion'
      : 'Permanently delete your account'
  })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!go.disabled) {
      void ctx
        .run('Confirm with your passkey…', () => deleteAccount())
        .then((res) => {
          if (res.ok) {
            ctx.show('guest', 'Account deleted.')
          } else {
            ctx.render()
          }
        })
    }
  })
  el('p', 'ow-acct-note', r, 'Your passkey will ask once more to confirm it’s you.')
  requestAnimationFrame(() => input.focus())
}
/** Renders the account panel into `host`. Call `dispose()` when the hub closes it. */
export function mountAccount(host: HTMLElement, opts: AccountPanelOptions = {}): AccountPanel {
  const r = el('section', 'ow-acct', host, { ariaLabel: 'Your account' })
  const known = currentPlayer()
  let busy = false as boolean
  const ctx: Ctx = {
    r,
    draftName: '',
    passkeys: null,
    clears:
      known && typeof opts.gauntletClears === 'number'
        ? { accountId: known.accountId, value: opts.gauntletClears }
        : null,
    clearsLoading: null,
    disposed: false,
    view: known ? 'player' : 'guest',
    status: { text: '', kind: 'info' },
    setStatus: (text, kind = 'info') => {
      ctx.status = { text, kind }
      const node = r.querySelector<HTMLElement>('.ow-acct-status')
      if (node) {
        node.textContent = text
        node.dataset.kind = kind
      }
    },
    show: (next, text = '', kind = 'ok') => {
      ctx.view = next
      if (next === 'guest') {
        ctx.passkeys = null
      }
      if (text || kind !== 'ok') {
        ctx.status = { text, kind }
      }
      ctx.render()
    },
    run: async (pending, task) => {
      busy = true
      r.setAttribute('aria-busy', 'true')
      for (const b of r.querySelectorAll<HTMLButtonElement>('button')) {
        b.disabled = true
        b.title = pending
      }
      ctx.setStatus(pending)
      const res = await task()
      busy = false
      r.removeAttribute('aria-busy')
      if (!ctx.disposed) {
        ctx.status = res.ok
          ? { text: '', kind: 'info' }
          : { text: res.cancelled ? '' : res.error, kind: 'error' }
      }
      return res
    },
    render: () => {
      r.replaceChildren()
      r.dataset.view = ctx.view
      const head = el('div', 'ow-acct-head', r)
      el('h2', 'ow-acct-title', head, TITLES[ctx.view])
      if (opts.onClose) {
        addBtn(
          head,
          '×',
          { className: 'ow-acct-close', ariaLabel: 'Close', title: 'Close account panel' },
          () => opts.onClose?.(),
        )
      }
      if (ctx.view === 'guest') {
        renderGuest(ctx)
      } else if (ctx.view === 'player') {
        renderPlayer(ctx)
      } else {
        renderConfirm(ctx)
      }
      el('p', 'ow-acct-status', r, {
        text: ctx.status.text,
        role: 'status',
        attrs: { 'aria-live': 'polite' },
        dataset: { kind: ctx.status.kind },
      })
    },
  }
  swallow(r, true)
  r.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      opts.onClose?.()
    }
  })
  const onPlayer = (p: Player | null): void => {
    if (ctx.disposed || busy) {
      return
    }
    let next: View = 'guest'
    if (p) {
      next = ctx.view === 'confirm-delete' ? 'confirm-delete' : 'player'
    }
    if (next !== ctx.view || next === 'player') {
      ctx.show(next, ctx.status.text, ctx.status.kind)
    }
  }
  const off = onAuthChange(onPlayer)
  ctx.render()
  void restoreSession().then(onPlayer)
  return {
    dispose: () => {
      ctx.disposed = true
      cancelPendingSignIn()
      off()
      r.remove()
    },
  }
}
