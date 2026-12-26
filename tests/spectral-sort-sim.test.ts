import { describe, expect, test as it } from 'bun:test'
import { Bot } from '../src/experiments/spectral-sort/simulation/bot.ts'
import {
  EV_BOSS,
  EV_BREACH,
  EV_FREED,
  EV_GAP,
  EV_LOSE,
  EV_MATCH,
  EV_MISS,
  EV_POP,
} from '../src/experiments/spectral-sort/simulation/events.ts'
import {
  KIND_BOSS,
  KIND_CHAINED,
  KIND_PLAIN,
  KIND_VEILED,
  KIND_WILD,
  Line,
  SPACING,
} from '../src/experiments/spectral-sort/simulation/line.ts'
import {
  Level,
  LOST,
  POWER_BEAM,
  POWER_BURST,
  POWER_REVERSE,
  POWER_SLOW,
  Sim,
  STEP,
  WON,
} from '../src/experiments/spectral-sort/simulation/sim.ts'
import { Track } from '../src/experiments/spectral-sort/simulation/track.ts'

function straight(): Track {
  return new Track([-20, 0, 4, 0, 0, 0, 4, 0, 20, 0, 4, 0])
}

/** A quiet level: nothing enters and nothing walks. */
function still(close = false): Sim {
  const lv = new Level()
  lv.tracks = [straight()]
  if (close) {
    lv.tracks.push(new Track([-20, 0, 2, 0, 0, 0, 2, 0, 20, 0, 2, 0]))
  }
  lv.total = 0
  lv.speed = 0
  lv.rush = 0
  lv.colors = 5
  const s = new Sim(lv)
  put(s.lines[0], '4', 1) // keeps the level from being won
  return s
}

/** Adds touching ghosts behind the rest. The first letter leads and stands at d. */
function put(line: Line, colors: string, d: number): void {
  for (let i = 0; i < colors.length; i++) {
    const g = line.make(colors.charCodeAt(i) - 48, KIND_PLAIN, 0)
    g.d = d - i * SPACING
    let at = 0
    while (at < line.count && line.ghosts[at].d > g.d) {
      at++
    }
    line.insert(at, g)
  }
}

function tick(s: Sim, seconds: number): void {
  const n = Math.round(seconds / STEP)
  for (let i = 0; i < n; i++) {
    s.step()
  }
}

/** Shoots a color at the ghost with an index and waits for the result. */
function shootAt(s: Sim, i: number, color: number, side = 0): void {
  const t = s.lines[0].track
  t.at(s.lines[0].ghosts[i].d + side)
  s.aim(t.x, t.z)
  s.held = color
  s.fire()
  tick(s, 0.6)
}

function count(s: Sim, kind: number): number {
  let n = 0
  for (let i = 0; i < s.events.count; i++) {
    if (s.events.get(i).kind === kind) {
      n++
    }
  }
  return n
}

function letters(line: Line): string {
  let r = ''
  for (let i = 0; i < line.count; i++) {
    r += line.ghosts[i].color.toString()
  }
  return r
}

const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol)

function play(seed: number): Sim {
  const lv = new Level()
  lv.tracks = [
    new Track([-9, 0, -4, 0, 7, 0, -4, 0, 7, 0, 4, 0, -7, 0, 4, 0, -6, 0, -1.5, 0, 4, 0, -1.6, 0]),
  ]
  lv.seed = seed
  lv.total = 45
  lv.lanternZ = 1.4
  const s = new Sim(lv)
  const bot = new Bot(s, 0.62, 0.02, seed)
  for (let i = 0; i < 120 * 240 && s.state === 0; i++) {
    bot.step(STEP)
    s.events.clear()
  }
  return s
}

