/**
 * The town layout (`ffa/town.layout.json`) and the collision grid built from it. The JSON is the
 * single source of truth: the server and the client build the same grid from it here, and the
 * Blender build and the client scene read the same file.
 */
import type { ArenaLife } from '../../contract/ambient.ts'
import townJson from '../town.layout.json' with { type: 'json' }
import type { GlassPlane, WindowOpening } from './building-rules.ts'
import type { ShapedCover } from './cover-shape.ts'
import { buildGridFromLayout } from './layout-grid.ts'
import {
  cellAtImpl,
  circleBlockedImpl,
  hasLineOfSightImpl,
  inRectImpl,
  pushOutImpl,
  rayGridImpl,
  spawnFacingImpl,
  zoneAtImpl,
} from './layout-queries.ts'
import { buildingSideBoxesImpl, buildingWallSpansImpl, buildingWallsImpl } from './layout-walls.ts'

export interface Rect {
  x: number
  z: number
  w: number
  d: number
}
export type Side = 'n' | 's' | 'e' | 'w'

/** Every building kind in `town.layout.json`. Closed: a new kind is a deliberate edit here. */
export const BUILDING_KINDS = [
  'assay',
  'bank',
  'barn',
  'church',
  'depot',
  'general_store',
  'hotel',
  'jail',
  'outhouse',
  'saloon',
  'shed',
  'smithy',
  'stable',
  'stage_line',
  'tower',
  'undertaker',
  'water_tower',
] as const
export type BuildingKind = (typeof BUILDING_KINDS)[number]

/** Every cover kind in `town.layout.json` (fences, furniture, wagons, wrecks). */
export const COVER_KINDS = [
  'anvil',
  'barrel_rack',
  'barrels',
  'bars',
  'bed',
  'bench',
  'bucket',
  'boxcar',
  'bridge_rail',
  'buffer',
  'coffins',
  'counter',
  'covered_wagon',
  'crate_stack',
  'crates',
  'fence',
  'forge',
  'freight_wagon',
  'hay',
  'headstone',
  'hitch_rail',
  'lumber',
  'lantern',
  'piano',
  'pole',
  'post',
  'safe',
  'shelves',
  'stagecoach',
  'stove',
  'table',
  'trough',
  'wagon',
  'well',
  'woodpile',
  'workbench',
  'wreck',
] as const
export type CoverKind = (typeof COVER_KINDS)[number]

export const ZONE_KINDS = ['bank', 'stage'] as const
export type ZoneKind = (typeof ZONE_KINDS)[number]
export interface Door {
  side: Side
  /** Offset of the gap from the wall's west (n/s) or north (e/w) end, in metres. */
  at: number
  width: number
  /** Height of an upper-storey doorway's threshold; ground doors default to zero. */
  y0?: number
  /** Opening top; defaults to its threshold plus the shared door height. */
  y1?: number
}
export interface Wall extends Rect {
  /** Bottom of the wall span, metres (default 0: a ground-floor partition). */
  y0?: number
  /** Top of the wall span, metres (default the building's height). */
  y1?: number
}
export interface Stair extends Rect {
  /** Bottom and top of the ramp, metres. */
  fromY: number
  toY: number
  /** The direction the stair climbs toward. */
  dir: Side
}
export interface Floor extends Rect {
  /** Top of the floor boards, metres. */
  y: number
}
export interface RoofSpec {
  /** Ridge direction. */
  axis: 'x' | 'z'
  /** Ridge height above the wall top. */
  rise: number
  /** Side-by-side gables across the span. */
  bays: number
  overhang: number
  /** The end hidden by a false front: no overhang, no gable wall. */
  front: Side | null
}
export interface Building extends Rect {
  id: string
  kind: BuildingKind
  height: number
  floors: number
  /** Hollow buildings are walkable inside: 0.5 m perimeter walls with door gaps. */
  hollow: boolean
  doors: Door[]
  /** Interior partitions (hollow buildings only). */
  walls?: Wall[]
  /** The side its facade faces, where the nearest street doesn't say (depot on the track, sheds). */
  front?: Side
  /** The pitched roof shape (the sim walks on it, the scene builds it). */
  roof?: RoofSpec
  /** Real second-floor boards and the stairs that reach them. */
  upperFloor?: Floor[]
  stairs?: Stair[]
  /** Real wall openings: cut by the scene, seen and fired through by the sim. */
  windows?: WindowOpening[]
}
export interface Cover extends Rect {
  kind: CoverKind
  /** Low cover blocks movement and bullets but not sight. Tall cover (boxcars) blocks all three. */
  low: boolean
  /**
   * Low cover a rider can vault: the height of its top, metres (fences 1.1, hitching rails 1.05,
   * troughs 0.7...). Absent on tall cover and on low pieces that can't be vaulted (posts, wells).
   */
  vaultHeight?: number
  /** Top surface height, metres. Every cover carries it so the sim knows what to stand on. */
  top?: number
  /** Whether the top is wide enough to stand on (crates, wagons, boxcars; not fences or rails). */
  standable?: boolean
  /** Base height for furniture placed on an upper floor. */
  y0?: number
}
export interface Zone {
  /** Authored service floor; old ground-only layouts default to zero. */
  y?: number

