import {
  ADDRESS_CLAMP_TO_EDGE,
  type Asset,
  type BatchGroup,
  Color,
  type ContainerResource,
  DETAILMODE_MUL,
  type Entity,
  StandardMaterial,
  type Texture,
  Vec2,
  type Vec3,
} from 'playcanvas'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import type { World } from '../ffa/sim/state.ts'
import type { GameApplication } from './application.ts'
import { NativeClockwork } from './clockwork.ts'
import {
  animateWind,
  prepareEnvironmentMaterial,
  sharedCloudMotion,
  worldCloudMaterials,
} from './environment-assets.ts'
import { assignEnvironmentBatch } from './environment-detail-batches.ts'
import {
  applyEnvironmentFog,
  applyLightingPreset,
  type EnvironmentFogState,
} from './environment-lighting.ts'
import { EnvironmentPoster } from './environment-poster.ts'
import { FrontierLamps, ownLampGlass } from './frontier-lamps.ts'
import { NativeModelLods } from './model-lod.ts'
import { NativeWilds } from './wilds.ts'

const LAMP_GLOW = 6

interface EnvironmentFlags {
  disposed: boolean
  streetVisible: boolean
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
  private readonly flags: EnvironmentFlags = {
    disposed: false,
    streetVisible: true,
  }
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
    this.ready = Promise.all([
      this.setTime(frontier ? 0.3 : 0),
      game
        .loadTexture(AMBIENT_ASSETS['cloud-shadow'].url, { srgb: true, flipY: false })
        .then((asset) => {
          if (!this.flags.disposed) {
            this.cloudTexture = asset.resource as Texture
            for (const material of this.cloudMaterials) {
              this.applyClouds(material)
            }
          }
        }),
      frontier
        ? Promise.resolve()
        : game
            .loadTexture(AMBIENT_ASSETS['ground-detail'].url, { srgb: true, flipY: false })
            .then((asset) => {
              if (!this.flags.disposed) {
                this.groundTexture = asset.resource as Texture
                this.groundTexture.addressU = ADDRESS_CLAMP_TO_EDGE
                this.groundTexture.addressV = ADDRESS_CLAMP_TO_EDGE
                for (const material of this.groundMaterials) {
                  this.applyGround(material)
                }
              }
            }),
    ]).then(() => undefined)
    this.ready = Promise.all([
      this.ready,
      frontier
        ? NativeWilds.create(game, 'frontier').then((wilds) => {
            if (this.flags.disposed) {
              wilds.destroy()
            } else {
              this.wilds = wilds
            }
          })
        : NativeClockwork.create(game).then((clockwork) => {
            if (this.flags.disposed) {
              clockwork.destroy()
            } else {
              clockwork.visible(this.flags.streetVisible)
              this.clockwork = clockwork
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
    this.flags.streetVisible = value
    this.clockwork?.visible(value)
  }

  clock(day: number, boss: boolean): void {
    this.clockwork?.time(day, boss)
  }

  toll(): void {
    this.clockwork?.toll()
  }

  /** The visible clock face's centre, for the duel's clock inserts. */
  clockFace(): Vec3 | null {
    return this.flags.streetVisible ? (this.clockwork?.face() ?? null) : null
  }

  /** His mugshot for poster `index`; reprinted at once if that poster is up. */
  portrait(index: number, print: HTMLCanvasElement): void {
    this.posterState.portrait(index, print, this.flags.disposed)
  }

  /** The poster as currently printed (stamps included), for the result card. */
  posterImage(): string | null {
    return this.posterState.image()
  }

  /** The visible wanted paper's centre and the way it faces, for the poster shot. */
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
      for (const material of this.cloudMaterials) {
        material.diffuseDetailMapOffset = this.cloudOffset
        material.update()
      }
    }
    if (this.lanterns > 0) {
      const t = this.cloudTime
      this.applyLampGlass(1 + Math.sin(t * 6.1) * 0.03 + Math.sin(t * 11.7) * 0.02)
    }
  }

  private applyLampGlass(flicker = 1): void {
    for (const material of this.lampGlass) {
      material.emissiveIntensity = this.lanterns * LAMP_GLOW * flicker
      material.update()
    }
  }

  private applyClouds(material: StandardMaterial): void {
    material.diffuseDetailMap = this.cloudTexture ?? null
    material.diffuseDetailMapUv = 1
    material.diffuseDetailMode = DETAILMODE_MUL
    this.cloudMotion?.prepare(material)
    material.update()
  }

  private applyGround(material: StandardMaterial): void {
    material.diffuseDetailMap = this.groundTexture ?? null
    material.diffuseDetailMapUv = 1
    material.diffuseDetailMode = DETAILMODE_MUL
    material.update()
  }

  setTime(day: number): Promise<void> {
    if (this.flags.disposed) {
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
    if (this.flags.disposed) {
      return
    }
    this.fog.denseFog = enabled
    applyEnvironmentFog(this.game, this.frontier, this.fog)
    this.game.post?.dailyFog(enabled)
  }

  poster(index: number, stamp: 'coward' | 'dead' | null = null): void {
    this.posterState.draw(index, stamp, this.flags.disposed)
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
      this.applyGround(material)
    } else if (material.opacity === 1 && !material.emissiveMap && material.name !== 'WantedPaper') {
      this.cloudMaterials.add(material)
      this.applyClouds(material)
    }
    return material
  }

  attach(root: Entity, asset: Asset): void {
    if (this.flags.disposed || this.groups.has(root)) {
      return
    }
    animateWind(root, asset, this.frontier)
    this.frontierLamps?.attach(root)
    const lod = new NativeModelLods(root)
    this.lods.set(root, lod)
    // Low-tier Frontier benefits from fewer static submissions in wide street views.
    const staticBatchSize = this.frontier && this.game.tier === 'low' ? 64 : 32
    const { batcher } = this.game.app
    const group = batcher?.addGroup('environment', false, staticBatchSize)
    // A strike rebuilds the small bucket group and leaves the static town batches intact.
    const buckets = this.frontier ? batcher?.addGroup('environment-buckets', false, 104) : undefined
    // Disabling an intact pane dirties only its street cell, including on Low quality.
    const panes = new Map<string, BatchGroup>()
    const details = new Map<string, BatchGroup>()
    const clones = new Map<StandardMaterial, StandardMaterial>()
    const worldClouds = worldCloudMaterials(asset.resource as ContainerResource)
    for (const component of root.findComponents('render')) {
      // Authored additive light shafts are illumination, never opaque shadow casters.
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
      assignEnvironmentBatch(component, {
        ordinary: group,
        buckets,
        owner: lod.owner(component),
        panes,
        regions: details,
        batcher,
      })
    }
    lod.update(this.game.camera.getPosition())
    const ids = [group, buckets, ...panes.values(), ...details.values()].flatMap((batch) =>
      batch ? [batch.id] : [],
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
      for (const material of clones.values()) {
        this.windows.delete(material)
        this.lampGlass.delete(material)
        this.cloudMaterials.delete(material)
        this.groundMaterials.delete(material)
        this.materials.delete(material)
        material.destroy()
      }
    })
  }

  destroy(): void {
    if (this.flags.disposed) {
      return
    }
    this.flags.disposed = true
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
    for (const material of this.materials) {
      material.destroy()
    }
    this.materials.clear()
    this.windows.clear()
    this.lampGlass.clear()
    this.posterState.destroy()
    this.cloudMaterials.clear()
    this.groundMaterials.clear()
  }
}