describe('track', () => {
  it('samples a curve at equal distances', () => {
    const t = new Track([-6, 0, 0, 0, 0, 0, 5, 0, 6, 0, 0, 0])
    t.at(1)
    let x = t.x
    let z = t.z
    for (let d = 1.5; d < t.length; d += 0.5) {
      t.at(d)
      near(Math.hypot(t.x - x, t.z - z), 0.5, 0.02)
      near(Math.hypot(t.tx, t.tz), 1, 0.0001)
      x = t.x
      z = t.z
    }
  })
})
describe('line', () => {
  it('the front part rolls back and closes a gap between different colors', () => {
    const line = new Line(straight())
    put(line, '01', 12)
    put(line, '23', 5)
    const front = line.ghosts[0].d
    for (let i = 0; i < 30; i++) {
      line.move(0, STEP)
    }
    expect(line.ghosts[0].d).toBeLessThan(front)
    expect(line.rushing).toBe(false)
    for (let i = 0; i < 270; i++) {
      line.move(0, STEP)
    }
    near(line.ghosts[2].d, 5, 0.001)
    for (let i = 0; i + 1 < line.count; i++) {
      near(line.ghosts[i].d - line.ghosts[i + 1].d, SPACING, 0.001)
    }
  })
  it('equal colors at a gap pull the front part back as one body', () => {
    const line = new Line(straight())
    put(line, '10', 12)
    put(line, '02', 6)
    for (let i = 0; i < 240; i++) {
      line.move(0, STEP)
    }
    near(line.ghosts[1].d, 6 + SPACING, 0.001)
    near(line.ghosts[0].d, 6 + 2 * SPACING, 0.001)
  })
  it('reverse walks everything back without overlap', () => {
    const line = new Line(straight())
    put(line, '012', 9)
    put(line, '34', 4)
    for (let i = 0; i < 400; i++) {
      line.move(-0.01, STEP)
    }
    near(line.ghosts[0].d, 5, 0.001)
    for (let i = 0; i + 1 < line.count; i++) {
      expect(line.ghosts[i].d - line.ghosts[i + 1].d).toBeGreaterThanOrEqual(SPACING - 0.001)
    }
  })
})
describe('shot', () => {
  it('joins in front or behind the ghost that it hits', () => {
    let s = still()
    put(s.lines[0], '01', 20)
    shootAt(s, 0, 3, 0.4)
    expect(letters(s.lines[0])).toBe('3014')
    s = still()
    put(s.lines[0], '01', 20)
    shootAt(s, 0, 3, -0.4)
    expect(letters(s.lines[0])).toBe('0314')
  })
  it('joining never makes a neighbor jump', () => {
    const s = still()
    put(s.lines[0], '0123', 20)
    s.lines[0].track.at(18.6)
    s.aim(s.lines[0].track.x, s.lines[0].track.z)
    s.held = 3
    s.fire()
    let last = s.lines[0].ghosts[0].d
    for (let i = 0; i < 90; i++) {
      s.step()
      expect(Math.abs(s.lines[0].ghosts[0].d - last)).toBeLessThan(0.09)
      last = s.lines[0].ghosts[0].d
    }
    expect(s.lines[0].count).toBe(6)
  })
  it('a miss ends the combo and costs no candle', () => {
    const s = still()
    s.streak = 4
    s.aim(0, -5)
    s.fire()
    tick(s, 1)
    expect(count(s, EV_MISS)).toBe(1)
    expect(s.streak).toBe(0)
    expect(s.candles).toBe(3)
  })
  it('a tunnel hides ghosts from shots', () => {
    const s = still()
    s.lines[0].track = new Track([-20, 0, 4, 1, 0, 0, 4, 1, 20, 0, 4, 1])
    put(s.lines[0], '000', 20)
    expect(s.trace(0, 0, 0, 1, 30)).toBe(false)
  })
  it('a shot through a gap earns a bonus', () => {
    const s = still(true)
    put(s.lines[1], '01', 23)
    put(s.lines[1], '23', 17)
    put(s.lines[0], '01', 20)
    s.aim(0, 4)
    s.fire()
    tick(s, 0.5)
    expect(count(s, EV_GAP)).toBe(1)
  })
})
describe('match', () => {
  it('three of a color are freed and score', () => {
    const s = still()
    put(s.lines[0], '1002', 20)
    shootAt(s, 1, 0)
    expect(letters(s.lines[0])).toBe('124')
    expect(count(s, EV_POP)).toBe(3)
    expect(s.score).toBe(30)
  })
  it('a matching gap makes a chain reaction worth more', () => {
    const s = still()
    put(s.lines[0], '3110012', 22)
    shootAt(s, 3, 0)
    tick(s, 1)
    expect(letters(s.lines[0])).toBe('324')
    expect(count(s, EV_MATCH)).toBe(2)
    expect(s.combo).toBe(2)
    expect(s.score).toBe(30 + 180)
  })
  it('ghosts across an open gap do not match', () => {
    const s = still()
    put(s.lines[0], '10', 22)
    put(s.lines[0], '02', 14)
    s.lines[0].ghosts[1].kind = KIND_VEILED
    shootAt(s, 2, 0)
    expect(count(s, EV_POP)).toBe(0)
  })
  it('a wild ghost beside a complete group stays on the path', () => {
    for (const [colors, wild, target] of [
      ['1123', 2, 0],
      ['3211', 1, 3],
    ] as const) {
      const s = still()
      put(s.lines[0], colors, 20)
      const w = s.lines[0].ghosts[wild]
      w.kind = KIND_WILD
      shootAt(s, target, 1)
      const left = s.lines[0].ghosts.slice(0, s.lines[0].count)
      expect(left).toContain(w)
      expect(left.filter((g) => g.color === 1 && g !== w).length).toBe(0)
    }
  })
  it('the aim shows only the ghosts that the match frees', () => {
    for (const [colors, wild, target] of [
      ['2113', 0, 2],
      ['3112', 3, 1],
    ] as const) {
      const s = still()
      put(s.lines[0], colors, 20)
      s.lines[0].ghosts[wild].kind = KIND_WILD
      const t = s.lines[0].track
      t.at(s.lines[0].ghosts[target].d)
      s.aim(t.x, t.z)
      s.held = 1
      expect(s.landing()).toBe(3)
      expect([s.landLo, s.landHi]).toEqual([1, 2])
    }
  })
  it('a wild ghost between two of a group leaves with it', () => {
    const s = still()
    put(s.lines[0], '1121', 20)
    const w = s.lines[0].ghosts[2]
    w.kind = KIND_WILD
    shootAt(s, 0, 1)
    expect(s.lines[0].ghosts.slice(0, s.lines[0].count)).not.toContain(w)
  })
  it('a match never frees a ghost in another color', () => {
    const s = still()
    put(s.lines[0], '1321', 20)
    s.lines[0].ghosts[1].kind = KIND_WILD // its own color is 3
    s.lines[0].ghosts[2].kind = KIND_WILD
    shootAt(s, 0, 1)
    const freed: number[] = []
    for (let i = 0; i < s.events.count; i++) {
      const e = s.events.get(i)
      if (e.kind === EV_POP) {
        freed.push(e.a)
      }
    }
    expect(freed.length).toBeGreaterThanOrEqual(3)
    expect(new Set(freed)).toEqual(new Set([1]))
  })
  it('a wild ghost completes a group', () => {
    const s = still()
    put(s.lines[0], '1302', 20)
    s.lines[0].ghosts[1].kind = KIND_WILD
    shootAt(s, 2, 0)
    expect(letters(s.lines[0])).toBe('124')
  })
  it('a chained ghost needs two matches', () => {
    const s = still()
    put(s.lines[0], '1002', 20)
    s.lines[0].ghosts[1].kind = KIND_CHAINED
    shootAt(s, 2, 0)
    expect(letters(s.lines[0])).toBe('1024')
    expect(s.lines[0].ghosts[1].kind).toBe(KIND_PLAIN)
    expect(count(s, EV_FREED)).toBe(1)
  })
  it('a match beside a veil lifts it', () => {
    const s = still()
    put(s.lines[0], '3001', 20)
    s.lines[0].ghosts[0].kind = KIND_VEILED
    shootAt(s, 1, 0, -0.1)
    expect(s.lines[0].ghosts[0].kind).toBe(KIND_PLAIN)
  })
})
describe('powers and Banish', () => {
  it('slow and reverse change the pace', () => {
    const s = still()
    s.level.speed = 1
    put(s.lines[0], '1002', 20)
    tick(s, 0.1)
    const normal = s.pace(0)
    s.lines[0].ghosts[1].power = POWER_SLOW
    shootAt(s, 1, 0)
    expect(s.pace(0)).toBeLessThan(normal * 0.5)
  })
  it('a freed reverse ghost sends the line back', () => {
    const s = still()
    s.level.speed = 1
    put(s.lines[0], '1002', 20)
    s.lines[0].ghosts[1].power = POWER_REVERSE
    shootAt(s, 1, 0)
    expect(s.pace(0)).toBeLessThan(0)
  })
  it('a burst frees the ghosts around it', () => {
    const s = still()
    put(s.lines[0], '31002123', 24)
    s.lines[0].ghosts[2].power = POWER_BURST
    shootAt(s, 2, 0)
    expect(s.lines[0].count).toBeLessThan(5)
  })
  it('Banish needs a full charge, can be canceled, and then clears an area', () => {
    const s = still()
    put(s.lines[0], '0123012', 23)
    expect(s.arm()).toBe(false)
    s.charge = 1
    expect(s.arm()).toBe(true)
    expect(s.arm()).toBe(true)
    expect(s.armed).toBe(false)
    expect(s.charge).toBe(1)
    s.arm()
    shootAt(s, 3, 0)
    expect(s.charge).toBe(0)
    expect(s.lines[0].count).toBeLessThan(5)
  })
})
describe('shots in the air', () => {
  it('three shots can fly, and no more', () => {
    const s = still()
    for (let i = 0; i < 4; i++) {
      s.aim(-20, 0)
      Reflect.set(s, 'cool', 0)
      expect(s.fire()).toBe(i < 3)
    }
    expect(s.flights.length).toBe(3)
  })
  it('a second landing does not stop the first', () => {
    const s = still()
    put(s.lines[0], '3110012', 22)
    for (let i = 0; i < 4; i++) {
      s.aim(-20, 0)
      s.fire()
      tick(s, 0.18)
    }
    tick(s, 2)
    expect(s.shots).toBeGreaterThanOrEqual(3)
    expect(s.flights.length).toBe(0)
  })
})
describe('run', () => {
  it('a breach costs one candle without pushback and the third one ends the run', () => {
    const s = still()
    s.level.speed = 1
    const line = s.lines[0]
    line.remove(0) // remove the placeholder ghost from still()
    put(line, '012301', line.track.length - 0.1)
    tick(s, 0.35)
    expect(s.candles).toBe(2)
    expect(s.escaped).toBe(1)
    expect(s.reverse).toBe(0)
    const frontAfterFirst = line.ghosts[0].d
    tick(s, 0.25)
    expect(line.ghosts[0].d).toBeGreaterThan(frontAfterFirst)
    while (s.state !== LOST && s.time < 10) {
      s.step()
    }
    expect(count(s, EV_BREACH)).toBe(3)
    expect(s.candles).toBe(0)
    expect(s.state).toBe(LOST)
    const leftAtLoss = line.count
    const frontAtLoss = line.ghosts[0].d
    tick(s, 0.5)
    expect(line.ghosts[0].d).toBeGreaterThan(frontAtLoss)
    tick(s, 3.0)
    expect(line.count).toBe(0)
    expect(s.escaped).toBe(6)
    expect(leftAtLoss).toBe(3)
    expect(count(s, EV_BREACH)).toBe(3)
  })
  it('a gap that closes while the line walks back still makes a chain', () => {
    const s = still()
    const l = s.lines[0]
    put(l, '01', 24)
    put(l, '11', 20)
    s.reverse = 1.7
    tick(s, 3)
    expect(count(s, EV_MATCH)).toBe(1)
  })
  it('two gaps that close together both match', () => {
    const s = still()
    const l = s.lines[0]
    put(l, '011', 26)
    put(l, '1', 22)
    put(l, '22', 22 - SPACING)
    put(l, '23', 18)
    s.reverse = 2.6
    tick(s, 4)
    expect(count(s, EV_MATCH)).toBe(2)
  })
  it('a shot at the back of a waiting part is not a chain', () => {
    const s = still()
    const l = s.lines[0]
    put(l, '011', 24)
    put(l, '3', 12)
    l.track.at(l.ghosts[2].d - 0.45)
    s.held = 1
    s.aim(l.track.x, l.track.z)
    tick(s, 0.1)
    s.fire()
    tick(s, 0.6)
    expect(count(s, EV_MATCH)).toBe(1)
    expect(s.score).toBe(30)
  })
  it('a run on a used endless level starts again with three colors', () => {
    const lv = new Level()
    lv.tracks = [straight()]
    lv.endless = true
    lv.colors = 5
    lv.speed = 1
    const s = new Sim(lv)
    tick(s, 4)
    expect(s.colors).toBe(3)
    expect(s.held).toBeLessThan(3)
    expect(s.next).toBeLessThan(3)
    expect(lv.colors).toBe(5)
  })
  it('the boss leads, is hurt by matches beside it, and gives up', () => {
    const s = still()
    const line = s.lines[0]
    const b = line.make(0, KIND_BOSS, 0)
    s.level.boss = 1
    b.d = 24
    b.span = 1.5
    b.health = 1
    line.insert(0, b)
    put(line, '0012', 24 - 1.25 * SPACING)
    const at = line.ghosts[1]
    line.track.at(at.d)
    s.held = 0
    s.aim(line.track.x, line.track.z)
    s.fire()
    tick(s, 1.2)
    expect(count(s, EV_BOSS)).toBeGreaterThanOrEqual(2)
    expect(line.ghosts[0].kind === KIND_BOSS).toBe(false)
  })
})
describe('door and breaches', () => {
  it('a ghost in front of the boss slips through and the boss keeps walking forward', () => {
    const s = still()
    s.level.speed = 1
    const line = s.lines[0]
    line.remove(0)
    put(line, '0123', 20.25)
    const b = line.make(0, KIND_BOSS, 0)
    b.d = 21.5
    b.span = 1.5
    b.health = 3
    line.insert(0, b)
    const front = line.make(1, 0, 0)
    front.d = line.track.length + 0.1
    line.insert(0, front)
    const before = line.count
    const bossBefore = b.d
    tick(s, 0.05)
    expect(count(s, EV_BREACH)).toBe(1)
    expect(s.candles).toBe(2)
    expect(s.escaped).toBe(1)
    expect(s.reverse).toBe(0)
    expect(line.boss).toBe(0)
    expect(line.count).toBe(before - 1)
    expect(line.ghosts[0].d).toBeGreaterThan(bossBefore)
  })
  it('the boss reaching the door snuffs all remaining candles and preserves hostHealth', () => {
    const s = still()
    const line = s.lines[0]
    put(line, '0123', line.track.length - 1.5)
    const b = line.make(0, KIND_BOSS, 0)
    b.d = line.track.length + 0.05
    b.span = 1.55
    b.health = 3
    line.insert(0, b)
    tick(s, 0.05)
    expect(s.candles).toBe(0)
    expect(s.state).toBe(LOST)
    expect(count(s, EV_BREACH)).toBe(1)
    expect(s.escaped).toBe(1)
    expect(s.hostHealth).toBe(3)
    expect(s.events.get(s.events.count - 1).kind).toBe(EV_LOSE)
  })
  it('a shot joining at the front of the door resolves its match before breaching', () => {
    const s = still()
    const line = s.lines[0]
    put(line, '0012', line.track.length - 0.1)
    const g = line.make(0, 0, 0)
    g.d = line.track.length + 0.05
    g.size = 0
    g.joining = true
    line.insert(0, g)
    tick(s, 0.2)
    expect(s.candles).toBe(3)
    expect(count(s, EV_BREACH)).toBe(0)
    expect(count(s, EV_MATCH)).toBe(1)
  })
  it('the last single ghost slipping through wins if candles remain, or loses on the last candle', () => {
    const winCase = still()
    winCase.lines[0].remove(0)
    winCase.level.total = 1
    Reflect.set(winCase, 'spawned', [1])
    put(winCase.lines[0], '0', winCase.lines[0].track.length + 0.05)
    winCase.step()
    expect(winCase.candles).toBe(2)
    expect(winCase.state).toBe(WON)

    const loseCase = still()
    loseCase.lines[0].remove(0)
    loseCase.level.total = 1
    Reflect.set(loseCase, 'spawned', [1])
    loseCase.candles = 1
    put(loseCase.lines[0], '0', loseCase.lines[0].track.length + 0.05)
    loseCase.step()
    expect(loseCase.candles).toBe(0)
    expect(loseCase.state).toBe(LOST)
  })
})
describe('run invariants', () => {
  it('the lantern holds only colors that are on the board', () => {
    const s = still()
    s.held = 0
    s.next = 1
    tick(s, 0.05)
    expect(s.held).toBe(4)
    expect(s.next).toBe(4)
  })
  it('the same seed gives the same run', () => {
    expect(play(7).hash()).toBe(play(7).hash())
    expect(play(7).hash()).not.toBe(play(8).hash())
  })
  it('frame rate does not change the result', () => {
    const a = still()
    const b = still()
    a.level.speed = 1
    b.level.speed = 1
    put(a.lines[0], '0011223', 15)
    put(b.lines[0], '0011223', 15)
    for (let i = 0; i < 120; i++) {
      a.advance(1.0 / 30.0 + 0.000_000_1)
    }
    for (let i = 0; i < 480; i++) {
      b.advance(1.0 / 120.0 + 0.000_000_025)
    }
    expect(a.hash()).toBe(b.hash())
  })
  it('a careful bot wins a normal level', () => {
    let wins = 0
    for (let i = 1; i <= 5; i++) {
      if (play(i).state === WON) {
        wins++
      }
    }
    expect(wins).toBeGreaterThanOrEqual(4)
  })
})

