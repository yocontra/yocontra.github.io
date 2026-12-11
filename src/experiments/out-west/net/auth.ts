/**
 * Passkey accounts in the browser. The access token lives in memory only. The refresh token is an
 * HttpOnly cookie the page never sees, refreshed silently with `credentials: 'include'`. Inside the
 * Expo app, tokens come from the native bridge instead.
 *
 * Every call resolves to a typed result and never throws. Cancelling a passkey prompt comes back as
 * `{ ok: false, cancelled: true }`, so the UI can stay quiet.
 */
import {
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
  sendSignal,
  startAuthentication,
  startRegistration,
  WebAuthnAbortService,
} from '@simplewebauthn/browser'
import type {
  AccountInfo,
  AppAuthorizeRequest,
  PasskeyInfo,
  Player,
  RefreshRequest,
} from '../contract/auth.ts'
import { isRecord } from '../contract/validate.ts'
import { platform, provideWebTokens } from '../platform/bridge.ts'
import {
  AUTH_API_URL,
  type AuthenticationOptions,
  type AuthResult,
  api,
  ceremonyError,
  isAccountInfo,
  isOptions,
  isSession,
  politeError,
  type RegistrationOptions,
  readHint,
  type Session,
  sleep,
  wantsTurnstile,
  writeHint,
} from './auth-client.ts'
import { pageTurnstile } from './turnstile.ts'

export type { Player } from '../contract/auth.ts'
export type { AuthResult } from './auth-client.ts'
/** The API origin (`PUBLIC_API_URL`, else localhost:8787 in dev, api.contra.io in prod). */
export const API_URL = AUTH_API_URL
/** Refresh this long before the access token expires. */
const EARLY_REFRESH_MS = 60_000
const RACE_RETRIES = 2
const RACE_DELAY_MS = 250
const CHANNEL = 'ow-auth'
const LOCK = 'ow-auth-refresh'
let session: Session | null = null
let restored = false
let refreshing: Promise<Session | null> | null = null
let restoring: Promise<Player | null> | null = null
const listeners = new Set<(p: Player | null) => void>()
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
function setSession(next: Session | null, broadcast = true): void {
  const before = session?.player.accountId ?? null
  const beforeName = session?.player.name ?? null
  session = next
  writeHint(next?.player ?? null)
  const after = next?.player.accountId ?? null
  if (before === after && beforeName === (next?.player.name ?? null)) {
    return
  }
  if (broadcast) {
    channel?.postMessage(next ? { type: 'signin', accountId: after } : { type: 'signout' })
  }
  for (const cb of listeners) {
    try {
      cb(next?.player ?? null)
    } catch (err) {
      console.error('auth listener failed', err)
    }
  }
}
// Another tab signed in or out: follow it. Its access token stays there; ours refreshes from the
// shared cookie on demand.
//
// A tab that follows a sign-in never re-announces it. It used to: tab B heard A's `signin`, dropped
// its session, refreshed and broadcast `signin` again (its session had gone from null to a player),
// which made A do the same, forever. Every open tab (say the game plus an `/auth/app` handoff tab)
// rotated the refresh token in a loop, burned the refresh rate limit, and left a refresh in flight
// almost all the time, so any reload was likely to drop a rotated cookie. Now the same account is
// ignored outright, and a different one is followed without a broadcast.
channel?.addEventListener('message', (e: MessageEvent<unknown>) => {
  const data = isRecord(e.data) ? e.data : null
  if (data?.type === 'signout') {
    setSession(null, false)
  } else if (data?.type === 'signin') {
    if (session && session.player.accountId === data.accountId) {
      return
    }
    session = null
    void refresh(false)
  }
})
async function refreshWith(
  body: RefreshRequest,
  attempt = 0,
): Promise<Session | null | 'turnstile'> {
  const r = await api('/auth/refresh', { body })
  if (r.status === 200 && isSession(r.body)) {
    const { accessToken, expiresAt, player } = r.body
    return { accessToken, expiresAt, player }
  }
  if (r.status === 409) {
    // another tab rotated the cookie a moment ago; the jar has the new one now
    await sleep(RACE_DELAY_MS * (attempt + 1))
    return attempt < RACE_RETRIES ? refreshWith(body, attempt + 1) : null
  }
  if (wantsTurnstile(r)) {
    return 'turnstile'
  }
  if (r.status === 401) {
    setSession(null)
  }
  // offline or a 5xx: keep whoever we think is signed in, just no token right now
  return null
}
async function refreshOnce(): Promise<Session | null> {
  const first = await refreshWith({})
  if (first !== 'turnstile') {
    return first
  }
  // The first refresh of the UTC day (§8): one token from the invisible widget, then one retry.
  // No token (script blocked, timed out) keeps whoever is signed in, just without an access token.
  const token = await pageTurnstile().take()
  if (!token) {
    return null
  }
  const second = await refreshWith({ turnstileToken: token })
  return second === 'turnstile' ? null : second
}
/**
 * Silent refresh, single-flight within the tab and serialised across tabs with a Web Lock.
 * `announce` is false when following another tab, which has already told everyone.
 */
