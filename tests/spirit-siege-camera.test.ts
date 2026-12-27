import { describe, expect, it } from 'bun:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import { getConfig } from '../src/experiments/spirit-siege/config/rules.ts'
import {
  easeFlight,
  isSideView,
  openingZoom,
  screenToGround,
  tacticalPose,
} from '../src/experiments/spirit-siege/scene/cameraPose.ts'
import {
  createInitialSimulationState,
  releaseSoulInPool,
} from '../src/experiments/spirit-siege/simulation/engine.ts'
import type { GhostInstance } from '../src/experiments/spirit-siege/types.ts'

const VIEWPORTS = [
  [390, 844],
  [360, 800],
  [768, 1024],
  [800, 360],
  [874, 402],
  [1280, 720],
] as const

/** Pixels that the HUD and the dock cover at the top and the bottom. */
const covered = (width: number, height: number) =>
  width < 700 && width < height ? [60, 195] : [40, 80]

function restingCamera(width: number, height: number, zoom = 1) {
  const pose = tacticalPose(
    { x: 0, z: 0 },
    zoom,
    { width, height },
    {
      fov: getConfig('fov'),
      x: getConfig('cameraX'),
      y: getConfig('cameraY'),
      z: getConfig('cameraZ'),
    },
  )
  const camera = new PerspectiveCamera(pose.fov, width / height, 0.1, 300)
  camera.position.set(...pose.position)
  camera.lookAt(...pose.target)
  camera.updateMatrixWorld()
  return camera
}

describe('spirit-siege camera', () => {
  for (const [width, height] of VIEWPORTS) {
    it(`keeps every gate and manor on a ${width}x${height} screen`, () => {
      const [top = 0, bottom = 0] = covered(width, height)
      const side = isSideView(width, height)
      const lost: string[] = []
      for (const [i, map] of STORY_MAPS.entries()) {
        const camera = restingCamera(width, height, openingZoom(map.paths, side))
        const spots = [
          ['manor', map.housePos[0], map.housePos[2]],
          ...map.paths.map((path) => ['gate', path[0]?.[0] ?? 0, path[0]?.at(-1) ?? 0]),
        ] as [string, number, number][]
        for (const [name, x, z] of spots) {
          const p = new Vector3(x, 0, z).project(camera)
          const y = ((1 - p.y) / 2) * height
          if (Math.abs(p.x) > 0.95 || y < top || y > height - bottom) {
            lost.push(`${i + 1} ${name} ${p.x.toFixed(2)},${y.toFixed(0)}`)
          }
        }
      }
      expect(lost).toEqual([])
    })

    it(`moves a ${width}x${height} view the way a key points`, () => {
      const camera = restingCamera(width, height)
      const side = isSideView(width, height)
      const right = screenToGround(1, 0, side)
      const down = screenToGround(0, 1, side)
      const at = (g: { x: number; z: number }) => new Vector3(g.x, 0, g.z).project(camera)
      const origin = at({ x: 0, z: 0 })
      expect(at(right).x).toBeGreaterThan(origin.x)
      expect(at(down).y).toBeLessThan(origin.y)
    })
  }

  it('starts and ends the title flight at rest', () => {
    expect(easeFlight(0)).toBe(0)
    expect(easeFlight(1)).toBe(1)
    expect(easeFlight(0.01)).toBeLessThan(0.0001)
    expect(easeFlight(0.99)).toBeGreaterThan(0.9999)
  })
})

it('releases one soul for each banished ghost and never overflows the pool', () => {
  const { souls } = createInitialSimulationState(100, 20, false, 1)
  const ghost = { type: 'spook', x: 1, y: 0.5, z: 2, yaw: 0.4 } as unknown as GhostInstance
  for (let i = 0; i < souls.length + 3; i++) {
    releaseSoulInPool(souls, ghost)
  }
  expect(souls.every((s) => s.active && s.x === 1 && s.z === 2)).toBe(true)
})
