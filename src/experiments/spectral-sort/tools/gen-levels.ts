// Deterministic generator + validator for Spectral Sort chapter 1 levels (v2 Twin Currents).
// Run: bun src/experiments/spectral-sort/tools/gen-levels.ts
//
// The validator simulates the exact sim.as rules (two lanes, speed ramp, ecto-burst
// slow-mo, veiled crack + release, wildcard) under human constraints:
//   reaction latency >= 0.16s, global tap cadence >= 0.21s,
//   greedy urgency policy (always tap the ready lead with the smallest time-to-veil).
// Every level must be cleared with 0 candles lost and minimum margin >= 0.35s.

// biome-ignore-all lint/complexity/noExcessiveCognitiveComplexity: deterministic generator + validator is clearer as one pass
// biome-ignore-all lint/complexity/useMaxParams: deterministic helpers mirror the sim constants
// biome-ignore-all lint/performance/useTopLevelRegex: validation regexes are assembled with interpolation
// biome-ignore-all lint/style/useNamedCaptureGroup: indexed captures keep the level-source checks compact
// biome-ignore-all lint/suspicious/noShadow: local loop indices shadow harmless outer counters
// biome-ignore-all lint/style/noNestedTernary: compact difficulty-curve expressions
// biome-ignore-all lint/complexity/noExcessiveLinesPerFunction: solver mirrors the full game loop in one pass
// biome-ignore-all lint/style/noExcessiveLinesPerFile: single-file deterministic level generator + solver
// biome-ignore-all lint/suspicious/noConsole: CLI build tool prints its report
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const LEVEL_COUNT = 25

function at(values: string, index: number): string
function at<T>(values: readonly T[], index: number): T
function at<T>(values: readonly T[] | string, index: number): T | string {
  const value = typeof values === 'string' ? values.charAt(index) : values[index]
  if (value === undefined) {
    throw new RangeError(`Index ${index} out of range`)
  }
  return value
}

function bump(values: number[], index: number, delta = 1): void {
  values[index] = at(values, index) + delta
}

// ---- Sim constants mirrored from game/sim.as
const LEAD_START = 0.24
const GAP_NORMAL = 0.17
const GAP_VEILED = 0.24
const RAMP = 0.25
const SLOW_FACTOR = 0.55
const SLOW_TIME = 1.35
const START_DELAY = 0.85

// ---- Human constraints for the validator
const REACTION = 0.16
const CADENCE = 0.21
const MIN_MARGIN = 0.35
const TAP_TRIGGER = 1.05 // start working a lead once it is this many seconds from the veil
const SIM_DT = 1 / 240

const KIND_NORMAL = 0
const KIND_VEILED = 1
const KIND_WILDCARD = 2

interface LevelSpec {
  name: string
  colors: number
  speed: number
  lenA: number
  lenB: number
  veiled: number
  wild: number
  fixedA?: string
}

