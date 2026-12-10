/**
 * Server bots: waypoint fighters that keep the town lively and drive load tests. They play through
 * the same input frames as humans, so they exercise every server path. Bots never keep a lobby
 * awake: the lobby only ticks while a human is connected.
 *
 * They aim like people, not turrets. Each bot has a skill (0 green … 1 sharp) that sets how long
 * it takes to react to a new target, how fast its aim swings onto one (a moving target out-runs a
 * slow hand), how far its aim wanders (so it misses), its rate of fire and its reach, and how long
 * it remembers someone who ducked behind cover (it hunts them; it doesn't shoot through the wall).
 * No bot shoots a rider in the first seconds after they spawn, and only a few bots gang up on one
 * human at a time. Live lobbies field middling bots; the practice town sets the skill from the
 * player's record (a new player meets green bots, a few sharp ones turn up later) and sharpens the
 * bots fighting a player who is on a streak.
 */
import { BTN_CALLOUT, NONE } from '../../../src/experiments/out-west/contract/town.ts'
import type { Grid } from '../../../src/experiments/out-west/ffa/sim/layout.ts'
import { aimRadians } from '../../../src/experiments/out-west/ffa/sim/move.ts'
import { Rng } from '../../../src/experiments/out-west/ffa/sim/rng.ts'
import {
  activePlayers,
  dist2,
  type World,
} from '../../../src/experiments/out-west/ffa/sim/state.ts'
import type { InputFrame, Player } from '../../../src/experiments/out-west/ffa/sim/types.ts'
import {
  type BotBrain,
  eyeOf,
  fightTarget,
  hasLineOfSight3D,
  pickTarget,
  rallyEngage,
  walkToGoal,
} from './bot-behavior.ts'
import { aimFor } from './bot-skill.ts'

const BANK_AT = 300
/** Practice bots bank small carries, so the windows are busy and the town reads as alive. */
const PRACTICE_BANK_AT = 80
const SCAN_TICKS = 4
/** Live lobbies: every bot's skill is this, give or take `LIVE_SKILL_SPREAD`. */
const LIVE_SKILL = 0.55
const LIVE_SKILL_SPREAD = 0.15
/** Practice: one bot in `SHARP_ODDS` is `SHARP_BONUS` better, once the base reaches `SHARP_FROM`. */
const SHARP_BONUS = 0.25
const SHARP_ODDS = 0.2
const SHARP_FROM = 0.35
/** Practice: per kill in the human's current life, the bots fighting them sharpen this much (cap). */
const STREAK_STEP = 0.04
const STREAK_CAP = 0.2
/** Nobody shoots a fresh spawn for this long (ticks): live 3 s (the spawn shield), practice 5 s. */
const SPAWN_GRACE_LIVE = 60
const SPAWN_GRACE_PRACTICE = 100
/** Dev `rally` only: bots further than this from the rally player stop fighting and walk back. */
const RALLY_LEASH = 7
const FIRST_NAMES = ['Dusty', 'Lefty', 'Calamity', 'Doc', 'Mad', 'Silent', 'Coyote', 'Belle']
const LAST_NAMES = ['Malone', 'Hollis', 'Black', 'Starling', 'Pike', 'Varga', 'Crowe', 'Tate']
/** 64 distinct first × last names, ordered so neighbours share neither half. */
const BOT_NAMES: readonly string[] = Array.from(
  { length: FIRST_NAMES.length * LAST_NAMES.length },
  (_, n) => {
    const first = n % FIRST_NAMES.length
    const last = (first + Math.floor(n / FIRST_NAMES.length)) % LAST_NAMES.length
    return `${FIRST_NAMES[first] ?? 'Drifter'} ${LAST_NAMES[last] ?? 'Jones'}`
  },
)

/** The `n`th bot name (64 distinct, then they repeat). */
export const botName = (n: number): string => BOT_NAMES[n % BOT_NAMES.length] ?? 'Drifter'

