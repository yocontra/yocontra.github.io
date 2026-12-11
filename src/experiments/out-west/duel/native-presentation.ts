import { Vec2 } from 'playcanvas'
import { FEEL } from '../data/feel.ts'
import { OUTLAWS } from '../data/outlaws.ts'
import { renderBounds } from '../scene/native-attachments.ts'
import { dueShot } from './judge.ts'
import { DuelActor, duelOpponentUrl } from './native-actor.ts'
import { V } from './native-camera.ts'
import { enemyFires } from './native-combat.ts'
import type { NativeDirector } from './native-director.ts'
import { titleShot } from './native-framing.ts'
import { clearMoments, tickMoments } from './native-moments.ts'
import { tickBossWound, tickCoward, tickLose, tickWin } from './native-outcome.ts'
import { storeSubject } from './native-outfitter.ts'
import {
  enterCock,
  enterPoster,
  printPortrait,
  tickCall,
  tickCock,
  tickWait,
  tickWalk,
} from './native-standoff.ts'

const hubViews = new WeakMap<NativeDirector, { shot: string; layout: string }>()
function hubFocus(d: NativeDirector, shot: string, root: HTMLElement | null) {
  const guns =
    shot === 'store' &&
    root?.querySelector<HTMLElement>('.ow-store-tab[aria-selected="true"]')?.dataset.slot === 'gun'
  d.player?.play(guns ? 'Idle_Gun_Pointing' : 'Idle')
  const bag = shot === 'store' ? storeSubject(d) : null
  const bounds =
    bag ??
    (guns && d.player
      ? renderBounds(d.player.weaponMounts.filter((m) => m.drawn).map((m) => m.node))
      : null)
  if (bounds) {
    const ext = Math.max(bounds.halfExtents.x, bounds.halfExtents.y, bounds.halfExtents.z) * 2
    return {
      center: bounds.center,
      height: bag ? ext * 1.5 : Math.max(0.7, ext * 1.2),
      width: bag ? ext * 1.5 : Math.max(0.85, ext * 1.3),
      side: bag ? 0.3 : 0.92,
      forward: bag ? 0.954 : 0.4,
      guns: true,
    }
  }
  return {
    center: V(2.4, 1.04, 7.5),
    height: 2.25,
    width: 1.15,
    side: 0.22,
    forward: 0.975,
    guns: false,
  }
}
function frameHub(d: NativeDirector): void {
  const view = hubViews.get(d)
  const lens = d.game.camera.camera
  const canvas = d.game.app.graphicsDevice.canvas
  if (!(view && lens && canvas instanceof HTMLCanvasElement)) {
    return
  }
  const bounds = canvas.getBoundingClientRect()
  const root = canvas.parentElement
  const portrait = bounds.height > bounds.width
  const rect = root
    ?.querySelector(view.shot === 'store' ? '.ow-store' : '.ow-hub-side')
    ?.getBoundingClientRect()
  if (!(rect?.width && rect.height)) {
    return
  }
  const header = root?.querySelector('.ow-hub-top')?.getBoundingClientRect()
  const left = 20
  const bottom = portrait ? rect.top - bounds.top - 16 : bounds.height - 16
  const right = portrait ? bounds.width - 20 : rect.left - bounds.left - 20
  const top =
    view.shot === 'hub' && header && (portrait || header.right <= rect.left)
      ? header.bottom - bounds.top + 16
      : 16
  const focus = hubFocus(d, view.shot, root)
  const width = Math.max(100, right - left)
  const height = Math.max(90, bottom - top)
  const subjectHeight = view.shot === 'hub' ? Math.min(height, bounds.height * 0.62) : height
  const layout = [
    bounds.width,
    bounds.height,
    left,
    top,
    width,
    subjectHeight,
    height,
    Number(focus.guns),
  ]
    .map(Math.round)
    .join(',')
  if (layout === view.layout && !focus.guns) {
    return
  }
  view.layout = layout
  lens.fov = view.shot === 'store' ? 35 : 42
  const scale = bounds.height / (2 * Math.tan((lens.fov * Math.PI) / 360))
  const distance =
    Math.max((focus.height * scale) / subjectHeight, (focus.width * scale) / width) * 1.08
  lens.projectionOffset = new Vec2(
    1 - (2 * (left + width / 2)) / bounds.width,
    (2 * (top + height / 2)) / bounds.height - 1,
  )
  d.game.camera.setPosition(
    focus.center.x + distance * focus.side,
    focus.center.y + distance * 0.04,
    focus.center.z + distance * focus.forward,
  )
  d.game.camera.lookAt(focus.center)
}
export function hubShot(d: NativeDirector, shot: string): void {
  clearMoments(d)
  d.debris.reset()
  d.game.app.scene.exposure = 1.1
  void d.arenas.show('street').then(() => d.atmosphere.arrange(d.arenas.life))
  if (d.player) {
    d.player.root.enabled = true
  }
  d.player?.place(2.4, 0, 7.5)
  d.player?.face(shot === 'store' ? 25 : -20)
  d.player?.play('Idle')
  hubViews.set(d, { shot, layout: '' })
  if (shot === 'title') {
    if (d.game.camera.camera) {
      d.game.camera.camera.projectionOffset = Vec2.ZERO
    }
    titleShot(d)
    d.rig.update(0)
  } else {
    frameHub(d)
  }
}
const BELL_MARGIN_MS = 50
function scheduleBell(d: NativeDirector, now: number): void {
  const due = d.clock.callAt()
  const lookahead = Math.max(FEEL.bellLookaheadMs, d.c.audio.outputLatencyMs + BELL_MARGIN_MS)
  if (d.bellScheduled || due === null || now < due - lookahead) {
    return
  }
  d.bellScheduled = true
  d.bellAt = Math.max(due, now)
  if (!d.dailyModifiers.includes('no-bell')) {
    d.c.audio.call(d.c.audio.perfToCtx(d.bellAt))
  }
}
export function called(d: NativeDirector, now: number): void {
  tickCall(d, now)
  if (!d.plan) {
    return
  }
  const shot = dueShot(d.plan, now, FEEL.tieMs, (who) =>
    who === 0 ? d.enemyAlive : d.riflemanAlive,
  )
  if (shot) {
    enemyFires(d, shot)
  }
}
export function update(d: NativeDirector, frameDt: number): void {
  const now = d.game.app._time || performance.now()
  const dt = Math.min(0.05, frameDt)
  const realDt = d.lastFrame > 0 ? Math.min(0.05, Math.max(0, now - d.lastFrame) / 1000) : dt
  d.lastFrame = now
  const lens = d.game.camera.camera
  if (
    d.phase !== 'title' &&
    lens &&
    (lens.projectionOffset.x !== 0 || lens.projectionOffset.y !== 0)
  ) {
    lens.projectionOffset = Vec2.ZERO
  }
  d.atmosphere.update(frameDt, d.phase)
  d.c.hud.update(realDt * 1000)
  d.c.audio.update()
  const position = d.game.camera.getPosition()
  const forward = d.game.camera.forward
  d.c.audio.setListener(position.x, position.y, position.z, forward.x, forward.y, forward.z)
  if (d.phase === 'wait' && !(d.paused || d.interluding || d.remote)) {
    scheduleBell(d, now)
  }
  if (d.ranked || !d.paused) {
    d.clock.tick(now)
  }
  if (!d.paused) {
    d.debris.update(frameDt)
  }
  d.remote?.tick(now, dt)
  if (d.paused || d.interluding || d.remote) {
    d.game.app.timeScale = d.paused && !d.remote ? 0 : 1
    return
  }
  d.phaseT += realDt
  d.realTime += realDt
  d.rig.reduced = d.c.save.settings.reducedMotion
  tickMoments(d, realDt, frameDt)
  if (d.phase === 'title') {
    const view = hubViews.get(d)
    if (view && view.shot !== 'title') {
      frameHub(d)
    } else {
      d.rig.update(realDt)
    }
    return
  }
  tickPhase(d, now, realDt)
  d.rig.update(realDt)
}
export function remotePace(d: NativeDirector, paces: number): void {
  d.walked = paces
  d.player?.place(0, 0, -0.4 - paces * 0.7)
  d.enemy?.place(0, 0, 0.4 + paces * 0.7)
  d.player?.play('Walk')
  d.enemy?.play('Walk')
  d.c.hud.setPips(paces, true)
}
export async function lineup(d: NativeDirector, _day = 0.3): Promise<void> {
  d.enter('title')
  if (d.player) {
    d.player.root.enabled = false
  }
  const actors = await Promise.all(
    OUTLAWS.map((_outlaw, index) =>
      DuelActor.create(d.game, duelOpponentUrl(index), `outlaw-${index}`),
    ),
  )
  for (const [index, actor] of actors.entries()) {
    actor.place((index - 8) * 1.6, 0, 0)
    actor.face(0)
  }
  d.game.camera.setPosition(0, 5, 25)
  d.game.camera.lookAt(V(0, 1, 0))
}
export const posters = (d: NativeDirector): Promise<void> => d.lineup()
const PHASE_HANDLERS: Partial<
  Record<string, (d: NativeDirector, now: number, dt: number) => void>
