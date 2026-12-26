import {
  Color,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  type Scene,
  SpotLight,
  type Texture,
  type WebGLRenderer,
} from 'three'
import type { ModelName } from '../config/models.ts'
import type { Room } from '../config/rooms.ts'
import type { Track } from '../simulation/track.ts'
import { Batch, ModelBatch } from './batch.ts'
import { Camera, FOV } from './camera.ts'
import { Carpet } from './carpet.ts'
import { makeEnvironment } from './environment.ts'
import { type Library, loadTile } from './library.ts'
import { makeMaterials, type SpectralMaterials } from './material.ts'
import { Sparks } from './sparks.ts'

export const LAMP_COUNT = 6
const KEY = 0.62
const LAMP = Math.PI
const GHOSTS = new Set<ModelName>(['candle', 'diver', 'widow', 'jester', 'sheet', 'host'])
const DEGREES = 180 / Math.PI

/** Everything that three.js draws: the room, the models, the lights and the sparks. */
export class World {
  readonly group = new Group()
  readonly camera = new Camera()
  readonly sparks = new Sparks()
  readonly actors: Batch
  readonly props: Batch
  room: Room | null = null
  time = 0
  danger = 0
  flash = 0
  /** False while the pictures of a new room load. */
  ready = false
  private readonly gl: WebGLRenderer
  private readonly scene: Scene
  private readonly lens: PerspectiveCamera
  private readonly library: Library
  private readonly materials: SpectralMaterials
  private readonly key: SpotLight
  private readonly sky = new HemisphereLight()
  private readonly lamps: PointLight[] = []
  private readonly floor: Mesh<PlaneGeometry, MeshStandardMaterial>
  private readonly floorMaps: { value: Texture | null } = { value: null }
  private readonly floorScale = { value: 1 }
  private carpets: ModelBatch[] = []
  private turn = 0

  constructor(
    gl: WebGLRenderer,
    scene: Scene,
    lens: PerspectiveCamera,
    library: Library,
    shadow: number,
  ) {
    this.gl = gl
    this.scene = scene
    this.lens = lens
    this.library = library
    this.materials = makeMaterials(library.surfaces)
    const make = (name: ModelName) => {
      const far = GHOSTS.has(name) ? this.shape(`far_${name}`) : null
      return new ModelBatch(this.shape(name), far, this.materials)
    }
    this.actors = new Batch(make)
    this.props = new Batch(make)
    this.key = new SpotLight(0xffffff, 1, 0, 0.8, 1, 0)
    this.key.position.set(-5.5, 13, -4.5)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(shadow, shadow)
    this.key.shadow.camera.near = 5
    this.key.shadow.camera.far = 30
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.035
    for (let i = 0; i < LAMP_COUNT; i++) {
      this.lamps.push(new PointLight(0xffffff, 0, 6, 2))
    }
    this.floor = new Mesh(new PlaneGeometry(80, 80).rotateX(-Math.PI / 2), this.floorMaterial())
    this.floor.receiveShadow = true
    this.group.add(this.key, this.key.target, this.sky, ...this.lamps, this.floor)
    this.group.add(this.actors.group, this.props.group, this.sparks.mesh)
    this.shadowsUseSmallModels()
  }

  private shape(name: string) {
    const s = this.library.shapes.get(name)
    if (!s) {
      throw new Error(`No model ${name}`)
    }
    return s
  }

  private shadowsUseSmallModels(): void {
    const map = this.gl.shadowMap
    const draw = map.render
    map.render = (...args) => {
      this.actors.shadows(true)
      draw.apply(map, args)
      this.actors.shadows(false)
    }
  }

