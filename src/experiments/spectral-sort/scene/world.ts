import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  SpotLight,
  type Texture,
  Vector3,
  type WebGLCubeRenderTarget,
  type WebGLRenderer,
} from 'three'
import type { ModelName } from '../config/models.ts'
import type { Room } from '../config/rooms.ts'
import type { Track } from '../simulation/track.ts'
import { Batch, ModelBatch } from './batch.ts'
import { Camera, FOV } from './camera.ts'
import { Carpet } from './carpet.ts'
import { makeEnvironment } from './environment.ts'
import { type Library, loadFloor, loadNight } from './library.ts'
import { makeMaterials, type SpectralMaterials } from './material.ts'
import {
  CANDLES,
  FINISH,
  FINISH_PARS,
  FLOORLIGHT,
  MIST,
  MOONS,
  NIGHT_AIR,
  SKY_FRAGMENT,
  SKY_VERTEX,
  YARD_X,
  YARD_Z,
} from './shaders.ts'
import { Sparks } from './sparks.ts'
import { buildWalls, flicker, moonWindow, WALL_X, WALL_Z } from './walls.ts'

/** Where the moon stands from the middle of the view: to the side and up, in radians. */
const MOON_WIDE = [0.045, 0.088] as const
const MOON_TALL = [-0.085, 0.088] as const
const KEY = 0.62
const FLOOR_TONE = 0.72
/** Models that lie on the ground or never touch it. */
const FLAT: readonly ModelName[] = ['leaf', 'arrow', 'corner', 'corner_stone', 'hedge']
const LAMP = 0.6
const DEGREES = 180 / Math.PI

