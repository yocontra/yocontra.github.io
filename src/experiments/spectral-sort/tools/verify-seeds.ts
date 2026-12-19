// Deterministic verification of Daily Séance and Weekly Haunt queue generation
// (TS mirror of the AnimaScript generators in game/sim.as) against the human solver.
// Run: bun tools/verify-seeds.ts

// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file verifier mirror + solver
// biome-ignore-all lint/suspicious/noConsole: CLI tool prints its report
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// ---- Sim constants mirrored from game/sim.as
const LEAD_START = 0.24
const GAP_NORMAL = 0.17
const GAP_VEILED = 0.24
const GAP_CURSED = 0.28
const RAMP = 0.25
const SLOW_FACTOR = 0.55
const SLOW_TIME = 1.35
const START_DELAY = 0.85

// ---- Human constraints for the solver
const REACTION = 0.16
const CADENCE = 0.21
const MIN_MARGIN = 0.35
const TAP_TRIGGER = 1.05
const SIM_DT = 1 / 240

const KIND_NORMAL = 0
const KIND_VEILED = 1
const KIND_WILDCARD = 2
const KIND_CURSED = 3

const PM_MOD = 2_147_483_647
const PM_MUL = 48_271

export const DAILY_SPEED = 0.104
export const DAILY_ORBS_PER_LANE = 12
export const DAILY_COLORS = 4
export const DAILY_VEILED = 3
export const DAILY_CURSED = 1
export const DAILY_WILD = 2

export const WEEKLY_ORBS_PER_LANE = 18
export const WEEKLY_COLORS = 5
export const WEEKLY_MOD_SPEEDS = [0.132, 0.106, 0.118, 0.1]
export const WEEKLY_MOD_VEILED = [4, 9, 4, 4]
export const WEEKLY_MOD_CURSED = [2, 4, 2, 9]
export const WEEKLY_MOD_WILD = [3, 2, 7, 2]
export const WEEKLY_MOD_NAMES = ['SWIFT CURRENTS', 'VEILED TIDE', 'WILD HUNT', 'CURSED CHOIR']

// Park-Miller LCG (state in (0, 2147483647)), exact f64 integer math.
export class PmRng {
  s: number

  constructor(seed: number) {
    const m = PM_MOD - 1
    const q = Math.floor(seed / m)
    const r = seed - q * m
    this.s = r + 1
  }

  next(): number {
    const p = this.s * PM_MUL
    const q = Math.floor(p / PM_MOD)
    let n = p - q * PM_MOD
    if (n < 1) n = 1
    this.s = n
    return n
  }

  int(n: number): number {
    return Math.floor((this.next() * n) / PM_MOD)
  }
}

