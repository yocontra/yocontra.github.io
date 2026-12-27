/** Path pieces of `scripts/blender/env_path.py`: models are `path-<piece>-<biome>`. */
export const PATH_PIECES = ['tile', 'tile-b', 'tile-c', 'corner', 'tee', 'cross', 'end'] as const
const STRAIGHTS = ['tile', 'tile-b', 'tile-c'] as const
export type PathPiece = (typeof PATH_PIECES)[number]

/** Where the bollard of a bend stands on both axes from the tile centre: 0.2 off the curb. */
export const BOLLARD_OUT = 0.56

/** Bends, tees, crosses and ends by their open sides in the order n, e, s, w. */
const TURNED_PIECES: Readonly<Record<string, readonly [PathPiece, number]>> = {
  ne: ['corner', 0],
  nw: ['corner', 1],
  sw: ['corner', 2],
  es: ['corner', 3],
  esw: ['tee', 0],
  nes: ['tee', 1],
  new: ['tee', 2],
  nsw: ['tee', 3],
  nesw: ['cross', 0],
  s: ['end', 0],
  e: ['end', 1],
  n: ['end', 2],
  w: ['end', 3],
}

/** A number that follows no pattern from tile to tile, so that a long road does not repeat. */
export const tileMix = (col: number, row: number) =>
  (Math.imul(col, 73_856_093) ^ Math.imul(row, 19_349_663)) >> 4

/**
 * The piece for a tile and its quarter turns about +Y. One quarter turn takes east to north.
 * `hash` picks a straight and the way it lies. The app has the same table in lighting.rs.
 */
export function pathPiece(
  open: Readonly<Record<'n' | 'e' | 's' | 'w', boolean>>,
  hash: number,
): readonly [PathPiece, number] {
  const sides = (['n', 'e', 's', 'w'] as const).filter((side) => open[side]).join('')
  const turned = TURNED_PIECES[sides]
  if (turned) {
    return turned
  }
  const pick = (n: number) => ((hash % n) + n) % n
  const straight = STRAIGHTS[pick(3)] ?? 'tile'
  return [straight, (pick(5) % 2) * 2 + Number(sides === 'ew')]
}