/** One sheet for each window. The shader finds its place. */
function makeShafts(material: ShaderMaterial): Mesh {
  const g = new BufferGeometry()
  const ends: number[] = []
  const index: number[] = []
  for (let i = 0; i < MOONS; i++) {
    ends.push(-1, 0, i, 1, 0, i, -1, 1, i, 1, 1, i)
    index.push(...[0, 1, 2, 2, 1, 3].map((k) => i * 4 + k))
  }
  g.setAttribute('aEnd', new Float32BufferAttribute(ends, 3))
  g.setIndex(index)
  const m = new Mesh(g, material)
  m.frustumCulled = false
  m.renderOrder = 3
  return m
}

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
  gloom = 0 // 1 after a loss: the candles of the room are out
  /** False while the pictures of a new room load. */
  ready = false
  private readonly gl: WebGLRenderer
  private readonly scene: Scene
  private readonly lens: PerspectiveCamera
  private readonly library: Library
  private readonly materials: SpectralMaterials
  private readonly key: SpotLight
  private readonly sky = new HemisphereLight()
  private readonly floor: Mesh<PlaneGeometry, MeshStandardMaterial>
  private readonly floorMaps: { value: Texture | null } = { value: null }
  private readonly floorScale = { value: 1 }
  /** The floor of a room ends at the walls that the camera sees. The ground outside goes on. */
  /** The yard ends behind its hedges. The sky begins there. */
  private readonly ground = new PlaneGeometry(90, 90)
    .rotateX(-Math.PI / 2)
    .translate(45 - YARD_X, 0, 45 - YARD_Z)
  private readonly inside = new PlaneGeometry(WALL_X * 2 + 14, WALL_Z * 2 + 14)
    .rotateX(-Math.PI / 2)
    .translate(7, 0, 7)
  private readonly mist: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly beyond: Mesh<PlaneGeometry, ShaderMaterial>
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
    this.materials = makeMaterials(library.surfaces, this.sparks.right, this.sparks.up)
    const make = (name: ModelName, near: boolean) => {
      const { shapes } = library
      const small = light && !near ? shapes.get(`light_${name}`) : undefined
      return new ModelBatch(
        small ?? this.shape(name),
        shapes.get(`far_${name}`) ?? null,
        this.materials,
        8,
        !(name.startsWith('wall_') || FLAT.includes(name)),
      )
    }
    // The front is drawn first, so that no pixel behind it is computed.
    this.actors = new Batch(make, -3)
    this.props = new Batch(make, -2)
    this.walls = new Batch((name, near) => {
      const m = make(name, near)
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
    this.floor = new Mesh(this.ground, this.floorMaterial())
    this.floor.receiveShadow = true
    this.floor.renderOrder = 1 // last, so that the models hide what they cover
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
    const { uSky, uSkyTurn, uSkyMoon, uScreen } = this.materials.lights
    this.beyond = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: {
          uTime: this.materials.uniforms.uTime,
          uSky,
          uSkyTurn,
          uSkyMoon,
          uScreen,
          uSkyRight: { value: new Vector3() },
          uSkyUp: { value: new Vector3() },
          uSkyAhead: { value: new Vector3() },
          uSkyEdge: { value: 0 },
        },
        depthWrite: false,
      }),
    )
    this.beyond.frustumCulled = false
    this.beyond.renderOrder = 2 // only the pixels that nothing covers
    this.group.add(this.beyond)
    this.group.add(makeShafts(this.materials.shaft))
    this.group.add(this.key, this.key.target, this.sky, this.floor)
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
      Object.assign(shader.uniforms, this.materials.lights, this.materials.floorLight.maps)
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
          `#include <common>\nuniform sampler2D uFloor;\nuniform float uOutside;\nuniform float uTall;\nuniform float uCalm;\nvarying vec2 vFloor;\nvarying vec3 vGround;\nvec3 fSurface;\n${CANDLES}\n${FLOORLIGHT}\n${FINISH_PARS}`,
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
vec3 fMean = texture2D(map, vFloor, 9.0).rgb;
diffuseColor.rgb *= max(mix(fMean, texture2D(map, vFloor).rgb, uCalm * 1.7), fMean * 0.12);
#endif
vec4 fStill = texture2D(uFloorStill, floorAt(vGround));
diffuseColor.rgb *= fStill.w;
fSurface = texture2D(uFloor, vFloor).rgb;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = clamp(fSurface.b * 0.8 + mix(0.10, 0.22, uOutside), mix(0.26, 0.34, uOutside), 1.0);',
        )
        .replace(
          '#include <aomap_fragment>',
          'vec3 fn = inverseTransformDirection(normal, viewMatrix);\nshine(floorCandles(vGround, fn), fn, normalize(cameraPosition - vGround), diffuseColor.rgb, roughnessFactor, 0.0, reflectedLight);\nreflectedLight.directSpecular *= 0.32; reflectedLight.directSpecular /= 1.0 + 3.5 * reflectedLight.directSpecular; reflectedLight.directDiffuse += mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), 0.75) * fStill.rgb;',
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
        .replace('#include <tonemapping_fragment>', FINISH)
        .replace(
          '#include <normal_fragment_maps>',
          'vec2 fb = (fSurface.xy * 2.0 - 1.0) * (0.5 + uCalm); normal = normalize((viewMatrix * vec4(fb.x, 1.0, -fb.y, 0.0)).xyz);',
        )
    }
    return m
  }

  private reflections: WebGLCubeRenderTarget | null = null

  /** Loads the floor of a room that the player can open next. */
  prepare(room: Room): void {
    if (room.floor !== this.room?.floor) {
      loadFloor(room.floor).catch(() => null) // the room itself tries again
    }
  }

  private reflect(room: Room): void {
    this.reflections?.dispose()
    this.reflections = makeEnvironment(this.gl, room)
    this.materials.lights.uRoom.value = this.reflections.texture
  }

  /** A phone can drop the graphics context in the background. The pictures that the game drew are then empty. */
  restore(): void {
    this.shadowsUseSmallModels()
    this.wallsFor = '' // the next frame draws the still light of the floor again
    if (this.room) {
      this.reflect(this.room)
    }
  }

  /** A room without its clouds is better than no room. */
  private async loadSky(): Promise<void> {
    const { uSky } = this.materials.lights
    uSky.value ??= await loadNight().catch(() => null)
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
    this.calmness.value = room.calm
    u.uWall.value.fromArray(room.wall)
    this.key.color.fromArray(room.key)
    this.sky.color.fromArray(room.sky)
    this.sky.groundColor.fromArray(room.ground)
    this.sky.intensity = Math.PI * 0.55
    this.reflect(room)
    this.floorScale.value = room.scale
    const outside = room.walls.long.length === 0
    this.floor.geometry = outside ? this.ground : this.inside
    this.mist.visible = outside
    this.beyond.visible = outside
    this.outdoors.value = outside ? 1 : 0
    this.materials.lights.uPolish.value = room.polish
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
    Promise.all([loadFloor(room.floor), this.loadSky()]).then(
      ([[map, surface]]) => show(map, surface),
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
      c.mesh.renderOrder = -1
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
    const { uLampAt, uLampColor } = this.materials.lights
    const on = reach > 0 ? LAMP : 0
    uLampAt.value[i]?.set(x, y, z, 1 / Math.max(0.01, reach))
    uLampColor.value[i]?.set(r * on, g * on, b * on)
  }

  /** Sends the frame to the GPU. */
  sync(): void {
    const c = this.camera
    const place = `${this.room?.name} ${c.yaw}`
    if (this.room && place !== this.wallsFor) {
      this.wallsFor = place
      this.tall.value = c.yaw > 0 ? 1 : 0
      buildWalls(this.room, c.yaw > 0, this.walls, this.materials.lights)
      this.materials.floorLight.settle(this.gl)
      this.walls.upload()
    }
    const u = this.materials.uniforms
    u.uTime.value = this.time
    u.uYaw.value = c.yaw
    // The sky turns with the camera. The moon stands in one window, or over the yard.
    const pane = moonWindow(c.hero !== null)
    const { uSkyTurn, uSkyMoon } = this.materials.lights
    uSkyTurn.value.set(Math.sin(c.yaw), Math.cos(c.yaw))
    uSkyMoon.value.fromArray(c.yaw > 0 ? MOON_TALL : MOON_WIDE)
    if (pane !== null) {
      uSkyMoon.value.x = Math.atan2(pane - c.ex, c.ez + WALL_Z)
    }
    u.uDanger.value = this.danger
    u.uPlain.value = this.camera.plain
    u.uGloom.value = this.gloom
    this.key.intensity = KEY * Math.PI * (1 - this.gloom * 0.5)
    flicker(this.materials.lights, this.time, 1 - this.gloom * 0.9)
    this.materials.floorLight.update(this.gl)
    const { width, height } = this.gl.domElement
    this.materials.lights.uScreen.value.set(1 / width, 1 / height)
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
    const { uSkyRight, uSkyUp, uSkyAhead, uSkyEdge } = this.beyond.material.uniforms
    const high = Math.tan(FOV * 0.5)
    uSkyRight?.value.set(c.rx, 0, c.rz).multiplyScalar(high * this.lens.aspect)
    uSkyUp?.value.set(c.ux, c.uy, c.uz).multiplyScalar(high)
    uSkyAhead?.value.set(c.fx, c.fy, c.fz)
    if (uSkyEdge) {
      uSkyEdge.value = c.ey / Math.max(1, c.yaw > 0 ? c.ex + YARD_X : c.ez + YARD_Z)
    }
    this.actors.upload()
    this.sparks.upload()
  }
}
