import { math, type Vec3 } from 'playcanvas'
import { shotVisuals } from '../client/shot-visuals.ts'
import { type DuelOutcome, type DuelRecord, money, payout } from '../data/economy.ts'
import { FEEL } from '../data/feel.ts'
import { MEDAL_MS, tierFor, tierName } from '../data/medals.ts'
import { gradeFor, TOUCH_ALLOWANCE_MS } from '../data/outlaws.ts'
import { reportDuel } from '../meta/events.ts'
import { haptic } from '../platform/haptics.ts'
import { save } from '../save.ts'
import type { Verdict } from './clock.ts'
import type { DuelActor } from './native-actor.ts'
import { clamp01, smoothstep, V } from './native-camera.ts'
import type { NativeDirector } from './native-director.ts'
import { cowardShot, deathShot, killShot, secondTargetShot } from './native-framing.ts'
import {
  AMB,
  ambience,
  awayDir,
  boss,
  dieInStyle,
  enemyShot,
  flash,
  killFrame,
  muzzleFx,
  type PendingCard,
  pos,
  reduced,
  resetStageFx,
  say,
  turnTo,
} from './native-moments.ts'
export function practicePurse(duels: readonly DuelRecord[]): number {
  const paid = new Set<number>()
  let total = 0
  for (const d of duels) {
    if (d.outcome === 'win') {
      if (paid.has(d.level)) {
        continue
      }
      paid.add(d.level)
    }
    let delta = payout(d)
    if (d.outcome === 'coward') {
      delta = -Math.min(-delta, Math.round(total * 0.1))
    }
    total = Math.max(0, total + delta)
  }
  return total
}
export function playerFireFx(d: NativeDirector): void {
  d.c.audio.play('fire', { gain: 1.2, reverb: 0.6 })
  d.c.audio.effort('draw')
  d.rig.addTrauma(FEEL.shake.own)
  haptic('shot')
}
export function missFx(d: NativeDirector): void {
  const a = d.c.audio
  const P = pos(d.player)
  const r = (n: number) => (Math.random() * 2 - 1) * n
  a.whizz(Math.random() < 0.5 ? -0.7 : 0.7)
  a.effort('flinch', 0.12)
  a.play('ricochet', {
    offset: Math.floor(Math.random() * 4),
    duration: 0.8,
    gain: 0.8,
    when: a.now + 0.08,
    pos: { x: P.x + r(2), y: 0, z: P.z - 1 - Math.random() * 2 },
  })
  const hit = V(P.x + r(1.2), 0.05, P.z - 0.8 - Math.random() * 1.7)
  d.dust.emit(hit, 30, { speed: 1.6, size: 0.1, life: 1.2, alpha: 0.5, up: 1.4 })
  shotVisuals(d.game, true).impact(hit, false)
  d.rig.addTrauma(FEEL.shake.whizz)
  d.player?.play('Flinch', 0.05)
}
export function killEnemyAnim(d: NativeDirector, victim: DuelActor | null): void {
  if (!victim) {
    return
  }
  const at = pos(victim)
  const away = awayDir(pos(d.player), at)
  hitFx(d, at.add(V(0, 1.25, 0)).sub(away.clone().mulScalar(0.12)), away, true)
  dieInStyle(d, victim, gradeFor(d.reactionMs ?? 999, d.secondChance))
}
function hitFx(d: NativeDirector, at: Vec3, away: Vec3, lethal: boolean): void {
  shotVisuals(d.game, true).impact(at, true)
  for (const [count, speed, size, life, alpha, up, scale, tint] of [
    [26, 0.4, 0.08, 1.1, 0.32, 0.12, 1.6, [0.62, 0.55, 0.46]],
    [10, 0.6, 0.06, 0.8, 0.9, -0.6, 1.4, [0.29, 0.24, 0.2]],
  ] as const) {
    d.dust.emit(at, count, {
      speed,
      size,
      life,
      alpha,
      up,
      dir: away.clone().mulScalar(scale),
      tint: [...tint],
    })
  }
  d.rig.addTrauma(lethal ? 0.22 : 0.16)
}
export function killRifleman(d: NativeDirector): void {
  const r = d.rifleman
  if (r) {
    d.m.faller = { actor: r, v: V(-2.2, 2.5, 0) }
    d.c.audio.play('bodyfall', { gain: 0.9, pos: pos(r), when: d.c.audio.now + 0.9 })
  }
}
export function focusRemaining(d: NativeDirector, who: 0 | 1): void {
  secondTargetShot(d, who)
  if (who === 1 && d.riflemanAlive) {
    d.m.glintFired = true
    d.m.glintMarkUntil = d.realTime + 3
    d.c.hud.fake('[the rifleman on the roof]', 2200)
  } else {
    d.c.hud.fake('[he’s still standing]', 2200)
  }
}
function slowMo(k: number, lead: number, slow: number, scale: number): number {
  if (k < lead) {
    return 1
  }
  return k < lead + slow
    ? scale
    : scale + (1 - scale) * smoothstep(clamp01((k - lead - slow) / FEEL.rampBack))
}
function startOutcomeBeat(d: NativeDirector, card: PendingCard, timeScale: number): void {
  d.m.card = card
  d.m.cardShown = false
  d.m.timeScale = timeScale
  resetStageFx(d)
}
function showPendingCard(d: NativeDirector, at: number, onShow?: () => void): void {
  if (!d.m.cardShown && d.phaseT >= at) {
    d.m.cardShown = true
    onShow?.()
    d.m.card?.show()
  }
}
export function beginWin(d: NativeDirector, card: PendingCard): void {
  const m = d.m
  startOutcomeBeat(d, card, 0)
  m.killCamStarted = false
  m.swelled = false
  const red = reduced(d)
  if (boss(d)) {
    d.killDur = red ? 0.8 : FEEL.bossKillSeconds
    m.nextToll = 0.5
  } else {
    d.killDur = red ? FEEL.killCamSecondsReduced : FEEL.killCamSeconds
  }
  d.killOrbit = boss(d) ? 4 * math.DEG_TO_RAD : 0
  const due = d.plan?.shots.find((s) => s.who === 0 && (s.hit || d.outlaw.gimmick !== 'two-guns'))
  if (m.hisMs === null && due && d.callTime > 0) {
    m.hisMs = due.t - d.callTime
  }
  if (!d.c.audio.voice(d.outlaw.name, 'death', 0.35)) {
    d.c.audio.play('shout', { gain: 0.9, when: d.c.audio.now + 0.35 })
  }
  d.arenas.stampPoster(d.level, 'dead')
  if (!m.dying && d.enemy) {
    killEnemyAnim(d, d.enemy)
  }
}
export function startKillCam(d: NativeDirector): void {
  d.m.killCamStarted = true
  killShot(d)
  muzzleFx(d, d.player)
  if (reduced(d)) {
    flash(d, 0.25)
  } else {
    d.m.killFrames = FEEL.redFrames + 1
    killFrame(d, true)
  }
}
export function tickWin(d: NativeDirector, realDt: number): void {
  const m = d.m
  const t = d.phaseT
  const hit = FEEL.hitstopMs / 1000
  if (t < hit) {
    m.timeScale = 0
    return
  }
  if (!m.killCamStarted) {
    startKillCam(d)
  }
  const k = t - hit
  m.timeScale = slowMo(
    k,
    FEEL.killCamLead,
    d.killDur,
    reduced(d) ? FEEL.killCamScaleReduced : FEEL.killCamScale,
  )
  if (!m.swelled && k > 0.4) {
    m.swelled = true
    d.c.audio.musicLowpass(18_000, 0.4)
    d.c.audio.musicLevel(0, 0.6)
    d.c.audio.playVictory(gradeFor(d.reactionMs ?? 0, d.secondChance))
  }
  if (t >= 1.35 && t - realDt < 1.35) {
    d.player?.play('Spin', 0.08)
  }
  if (t >= 2.55 && t - realDt < 2.55 && d.player?.hasAnimation('TipHat')) {
    d.player.play('TipHat', 0.15)
  }
  if (d.player?.animDone(['Spin', 'TipHat'])) {
    d.player.play('Idle', 0.3)
  }
  let done = t >= FEEL.resultAt + FEEL.resultFor
  if (boss(d)) {
    if (k > m.nextToll && m.bells < 12) {
      m.bells++
      m.nextToll = k + 0.9
      d.arenas.toll()
      d.c.audio.play('bell', { gain: 0.8, reverb: 0.6 })
    }
    done = m.bells >= 6 && k > d.killDur + 1 && done
  }
  showPendingCard(d, FEEL.resultAt)
  if (done) {
    d.advance()
  }
}
export function medalNote(d: NativeDirector, r: number): string {
  const t = MEDAL_MS[d.level]
  if (!t || d.c.save.legend || d.daily || d.remote) {
    return ''
  }
  const touch = d.c.input.touch && !d.ranked
  const tier = tierFor(d.level, r, touch)
  const name = tierName(tier)
  if (!name) {
    return ''
  }
  const next = (tier === 1 ? t[1] : t[2]) + (touch ? TOUCH_ALLOWANCE_MS : 0)
  const label = `${name[0]?.toUpperCase() ?? ''}${name.slice(1)} medal.`
  return tier === 3 ? label : `${label} ${tier === 1 ? 'Silver' : 'Gold'} under ${next} ms.`
}
export function trickStamp(d: NativeDirector): string | null {
  if (d.hatShot) {
    return 'HAT SHOT'
  }
  return d.handShot ? 'SHOT THE GUN OUT OF HIS HAND' : null
}
function loseTimes(d: NativeDirector): void {
  const you = d.reactionMs ?? d.lateMs
  const him = d.m.hisMs
  if (him === null) {
    d.c.hud.cardTimes(null)
    return
  }
  let note = 'You never drew.'
  if (you !== null) {
    note = you > him ? `${Math.round(you - him)} ms too slow` : 'He got his shot off first.'
  }
  d.c.hud.cardTimes({ you, him, note })
}
export function lateDraw(d: NativeDirector, t: number): void {
  const m = d.m
  if (d.reactionMs !== null || d.lateMs !== null || m.hisMs === null || d.callTime <= 0) {
    return
  }
  const ms = t - d.callTime
  if (ms > 0 && ms < m.hisMs + 1500) {
    d.lateMs = ms
    if (m.cardShown) {
      loseTimes(d)
    }
  }
}
export function beginLose(d: NativeDirector, card: PendingCard): void {
  startOutcomeBeat(d, card, 1)
  d.m.satTarget = 0.2
  const a = d.c.audio
  haptic('hit')
  d.rig.addTrauma(FEEL.shake.hit)
  a.play('bodyfall', { gain: 0.8, when: a.now + 0.5 })
  a.effort('death', 0.05)
  a.play('bell', { gain: 0.7, rate: 0.6, lowpass: 900, when: a.now + 0.3, reverb: 0.8 })
  if (d.player && d.enemy) {
    const P = pos(d.player)
    const away = awayDir(pos(d.enemy), P)
    hitFx(d, P.add(V(0, 1.25, 0)).add(away.clone().mulScalar(0.18)), away, false)
  }
  deathShot(d)
  if (d.player) {
    d.player.root.enabled = false
  }
}
export function tickLose(d: NativeDirector): void {
  showPendingCard(d, 0.45, () => {
    d.c.audio.playSting('defeat')
    loseTimes(d)
  })
}
export function tickBackShot(d: NativeDirector, dt: number): void {
  const m = d.m
  m.backShotT += dt
  if (m.backShotT >= 0.32 && m.backShotAt === 1) {
    m.backShotAt = 2
    enemyShot(d, d.enemy, true, true)
  }
  if (m.backShotT >= 0.34 && m.backShotAt === 2) {
    m.backShotAt = 3
    m.loseReason = 'SHOT IN THE BACK. HE DIDN’T WAIT EITHER.'
    d.resolve('loss', null)
  }
}
export function backShotByEnemy(d: NativeDirector): void {
  d.m.backShotAt = 1
  d.m.backShotT = 0
  d.speed = 0
  d.player?.play('Idle', 0.1)
  d.enemy?.play('Draw', 0.05)
  turnTo(d, d.enemy, 180, 0.32)
}
export function beginCoward(d: NativeDirector, card: PendingCard): void {
  startOutcomeBeat(d, card, reduced(d) ? 1 : FEEL.cowardScale)
  d.m.cowardBeat = false
  d.speed = 0
  d.enemy?.play('Idle', 0.08)
  turnTo(d, d.player, 0, 0.26)
  d.player?.play('Draw', 0.05)
  playerFireFx(d)
  if (d.player && d.enemy) {
    muzzleFx(d, d.player)
  }
  killEnemyAnim(d, d.enemy)
  d.arenas.stampPoster(d.level, 'coward')
  cowardShot(d)
}
export function tickCoward(d: NativeDirector): void {
  const m = d.m
  const t = d.phaseT
  m.timeScale = reduced(d) ? 1 : slowMo(t, 0, FEEL.cowardSlow, FEEL.cowardScale)
  if (!m.cowardBeat && t >= FEEL.cowardSlow) {
    m.cowardBeat = true
    d.c.audio.musicLevel(Number.NEGATIVE_INFINITY, 0.06)
    ambience(d, AMB.hush, 0.05)
    d.c.audio.play('gasp', { gain: 1, when: d.c.audio.now + 0.05, reverb: 0.4 })
    d.c.audio.playSting('defeat')
  }
  showPendingCard(d, FEEL.cowardCardAt)
}
export function beginBossWound(d: NativeDirector): void {
  d.m.timeScale = 0
  d.m.turns = []
  resetStageFx(d)
}
export function tickBossWound(d: NativeDirector): void {
  const t = d.phaseT
  const m = d.m
  if (t < FEEL.hitstopMs / 1000) {
    m.timeScale = 0
    return
  }
  if (!m.swelled) {
    m.swelled = true
    m.timeScale = 0.3
    d.enemy?.play('HitRecieve', 0.05)
    if (d.enemy) {
      d.debris.drop(d.enemy, 'gun', V(0.6, 0, -0.5), { hand: 'L' })
    }
    say(d, d.outlaw.name, 'That… that’s just a scratch.', { ms: 2200, force: true })
    d.c.audio.play('shout', { gain: 0.7, rate: 0.6, pos: pos(d.enemy) })
  }
  if (t > 1.1) {
    m.timeScale = 1
  }
  if (t > 2.4) {
    m.swelled = false
    d.enemy?.play('Idle', 0.3)
    d.player?.play('Idle', 0.3)
    d.wait()
  }
}
export function recordBest(d: NativeDirector, ms: number): void {
  const data = d.c.save
  const best = data.best[d.level]
  if (!best || ms < best.ms) {
    data.best[d.level] = {
      ms,
      grade: gradeFor(ms, d.secondChance),
      attempts: data.attempts[d.level] ?? 1,
    }
  } else {
    best.attempts = data.attempts[d.level] ?? best.attempts
  }
}
export function bookResult(
  d: NativeDirector,
  outcome: DuelOutcome,
  ms: number | null,
  verdict: Verdict | undefined,
): number {
  const data = d.c.save
  const before = data.run.total
  if (!(d.daily || d.remote)) {
    data.run.duels.push({
      level: d.level,
      outcome,
      reactionMs: ms === null ? null : Math.round(ms * 10) / 10,
    })
    data.run.total = verdict ? verdict.purse : practicePurse(data.run.duels)
    if (outcome === 'coward') {
      data.cowardice++
    }
    if (outcome === 'win' && ms !== null) {
      recordBest(d, ms)
    }
    save(data)
  }
  if (!d.remote) {
    reportDuel({
      level: d.level,
      legend: data.legend,
      ranked: d.ranked,
      outcome,
      reactionMs: outcome === 'coward' ? null : ms,
      touch: d.c.input.touch && !d.ranked,
      secondChance: d.secondChance,
      hatShot: d.hatShot,
      fakesSeen: d.fakes,
      firstTry: (data.attempts[d.level] ?? 1) <= 1,
      daily: d.daily,
    })
  }
  return before
}
export function showResult(
  d: NativeDirector,
  result: { outcome: DuelOutcome; ms: number | null; verdict: Verdict | undefined; before: number },
): void {
  const { outcome, ms, verdict, before } = result
  const data = d.c.save
  const name = d.outlaw.name
  const cards = {
    win: [`${name.toUpperCase()} IS DEAD`, gradeFor(ms ?? 0, d.secondChance)],
    loss: ['YOU LOSE', d.m.loseReason === '' ? `${name} was quicker.` : d.m.loseReason],
    coward: ['COWARD.', `You drew before the bell. No bounty. (Early draws: ${data.cowardice})`],
  } as const
  const [title, sub] = cards[outcome]
  const hint = outcome === 'win' ? 'press to continue' : 'press to try again'
  d.c.hud.showCard({
    kind: outcome === 'loss' ? 'lose' : outcome,
    title,
    big: outcome === 'win' && ms !== null ? `${Math.max(0, Math.round(ms))} ms` : '',
    sub,
    hint: d.daily ? 'press to return to the saloon' : hint,
  })
  const poster = outcome === 'coward' ? d.arenas.posterImage() : null
  if (poster) {
    d.c.hud.cardPoster(poster)
  }
  if (outcome === 'win' && ms !== null) {
    d.c.hud.cardTimes({ you: ms, him: d.m.hisMs, note: medalNote(d, ms), himOnly: true })
    d.c.hud.cardStamp(trickStamp(d))
  } else if (outcome === 'coward') {
    const early = d.m.cowardEarlyMs
    const note =
      early === null
        ? 'You drew before the bell.'
        : `You drew ${Math.round(early)} ms before the bell.`
    d.c.hud.cardTimes({ you: null, him: null, note })
  }
  const delta = verdict?.payout ?? data.run.total - before
  d.c.hud.cardPayout(delta ? `${delta > 0 ? '+' : ''}${money(delta)}` : '')
  d.c.hud.setPurse(verdict?.purse ?? data.run.total, true)
}
