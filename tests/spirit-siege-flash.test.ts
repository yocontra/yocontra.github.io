import { expect, it } from 'bun:test'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  createCombatFlash,
  createFlashGate,
  lightEdge,
  stepLight,
  strikeLight,
  strikeManor,
} from '../src/experiments/spirit-siege/scene/flash.ts'
import {
  createDoorState,
  doorFlare,
  stepDoor,
} from '../src/experiments/spirit-siege/scene/world/manorDoor.ts'
import {
  applyPerkInSim,
  buildTowerInSim,
  castSpeedBoostInSim,
} from '../src/experiments/spirit-siege/simulation/actions.ts'
import type { SimRunEnv } from '../src/experiments/spirit-siege/simulation/combatStep.ts'
import { createInitialSimulationState } from '../src/experiments/spirit-siege/simulation/engine.ts'
import { buildMapTileLayout } from '../src/experiments/spirit-siege/simulation/paths.ts'
import { stepFixedSimulation } from '../src/experiments/spirit-siege/simulation/step.ts'
import type { SimContext, SimEvent } from '../src/experiments/spirit-siege/simulation/types.ts'
import {
  castShockBellInSim,
  startNextWaveInSim,
} from '../src/experiments/spirit-siege/simulation/waveStep.ts'

const TOWERS = ['fire', 'ice', 'zap', 'sun', 'sniper', 'alch'] as const

/** Finds each rise of more than `step` after a fall of more than it: the start of a flash. */
function flashes(step: number) {
  let [low, high, rising] = [0, 0, false]
  return (level: number) => {
    if (rising) {
      high = Math.max(high, level)
      if (level < high - step) {
        rising = false
        low = level
      }
      return false
    }
    low = Math.min(low, level)
    if (level > low + step) {
      rising = true
      high = level
      return true
    }
    return false
  }
}

const mostInASecond = (ticks: number[]) =>
  Math.max(0, ...ticks.map((from) => ticks.filter((t) => t >= from && t - from < 60).length))

/** A late round with 36 towers of every type at full wave speed. */
function lateRound(level: number, speedMult: 1 | 2 | 3) {
  const mapDef = STORY_MAPS[level - 1]
  if (!mapDef) {
    throw new Error(`No estate ${level}`)
  }
  const sim = createInitialSimulationState(1_000_000, 20, true, 4242)
  const ctx: SimContext = {
    mapDef,
    dailyTwist: 'none',
    difficulty: 'normal',
    isDailyMode: false,
    assistOn: false,
    homeUpgrades: { porch_lamps: 0, sturdy_roof: 0, bright_windows: 0, lucky_bells: 0 },
    centuryCrownUnlocked: false,
    selectedPadId: null,
    selectedTowerId: null,
    activePowerMode: 'none',
  }
  const env: SimRunEnv = { sim, ctx, events: [] }
  const layout = buildMapTileLayout(mapDef)
  const pads = layout.openTiles.filter((_, i) => i % 3 === 0).slice(0, 36)
  for (const [i, pad] of pads.entries()) {
    buildTowerInSim(env, layout, pad.id, TOWERS[i % 6] ?? 'fire')
  }
  sim.wave = 24
  sim.speedMult = speedMult
  return env
}

/** One tick with ghosts at the door, and Shock and Boost as often as they can be used. */
function stepRound(env: SimRunEnv) {
  const { sim, ctx } = env
  env.events = []
  sim.houseHealth = sim.maxHouseHealth
  if (!sim.waveActive) {
    startNextWaveInSim(env)
  }
  castShockBellInSim(env, ctx.mapDef.housePos[0], ctx.mapDef.housePos[2])
  castSpeedBoostInSim(env)
  const events = [...env.events, ...stepFixedSimulation(sim, ctx, 1 / 60)]
  if (events.some((ev) => ev.type === 'perk_draft')) {
    applyPerkInSim(env, 'house_repair')
  }
  return events
}