// Types stored in special arrays: 0 normal, 1 veiled, 2 wild, 3 cursed.
// Pattern ids: 0 daily ritual (veil/wild/cursed cycle), 1 swift currents (balanced cycle),
// 2 veiled tide (veiled-first procession spread), 3 wild hunt (paired twin wildcards),
// 4 cursed choir (cursed-first gauntlet spread).
function buildKindSequence(
  n: number,
  veiled: number,
  cursed: number,
  wild: number,
  pattern: number,
): number[] {
  const seq = new Array<number>(n).fill(KIND_NORMAL)
  const used = new Array<boolean>(n).fill(false)
  if (pattern === 0 || pattern === 1) {
    const order =
      pattern === 0
        ? [KIND_VEILED, KIND_WILDCARD, KIND_CURSED]
        : [KIND_VEILED, KIND_CURSED, KIND_WILDCARD]
    const rem: Record<number, number> = {
      [KIND_VEILED]: veiled,
      [KIND_WILDCARD]: wild,
      [KIND_CURSED]: cursed,
    }
    let cursor = 0
    for (let b = 0; b < n; b++) {
      let guard = 0
      while (rem[order[cursor]] <= 0 && guard < order.length) {
        cursor = (cursor + 1) % order.length
        guard++
      }
      const k = order[cursor]
      seq[b] = k
      rem[k]--
      cursor = (cursor + 1) % order.length
    }
    return seq
  }
  let pairsPlaced = 0
  if (pattern === 3) {
    const pairs = Math.floor(wild / 2)
    const starts: number[] = []
    for (let p = 0; p + 1 < n; p += 2) starts.push(p)
    for (let k = 0; k < pairs && starts.length > 0; k++) {
      const pick = Math.floor(((2 * k + 1) * starts.length) / (2 * pairs))
      const idx = starts[Math.min(starts.length - 1, pick)]
      if (!(used[idx] || used[idx + 1])) {
        used[idx] = true
        used[idx + 1] = true
        seq[idx] = KIND_WILDCARD
        seq[idx + 1] = KIND_WILDCARD
        pairsPlaced++
      }
    }
  }
  const order =
    pattern === 2
      ? [KIND_VEILED, KIND_CURSED, KIND_WILDCARD]
      : pattern === 4
        ? [KIND_CURSED, KIND_VEILED, KIND_WILDCARD]
        : [KIND_WILDCARD, KIND_VEILED, KIND_CURSED]
  const rem: Record<number, number> = {
    [KIND_VEILED]: veiled,
    [KIND_WILDCARD]: wild - pairsPlaced * 2,
    [KIND_CURSED]: cursed,
  }
  for (const kind of order) {
    const count = rem[kind]
    if (count <= 0) continue
    const free: number[] = []
    for (let i = 0; i < n; i++) if (!used[i]) free.push(i)
    for (let j = 0; j < count; j++) {
      const idx = free[Math.floor((j * free.length) / count)]
      used[idx] = true
      seq[idx] = kind
    }
    rem[kind] = 0
  }
  return seq
}

function generateCandidate(
  rng: PmRng,
  len: number,
  colors: number,
  veiled: number,
  cursed: number,
  wild: number,
  pattern: number,
): [string, string] {
  const n = veiled + cursed + wild
  const seq = buildKindSequence(n, veiled, cursed, wild, pattern)
  const startLane = rng.int(2)
  const phase = rng.int(3)
  const types: number[][] = [
    new Array<number>(len).fill(KIND_NORMAL),
    new Array<number>(len).fill(KIND_NORMAL),
  ]
  const occ: boolean[][] = [
    new Array<boolean>(len).fill(false),
    new Array<boolean>(len).fill(false),
  ]
  const startPos = 3
  const usable = Math.max(0, len - 1 - startPos)
  const ph = Math.min(phase, usable)
  const span = usable - ph
  const denom = Math.max(1, n - 1)
  let prevPos = -1
  let prevLane = -1
  for (let i = 0; i < n; i++) {
    const kind = seq[i]
    const lane = (startLane + i) % 2
    let pos = -1
    const aligned =
      pattern === 3 &&
      kind === KIND_WILDCARD &&
      i > 0 &&
      seq[i - 1] === KIND_WILDCARD &&
      prevLane !== lane &&
      prevPos >= startPos &&
      prevPos < len &&
      !occ[lane][prevPos]
    if (aligned) {
      pos = prevPos
    } else {
      const base = startPos + ph + Math.floor((i * span) / denom)
      for (let p = base; p < len; p++) {
        if (!occ[lane][p]) {
          pos = p
          break
        }
      }
      if (pos < 0) {
        for (let p = base - 1; p >= startPos; p--) {
          if (!occ[lane][p]) {
            pos = p
            break
          }
        }
      }
    }
    if (pos < 0) {
      for (let p = 0; p < len; p++) {
        if (!occ[lane][p]) {
          pos = p
          break
        }
      }
    }
    occ[lane][pos] = true
    types[lane][pos] = kind
    prevPos = pos
    prevLane = lane
  }
  const lanes = 2

  // Hue arrays: visible runs never exceed 2 of the same hue per lane, and the
  // two lanes never share a hue at the same position.
  const hues: number[][] = [new Array<number>(len).fill(0), new Array<number>(len).fill(0)]
  for (let lane = 0; lane < lanes; lane++) {
    const last: number[] = []
    for (let p = 0; p < len; p++) {
      const valid: number[] = []
      for (let h = 0; h < colors; h++) {
        if (lane === 1 && h === hues[0][p]) continue
        const n = last.length
        if (n >= 2 && last[n - 1] === h && last[n - 2] === h) continue
        valid.push(h)
      }
      const h = valid[rng.int(valid.length)]
      hues[lane][p] = h
      if (types[lane][p] !== KIND_WILDCARD) {
        last.push(h)
        if (last.length > 2) last.shift()
      }
    }
  }

  const chars: string[] = ['', '']
  for (let lane = 0; lane < lanes; lane++) {
    let q = ''
    for (let p = 0; p < len; p++) {
      const h = hues[lane][p]
      const t = types[lane][p]
      if (t === KIND_WILDCARD) q += '*'
      else if (t === KIND_VEILED) q += String.fromCharCode(65 + h)
      else if (t === KIND_CURSED) q += String.fromCharCode(70 + h)
      else q += String.fromCharCode(48 + h)
    }
    chars[lane] = q
  }
  return [chars[0], chars[1]]
}

