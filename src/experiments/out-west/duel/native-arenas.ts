import {
  BLEND_NORMAL,
  Color,
  Curve,
  CurveSet,
  EMITTERSHAPE_BOX,
  Entity,
  LIGHTFALLOFF_INVERSESQUARED,
  type Texture,
  type Vec3,
} from 'playcanvas'
import type { PlayOpts, SfxName } from '../audio/audio.ts'
import type { GameApplication } from '../client/application.ts'
import { NativeEnvironment } from '../client/environment.ts'
import { addLight, clamp, destroyAll, loadTex } from '../client/pc-utils.ts'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import bank from '../content/bank.json' with { type: 'json' }
import depot from '../content/depot.json' with { type: 'json' }
import lightingPresets from '../content/lighting.json' with { type: 'json' }
import { ASSETS } from '../content/manifest.ts'
import mission from '../content/mission.json' with { type: 'json' }
import streetLife from '../content/street-life.json' with { type: 'json' }
import type { ArenaLife } from '../contract/ambient.ts'
import { mkEntity } from '../scene/pc-helpers.ts'
import { clamp01, smoothstep, V } from './native-camera.ts'
import type { NativeDirector } from './native-director.ts'
import { AMB, ambience, pos, say } from './native-moments.ts'
export interface DustOpts {
  speed?: number
  size?: number
  life?: number
  alpha?: number
  up?: number
  dir?: Vec3
  tint?: [number, number, number]
}
export function createDust(game: GameApplication) {
  const bursts: { entity: Entity; age: number; life: number; destroy: () => void }[] = []
  let texture: Texture | undefined
  let closed = false
  const ready = loadTex(
    game,
    AMBIENT_ASSETS.dust.url,
    (t) => {
      texture = t
    },
    () => closed,
  )
  return {
    ready,
    emit(at: Vec3, count: number, o: DustOpts = {}): void {
      if (closed || !texture) {
        return
      }
      let burst = bursts.find((entry) => entry.age >= entry.life)
      if (!burst) {
        if (bursts.length >= 8) {
          return
        }
        const entity = mkEntity('duel-dust', { parent: game.stage })
        burst = { entity, age: 0, life: 0, destroy: () => entity.destroy() }
        bursts.push(burst)
      }
      const {
        speed = 0.7,
        up = 0.3,
        size = 0.12,
        life = 1,
        alpha = 0.4,
        dir,
        tint = [0.78, 0.66, 0.5],
      } = o
      const [dx, dy, dz] = [dir?.x ?? 0, dir?.y ?? 0, dir?.z ?? 0]
      const [r, g, b] = tint
      const { entity } = burst
      entity.removeComponent('particlesystem')
      entity.setPosition(at)
      entity.addComponent('particlesystem', {
        numParticles: clamp(count, 1, 48),
        lifetime: life,
        rate: 0.001,
        rate2: 0.004,
        loop: false,
        autoPlay: true,
        colorMap: texture,
        blendType: BLEND_NORMAL,
        lighting: false,
        depthWrite: false,
        emitterShape: EMITTERSHAPE_BOX,
        emitterExtents: V(0.15, 0.02, 0.15),
        velocityGraph: new CurveSet(
          [0, dx - speed, 1, (dx - speed) * 0.2],
          [0, dy + up, 1, (dy + up) * 0.3],
          [0, dz - speed, 1, (dz - speed) * 0.2],
        ),
        velocityGraph2: new CurveSet(
          [0, dx + speed, 1, (dx + speed) * 0.2],
          [0, dy + up * 1.6, 1, (dy + up) * 0.5],
          [0, dz + speed, 1, (dz + speed) * 0.2],
        ),
        colorGraph: new CurveSet([0, r, 1, r * 0.95], [0, g, 1, g * 0.94], [0, b, 1, b * 0.96]),
        alphaGraph: new Curve([0, 0, 0.12, alpha, 1, 0]),
        scaleGraph: new Curve([0, size, 1, size * 3.2]),
      })
      burst.age = 0
      burst.life = life + 0.1
    },
    update(dt: number): void {
      for (const b of bursts) {
        if (b.age < b.life) {
          b.age += dt
          if (b.age >= b.life) {
            b.entity.removeComponent('particlesystem')
          }
        }
      }
    },
    destroy(): void {
      closed = true
      destroyAll(bursts)
    },
  }
}
export type ArenaId = 'street' | 'depot' | 'mission' | 'bank'
export type { ArenaLife, Stand } from '../contract/ambient.ts'