/** The lights as the scene drives them. */
function createLights() {
  const [light, gate, door] = [createCombatFlash(), createFlashGate(), createDoorState()]
  const take = (ev: SimEvent, now: number) => {
    if (ev.type === 'light_flash' && (ev.args[4] ?? 14) > 0) {
      const [x, y, z, color, strength = 14] = ev.args
      strikeLight(light, gate, now, [x, y, z, color, strength])
    } else if (ev.type === 'screen_flash') {
      lightEdge(gate, now, ev.kind)
    } else if (ev.type === 'house_hit') {
      strikeManor(gate, now)
    }
  }
  return {
    light,
    /** The levels of the combat light, the screen edge and the manor after a tick's events. */
    step(events: SimEvent[], now: number) {
      for (const ev of events) {
        take(ev, now)
      }
      const breached = events.some((ev) => ev.type === 'house_hit')
      stepLight(light, 1 / 60)
      stepDoor(door, 1 / 60, { near: 0, breached, mayFlare: gate.breachFlares, ajar: 0 })
      return [light.intensity, Number(now < gate.edgeUntil), doorFlare(door)]
    },
  }
}

/**
 * The most flashes in any second of a minute: of the combat light, of the screen edge, of the
 * manor, of all three together, and of the combat light at each spot on the ground.
 */
function worstSecond(level: number, speedMult: 1 | 2 | 3) {
  const env = lateRound(level, speedMult)
  const lights = createLights()
  const spots = Array.from({ length: 187 }, (_, i) => ({
    x: (i % 17) * 2 - 16,
    z: Math.floor(i / 17) * 2 - 10,
    starts: flashes(0.35),
    ticks: [] as number[],
  }))
  const channels = [0.7, 0.1, 0.1].map((step) => ({
    starts: flashes(step),
    ticks: [] as number[],
  }))
  for (let tick = 0; tick < 3600; tick++) {
    const levels = lights.step(stepRound(env), tick / 60)
    for (const [i, channel] of channels.entries()) {
      if (channel.starts(levels[i] ?? 0)) {
        channel.ticks.push(tick)
      }
    }
    const { x, y, z, intensity } = lights.light
    for (const spot of spots) {
      const d2 = (spot.x - x) ** 2 + y ** 2 + (spot.z - z) ** 2
      if (spot.starts((intensity / d2) * Math.max(0, 1 - (d2 / 196) ** 2) ** 2)) {
        spot.ticks.push(tick)
      }
    }
  }
  if (channels.some(({ ticks }) => ticks.length === 0)) {
    throw new Error(`Estate ${level} never flashed`)
  }
  // What rises within three ticks is one flash to the eye.
  const all: number[] = []
  for (const tick of channels.flatMap(({ ticks }) => ticks).sort((a, b) => a - b)) {
    if (tick - (all.at(-1) ?? -10) > 3) {
      all.push(tick)
    }
  }
  return [...channels.map(({ ticks }) => ticks), all, ...spots.map(({ ticks }) => ticks)].map(
    mostInASecond,
  )
}

/** Players who are sensitive to flashing: never more than three flashes in any second. */
for (const level of [1, 9, 24]) {
  it(`36 towers on estate ${level} never flash more than three times in a second`, () => {
    for (const speed of [1, 2, 3] as const) {
      expect(Math.max(...worstSecond(level, speed))).toBeLessThanOrEqual(3)
    }
  })
}

it('a single shot flashes at full strength', () => {
  const [light, gate] = [createCombatFlash(), createFlashGate()]
  for (const now of [5, 5.75]) {
    strikeLight(light, gate, now, [now, 2, 3, '#ffffff', 26])
    expect([light.x, light.intensity]).toEqual([now, 26 * 0.32])
    for (let i = 0; i < 45; i++) {
      stepLight(light, 1 / 60)
    }
    expect(light.intensity).toBe(0)
  }
})