function refresh(announce = true): Promise<Session | null> {
  refreshing ??= (async () => {
    try {
      const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
      const fresh = locks ? await locks.request(LOCK, refreshOnce) : await refreshOnce()
      if (fresh) {
        setSession(fresh, announce)
      }
      return fresh
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}
/** A valid access token, refreshed silently when needed; null when signed out or offline. */
export async function getAccessToken(): Promise<string | null> {
  if (platform.kind !== 'web') {
    return await platform.tokens.getAccessToken()
  }
  if (session && session.expiresAt - Date.now() > EARLY_REFRESH_MS) {
    return session.accessToken
  }
  return session || readHint() ? ((await refresh())?.accessToken ?? null) : null
}
provideWebTokens({ getAccessToken })
/** The signed-in player, or null. Before `restoreSession` resolves, this is the cached hint. */
export function currentPlayer(): Player | null {
  return session?.player ?? (restored ? null : readHint())
}
/** Subscribes to sign-in, sign-out and name changes. Returns an unsubscribe. Not called immediately. */
export function onAuthChange(cb: (p: Player | null) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
/** Call once at boot: restores the session from the refresh cookie, if there is one. */
export function restoreSession(): Promise<Player | null> {
  restoring ??= (async () => {
    if (!session && readHint()) {
      await refresh()
    }
    restored = true
    return session?.player ?? null
  })()
  return restoring.then(() => session?.player ?? null)
}
/** True when this browser can do passkeys at all. */
export const passkeysSupported = (): boolean => browserSupportsWebAuthn()
async function ceremony(
  kind: 'register' | 'login',
  body: unknown,
  startErr: string,
  run: (opts: unknown) => Promise<unknown>,
): Promise<AuthResult> {
  const r = await api(`/auth/${kind}/options`, { body })
  if (!isOptions(r.body)) {
    return { ok: false, error: politeError(r, startErr) }
  }
  let response: unknown
  try {
    response = await run(r.body.options)
  } catch (err) {
    return ceremonyError(err)
  }
  const v = await api(`/auth/${kind}/verify`, {
    body: { challengeId: r.body.challengeId, response },
  })
  if (!(v.status >= 200 && v.status < 300 && isSession(v.body))) {
    return { ok: false, error: politeError(v, 'That didn’t work. Try again.') }
  }
  setSession({
    accessToken: v.body.accessToken,
    expiresAt: v.body.expiresAt,
    player: v.body.player,
  })
  restored = true
  return { ok: true, value: v.body.player }
}
/** Creates an account named `name` with a new passkey. */
export async function signUp(name: string): Promise<AuthResult> {
  if (!passkeysSupported()) {
    return { ok: false, error: 'This browser can’t make passkeys.' }
  }
  const turnstileToken = await pageTurnstile().take()
  if (!turnstileToken) {
    return { ok: false, error: 'Couldn’t check you’re human. Reload and try again.' }
  }
  return await ceremony(
    'register',
    { name, turnstileToken },
    'Couldn’t start sign-up.',
    (options) => startRegistration({ optionsJSON: options as RegistrationOptions }),
  )
}
/**
 * Signs in with a saved passkey. With `conditional`, waits quietly for the user to pick a passkey
 * from autofill on an `<input autocomplete="username webauthn">` (resolves cancelled if aborted).
 */
export async function signIn(opts: { conditional?: boolean } = {}): Promise<AuthResult> {
  if (!passkeysSupported()) {
    return { ok: false, error: 'This browser can’t use passkeys.' }
  }
  if (opts.conditional && !(await browserSupportsWebAuthnAutofill())) {
    return { ok: false, error: 'Autofill isn’t available here.', cancelled: true }
  }
  return await ceremony('login', {}, 'Couldn’t start sign-in.', (options) =>
    startAuthentication({
      optionsJSON: options as AuthenticationOptions,
      useBrowserAutofill: opts.conditional === true,
    }),
  )
}
/** Stops a pending conditional sign-in (e.g. when the panel closes). */
export function cancelPendingSignIn(): void {
  WebAuthnAbortService.cancelCeremony()
}
/** Signs out here and revokes this session on the server. */
export async function signOut(): Promise<void> {
  const bearer = session?.accessToken
  await api('/auth/logout', { body: {}, ...(bearer ? { bearer } : {}) })
  setSession(null)
}
/** Fetches the API with the bearer token, refreshing once on a 401. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = async (token: string | null): Promise<Response> => {
    const headers = new Headers(init.headers)
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    return await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' })
  }
  const first = await send(await getAccessToken())
  if (first.status !== 401 || !session) {
    return first
  }
  session = { ...session, expiresAt: 0 }
  return await send(await getAccessToken())
}
async function withBearer<T>(
  run: (bearer: string) => Promise<AuthResult<T>>,
): Promise<AuthResult<T>> {
  const bearer = await getAccessToken()
  return bearer ? run(bearer) : { ok: false, error: 'Sign in first.' }
}
/** The account's details and passkeys. */
export const accountInfo = (): Promise<AuthResult<AccountInfo>> =>
  withBearer(async (bearer) => {
    const r = await api('/account', { method: 'GET', bearer })
    return r.status === 200 && isAccountInfo(r.body)
      ? { ok: true, value: r.body }
      : { ok: false, error: politeError(r, 'Couldn’t load your account.') }
  })
/** Asks the passkey to confirm it's really you (account deletion, removing a passkey). */
async function reauthProof(
  bearer: string,
): Promise<AuthResult<{ challengeId: string; response: unknown }>> {
  const r = await api('/auth/reauth/options', { bearer, body: {} })
  if (!isOptions(r.body)) {
    return { ok: false, error: politeError(r, 'Couldn’t start the check.') }
  }
  try {
    const response = await startAuthentication({
      optionsJSON: r.body.options as AuthenticationOptions,
    })
    return { ok: true, value: { challengeId: r.body.challengeId, response } }
  } catch (err) {
    return ceremonyError(err)
  }
}
/** Adds another passkey (e.g. a second device). Confirms with an existing one if the session is old. */
export const addPasskey = (): Promise<AuthResult<PasskeyInfo[]>> =>
  withBearer(async (bearer) => {
    let r = await api('/auth/passkeys/options', { bearer, body: {} })
    if (r.status === 403) {
      const proof = await reauthProof(bearer)
      if (!proof.ok) {
        return proof
      }
      r = await api('/auth/passkeys/options', { bearer, body: { proof: proof.value } })
    }
    if (!isOptions(r.body)) {
      return { ok: false, error: politeError(r, 'Couldn’t start adding a passkey.') }
    }
    let response: unknown
    try {
      response = await startRegistration({ optionsJSON: r.body.options as RegistrationOptions })
    } catch (err) {
      return ceremonyError(err)
    }
    const done = await api('/auth/passkeys', {
      bearer,
      body: { challengeId: r.body.challengeId, response },
    })
    return done.status === 201 && isRecord(done.body) && Array.isArray(done.body.passkeys)
      ? { ok: true, value: done.body.passkeys as PasskeyInfo[] }
      : { ok: false, error: politeError(done, 'Couldn’t add that passkey.') }
  })
/**
 * Hard-deletes the account after a passkey confirmation: passkeys, sessions, wallet, inventory and
 * ghost. The name stays reserved for 30 days.
 */
export const deleteAccount = (): Promise<AuthResult<null>> =>
  withBearer(async (bearer) => {
    const info = await accountInfo()
    const proof = await reauthProof(bearer)
    if (!proof.ok) {
      return proof
    }
    const r = await api('/account', { method: 'DELETE', bearer, body: { proof: proof.value } })
    if (r.status !== 200) {
      return { ok: false, error: politeError(r, 'Couldn’t delete the account.') }
    }
    if (info.ok) {
      for (const p of info.value.passkeys) {
        void sendSignal({
          signalName: 'unknownCredential',
          rpID: location.hostname,
          credentialID: p.id,
        }).catch(() => undefined)
      }
    }
    setSession(null)
    return { ok: true, value: null }
  })
/**
 * The app handoff page (`/out-west/auth/app?challenge&state&redirect_uri`): after the player
 * signs in here, mint a one-time code for the app and return to it.
 */
export const handoffToApp = (req: AppAuthorizeRequest): Promise<AuthResult<string>> =>
  withBearer(async (bearer) => {
    const r = await api('/auth/app/authorize', { bearer, body: req })
    return r.status === 201 && isRecord(r.body) && typeof r.body.redirect === 'string'
      ? { ok: true, value: r.body.redirect }
      : { ok: false, error: politeError(r, 'Couldn’t hand off to the app.') }
  })