const MAX_GEN_ATTEMPTS = 256
export const genStats = {
  dailyAttempts: 0,
  dailyRuns: 0,
  weeklyAttempts: 0,
  weeklyRuns: 0,
  dailyMax: 0,
  weeklyMax: 0,
}

function candidatePasses(qA: string, qB: string, speed: number): boolean {
  const res = solveLevel(qA, qB, speed)
  return res.cleared && res.candlesLost === 0 && res.minMargin >= MIN_MARGIN
}

export function generateDailyQueues(seed: number): [string, string] {
  const rng = new PmRng(seed)
  let qA = ''
  let qB = ''
  let tries = 0
  for (let attempt = 0; attempt < MAX_GEN_ATTEMPTS; attempt++) {
    tries = attempt + 1
    ;[qA, qB] = generateCandidate(
      rng,
      DAILY_ORBS_PER_LANE,
      DAILY_COLORS,
      DAILY_VEILED,
      DAILY_CURSED,
      DAILY_WILD,
      0,
    )
    if (candidatePasses(qA, qB, DAILY_SPEED)) break
  }
  genStats.dailyAttempts += tries
  genStats.dailyRuns++
  if (tries > genStats.dailyMax) genStats.dailyMax = tries
  return [qA, qB]
}

export function weeklyModOf(seed: number): number {
  return ((seed % 4) + 4) % 4
}

export function generateWeeklyQueues(seed: number): [string, string] {
  const mod = weeklyModOf(seed)
  const rng = new PmRng(seed)
  const speed = WEEKLY_MOD_SPEEDS[mod]
  let qA = ''
  let qB = ''
  let tries = 0
  for (let attempt = 0; attempt < MAX_GEN_ATTEMPTS; attempt++) {
    tries = attempt + 1
    ;[qA, qB] = generateCandidate(
      rng,
      WEEKLY_ORBS_PER_LANE,
      WEEKLY_COLORS,
      WEEKLY_MOD_VEILED[mod],
      WEEKLY_MOD_CURSED[mod],
      WEEKLY_MOD_WILD[mod],
      mod + 1,
    )
    if (candidatePasses(qA, qB, speed)) break
  }
  genStats.weeklyAttempts += tries
  genStats.weeklyRuns++
  if (tries > genStats.weeklyMax) genStats.weeklyMax = tries
  return [qA, qB]
}

// ---- Solver mirror (same policy as tools/gen-levels.ts)

function hueOf(ch: string): number {
  const c = ch.charCodeAt(0)
  if (c >= 48 && c <= 52) return c - 48
  if (c >= 65 && c <= 69) return c - 65
  if (c >= 70 && c <= 74) return c - 70
  return -1
}

function codeOf(ch: string): number {
  const c = ch.charCodeAt(0)
  if (ch === '*') return KIND_WILDCARD << 3
  if (c >= 65 && c <= 69) return (c - 65) | (KIND_VEILED << 3)
  if (c >= 70 && c <= 74) return (c - 70) | (KIND_CURSED << 3)
  return c - 48
}

export interface SolverResult {
  cleared: boolean
  candlesLost: number
  taps: number
  minMargin: number
  failure: string | null
}

