/**
 * The meta-game's HTTP calls (`contract/meta.ts`): progress, the guest purse migration, hat-shot
 * claims, Legend cosmetics and the Daily Outlaw. Every call resolves (never throws) with the HTTP
 * status, so callers can tell "already done" (409) from "try later". Old servers answer 404:
 * the meta-game then runs on the device alone.
 */
import type {
  ClaimResponse,
  DailyBoardResponse,
  DailyResponse,
  MigrateResponse,
  ProgressResponse,
} from '../contract/meta.ts'
import type { RankedSessionResponse } from '../contract/ranked.ts'
import { isRecord } from '../contract/validate.ts'
import type { GuestClaim } from '../data/medals.ts'
import { type ApiReply, apiReply } from './api.ts'
export type Reply<T> = ApiReply<T>
const call = <T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
  check: (v: unknown) => v is T = isRecord as (v: unknown) => v is T,
): Promise<Reply<T>> => apiReply(path, init, check)
export const fetchProgress = (): Promise<Reply<ProgressResponse>> =>
  call('/progress', {}, (v): v is ProgressResponse => isRecord(v) && Array.isArray(v.marks))
export const migrateGuest = (claim: GuestClaim): Promise<Reply<MigrateResponse>> =>
  call(
    '/progress/migrate',
    { body: { claim } },
    (v): v is MigrateResponse => isRecord(v) && typeof v.xp === 'number',
  )
export const claimChallenge = (challengeId: string, runId: string): Promise<Reply<ClaimResponse>> =>
  call('/progress/claim', { body: { challengeId, runId } })
export const claimLegend = (beaten: number): Promise<Reply<ProgressResponse>> =>
  call('/progress/legend', { body: { beaten } })
export const fetchDaily = (): Promise<Reply<DailyResponse>> =>
  call('/daily', {}, (v): v is DailyResponse => isRecord(v) && isRecord(v.spec))
export const fetchDailyBoard = (day?: string): Promise<Reply<DailyBoardResponse>> =>
  call(
    day ? `/daily/board?day=${encodeURIComponent(day)}` : '/daily/board',
    {},
    (v): v is DailyBoardResponse => isRecord(v) && Array.isArray(v.rows),
  )
/**
 * A Daily Outlaw ticket. A guest sends no token (a guest's try posts nothing). Signed in, the token
 * makes the try the account's; `unposted` plays it as a guest's when the device can't be verified.
 * A refused check answers 403 with `reason: 'turnstile'` ({@link isVerifyRefusal}).
 */
export const issueDaily = (
  turnstileToken: string | null,
  unposted = false,
): Promise<Reply<RankedSessionResponse>> =>
  call(
    '/daily/sessions',
    { body: unposted ? { unposted: true } : { turnstileToken: turnstileToken ?? '' } },
    (v): v is RankedSessionResponse => isRecord(v) && typeof v.wsUrl === 'string',
  )
/** The server couldn't verify this device (Turnstile), so the try can't be posted. */
export const isVerifyRefusal = (r: Reply<unknown>): boolean => !r.ok && r.status === 403
