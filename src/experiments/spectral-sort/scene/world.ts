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
  ShaderMaterial,
  SpotLight,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three'
import type { ModelName } from '../config/models.ts'
import type { Room } from '../config/rooms.ts'
import type { Track } from '../simulation/track.ts'
import { Batch, ModelBatch } from './batch.ts'
import { Camera, FOV } from './camera.ts'
import { Carpet } from './carpet.ts'
import { makeEnvironment } from './environment.ts'
import { LAMP_COUNT } from './lamps.ts'
import { type Library, loadFloor } from './library.ts'
import { makeMaterials, type SpectralMaterials } from './material.ts'
import { MIST, ROOMLIGHT } from './shaders.ts'
import { Sparks } from './sparks.ts'
import { buildWalls, flicker, WALL_X, WALL_Z } from './walls.ts'

const KEY = 0.62
const FLOOR_TONE = 0.72
/** The color of the far mist in the graveyard. */
const NIGHT_AIR = [0.035, 0.062, 0.095] as const
const LAMP = Math.PI * 0.6
const DEGREES = 180 / Math.PI

/** Everything that three.js draws: the room, the models, the lights and the sparks. */
export class World {
  readonly group = new Group()
  readonly camera = new Camera()
  readonly sparks = new Sparks()
  readonly actors: Batch
  readonly props: Batch
  private readonly walls: Batch
  private wallsFor = ''
  room: Room | null = null
  time = 0
  danger = 0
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
  /** The floor of a room ends at the walls that the camera sees. The ground outside goes on. */
  private readonly ground = new PlaneGeometry(90, 90).rotateX(-Math.PI / 2)
  private readonly inside = new PlaneGeometry(WALL_X * 2 + 14, WALL_Z * 2 + 14)
    .rotateX(-Math.PI / 2)
    .translate(7, 0, 7)
  private readonly mist: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly outdoors = { value: 0 }
  private readonly tall = { value: 0 }
  private carpets: ModelBatch[] = []
  private turn = 0

