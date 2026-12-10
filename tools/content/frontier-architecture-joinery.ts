/** False-front cornice joinery and porch fascia sign bracing for Frontier buildings. */
import type { Node } from '@gltf-transform/core'
import type { Building } from '../../src/experiments/out-west/ffa/sim/layout.ts'
import {
  PORCH_ROOF,
  PORCH_ROOF_T,
  sideStrip,
} from '../../src/experiments/out-west/ffa/sim/porches.ts'
import { FALSE_FRONT_RISE, falseFrontSide } from './frontier-collision.ts'
import type { FrontierGeometry, Placement, Rgb } from './frontier-geometry.ts'

export const FASCIA_DEPTH = 0.05

export type PorchSignMount = Required<Placement> & {
  facing: -1 | 1
  fixingRows: number[]
  inset: number
}

export function falseFrontJoinery(
  g: FrontierGeometry,
  root: Node,
  building: Building,
  trim: Rgb,
): void {
  const front = falseFrontSide(building)
  if (!front) {
    return
  }
  const alongX = front === 'n' || front === 's'
  const span = alongX ? building.w : building.d
  const top = building.height + FALSE_FRONT_RISE
  const bandDepth = 0.13
  const piece = (
    [start, width]: [start: number, width: number],
    [y0, y1]: [bottom: number, top: number],
    depth: number,
    tint: Rgb = trim,
  ) => {
    const footprint = alongX
      ? { ...building, x: building.x + start, w: width }
      : { ...building, z: building.z + start, d: width }
    // Seat each molding 12 mm into the false front so the join stays closed at a shallow angle.
    const seat = sideStrip(footprint, front, depth)
    const inset = 0.012
    if (alongX) {
      seat.d += inset
      seat.z -= front === 's' ? inset : 0
    } else {
      seat.w += inset
      seat.x -= front === 'e' ? inset : 0
    }
    g.box(root, 'wood', { ...seat, y0, top: y1 }, tint)
  }
  // The lower band, projecting bed molding and drip cap read separately against the sky.
  piece([0, span], [top - 0.29, top - 0.11], bandDepth)
  piece([-0.055, span + 0.11], [top - 0.16, top - 0.055], 0.21)
  piece([-0.1, span + 0.2], [top - 0.08, top], 0.27, [0.66, 0.54, 0.39])
  for (const end of [0.14, span - 0.38]) {
    piece([end, 0.24], [building.height + 0.035, top - 0.315], 0.084)
    piece([end - 0.05, 0.34], [top - 0.4, top - 0.275], 0.16)
  }
  const bays = Math.ceil((span - 1.5) / 1.14)
  for (let index = 0; index <= bays; index++) {
    const at = 0.75 + ((span - 1.5) * index) / bays
    piece([at - 0.065, 0.13], [top - 0.46, top - 0.27], 0.17)
    piece([at - 0.088, 0.176], [top - 0.37, top - 0.245], 0.192)
  }
}

export function braceFasciaSign(
  g: FrontierGeometry,
  root: Node,
  building: Building,
  mount: PorchSignMount,
): void {
  const { x, z, w, d, y0, facing, inset } = mount
  const back = facing === -1 ? z + d : z
  // The fascia caps the plank ends. Its inner half overlaps the actual roof edge.
  g.box(
    root,
    'wood',
    {
      x: building.x,
      z: facing === -1 ? back : back - 2 * FASCIA_DEPTH,
      w: building.w,
      d: 2 * FASCIA_DEPTH,
      y0: y0 - 0.02,
      top: PORCH_ROOF + PORCH_ROOF_T / 2 + 0.012,
    },
    [0.52, 0.42, 0.31],
  )
  const base = PORCH_ROOF + PORCH_ROOF_T / 2
  const towardWall = -facing
  for (const center of [x + inset, x + w - inset]) {
    const positions = [center - 0.04, center + 0.04].flatMap((edge) => [
      edge,
      base,
      back,
      edge,
      base,
      back + towardWall * 0.43,
      edge,
      PORCH_ROOF + 0.62,
      back,
    ])
    const indices = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0]
    if (facing === 1) {
      indices.reverse()
    }
    g.surface(
      root,
      'wood',
      { id: `sign-brace:${building.id}`, positions, indices },
      [0.49, 0.39, 0.27],
    )
  }
}
