import {
  ADDRESS_CLAMP_TO_EDGE,
  type Asset,
  type BatchGroup,
  type BatchManager,
  Color,
  type ContainerResource,
  DETAILMODE_MUL,
  type Entity,
  type RenderComponent,
  SEMANTIC_POSITION,
  StandardMaterial,
  type Texture,
  TYPE_FLOAT32,
  Vec2,
  type Vec3,
} from 'playcanvas'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import { propOwner } from '../content/environment-props.ts'
import { bucketOwner } from '../content/metal-buckets.ts'
import type { World } from '../ffa/sim/state.ts'
import type { GameApplication } from './application.ts'
import { NativeClockwork } from './clockwork.ts'
import {
  animateWind,
  prepareEnvironmentMaterial,
  sharedCloudMotion,
  worldCloudMaterials,
} from './environment-assets.ts'
import {
  applyEnvironmentFog,
  applyLightingPreset,
  type EnvironmentFogState,
} from './environment-lighting.ts'
import { EnvironmentPoster } from './environment-poster.ts'
import { FrontierLamps, ownLampGlass } from './frontier-lamps.ts'
import { NativeModelLods } from './model-lod.ts'
import { destroyAll, loadTex } from './pc-utils.ts'
import { NativeWilds } from './wilds.ts'