/** A bot name nobody in `inUse` has, starting from `seed`: unique for up to 64 bots, no suffixes. */
export function freshBotName(seed: number, inUse: ReadonlySet<string>): string {
  for (let i = 0; i < BOT_NAMES.length; i++) {
    const name = botName(seed + i)
    if (!inUse.has(name)) {
      return name
    }
  }
  return botName(seed)
}

export class BotDirector {
  private readonly brains = new Map<number, BotBrain>()
  private readonly rng: Rng
  private grid: Grid | undefined
  /**
   * The practice town's base skill (see `practiceSkill`), or null in a live lobby (middling bots).
   * Brains made after it changes use it.
   */
  practiceSkill: number | null = null
  /** Kills in each player's current life (practice: the bots sharpen against a streak). */
  private readonly streak = new Map<number, number>()
  /**
   * Dev perf harness only (the loopback's `?cluster`): every bot loiters within a few metres of
   * this player and never targets them, so 20+ riders fight on screen around a live camera.
   */
  rally: number = NONE

  constructor(seed: number) {
    this.rng = new Rng(seed ^ 0x5e_ed)
  }

  forget(id: number): void {
    this.brains.delete(id)
    this.streak.delete(id)
  }

  /** The practice record changed (a round finished): every bot re-rolls its skill from the base. */
  reskill(): void {
    for (const b of this.brains.values()) {
      b.skill = this.rollSkill()
      b.aim = aimFor(b.skill)
    }
  }

  /** A bot's skill (tests and dev tools), or null for a player without a brain. */
  skillOf(id: number): number | null {
    return this.brains.get(id)?.skill ?? null
  }

  private rollSkill(): number {
    const base = this.practiceSkill
    if (base === null) {
      return LIVE_SKILL + this.rng.range(-LIVE_SKILL_SPREAD, LIVE_SKILL_SPREAD)
    }
    const sharp = base >= SHARP_FROM && this.rng.next() < SHARP_ODDS ? SHARP_BONUS : 0
    return Math.min(1, Math.max(0, base + sharp + this.rng.range(-0.05, 0.05)))
  }

  private brain(id: number): BotBrain {
    let b = this.brains.get(id)
    if (!b) {
      const skill = this.rollSkill()
      b = {
        skill,
        aim: aimFor(skill),
        aimRad: 0,
        wander: 0,
        wanderGoal: 0,
        wanderAt: 0,
        fireAt: 0,
        burstLeft: 0,
        visible: false,
        lostAt: 0,
        lastSeenX: 0,
        lastSeenZ: 0,
        path: [],
        goal: null,
        replanAt: 0,
        target: -1,
        scanAt: 0,
        strafe: 1,
        seq: 0,
        lastX: 0,
        lastZ: 0,
        stuck: 0,
        slideAt: 0,
      }
      this.brains.set(id, b)
    }
    return b
  }

  /** Last tick's kills, for the streak ramp (the sim clears events at the start of the next step). */
  private readStreaks(w: World): void {
    for (const ev of w.events) {
      if (ev.type === 'kill') {
        this.streak.set(ev.victim, 0)
        if (ev.killer !== NONE && ev.killer !== ev.victim) {
          this.streak.set(ev.killer, (this.streak.get(ev.killer) ?? 0) + 1)
        }
      }
    }
  }

  /** One input frame for every bot in the world this tick. */
  frames(w: World, out: (InputFrame | null)[]): void {
    if (this.grid !== w.grid) {
      this.grid = w.grid
      for (const brain of this.brains.values()) {
        brain.path = []
        brain.replanAt = 0
      }
    }
    if (this.practiceSkill !== null) {
      this.readStreaks(w)
    }
    for (const p of activePlayers(w)) {
      if (p.bot) {
        out[p.id] = this.think(w, p)
      }
    }
  }

  private bankAt(): number {
    return this.practiceSkill === null ? BANK_AT : PRACTICE_BANK_AT
  }

  /** Bots fighting each human right now (not counting `self`). */
  private packs(w: World, self: number): Map<number, number> {
    const out = new Map<number, number>()
    for (const [id, b] of this.brains) {
      const q = b.target >= 0 ? w.players[b.target] : null
      if (id !== self && q && !q.bot && q.alive) {
        out.set(q.id, (out.get(q.id) ?? 0) + 1)
      }
    }
    return out
  }