  id: string
  kind: ZoneKind
  x: number
  z: number
  r: number
}
export interface SpawnPoint {
  x: number
  z: number
  interior: boolean
}
export interface Spot {
  id: string
  x: number
  /** Authored floor height. Absent on older ground-only layouts. */
  y?: number
  z: number
}
export interface PickupSpot extends Spot {
  kind: 'rifle' | 'shotgun' | 'dynamite'
}
export interface TownLayout {
  /** Cosmetic native town life, authored with the same map coordinates and supports. */
  ambient?: ArenaLife

  version: number
  name: string
  size: number
  cell: number
  streets: (Rect & { id: string })[]
  creek: Rect & { banks: Rect[]; bridge: Rect }
  buildings: Building[]
  cover: Cover[]
  zones: Zone[]
  spawns: SpawnPoint[]
  strongboxes: Spot[]
  pickups: PickupSpot[]
  /** The porch catwalk decks (mirrors `ROOF_WALKS`, written by the town plan). */
  catwalks?: { x: number; z: number; w: number; d: number; height: number }[]
}

export const TOWN: TownLayout = townJson as TownLayout

/**
 * The deposit windows at the teller grilles. Stand still in one while carrying cash to bank it.
 * For HUD arrows and onboarding.
 */
export const BANK_WINDOWS: readonly Zone[] = TOWN.zones.filter((z) => z.kind === 'bank')

export const BLOCK_MOVE = 1
export const BLOCK_SHOT = 2
export const BLOCK_SIGHT = 4
/**
 * Low cover a rider can vault (`Cover.vaultHeight`): blocks movement like any cover, except to a
 * vault. Never set on a cell that anything solid also fills.
 */
export const BLOCK_VAULT = 8

/** A walkable or blocking surface in the 2.5D world. */
export interface Surface {
  x: number
  z: number
  w: number
  d: number
  /** Bottom of the solid span, metres. */
  bottom: number
  /** Top of the solid span, metres. */
  top: number
  kind: 'solid' | 'overhead' | 'roof' | 'stair' | 'rail'
  /** A pitched roof or stair: the top varies with (x, z). */
  heightAt?: ((x: number, z: number) => number) | undefined
  /** The surface's slope as rise/run, for the walkable-slope check. */
  slope?: number | undefined
}

