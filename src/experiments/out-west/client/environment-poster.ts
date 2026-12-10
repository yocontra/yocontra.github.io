import { Color, Entity, PIXELFORMAT_RGBA8, type StandardMaterial, Texture, Vec3 } from 'playcanvas'
import { OUTLAWS } from '../data/outlaws.ts'
import { drawPoster } from '../ui/poster.ts'
import type { GameApplication } from './application.ts'

/** Owns the wanted-poster canvas, texture, materials and lantern fixtures across attached scenes. */
export class EnvironmentPoster {
  private readonly game: GameApplication
  private readonly posterMaterials = new Set<StandardMaterial>()
  private readonly posterLights = new Set<Entity>()
  private readonly posterNodes = new Set<Entity>()
  private posterLightIntensity = 0
  private posterTexture: Texture | undefined
  private posterCanvas: HTMLCanvasElement | undefined
  private readonly portraits = new Map<number, HTMLCanvasElement>()
  private printed: { index: number; stamp: 'coward' | 'dead' | null } | null = null

  constructor(game: GameApplication) {
    this.game = game
  }

  get hasMaterials(): boolean {
    return this.posterMaterials.size > 0
  }

  registerNode(node: Entity): void {
    this.posterNodes.add(node)
  }

  registerMaterial(material: StandardMaterial): void {
    this.posterMaterials.add(material)
  }

  attachLight(root: Entity): Entity | null {
    const posterLight = root.findByName('poster-lantern-light')
    if (!(posterLight instanceof Entity)) {
      return null
    }
    posterLight.addComponent('light', {
      type: 'omni',
      color: new Color(1, 0.62, 0.27),
      range: 2.5,
      intensity: 0,
      castShadows: false,
    })
    this.posterLights.add(posterLight)
    this.updateLights()
    return posterLight
  }

  setDay(day: number): void {
    this.posterLightIntensity = Math.max(0, Math.min(1, (day - 0.6) / 0.2)) * 1.2
    this.updateLights()
  }

  private updateLights(): void {
    // The wanted post is shared across arenas; its entity hierarchy owns light visibility.
    for (const fixture of this.posterLights) {
      if (fixture.light) {
        fixture.light.intensity = this.posterLightIntensity
        fixture.light.enabled = this.posterLightIntensity > 0
      }
    }
  }

  portrait(index: number, print: HTMLCanvasElement, disposed: boolean): void {
    this.portraits.set(index, print)
    if (this.printed?.index === index) {
      this.draw(index, this.printed.stamp, disposed)
    }
  }

  image(): string | null {
    return this.posterCanvas?.toDataURL('image/jpeg', 0.8) ?? null
  }

  anchor(): { center: Vec3; normal: Vec3 } | null {
    for (const node of this.posterNodes) {
      if (!(node.enabled && node.parent?.enabled && node.render)) {
        continue
      }
      const box = node.render.meshInstances[0]?.aabb
      if (!box) {
        continue
      }
      const center = box.center.clone()
      const h = box.halfExtents
      const normal =
        h.x < h.z
          ? new Vec3(-Math.sign(center.x) || 1, 0, 0)
          : new Vec3(0, 0, -Math.sign(center.z) || 1)
      return { center, normal }
    }
    return null
  }

  draw(index: number, stamp: 'coward' | 'dead' | null, disposed: boolean): void {
    const outlaw = OUTLAWS[index]
    if (!outlaw || disposed) {
      return
    }
    this.posterCanvas ??= document.createElement('canvas')
    this.printed = { index, stamp }
    drawPoster(this.posterCanvas, outlaw, {
      index,
      stamp,
      portrait: this.portraits.get(index) ?? null,
    })
    this.posterTexture ??= new Texture(this.game.app.graphicsDevice, {
      name: 'campaign-wanted-poster',
      format: PIXELFORMAT_RGBA8,
      srgb: true,
      flipY: true,
      mipmaps: true,
      anisotropy: 4,
    })
    this.posterTexture.setSource(this.posterCanvas)
    for (const material of this.posterMaterials) {
      material.diffuseMap = this.posterTexture
      material.emissiveMap = null
      material.emissive.set(0, 0, 0)
      material.emissiveIntensity = 0
      material.update()
    }
  }

  releaseRoot(
    root: Entity,
    posterLight: Entity | null,
    clones: Map<StandardMaterial, StandardMaterial>,
  ): void {
    if (posterLight) {
      this.posterLights.delete(posterLight)
    }
    for (const node of this.posterNodes) {
      if (node === root || node.isDescendantOf(root)) {
        this.posterNodes.delete(node)
      }
    }
    for (const material of clones.values()) {
      this.posterMaterials.delete(material)
    }
  }

  destroy(): void {
    this.posterMaterials.clear()
    for (const fixture of this.posterLights) {
      fixture.removeComponent('light')
    }
    this.posterLights.clear()
    this.posterNodes.clear()
    this.posterTexture?.destroy()
    this.posterTexture = undefined
  }
}
