import { describe, expect, it } from 'bun:test'
import { MAP_LAYOUTS } from '../src/experiments/moonbell-manor/config/maps.ts'
import {
  findFloorPath,
  hasLineOfSight,
  isPointWalkable,
} from '../src/experiments/moonbell-manor/simulation/pathfinding.ts'
import { resolveTapTarget } from '../src/experiments/moonbell-manor/simulation/tapTarget.ts'

describe('moonbell pathfinding', () => {
  it('routes cleanly around the Moon-Fountain and interior furniture without clipping', () => {
    const atrium = MAP_LAYOUTS[4]
    expect(atrium).toBeDefined()
    if (!atrium) {
      return
    }
    const start: [number, number] = [0, -2.05]
    const goal: [number, number] = [0, 2.85]
    const path = findFloorPath(atrium, start, goal, false)

    expect(path.length).toBeGreaterThan(1)
    expect(path.at(-1)).toEqual(goal)

    let prev = start
    for (const wp of path) {
      expect(isPointWalkable(atrium, wp[0], wp[1], false)).toBe(true)
      expect(hasLineOfSight(atrium, prev, wp, false)).toBe(true)
      prev = wp
    }
  })

  it('routes around the conservatory center island to north cauldrons and tables', () => {
    const conservatory = MAP_LAYOUTS[1]
    expect(conservatory).toBeDefined()
    if (!conservatory) {
      return
    }
    const start: [number, number] = [0, 2.35]
    const goal: [number, number] = [-1.75, -0.92]
    const path = findFloorPath(conservatory, start, goal, false)

    expect(path.length).toBeGreaterThan(1)
    let prev = start
    for (const wp of path) {
      expect(isPointWalkable(conservatory, wp[0], wp[1], false)).toBe(true)
      expect(hasLineOfSight(conservatory, prev, wp, false)).toBe(true)
      prev = wp
    }
  })

  it('snaps unwalkable taps inside tables or counters to nearby clear destinations', () => {
    const parlor = MAP_LAYOUTS[0]
    expect(parlor).toBeDefined()
    if (!parlor?.tables[0]) {
      return
    }
    const tbl = parlor.tables[0]
    const resolved = resolveTapTarget(parlor, [tbl.pos[0], tbl.pos[2]], {
      playerPos: [0, -1.7],
      hasGramophone: false,
      holdingPlainTea: false,
      waitingTableIds: [],
      hauntedTableIds: [],
      revealedAlcovePos: null,
    })

    expect(resolved.kind).toBe('floor')
    expect(resolved.autoAct).toBe(false)
    expect(isPointWalkable(parlor, resolved.destination[0], resolved.destination[1])).toBe(true)
  })

  it('resolves ghost rays and floor taps to optimal adjacent tiles without auto-acting', () => {
    const parlor = MAP_LAYOUTS[0]
    expect(parlor).toBeDefined()
    if (!parlor?.tables[0]) {
      return
    }
    const amber = parlor.cauldrons.amber.pos
    const tapCauldron = resolveTapTarget(parlor, [amber[0], amber[2]], {
      playerPos: [0, -1.7],
      hasGramophone: false,
      holdingPlainTea: false,
      waitingTableIds: [0],
      hauntedTableIds: [],
      revealedAlcovePos: null,
    })
    expect(tapCauldron.kind).toBe('cauldron')
    expect(tapCauldron.autoAct).toBe(false)
    expect(isPointWalkable(parlor, tapCauldron.destination[0], tapCauldron.destination[1])).toBe(
      true,
    )

    const tbl0 = parlor.tables[0]
    // Simulate tapping on the ghost's upper body (y ~ 1.4) from an angled camera,
    // whose floor intersection lands ~2.1m behind the ghost.
    const camOrigin: [number, number, number] = [0, 12.5, 11.5]
    const target3d: [number, number, number] = [tbl0.ghostPos[0], 1.4, tbl0.ghostPos[2]]
    const rawDir: [number, number, number] = [
      target3d[0] - camOrigin[0],
      target3d[1] - camOrigin[1],
      target3d[2] - camOrigin[2],
    ]
    const dirLen = Math.hypot(rawDir[0], rawDir[1], rawDir[2])
    const dir: [number, number, number] = [
      rawDir[0] / dirLen,
      rawDir[1] / dirLen,
      rawDir[2] / dirLen,
    ]
    const floorT = -camOrigin[1] / dir[1]
    const floorHit: [number, number] = [
      camOrigin[0] + dir[0] * floorT,
      camOrigin[2] + dir[2] * floorT,
    ]
    const tapGuest = resolveTapTarget(parlor, floorHit, {
      playerPos: [0, 0.8],
      hasGramophone: false,
      holdingPlainTea: false,
      waitingTableIds: [0],
      hauntedTableIds: [],
      revealedAlcovePos: null,
      ray: { origin: camOrigin, dir },
    })
    expect(tapGuest.kind).toBe('guest')
    expect(tapGuest.autoAct).toBe(false)
    expect(isPointWalkable(parlor, tapGuest.destination[0], tapGuest.destination[1])).toBe(true)
    const distFromGhost = Math.hypot(
      tapGuest.destination[0] - tbl0.ghostPos[0],
      tapGuest.destination[1] - tbl0.ghostPos[2],
    )
    expect(distFromGhost).toBeLessThanOrEqual(1.85)
    // Optimal tile should be on the near/player (+X) side of seat 0.
    expect(tapGuest.destination[0]).toBeGreaterThan(tbl0.ghostPos[0])
  })

  it('avoids the gramophone spot only after purchase', () => {
    const parlor = MAP_LAYOUTS[0]
    expect(parlor).toBeDefined()
    if (!parlor) {
      return
    }
    expect(isPointWalkable(parlor, 6.2, 5.2, false)).toBe(true)
    expect(isPointWalkable(parlor, 6.2, 5.2, true)).toBe(false)
  })
})
