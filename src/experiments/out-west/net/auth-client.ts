import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser'
import { getHostBridge } from '../../shared/host/bridge.ts'
import {
  type AccountInfo,
  type AuthSession,
  type CeremonyOptions,
  CLIENT_HEADER,
  type Player,
} from '../contract/auth.ts'
import { isRecord } from '../contract/validate.ts'
export type AuthResult<T = Player> =
  | { ok: true; value: T }
  | { ok: false; error: string; cancelled?: boolean }
export interface Session {
  accessToken: string
  expiresAt: number
  player: Player
}
export interface Reply {
  status: number
  body: unknown
}
const FALLBACK = import.meta.env.DEV ? 'http://localhost:8787' : 'https://api.contra.io'
const configured: unknown = import.meta.env.PUBLIC_API_URL
export const AUTH_API_URL = (
  typeof configured === 'string' && configured ? configured : FALLBACK
).replace(/\/+$/u, '')
const TIMEOUT_MS = 12_000
/** A hint (not a secret) that a refresh cookie probably exists, so guests skip a pointless 401. */
const HINT_KEY = 'ow-auth-hint'
export const isSession = (v: unknown): v is AuthSession =>
  isRecord(v) &&
  typeof v.accessToken === 'string' &&
  typeof v.expiresAt === 'number' &&
  isRecord(v.player) &&
  typeof v.player.accountId === 'string' &&
  typeof v.player.name === 'string'
export const isOptions = (v: unknown): v is CeremonyOptions =>
  isRecord(v) && typeof v.challengeId === 'string' && isRecord(v.options)
/** The account payload: a player, a creation time and the passkey list. */
export const isAccountInfo = (v: unknown): v is AccountInfo =>
  isRecord(v) &&
  isRecord(v.player) &&
  typeof v.player.accountId === 'string' &&
  typeof v.createdAt === 'number' &&
  Array.isArray(v.passkeys)
export function readHint(): Player | null {
  try {
    const raw = getHostBridge().storage.getItem(HINT_KEY)
    const v: unknown = raw ? JSON.parse(raw) : null
    return isRecord(v) && typeof v.accountId === 'string' && typeof v.name === 'string'
      ? { accountId: v.accountId, name: v.name }
      : null
  } catch {
    return null
  }
}
export function writeHint(p: Player | null): void {
  try {
    const storage = getHostBridge().storage
    if (p) {
      storage.setItem(HINT_KEY, JSON.stringify(p))
    } else {
      storage.removeItem(HINT_KEY)
    }
  } catch {
    // private mode: we'll just try a refresh on every boot
  }
}
export async function api(
  path: string,
  init: Omit<RequestInit, 'body'> & { bearer?: string; body?: unknown } = {},
): Promise<Reply> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  headers.set(CLIENT_HEADER, 'web')
  if (init.bearer) {
    headers.set('Authorization', `Bearer ${init.bearer}`)
  }
  let body: string | null = null
  if (init.body !== undefined) {
    body = typeof init.body === 'string' ? init.body : JSON.stringify(init.body)
  }
  try {
    const res = await fetch(`${AUTH_API_URL}${path}`, {
      method: 'POST',
      ...init,
      body,
      headers,
      credentials: 'include',
      signal: ctrl.signal,
    })
    return { status: res.status, body: await res.json().catch(() => null) }
  } catch {
    return { status: 0, body: null }
  } finally {
    clearTimeout(timer)
  }
}
export function politeError(r: Reply, fallback: string): string {
  if (r.status === 0) {
    return navigator.onLine === false
      ? 'You’re offline. Check your connection.'
      : 'Couldn’t connect. Check your connection and try again.'
  }
  if (r.status === 429) {
    return 'Too many tries. Wait a minute and try again.'
  }
  if (isRecord(r.body) && typeof r.body.error === 'string') {
    return r.body.error
  }
  return r.status >= 500 ? 'Server error. Try again in a few minutes.' : fallback
}
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
/** The server's 403 for "today's Turnstile check is still owed" (the cookie is left alone). */
export const wantsTurnstile = (r: Reply): boolean =>
  r.status === 403 && isRecord(r.body) && r.body.turnstile === 'required'
export function ceremonyError(err: unknown): AuthResult<never> {
  const name = err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return { ok: false, error: 'Passkey prompt closed.', cancelled: true }
  }
  if (name === 'InvalidStateError') {
    return { ok: false, error: 'That passkey is already registered here.' }
  }
  if (name === 'SecurityError') {
    return { ok: false, error: 'Passkeys aren’t allowed on this address.' }
  }
  return { ok: false, error: 'The passkey prompt failed. Try again.' }
}
export type RegistrationOptions = PublicKeyCredentialCreationOptionsJSON
export type AuthenticationOptions = PublicKeyCredentialRequestOptionsJSON