export function solveLevel(queueA: string, queueB: string, speed: number): SolverResult {
  const lenA = queueA.length
  const lenB = queueB.length
  const laneCount = lenB > 0 ? 2 : 1
  const total = [lenA, lenB]
  const queues: number[][] = [[...queueA].map(codeOf), [...queueB].map(codeOf)]
  const head = [0, 0]
  const dist = [LEAD_START, LEAD_START]
  const readyAt = [START_DELAY + REACTION, START_DELAY + REACTION]
  const totalAll = lenA + lenB
  let startDelay = START_DELAY
  let slowTimer = 0
  let combo = 0
  let absorbed = 0
  let lastTap = -1e9
  let t = 0
  let taps = 0
  let minMargin = Number.POSITIVE_INFINITY
  let cleared = false

  const allDone = (): boolean => {
    for (let lane = 0; lane < laneCount; lane++) {
      if (head[lane] < total[lane]) return false
    }
    return true
  }

  while (t < 900) {
    if (startDelay <= 0 && t - lastTap >= CADENCE - 1e-9) {
      const slow = slowTimer > 0 ? SLOW_FACTOR : 1
      const speedBase = speed * (1 + RAMP * (absorbed / totalAll))
      const speedNow = speedBase * slow
      let bestLane = -1
      let bestTtl = Number.POSITIVE_INFINITY
      for (let lane = 0; lane < laneCount; lane++) {
        if (head[lane] >= total[lane]) continue
        if (t < readyAt[lane] - 1e-9) continue
        const ttl = dist[lane] / speedBase
        if (ttl < bestTtl) {
          bestTtl = ttl
          bestLane = lane
        }
      }
      if (bestLane >= 0 && bestTtl <= TAP_TRIGGER) {
        const leadCode = queues[bestLane][head[bestLane]]
        const leadKind = (leadCode >> 3) & 7
        const j = leadKind === KIND_WILDCARD ? 0 : leadCode & 7

        let candLane = -1
        let candDist = Number.POSITIVE_INFINITY
        for (let lane = 0; lane < laneCount; lane++) {
          if (head[lane] >= total[lane]) continue
          const c = queues[lane][head[lane]]
          const k = (c >> 3) & 7
          const accepts =
            k === KIND_WILDCARD ||
            ((k === KIND_NORMAL || k === KIND_VEILED || k === KIND_CURSED) && (c & 7) === j)
          if (!accepts) continue
          if (dist[lane] < candDist) {
            candDist = dist[lane]
            candLane = lane
          }
        }
        if (candLane < 0) {
          return { cleared: false, candlesLost: 0, taps, minMargin: 0, failure: 'invalid tap' }
        }

        let code = queues[candLane][head[candLane]]
        const kind = (code >> 3) & 7
        const margin = dist[candLane] / speedNow
        if (margin < minMargin) minMargin = margin
        taps++
        lastTap = t

        let strike = false
        if (kind === KIND_VEILED && (code & 64) === 0) {
          queues[candLane][head[candLane]] = code | 64
          combo++
          strike = true
        } else if (kind === KIND_CURSED && ((code >> 6) & 3) < 2) {
          code += 64
          queues[candLane][head[candLane]] = code
          combo++
          strike = true
        }
        if (strike) {
          // Strike: combo advances but does not absorb or trigger bursts.
        } else {
          combo++
          absorbed++
          // Ecto-burst slow-mo at every 10-combo absorb (manifest no longer suppresses it).
          if (combo % 10 === 0) {
            slowTimer = SLOW_TIME
          }
          head[candLane]++
          if (head[candLane] < total[candLane]) {
            const nextCode = queues[candLane][head[candLane]]
            const nextKind = (nextCode >> 3) & 7
            dist[candLane] +=
              nextKind === KIND_VEILED
                ? GAP_VEILED
                : nextKind === KIND_CURSED
                  ? GAP_CURSED
                  : GAP_NORMAL
            readyAt[candLane] = t + REACTION
          } else {
            dist[candLane] = 0
          }
          if (allDone()) {
            cleared = true
            break
          }
        }
      }
    }

    if (cleared) break

    if (startDelay > 0) {
      startDelay = Math.max(0, startDelay - SIM_DT)
      t += SIM_DT
      continue
    }
    let slow = 1
    if (slowTimer > 0) {
      slowTimer = Math.max(0, slowTimer - SIM_DT)
      slow = SLOW_FACTOR
    }
    const speedNow = speed * (1 + RAMP * (absorbed / totalAll)) * slow
    for (let lane = 0; lane < laneCount; lane++) {
      if (head[lane] >= total[lane]) continue
      dist[lane] -= speedNow * SIM_DT
      if (dist[lane] <= 0) {
        return {
          cleared: false,
          candlesLost: 1,
          taps,
          minMargin: minMargin === Number.POSITIVE_INFINITY ? 0 : minMargin,
          failure: `lane ${lane} reached the veil at t=${t.toFixed(2)}s`,
        }
      }
    }
    t += SIM_DT
  }

  if (!cleared) {
    return {
      cleared: false,
      candlesLost: 0,
      taps,
      minMargin: minMargin === Number.POSITIVE_INFINITY ? 0 : minMargin,
      failure: 'timeout',
    }
  }
  return { cleared: true, candlesLost: 0, taps, minMargin, failure: null }
}

