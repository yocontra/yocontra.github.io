import {
  BLEND_NORMAL,
  Color,
  type ContainerResource,
  type Entity,
  type GraphNode,
  type StandardMaterial,
  Vec3,
} from 'playcanvas'
import { DYNAMIC_ASSETS } from '../content/manifest.ts'
import type { World } from '../ffa/sim/state.ts'
import type { SimEvent } from '../ffa/sim/types.ts'
import { prepareNativeMaterials } from '../scene/native-materials.ts'
import { addPart, mkMat } from '../scene/pc-helpers.ts'
import type { GameApplication } from './application.ts'
import { DynamiteFlight } from './dynamite-flight.ts'
import { clamp, destroyAll } from './pc-utils.ts'

const ITEM_KINDS = [
  'rifle',
  'shotgun',
  'dynamite',
  'strongbox',
  'bag0',
  'bag1',
  'bag2',
  'bag3',
] as const
/** Authored props show the same pickups, dropped carry and strongbox that the server tracks. */
export class FrontierItems {
  private readonly game: GameApplication
  private readonly models = new Map<keyof typeof DYNAMIC_ASSETS, ContainerResource>()
  private readonly items = new Map<string, Entity>()
  private readonly flights = new Map<DynamiteFlight, Entity>()
  private readonly marker: StandardMaterial
  private world: World | undefined
  private seed: number | undefined
  private tick = -1
  private disposed = false as boolean
  private readonly materialReleases: (() => void)[] = []
  private constructor(game: GameApplication) {
    this.game = game
    this.marker = mkMat({
      diffuse: new Color(0.65, 0.47, 0.19),
      emissive: new Color(0.22, 0.13, 0.035),
      metalness: 0,
      opacity: 0.2,
    })
    this.marker.blendType = BLEND_NORMAL
    this.marker.depthWrite = false
    this.marker.update()
  }
  static async create(game: GameApplication): Promise<FrontierItems> {
    const result = new FrontierItems(game)
    const closed = () => new DOMException('Pickups were closed', 'AbortError')
    try {
      await Promise.all(
        ITEM_KINDS.map(async (key) => {
          const { url } = DYNAMIC_ASSETS[key]
          const asset = await game.loadContainer(url)
          if (result.disposed) {
            game.releaseContainer(url)
            throw closed()
          }
          const resource = asset.resource as ContainerResource
          try {
            const release = await prepareNativeMaterials(game, resource)
            if (result.disposed) {
              release()
              throw closed()
            }
            result.materialReleases.push(release)
            result.models.set(key, resource)
          } catch (error) {
            game.releaseContainer(url)
            throw error
          }
        }),
      )
      if (!game.stage.parent) {
        throw closed()
      }
      return result
    } catch (error) {
      result.destroy()
      throw error
    }
  }
  update(world: World | undefined): void {
    if (this.disposed || !world) {
      return
    }
    this.useWorld(world)
    this.animateThrows()
    if (world.tick === this.tick) {
      return
    }
    this.tick = world.tick
    const keep = new Set<string>()
    for (const bag of world.bags) {
      const kind = `bag${clamp(bag.style, 0, 3)}` as keyof typeof DYNAMIC_ASSETS
      this.place(`bag:${bag.id}`, kind, { x: bag.x, y: 0, z: bag.z }, keep)
    }
    for (const pickup of world.pickups) {
      const spot = world.layout.pickups[pickup.spot]
      if (spot && pickup.availableAt <= world.tick) {
        this.place(
          `pickup:${pickup.spot}`,
          spot.kind,
          { x: spot.x, y: (spot.y ?? 0) + 0.15, z: spot.z, floorY: spot.y ?? 0 },
          keep,
        )
      }
    }
    if (world.strongbox) {
      const spot = world.layout.strongboxes[world.strongbox.spot]
      if (spot) {
        this.place(
          `strongbox:${world.strongbox.spot}`,
          'strongbox',
          { x: spot.x, y: spot.y ?? 0, z: spot.z },
          keep,
        )
      }
    }
    for (const fuse of world.fuses) {
      const flying = [...this.flights.keys()].some(
        (f) => f.by === fuse.by && f.target.x === fuse.x && f.target.z === fuse.z,
      )
      if (!flying) {
        this.place(
          `fuse:${fuse.by}:${fuse.explodeAt}`,
          'dynamite',
          { x: fuse.x, y: 0.05, z: fuse.z, floorY: 0 },
          keep,
        )
      }
    }
    for (const [key, entity] of this.items) {
      if (!keep.has(key)) {
        entity.destroy()
        this.items.delete(key)
      }
    }
  }
  throwDynamite(
    event: Extract<SimEvent, { type: 'dynamite_thrown' }>,
    origin: Vec3,
    { hand, world }: { hand: () => GraphNode | null; world: World | undefined },
  ): void {
    const resource = this.models.get('dynamite')
    if (this.disposed || !resource) {
      return
    }
    this.useWorld(world)
    const flight = new DynamiteFlight({
      by: event.player,
      target: new Vec3(event.x, 0.05, event.z),
      started: performance.now(),
      hand,
      origin,
    })
    const item = resource.instantiateRenderEntity({ castShadows: false, receiveShadows: true })
    item.setPosition(origin)
    this.game.stage.addChild(item)
    this.flights.set(flight, item)
    this.tick = -1
  }
  private animateThrows(): void {
    const now = performance.now()
    for (const [flight, item] of this.flights) {
      const sample = flight.sample(now)
      if (sample.done) {
        item.destroy()
        this.flights.delete(flight)
        this.tick = -1
        continue
      }
      item.setPosition(flight.position)
      item.setEulerAngles(sample.held ? 0 : sample.progress * 720, 0, 65)
    }
  }
  private place(
    key: string,
    kind: keyof typeof DYNAMIC_ASSETS,
    at: { x: number; y: number; z: number; floorY?: number },
    keep: Set<string>,
  ): void {
    keep.add(key)
    if (this.items.has(key)) {
      return
    }
    const resource = this.models.get(kind)
    if (!resource) {
      return
    }
    const item = resource.instantiateRenderEntity({ castShadows: false, receiveShadows: true })
    item.name = key
    item.setPosition(at.x, at.y, at.z)
    this.game.stage.addChild(item)
    addPart(item, 'pickup-marker', {
      type: 'cylinder',
      mat: this.marker,
      scale: [0.48, 0.004, 0.48],
      pos: [0, (at.floorY ?? at.y) - at.y + 0.012, 0],
    })
    this.items.set(key, item)
  }
  private useWorld(world: World | undefined): void {
    if (world === this.world && world?.seed === this.seed) {
      return
    }
    this.clearItems()
    this.world = world
    this.seed = world?.seed
    this.tick = -1
  }
  private clearItems(): void {
    destroyAll([...this.flights.values()])
    this.flights.clear()
    destroyAll([...this.items.values()])
    this.items.clear()
  }
  destroy(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.clearItems()
    this.world = undefined
    for (const release of this.materialReleases.splice(0)) {
      release()
    }
    for (const key of this.models.keys()) {
      this.game.releaseContainer(DYNAMIC_ASSETS[key].url)
    }
    this.models.clear()
    this.marker.destroy()
  }
}
