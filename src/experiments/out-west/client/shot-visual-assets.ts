import {
  BLEND_ADDITIVEALPHA,
  BLEND_NORMAL,
  Color,
  CULLFACE_NONE,
  Curve,
  CurveSet,
  Entity,
  StandardMaterial,
  type Texture,
  Vec3,
} from 'playcanvas'
import { AMBIENT_ASSETS } from '../content/ambient.ts'
import type { GameApplication } from './application.ts'
import type { ShotStyle } from './shot-style.ts'

const flashTextureUrl = new URL('./muzzle-flash.png', import.meta.url).href
const streakTextureUrl = new URL('./shot-streak.png', import.meta.url).href
const puffTextureUrl = new URL('./impact-puff.png', import.meta.url).href
const sparkTextureUrl = new URL('./impact-spark.png', import.meta.url).href

export interface ShotMaterials {
  readonly material: StandardMaterial
  readonly surfaceMaterial: StandardMaterial
  readonly hitMaterial: StandardMaterial
  readonly flashMaterial: StandardMaterial
  readonly sparkMaterial: StandardMaterial
  readonly light: Entity | undefined
  readonly ready: Promise<void>
  smokeTexture: () => Texture | undefined
  destroy: () => void
}

export function createShotMaterials(
  game: GameApplication,
  style: ShotStyle,
  cinematic: boolean,
  isClosed: () => boolean,
): ShotMaterials {
  const material = new StandardMaterial()
  const surfaceMaterial = new StandardMaterial()
  const hitMaterial = new StandardMaterial()
  const flashMaterial = new StandardMaterial()
  const sparkMaterial = new StandardMaterial()

  material.diffuse = Color.BLACK
  material.emissive = new Color(1, 0.91, 0.72)
  material.emissiveIntensity = cinematic ? 1 : 2.2
  material.useLighting = false
  material.blendType = BLEND_ADDITIVEALPHA
  material.opacityMapChannel = 'a'
  material.opacity = style.opacity
  material.depthWrite = false
  material.cull = CULLFACE_NONE
  material.update()

  surfaceMaterial.diffuse = new Color(...style.dustColor)
  hitMaterial.diffuse = new Color(0.35, 0.08, 0.05)
  for (const m of [surfaceMaterial, hitMaterial]) {
    m.useLighting = false
    m.blendType = BLEND_NORMAL
    m.opacityMapChannel = 'a'
    m.opacity = style.puffOpacity
    m.depthWrite = false
    m.cull = CULLFACE_NONE
    m.update()
  }
  for (const m of [flashMaterial, sparkMaterial]) {
    m.diffuse = Color.BLACK
    m.emissive = Color.WHITE
    m.emissiveIntensity = 2
    m.useLighting = false
    m.blendType = BLEND_ADDITIVEALPHA
    m.opacityMapChannel = 'a'
    m.depthWrite = false
    m.cull = CULLFACE_NONE
  }

  let light: Entity | undefined
  if (cinematic) {
    light = new Entity('gun-flash-light', game.app)
    light.addComponent('light', {
      type: 'point',
      color: new Color(1, 0.72, 0.34),
      intensity: 0,
      range: 6,
      castShadows: false,
    })
    game.stage.addChild(light)
  }

  let smokeTex: Texture | undefined
  const flash = game.loadTexture(flashTextureUrl, { srgb: true, flipY: false }).then((asset) => {
    if (!isClosed()) {
      flashMaterial.emissiveMap = asset.resource as Texture
      flashMaterial.opacityMap = asset.resource as Texture
      flashMaterial.update()
    }
  })
  const dust = game
    .loadTexture(style.sprites ? puffTextureUrl : AMBIENT_ASSETS.dust.url, {
      srgb: true,
      flipY: false,
    })
    .then((asset) => {
      if (!isClosed()) {
        const texture = asset.resource as Texture
        for (const m of [surfaceMaterial, hitMaterial]) {
          m.opacityMap = texture
          m.update()
        }
        if (cinematic) {
          smokeTex = texture
        }
      }
    })
  const spark = style.sprites
    ? game.loadTexture(sparkTextureUrl, { srgb: true, flipY: false }).then((asset) => {
        if (!isClosed()) {
          sparkMaterial.emissiveMap = asset.resource as Texture
          sparkMaterial.opacityMap = asset.resource as Texture
          sparkMaterial.update()
        }
      })
    : undefined
  const streak = game.loadTexture(streakTextureUrl, { srgb: true, flipY: false }).then((asset) => {
    if (!isClosed()) {
      material.opacityMap = asset.resource as Texture
      material.update()
    }
  })
  const ready = Promise.all([flash, dust, streak, spark]).then(() => undefined)

  return {
    material,
    surfaceMaterial,
    hitMaterial,
    flashMaterial,
    sparkMaterial,
    light,
    ready,
    smokeTexture: () => smokeTex,
    destroy: () => {
      light?.destroy()
      material.destroy()
      surfaceMaterial.destroy()
      hitMaterial.destroy()
      flashMaterial.destroy()
      sparkMaterial.destroy()
    },
  }
}

export function createSmokeEntity(game: GameApplication, texture: Texture): Entity {
  const entity = new Entity('gun-smoke', game.app)
  entity.enabled = false
  entity.addComponent('particlesystem', {
    numParticles: 10,
    lifetime: 0.7,
    rate: 0.012,
    loop: false,
    autoPlay: false,
    colorMap: texture,
    blendType: BLEND_NORMAL,
    lighting: false,
    depthWrite: false,
    emitterExtents: new Vec3(0.025, 0.025, 0.025),
    localVelocityGraph: new CurveSet([0, -0.08, 1, 0.08], [0, 0.25, 1, 0.6], [0, -0.08, 1, 0.08]),
    colorGraph: new CurveSet([0, 0.7, 1, 0.7], [0, 0.67, 1, 0.67], [0, 0.63, 1, 0.63]),
    alphaGraph: new Curve([0, 0, 0.1, 0.3, 1, 0]),
    scaleGraph: new Curve([0, 0.03, 1, 0.18]),
  })
  game.stage.addChild(entity)
  return entity
}
