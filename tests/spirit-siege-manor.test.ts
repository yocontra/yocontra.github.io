import { describe, expect, it } from 'bun:test'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import { SCREEN_FLASH_MS } from '../src/experiments/spirit-siege/platform/useSpiritSiegeFeedback.ts'
import { triggerCombatLightFlash } from '../src/experiments/spirit-siege/scene/combatDamage.ts'
import {
  createDoorState,
  doorFlare,
  guideWispRun,
  manorApproach,
  pathLength,
  stepDoor,
} from '../src/experiments/spirit-siege/scene/world/manorDoor.ts'
import type { SimRunEnv } from '../src/experiments/spirit-siege/simulation/combatStep.ts'
import { getHouseDoorRotY } from '../src/experiments/spirit-siege/simulation/paths.ts'
import { handleHouseBreachInSim } from '../src/experiments/spirit-siege/simulation/waveStep.ts'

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
    for (let i = 0; i < 12; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: i === 0, ajar: 0 })
    }
    expect(doorFlare(door)).toBe(1)
    for (let i = 0; i < 60; i++) {
      stepDoor(door, 1 / 60, { near: 0, breached: false, ajar: 0 })
    }
    expect(doorFlare(door)).toBe(0)
  })

  /** The light at 60 frames a second while ghosts get in, `gap` frames apart. */
  const crowd = (count: number, gap: number) => {
    const door = createDoorState()
    return Array.from({ length: count * gap }, (_, frame) => {
      stepDoor(door, 1 / 60, { near: 0, breached: frame % gap === 0, ajar: 0 })
      return doorFlare(door)
    })
  }

  it('a crowd of ghosts keeps the flare up', () => {
    expect(new Set(crowd(40, 6).slice(6))).toEqual(new Set([1]))
  })

  it('a breach starts no light of its own and keeps the red edge lit', () => {
    const flash = { intensity: 7, x: 1, y: 2, z: 3, color: '#fff' }
    const runtime = { combatFlashRef: { current: flash }, camShakeRef: { current: 0 } }
    const events: SimRunEnv['events'] = []
    const sim = { houseHealth: 20, maxHouseHealth: 20, particles: [] }
    handleHouseBreachInSim({ sim, ctx: { mapDef: STORY_MAPS[0] }, events } as unknown as SimRunEnv, 1)
    for (const event of events) {
      if (event.type === 'light_flash') {
        triggerCombatLightFlash(runtime, event.args)
      }
    }
    expect(runtime.combatFlashRef.current).toBe(flash)
    expect(runtime.camShakeRef.current).toBe(0.9)
    expect(SCREEN_FLASH_MS).toBeGreaterThan(1000 / 3)
  })

  it('the flare never flashes more than three times in any second', () => {
    for (let gap = 1; gap <= 90; gap++) {
      const flashes: number[] = []
      let [low, high, rising] = [0, 0, false]
      crowd(Math.ceil(600 / gap) + 1, gap).forEach((l, frame) => {
        if (rising) {
          high = Math.max(high, l)
          if (l < high - 0.1) {
            rising = false
            low = l
          }
          return
        }
        low = Math.min(low, l)
        if (l > low + 0.1) {
          rising = true
          high = l
          flashes.push(frame)
        }
      })
      expect(flashes.length).toBeGreaterThan(0)
      for (let i = 3; i < flashes.length; i++) {
        expect((flashes[i] ?? 0) - (flashes[i - 3] ?? 0)).toBeGreaterThanOrEqual(60)
      }
    }
  })
})