  /**
   * Every few ticks: keep the target while it's in sight; if it ducked behind cover, remember where
   * for a while (and hold fire); else pick the nearest one in sight. A new target costs the bot its
   * reaction time; one that reappears from cover costs half of it.
   */
  private scan(w: World, p: Player, b: BotBrain): void {
    b.scanAt = w.tick + SCAN_TICKS
    const old = b.target >= 0 ? w.players[b.target] : null
    const keep = (b.aim.range + 3) ** 2
    if (old?.alive && old.showdown < 0 && dist2(p.x, p.z, old.x, old.z) < keep) {
      if (hasLineOfSight3D(w, eyeOf(p), eyeOf(old))) {
        if (!b.visible) {
          b.visible = true
          b.fireAt = Math.max(b.fireAt, w.tick + (b.aim.reactTicks >> 1))
        }
        b.lastSeenX = old.x
        b.lastSeenZ = old.z
        return
      }
      if (b.visible) {
        b.visible = false
        b.lostAt = w.tick
      }
      if (w.tick - b.lostAt < b.aim.memoryTicks) {
        return
      }
    }
    const grace = this.practiceSkill === null ? SPAWN_GRACE_LIVE : SPAWN_GRACE_PRACTICE
    const q = pickTarget({ w, p, b, pack: this.packs(w, p.id), grace, spare: this.rally })
    b.target = q ? q.id : -1
    b.visible = q !== null
    if (!q) {
      return
    }
    b.lastSeenX = q.x
    b.lastSeenZ = q.z
    b.burstLeft = b.aim.burst
    b.fireAt = w.tick + b.aim.reactTicks + this.rng.int(0, 3)
    if (old?.id !== q.id) {
      // the hand starts from wherever the bot was looking
      b.aimRad = aimRadians(p.aim)
    }
    this.sharpen(b, q)
  }

  /** Practice: against a human on a streak the bot sharpens (its own skill against anyone else). */
  private sharpen(b: BotBrain, q: Player): void {
    if (this.practiceSkill === null) {
      return
    }
    const boost = q.bot ? 0 : Math.min(STREAK_CAP, STREAK_STEP * (this.streak.get(q.id) ?? 0))
    b.aim = aimFor(b.skill + boost)
  }

  private think(w: World, p: Player): InputFrame {
    const b = this.brain(p.id)
    const f: InputFrame = {
      seq: ++b.seq & 0xff_ff,
      moveX: 0,
      moveZ: 0,
      aim: p.aim,
      buttons: 0,
      viewTime: w.tick - 1,
    }
    if (!p.alive || p.showdown >= 0) {
      b.path = []
      if (!p.alive) {
        b.target = -1
        b.visible = false
      }
      return f
    }
    if (p.calledBy !== NONE) {
      // Accept most call-outs: press, release, press.
      f.buttons = (w.tick + p.id) % 2 === 0 && p.id % 4 !== 0 ? BTN_CALLOUT : 0
      return f
    }
    if (p.channel) {
      // Stand still while banking or opening a box.
      return f
    }
    if (w.tick >= b.scanAt) {
      this.scan(w, p, b)
    }
    const q = b.target >= 0 ? w.players[b.target] : null
    const host = this.rally === NONE ? null : w.players[this.rally]
    const straying = host?.alive === true && dist2(p.x, p.z, host.x, host.z) > RALLY_LEASH ** 2
    if (q?.alive && p.carried < this.bankAt() * 2 && !straying) {
      fightTarget({ w, p, b, q, f }, this.rng)
      if (host) {
        rallyEngage(p, b, f, { host, rng: this.rng })
      }
    } else {
      if (
        straying &&
        host &&
        b.goal &&
        dist2(b.goal.x, b.goal.z, host.x, host.z) > RALLY_LEASH ** 2
      ) {
        b.replanAt = 0
      }
      walkToGoal(w, p, b, { f, rng: this.rng, rally: this.rally, bankAt: this.bankAt() })
    }
    return f
  }
}
