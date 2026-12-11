import {
  type AppBase,
  Color,
  type Entity,
  LIGHTFALLOFF_INVERSESQUARED,
  LIGHTFALLOFF_LINEAR,
  type StandardMaterial,
} from 'playcanvas'
import { WALL_T } from '../ffa/sim/building-rules.ts'
import { TOWN } from '../ffa/sim/layout.ts'
import type { GameApplication } from './application.ts'
import { addLight, destroyAll } from './pc-utils.ts'

const FULL_NIGHT_INTENSITY = 0.5
const ROOM_DAYLIGHT_INTENSITY = 1.6
const SALOON_DAYLIGHT_INTENSITY = 1.15
const SALOON_LANTERN_INTENSITY = 1.2
const HIERARCHY_EVENTS = ['remove', 'removehierarchy', 'insert', 'inserthierarchy'] as const
interface Fixtures {
  lamps: Entity[]
  rooms: Entity[]
  saloonLamps: Entity[]
  saloonWindows: Entity[]
  visibility: () => void
}
function roomLights(root: Entity, app: AppBase): Entity[] {
  return TOWN.buildings
    .filter((b) => b.hollow && b.windows?.length)
    .flatMap((b) => {
      const upper = b.upperFloor?.[0]?.y
      const spans: readonly (readonly [number, number])[] =
        upper === undefined
          ? [[0, b.height]]
          : [
              [0, upper],
              [upper, b.height],
            ]
      const acrossX = b.w > b.d
      const length = Math.max(b.w, b.d)
      const width = Math.min(b.w, b.d)
      const offsets = length >= 16 ? [length / 3, (length * 2) / 3] : [length / 2]
      return spans.flatMap(([floor, ceiling]) =>
        offsets.map((along) =>
          addLight(
            root,
            `frontier-room-bounce:${b.id}`,
            {
              app,
              type: 'spot',
              color: new Color(1, 0.88, 0.72),
              falloffMode: LIGHTFALLOFF_LINEAR,
              range: Math.min(width / 2, along, length - along) - WALL_T / 2,
              innerConeAngle: 52,
              outerConeAngle: 77,
              intensity: 0,
              enabled: false,
            },
            [
              b.x + (acrossX ? along : width / 2),
              Math.min(floor + 3.8, ceiling - 0.25),
              b.z + (acrossX ? width / 2 : along),
            ],
          ),
        ),
      )
    })
}
function saloonWindowLights(root: Entity, app: AppBase): Entity[] {
  const saloon = TOWN.buildings.find((b) => b.id === 'saloon')
  if (!saloon) {
    return []
  }
  return (saloon.windows ?? [])
    .filter((w) => w.side === 's' && w.floor === 0)
    .map((w) => {
      const light = addLight(
        root,
        `frontier-saloon-window-light:${w.id}`,
        {
          app,
          type: 'spot',
          color: new Color(1, 0.91, 0.77),
          falloffMode: LIGHTFALLOFF_LINEAR,
          range: 5.4,
          innerConeAngle: 22,
          outerConeAngle: 37,
          intensity: 0,
          enabled: false,
        },
        [saloon.x + w.at, w.top - 0.3, saloon.z + saloon.d - 0.36],
      )
      light.setEulerAngles(42, 0, 0)
      return light
    })
}
/** Owns the town's lanterns and indirect daylight. */
export class FrontierLamps {
  private readonly roots = new Map<Entity, Fixtures>()
  private disposed = false as boolean
  private lanterns = 0
  private readonly game: GameApplication
  constructor(game: GameApplication) {
    this.game = game
  }
  attach(root: Entity): void {
    if (this.disposed || this.roots.has(root)) {
      return
    }
    const lamps: Entity[] = []
    const saloonLamps: Entity[] = []
    for (const { entity } of root.findComponents('render')) {
      const saloon = entity.name.startsWith('frontier-saloon-lamp-glass-')
      if (!(saloon || entity.name === 'frontier-lantern-glass')) {
        continue
      }
      const light = addLight(entity, 'frontier-lantern-light', {
        app: this.game.app,
        type: 'omni',
        color: new Color(1, 0.66, 0.34),
        falloffMode: LIGHTFALLOFF_INVERSESQUARED,
        range: saloon ? 6.2 : 9,
        intensity: 0,
        enabled: false,
      })
      ;(saloon ? saloonLamps : lamps).push(light)
    }
    const rooms = root.name === 'town' ? roomLights(root, this.game.app) : []
    const saloonWindows = root.name === 'town' ? saloonWindowLights(root, this.game.app) : []
    if (lamps.length === 0 && rooms.length === 0 && saloonLamps.length === 0) {
      return
    }
    const fixtures: Fixtures = {
      lamps,
      rooms,
      saloonLamps,
      saloonWindows,
      visibility: () => this.apply(root, fixtures),
    }
    this.roots.set(root, fixtures)
    for (const event of HIERARCHY_EVENTS) {
      root.on(event, fixtures.visibility)
    }
    fixtures.visibility()
  }
  private apply(root: Entity, { lamps, rooms, saloonLamps, saloonWindows }: Fixtures): void {
    const attached = root === this.game.app.root || root.isDescendantOf(this.game.app.root)
    for (const [group, intensity] of [
      [lamps, this.lanterns * FULL_NIGHT_INTENSITY],
      [rooms, (1 - this.lanterns) * ROOM_DAYLIGHT_INTENSITY],
      [saloonLamps, this.lanterns * SALOON_LANTERN_INTENSITY],
      [saloonWindows, (1 - this.lanterns) * SALOON_DAYLIGHT_INTENSITY],
    ] as const) {
      for (const fixture of group) {
        if (fixture.light) {
          fixture.light.intensity = intensity
          fixture.light.enabled = attached && intensity > 0
        }
      }
    }
  }
  time(value: number): void {
    if (this.disposed || this.lanterns === value) {
      return
    }
    this.lanterns = value
    for (const fixtures of this.roots.values()) {
      fixtures.visibility()
    }
  }
  release(root: Entity): void {
    const f = this.roots.get(root)
    if (!f) {
      return
    }
    for (const event of HIERARCHY_EVENTS) {
      root.off(event, f.visibility)
    }
    destroyAll([...f.lamps, ...f.rooms, ...f.saloonLamps, ...f.saloonWindows])
    this.roots.delete(root)
  }
  destroy(): void {
    this.disposed = true
    for (const root of this.roots.keys()) {
      this.release(root)
    }
  }
}
/** The interior glass has a warm flame tint with no separate emissive texture. */
export function ownLampGlass(material: StandardMaterial, node: Entity, intensity: number): void {
  if (node.name.startsWith('frontier-saloon-lamp-glass-')) {
    material.emissive.set(0.33, 0.16, 0.05)
  }
  material.emissiveIntensity = intensity
  material.update()
}
