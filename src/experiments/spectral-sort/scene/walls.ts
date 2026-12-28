import type { ModelName } from '../config/models.ts'
import type { Room } from '../config/rooms.ts'
import type { Batch } from './batch.ts'
import type { LightUniforms } from './material.ts'

const BAY = 3.2
export const WALL_X = BAY * 3.5
export const WALL_Z = BAY * 2.5
const HALF = Math.PI / 2
export const WALL = -1 // tells the shader to compute the light of the room for each pixel

type Glow = readonly [
  x: number,
  y: number,
  z: number,
  reach: number,
  r: number,
  g: number,
  b: number,
]
const LAMPLIGHT: Glow = [0, 3.2, 0.75, 4.2, 1.5, 0.82, 0.36]
const MOONLIT: Glow = [0, 2.6, 1.3, 3.2, 0.1, 0.22, 0.46]
/** The light of each kind of bay, seen from the front of the bay. */
const GLOW: Partial<Record<ModelName, readonly Glow[]>> = {
  wall_panel: [LAMPLIGHT],
  wall_portrait: [[0, 4.3, 0.9, 3.2, 0.9, 0.52, 0.24]],
  wall_portraits: [[0, 4.3, 0.9, 3.2, 0.9, 0.52, 0.24]],
  wall_window: [MOONLIT],
  wall_fire: [
    [0, 0.75, 1.0, 5.6, 2.6, 0.95, 0.26],
    [0, 2.7, 0.9, 3.2, 1.2, 0.66, 0.3],
  ],
  wall_books: [[0, 3.0, 1.6, 3.6, 0.8, 0.5, 0.24]],
  wall_stone: [[0, 3.3, 0.9, 5.0, 2.1, 0.92, 0.32]],
  wall_arch: [[0, 1.6, 0.9, 2.6, 0.7, 0.32, 0.12]],
  wall_stained: [[0, 2.6, 1.3, 3.4, 0.26, 0.24, 0.52]],
  wall_planks: [[0.6, 2.6, 0.75, 4.2, 1.5, 0.8, 0.34]],
  wall_round: [MOONLIT],
  wall_tiles: [[0, 3.4, 1.3, 3.4, 0.9, 0.6, 0.34]],
  wall_range: [[0.6, 0.9, 1.4, 4.6, 2.2, 0.8, 0.24]],
  wall_glass: [[0, 2.6, 1.3, 3.4, 0.1, 0.3, 0.34]],
  wall_mirror: [[0, 3.2, 0.9, 4.2, 1.5, 0.95, 0.58]],
  wall_gears: [[0, 1.4, 1.2, 3.8, 1.3, 0.7, 0.28]],
  wall_dial: [[0, 3.0, 1.3, 4.0, 1.2, 0.95, 0.52]],
  hedge: [[0, 1.6, 2.2, 4.4, 0.16, 0.34, 0.5]],
  mausoleum: [[0, 1.4, 1.6, 4.0, 0.5, 0.75, 0.95]],
}
const WINDOWS = new Set<ModelName>([
  'wall_window',
  'wall_stained',
  'wall_glass',
  'wall_dial',
  'wall_round',
])
let lights: LightUniforms | null = null
const base: [number, number, number][] = []

/** Flames are not steady. Moonlight is. strength is 1 while the flames burn. */
export function flicker(l: LightUniforms, time: number, strength: number): void {
  for (let i = 0; i < l.uGlows.value; i++) {
    const c = base[i]
    if (c && c[0] > c[2]) {
      const wave =
        1 + 0.07 * Math.sin(time * 7.3 + i * 2.1) + 0.05 * Math.sin(time * 12.7 + i * 4.7)
      const k = wave * strength
      l.uGlowColor.value[i]?.set(c[0] * k, c[1] * k, c[2] * k)
    }
  }
}

const NO_MOON = 1000 // no window is this far away
let moonX: [right: number, left: number] = [NO_MOON, NO_MOON]

/**
 * The place of the window with the moon: the first one right of the middle. On the title it is the first one
 * left of the middle, because the star count covers the other. Null without a window in the far wall.
 */
export function moonWindow(title: boolean): number | null {
  const x = title && moonX[1] !== NO_MOON ? moonX[1] : moonX[0]
  return x === NO_MOON ? null : x
}

/**
 * Builds the walls that the camera sees. A wide screen looks toward -z, a tall screen toward -x.
 * The wall behind the camera stays away, because the camera looks through it.
 */