  private floorMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ roughness: 1 })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uFloor = this.floorMaps
      shader.uniforms.uTiles = this.floorScale
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTiles;\nvarying vec2 vFloor;')
        .replace('#include <uv_vertex>', 'vFloor = position.xz * uTiles;\n#ifdef USE_MAP\nvMapUv = vFloor;\n#endif')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D uFloor;\nvarying vec2 vFloor;\nvec3 fSurface;',
        )
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\nfSurface = texture2D(uFloor, vFloor).rgb;',
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fSurface.b, 0.12, 1.0);')
        .replace(
          '#include <normal_fragment_maps>',
          'vec2 fb = (fSurface.xy * 2.0 - 1.0) * 1.6; normal = normalize((viewMatrix * vec4(fb.x, 1.0, -fb.y, 0.0)).xyz);',
        )
    }
    return m
  }

  setRoom(room: Room): void {
    if (this.room === room) {
      return
    }
    this.room = room
    this.ready = false
    const u = this.materials.uniforms
    u.uRunner.value.fromArray(room.runner)
    u.uTrim.value.fromArray(room.trim)
    this.key.color.fromArray(room.key)
    this.key.intensity = KEY * Math.PI
    this.sky.color.fromArray(room.sky)
    this.sky.groundColor.fromArray(room.ground)
    this.sky.intensity = Math.PI * 0.55
    this.scene.environment?.dispose()
    this.scene.environment = makeEnvironment(this.gl, room)
    this.scene.environmentIntensity = 0.75
    this.scene.background = new Color().fromArray(room.ground).multiplyScalar(0.12)
    this.floorScale.value = room.scale
    const turn = ++this.turn
    const show = (map: Texture | null, surface: Texture | null) => {
      if (turn !== this.turn) {
        return
      }
      const m = this.floor.material
      m.map = map
      m.color.fromArray(room.tint)
      m.needsUpdate = true
      this.floorMaps.value = surface
      this.ready = true
    }
    Promise.all([loadTile(room.floor), loadTile(`${room.floor}_s`, true)]).then(
      ([map, surface]) => show(map, surface),
      () => show(null, null),
    )
  }

  /** Makes the carpets of a level. */
  lay(tracks: readonly Track[]): void {
    for (const c of this.carpets) {
      this.group.remove(c.mesh)
      c.dispose()
    }
    this.carpets = tracks.map((t) => {
      const c = new ModelBatch(new Carpet(t).shape, null, this.materials, 1)
      const o = c.next()
      c.data.fill(0)
      c.data.fill(1, o + 4, o + 7)
      c.data[o + 8] = 1
      c.data[o + 9] = 1
      c.upload()
      this.group.add(c.mesh)
      return c
    })
  }

  lamp(i: number, x: number, y: number, z: number, reach: number, r: number, g: number, b: number): void {
    const l = this.lamps[i]
    if (!l) {
      return
    }
    l.position.set(x, y, z)
    l.distance = Math.max(0.01, reach)
    l.color.setRGB(r, g, b)
    l.intensity = reach > 0 ? LAMP : 0
  }

  /** Sends the frame to the GPU. */
  sync(): void {
    const c = this.camera
    const u = this.materials.uniforms
    u.uTime.value = this.time
    u.uYaw.value = c.yaw
    u.uDanger.value = this.danger
    this.sparks.right.set(c.rx, 0, c.rz)
    this.sparks.up.set(c.ux, c.uy, c.uz)
    this.lens.position.set(c.ex, c.ey, c.ez)
    this.lens.lookAt(c.tx, 0, c.tz)
    const fov = FOV * DEGREES
    if (this.lens.fov !== fov || this.lens.near !== 1) {
      this.lens.fov = fov
      this.lens.near = 1
      this.lens.far = 120
      this.lens.updateProjectionMatrix()
    }
    this.actors.upload()
    this.sparks.upload()
  }

  dispose(): void {
    this.actors.dispose()
    this.props.dispose()
    this.sparks.dispose()
    for (const c of this.carpets) {
      c.dispose()
    }
    this.floor.geometry.dispose()
    this.floor.material.dispose()
    this.materials.surface.dispose()
    this.materials.depth.dispose()
    this.key.shadow.map?.dispose()
    this.scene.environment?.dispose()
    this.scene.environment = null
  }
}
