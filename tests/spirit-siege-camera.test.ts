import { describe, expect, it } from 'bun:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import { getConfig } from '../src/experiments/spirit-siege/config/rules.ts'
import {
  easeFlight,
  isSideView,
  openingPan,
  openingZoom,
  screenToGround,
  tacticalPose,
} from '../src/experiments/spirit-siege/scene/cameraPose.ts'
import {
  createInitialSimulationState,
  releaseSoulInPool,
} from '../src/experiments/spirit-siege/simulation/engine.ts'
import {
  buildMapTileLayout,
  getHouseDoorRotY,
} from '../src/experiments/spirit-siege/simulation/paths.ts'
import type { GhostInstance, HouseMapDef } from '../src/experiments/spirit-siege/types.ts'

const VIEWPORTS = [
  [390, 844],
  [360, 800],
  [768, 1024],
  [800, 360],
  [874, 402],
  [1280, 720],
] as const

const UP = new Vector3(0, 1, 0)

/** The manor's walls, roof and tower in its own space, from the model's bounds. */
const MANOR = [
  ...[-3.4, 3.24].flatMap((x) => [0, 5].flatMap((y) => [-2.07, 3.56].map((z) => [x, y, z]))),
  ...[-1.2, 1.13].flatMap((x) => [-0.72, 1.25].map((z) => [x, 8.17, z])),
] as [number, number, number][]

/** Pixels that the HUD and the dock cover at the top and the bottom. */
const covered = (width: number, height: number) => {
  if (width < 700 && width < height) {
    return [60, 195]
  }
  return height < 460 ? [40, 70] : [40, 80]
}

function restingCamera(width: number, height: number, zoom = 1, panZ = 0) {
  const pose = tacticalPose(
    { x: 0, z: panZ },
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

/** What of an estate the opening view cuts: its paths, the whole manor, and the pads. */
function cutFromView(map: HouseMapDef, width: number, height: number): string[] {
  const size = { width, height }
  const zoom = openingZoom(map, size)
  const camera = restingCamera(width, height, zoom, openingPan(map, size))
  const [top = 0, bottom = 0] = covered(width, height)
  const cuts = (at: Vector3, side: number) => {
    const p = at.project(camera)
    const y = ((1 - p.y) / 2) * height
    return Math.abs(p.x) > 1 - side * 2 || y < top || y > height - bottom
  }
  // The road is 1.9 wide, and runs down the screen on a portrait one. A bend may lose a little
  // of its kerb.
  const verge = isSideView(width, height) ? 0.95 : 0
  const paths = map.paths
    .flat()
    .filter(
      ([x, z]) =>
        cuts(new Vector3(x, 0, z), 0.025) ||
        cuts(new Vector3(x, 0, z - verge), -0.02) ||
        cuts(new Vector3(x, 0, z + verge), -0.02),
    )
  // The whole body: its centre alone can be in sight while the screen cuts a wall.
  const turn = getHouseDoorRotY(map)
  const manor = MANOR.filter((corner) => {
    const at = new Vector3(...corner).multiplyScalar(0.86).applyAxisAngle(UP, turn)
    return cuts(at.add(new Vector3(...map.housePos)), 0.015)
  })
  // The opening view shows every pad that the centred one shows.
  const centred = restingCamera(width, height, zoom === 1.08 ? 1 : zoom)
  const pads = buildMapTileLayout(map).openTiles.filter(({ x, z }) => {
    const across = (view: PerspectiveCamera) => Math.abs(new Vector3(x, 0, z).project(view).x)
    return across(centred) <= 1 && across(camera) > 1
  })
  return [
    ...paths.map((p) => `path ${p}`),
    ...manor.map((p) => `manor ${p}`),
    ...pads.map(({ id }) => `pad ${id}`),
  ]
}

describe('spirit-siege camera', () => {
  for (const [width, height] of VIEWPORTS) {
    it(`keeps every path, manor and pad on a ${width}x${height} screen`, () => {
      const lost = STORY_MAPS.flatMap((map, i) =>
        cutFromView(map, width, height).map((what) => `${i + 1} ${what}`),
      )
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