const SPECS: LevelSpec[] = [
  {
    name: 'First Light',
    colors: 3,
    speed: 0.07,
    lenA: 12,
    lenB: 0,
    veiled: 2,
    wild: 2,
    fixedA: '012C*B*10210',
  },
  { name: 'Cold Brass', colors: 3, speed: 0.076, lenA: 16, lenB: 0, veiled: 2, wild: 0 },
  { name: 'Whisper Rail', colors: 3, speed: 0.082, lenA: 18, lenB: 0, veiled: 3, wild: 0 },
  { name: 'Candle Vigil', colors: 4, speed: 0.088, lenA: 20, lenB: 0, veiled: 4, wild: 0 },
  { name: 'The Veil Thins', colors: 4, speed: 0.094, lenA: 22, lenB: 0, veiled: 5, wild: 0 },
  { name: 'Twin Currents', colors: 3, speed: 0.086, lenA: 10, lenB: 10, veiled: 0, wild: 0 },
  { name: 'Dust and Bone', colors: 3, speed: 0.092, lenA: 11, lenB: 11, veiled: 4, wild: 0 },
  { name: 'Wild Card', colors: 3, speed: 0.098, lenA: 12, lenB: 12, veiled: 2, wild: 2 },
  { name: 'Glass Bell Toll', colors: 4, speed: 0.104, lenA: 13, lenB: 12, veiled: 3, wild: 2 },
  { name: 'Restless Guests', colors: 4, speed: 0.109, lenA: 14, lenB: 13, veiled: 4, wild: 2 },
  { name: 'Moth to Flame', colors: 4, speed: 0.114, lenA: 15, lenB: 14, veiled: 5, wild: 2 },
  { name: 'Shadow Ledger', colors: 4, speed: 0.119, lenA: 16, lenB: 15, veiled: 6, wild: 3 },
  { name: 'Spirit Conductor', colors: 5, speed: 0.123, lenA: 16, lenB: 16, veiled: 6, wild: 3 },
  { name: 'Ivory Knuckles', colors: 5, speed: 0.127, lenA: 16, lenB: 16, veiled: 6, wild: 3 },
  { name: 'The Long Table', colors: 5, speed: 0.131, lenA: 17, lenB: 16, veiled: 7, wild: 3 },
  { name: 'Crimson Draught', colors: 5, speed: 0.135, lenA: 17, lenB: 17, veiled: 7, wild: 4 },
  { name: 'Hollow Circle', colors: 5, speed: 0.139, lenA: 18, lenB: 17, veiled: 8, wild: 4 },
  { name: 'Phantom Choir', colors: 5, speed: 0.142, lenA: 18, lenB: 18, veiled: 8, wild: 4 },
  { name: 'Candlelight Rite', colors: 5, speed: 0.145, lenA: 19, lenB: 18, veiled: 9, wild: 4 },
  { name: 'Velvet Intruder', colors: 5, speed: 0.148, lenA: 19, lenB: 19, veiled: 9, wild: 5 },
  { name: 'The Bell Jar', colors: 5, speed: 0.151, lenA: 20, lenB: 20, veiled: 10, wild: 5 },
  { name: 'Grave Whispers', colors: 5, speed: 0.154, lenA: 21, lenB: 21, veiled: 11, wild: 5 },
  { name: 'Final Communion', colors: 5, speed: 0.157, lenA: 22, lenB: 22, veiled: 12, wild: 6 },
  { name: 'Last Seance', colors: 5, speed: 0.16, lenA: 23, lenB: 23, veiled: 13, wild: 6 },
  { name: 'The Medium', colors: 5, speed: 0.166, lenA: 28, lenB: 28, veiled: 16, wild: 7 },
]

interface Level {
  level: number
  name: string
  colors: number
  speed: number
  queueA: string
  queueB: string
  candles: number
}

function seedFor(level: number): number {
  return Math.imul(level + 0x5e_ed, 0x9e_37_79_b9) >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function isVeiledChar(ch: string): boolean {
  return ch >= 'A' && ch <= 'E'
}

function isNormalChar(ch: string): boolean {
  return ch >= '0' && ch <= '4'
}

function hueOf(ch: string): number {
  if (ch >= '0' && ch <= '4') {
    return ch.charCodeAt(0) - 48
  }
  if (ch >= 'A' && ch <= 'E') {
    return ch.charCodeAt(0) - 65
  }
  return -1
}

function codeOf(ch: string): number {
  if (ch === '*') {
    return KIND_WILDCARD << 3
  }
  if (isVeiledChar(ch)) {
    return (ch.charCodeAt(0) - 65) | (KIND_VEILED << 3)
  }
  return ch.charCodeAt(0) - 48
}

function hueAllowed(hues: number[], h: number): boolean {
  const pos = hues.length
  if (pos >= 2 && hues[pos - 1] === h && hues[pos - 2] === h) {
    return false
  }
  for (let w = 4; w <= 8; w++) {
    if (pos + 1 < w) {
      continue
    }
    let count = 1
    for (let k = pos - (w - 1); k < pos; k++) {
      if (hues[k] === h) {
        count++
      }
    }
    if (count > Math.floor(0.6 * w)) {
      return false
    }
  }
  return true
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = at(a, i)
    a[i] = at(a, j)
    a[j] = tmp
  }
  return a
}

function splitCount(total: number, lenA: number, lenB: number): [number, number] {
  if (lenB === 0) {
    return [total, 0]
  }
  const a = Math.round((total * lenA) / (lenA + lenB))
  return [a, total - a]
}

