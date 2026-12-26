// The title: ghosts walk past the player and into the light behind the door. Nobody shoots.
import { Level, type Sim } from '../simulation/sim.ts'
import { Track } from '../simulation/track.ts'

/** To the right of the player and toward the player, from behind the camera to the door. */
const WAY: readonly (readonly [number, number])[] = [
  [6.6, 9],
  [5.4, 6.4],
  [2.6, 4.4],
  [-0.9, 3.4],
  [-2.5, 1.7],
  [-1.6, 0],
  [0.6, -1.0],
  [1.3, -2.6],
  [0.7, -4.4],
  [0.2, -5.6],
]
const SPACE = 1.02
const PACE = 0.62
const FADE = 0.7

export function parade(tall: boolean): Level {
  const lv = new Level()
  lv.tracks = [new Track(WAY.flatMap(([x, z]) => (tall ? [z, 0, -x, 0] : [x, 0, z, 0])))]
  lv.lanternX = lv.lanternZ = 40 // nobody needs it here
  lv.colors = 5
  lv.total = 0
  lv.veiled = lv.chained = lv.wild = lv.power = 0
  return lv
}

/** Moves the parade. The first ghost goes into the light, and a new one joins at the end. */
export function walk(sim: Sim, dt: number): void {
  const line = sim.lines[0]
  if (!line) {
    return
  }
  const end = line.track.length + 0.1
  for (let i = 0; line.count * SPACE < end; i++) {
    const g = line.make((i * 2 + (i % 3)) % 5, 0, 0)
    g.d = end - (i + 1) * SPACE
    line.insert(i, g)
  }
  for (const g of line.ghosts) {
    g.d += dt * PACE
    g.size = Math.max(0.01, Math.min(1, (end - g.d) / FADE))
  }
  const first = line.ghosts[0]
  if (first && first.d >= end - 0.02) {
    const last = line.ghosts.at(-1)
    const next = line.make((first.color + 2 + (first.id % 2)) % 5, 0, 0)
    next.d = (last?.d ?? 0) - SPACE
    line.remove(0)
    line.insert(line.count, next)
  }
}
