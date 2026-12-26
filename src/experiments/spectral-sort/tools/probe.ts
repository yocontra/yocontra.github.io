/** Plays all levels with three bots and prints the wins in each room. Run: bun tools/probe.ts [runs for each level] */
import { campaign, LEVELS, PER_ROOM } from '../config/levels.ts'
import { Bot } from '../simulation/bot.ts'
import { PLAYING, Sim, STEP, WON } from '../simulation/sim.ts'

// Seconds between shots, aim error, and the part of the targets that the player sees.
const PLAYERS = [
  { name: 'expert', pace: 0.6, error: 0.01, sight: 1 },
  { name: 'normal', pace: 0.95, error: 0.035, sight: 0.22 },
  { name: 'new player', pace: 1.4, error: 0.06, sight: 0.1 },
] as const
const LIMIT = 420
const runs = Number(Bun.argv[2] ?? 3)

for (const { name, pace, error, sight } of PLAYERS) {
  const wins: number[] = []
  let seconds = 0
  for (let level = 0; level < LEVELS; level++) {
    for (let k = 0; k < runs; k++) {
      const spec = campaign(level, 1)
      spec.seed += k * 101
      const sim = new Sim(spec)
      const bot = new Bot(sim, pace, error, k + 3, sight)
      while (sim.state === PLAYING && sim.time < LIMIT) {
        bot.step(STEP)
        sim.events.clear()
      }
      const room = Math.floor(level / PER_ROOM)
      wins[room] = (wins[room] ?? 0) + (sim.state === WON ? 1 : 0)
      seconds += sim.time
    }
  }
  console.log(
    `${name}: ${wins.join(' ')} of ${runs * PER_ROOM}, ${(seconds / LEVELS / runs).toFixed(0)} s for a level`,
  )
}
