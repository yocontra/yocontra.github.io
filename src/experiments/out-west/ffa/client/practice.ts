import { MAX_FRONTIER_BOTS, MAX_PLAYERS } from '../sim/constants.ts'
import { readStorage, writeStorage } from './settings.ts'

const KEY = 'ow.frontier.record.v1'
export const PRACTICE_PURSE_CAP = 25_000
export interface FrontierRecord {
  rounds: number
  kills: number
  deaths: number
  bestBanked: number
  bestKills: number
  firstBank: boolean
  purse: number
}
const count = (v: unknown, cap = Number.MAX_SAFE_INTEGER): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(cap, Math.max(0, Math.floor(v))) : 0
export const practiceBots = (requested = MAX_FRONTIER_BOTS, stress = false): number =>
  count(requested, stress ? MAX_PLAYERS - 1 : MAX_FRONTIER_BOTS)
export function loadRecord(): FrontierRecord {
  const o = readStorage(KEY)
  return {
    rounds: count(o.rounds),
    kills: count(o.kills),
    deaths: count(o.deaths),
    bestBanked: count(o.bestBanked),
    bestKills: count(o.bestKills),
    firstBank: o.firstBank === true,
    purse: count(o.purse, PRACTICE_PURSE_CAP),
  }
}
export function patchRecord(patch: Partial<FrontierRecord>): FrontierRecord {
  const r = { ...loadRecord(), ...patch }
  writeStorage(KEY, { ...r, purse: Math.min(PRACTICE_PURSE_CAP, r.purse) })
  return r
}
export function practiceOptions(r: FrontierRecord = loadRecord()): { rounds: number; kd: number } {
  const kd = r.kills + r.deaths < 10 ? 1 : r.kills / Math.max(1, r.deaths)
  return { rounds: r.rounds, kd }
}