function chooseVeiledPositions(len: number, count: number, rng: () => number): Set<number> | null {
  if (count === 0) {
    return new Set()
  }
  const eligible: number[] = []
  for (let p = 2; p < len; p++) {
    eligible.push(p)
  }
  for (let attempt = 0; attempt < 80; attempt++) {
    const order = shuffle(eligible, rng)
    const chosen = new Set<number>()
    for (const p of order) {
      if (chosen.size >= count) {
        break
      }
      if (chosen.has(p - 1) || chosen.has(p + 1)) {
        continue
      }
      chosen.add(p)
    }
    if (chosen.size === count) {
      return chosen
    }
  }
  return null
}

function chooseWildPositions(
  len: number,
  count: number,
  veiled: Set<number>,
  rng: () => number,
): Set<number> | null {
  if (count === 0) {
    return new Set()
  }
  const candidates: number[] = []
  for (let p = 2; p < len; p++) {
    if (!veiled.has(p)) {
      candidates.push(p)
    }
  }
  if (candidates.length < count) {
    return null
  }
  const order = shuffle(candidates, rng)
  return new Set(order.slice(0, count))
}

function generateLane(
  len: number,
  colors: number,
  veiledCount: number,
  wildCount: number,
  rng: () => number,
): string | null {
  const hues: number[] = []
  for (let p = 0; p < len; p++) {
    const valid: number[] = []
    for (let h = 0; h < colors; h++) {
      if (hueAllowed(hues, h)) {
        valid.push(h)
      }
    }
    if (valid.length === 0) {
      return null
    }
    hues.push(at(valid, Math.floor(rng() * valid.length)))
  }
  const veiled = chooseVeiledPositions(len, veiledCount, rng)
  if (!veiled) {
    return null
  }
  const wild = chooseWildPositions(len, wildCount, veiled, rng)
  if (!wild) {
    return null
  }
  let queue = ''
  for (let p = 0; p < len; p++) {
    const h = at(hues, p)
    if (wild.has(p)) {
      queue += '*'
    } else if (veiled.has(p)) {
      queue += String.fromCharCode(65 + h)
    } else {
      queue += String.fromCharCode(48 + h)
    }
  }
  return queue
}

function checkHueRuns(queue: string): string | null {
  for (let p = 2; p < queue.length; p++) {
    const h0 = hueOf(at(queue, p - 2))
    const h1 = hueOf(at(queue, p - 1))
    const h2 = hueOf(at(queue, p))
    if (h0 >= 0 && h0 === h1 && h1 === h2) {
      return `3 identical hues in a row at ${p - 2}`
    }
  }
  return null
}

function checkHueWindows(queue: string, colors: number): string | null {
  for (let w = 4; w <= 8; w++) {
    const limit = Math.floor(0.6 * w)
    for (let start = 0; start + w <= queue.length; start++) {
      const counts = new Array<number>(colors).fill(0)
      for (let k = start; k < start + w; k++) {
        const h = hueOf(at(queue, k))
        if (h >= 0) {
          bump(counts, h)
        }
      }
      for (let h = 0; h < colors; h++) {
        if (at(counts, h) > limit) {
          return `window ${start}..${start + w - 1} has ${at(counts, h)}/${w} hue ${h}`
        }
      }
    }
  }
  return null
}

function validateLane(
  queue: string,
  len: number,
  colors: number,
  wantVeiled: number,
  wantWild: number,
): string | null {
  if (queue.length !== len) {
    return `length ${queue.length} != ${len}`
  }
  let veiledCount = 0
  let wildCount = 0
  const veiled = new Set<number>()
  for (let p = 0; p < queue.length; p++) {
    const ch = at(queue, p)
    if (ch === '*') {
      wildCount++
      if (p < 2) {
        return `special orb in first 2 positions at ${p}`
      }
      continue
    }
    const hue = hueOf(ch)
    if (hue < 0) {
      return `invalid char '${ch}' at ${p}`
    }
    if (hue >= colors) {
      return `hue ${hue} >= colors ${colors} at ${p}`
    }
    if (isVeiledChar(ch)) {
      veiledCount++
      veiled.add(p)
      if (p < 2) {
        return `veiled orb in first 2 positions at ${p}`
      }
      if (veiled.has(p - 1)) {
        return `adjacent veiled orbs at ${p - 1},${p}`
      }
    }
  }
  if (veiledCount !== wantVeiled) {
    return `veiled count ${veiledCount} != ${wantVeiled}`
  }
  if (wildCount !== wantWild) {
    return `wild count ${wildCount} != ${wantWild}`
  }
  return checkHueRuns(queue) ?? checkHueWindows(queue, colors)
}

