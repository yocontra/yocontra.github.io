import {
  Color,
  type GraphNode,
  LAYERID_SKYBOX,
  type LightComponent,
  type MeshInstance,
  math,
  type ParticleSystemComponent,
  type RenderComponent,
  type Vec3,
} from 'playcanvas'
import { shotVisuals } from '../client/shot-visuals.ts'
import { FEEL } from '../data/feel.ts'
import type { EnemyShot } from './judge.ts'
import type { DuelActor } from './native-actor.ts'
import { clamp01, smoothstep, V } from './native-camera.ts'
import type { NativeDirector } from './native-director.ts'
export const BACK_TO_BACK_Z = 0.4
export const AMB = { turn: 0.4, wait: 0.57, gust: 1.4, hush: 0.14 } as const
export const WAIT_HUSH = 0.6
export const LINE_GAP = 2.5
export const TALKER_GAP = 2.5
const QUIET = new Set(['turn', 'wait', 'bossClock', 'call'])
interface Turn {
  actor: DuelActor
  from: number
  to: number
  t: number
  secs: number
}
export interface PendingCard {
  outcome: 'win' | 'loss' | 'coward'
  ms: number | null
  show: () => void
}

export class Moments {
  timeScale = 1
  pDist = 0
  eDist = 0
  paces = 0
  enemyCocked = false as boolean
  waitStart = 0
  ecuDone = false as boolean
  nextBeat = 0
  hisMs: number | null = null
  card: PendingCard | null = null
  cardShown = false as boolean
  killCamStarted = false as boolean
  swelled = false as boolean
  cowardBeat = false as boolean
  cowardEarlyMs: number | null = null
  loseReason = ''
  dying: { actor: DuelActor; landed: boolean; lead: number; rate: number } | null = null
  faller: { actor: DuelActor; v: Vec3 } | null = null
  turns: Turn[] = []
  glintFired = false as boolean
  printed = -1
  satTarget = 1
  sat = 1
  vignette = 0
  glintMarkUntil = 0
  bells = 0
  nextToll = 0
  flash = 0
  baseExposure = 0
  killFrames = 0
  backShotAt = 0
  backShotT = 0
  ambLevel = 1
  ambRamp = 1.5
  ambT = 10
}
export const reduced = (d: NativeDirector): boolean => d.c.save.settings.reducedMotion
export const boss = (d: NativeDirector): boolean => d.outlaw.gimmick === 'boss'
export const pos = (actor: DuelActor | null | undefined, fallback = V()): Vec3 =>
  actor ? actor.root.getPosition().clone() : fallback
export function awayDir(from: Vec3, to: Vec3): Vec3 {
  const away = to.clone().sub(from)
  away.y = 0
  return away.lengthSq() > 0 ? away.normalize() : away
}
export function screenPos(d: NativeDirector, point: Vec3): Vec3 | null {
  const projected = d.game.camera.camera?.worldToScreen(point)
  if (!projected) {
    return null
  }
  const canvas = d.game.app.graphicsDevice.canvas
  const rect = canvas.getBoundingClientRect()
  projected.x = rect.left + (projected.x * rect.width) / canvas.width
  projected.y = rect.top + (projected.y * rect.height) / canvas.height
  return projected
}
export function muzzleFx(
  d: NativeDirector,
  actor: DuelActor | null | undefined,
): ReturnType<DuelActor['muzzle']> {
  const m = actor?.muzzle() ?? null
  if (m) {
    shotVisuals(d.game, true).muzzle(m.position, 0.11, m.direction)
  }
  return m
}
export function say(
  s: NativeDirector,
  who: string,
  text: string,
  o: { ms?: number; gap?: number; force?: boolean } = {},
): boolean {
  const ms = o.ms ?? 2400
  const can = !QUIET.has(s.phase) && s.realTime >= s.lineFreeAt + (o.gap ?? LINE_GAP) - LINE_GAP
  if (!(text && (o.force || can))) {
    return false
  }
  s.c.hud.line(who, text, ms)
  s.c.audio.voiceLine(who, text)
  s.lineFreeAt = s.realTime + Math.max(LINE_GAP, ms / 1000 + 0.3)
  return true
}
export function duelShot(
  director: NativeDirector,
  actor: DuelActor | null | undefined,
  target?: DuelActor | null,
): void {
  if (!actor) {
    return
  }
  settleTurn(director, actor)
  actor.shoot()
  const muzzle = muzzleFx(director, actor)
  if (!muzzle) {
    return
  }
  const end = target
    ? pos(target).add(V(0, 1.25, 0))
    : muzzle.position.clone().add(muzzle.direction.clone().mulScalar(30))
  shotVisuals(director.game, true).trace(muzzle.position, end)
}
export function enemyShot(
  d: NativeDirector,
  actor: DuelActor | null | undefined,
  hit: boolean,
  loud = false,
): void {
  duelShot(d, actor, hit ? d.player : null)
  d.c.audio.play(
    loud ? 'fireBig' : 'fire',
    loud ? { gain: 1.1, ...(actor ? { pos: pos(actor) } : {}) } : { gain: 0.7 },
  )
}
export const plannedShot = (d: NativeDirector, shot: Pick<EnemyShot, 'who' | 'hit'>): void =>
  enemyShot(d, shot.who === 1 ? d.rifleman : d.enemy, shot.hit)