const LAMP_GLOW = 6
const REGION_SIZE = 32
function regionGroup(
  batcher: BatchManager,
  regions: Map<string, BatchGroup>,
  name: string,
  pos: Vec3,
): BatchGroup {
  const key = `${Math.floor(pos.x / REGION_SIZE)}:${Math.floor(pos.z / REGION_SIZE)}`
  let group = regions.get(key)
  if (!group) {
    group = batcher.addGroup(`${name}:${key}`, false, REGION_SIZE)
    regions.set(key, group)
  }
  return group
}
function assignBatch(
  component: RenderComponent,
  ctx: {
    ordinary: BatchGroup | undefined
    buckets: BatchGroup | undefined
    owner: Entity | undefined
    panes: Map<string, BatchGroup>
    regions: Map<string, BatchGroup>
    batcher: BatchManager | undefined
  },
): void {
  const pane = component.entity.name.startsWith('glass-')
  if (pane) {
    component.castShadows = false
  }
  const canBatch =
    !(ctx.owner && !component.enabled) &&
    component.meshInstances.every(
      (i) =>
        !(i.skinInstance || i.morphInstance) &&
        i.mesh?.vertexBuffer.format.elements.find((e) => e.name === SEMANTIC_POSITION)?.dataType ===
          TYPE_FLOAT32,
    )
  if (propOwner(component.entity) || !(ctx.batcher && canBatch)) {
    return
  }
  let target = ctx.buckets && bucketOwner(component.entity) ? ctx.buckets : ctx.ordinary
  if (pane) {
    const center = component.meshInstances[0]?.aabb.center
    if (center) {
      target = regionGroup(ctx.batcher, ctx.panes, 'environment-panes', center)
    }
  } else if (ctx.owner) {
    target = regionGroup(ctx.batcher, ctx.regions, 'environment-detail', ctx.owner.getPosition())
  }
  if (target) {
    component.batchGroupId = target.id
  }
}
/** Authored light/sky presets, native wind clips and spatial static batches for one scene. */
export class NativeEnvironment {
  private readonly game: GameApplication
  private readonly frontier: boolean
  private readonly frontierLamps: FrontierLamps | undefined
  private readonly posterState: EnvironmentPoster
  private readonly groups = new Map<Entity, number[]>()
  private readonly lods = new Map<Entity, NativeModelLods>()
  private readonly materials = new Set<StandardMaterial>()
  private readonly windows = new Set<StandardMaterial>()
  private readonly lampGlass = new Set<StandardMaterial>()
  private lanterns = 0
  private readonly cloudMaterials = new Set<StandardMaterial>()
  private readonly groundMaterials = new Set<StandardMaterial>()
  private cloudTexture: Texture | undefined
  private groundTexture: Texture | undefined
  private cloudTime = 0
  private readonly cloudOffset = new Vec2()
  private readonly cloudMotion: ReturnType<typeof sharedCloudMotion>
  private sky = ''
  private disposed = false as boolean
  private streetVisible = true as boolean
  private wilds: NativeWilds | undefined
  private clockwork: NativeClockwork | undefined
  private readonly fog: EnvironmentFogState = {
    denseFog: false,
    fogColor: new Color(),
    fogStart: 0,
    fogEnd: 0,
    haze: 0,
  }
  ready: Promise<void> = Promise.resolve()
  constructor(game: GameApplication, frontier = false) {
    this.game = game
    this.frontier = frontier
    this.frontierLamps = frontier ? new FrontierLamps(game) : undefined
    this.posterState = new EnvironmentPoster(game)
    this.cloudMotion = frontier ? sharedCloudMotion(game.app.graphicsDevice) : undefined
    const isClosed = () => this.disposed
    this.ready = Promise.all([
      this.setTime(frontier ? 0.3 : 0),
      loadTex(
        game,
        AMBIENT_ASSETS['cloud-shadow'].url,
        (tex) => {
          this.cloudTexture = tex
          for (const m of this.cloudMaterials) {
            this.applyDetail(m, tex, true)
          }
        },
        isClosed,
      ),
      frontier
        ? Promise.resolve()
        : loadTex(
            game,
            AMBIENT_ASSETS['ground-detail'].url,
            (tex) => {
              tex.addressU = ADDRESS_CLAMP_TO_EDGE
              tex.addressV = ADDRESS_CLAMP_TO_EDGE
              this.groundTexture = tex
              for (const m of this.groundMaterials) {
                this.applyDetail(m, tex, false)
              }
            },
            isClosed,
          ),
      frontier
        ? NativeWilds.create(game, 'frontier').then((w) => {
            if (this.disposed) {
              w.destroy()
            } else {
              this.wilds = w
            }
          })
        : NativeClockwork.create(game).then((c) => {
            if (this.disposed) {
              c.destroy()
            } else {
              c.visible(this.streetVisible)
              this.clockwork = c
            }
          }),
    ]).then(() => undefined)
    game.app.once('destroy', () => this.destroy())
    game.app.on('update', this.updateClouds)
  }
  syncTumbleweeds(world: World | undefined, dt: number): void {
    if (world) {
      this.wilds?.sync(world, dt)
    }
  }
  street(value: boolean): void {
    this.streetVisible = value
    this.clockwork?.visible(value)
  }
  clock(day: number, boss: boolean): void {
    this.clockwork?.time(day, boss)
  }
  toll(): void {
    this.clockwork?.toll()
  }
  clockFace(): Vec3 | null {
    return this.streetVisible ? (this.clockwork?.face() ?? null) : null
  }
  portrait(index: number, print: HTMLCanvasElement): void {
    this.posterState.portrait(index, print, this.disposed)
  }
  posterImage(): string | null {
    return this.posterState.image()
  }
  posterAnchor(): { center: Vec3; normal: Vec3 } | null {
    return this.posterState.anchor()
  }
  private readonly updateClouds = (dt: number): void => {
    const camera = this.game.camera.getPosition()
    for (const lod of this.lods.values()) {
      lod.update(camera)
    }
    this.cloudTime = (this.cloudTime + dt) % 3600
    this.cloudOffset.set((-this.cloudTime * 7.5) / 1024, (-this.cloudTime * 2.5) / 1024)
    if (this.cloudMotion) {
      this.cloudMotion.move(this.cloudOffset)
    } else {
      for (const m of this.cloudMaterials) {
        m.diffuseDetailMapOffset = this.cloudOffset
        m.update()
      }
    }
    if (this.lanterns > 0) {
      const t = this.cloudTime
      this.applyLampGlass(1 + Math.sin(t * 6.1) * 0.03 + Math.sin(t * 11.7) * 0.02)
    }
  }
  private applyLampGlass(flicker = 1): void {
    for (const m of this.lampGlass) {
      m.emissiveIntensity = this.lanterns * LAMP_GLOW * flicker
      m.update()
    }
  }
  private applyDetail(
    material: StandardMaterial,
    texture: Texture | undefined,
    clouds: boolean,
  ): void {
    material.diffuseDetailMap = texture ?? null
    material.diffuseDetailMapUv = 1
    material.diffuseDetailMode = DETAILMODE_MUL
    if (clouds) {
      this.cloudMotion?.prepare(material)
    }
    material.update()
  }
  setTime(day: number): Promise<void> {
    if (this.disposed) {
      return Promise.resolve()
    }
    const result = applyLightingPreset({
      game: this.game,
      frontier: this.frontier,
      day,
      windows: this.windows,
      fog: this.fog,
    })
    if (!result) {
      return Promise.resolve()
    }
    this.lanterns = result.lanterns
    this.frontierLamps?.time(this.lanterns)
    this.applyLampGlass()
    this.posterState.setDay(day)
    if (result.skyUrl !== this.sky) {
      this.sky = result.skyUrl
      this.ready = this.game.environment(result.skyUrl, 0.7, result.skyResolution)
    }
    return this.ready
  }
  dailyFog(enabled: boolean): void {
    if (this.disposed) {
      return
    }
    this.fog.denseFog = enabled
    applyEnvironmentFog(this.game, this.frontier, this.fog)
    this.game.post?.dailyFog(enabled)
  }
  poster(index: number, stamp: 'coward' | 'dead' | null = null): void {
    this.posterState.draw(index, stamp, this.disposed)
  }
  private ownMaterial(
    original: StandardMaterial,
    clones: Map<StandardMaterial, StandardMaterial>,
    node: Entity,
    worldClouds = false,
  ): StandardMaterial {
    if (original.name === 'WantedPaper') {
      this.posterState.registerNode(node)
    }
    let material = clones.get(original)
    if (!material) {
      material = original.clone()
      prepareEnvironmentMaterial(material, worldClouds)
      clones.set(original, material)
      this.materials.add(material)
    }
    if (material.name === 'WantedPaper') {
      this.posterState.registerMaterial(material)
    }
    if (material.name === 'LampGlass') {
      this.lampGlass.add(material)
      ownLampGlass(material, node, this.lanterns * LAMP_GLOW)
    }
    if (node.name.startsWith('windows-') || material.name === 'Dial') {
      this.windows.add(material)
    }
    if (!this.frontier && node.name.startsWith('ground-')) {
      this.groundMaterials.add(material)
      this.applyDetail(material, this.groundTexture, false)
    } else if (material.opacity === 1 && !material.emissiveMap && material.name !== 'WantedPaper') {
      this.cloudMaterials.add(material)
      this.applyDetail(material, this.cloudTexture, true)
    }
    return material
  }
  attach(root: Entity, asset: Asset): void {
    if (this.disposed || this.groups.has(root)) {
      return
    }
    animateWind(root, asset, this.frontier)
    this.frontierLamps?.attach(root)
    const lod = new NativeModelLods(root)
    this.lods.set(root, lod)
    const staticBatchSize = this.frontier && this.game.tier === 'low' ? 64 : 32
    const { batcher } = this.game.app
    const group = batcher?.addGroup('environment', false, staticBatchSize)
    const buckets = this.frontier ? batcher?.addGroup('environment-buckets', false, 104) : undefined
    const panes = new Map<string, BatchGroup>()
    const details = new Map<string, BatchGroup>()
    const clones = new Map<StandardMaterial, StandardMaterial>()
    const worldClouds = worldCloudMaterials(asset.resource as ContainerResource)
    for (const component of root.findComponents('render')) {
      if (component.entity.name.startsWith('shaft-')) {
        component.castShadows = false
      }
      for (const instance of component.meshInstances) {
        const original = instance.material
        if (!(original instanceof StandardMaterial)) {
          continue
        }
        instance.material = this.ownMaterial(
          original,
          clones,
          component.entity,
          worldClouds.has(original),
        )
        if (
          component.entity.name.startsWith('flora-') ||
          component.entity.name.startsWith('impostors-')
        ) {
          instance.castShadow = false
        }
      }
      assignBatch(component, {
        ordinary: group,
        buckets,
        owner: lod.owner(component),
        panes,
        regions: details,
        batcher,
      })
    }
    lod.update(this.game.camera.getPosition())
    const ids = [group, buckets, ...panes.values(), ...details.values()].flatMap((b) =>
      b ? [b.id] : [],
    )
    this.groups.set(root, ids)
    const posterLight = this.posterState.attachLight(root)
    this.game.app.batcher?.generate(ids)
    if (this.posterState.hasMaterials) {
      this.poster(0)
    }
    root.once('destroy', () => {
      lod.destroy()
      this.lods.delete(root)
      this.posterState.releaseRoot(root, posterLight, clones)
      for (const id of this.groups.get(root) ?? []) {
        this.game.app.batcher?.removeGroup(id)
      }
      this.groups.delete(root)
      this.frontierLamps?.release(root)
      for (const m of clones.values()) {
        for (const set of [
          this.windows,
          this.lampGlass,
          this.cloudMaterials,
          this.groundMaterials,
          this.materials,
        ]) {
          set.delete(m)
        }
        m.destroy()
      }
    })
  }
  destroy(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.game.app.off('update', this.updateClouds)
    this.wilds?.destroy()
    this.clockwork?.destroy()
    for (const ids of this.groups.values()) {
      for (const id of ids) {
        this.game.app.batcher?.removeGroup(id)
      }
    }
    this.groups.clear()
    this.frontierLamps?.destroy()
    for (const lod of this.lods.values()) {
      lod.destroy()
    }
    this.lods.clear()
    destroyAll([...this.materials])
    for (const set of [
      this.materials,
      this.windows,
      this.lampGlass,
      this.cloudMaterials,
      this.groundMaterials,
    ]) {
      set.clear()
    }
    this.posterState.destroy()
  }
}
