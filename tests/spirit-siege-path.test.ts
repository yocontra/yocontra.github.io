import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  PATH_PIECES,
  pathPiece,
  tileMix,
} from '../src/experiments/spirit-siege/scene/world/pathPieces.ts'

/** The open sides of each piece as env_path.py builds it. */
const BUILT_OPEN = {
  tile: 'ns',
  'tile-b': 'ns',
  'tile-c': 'ns',
  corner: 'ne',
  tee: 'esw',
  cross: 'nesw',
  end: 's',
} as const
/** A quarter turn about +Y takes east to north. */
const TURN: Record<string, string> = { e: 'n', n: 'w', w: 's', s: 'e' }
const order = (sides: string) =>
  ['n', 'e', 's', 'w'].filter((side) => sides.includes(side)).join('')

describe('Spirit Siege path pieces', () => {
  it('opens each piece where the road does', () => {
    for (let mask = 1; mask < 16; mask++) {
      const open = {
        n: (mask & 8) !== 0,
        e: (mask & 4) !== 0,
        s: (mask & 2) !== 0,
        w: (mask & 1) !== 0,
      }
      const want = order(
        Object.entries(open)
          .flatMap(([side, on]) => (on ? [side] : []))
          .join(''),
      )
      for (let hash = -20; hash < 20; hash++) {
        const [piece, turns] = pathPiece(open, hash)
        let sides: string = BUILT_OPEN[piece]
        for (let i = 0; i < turns; i++) {
          sides = [...sides].map((side) => TURN[side]).join('')
        }
        expect(order(sides)).toBe(want)
      }
    }
  })

  it('does not repeat the straights along a road', () => {
    const road = { n: false, e: true, s: false, w: true }
    for (let row = -8; row <= 8; row++) {
      const looks = Array.from({ length: 16 }, (_, i) =>
        pathPiece(road, tileMix(i - 8, row)).join(),
      )
      expect(new Set(looks).size).toBeGreaterThan(3)
      expect(looks.slice(3).join()).not.toBe(looks.slice(0, -3).join())
    }
  })

  it('has a model for every piece in every biome', () => {
    const models = join(import.meta.dir, '../public/experiments/spirit-siege/models')
    for (const biome of new Set(STORY_MAPS.map((map) => map.biome))) {
      for (const piece of PATH_PIECES) {
        expect(existsSync(join(models, `path-${piece}-${biome}.glb`))).toBe(true)
      }
    }
  })
})
