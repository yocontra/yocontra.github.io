import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import { MathUtils, Vector3 } from 'three'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  moonPose,
  SKY_CENTRE_Y,
  SKY_RADIUS,
  titlePose,
  titleYaw,
} from '../src/experiments/spirit-siege/scene/cameraPose.ts'
import { getHouseDoorRotY } from '../src/experiments/spirit-siege/simulation/paths.ts'

const UP = new Vector3(0, 1, 0)

describe('the title sky', () => {
  for (const map of STORY_MAPS) {
    const house = { ...map, doorYaw: getHouseDoorRotY(map) }
    const { moon, domeYaw } = moonPose(house)

    it(`hangs the moon in the title shot of estate ${map.level}`, () => {
      // Degrees from the middle of the picture to its edge, on each screen shape.
      for (const [width, height, edge] of [
        [390, 844, 16],
        [800, 360, 40],
        [1280, 720, 34],
      ] as const) {
        const pose = titlePose(0, { width, height }, house, 46)
        const eye = new Vector3(...pose.position)
        const ahead = new Vector3(...pose.target).sub(eye)
        const toMoon = new Vector3(...moon).sub(eye)
        const up = MathUtils.radToDeg(Math.atan2(toMoon.y, Math.hypot(toMoon.x, toMoon.z)))
        const right = MathUtils.radToDeg(
          Math.atan2(
            ahead.x * toMoon.z - ahead.z * toMoon.x,
            ahead.x * toMoon.x + ahead.z * toMoon.z,
          ),
        )
        expect(right).toBeGreaterThan(4)
        expect(right).toBeLessThan(edge - 3)
        expect(up).toBeGreaterThan(3)
        expect(up).toBeLessThan(10)
      }
    })

    it(`keeps the bright clouds behind the moon on estate ${map.level}`, () => {
      const yaw = titleYaw(house)
      const eye = new Vector3(Math.sin(yaw) * 21, 5.5, Math.cos(yaw) * 21).add(
        new Vector3(...map.housePos),
      )
      // The bright spot of the picture: column 0.832, 9 degrees up.
      const [u, el] = [0.832 * Math.PI * 2, MathUtils.degToRad(9)]
      const spot = new Vector3(
        -Math.cos(u) * Math.cos(el),
        Math.sin(el),
        Math.sin(u) * Math.cos(el),
      )
        .multiplyScalar(SKY_RADIUS)
        .applyAxisAngle(UP, domeYaw)
        .setY(Math.sin(el) * SKY_RADIUS + SKY_CENTRE_Y)
      const apart = spot.sub(eye).angleTo(new Vector3(...moon).sub(eye))
      expect(MathUtils.radToDeg(apart)).toBeLessThan(5)
    })
  }

  it('has a picture for every estate theme', () => {
    for (const name of [...new Set(STORY_MAPS.map((m) => m.biome)), 'moon']) {
      expect(existsSync(`public/experiments/spirit-siege/sky/${name}.webp`)).toBe(true)
    }
  })
})