export function buildWalls(room: Room, tall: boolean, b: Batch, l: LightUniforms): void {
  b.clear()
  lights = l
  l.uGlows.value = 0
  l.uMoons.value = 0
  moonX = [NO_MOON, NO_MOON]
  l.uStained.value = room.walls.long.includes('wall_stained') ? 1 : 0
  l.uMoonColor.value.fromArray(
    room.walls.long.includes('wall_dial') ? [1.5, 1.55, 1.7] : [0.85, 1.3, 2.4],
  )
  if (room.walls.long.length === 0) {
    outside(tall, b)
    return
  }
  const run = (names: readonly ModelName[], x: number, z: number, yaw: number) => {
    const dx = Math.cos(yaw) * BAY
    const dz = -Math.sin(yaw) * BAY
    names.forEach((name, i) => {
      const k = i - (names.length - 1) / 2
      put(b, name, x + dx * k, z + dz * k, yaw)
    })
  }
  const { long, short, corner } = room.walls
  // Only the far wall has the fire. More than one in a room looks like a mistake.
  const [far, side] = tall ? [short, long] : [long, short]
  const instead = side[0] === 'wall_books' ? 'wall_books' : 'wall_portrait'
  const cold = side.map((name) => (name === 'wall_fire' ? instead : name))
  run(tall ? cold : far, 0, -WALL_Z, 0)
  run(tall ? far : cold, -WALL_X, 0, HALF)
  if (tall) {
    run(cold, 0, WALL_Z, Math.PI)
  } else {
    run(cold, WALL_X, 0, -HALF)
  }
  if (corner) {
    put(b, corner, -WALL_X, -WALL_Z, 0)
    put(b, corner, tall ? -WALL_X : WALL_X, tall ? WALL_Z : -WALL_Z, 0)
  }
}

function put(b: Batch, name: ModelName, x: number, z: number, yaw: number, size = 1): void {
  b.mesh(name)
  b.soft = WALL
  b.x = x
  b.y = 0
  b.z = z
  b.yaw = yaw
  b.wide = size
  b.tall = size
  b.add()
  if (!lights) {
    return
  }
  const s = Math.sin(yaw)
  const c = Math.cos(yaw)
  for (const [gx, gy, gz, reach, red, green, blue] of GLOW[name] ?? []) {
    const i = lights.uGlows.value
    const at = lights.uGlowAt.value[i]
    if (at) {
      at.set(x + gx * c + gz * s, gy, z + gz * c - gx * s, 1 / (reach * reach))
      lights.uGlowColor.value[i]?.set(red, green, blue)
      base[i] = [red, green, blue]
      lights.uGlows.value++
    }
  }
  if (WINDOWS.has(name)) {
    const at = lights.uMoonAt.value[lights.uMoons.value]
    if (at) {
      at.set(x, z, s, c)
      lights.uMoons.value++
    }
    if (yaw === 0) {
      const side = x < 0 ? 1 : 0
      if (Math.abs(x) < Math.abs(moonX[side])) {
        moonX[side] = x
      }
    }
  }
}

/** The graveyard: hedges, a tomb and a row of dead trees. */
function outside(tall: boolean, b: Batch): void {
  for (let i = -5; i <= 5; i++) {
    if (i !== 0) {
      put(b, 'hedge', i * BAY, -WALL_Z - 0.6, 0)
    }
  }
  for (let i = -3; i <= 3; i++) {
    if (i !== 0 || !tall) {
      put(b, 'hedge', -WALL_X - 0.6, i * BAY, HALF)
    }
    if (!tall) {
      put(b, 'hedge', WALL_X + 0.6, i * BAY, -HALF)
    }
  }
  if (tall) {
    put(b, 'mausoleum', -WALL_X - 1, 0, HALF, 1.15)
  } else {
    put(b, 'mausoleum', 0, -WALL_Z - 0.8, 0)
  }
  for (let i = 0; i < 9; i++) {
    const k = (i - 4) * 3.3 + Math.sin(i * 5.1) * 0.8
    const far = 2.4 + Math.sin(i * 2.7) * 0.9
    const size = 1 + 0.35 * Math.sin(i * 3.9)
    if (tall) {
      put(b, 'bare_tree', -WALL_X - far, k, HALF + i, size)
    } else {
      put(b, 'bare_tree', k * 1.2, -WALL_Z - far, i * 1.3, size)
    }
  }
}