// ---- structural validation

export function validateQueuePair(
  qA: string,
  qB: string,
  expect: {
    len: number
    colors: number
    veiled: number
    cursed: number
    wild: number
  },
): string | null {
  const lanes = [qA, qB]
  let v = 0
  let c = 0
  let w = 0
  for (let lane = 0; lane < 2; lane++) {
    const q = lanes[lane]
    if (q.length !== expect.len) return `lane ${lane} length ${q.length} != ${expect.len}`
    for (let p = 0; p < q.length; p++) {
      const ch = q[p]
      if (p < 2 && (ch < '0' || ch > '4')) return `lane ${lane} special in first 2 at ${p}`
      let hue = -1
      if (ch === '*') {
        w++
      } else if (ch >= '0' && ch <= '4') {
        hue = ch.charCodeAt(0) - 48
      } else if (ch >= 'A' && ch <= 'E') {
        hue = ch.charCodeAt(0) - 65
        v++
      } else if (ch >= 'F' && ch <= 'J') {
        hue = ch.charCodeAt(0) - 70
        c++
      } else {
        return `invalid char '${ch}' at lane ${lane} pos ${p}`
      }
      if (hue >= 0 && hue >= expect.colors) return `hue ${hue} >= colors at lane ${lane} pos ${p}`
    }
    // visible hue runs
    let lastH = -1
    let run = 0
    for (let p = 0; p < q.length; p++) {
      const h = hueOf(q[p])
      if (h < 0) continue
      if (h === lastH) run++
      else {
        lastH = h
        run = 1
      }
      if (run > 2) return `3 visible same hues in a row at lane ${lane} pos ${p}`
    }
  }
  if (v !== expect.veiled) return `veiled ${v} != ${expect.veiled}`
  if (c !== expect.cursed) return `cursed ${c} != ${expect.cursed}`
  if (w !== expect.wild) return `wild ${w} != ${expect.wild}`
  for (let p = 0; p < expect.len; p++) {
    const ha = hueOf(qA[p])
    const hb = hueOf(qB[p])
    if (ha >= 0 && hb >= 0 && ha === hb) return `lanes share hue at position ${p}`
  }
  return null
}