export interface Grid {
  /** Active authored surfaces for room-local sound and navigation queries. */
  layout?: TownLayout
  /** Cells per side. */
  n: number
  cell: number
  size: number
  cells: Uint8Array
  /** Interior rect of the bank building: leaving town in here banks your carry. */
  bankArea: Rect
  /** Top of the base solid per cell, metres (0 = open ground). */
  tops: Float32Array
  /** Exact cover profiles, indexed only in the cells they overlap; flat solids stay in tops. */
  shapeCells: (readonly ShapedCover[] | undefined)[]
  shaped: ShapedCover[]
  /** 1 where the base top is wide enough to stand on (crates, wagons, boxcars). */
  standable: Uint8Array
  /** Thin slabs you can walk under and stand on: porch roofs, catwalks, upper floors. */
  overheads: Surface[]
  /** Stairs and ramps. */
  stairs: Surface[]
  /** Pitched building roofs. */
  roofs: Surface[]
  /** Raised outdoor decks (porches, the depot platform), metres. */
  decks: Surface[]
  /** Static glass panes, one per window opening, indexed like `World.glass`. */
  glass: GlassPlane[]
  /** Real openings in hollow walls: 3D rays pass between `y0` and `y1`, movement still blocks. */
  windowHoles: WindowHole[]
  /** Per-cell bucket into `windowHoles`: `holeRefs[holeStarts[i]..holeStarts[i + 1]]`. */
  holeStarts: Int32Array
  holeRefs: Int32Array
}

/** A cut window opening, used only by 3D ray tests. */
export interface WindowHole extends Rect {
  /** Opening bottom/top, metres. */
  y0: number
  y1: number
}

/** One box of a building's wall: a rect plus its vertical span. */
export interface WallBox extends Rect {
  y0: number
  y1: number
}

/** A point on the ground plane. */
export interface Point {
  x: number
  z: number
}

/** A circle on the ground plane (a player's capsule seen from above). */
export interface Circle extends Point {
  r: number
}

/** A ray from (`ox`, `oz`) along the unit direction (`dx`, `dz`), walked up to `maxDist`. */
export interface Ray {
  ox: number
  oz: number
  dx: number
  dz: number
  maxDist: number
}

/** Visible walls and native collision use the same full three-dimensional opening subtraction. */
export function buildingSideBoxes(b: Building, side: Side): WallBox[] {
  return buildingSideBoxesImpl(b, side)
}

/** Every ground-level blocking rect a building contributes (upper-floor walls live in surfaces). */
export function buildingWalls(b: Building): Rect[] {
  return buildingWallsImpl(b)
}

/** Every wall span a building contributes, ground and upper floors. */
export function buildingWallSpans(b: Building): Wall[] {
  return buildingWallSpansImpl(b)
}

export function buildGrid(layout: TownLayout = TOWN): Grid {
  return buildGridFromLayout(layout)
}

export function cellAt(grid: Grid, x: number, z: number): number {
  return cellAtImpl(grid, x, z)
}

export const inRect = (r: Rect, x: number, z: number): boolean => inRectImpl(r, x, z)

/** Whether a circle overlaps a cell with any `mask` bit (cells with any `except` bit don't count). */
export function circleBlocked(grid: Grid, circle: Circle, mask: number, except = 0): boolean {
  return circleBlockedImpl(grid, circle, mask, except)
}

/**
 * Push a circle out of every blocked cell it overlaps. Deterministic (fixed cell order, up to three
 * passes). Returns the resolved position.
 */
export function pushOut(grid: Grid, circle: Circle, mask: number, except = 0): Point {
  return pushOutImpl(grid, circle, mask, except)
}

/**
 * Walk a ray through the grid (Amanatides–Woo DDA). Returns the distance to the first cell with
 * `mask`, or `maxDist` if none.
 */
export function rayGrid(grid: Grid, ray: Ray, mask: number): number {
  return rayGridImpl(grid, ray, mask)
}

/** Line of sight between two points (only sight-blocking cells count). */
export function hasLineOfSight(grid: Grid, a: Point, b: Point): boolean {
  return hasLineOfSightImpl(grid, a, b)
}

export function zoneAt(layout: TownLayout, x: number, z: number, y = 0): Zone | null {
  return zoneAtImpl(layout, x, z, y)
}

/**
 * Which way a rider faces on spawning there (radians, 0 = +x, toward +z): into town. Perimeter
 * spawns look in from their edge, leaning toward the crossroads; interior ones look at it.
 */
export function spawnFacing(p: Point, layout: TownLayout = TOWN): number {
  return spawnFacingImpl(p, layout)
}
