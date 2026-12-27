import { describe, expect, it } from 'bun:test'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  createDoorState,
  doorFlare,
  guideWispRun,
  manorApproach,
  pathLength,
  stepDoor,
} from '../src/experiments/spirit-siege/scene/world/manorDoor.ts'
import { getHouseDoorRotY } from '../src/experiments/spirit-siege/simulation/paths.ts'

describe('the way into the manor', () => {
  it('every path leads up the steps and through the door', () => {
    for (const map of STORY_MAPS) {
      const rot = getHouseDoorRotY(map)
      for (const path of map.paths) {
        const [x, z] = path.at(-1) ?? [0, 0]
        const at = manorApproach(map, { x, z }, 2.12)
        const [dx, dz] = [at.x - map.housePos[0], at.z - map.housePos[2]]
        expect(dx * Math.sin(rot) + dz * Math.cos(rot)).toBeCloseTo(1.25, 1)
        expect(dx * Math.cos(rot) - dz * Math.sin(rot)).toBeCloseTo(0, 1)
        expect(at.y).toBeCloseTo(0.527, 3)
        expect(at.scale * 2.12).toBeLessThan(0.99)
      }
    }
  })

  it('a guide light runs the whole path, rests inside, and leaves the door shut', () => {
    const length = pathLength(STORY_MAPS[0]?.paths[0] ?? [])
    let last = 0
    let rested = false
    let widest = 0
    for (let t = 0; t < length / 7.5 + 1; t += 1 / 60) {
      const { dist, ajar } = guideWispRun(length, 0, t)
      widest = Math.max(widest, ajar)
      if (dist === null) {
        rested = true
        continue
      }
      expect(rested).toBe(false)
      expect(dist).toBeGreaterThanOrEqual(last)
      last = dist
    }
    expect(rested).toBe(true)
    expect(length - last).toBeLessThan(0.2)
    expect(widest).toBeGreaterThan(0.9)
  })

  it('the door opens for a ghost and shuts after it', () => {
    const door = createDoorState()
    stepDoor(door, 1 / 60, { near: 0, breached: true, ajar: 0 })
    for (let i = 0; i < 20; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: false, ajar: 0 })
    }
    expect(door.open).toBe(1)
    for (let i = 0; i < 120; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: false, ajar: 0 })
    }
    expect([door.open, door.burst]).toEqual([0, 0])
  })

  it('only a ghost sets off the flare, not a guide light', () => {
    const door = createDoorState()
    for (let i = 0; i < 60; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: false, ajar: 1 })
      expect(doorFlare(door)).toBe(0)
    }
    expect(door.open).toBeGreaterThan(0.2)
    stepDoor(door, 1 / 60, { near: 0, breached: true, ajar: 0 })
    expect(doorFlare(door)).toBe(1)
    for (let i = 0; i < 60; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: false, ajar: 0 })
    }
    expect(doorFlare(door)).toBe(0)
  })
})
