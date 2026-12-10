import { sendSignal, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import type {
  AccountInfo,
  AppAuthorizeRequest,
  PasskeyInfo,
  TicketPurpose,
} from '../contract/auth.ts'
import { isRecord } from '../contract/validate.ts'
import {
  type AuthenticationOptions,
  type AuthResult,
  api,
  ceremonyError,
  isAccountInfo,
  isOptions,
  politeError,
  type RegistrationOptions,
} from './auth-client.ts'

export interface AuthSessionAccess {
  getAccessToken: () => Promise<string | null>
  clearSession: () => void
}

/** A 30 s single-use WebSocket ticket for `purpose`. */
export async function fetchTicket(
  access: AuthSessionAccess,
  purpose: TicketPurpose,
): Promise<AuthResult<string>> {
  const bearer = await access.getAccessToken()
  if (!bearer) {
    return { ok: false, error: 'Sign in first.' }
  }
  const r = await api('/tickets', { bearer, body: JSON.stringify({ purpose }) })
  if (r.status === 201 && isRecord(r.body) && typeof r.body.ticket === 'string') {
    return { ok: true, value: r.body.ticket }
  }
  return { ok: false, error: politeError(r, 'Couldn’t get a connection ticket.') }
}

/** The account's details and passkeys. */
export async function fetchAccountInfo(
  access: AuthSessionAccess,
): Promise<AuthResult<AccountInfo>> {
  const bearer = await access.getAccessToken()
  if (!bearer) {
    return { ok: false, error: 'Sign in first.' }
  }
  const r = await api('/account', { method: 'GET', bearer })
  if (r.status === 200 && isAccountInfo(r.body)) {
    return { ok: true, value: r.body }
  }
  return { ok: false, error: politeError(r, 'Couldn’t load your account.') }
}

/** Asks the passkey to confirm it's really you (account deletion, removing a passkey). */
async function reauthProof(
  bearer: string,
): Promise<AuthResult<{ challengeId: string; response: unknown }>> {
  const r = await api('/auth/reauth/options', { bearer, body: '{}' })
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
export async function addAccountPasskey(
  access: AuthSessionAccess,
): Promise<AuthResult<PasskeyInfo[]>> {
  const bearer = await access.getAccessToken()
  if (!bearer) {
    return { ok: false, error: 'Sign in first.' }
  }
  let r = await api('/auth/passkeys/options', { bearer, body: '{}' })
  if (r.status === 403) {
    const proof = await reauthProof(bearer)
    if (!proof.ok) {
      return proof
    }
    r = await api('/auth/passkeys/options', {
      bearer,
      body: JSON.stringify({ proof: proof.value }),
    })
  }
  if (!isOptions(r.body)) {
    return { ok: false, error: politeError(r, 'Couldn’t start adding a passkey.') }
  }
  let response: unknown
  try {
    response = await startRegistration({
      optionsJSON: r.body.options as RegistrationOptions,
    })
  } catch (err) {
    return ceremonyError(err)
  }
  const done = await api('/auth/passkeys', {
    bearer,
    body: JSON.stringify({ challengeId: r.body.challengeId, response }),
  })
  if (done.status === 201 && isRecord(done.body) && Array.isArray(done.body.passkeys)) {
    return { ok: true, value: done.body.passkeys as PasskeyInfo[] }
  }
  return { ok: false, error: politeError(done, 'Couldn’t add that passkey.') }
}

/** Tells the passkey manager these credentials are gone, so they stop being offered. */
function forgetPasskeys(passkeys: readonly PasskeyInfo[], rpID: string): void {
  for (const p of passkeys) {
    void sendSignal({ signalName: 'unknownCredential', rpID, credentialID: p.id }).catch(
      () => undefined,
    )
  }
}

/**
 * Hard-deletes the account after a passkey confirmation: passkeys, sessions, wallet, inventory and
 * ghost. The name stays reserved for 30 days.
 */
export async function deleteAccountWithProof(access: AuthSessionAccess): Promise<AuthResult<null>> {
  const bearer = await access.getAccessToken()
  if (!bearer) {
    return { ok: false, error: 'Sign in first.' }
  }
  const info = await fetchAccountInfo(access)
  const proof = await reauthProof(bearer)
  if (!proof.ok) {
    return proof
  }
  const r = await api('/account', {
    method: 'DELETE',
    bearer,
    body: JSON.stringify({ proof: proof.value }),
  })
  if (r.status !== 200) {
    return { ok: false, error: politeError(r, 'Couldn’t delete the account.') }
  }
  if (info.ok) {
    forgetPasskeys(info.value.passkeys, location.hostname)
  }
  access.clearSession()
  return { ok: true, value: null }
}

/**
 * The app handoff page (`/out-west/auth/app?challenge&state&redirect_uri`): after the player
 * signs in here, mint a one-time code for the app and return to it.
 */
export async function authorizeAppHandoff(
  access: AuthSessionAccess,
  req: AppAuthorizeRequest,
): Promise<AuthResult<string>> {
  const bearer = await access.getAccessToken()
  if (!bearer) {
    return { ok: false, error: 'Sign in first.' }
  }
  const r = await api('/auth/app/authorize', { bearer, body: JSON.stringify(req) })
  if (r.status === 201 && isRecord(r.body) && typeof r.body.redirect === 'string') {
    return { ok: true, value: r.body.redirect }
  }
  return { ok: false, error: politeError(r, 'Couldn’t hand off to the app.') }
}
