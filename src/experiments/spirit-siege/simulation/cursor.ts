import type { MapTileLayout } from '../types.ts'

export interface Way {
  col: number
  row: number
}

interface Place extends Way {
  id: string
  x: number
  z: number
}

/** The building place an arrow moves to: the nearest one the way it points. One
 * straight ahead wins over a nearer one to the side. */
export function nextOpenTile(layout: MapTileLayout, from: Way, way: Way): Place | null {
  let best: Place | null = null
  let bestCost = Number.POSITIVE_INFINITY
  for (const tile of layout.openTiles) {
    const [col, row] = [tile.col - from.col, tile.row - from.row]
    const ahead = col * way.col + row * way.row
    const aside = Math.abs(col * way.row) + Math.abs(row * way.col)
    if (ahead <= 0) {
      continue
    }
    const cost = ahead + aside * 2 + (aside > ahead * 2 ? 1000 : 0) + aside / 1000
    if (cost < bestCost) {
      best = tile
      bestCost = cost
    }
  }
  return best
}

/** Seconds an arrow is held before it repeats, and between its repeats. */
const HOLD = 22 / 60
const REPEAT = 8 / 60

/** Turns a held arrow into steps, as a remote's or a keyboard's repeat does. */
export function createArrowRepeat() {
  let held = ''
  let wait = 0
  return (key: string, dt: number): boolean => {
    if (key !== held) {
      held = key
      wait = HOLD
      return key !== ''
    }
    wait -= dt
    if (key === '' || wait > 0) {
      return false
    }
    wait += REPEAT
    return true
  }
}