> = {
  intro: (d) => {
    printPortrait(d)
    if (d.phaseT >= 2) {
      enterPoster(d)
    }
  },
  poster: (d) => {
    printPortrait(d)
    if (d.phaseT >= FEEL.posterDuration) {
      enterCock(d)
    }
  },
  cock: (d) => tickCock(d),
  walk: (d, _now, dt) => tickWalk(d, dt),
  turn: (d) => {
    if (d.phaseT >= FEEL.turnDuration) {
      d.wait()
    }
  },
  wait: (d, now) => {
    if (d.enemy?.animDone(['HitRecieve', 'Flinch'])) {
      d.enemy.play('Idle_Gun', 0.1)
    }
    tickWait(d, now)
  },
  call: (d, now) => called(d, now),
  bossWound: (d) => tickBossWound(d),
  win: (d, _now, dt) => tickWin(d, dt),
  lose: (d) => {
    tickLose(d)
    if (d.phaseT >= FEEL.loseAutoRetry) {
      d.retry()
    }
  },
  coward: (d) => {
    tickCoward(d)
    if (d.phaseT >= FEEL.cowardAutoRetry) {
      d.retry()
    }
  },
}
function tickPhase(d: NativeDirector, now: number, realDt: number): void {
  PHASE_HANDLERS[d.phase]?.(d, now, realDt)
}
