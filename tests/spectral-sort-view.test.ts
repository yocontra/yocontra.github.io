import { describe, expect, test as it } from 'bun:test'
import { BufferAttribute } from 'three'
import { campaign } from '../src/experiments/spectral-sort/config/levels.ts'
import { findFlames } from '../src/experiments/spectral-sort/scene/batch.ts'
import { Camera } from '../src/experiments/spectral-sort/scene/camera.ts'
import { WALL_X } from '../src/experiments/spectral-sort/scene/walls.ts'
import { BOARD_X } from '../src/experiments/spectral-sort/simulation/sim.ts'

const LEVELS = Array.from({ length: 60 }, (_, i) => i)
const FREE = { top: 70, bottom: 40, side: 6, bellX: 48, bellY: 68, bellR: 40 }

const pathsOf = (level: number) => campaign(level, 1).tracks.flatMap((t) => t.outline())

describe('the outline of a path', () => {
  it('has only points that a player can see', () => {
    for (const level of LEVELS) {
      const points = pathsOf(level)
      expect(points.length).toBeGreaterThan(100)
      const far = Math.max(...points.filter((_, i) => i % 3 === 0).map(Math.abs))
      expect(far).toBeLessThan(BOARD_X + 1.8) // a gate can stand a little outside the board
    }
  })
})

describe('the end of a path', () => {
  it('of a long path does not run toward the player, so the door hides no ghosts of its own', () => {
    for (const track of LEVELS.flatMap((level) => campaign(level, 1).tracks)) {
      track.at(track.length)
      expect(track.tz < 0.46 || track.length < 20).toBe(true)
    }
  })
})

describe('the camera', () => {
  const screens = [
    { name: 'an unfolded phone', w: 951, h: 669 },
    { name: 'a phone', w: 375, h: 700 },
    { name: 'a phone on its side', w: 760, h: 340 },
  ]
  for (const { name, w, h } of screens) {
    it(`shows each path of each level on ${name}`, () => {
      const camera = new Camera()
      const hidden: string[] = []
      for (const level of LEVELS) {
        const points = pathsOf(level)
        camera.fit(w, h, FREE, points, true)
        for (let i = 0; i < points.length; i += 3) {
          camera.project(points[i] ?? 0, points[i + 1] ?? 0, points[i + 2] ?? 0)
          const inside =
            camera.sx > FREE.side - 1 &&
            camera.sx < w - FREE.side + 1 &&
            camera.sy > FREE.top - 1 &&
            camera.sy < h - FREE.bottom + 1
          const underBell =
            Math.hypot(camera.sx - w + FREE.bellX, camera.sy - h + FREE.bellY) < FREE.bellR - 1
          if (!inside || underBell) {
            hidden.push(`level ${level + 1}: ${camera.sx.toFixed(0)}, ${camera.sy.toFixed(0)}`)
          }
        }
      }
      expect(hidden).toEqual([])
    })
  }

  it('never shows the dark above the far wall on a tall screen', () => {
    const camera = new Camera()
    for (const [w, h] of [
      [375, 812],
      [430, 932],
      [768, 1024],
    ] as const) {
      for (const level of LEVELS) {
        camera.fit(w, h, FREE, pathsOf(level), true)
        camera.place(0)
        camera.project(-WALL_X, 5, 0)
        expect(camera.sy, `level ${level + 1} at ${w}x${h}`).toBeLessThanOrEqual(1)
      }
    }
  })

  it('finds the same place during a camera punch', () => {
    const calm = new Camera()
    const punched = new Camera()
    punched.zoom = 0.94
    const points = pathsOf(0)
    calm.fit(951, 669, FREE, points, true)
    punched.fit(951, 669, FREE, points, true)
    punched.zoom = 1
    punched.place(0)
    calm.place(0)
    calm.project(1, 0, 1)
    punched.project(1, 0, 1)
    expect(punched.sx).toBeCloseTo(calm.sx, 3)
    expect(punched.sy).toBeCloseTo(calm.sy, 3)
  })
})

describe('the flames of a model', () => {
  /** Triangles as [x, y] of the lowest corner, the kind of the material and the bone. */
  const shape = (...parts: [x: number, y: number, kind: number, bone: number][]) => {
    const position: number[] = []
    const rig: number[] = []
    const kinds: number[] = []
    for (const [x, y, kind, bone] of parts) {
      position.push(x, y, 0, x + 0.1, y + 0.2, 0, x - 0.1, y + 0.2, 0)
      for (let i = 0; i < 3; i++) {
        rig.push(0, bone, 0, 0)
        kinds.push(kind, 0, 0, 0)
      }
    }
    return {
      index: new BufferAttribute(
        new Uint16Array(position.length / 3).map((_, i) => i),
        1,
      ),
      attributes: {
        position: new BufferAttribute(new Float32Array(position), 3),
        aRig: new BufferAttribute(new Float32Array(rig), 4),
        aKind: new BufferAttribute(new Float32Array(kinds), 4),
      },
    }
  }

  it('are apart when their solids do not touch, and the rest stays solid', () => {
    const { flames, solid } = findFlames(shape([0, 1, 3, 4], [2, 1, 3, 4], [5, 0, 1, 0]))
    expect(flames).toHaveLength(2)
    expect(flames[0]?.tip[1]).toBeGreaterThan(flames[0]?.base[1] ?? 9)
    expect(solid).toEqual([6, 7, 8])
  })

  it('join when their corners have the same place', () => {
    expect(findFlames(shape([0, 1, 3, 4], [0, 1, 3, 4])).flames).toHaveLength(1)
  })
})
