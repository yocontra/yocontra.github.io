import { Mat4, math, Vec3 } from 'playcanvas'
import type { GameApplication } from '../client/application.ts'
import { clamp, destroyAll } from '../client/pc-utils.ts'
import { NativeWilds } from '../client/wilds.ts'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import { ASSETS, DYNAMIC_ASSETS } from '../content/manifest.ts'
import streetLife from '../content/street-life.json' with { type: 'json' }
import { OUTLAWS } from '../data/outlaws.ts'
import { DuelActor } from './native-actor.ts'
import type { ArenaLife, Stand } from './native-arenas.ts'

type CueProp = 'coin' | 'card' | 'crow' | 'tumbleweed' | 'door' | 'dog' | 'horse'
const IDLE_VARIANTS = [
  'Idle',
  'Idle_2',
  'Idle',
  'Idle_Headlow',
  'Idle_Stamp',
  'Idle',
  'Eating',
  'Idle_2_HeadLow',
]
const SHIFT_EVERY = 3
const IDLE_SPELL = 9
const CROW_FLIGHT_SECONDS = 8
const HEN_SCATTER_SECONDS = 2
const HEN_RUN = [-1.6, 0.6] as const
interface Spectator {
  actor: DuelActor
  home: Stand & { habit?: string; door?: readonly number[] | null; floor?: number; seatY?: number }
  hipsHeight: number
}
const clip = (actor: DuelActor, requested: string, fallback = 'Idle'): void =>
  actor.play(actor.hasAnimation(requested) ? requested : fallback, 0.18)
const placeStand = (actor: DuelActor, s: { x: number; y: number; z: number; yaw: number }) => {
  actor.place(s.x, s.y, s.z)
  actor.face(s.yaw * math.RAD_TO_DEG)
}
function placeSpectator(spectator: Spectator, home: Spectator['home']) {
  spectator.home = home
  const seated = home.habit === 'sit' || home.habit === 'whittle'
  placeStand(spectator.actor, { ...home, y: home.y - (seated ? spectator.hipsHeight - 0.1 : 0) })
  if (seated && home.seatY !== undefined) {
    spectator.actor.play('Town_Sit', 0)
    spectator.actor.model.anim?.update(0)
    const hips = spectator.actor.model.findByName('Hips')
    if (hips) {
      const localHips = hips.getPosition().y - spectator.actor.root.getPosition().y
      spectator.actor.place(
        home.x,
        home.seatY + spectator.actor.seatedHipOffset - localHips,
        home.z,
      )
    }
  } else {
    const habits: Readonly<Record<string, string>> = {
      sit: 'Town_Sit',
      whittle: 'Town_Sit',
      rail: 'Town_Rail',
      lean: 'Town_Lean',
    }
    clip(spectator.actor, habits[home.habit ?? 'stand'] ?? 'Idle')
  }
}