const LAMP_INTENSITY = 4
const ARENAS = { depot, mission, bank }
export function campaignSeats(life: ArenaLife, streetClearance = false): ArenaLife {
  const clearance: Readonly<Record<number, number>> = streetClearance
    ? { 4: 0.25, 6: 0.265, 8: 0.21 }
    : {}
  return {
    ...life,
    folk: life.folk.map((spot, index) => {
      if (spot.habit !== 'sit' && spot.habit !== 'whittle') {
        return spot
      }
      const floor = spot.floor ?? 0.34
      const forward = clearance[index] ?? 0
      return {
        ...spot,
        x: spot.x + Math.sin(spot.yaw) * forward,
        z: spot.z + Math.cos(spot.yaw) * forward,
        floor,
        seatY: floor + 0.496_151,
      }
    }),
  }
}
const STREET: ArenaLife = campaignSeats(streetLife, true)
export function arenaForSlot(slot: number): ArenaId {
  return (
    (
      [
        ['depot', 6, 9],
        ['mission', 10, 12],
        ['bank', 13, 14],
      ] as const
    ).find(([, lo, hi]) => slot >= lo && slot <= hi)?.[0] ?? 'street'
  )
}

export class NativeArenas {
  private current: Entity | null = null
  private epoch = 0
  private currentUrl = '' as string
  private requestedUrl = '' as string
  private readonly lights: Entity[] = []
  private readonly lightScales: number[] = []
  private lampIntensity = 0
  private flickerTime = 0
  private dailyDenseFog = false as boolean
  private lightingEpoch = 0
  private readonly game: GameApplication
  private readonly environment: NativeEnvironment
  private readonly stanceFill: Entity
  id: ArenaId = 'street'
  life: ArenaLife = STREET
  constructor(game: GameApplication) {
    this.game = game
    this.environment = new NativeEnvironment(game)
    this.stanceFill = addLight(game.stage, 'Duel lantern reflection', {
      type: 'omni',
      color: new Color(1, 0.86, 0.71),
      range: 8,
      intensity: 0,
      castShadows: false,
      enabled: false,
    })
    game.app.on('update', this.flicker)
  }
  private readonly flicker = (dt: number): void => {
    if (this.lampIntensity <= 0) {
      return
    }
    this.flickerTime = (this.flickerTime + dt) % 600
    const t = this.flickerTime
    for (const [i, light] of this.lights.entries()) {
      if (light.light) {
        const p = i * 1.37
        const breath = Math.sin(t * 7.3 + p) * 0.035 + Math.sin(t * 13.1 + p * 2.3) * 0.025
        const gutter = Math.max(0, Math.sin(t * 2.1 + p * 3.1) - 0.93) * 0.9
        light.light.intensity =
          this.lampIntensity * (this.lightScales[i] ?? 1) * (1 + breath - gutter)
      }
    }
  }
  async show(id: ArenaId): Promise<void> {
    const epoch = ++this.epoch
    const url = id === 'street' ? '' : ASSETS[id].url
    this.requestedUrl = url
    const next = url ? await this.game.instantiate(url, `arena-${id}`) : null
    if (epoch !== this.epoch) {
      next?.destroy()
      if (url && url !== this.requestedUrl && url !== this.currentUrl) {
        this.game.releaseContainer(url)
      }
      return
    }
    const previousUrl = this.currentUrl
    this.current?.destroy()
    this.current = next
    this.currentUrl = url
    if (previousUrl && previousUrl !== url) {
      this.game.releaseContainer(previousUrl)
    }
    this.id = id
    this.stanceFill.enabled = false
    this.environment.street(id === 'street')
    const streetRoot = this.game.stage.findByName('duel-street')
    for (const name of ['street', 'ambiance.dressing']) {
      const node = streetRoot?.findByName(name)
      if (node) {
        node.enabled = id === 'street'
      }
    }
    this.life = id === 'street' ? STREET : campaignSeats(ARENAS[id].life)
    const root = next ?? streetRoot
    if (root instanceof Entity) {
      const asset = await this.game.loadContainer(ASSETS[id === 'street' ? 'duel' : id].url)
      if (epoch !== this.epoch) {
        return
      }
      this.environment.attach(root, asset)
    }
    await this.environment.ready
    if (epoch === this.epoch) {
      this.placeLamps(id)
    }
  }
  private placeLamps(id: ArenaId): void {
    destroyAll(this.lights)
    this.lightScales.length = 0
    const lamps: readonly (readonly number[])[] =
      id === 'street'
        ? [
            [10.2, 2.9, 2],
            [-10.2, 2.9, 18],
          ]
        : ARENAS[id].lamps
    const lampOpts = {
      type: 'omni' as const,
      color: new Color(1, 0.66, 0.34),
      range: 9,
      intensity: 0,
      falloffMode: LIGHTFALLOFF_INVERSESQUARED,
      castShadows: false,
      enabled: false,
    }
    for (const [i, [x = 0, y = 0, z = 0, s = 1]] of lamps.entries()) {
      this.lights.push(addLight(this.game.stage, `arena-lamp-${i}`, lampOpts, [x, y, z]))
      this.lightScales.push(s)
    }
    this.applyLamps()
  }
  night(day: number): void {
    const glow =
      lightingPresets[clamp(Math.round(day * 20), 0, lightingPresets.length - 1)]?.lanterns ?? 0
    this.lampIntensity = glow * LAMP_INTENSITY
    if (this.stanceFill.light) {
      const amount = clamp01((glow - 0.74) / 0.26)
      this.stanceFill.light.intensity = 0.42 * smoothstep(amount)
      this.stanceFill.light.enabled = amount > 0 && !this.dailyDenseFog
    }
    this.applyLamps()
  }
  seatStanceFill(actor: Entity | undefined, boss: boolean): void {
    if (!actor || this.dailyDenseFog) {
      this.stanceFill.enabled = false
      return
    }
    const head = actor.findByName('Head')?.getPosition() ?? actor.getPosition()
    this.stanceFill.setPosition(head.x - 1.1, head.y + 0.48, head.z + (boss ? -2.8 : 2.8))
    this.stanceFill.enabled = true
  }
  private applyLamps(): void {
    for (const [i, l] of this.lights.entries()) {
      if (l.light) {
        l.light.intensity = this.lampIntensity * (this.lightScales[i] ?? 1)
        l.light.enabled = this.lampIntensity > 0
      }
    }
  }
  async lighting(day: number, index = 0): Promise<void> {
    const epoch = ++this.lightingEpoch
    this.night(day)
    this.environment.poster(index)
    await this.environment.setTime(day)
    if (epoch !== this.lightingEpoch) {
      return
    }
    const night = this.dailyDenseFog ? 0 : clamp01((day - 0.72) / 0.28)
    this.game.app.scene.skyboxIntensity = 0.7 * (1 + night)
    this.environment.clock(day, index === 16)
  }
  toll = (): void => this.environment.toll()
  clockFace = () => this.environment.clockFace()
  posterAnchor = () => this.environment.posterAnchor()
  posterImage = () => this.environment.posterImage()
  stampPoster = (index: number, stamp: 'coward' | 'dead' | null): void =>
    this.environment.poster(index, stamp)
  posterPortrait = (index: number, print: HTMLCanvasElement): void =>
    this.environment.portrait(index, print)
  dailyFog(enabled: boolean): void {
    this.dailyDenseFog = enabled
    this.environment.dailyFog(enabled)
  }
  destroy(): void {
    this.game.app.off('update', this.flicker)
    this.lightingEpoch++
    this.epoch++
    this.environment.destroy()
    this.stanceFill.destroy()
    this.current?.destroy()
    if (this.currentUrl) {
      this.game.releaseContainer(this.currentUrl)
    }
    destroyAll(this.lights)
  }
}
type CueDef = readonly [
  cap: string,
  sfx?: SfxName,
  play?: PlayOpts,
  loc?: (d: NativeDirector) => Vec3,
  atmo?: boolean,
  act?: (d: NativeDirector) => void,
]
const stand = (s: { x: number; y: number; z: number }, up = 0): Vec3 => V(s.x, s.y + up, s.z)
const boardwalk = (d: NativeDirector, y: number): Vec3 =>
  V(-10, y, -5 + Math.random() * 15 + pos(d.player).z)
