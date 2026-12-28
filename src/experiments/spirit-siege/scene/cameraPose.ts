/** Camera poses. Keep the numbers equal to `lighting.rs` in the Exact version. */
import type { HouseMapDef } from '../types.ts'

/** Screens at least this much taller than wide see the estate from its side. */
const SIDE_ASPECT = 0.85
const SIDE_FOV = 45
/** How far the view centre moves toward the side camera, to clear the dock. */
const SIDE_BIAS = 5.2
export const INTRO_SECONDS = 1.5

export interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

export const computeResponsiveFov = (aspect: number, baseFov: number) => {
  if (aspect < 1) {
    return Math.min(78, baseFov / Math.max(aspect, 0.45) ** 0.43)
  }
  return aspect < 1.45 ? Math.min(52, baseFov + (1.45 - aspect) * 9) : baseFov
}

export const computeAspectPull = (aspect: number, maxP: number, slope: number, fallback = 1) => {
  if (aspect < 1) {
    return Math.min(maxP, 1 / Math.sqrt(Math.max(aspect, 0.45)))
  }
  return aspect < 1.55 ? 1 + (1.55 - aspect) * slope : fallback
}

/** True when the tactical camera looks along the estate instead of across it. */
export const isSideView = (width: number, height: number) =>
  height > 0 && width / height < SIDE_ASPECT

/** A screen direction (right, down) as a ground direction (x, z). */
export const screenToGround = (
  right: number,
  down: number,
  side: boolean,
): { x: number; z: number } => (side ? { x: down, z: -right } : { x: right, z: down })

/**
 * The estates are wide: ghosts enter at the left and walk to a manor at the right or the
 * centre. On a portrait screen the camera stands at the manor's end, so that the long axis
 * runs down the glass and fills it. It looks down at 50 degrees: steeper shows only the
 * manor's roof.
 */
export function tacticalPose(
  pan: { x: number; z: number },
  zoom: number,
  size: { width: number; height: number },
  base: { fov: number; x: number; y: number; z: number },
): CameraPose {
  const aspect = Math.max(0.32, size.width / Math.max(1, size.height))
  if (isSideView(size.width, size.height)) {
    const reach = zoom * Math.max(0.84, 0.517 / Math.min(aspect, 0.75))
    const x = pan.x + SIDE_BIAS
    return {
      position: [x + 29.2 * reach, 34.8 * reach, pan.z],
      target: [x, 0, pan.z],
      fov: SIDE_FOV,
    }
  }
  const isShort = aspect > 1.85 && size.height < 460
  const scale = computeAspectPull(aspect, 1.52, 0.24, isShort ? 1.08 : 1) * zoom
  const bias = aspect < 1 ? 1.15 : Number(isShort) * 0.75
  return {
    position: [pan.x + base.x * scale, base.y * scale, pan.z + bias + base.z * scale],
    target: [pan.x, 0, pan.z + bias - 0.6],
    fov: computeResponsiveFov(aspect, base.fov),
  }
}

type EstateShape = Pick<HouseMapDef, 'paths' | 'housePos'>

const isTall = ({ paths }: EstateShape) => paths.flat().some(([, z]) => Math.abs(z) > 9)

/**
 * True when the manor stands in a corner at the side camera's end, where it is largest, and the
 * paths do not already open the estate wide enough for it.
 */
const hasCornerManor = (map: EstateShape) =>
  !isTall(map) && map.housePos[0] > 8 && Math.abs(map.housePos[2]) > 5

/**
 * How far along z an estate opens from its centre: on a portrait screen a corner manor needs it
 * to be whole in view.
 */
export const openingPan = (map: EstateShape, size: { width: number; height: number }) =>
  isSideView(size.width, size.height) && hasCornerManor(map) ? Math.sign(map.housePos[2]) * 0.5 : 0

/**
 * The zoom an estate opens at: as close as its paths allow, so that they fill the glass
 * between the HUD and the dock.
 */