function validateOverallHues(queueA: string, queueB: string, colors: number): string | null {
  const counts = new Array<number>(colors).fill(0)
  for (const ch of queueA + queueB) {
    const h = hueOf(ch)
    if (h >= 0) {
      bump(counts, h)
    }
  }
  for (let h = 0; h < colors; h++) {
    if (at(counts, h) < 2) {
      return `hue ${h} appears ${at(counts, h)} < 2 times`
    }
  }
  return null
}

interface SolverResult {
  cleared: boolean
  candlesLost: number
  taps: number
  minMargin: number
  peakTapsPerSec: number
  maxLanes: number
  totalTime: number
  failure: string | null
}

function solveLevel(queueA: string, queueB: string, speed: number): SolverResult {
  const lenA = queueA.length
  const lenB = queueB.length
  const laneCount = lenB > 0 ? 2 : 1
  const total = [lenA, lenB]
  const queues: number[][] = [[...queueA].map(codeOf), [...queueB].map(codeOf)]
  const head = [0, 0]
  const dist = [LEAD_START, LEAD_START]
  const charges = [0, 0, 0, 0, 0]
  const readyAt = [START_DELAY + REACTION, START_DELAY + REACTION]
  const totalAll = lenA + lenB
  let startDelay = START_DELAY
  let slowTimer = 0
  let combo = 0
  let absorbed = 0
  let lastTap = -1e9
  let t = 0
  let taps = 0
  const margins: number[] = []
  const tapTimes: number[] = []
  let maxLanes = 0
  let cleared = false

  const allDone = (): boolean => {
    for (let lane = 0; lane < laneCount; lane++) {
      if (at(head, lane) < at(total, lane)) {
        return false
      }
    }
    return true
  }

  while (t < 900) {
    let activeLanes = 0
    for (let lane = 0; lane < laneCount; lane++) {
      if (at(head, lane) < at(total, lane)) {
        activeLanes++
      }
    }
    if (activeLanes > maxLanes) {
      maxLanes = activeLanes
    }

    // ---- Decision point (before the tick, mirroring the game loop).
    if (startDelay <= 0 && t - lastTap >= CADENCE - 1e-9) {
      const slow = slowTimer > 0 ? SLOW_FACTOR : 1
      const speedNow = speed * (1 + RAMP * (absorbed / totalAll)) * slow
      let bestLane = -1
      let bestTtl = Number.POSITIVE_INFINITY
      for (let lane = 0; lane < laneCount; lane++) {
        if (at(head, lane) >= at(total, lane)) {
          continue
        }
        if (t < at(readyAt, lane) - 1e-9) {
          continue
        }
        const ttl = at(dist, lane) / speedNow
        if (ttl < bestTtl) {
          bestTtl = ttl
          bestLane = lane
        }
      }
      if (bestLane >= 0 && bestTtl <= TAP_TRIGGER) {
        const leadCode = at(at(queues, bestLane), at(head, bestLane))
        const leadKind = (leadCode >> 3) & 7
        const j = leadKind === KIND_WILDCARD ? 0 : leadCode & 7

        // Exact sim candidate resolution (smaller leadDist; tie -> outer).
        let candLane = -1
        let candDist = Number.POSITIVE_INFINITY
        for (let lane = 0; lane < laneCount; lane++) {
          if (at(head, lane) >= at(total, lane)) {
            continue
          }
          const c = at(at(queues, lane), at(head, lane))
          const k = (c >> 3) & 7
          const accepts =
            k === KIND_WILDCARD || ((k === KIND_NORMAL || k === KIND_VEILED) && (c & 7) === j)
          if (!accepts) {
            continue
          }
          if (at(dist, lane) < candDist) {
            candDist = at(dist, lane)
            candLane = lane
          }
        }
        if (candLane < 0) {
          return {
            cleared: false,
            candlesLost: 0,
            taps,
            minMargin: 0,
            peakTapsPerSec: 0,
            maxLanes,
            totalTime: t,
            failure: 'solver produced an invalid tap',
          }
        }

        const code = at(at(queues, candLane), at(head, candLane))
        const kind = (code >> 3) & 7
        margins.push(at(dist, candLane) / speedNow)
        taps++
        tapTimes.push(t)
        lastTap = t

        if (kind === KIND_VEILED && (code & 64) === 0) {
          at(queues, candLane)[at(head, candLane)] = code | 64
          combo++
        } else {
          const wildcard = kind === KIND_WILDCARD
          combo++
          absorbed++
          bump(charges, j)
          let sfx = wildcard ? 2 : 1
          if (at(charges, j) >= 5) {
            charges[j] = 0
            sfx = 4
          }
          if (combo % 10 === 0 && (sfx === 1 || sfx === 2)) {
            slowTimer = SLOW_TIME
          }
          bump(head, candLane)
          if (at(head, candLane) < at(total, candLane)) {
            const nextCode = at(at(queues, candLane), at(head, candLane))
            const nextKind = (nextCode >> 3) & 7
            dist[candLane] =
              at(dist, candLane) + (nextKind === KIND_VEILED ? GAP_VEILED : GAP_NORMAL)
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

    if (cleared) {
      break
    }

    // ---- Tick.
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
      if (at(head, lane) >= at(total, lane)) {
        continue
      }
      dist[lane] = at(dist, lane) - speedNow * SIM_DT
      if (at(dist, lane) <= 0) {
        return {
          cleared: false,
          candlesLost: 1,
          taps,
          minMargin: margins.length > 0 ? Math.min(...margins) : 0,
          peakTapsPerSec: 0,
          maxLanes,
          totalTime: t,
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
      minMargin: margins.length > 0 ? Math.min(...margins) : 0,
      peakTapsPerSec: 0,
      maxLanes,
      totalTime: t,
      failure: 'timeout',
    }
  }

  let peak = 0
  for (let i = 0; i < tapTimes.length; i++) {
    let c = 0
    for (let k = i; k < tapTimes.length && at(tapTimes, k) < at(tapTimes, i) + 1.0; k++) {
      c++
    }
    if (c > peak) {
      peak = c
    }
  }
  return {
    cleared: true,
    candlesLost: 0,
    taps,
    minMargin: margins.length > 0 ? Math.min(...margins) : 0,
    peakTapsPerSec: peak,
    maxLanes,
    totalTime: t,
    failure: null,
  }
}

function buildLevels(): { levels: Level[]; results: SolverResult[] } {
  const levels: Level[] = []
  const results: SolverResult[] = []
  for (let idx = 0; idx < LEVEL_COUNT; idx++) {
    const spec = at(SPECS, idx)
    const level = idx + 1
    if (spec.fixedA !== undefined) {
      const res = solveLevel(spec.fixedA, '', spec.speed)
      levels.push({
        level,
        name: spec.name,
        colors: spec.colors,
        speed: spec.speed,
        queueA: spec.fixedA,
        queueB: '',
        candles: 3,
      })
      results.push(res)
      continue
    }
    const rng = mulberry32(seedFor(level))
    const [veiledA, veiledB] = splitCount(spec.veiled, spec.lenA, spec.lenB)
    const [wildA, wildB] = splitCount(spec.wild, spec.lenA, spec.lenB)
    let built: { queueA: string; queueB: string; res: SolverResult } | null = null
    for (let attempt = 0; attempt < 500; attempt++) {
      const queueA = generateLane(spec.lenA, spec.colors, veiledA, wildA, rng)
      if (queueA === null) {
        continue
      }
      const queueB = spec.lenB > 0 ? generateLane(spec.lenB, spec.colors, veiledB, wildB, rng) : ''
      if (queueB === null) {
        continue
      }
      const errA = validateLane(queueA, spec.lenA, spec.colors, veiledA, wildA)
      if (errA) {
        continue
      }
      if (spec.lenB > 0) {
        const errB = validateLane(queueB, spec.lenB, spec.colors, veiledB, wildB)
        if (errB) {
          continue
        }
      }
      const errHue = validateOverallHues(queueA, queueB, spec.colors)
      if (errHue) {
        continue
      }
      const res = solveLevel(queueA, queueB, spec.speed)
      if (!res.cleared || res.minMargin < MIN_MARGIN) {
        continue
      }
      built = { queueA, queueB, res }
      break
    }
    if (!built) {
      throw new Error(`could not generate a valid level ${level} (${spec.name})`)
    }
    levels.push({
      level,
      name: spec.name,
      colors: spec.colors,
      speed: spec.speed,
      queueA: built.queueA,
      queueB: built.queueB,
      candles: 3,
    })
    results.push(built.res)
  }
  return { levels, results }
}

function validateLevels(levels: Level[], results: SolverResult[]): string[] {
  const errors: string[] = []
  if (levels.length !== LEVEL_COUNT) {
    errors.push(`LEVEL_COUNT mismatch: ${levels.length}`)
  }
  const names = new Set<string>()
  for (const lv of levels) {
    if (names.has(lv.name)) {
      errors.push(`duplicate level name "${lv.name}"`)
    }
    names.add(lv.name)
    if (!/^[\x20-\x7e]+$/u.test(lv.name)) {
      errors.push(`non-ASCII name "${lv.name}"`)
    }
    if (lv.name.includes('"') || lv.name.includes('\\')) {
      errors.push(`bad name chars "${lv.name}"`)
    }
    if (lv.name.length > 22) {
      errors.push(`name too long (${lv.name.length}): "${lv.name}"`)
    }
    if (lv.candles !== 3) {
      errors.push(`L${lv.level} candles ${lv.candles} != 3`)
    }
  }

  // Speed curve: ramps L2..L5, intentional reset at L6 (dual lane), then monotonic.
  if (at(SPECS, 0).speed !== 0.07) {
    errors.push(`L1 speed ${at(SPECS, 0).speed} != 0.070`)
  }
  for (let i = 1; i < 5; i++) {
    if (at(SPECS, i).speed <= at(SPECS, i - 1).speed) {
      errors.push(`L${i + 1} speed must rise above L${i}`)
    }
  }
  if (at(SPECS, 5).speed >= at(SPECS, 4).speed) {
    errors.push('L6 (Twin Currents) must be slower than L5')
  }
  for (let i = 6; i < LEVEL_COUNT; i++) {
    if (at(SPECS, i).speed < at(SPECS, i - 1).speed) {
      errors.push(`L${i + 1} speed drops below L${i}`)
    }
  }

  for (let i = 0; i < LEVEL_COUNT; i++) {
    const lv = at(levels, i)
    const spec = at(SPECS, i)
    const res = at(results, i)
    const level = lv.level
    const dual = spec.lenB > 0
    const total = spec.lenA + spec.lenB

    // Curve / shape invariants from REFINEMENT_V2 §1.6.
    if (level <= 3 && lv.colors !== 3) {
      errors.push(`L${level} colors ${lv.colors} != 3`)
    }
    if (level >= 4 && level <= 5 && lv.colors !== 4) {
      errors.push(`L${level} colors ${lv.colors} != 4`)
    }
    if (level >= 6 && level <= 8 && lv.colors !== 3) {
      errors.push(`L${level} colors ${lv.colors} != 3`)
    }
    if (level >= 9 && level <= 12 && lv.colors !== 4) {
      errors.push(`L${level} colors ${lv.colors} != 4`)
    }
    if (level >= 13 && lv.colors !== 5) {
      errors.push(`L${level} colors ${lv.colors} != 5`)
    }
    if (level <= 5 && dual) {
      errors.push(`L${level} should be single-lane`)
    }
    if (level === 6 && !dual) {
      errors.push('L6 must be dual-lane')
    }
    if (level >= 7 && !dual) {
      errors.push(`L${level} must be dual-lane`)
    }
    if (level >= 2 && level <= 7 && spec.wild > 0) {
      errors.push(`L${level} has wildcard before L8`)
    }
    if (level === 7 && spec.wild > 0) {
      errors.push('L7 should not have wildcards yet')
    }
    if (level === 8 && spec.wild === 0) {
      errors.push('L8 must introduce wildcard')
    }
    if (level >= 9 && spec.wild === 0) {
      errors.push(`L${level} should include wildcards`)
    }
    if (level >= 7 && spec.veiled === 0) {
      errors.push(`L${level} should include veiled orbs`)
    }
    if (level === 1 && spec.lenA !== 12) {
      errors.push(`L1 length ${spec.lenA} != 12`)
    }
    if (level === 1 && dual) {
      errors.push('L1 must be single-lane')
    }
    if (level === 6 && (spec.lenA !== 10 || spec.lenB !== 10)) {
      errors.push(`L6 should be ~10+10 (is ${spec.lenA}+${spec.lenB})`)
    }
    if (level >= 2 && total < 16) {
      errors.push(`L${level} too short (${total})`)
    }
    if (level <= 24 && total > 48) {
      errors.push(`L${level} too long (${total})`)
    }
    if (level >= 25 && (total < 50 || total > 60)) {
      errors.push(`L25 length ${total} out of 50..60`)
    }

    // Structural queue checks.
    if (level === 1) {
      if (lv.queueA !== '012C*B*10210') {
        errors.push(`L1 tutorial queue changed: ${lv.queueA}`)
      }
      const q = lv.queueA
      if (q.length !== 12) {
        errors.push(`L1 length ${q.length} != 12`)
      }
      if (!isNormalChar(at(q, 0))) {
        errors.push('L1 must start with a normal orb')
      }
      if (at(q, 1) !== '1' || at(q, 2) !== '2') {
        errors.push('L1 combo/resonance lessons must follow amber+teal+violet')
      }
      if (at(q, 3) !== 'C' || at(q, 4) !== '*' || at(q, 5) !== 'B' || at(q, 6) !== '*') {
        errors.push('L1 lesson order must be veiled, wildcard, veiled, wildcard')
      }
      let v = 0
      let w = 0
      for (const ch of q) {
        if (isVeiledChar(ch)) {
          v++
        }
        if (ch === '*') {
          w++
        }
      }
      if (v !== 2) {
        errors.push(`L1 veiled count ${v} != 2`)
      }
      if (w !== 2) {
        errors.push(`L1 wildcard count ${w} != 2`)
      }
      for (let p = q.length - 5; p < q.length; p++) {
        if (!isNormalChar(at(q, p))) {
          errors.push(`L1 trailing orb ${p} must be normal`)
        }
      }
    } else {
      const [veiledA, veiledB] = splitCount(spec.veiled, spec.lenA, spec.lenB)
      const [wildA, wildB] = splitCount(spec.wild, spec.lenA, spec.lenB)
      const errA = validateLane(lv.queueA, spec.lenA, lv.colors, veiledA, wildA)
      if (errA) {
        errors.push(`L${level} lane A: ${errA}`)
      }
      if (dual) {
        const errB = validateLane(lv.queueB, spec.lenB, lv.colors, veiledB, wildB)
        if (errB) {
          errors.push(`L${level} lane B: ${errB}`)
        }
      } else if (lv.queueB !== '') {
        errors.push(`L${level} single-lane must have empty queueB`)
      }
      const errHue = validateOverallHues(lv.queueA, lv.queueB, lv.colors)
      if (errHue) {
        errors.push(`L${level}: ${errHue}`)
      }
    }

    // Solver gate.
    if (!res.cleared) {
      errors.push(`L${level} solver failed: ${res.failure ?? 'unknown'}`)
    }
    if (res.candlesLost !== 0) {
      errors.push(`L${level} loses ${res.candlesLost} candle(s)`)
    }
    if (res.minMargin < MIN_MARGIN) {
      errors.push(`L${level} min margin ${res.minMargin.toFixed(3)}s < ${MIN_MARGIN}s`)
    }
    if (level >= 25) {
      if (spec.veiled === 0 || spec.wild === 0) {
        errors.push('L25 must use all mechanics')
      }
      if (lv.colors !== 5) {
        errors.push('L25 must use 5 colors')
      }
    }
  }
  return Array.from(new Set(errors))
}

function emitLevelsAs(levels: Level[]): string {
  const lines: string[] = []
  lines.push('// Generated by tools/gen-levels.ts - do not edit by hand.')
  lines.push('')
  lines.push(`export const LEVEL_COUNT: i32 = ${LEVEL_COUNT};`)
  lines.push('export const LEVEL_NAMES: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${at(levels, i).name}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push('export const LEVEL_QUEUES_A: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${at(levels, i).queueA}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push('export const LEVEL_QUEUES_B: StaticArray<string> = [')
  for (let i = 0; i < levels.length; i++) {
    lines.push(`  "${at(levels, i).queueB}"${i < levels.length - 1 ? ',' : ''}`)
  }
  lines.push('];')
  lines.push(
    `export const LEVEL_SPEEDS: StaticArray<f32> = [${levels.map((l) => l.speed.toFixed(3)).join(', ')}];`,
  )
  lines.push(
    `export const LEVEL_COLORS: StaticArray<i32> = [${levels.map((l) => l.colors).join(', ')}];`,
  )
  lines.push(
    `export const LEVEL_CANDLES: StaticArray<i32> = [${levels.map((l) => l.candles).join(', ')}];`,
  )
  lines.push('')
  return lines.join('\n')
}

function validateEmittedSource(src: string): string[] {
  const errors: string[] = []
  const expected = [
    'LEVEL_COUNT',
    'LEVEL_NAMES',
    'LEVEL_QUEUES_A',
    'LEVEL_QUEUES_B',
    'LEVEL_SPEEDS',
    'LEVEL_COLORS',
    'LEVEL_CANDLES',
  ]
  const exports = [
    ...src.matchAll(/^export\s+(?:const|let|var|function|class|type|enum)\s+(\w+)/gmu),
  ].map((m) => m[1])
  if (exports.length !== expected.length || exports.some((e, i) => e !== expected[i])) {
    errors.push(`unexpected exports: ${exports.join(', ')}`)
  }
  if (/^\s*import\b/mu.test(src)) {
    errors.push('generated source contains an import')
  }
  for (const name of expected) {
    if (!new RegExp(`^export const ${name}: `, 'mu').test(src)) {
      errors.push(`missing declaration ${name}`)
    }
  }
  const countMatch = src.match(/export const LEVEL_COUNT: i32 = (\d+);/u)
  if (!countMatch || Number(countMatch[1]) !== LEVEL_COUNT) {
    errors.push('LEVEL_COUNT literal is not 25')
  }
  return errors
}

let built: { levels: Level[]; results: SolverResult[] }
try {
  built = buildLevels()
} catch (e) {
  console.error(`FAIL — ${e instanceof Error ? e.message : String(e)}`)
  process.exit(1)
}
const { levels, results } = built
const errors = validateLevels(levels, results)
const source = emitLevelsAs(levels)
errors.push(...validateEmittedSource(source))

const header =
  'lvl name              ln  col  spd    vld wld taps peak/s avg/s lanes margin  time   queueA | queueB'
console.log(header)
for (let i = 0; i < levels.length; i++) {
  const lv = at(levels, i)
  const res = at(results, i)
  const veiled = [...(lv.queueA + lv.queueB)].filter(isVeiledChar).length
  const wild = [...(lv.queueA + lv.queueB)].filter((ch) => ch === '*').length
  const total = lv.queueA.length + lv.queueB.length
  const ok = res.cleared && res.minMargin >= MIN_MARGIN ? 'PASS' : 'FAIL'
  const active = Math.max(0.001, res.totalTime - START_DELAY)
  console.log(
    `${String(lv.level).padStart(3)} ${lv.name.padEnd(17)} ${String(total).padStart(3)} ${String(lv.colors).padStart(3)}  ${lv.speed.toFixed(3)}  ${String(veiled).padStart(3)} ${String(wild).padStart(3)} ${String(res.taps).padStart(4)}  ${res.peakTapsPerSec.toFixed(2).padStart(5)} ${(res.taps / active).toFixed(2).padStart(5)} ${String(res.maxLanes).padStart(5)}  ${res.minMargin.toFixed(3).padStart(6)} ${res.totalTime.toFixed(2).padStart(5)}  ${ok}  ${lv.queueA}${lv.queueB ? ` | ${lv.queueB}` : ''}`,
  )
}

const totalOrbs = levels.reduce((a, lv) => a + lv.queueA.length + lv.queueB.length, 0)
const minMargin = Math.min(...results.map((r) => r.minMargin))
const maxSpeed = Math.max(...levels.map((l) => l.speed))
console.log('')
console.log(
  `levels=${levels.length} totalOrbs=${totalOrbs} maxSpeed=${maxSpeed.toFixed(3)} minMargin=${minMargin.toFixed(3)}s (>=${MIN_MARGIN}s) reaction=${REACTION}s cadence=${CADENCE}s`,
)

if (errors.length > 0) {
  console.error('\nFAIL')
  for (const e of errors) {
    console.error(`  - ${e}`)
  }
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'game')
const outFile = join(outDir, 'levels.as')
mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, source)

console.log(`\nPASS — wrote ${outFile}`)