export const prepareDuelShotVisuals = (director: NativeDirector): Promise<void> =>
  shotVisuals(director.game, true).warm(pos(director.player).add(V(0, 1.3, 0)))
export function dropEnemyProps(director: NativeDirector, actor: DuelActor | null): void {
  if (!actor) {
    return
  }
  const away = awayDir(pos(director.player), pos(actor))
  director.debris.drop(actor, 'hat', away, { big: director.hatShot })
  if (director.handShot) {
    director.debris.drop(actor, 'gun', away)
  }
}
export function ambience(d: NativeDirector, level: number, ramp: number): void {
  d.m.ambLevel = level
  d.m.ambRamp = ramp
}
export function duckForStandoff(d: NativeDirector, ramp: number): void {
  const a = d.c.audio
  a.musicSection('duel')
  a.musicLowpass(FEEL.waitLowpass, ramp)
  a.musicLevel(a.currentSong === 'tension' ? FEEL.tensionWaitDuckDb : FEEL.waitDuckDb, ramp)
}
function tickAmbience(d: NativeDirector, dt: number): void {
  const day = d.outlaw.day
  d.c.audio.setTimeOfDay(day, d.m.ambLevel * (d.phase === 'wait' ? WAIT_HUSH : 1), d.m.ambRamp)
  d.m.ambT -= dt
  if (d.m.ambT <= 0 && (d.phase === 'walk' || d.phase === 'poster' || d.phase === 'cock')) {
    d.m.ambT = 9 + Math.random() * 9
    const r = (n: number) => (Math.random() * 2 - 1) * n
    const [clip, gain, y, rx, rev] =
      day < 0.6 ? ['hawk', 0.35, 30, 40, 0.3] : ['dog', 0.3, 1, 60, 0.6]
    d.c.audio.play(clip as 'hawk' | 'dog', { gain, pos: { x: r(rx), y, z: r(60) }, reverb: rev })
  }
}
const KILL_RED = new Color(1, 0, 0, 1)
const OFF_THE_RED =
  /^(?:ground-|shaft-|townsfolk-|town-|fakeout-|duel-dust|muzzle-flash|bullet-|impact-spark|gun-smoke)/u
