import { clamp } from '../client/pc-utils.ts'
import { ASSETS, DYNAMIC_ASSETS } from '../content/manifest.ts'
import { LICENCE_OUTLAWS } from '../data/licence.ts'
import { OUTLAWS } from '../data/outlaws.ts'
import { interlude } from '../meta/events.ts'
import type { RankedSession } from '../net/ranked.ts'
import { resetRun, save } from '../save.ts'
import { attachHeldWeapon } from '../scene/native-equipment.ts'
import { type LicensedMode, licenceWish, setLicenceWish } from '../ui/hub-panels.ts'
import { confirmSheet } from '../ui/sheet.ts'
import { type DuelClock, LocalDuelClock, type Verdict } from './clock.ts'
import { DuelActor, duelOpponentUrl } from './native-actor.ts'
import { arenaForSlot } from './native-arenas.ts'
import { resetAttempt, STEADY_MS } from './native-combat.ts'
import type { NativeDirector } from './native-director.ts'
import { endShot } from './native-framing.ts'
import { enterCock, enterPoster, setStage, standBackUp } from './native-standoff.ts'
import { RankedDuelClock } from './ranked-clock.ts'

function placeRifleman(r: DuelActor): void {
  r.place(11, 4, 8)
  r.face(180)
  r.play('Hold_rifle', 0)
}
export function clearOpponents(d: NativeDirector): void {
  d.enemy?.destroy()
  d.rifleman?.destroy()
  d.enemy = null
  d.rifleman = null
}
export function returnToHub(d: NativeDirector): void {
  d.c.hud.hideCard()
  d.c.hud.show(false)
  d.enter('title')
  d.hubShot('hub')
}
export function enterSpecialSession(d: NativeDirector, clock: DuelClock, mode: string): void {
  d.leaveSpecial()
  d.clock.dispose()
  d.clock = clock
  d.specialSave = d.c.save
  d.c.save = structuredClone(d.c.save)
  d.c.hud.setMode(mode)
}
export async function loadLevelActors(d: NativeDirector, epoch: number, pending: DuelActor[]) {
  const level = d.level
  const current = () => epoch === d.epoch && !d.lifecycle.signal.aborted
  const [enemy] = await Promise.all([
    DuelActor.create(d.game, duelOpponentUrl(level), 'outlaw', { enabled: false }).then((actor) => {
      pending.push(actor)
      return actor
    }),
    d.arenas.show(arenaForSlot(level)),
  ])
  if (!current()) {
    return null
  }
  let rifleman: DuelActor | null = null
  if (d.outlaw.gimmick === 'underboss') {
    rifleman = await DuelActor.create(d.game, ASSETS.player.url, 'rifleman', { enabled: false })
    pending.push(rifleman)
    if (!current()) {
      return null
    }
    await attachHeldWeapon(d.game, rifleman, 'rifle', DYNAMIC_ASSETS['held-rifle'].url)
    if (!current()) {
      return null
    }
    rifleman.hold('rifle', true)
    rifleman.idle('Hold_rifle')
    placeRifleman(rifleman)
  }
  await d.arenas.lighting(d.outlaw.day, level)
  return current() ? { enemy, rifleman } : null
}
export function presentLevel(d: NativeDirector, isRetry: boolean): void {
  d.player?.root.setLocalScale(1, 1, 1)
  d.bossPhase = 1
  setStage(d)
  d.walkLines = 0
  d.walked = 0
  resetAttempt(d)
  d.c.input.resetToggle()
  const [lo, hi] = d.outlaw.paces
  d.targetPaces = clamp(Math.round(lo + (hi + 0.999 - lo) * Math.random() - 0.5), lo, hi)
  d.c.save.attempts[d.level] = (d.c.save.attempts[d.level] ?? 0) + 1
  d.c.hud.setCounter(d.level, OUTLAWS.length, d.c.save.legend)
  d.c.hud.setPurse(d.c.save.run.total, false)
  d.c.hud.hideCard()
  d.c.hud.clearCall()
  d.c.hud.clearCaptions()
  d.c.hud.setPips(0, false)
  d.c.hud.show(true)
  if (isRetry) {
    enterCock(d)
  } else {
    enterPoster(d)
    if (!d.c.save.seenPosters.includes(d.level)) {
      d.c.save.seenPosters.push(d.level)
    }
  }
  if (!(d.daily || d.remote)) {
    save(d.c.save)
  }
}
const MODE_NAME: Readonly<Record<LicensedMode, string>> = {
  bounty: 'Bounty Hunt',
  frontier: 'Frontier',
}
function offerLicensedMode(d: NativeDirector, next: number): Promise<boolean> | null {
  const wish = licenceWish()
  if (!(wish && d.ranked && next === LICENCE_OUTLAWS && d.onSaloon)) {
    return null
  }
  return confirmSheet(d.c.hud.root, {
    title: 'Licence earned',
    body: `You beat the first ${LICENCE_OUTLAWS} outlaws. Play ${MODE_NAME[wish]} now, or keep going. Leaving ends this ranked run.`,
    yes: `Play ${MODE_NAME[wish]}`,
    no: 'Keep going',
    focusNo: true,
  }).then((go) => {
    if (go) {
      d.saloon()
    } else {
      setLicenceWish(null)
    }
    return go
  })
}
export function advance(d: NativeDirector): void {
  if (d.daily) {
    d.leaveSpecial()
    return
  }
  if (d.level + 1 >= OUTLAWS.length) {
    d.finishRun()
    return
  }
  const nextLevel = d.level + 1
  d.c.save.level = nextLevel
  save(d.c.save)
  d.interluding = true
  void (async () => {
    if (await offerLicensedMode(d, nextLevel)) {
      return
    }
    await interlude({ kind: 'next', level: nextLevel })
    await d.startLevel(nextLevel)
  })()
    .catch((error: unknown) =>
      d.c.hud.fake(error instanceof Error ? error.message : 'Could not start the next duel.', 4000),
    )
    .finally(() => {
      d.interluding = false
    })
}
export function retry(d: NativeDirector): void {
  if (d.daily) {
    d.leaveSpecial()
    return
  }
  d.steadyUntil = performance.now() + STEADY_MS
  if (
    d.outlaw.gimmick === 'boss' &&
    d.bossPhase === 2 &&
    (d.phase === 'lose' || (d.ranked && d.phase === 'coward'))
  ) {
    d.c.hud.hideCard()
    d.enemyAlive = true
    d.c.save.attempts[d.level] = (d.c.save.attempts[d.level] ?? 0) + 1
    resetAttempt(d)
    d.atmosphere.resetBirds(d.arenas.life)
    standBackUp(d)
    d.wait()
    return
  }
  if (d.enemy && d.phase !== 'loading' && !d.loadFailed) {
    d.clock.cancel()
    d.debris.reset()
    d.duel = -1
    d.enemyAlive = true
    d.riflemanAlive = Boolean(d.rifleman)
    d.enemy.root.enabled = true
    d.enemy.play('Idle', 0)
    if (d.rifleman) {
      placeRifleman(d.rifleman)
    }
    d.atmosphere.resetBirds(d.arenas.life)
    presentLevel(d, true)
    return
  }
  void d.startLevel(d.level, true)
}
export function restartRun(d: NativeDirector, legend: boolean): void {
  resetRun(d.c.save, legend)
  save(d.c.save)
  void d.begin(true, !legend)
}
export function finishRun(d: NativeDirector): void {
  d.enter('end')
  const data = d.c.save
  data.legendUnlocked = true
  data.bestTotal = Math.max(data.bestTotal, data.run.total)
  save(data)
  d.c.hud.hideCard()
  d.c.hud.show(false)
  endShot(d)
  const rows = OUTLAWS.map((outlaw, level) => ({
    name: outlaw.name,
    ms: data.best[level]?.ms ?? null,
    grade: data.best[level]?.grade ?? '—',
    attempts: data.attempts[level] ?? 0,
    paid: d.clock instanceof RankedDuelClock ? d.clock.paidFor(level) : null,
  }))
  const times = rows.flatMap((row) => (row.ms === null ? [] : [row.ms]))
  d.c.hud.showEnd(rows, {
    stats: {
      cowardice: data.cowardice,
      avg: times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : null,
      assist: data.assistUsed,
      legend: data.legend,
      legendUnlocked: data.legendUnlocked,
      total: data.run.total,
      best: data.bestTotal,
      ranked: d.ranked,
    },
    onAgain: () => d.restartRun(false),
    onLegend: () => d.restartRun(true),
    onBoard: () => d.openBoard(),
    onSaloon: () => d.saloon(),
  })
}
export function openBoard(d: NativeDirector): void {
  const clock = d.clock
  if (clock instanceof RankedDuelClock && d.c.save.run.total > 0) {
    d.board.open({ purse: d.c.save.run.total, submit: (name) => clock.bank(name) })
  } else {
    d.board.open({ note: 'Practice runs aren’t ranked.' })
  }
}
export function togglePause(d: NativeDirector): void {
  if (d.phase === 'title' || d.phase === 'end') {
    return
  }
  if (d.paused) {
    d.resume()
    return
  }
  d.paused = true
  d.c.input.enabled = false
  if (!d.ranked) {
    d.clock.cancel()
  }
  d.c.hud.openMenu(d.c.save.settings, {
    resume: () => d.resume(),
    change: () => {
      d.applySettings()
      save(d.c.save)
    },
    restart: () => {
      d.resume()
      d.restartRun(d.c.save.legend)
    },
    saloon: () => d.saloon(),
  })
}
export function pauseIfPlaying(d: NativeDirector): void {
  if (!d.paused) {
    d.togglePause()
  }
}
export function resume(d: NativeDirector): void {
  d.paused = false
  d.c.input.enabled = d.phase !== 'loading' || d.loadFailed
  d.c.hud.closeMenu()
  if (!d.ranked && (d.phase === 'wait' || d.phase === 'call' || d.phase === 'turn')) {
    d.wait()
  }
}
export function saloon(d: NativeDirector): void {
  d.epoch++
  d.remote?.close()
  d.remote = null
  d.leaveSpecial()
  d.clock.cancel()
  d.paused = false
  d.cancelLoading()
  d.c.input.enabled = true
  d.c.hud.closeMenu()
  d.c.hud.hideEnd()
  clearOpponents(d)
  d.c.audio.heartbeat(0)
  returnToHub(d)
  d.onSaloon?.()
}
export async function dailyDuel(
  d: NativeDirector,
  spec: { outlaw: number; modifiers: readonly string[] },
  session: RankedSession,
  exit: (verdict: Verdict | null, ms: number | null) => void,
): Promise<void> {
  enterSpecialSession(d, new RankedDuelClock(session, d.events), 'DAILY OUTLAW')
  d.exitDuel = exit
  d.dailyModifiers = spec.modifiers
  d.arenas.dailyFog(spec.modifiers.includes('fog'))
  d.dailyVerdict = null
  d.c.hud.setDaily(true)
  await d.startLevel(spec.outlaw)
}
export function leaveSpecial(d: NativeDirector): void {
  if (d.specialSave) {
    d.c.save = d.specialSave
    d.specialSave = null
    save(d.c.save)
  }
  const exit = d.exitDuel
  if (!exit) {
    return
  }
  d.exitDuel = null
  d.dailyModifiers = []
  d.arenas.dailyFog(false)
  d.clock.dispose()
  d.clock = new LocalDuelClock(d.events)
  d.c.hud.setDaily(false)
  returnToHub(d)
  exit(d.dailyVerdict, d.reactionMs)
}