export function openingZoom(map: EstateShape, size: { width: number; height: number }) {
  const { paths } = map
  const tall = isTall(map)
  if (isSideView(size.width, size.height)) {
    const gates = paths.flatMap((path) => path.slice(0, 1))
    if (gates.some(([, z]) => Math.abs(z) > 9)) {
      return 1.2
    }
    if (tall || gates.some(([x]) => x > 8)) {
      return 1.12
    }
    return hasCornerManor(map) ? 1.08 : 1
  }
  if (size.width < 780 || size.width < size.height * 1.6) {
    return 1
  }
  return tall ? 0.94 : 0.8
}

/** The manor of an estate, as the title shot needs it. */
type TitleHouse = Pick<HouseMapDef, 'level' | 'housePos'> & { doorYaw: number }

/**
 * How far round from its door the title shot sees each manor. At the usual place, a roof,
 * a tree or a gate would stand before the manor on a few estates.
 */
const TITLE_TURN: Readonly<Record<number, number>> = {
  2: -0.52,
  5: -0.52,
  6: -0.52,
  11: 0.7,
  24: -0.7,
}

/** Where the title shot stands around the manor, before it sways. */
export const titleYaw = (house: TitleHouse) => house.doorYaw + (TITLE_TURN[house.level] ?? 0.52)

/** The sky dome: its radius, the height of its centre, and where its picture has the moon. */
export const SKY_RADIUS = 76
export const SKY_CENTRE_Y = 4
const SKY_MOON_U = 0.832

/**
 * Hangs the moon where the title shot sees it: over the ridge, to the right of the
 * manor. The dome turns with it, so that the brightest clouds of its picture stay behind it.
 */
export function moonPose(house: TitleHouse): {
  moon: [number, number, number]
  domeYaw: number
} {
  const yaw = titleYaw(house)
  const [hx, hy, hz] = house.housePos
  const [cx, cy, cz] = [hx + Math.sin(yaw) * 21, hy + 5.5, hz + Math.cos(yaw) * 21]
  const aim = yaw + Math.PI - 0.16
  const [dx, dz] = [Math.sin(aim), Math.cos(aim)]
  const along = cx * dx + cz * dz
  const reach = Math.sqrt(along * along - cx * cx - cz * cz + SKY_RADIUS * SKY_RADIUS) - along
  // Column u of the picture stands at (-cos(2 pi u), sin(2 pi u)) in x and z.
  const at = Math.atan2(cz + dz * reach, -(cx + dx * reach))
  return {
    moon: [cx + dx * 62, cy + 62 * 0.123, cz + dz * 62],
    domeYaw: at - SKY_MOON_U * Math.PI * 2,
  }
}

/** The title shot: the manor from the lawn before its door, swaying. */
export function titlePose(
  t: number,
  size: { width: number; height: number },
  house: TitleHouse,
  baseFov: number,
): CameraPose {
  const aspect = Math.max(0.32, size.width / Math.max(1, size.height))
  let [dist, elev, lookY] = [21, 5.2, 2.4]
  if (aspect < 1) {
    ;[dist, elev, lookY] = [24, 8, 3]
  } else if (size.height < 460) {
    ;[dist, elev, lookY] = [22, 5, 0.9]
  }
  const yaw = titleYaw(house) + Math.sin(t * 0.28) * 0.2
  const [hx, hy, hz] = house.housePos
  return {
    position: [
      hx + Math.sin(yaw) * dist,
      hy + elev + Math.sin(t * 0.25) * 0.7,
      hz + Math.cos(yaw) * dist,
    ],
    target: [hx, hy + lookY, hz],
    fov: computeResponsiveFov(aspect, baseFov),
  }
}

/** Smootherstep: no visible start or stop. */
export const easeFlight = (u: number) => u * u * u * (u * (u * 6 - 15) + 10)