const him = (d: NativeDirector): Vec3 => pos(d.enemy).add(V(0, 1.5, 0))
const ALIASES: Readonly<Record<string, string>> = {
  creak: 'door',
  'gang-drr': 'heckle',
  'piano-stop': 'piano',
  gunshot: 'shot',
  'distant-shot': 'shot',
}
const c = (...args: CueDef): CueDef => args
const CUES: Readonly<Record<string, CueDef>> = {
  door: c(
    '[a saloon door creaks]',
    'door',
    { gain: 1, reverb: 0.4 },
    (d) => stand(d.arenas.life.door, 1.4),
    true,
    (d) =>
      d.dust.emit(stand(d.arenas.life.door, 0.45), 10, {
        speed: 0.6,
        size: 0.12,
        life: 1.2,
        alpha: 0.25,
        up: 0.3,
      }),
  ),
  heckle: c(
    '[from the crowd] “DRR… rinks on me!”',
    'shout',
    { gain: 0.5, rate: 0.82, reverb: 0.4 },
    (d) => boardwalk(d, 1.6),
  ),
  piano: c('[the piano stops]', 'piano', { gain: 0.5, offset: 6.1, duration: 0.5 }, (d) =>
    stand(d.arenas.life.door, 1.6),
  ),
  shot: c('[a distant gunshot]', 'fireBig', { gain: 0.35, lowpass: 1400, reverb: 0.8 }, (d) =>
    V(40, 3, pos(d.player).z - 60),
  ),
  crow: c(
    '[a crow caws]',
    'crow',
    { gain: 0.9, reverb: 0.3 },
    (d) => stand(d.arenas.life.crows, 0.4),
    true,
  ),
  dog: c(
    '[a dog barks]',
    'dog',
    { gain: 0.8, reverb: 0.5 },
    (d) => stand(d.arenas.life.dog, 0.5),
    true,
  ),
  horse: c(
    '[a horse whinnies]',
    'horse',
    { gain: 0.8, reverb: 0.3 },
    (d) => stand(d.arenas.life.horses[0] ?? d.arenas.life.dog, 1.8),
    true,
  ),
  coin: c('[a coin spins in the air]', 'coin', { gain: 0.8, reverb: 0.2 }, him, true),
  bottle: c('[a bottle smashes]', 'bottle', { gain: 1, reverb: 0.4 }, (d) => boardwalk(d, 1)),
  hiccup: c('[hic!]', 'shout', { gain: 0.3, rate: 1.6 }, him, false, (d) =>
    d.enemy?.play('Idle_Drunk', 0.04),
  ),
  twitch: c('[his hand twitches]', 'holster', { gain: 0.25, rate: 1.3 }, him, false, (d) =>
    d.enemy?.play('Flinch', 0.04),
  ),
  whistle: c('[his whistle stops dead]', 'hawk', { gain: 0.25, rate: 1.25 }, him),
  lantern: c('[a lantern gutters]', 'door', { gain: 0.25, rate: 1.4, reverb: 0.3 }, (d) =>
    boardwalk(d, 2.5),
  ),
  tumbleweed: c('[a tumbleweed rolls by]', undefined, undefined, undefined, true),
  gust: c('[a gust of wind]', undefined, undefined, undefined, true, (d) => {
    ambience(d, AMB.gust, 0.2)
    d.dust.emit(V(-4, 0.2, pos(d.player).z + 3), 30, {
      speed: 2,
      size: 0.2,
      life: 1.6,
      alpha: 0.3,
      dir: V(3, 0, 0),
    })
  }),
  cards: c('[cards scatter]', undefined, undefined, undefined, true),
  miscount: c('', undefined, undefined, undefined, false, (d) => {
    say(d, d.outlaw.name, '…TWELVE!', { ms: 1100, force: true })
    d.enemy?.play('Flinch', 0.04)
  }),
}
export function fakeOut(d: NativeDirector, name: string): void {
  const key = ALIASES[name] ?? name
  const [cap, sfx, play, loc, atmo, act] = CUES[key] ?? CUES.door ?? ['']
  if (cap) {
    d.c.hud.fake(cap)
  }
  if (sfx) {
    const where = loc?.(d)
    d.c.audio.play(sfx, { ...play, ...(where ? { pos: where } : {}) })
  }
  if (atmo) {
    d.atmosphere.cue(key, d.enemy)
  }
  act?.(d)
}