function runChecks(): number {
  let failures = 0
  const dailySeeds: number[] = []
  for (let i = 0; i < 3650; i++) dailySeeds.push(20_805 + i)
  const weeklySeeds: number[] = []
  for (let i = 0; i < 520; i++) weeklySeeds.push(2972 + i)

  let dMinMargin = Number.POSITIVE_INFINITY
  let dMaxTaps = 0
  let wMinMargin = Number.POSITIVE_INFINITY
  let wMaxTaps = 0
  let dailyPass = 0
  for (const seed of dailySeeds) {
    const [qA, qB] = generateDailyQueues(seed)
    const err = validateQueuePair(qA, qB, {
      len: DAILY_ORBS_PER_LANE,
      colors: DAILY_COLORS,
      veiled: DAILY_VEILED,
      cursed: DAILY_CURSED,
      wild: DAILY_WILD,
    })
    if (err) {
      failures++
      console.error(`DAILY seed ${seed} invalid: ${err}`)
      continue
    }
    const res = solveLevel(qA, qB, DAILY_SPEED)
    if (!res.cleared || res.candlesLost !== 0 || res.minMargin < MIN_MARGIN) {
      failures++
      console.error(
        `DAILY seed ${seed} failed solver: ${res.failure ?? 'margin'} margin=${res.minMargin.toFixed(3)}`,
      )
      continue
    }
    dailyPass++
    if (res.minMargin < dMinMargin) dMinMargin = res.minMargin
    if (res.taps > dMaxTaps) dMaxTaps = res.taps
  }
  let weeklyPass = 0
  for (const seed of weeklySeeds) {
    const mod = weeklyModOf(seed)
    const [qA, qB] = generateWeeklyQueues(seed)
    const err = validateQueuePair(qA, qB, {
      len: WEEKLY_ORBS_PER_LANE,
      colors: WEEKLY_COLORS,
      veiled: WEEKLY_MOD_VEILED[mod],
      cursed: WEEKLY_MOD_CURSED[mod],
      wild: WEEKLY_MOD_WILD[mod],
    })
    if (err) {
      failures++
      console.error(`WEEKLY seed ${seed} mod ${mod} invalid: ${err}`)
      continue
    }
    const res = solveLevel(qA, qB, WEEKLY_MOD_SPEEDS[mod])
    if (!res.cleared || res.candlesLost !== 0 || res.minMargin < MIN_MARGIN) {
      failures++
      console.error(
        `WEEKLY seed ${seed} mod ${mod} failed solver: ${res.failure ?? 'margin'} margin=${res.minMargin.toFixed(3)}`,
      )
      continue
    }
    weeklyPass++
    if (res.minMargin < wMinMargin) wMinMargin = res.minMargin
    if (res.taps > wMaxTaps) wMaxTaps = res.taps
  }

  // Parity check against the expected strings embedded in sim_test.as (if present).
  let parityCount = 0
  const here = dirname(fileURLToPath(import.meta.url))
  const testPath = join(here, '..', 'game', 'sim_test.as')
  let testSrc = ''
  try {
    testSrc = readFileSync(testPath, 'utf8')
  } catch {
    testSrc = ''
  }
  const re = /PARITY:(DAILY|WEEKLY):(-?\d+):([^|\s"]+)\|([^\s"]*)/gu
  for (const m of testSrc.matchAll(re)) {
    const kind = m[1]
    const seed = Number(m[2])
    const expA = m[3]
    const expB = m[4]
    const [qA, qB] = kind === 'DAILY' ? generateDailyQueues(seed) : generateWeeklyQueues(seed)
    parityCount++
    if (qA !== expA || qB !== expB) {
      failures++
      console.error(`PARITY ${kind} seed ${seed} mismatch`)
      console.error(`  mirror: ${qA}|${qB}`)
      console.error(`  test:   ${expA}|${expB}`)
    }
  }

  console.log(
    `daily: ${dailyPass}/${dailySeeds.length} PASS minMargin=${dMinMargin.toFixed(3)}s maxTaps=${dMaxTaps} avgAttempts=${(genStats.dailyAttempts / Math.max(genStats.dailyRuns, 1)).toFixed(2)} maxAttempts=${genStats.dailyMax} | weekly: ${weeklyPass}/${weeklySeeds.length} PASS minMargin=${wMinMargin.toFixed(3)}s maxTaps=${wMaxTaps} avgAttempts=${(genStats.weeklyAttempts / Math.max(genStats.weeklyRuns, 1)).toFixed(2)} maxAttempts=${genStats.weeklyMax} | parity=${parityCount} reaction=${REACTION}s cadence=${CADENCE}s minMargin>=${MIN_MARGIN}s`,
  )
  return failures
}

const here = fileURLToPath(import.meta.url)
if (process.argv[1] && here === process.argv[1]) {
  const failures = runChecks()
  if (failures > 0) {
    console.error(`FAIL — ${failures} failure(s)`)
    process.exit(1)
  }
  console.log('PASS — daily + weekly seeds verified')
}