interface KillFrameState {
  clear: Color
  layers: number[]
  hidden: MeshInstance[]
  particles: ParticleSystemComponent[]
  lights: [LightComponent, number][]
  ambient: Color
  fog: Color
  sky: number
}
const killFrames = new WeakMap<NativeDirector, KillFrameState>()
function offTheRed(d: NativeDirector): MeshInstance[] {
  const root = d.game.app.root
  const off = (from: GraphNode): boolean => {
    for (let n: GraphNode | null = from; n && n !== root; n = n.parent) {
      if (OFF_THE_RED.test(n.name)) {
        return true
      }
    }
    return false
  }
  const renders = root.findComponents('render') as RenderComponent[]
  const instances = renders
    .filter((r) => r.entity.enabled && off(r.entity))
    .flatMap((r) => r.meshInstances)
  const dirtMats = new Set(
    renders
      .filter((r) => r.entity.name.startsWith('ground-'))
      .flatMap((r) => r.meshInstances.map((m) => m.material)),
  )
  for (const layer of d.game.app.scene.layers.layerList) {
    for (const m of layer.meshInstances) {
      if (m.batching && dirtMats.has(m.material)) {
        instances.push(m)
      }
    }
  }
  const hidden = [...new Set(instances)].filter((i) => i.visible)
  for (const i of hidden) {
    i.visible = false
  }
  return hidden
}
export function killFrame(d: NativeDirector, on: boolean): void {
  const lens = d.game.camera.camera
  const scene = d.game.app.scene
  const was = killFrames.get(d)
  if (!on) {
    if (was && lens) {
      Object.assign(lens, { clearColor: was.clear, layers: was.layers })
      for (const i of was.hidden) {
        i.visible = true
      }
      for (const p of was.particles) {
        p.enabled = true
      }
      for (const [l, intensity] of was.lights) {
        l.intensity = intensity
      }
      scene.ambientLight.copy(was.ambient)
      scene.fog.color.copy(was.fog)
      scene.skyboxIntensity = was.sky
    }
    killFrames.delete(d)
    return
  }
  if (was || !lens) {
    return
  }
  if (d.m.flash > 0) {
    d.m.flash = 0
    scene.exposure = d.m.baseExposure
  }
  const lights = (d.game.app.root.findComponents('light') as LightComponent[]).map(
    (l): [LightComponent, number] => [l, l.intensity],
  )
  const particles = (
    d.game.app.root.findComponents('particlesystem') as ParticleSystemComponent[]
  ).filter((c) => c.enabled && c.entity.enabled)
  for (const p of particles) {
    p.enabled = false
  }
  killFrames.set(d, {
    clear: lens.clearColor.clone(),
    layers: [...lens.layers],
    hidden: offTheRed(d),
    particles,
    lights,
    ambient: scene.ambientLight.clone(),
    fog: scene.fog.color.clone(),
    sky: scene.skyboxIntensity,
  })
  for (const [l] of lights) {
    l.intensity = 0
  }
  scene.ambientLight.set(0, 0, 0)
  scene.fog.color.set(0, 0, 0)
  scene.skyboxIntensity = 0
  lens.clearColor = KILL_RED
  lens.layers = lens.layers.filter((id) => id !== LAYERID_SKYBOX)
}
export function flash(d: NativeDirector, amount: number): void {
  if (reduced(d)) {
    return
  }
  if (d.m.flash <= 0) {
    d.m.baseExposure = d.game.app.scene.exposure
  }
  d.m.flash = Math.max(d.m.flash, amount)
}
let lensEl: HTMLDivElement | null = null
let canvasFilter = ''
function vignette(d: NativeDirector, k: number): void {
  if (k < 0.005) {
    if (lensEl && lensEl.style.opacity !== '0') {
      lensEl.style.opacity = '0'
    }
    return
  }
  if (!lensEl) {
    lensEl = d.c.hud.root.ownerDocument.createElement('div')
    lensEl.className = 'ow-lens'
    lensEl.setAttribute('aria-hidden', 'true')
    lensEl.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse 75% 70% at 50% 48%,transparent 52%,rgba(8,4,2,.62) 100%)'
  }
  if (lensEl.parentElement !== d.c.hud.root) {
    d.c.hud.root.append(lensEl)
  }
  const o = k.toFixed(3)
  if (lensEl.style.opacity !== o) {
    lensEl.style.opacity = o
  }
}
function tickGrade(d: NativeDirector, realDt: number): void {
  const m = d.m
  m.sat += (m.satTarget - m.sat) * Math.min(1, realDt * 3)
  const filter = m.sat < 0.99 ? `saturate(${m.sat.toFixed(2)})` : ''
  if (filter !== canvasFilter) {
    canvasFilter = filter
    ;(d.game.app.graphicsDevice.canvas as HTMLCanvasElement).style.filter = filter
  }
  if (d.phase !== 'wait') {
    m.vignette -= m.vignette * Math.min(1, realDt * 2)
  }
  vignette(d, reduced(d) ? 0 : m.vignette)
  if (m.flash > 0) {
    m.flash = Math.max(0, m.flash - realDt * 12)
    d.game.app.scene.exposure = m.baseExposure * (1 + m.flash * 1.6)
  }
  if (m.killFrames > 0) {
    m.killFrames--
    killFrame(d, m.killFrames > 0)
  }
}
export function facing(actor: DuelActor): number {
  const f = actor.root.forward
  return Math.atan2(-f.x, -f.z) * math.RAD_TO_DEG
}
export function turnTo(d: NativeDirector, actor: DuelActor | null, to: number, secs: number): void {
  if (!actor) {
    return
  }
  const from = facing(actor)
  let delta = ((((to - from) % 360) + 540) % 360) - 180
  if (Math.abs(delta) < 1) {
    delta = 0
  }
  d.m.turns = [
    ...d.m.turns.filter((t) => t.actor !== actor),
    { actor, from, to: from + delta, t: 0, secs },
  ]
}
export function settleTurn(d: NativeDirector, actor: DuelActor): void {
  const turn = d.m.turns.find((e) => e.actor === actor)
  if (turn) {
    actor.face(turn.to)
    d.m.turns = d.m.turns.filter((e) => e !== turn)
  }
}
function tickTurns(d: NativeDirector, dt: number): void {
  for (const turn of d.m.turns) {
    turn.t += dt
    turn.actor.face(math.lerp(turn.from, turn.to, smoothstep(clamp01(turn.t / turn.secs))))
  }
  d.m.turns = d.m.turns.filter((t) => t.t < t.secs)
}
function tickBodies(d: NativeDirector, dt: number): void {
  const dying = d.m.dying
  if (dying && !dying.landed && dying.actor.animDone(['Death'], 0.62)) {
    dying.landed = true
    const at = pos(dying.actor)
    d.c.audio.play('bodyfall', { gain: 0.9, pos: at })
    const away = awayDir(pos(d.player), at)
    d.dust.emit(at.add(away.mulScalar(0.7)).add(V(0, 0.05, 0)), 40, {
      speed: 1.2,
      size: 0.16,
      life: 1.5,
      alpha: 0.4,
      up: 0.5,
    })
  }
  const f = d.m.faller
  if (f) {
    f.v.y -= 9.8 * dt
    const p = pos(f.actor).add(f.v.clone().mulScalar(dt))
    const e = f.actor.root.getLocalEulerAngles()
    f.actor.root.setLocalEulerAngles(e.x, e.y, e.z + dt * 140)
    if (p.y <= 0) {
      p.y = 0
      d.m.faller = null
    }
    f.actor.root.setPosition(p)
  }
}
const SLOW_PHASES = new Set(['win', 'coward', 'bossWound'])
export function tickMoments(d: NativeDirector, realDt: number, gameDt: number): void {
  tickGrade(d, realDt)
  tickTurns(d, gameDt)
  tickBodies(d, gameDt)
  d.dust.update(gameDt)
  if (d.phase !== 'title' && d.phase !== 'end' && d.phase !== 'loading') {
    tickAmbience(d, realDt)
  }
  const scale = SLOW_PHASES.has(d.phase) ? d.m.timeScale : 1
  d.game.app.timeScale = scale
  const dying = d.m.dying
  const anim = dying?.actor.model.anim
  if (!(dying && anim) || scale <= 0) {
    return
  }
  const floor = Math.max(scale, FEEL.victimMinScale)
  if (dying.lead > 0) {
    dying.lead -= realDt * floor
    if (dying.lead <= 0) {
      dying.actor.play('Death', 0.12)
    }
  }
  const want = (floor / scale) * (dying.lead > 0 ? 1.3 : dying.rate)
  if (Math.abs(anim.speed - want) > 1e-3) {
    anim.speed = want
  }
}
const DEATH_STYLES: Record<
  string,
  readonly [lead: 'HitRecieve' | 'HitRecieve_2' | null, leadS: number, rate: number]