export class NativeAtmosphere {
  private readonly props = new Map<CueProp, DuelActor>()
  private readonly transients = new Set<DuelActor>()
  private readonly folk: Spectator[] = []
  private readonly horses: DuelActor[] = []
  private readonly crows: DuelActor[] = []
  private readonly hens: DuelActor[] = []
  private readonly shifts = new Map<DuelActor, { clip: string; left: number }>()
  private readonly tethers = new Map<DuelActor, { heading: number; sway: number }>()
  private readonly idlers = new Map<
    DuelActor,
    { variants: string[]; offset: number; turn: number }
  >()
  private idleTime = 0
  private signs: DuelActor | undefined
  private wilds: NativeWilds | undefined
  private readonly game: GameApplication
  private disposed = false as boolean
  private phase = ''
  private flight = -1
  private scatter = -1
  constructor(game: GameApplication) {
    this.game = game
  }
  async load(authored: ArenaLife = streetLife): Promise<void> {
    const allocation = authored.allocation
    const fakeouts = allocation?.fakeouts !== false
    const create = async (url: string, name: string): Promise<DuelActor> => {
      const actor = await DuelActor.create(this.game, url, name)
      if (this.disposed) {
        actor.destroy()
        throw new DOMException('Town life was closed', 'AbortError')
      }
      actor.root.enabled = false
      return actor
    }
    const spawnSet = (n: number, url: string, out: DuelActor[], prop?: CueProp) =>
      Array.from({ length: n }, async (_, i) => {
        const actor = await create(url, `town-${prop ?? 'hen'}-${i}`)
        out[i] = actor
        if (i === 0 && prop) {
          this.props.set(prop, actor)
        }
      })
    await Promise.all([
      ...(['coin', 'card', 'tumbleweed', 'door', 'dog'] as const)
        .filter((name) => (name === 'dog' ? allocation?.dog !== false : fakeouts))
        .map(async (name) => {
          this.props.set(name, await create(DYNAMIC_ASSETS[name].url, `fakeout-${name}`))
        }),
      ...spawnSet(allocation?.horses ?? 2, DYNAMIC_ASSETS.horse.url, this.horses, 'horse'),
      ...spawnSet(allocation?.crows ?? 7, AMBIENT_ASSETS.crow.url, this.crows, 'crow'),
      ...spawnSet(allocation?.hens ?? 3, AMBIENT_ASSETS.hen.url, this.hens),
      ...authored.folk.slice(0, allocation?.folk ?? authored.folk.length).map(async (spot, i) => {
        const variant = Math.max(
          0,
          OUTLAWS.findIndex((o) => o.look.base === spot.base),
        )
        const actor = await create(
          ASSETS[`outlaw-${variant}` as keyof typeof ASSETS].url,
          `townsfolk-${i}`,
        )
        const hips = actor.model.findByName('Hips')
        actor.weaponsVisible(false)
        this.folk[i] = {
          actor,
          home: spot,
          hipsHeight: hips ? hips.getPosition().y - actor.root.getPosition().y : 0.95,
        }
      }),
      ...(fakeouts
        ? [
            create(AMBIENT_ASSETS.shingles.url, 'town-shingles').then((s) => {
              this.signs = s
            }),
          ]
        : []),
      (fakeouts ? NativeWilds.create(this.game, 'duel') : Promise.resolve(undefined)).then(
        (wilds) => {
          if (this.disposed) {
            wilds?.destroy()
          } else {
            this.wilds = wilds
          }
        },
      ),
    ])
  }
  arrange(life: ArenaLife): void {
    for (const [i, spectator] of this.folk.entries()) {
      const home = life.folk[i]
      spectator.actor.root.enabled = Boolean(home)
      if (home) {
        placeSpectator(spectator, home)
      }
    }
    for (const [i, horse] of this.horses.entries()) {
      const stand = life.horses[i]
      horse.root.enabled = Boolean(stand)
      this.shifts.delete(horse)
      this.tethers.delete(horse)
      if (stand) {
        placeStand(horse, stand)
        this.tethers.set(horse, { heading: stand.yaw * math.RAD_TO_DEG, sway: 0 })
        this.settle(horse, i * 4.3)
      }
    }
    this.resetBirds(life)
    const dog = this.props.get('dog')
    if (dog) {
      placeStand(dog, life.dog)
      dog.root.enabled = true
      this.settle(dog, 2.1)
    }
    const door = this.props.get('door')
    if (door) {
      placeStand(door, life.door)
    }
    if (this.signs) {
      this.signs.root.enabled = life === streetLife || life.folk[0]?.x === streetLife.folk[0]?.x
      clip(this.signs, 'Wind')
    }
    this.transients.clear()
    for (const name of ['door', 'coin', 'card', 'tumbleweed'] as const) {
      const actor = this.props.get(name)
      if (actor) {
        actor.root.enabled = false
      }
    }
  }
  resetBirds(life: ArenaLife): void {
    this.flight = -1
    this.scatter = -1
    for (const [i, crow] of this.crows.entries()) {
      const offset = -1.5 + (i / 6) * 3
      const perch = life.crowPerches?.[i]
      crow.root.enabled = !life.crowPerches || Boolean(perch)
      crow.place(
        perch?.x ?? life.crows.x + (life.crows.along === 'x' ? offset : 0),
        perch?.y ?? life.crows.y,
        perch?.z ?? life.crows.z + (life.crows.along === 'x' ? 0 : offset),
      )
      crow.face(life.crows.face * math.RAD_TO_DEG + i * 7)
      clip(crow, 'Idle')
    }
    for (const [i, hen] of this.hens.entries()) {
      hen.root.enabled = Boolean(life.hens)
      if (life.hens) {
        hen.place(life.hens.x + Math.sin(i * 2.4) * 0.45, 0, life.hens.z + i * 0.7)
        hen.face(i * 120)
        clip(hen, 'Idle')
      }
    }
  }
  private settle(actor: DuelActor, offset: number): void {
    const variants = IDLE_VARIANTS.filter((name) => actor.hasAnimation(name))
    const turn = Math.floor((this.idleTime + offset) / IDLE_SPELL)
    this.idlers.set(actor, { variants, offset, turn })
    actor.idle(variants[turn % variants.length] ?? 'Idle')
    clip(actor, 'Idle')
  }
  private driftIdles(step: number): void {
    this.idleTime += step
    for (const [actor, idler] of this.idlers) {
      const turn = Math.floor((this.idleTime + idler.offset) / IDLE_SPELL)
      if (turn === idler.turn) {
        continue
      }
      idler.turn = turn
      actor.idle(idler.variants[turn % idler.variants.length] ?? 'Idle')
      if (!actor.root.enabled || this.transients.has(actor)) {
        continue
      }
      if (turn % SHIFT_EVERY === 0 && this.startShift(actor)) {
        continue
      }
      actor.play('Idle', 0.6)
    }
  }
  private startShift(actor: DuelActor): boolean {
    const tether = this.tethers.get(actor)
    if (!tether || this.shifts.has(actor)) {
      return false
    }
    const name = tether.sway > 0 ? 'Turn_R' : 'Turn_L'
    const duration = actor.animationTrack(name)?.duration
    if (!(actor.turns[name] && duration)) {
      return false
    }
    this.shifts.set(actor, { clip: name, left: duration })
    actor.play(name, 0.25)
    return true
  }
  private stepShifts(step: number): void {
    for (const [actor, shift] of this.shifts) {
      const turn = actor.turns[shift.clip]
      const tether = this.tethers.get(actor)
      if (!(turn && tether && actor.root.enabled) || this.transients.has(actor)) {
        this.shifts.delete(actor)
        continue
      }
      const dt = Math.min(step, shift.left)
      shift.left -= dt
      const degrees = turn.rate * dt
      const pivot = PIVOT.set(...turn.pivot)
      actor.root.getWorldTransform().transformPoint(pivot, pivot)
      ROTATE.setFromAxisAngle(Vec3.UP, degrees)
      const position = OFFSET.copy(actor.root.getPosition()).sub(pivot)
      ROTATE.transformVector(position, position)
      actor.root.setPosition(position.add(pivot))
      tether.sway += degrees
      actor.face(tether.heading + tether.sway)
      if (shift.left <= 0) {
        this.shifts.delete(actor)
        actor.play('Idle', 0.35)
      }
    }
  }
  private takeOff(): void {
    if (this.flight >= 0) {
      return
    }
    this.flight = 0
    this.scatter = 0
    for (const [i, crow] of this.crows.entries()) {
      if (crow.root.enabled) {
        crow.face(Math.atan2(3.4, 0.4 + i * 0.12) * math.RAD_TO_DEG)
        clip(crow, 'Fly')
      }
    }
    for (const [i, hen] of this.hens.entries()) {
      if (hen.root.enabled) {
        hen.face(Math.atan2(HEN_RUN[0], HEN_RUN[1]) * math.RAD_TO_DEG + (i - 1) * 12)
        clip(hen, 'Scatter')
      }
    }
  }
  cue(name: string, enemy: DuelActor | null): void {
    const alias: Readonly<Record<string, CueProp>> = {
      creak: 'door',
      cards: 'card',
      gust: 'tumbleweed',
    }
    const kind = alias[name] ?? (name as CueProp)
    const actor = this.props.get(kind)
    if (!actor) {
      return
    }
    if (kind === 'crow') {
      this.takeOff()
      return
    }
    const at = enemy?.root.getPosition()
    if (kind === 'coin') {
      actor.place((at?.x ?? 0) - 0.25, 1.2, (at?.z ?? 0) - 0.2)
    } else if (kind === 'card' || kind === 'tumbleweed') {
      actor.place(0, 0, at?.z ?? 0)
    }
    actor.root.enabled = true
    const clipName = (
      { dog: 'Attack', horse: 'Idle_HitReact_Left' } as Partial<Record<CueProp, string>>
    )[kind]
    clip(actor, clipName ?? 'Gun_Shoot')
    this.transients.add(actor)
  }
  private moveBirds(step: number): void {
    if (this.flight >= 0 && this.flight < CROW_FLIGHT_SECONDS) {
      const previous = this.flight
      this.flight = Math.min(this.flight + step, CROW_FLIGHT_SECONDS)
      for (const [i, crow] of this.crows.entries()) {
        if (!crow.root.enabled) {
          continue
        }
        const airborne = this.flight - Math.max(previous, i * 0.06)
        if (airborne > 0) {
          crow.root.translate(airborne * 3.4, airborne * 1.7, airborne * (0.4 + i * 0.12))
        }
        if (this.flight >= CROW_FLIGHT_SECONDS) {
          crow.root.enabled = false
        }
      }
    }
    if (this.scatter >= 0 && this.scatter < HEN_SCATTER_SECONDS) {
      const travel = Math.min(step, HEN_SCATTER_SECONDS - this.scatter)
      this.scatter += travel
      for (const hen of this.hens) {
        if (hen.root.enabled) {
          hen.root.translate(travel * HEN_RUN[0], 0, travel * HEN_RUN[1])
        }
      }
    }
  }
  update(dt = 0, phase = ''): void {
    if (phase && phase !== this.phase) {
      this.phase = phase
      if (phase === 'win' || phase === 'lose' || phase === 'coward') {
        this.takeOff()
        for (const horse of this.horses) {
          clip(horse, 'Idle_HitReact_Left')
          this.transients.add(horse)
        }
      }
    }
    const step = clamp(dt, 0, 0.1)
    this.moveBirds(step)
    this.stepShifts(step)
    this.driftIdles(step)
    for (const actor of this.transients) {
      if ((actor.model.anim?.baseLayer?.activeStateProgress ?? 0) < 0.98) {
        continue
      }
      if (actor === this.props.get('dog') || this.horses.includes(actor)) {
        clip(actor, 'Idle')
      } else {
        actor.root.enabled = false
      }
      this.transients.delete(actor)
    }
  }
  private allActors(): Set<DuelActor> {
    return new Set([
      ...this.props.values(),
      ...this.folk.map((p) => p.actor),
      ...this.horses,
      ...this.crows,
      ...this.hens,
      ...(this.signs ? [this.signs] : []),
    ])
  }
  warm(x: number, y: number, z: number): () => void {
    const original = [...this.allActors()].map((actor) => ({
      actor,
      position: actor.root.getLocalPosition().clone(),
      enabled: actor.root.enabled,
    }))
    for (const [i, { actor }] of original.entries()) {
      actor.root.enabled = true
      actor.place(x + (i % 3) * 0.4, y, z + Math.floor(i / 3) * 0.4)
    }
    return () => {
      for (const { actor, position, enabled } of original) {
        if (actor.root.parent) {
          actor.root.setLocalPosition(position)
          actor.root.enabled = enabled
        }
      }
    }
  }
  get stats() {
    return {
      folk: this.folk.length,
      horses: this.horses.length,
      crows: this.crows.length,
      hens: this.hens.filter((hen) => hen.root.enabled).length,
    }
  }
  destroy(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.wilds?.destroy()
    destroyAll([...this.allActors()])
    for (const c of [this.props, this.transients, this.idlers, this.shifts, this.tethers]) {
      c.clear()
    }
    for (const a of [this.folk, this.horses, this.crows, this.hens]) {
      a.length = 0
    }
  }
}
const PIVOT = new Vec3()
const OFFSET = new Vec3()
const ROTATE = new Mat4()
