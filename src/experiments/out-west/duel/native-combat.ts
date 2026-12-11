import type { Vec3 } from 'playcanvas'
import type { DuelOutcome } from '../data/economy.ts'
import { FEEL } from '../data/feel.ts'
import {
  ASSIST_MS,
  BOSS_PHASE2,
  BOSS_STRIKE_INTERVAL,
  legendDraw,
  RIFLEMAN,
  TOUCH_ALLOWANCE_MS,
} from '../data/outlaws.ts'
import type { Press } from '../engine/input.ts'
import { save } from '../save.ts'
import type { Verdict } from './clock.ts'
import { type EnemyShot, planShots, shotsBefore } from './judge.ts'
import { fakeOut } from './native-arenas.ts'
import { V } from './native-camera.ts'
import type { NativeDirector } from './native-director.ts'
import { headOf } from './native-framing.ts'
import {
  dropEnemyProps,
  duelShot,
  enemyShot,
  type PendingCard,
  plannedShot,
  screenPos,
} from './native-moments.ts'
import {
  beginBossWound,
  beginCoward,
  beginLose,
  beginWin,
  bookResult,
  focusRemaining,
  killEnemyAnim,
  killRifleman,
  lateDraw,
  missFx,
  playerFireFx,
  recordBest,
  showResult,
} from './native-outcome.ts'
import { callMoment, enterWait, strike } from './native-standoff.ts'
export const STEADY_MS = 800
export function resetAttempt(d: NativeDirector): void {
  d.stalled = 0
  d.stallHeckled = false
  d.speed = 0
  d.hatShot = false
  d.handShot = false
  d.secondChance = false
}
export function wait(d: NativeDirector): void {
  const outlaw = d.outlaw
  if (!outlaw) {
    return
  }
  d.enter('wait')
  d.c.hud.hideCard()
  d.shots = 0
  d.fakes = 0
  d.reactionMs = null
  d.lateMs = null
  d.callTime = 0
  d.plan = null
  d.bellScheduled = false
  d.bellAt = 0
  d.steadyUntil = Math.max(d.steadyUntil, performance.now() + STEADY_MS)
  const boss = outlaw.gimmick === 'boss'
  const bossClock = boss && d.bossPhase === 1
  const waitRange = boss && d.bossPhase === 2 ? [1.5, 4] : outlaw.wait
  const forced = outlaw.gimmick === 'piano' ? ['piano-stop'] : []
  if (outlaw.gimmick === 'coin' && Math.random() < 0.7) {
    forced.push('coin')
  }
  d.duel = d.clock.standoff({
    level: d.level,
    waitMs: [(waitRange[0] ?? 1.5) * 1000, (waitRange[1] ?? 4) * 1000],
    fakeChance: outlaw.fakeChance,
    maxFakes: boss || d.riflemanAlive ? FEEL.maxFakesBoss : FEEL.maxFakes,
    cues: bossClock ? ['miscount'] : outlaw.fakes,
    forced,
    sequence: bossClock
      ? {
          cues: ['strike:6', 'strike:7', 'strike:8', 'strike:9', 'strike:10', 'strike:11'],
          intervalMs: [BOSS_STRIKE_INTERVAL[0] * 1000, BOSS_STRIKE_INTERVAL[1] * 1000],
        }
      : null,
    touch: d.c.input.touch,
  })
  const idle = ({ drunk: 'Idle_Drunk', shaky: 'Idle_Shaky' } as Record<string, string>)[
    outlaw.gimmick
  ]
  d.enemy?.idle(idle ?? 'Idle_Character')
  d.player?.play('Idle_Gun')
  d.enemy?.play('Idle_Gun')
  if (outlaw.gimmick === 'cards' || outlaw.gimmick === 'windy') {
    d.atmosphere.cue(outlaw.gimmick === 'cards' ? 'cards' : 'gust', d.enemy)
  }
  enterWait(d)
}
function planLocal(d: NativeDirector, now: number): void {
  const outlaw = d.outlaw
  const bossP2 = d.bossPhase === 2
  if (d.c.save.settings.assist) {
    d.c.save.assistUsed = true
  }
  let draw = bossP2 ? BOSS_PHASE2.draw : outlaw.draw
  let jitter = bossP2 ? BOSS_PHASE2.jitter : outlaw.jitter
  if (d.c.save.legend) {
    draw = legendDraw(d.level)
    jitter = 0
  }
  d.plan = planShots(
    now,
    {
      draw,
      jitter,
      accuracy: outlaw.accuracy,
      assist:
        (d.c.save.settings.assist ? ASSIST_MS : 0) + (d.c.input.touch ? TOUCH_ALLOWANCE_MS : 0),
      twoGuns: outlaw.gimmick === 'two-guns',
      rifleman: d.riflemanAlive ? RIFLEMAN : null,
      secondShotMs: FEEL.secondShotMs,
      delmerGapMs: FEEL.delmerGapMs,
    },
    Math.random,
  )
}
export function call(d: NativeDirector): void {
  if (d.phase !== 'wait' && !d.remote) {
    return
  }
  const now = d.frameStart ?? performance.now()
  d.callTime = d.bellScheduled ? d.bellAt : now
  d.enter('call')
  d.player?.play('Draw', 0.03)
  d.enemy?.play('Draw', 0.03)
  if (!d.dailyModifiers.includes('no-bell')) {
    d.arenas.toll()
    if (!d.bellScheduled) {
      d.c.audio.call()
    }
    d.c.hud.call('DRAW!', FEEL.callHoldMs)
  }
  d.c.audio.heartbeat(0)
  if (!(d.ranked || d.remote)) {
    planLocal(d, now)
  }
  callMoment(d)
}
export function playCue(d: NativeDirector, cue: string): void {
  if (d.phase !== 'wait' && !d.remote) {
    return
  }
  if (cue.startsWith('strike:')) {
    strike(d, Number(cue.slice('strike:'.length)) || 6)
    return
  }
  d.fakes++
  fakeOut(d, cue)
}
function earlyShot(d: NativeDirector, input: Press): void {
  if (input.t < d.steadyUntil) {
    d.c.hud.fake('steady…', Math.max(300, d.steadyUntil - input.t))
    return
  }
  const bell = d.bellScheduled ? d.bellAt : d.clock.callAt()
  const callAt = d.phase === 'wait' ? bell : null
  const early = callAt === null ? -1 : Math.min(-1, performance.now() - callAt)
  if (d.duel < 0) {
    d.wait()
  }
  d.m.cowardEarlyMs = early < -1 ? -early : null
  d.clock.shot(0, null)
  if (!d.ranked) {
    d.resolve('coward', early)
  }
}
export function handlePress(d: NativeDirector, input: Press): void {
  if (input.action === 'pause') {
    d.togglePause()
    return
  }
  if (d.paused || d.interluding || d.board.isOpen || d.c.hud.menuOpen) {
    return
  }
  if (d.remote) {
    d.remote.press(input)
    return
  }
  const fire = input.action === 'fire'
  switch (d.phase) {
    case 'intro':
      void d.startLevel(d.level)
      break
    case 'poster':
      if (d.phaseT > 0.25 && (input.action === 'skip' || fire)) {
        d.phaseT = FEEL.posterDuration
      }
      break
    case 'win':
      if (d.phaseT > 0.9) {
        d.advance()
      }
      break
    case 'lose':
    case 'coward':
      if (d.phaseT > FEEL.loseRetryPress) {
        d.retry()
      } else if (d.phase === 'lose' && fire) {
        lateDraw(d, input.t)
      }
      break
    case 'wait':
    case 'turn':
    case 'walk':
      if (fire && (d.phase !== 'walk' || (input.source === 'key' && d.m.backShotAt === 0))) {
        earlyShot(d, input)
      }
      break
    case 'call':
      if (fire) {
        d.shoot(input)
      }
      break
    default:
      break
  }
}
function trickShot(d: NativeDirector, press: Press, target: number): void {
  if (press.source !== 'pointer' || !d.enemy || (d.riflemanAlive && target === 0)) {
    return
  }
  const near = (point: Vec3 | null, minPx: number, frac: number): boolean => {
    const s = point ? screenPos(d, point) : null
    return Boolean(
      s &&
      Math.hypot(s.x - press.x, s.y - press.y) <
        Math.max(minPx, (globalThis.innerHeight ?? 0) * frac),
    )
  }
  if (near(headOf(d.enemy).add(V(0, 0.12, 0)), 40, 0.06)) {
    d.hatShot = true
    return
  }
  d.handShot ||= near(d.enemy.model.findByName('WristR')?.getPosition() ?? null, 28, 0.04)
}
function acceptLocalShot(d: NativeDirector, press: Press): boolean {
  if (!d.plan) {
    return false
  }
  for (const shot of shotsBefore(d.plan, press.t, FEEL.tieMs, (who) =>
    who === 0 ? d.enemyAlive : d.riflemanAlive,
  )) {
    enemyFires(d, shot)
    if (shot.hit) {
      d.lateMs ??= press.t - d.callTime
      return false
    }
  }
  return !(
    d.outlaw.gimmick === 'underboss' &&
    d.shots > 0 &&
    press.t - d.callTime - (d.reactionMs ?? 0) < FEEL.twoTargetGapMs
  )
}
export function shoot(d: NativeDirector, press: Press): void {
  const ms = press.t - d.callTime
  const underboss = d.outlaw.gimmick === 'underboss'
  if (
    (d.ranked && d.shots >= (underboss ? 2 : 1)) ||
    !(d.ranked || d.remote || acceptLocalShot(d, press))
  ) {
    return
  }
  const target = underboss ? Math.min(d.shots, 1) : 0
  d.shots++
  d.reactionMs ??= ms
  playerFireFx(d)
  const hitRifleman = d.riflemanAlive && (target === 0 || !d.enemyAlive)
  duelShot(d, d.player, hitRifleman ? d.rifleman : d.enemy)
  trickShot(d, press, target)
  d.clock.shot(target, ms)
  if (d.ranked || d.remote) {
    return
  }
  if (hitRifleman) {
    d.riflemanAlive = false
    dropEnemyProps(d, d.rifleman)
    d.rifleman?.play('Death', 0)
    killRifleman(d)
    if (d.enemyAlive) {
      focusRemaining(d, 0)
    }
  } else {
    d.enemyAlive = false
    if (!(d.outlaw.gimmick === 'boss' && d.bossPhase === 1)) {
      dropEnemyProps(d, d.enemy)
      killEnemyAnim(d, d.enemy)
    }
    if (d.riflemanAlive) {
      focusRemaining(d, 1)
    }
  }
  if (!(d.enemyAlive || d.riflemanAlive)) {
    d.resolve('win', d.reactionMs)
  }
}
export function enemyFires(d: NativeDirector, shot: EnemyShot): void {
  shot.done = true
  plannedShot(d, shot)
  if (shot.hit) {
    d.m.hisMs = shot.t - d.callTime
    d.m.loseReason = shot.who === 1 ? 'The rifleman got you.' : ''
    d.resolve('loss', d.reactionMs)
  } else {
    d.secondChance = true
    missFx(d)
  }
}
export function applyVerdict(d: NativeDirector, verdict: Verdict): void {
  if (verdict.duel !== d.duel) {
    return
  }
  if (verdict.outcome === 'loss' && verdict.enemyMs !== null && d.phase !== 'lose') {
    d.m.hisMs = verdict.enemyMs
    enemyShot(d, d.enemy, true, true)
  }
  d.dailyVerdict = verdict
  d.resolve(verdict.outcome, verdict.reactionMs, verdict)
}
export function resolve(
  d: NativeDirector,
  outcome: DuelOutcome,
  ms: number | null,
  verdict?: Verdict,
): void {
  if (d.phase === 'win' || d.phase === 'lose' || d.phase === 'coward') {
    return
  }
  d.clock.cancel()
  d.c.audio.heartbeat(0)
  if (outcome === 'win' && d.outlaw?.gimmick === 'boss' && d.bossPhase === 1) {
    if (ms !== null && !(d.daily || d.remote)) {
      recordBest(d, ms)
      save(d.c.save)
    }
    d.bossPhase = 2
    d.enemyAlive = true
    d.secondChance = false
    d.enter('bossWound')
    beginBossWound(d)
    return
  }
  d.enter(outcome === 'loss' ? 'lose' : outcome)
  if (outcome === 'win' || outcome === 'coward') {
    dropEnemyProps(d, d.enemy)
    if (outcome === 'win') {
      dropEnemyProps(d, d.rifleman)
      d.rifleman?.play('Death', 0)
    }
  }
  const before = bookResult(d, outcome, ms, verdict)
  const card: PendingCard = {
    outcome,
    ms,
    show: () => showResult(d, { outcome, ms, verdict, before }),
  }
  ;({ win: beginWin, loss: beginLose, coward: beginCoward })[outcome](d, card)
}