> = {
  LIGHTNING: [null, 0, 0.62],
  DEADEYE: [null, 0, 1.15],
  QUICK: ['HitRecieve', 0.22, 1],
  STEADY: ['HitRecieve_2', 0.36, 0.9],
  LUCKY: ['HitRecieve', 0.5, 0.8],
}
export function dieInStyle(d: NativeDirector, victim: DuelActor, grade: string): void {
  const [cand, leadS, rate] = DEATH_STYLES[grade] ?? ['HitRecieve', 0.5, 0.8]
  const lead = cand && victim.hasAnimation(cand) ? cand : null
  d.m.dying = { actor: victim, landed: false, lead: lead ? leadS : 0, rate }
  victim.play(lead ?? 'Death', lead ? 0.05 : 0.06)
}
export function resetStageFx(d: NativeDirector, stopHud = true): void {
  d.c.hud.letterbox(false)
  d.c.hud.marker(null, null)
  if (stopHud) {
    d.c.audio.heartbeat(0)
    d.c.hud.clearCall()
    d.c.hud.clearCaptions()
  }
}
export function clearMoments(d: NativeDirector): void {
  d.game.app.timeScale = 1
  if (d.m.flash > 0) {
    d.game.app.scene.exposure = d.m.baseExposure
  }
  d.m = new Moments()
  killFrame(d, false)
  vignette(d, 0)
  if (canvasFilter) {
    canvasFilter = ''
    ;(d.game.app.graphicsDevice.canvas as HTMLCanvasElement).style.filter = ''
  }
  resetStageFx(d, false)
  d.c.audio.stopAmbience()
  d.rig.release()
}