  constructor(
    gl: WebGLRenderer,
    scene: Scene,
    lens: PerspectiveCamera,
    library: Library,
    shadow: number,
    light: boolean,
  ) {
    this.gl = gl
    this.scene = scene
    this.lens = lens
    this.library = library
    this.materials = makeMaterials(library.surfaces)
    const make = (name: ModelName) => {
      const { shapes } = library
      const small = light ? shapes.get(`light_${name}`) : undefined
      return new ModelBatch(
        small ?? this.shape(name),
        shapes.get(`far_${name}`) ?? null,
        this.materials,
      )
    }
    this.actors = new Batch(make)
    this.props = new Batch(make)
    this.walls = new Batch((name) => {
      const m = make(name)
      m.mesh.castShadow = false
      return m
    })
    this.key = new SpotLight(0xff_ff_ff, 1, 0, 0.8, 1, 0)
    this.key.position.set(-5.5, 13, -4.5)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(shadow, shadow)
    this.key.shadow.camera.near = 5
    this.key.shadow.camera.far = 30
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.035
    for (let i = 0; i < LAMP_COUNT; i++) {
      this.lamps.push(new PointLight(0xff_ff_ff, 0, 6, 2))
    }
    this.floor = new Mesh(this.ground, this.floorMaterial())
    this.floor.receiveShadow = true
    this.mist = new Mesh(
      this.ground,
      new ShaderMaterial({
        vertexShader:
          'varying vec3 vMist;\nvoid main() { vMist = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: MIST,
        uniforms: { uTime: this.materials.uniforms.uTime },
        transparent: true,
        depthWrite: false,
      }),
    )
    this.mist.position.y = 0.42
    this.group.add(this.mist)
    this.group.add(this.key, this.key.target, this.sky, ...this.lamps, this.floor)
    this.group.add(this.actors.group, this.props.group, this.walls.group, this.sparks.mesh)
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

  private readonly calmness = { value: 1 } // how much of the floor pattern shows

  private floorMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ roughness: 1 })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uFloor = this.floorMaps
      shader.uniforms.uTiles = this.floorScale
      shader.uniforms.uOutside = this.outdoors
      shader.uniforms.uTall = this.tall
      shader.uniforms.uCalm = this.calmness
      Object.assign(shader.uniforms, this.materials.lights)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTiles;\nvarying vec2 vFloor;\nvarying vec3 vGround;',
        )
        .replace(
          '#include <uv_vertex>',
          'vFloor = position.xz * uTiles;\nvGround = position;\n#ifdef USE_MAP\nvMapUv = vFloor;\n#endif',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform sampler2D uFloor;\nuniform float uOutside;\nuniform float uTall;\nuniform float uCalm;\nfloat grid(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat wide(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(grid(i), grid(i + vec2(1.0, 0.0)), f.x), mix(grid(i + vec2(0.0, 1.0)), grid(i + 1.0), f.x), f.y); }\nvarying vec2 vFloor;\nvarying vec3 vGround;\nvec3 fSurface;\n${ROOMLIGHT}`,
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
vec3 fMean = texture2D(map, vFloor, 9.0).rgb;
diffuseColor.rgb *= mix(fMean, texture2D(map, vFloor).rgb, uCalm);
#endif
diffuseColor.rgb *= 0.86 + 0.28 * wide(vGround.xz * 0.33) * wide(vGround.zx * 0.71 + 5.0);
fSurface = texture2D(uFloor, vFloor).rgb;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = clamp(fSurface.b * 0.8 + 0.22, 0.34, 1.0);',
        )
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.directSpecular *= 0.4; reflectedLight.directDiffuse += diffuseColor.rgb * roomLight(vGround, vec3(0.0, 1.0, 0.0)) + mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), 0.75) * moonLight(vGround);',
        )
        .replace(
          '#include <opaque_fragment>',
          `vec2 fo = max(abs(vGround.xz) - vec2(11.0, 8.0), 0.0);
// The side of the player has no wall, so the floor goes on there.
vec2 fs = vec2(uTall > 0.5 ? -vGround.x : abs(vGround.x), uTall > 0.5 ? abs(vGround.z) : -vGround.z);
vec2 fw = max(fs - vec2(${WALL_X.toFixed(2)}, ${WALL_Z.toFixed(2)}), 0.0);
outgoingLight = mix(outgoingLight, vec3(${NIGHT_AIR.join(', ')}), uOutside * smoothstep(0.5, 10.0, length(fo)));
outgoingLight *= max(uOutside, 1.0 - smoothstep(0.0, 0.8, length(fw))); // there is no floor behind a wall
#include <opaque_fragment>`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          'vec2 fb = (fSurface.xy * 2.0 - 1.0) * (0.5 + uCalm); normal = normalize((viewMatrix * vec4(fb.x, 1.0, -fb.y, 0.0)).xyz);',
        )
    }
    return m
  }

  private reflections: WebGLRenderTarget | null = null

  /** Loads the floor of a room that the player can open next. */
  prepare(room: Room): void {
    if (room.floor !== this.room?.floor) {
      loadFloor(room.floor).catch(() => null) // the room itself tries again
    }
  }

  setRoom(room: Room): void {
    if (this.room?.name === room.name) {
      return
    }
    this.room = room
    this.ready = false
    const u = this.materials.uniforms
    u.uRunner.value.fromArray(room.runner)
    u.uTrim.value.fromArray(room.trim)
    u.uTunnel.value.fromArray(room.tunnel)
    this.calmness.value = room.calm
    u.uWall.value.fromArray(room.wall)
    this.key.color.fromArray(room.key)
    this.key.intensity = KEY * Math.PI
    this.sky.color.fromArray(room.sky)
    this.sky.groundColor.fromArray(room.ground)
    this.sky.intensity = Math.PI * 0.55
    this.reflections?.dispose()
    this.reflections = makeEnvironment(this.gl, room)
    this.scene.environment = this.reflections.texture
    this.scene.environmentIntensity = 0.75
    this.floorScale.value = room.scale
    const outside = room.walls.long.length === 0
    this.floor.geometry = outside ? this.ground : this.inside
    this.mist.visible = outside
    this.outdoors.value = outside ? 1 : 0
    this.scene.background = outside
      ? new Color(...NIGHT_AIR)
      : new Color().fromArray(room.ground).multiplyScalar(0.12)
    const turn = ++this.turn
    const show = (map: Texture | null, surface: Texture | null) => {
      if (turn !== this.turn) {
        return
      }
      const m = this.floor.material
      m.map = map
      m.color.fromArray(room.tint).multiplyScalar(FLOOR_TONE)
      m.needsUpdate = true
      this.floorMaps.value = surface
      this.ready = true
    }
    loadFloor(room.floor).then(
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
      c.data.fill(1, o + 4, o + 7)
      c.data[o + 8] = 1
      c.data[o + 9] = 1
      c.upload()
      this.group.add(c.mesh)
      return c
    })
  }

  lamp(
    i: number,
    x: number,
    y: number,
    z: number,
    reach: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const l = this.lamps[i]
    l.position.set(x, y, z)
    l.distance = Math.max(0.01, reach)
    l.color.setRGB(r, g, b)
    l.intensity = reach > 0 ? LAMP : 0
  }

  /** Sends the frame to the GPU. */
  sync(): void {
    const c = this.camera
    const place = `${this.room?.name} ${c.yaw}`
    if (this.room && place !== this.wallsFor) {
      this.wallsFor = place
      this.tall.value = c.yaw > 0 ? 1 : 0
      buildWalls(this.room, c.yaw > 0, this.walls, this.materials.lights)
      this.walls.upload()
    }
    const u = this.materials.uniforms
    u.uTime.value = this.time
    u.uYaw.value = c.yaw
    u.uDanger.value = this.danger
    flicker(this.materials.lights, this.time)
    this.sparks.right.set(c.rx, 0, c.rz)
    this.sparks.up.set(c.ux, c.uy, c.uz)
    this.lens.position.set(c.ex, c.ey, c.ez)
    this.lens.lookAt(c.tx, c.ty, c.tz)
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
}
