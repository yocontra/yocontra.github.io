/**
 * The hub's HTTP calls: profile, ledger, store, loadout and the queue ticket. Built on
 * `apiFetch` (Bearer auth, one silent refresh on 401, `PUBLIC_API_URL` base). Every call resolves
 * to a typed result and never throws.
 */
import type { DuelSettings, DuelStatsResponse, QueueTicketResponse } from '../contract/duel.ts'
import type {
  BuyResponse,
  LedgerRow,
  LoadoutResponse,
  MeResponse,
  StoreResponse,
} from '../contract/economy.ts'
import { isRecord } from '../contract/validate.ts'
import type { ItemId, Loadout } from '../data/catalog.ts'
import { apiFetch } from './auth.ts'
import type { Result } from './leaderboard.ts'

const TIMEOUT_MS = 8000
export type ApiReply<T> = Result<T> & { status?: number }
function errorOf(body: unknown, status: number): string {
  if (isRecord(body) && typeof body.error === 'string') {
    return body.error
  }
  if (status === 401) {
    return 'Sign in first.'
  }
  if (status === 429) {
    return 'Too many requests. Wait a moment and try again.'
  }
  return 'Something went wrong. Try again.'
}
export async function apiReply<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
  check: (v: unknown) => v is T = (v): v is T => v !== undefined,
): Promise<ApiReply<T>> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    const res = await apiFetch(path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: init.body === undefined ? {} : { 'content-type': 'application/json' },
      body: init.body === undefined ? null : JSON.stringify(init.body),
      signal: ctl.signal,
    })
    const body: unknown = await res.json().catch(() => null)
    if (!res.ok) {
      return { ok: false, status: res.status, error: errorOf(body, res.status) }
    }
    return check(body)
      ? { ok: true, value: body }
      : { ok: false, status: 0, error: 'Something went wrong. Try again.' }
  } catch {
    return { ok: false, status: 0, error: 'Couldn’t connect. Check your connection and try again.' }
  } finally {
    clearTimeout(timer)
  }
}
/** JSON in, JSON out, with a timeout. `check` shapes the body; a failed check is an error. */
export const apiJson = <T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
  check: (v: unknown) => v is T = (v): v is T => v !== undefined,
): Promise<Result<T>> => apiReply(path, init, check)
export function parseKnownJson<T>(raw: unknown, known: ReadonlySet<string>): T | null {
  if (typeof raw !== 'string') {
    return null
  }
  try {
    const v: unknown = JSON.parse(raw)
    return isRecord(v) && typeof v.type === 'string' && known.has(v.type) ? (v as T) : null
  } catch {
    return null
  }
}
export const fetchMe = (): Promise<Result<MeResponse>> =>
  apiJson(
    '/me',
    {},
    (v): v is MeResponse =>
      isRecord(v) &&
      typeof v.name === 'string' &&
      typeof v.purse === 'number' &&
      typeof v.xp === 'number' &&
      typeof v.level === 'number' &&
      isRecord(v.loadout) &&
      Array.isArray(v.owned),
  )
export async function fetchLedger(limit = 12): Promise<Result<LedgerRow[]>> {
  const r = await apiJson(`/me/ledger?limit=${limit}`, {}, isRecord)
  if (!r.ok) {
    return r
  }
  return Array.isArray(r.value.entries)
    ? { ok: true, value: r.value.entries as LedgerRow[] }
    : { ok: false, error: 'Couldn’t load your ledger. Try again.' }
}
export const fetchStore = (): Promise<Result<StoreResponse>> =>
  apiJson(
    '/store',
    {},
    (v): v is StoreResponse => isRecord(v) && Array.isArray(v.owned) && Array.isArray(v.items),
  )
export const buyItem = (itemId: ItemId): Promise<Result<BuyResponse>> =>
  apiJson(
    '/store/buy',
    { body: { itemId } },
    (v): v is BuyResponse => isRecord(v) && v.ok === true && Array.isArray(v.owned),
  )
export const saveLoadout = (loadout: Loadout): Promise<Result<LoadoutResponse>> =>
  apiJson(
    '/me/loadout',
    { method: 'PUT', body: { loadout } },
    (v): v is LoadoutResponse => isRecord(v) && isRecord(v.loadout),
  )
export const queueTicket = (turnstileToken: string): Promise<Result<QueueTicketResponse>> =>
  apiJson(
    '/queue/ticket',
    { body: { turnstileToken } },
    (v): v is QueueTicketResponse => isRecord(v) && typeof v.wsUrl === 'string',
  )
const isDuelSettings = (v: unknown): v is DuelSettings =>
  isRecord(v) && typeof v.ghostOptOut === 'boolean'
export const fetchDuelSettings = (): Promise<Result<DuelSettings>> =>
  apiJson('/duel/settings', {}, isDuelSettings)
export const saveDuelSettings = (s: DuelSettings): Promise<Result<DuelSettings>> =>
  apiJson('/duel/settings', { method: 'PUT', body: s }, isDuelSettings)
export const fetchDuelStats = (): Promise<Result<DuelStatsResponse>> =>
  apiJson(
    '/duel/stats',
    {},
    (v): v is DuelStatsResponse => isRecord(v) && typeof v.wins === 'number',
  )
/** Whether Frontier takes new riders this month (`GET /town/lobbies` → `{ open }`). */
export async function fetchTownOpen(): Promise<Result<boolean>> {
  const r = await apiJson(
    '/town/lobbies',
    {},
    (v): v is { open: boolean } => isRecord(v) && typeof v.open === 'boolean',
  )
  return r.ok ? { ok: true, value: r.value.open } : r
}