describe('orders of the boss, the door and the start', () => {
  /** A boss with nine ghosts behind it, and the number of the next order. */
  function court(orders = 0) {
    const s = still()
    s.level.boss = 3
    const line = s.lines[0]
    const boss = line.make(0, KIND_BOSS, 0)
    boss.d = 30
    boss.health = 3
    line.insert(0, boss)
    put(line, '012012012', 30 - SPACING * 1.5)
    const inner = s as unknown as { bossWait: number; orders: number }
    inner.bossWait = 0
    inner.orders = orders
    const hidden = () => line.ghosts.flatMap((g, k) => (g.kind === KIND_VEILED ? [k] : []))
    return { s, line, inner, hidden }
  }

  it('the boss hides three ghosts, but never the ones beside it, and only for a time', () => {
    const { s, inner, hidden } = court()
    s.step()
    expect(hidden()).toEqual([4, 6, 8])
    inner.bossWait = 0
    s.step()
    expect(hidden()).toEqual([])
  })

  it('the boss gives no order while a shot is on its way', () => {
    const { s, hidden } = court()
    s.aim(0, -5)
    s.fire()
    s.step()
    expect(hidden()).toEqual([])
    tick(s, 3)
    expect(hidden().length).toBe(3)
  })

  it('True Sight lifts all veils and no order of the boss can hide a ghost again', () => {
    const { s, line, inner, hidden } = court()
    s.step()
    put(line, '3', 5)
    put(line, '33', 5 - SPACING)
    const at = line.ghosts.findIndex((g) => g.color === 3)
    line.ghosts[at].power = POWER_BEAM
    const inside = s as unknown as {
      clear: (i: number, lo: number, hi: number, strong: boolean) => number
    }
    inside.clear(0, at, at + 2, false)
    expect(hidden()).toEqual([])
    inner.orders = 0
    inner.bossWait = 0
    s.step()
    expect(hidden()).toEqual([])
  })

  it('quick shots hold the boss back only for a moment', () => {
    const { s, inner } = court()
    for (let i = 0; i < 3 * 120; i++) {
      s.aim(0, -5)
      s.fire()
      s.step()
    }
    expect(inner.orders).toBeGreaterThan(0)
  })

  it('the veils go when the boss gives up', () => {
    const { s, line, hidden } = court()
    s.step()
    expect(hidden().length).toBe(3)
    line.ghosts[line.boss].health = 0
    s.step()
    expect(line.boss).toBe(-1)
    expect(hidden()).toEqual([])
  })

  it('what the screen shows does not change the ghosts that come', () => {
    const colors = (sees: (x: number) => boolean) => {
      const lv = new Level()
      lv.tracks = [straight()]
      lv.seed = 5
      lv.total = 200
      const s = new Sim(lv)
      s.sees = sees
      tick(s, 40)
      return s.lines[0].ghosts.map((g) => g.color).join('')
    }
    expect(colors((x) => x < -4)).toBe(colors(() => true))
  })

  it('ghosts that reach the door do not count as freed', () => {
    const s = still()
    put(s.lines[0], '012012', s.lines[0].track.length + 0.1)
    s.step()
    expect(s.candles).toBe(s.level.candles - 1)
    expect(s.reverse).toBe(0)
    expect([s.freed, s.escaped]).toEqual([0, 1])
  })

  it('the lantern starts with two colors', () => {
    for (let seed = 1; seed < 60; seed++) {
      const lv = new Level()
      lv.tracks = [straight()]
      lv.seed = seed
      const s = new Sim(lv)
      expect(s.held).not.toBe(s.next)
    }
  })

  it('the wisp only comes where the player can see it', () => {
    const s = still()
    const asked: number[] = []
    s.sees = (x) => {
      asked.push(x)
      return x < 0
    }
    for (let i = 0; i < 6000 && s.wispLeft <= 0; i++) {
      s.step()
    }
    expect(asked.length).toBeGreaterThan(0)
    expect(s.wispX).toBeLessThan(0)
  })
})
