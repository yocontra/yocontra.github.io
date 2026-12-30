import { describe, expect, it } from 'bun:test'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import { CONTINUE_GRACE_SEC } from '../src/experiments/spirit-siege/config/rules.ts'
import {
  buildTowerInSim,
  castSpeedBoostInSim,
  continueRunInSim,
  enterEndlessModeInSim,
  upgradeTowerInSim,
} from '../src/experiments/spirit-siege/simulation/actions.ts'
import {
  pushCombatCalloutInSim,
  triggerElementalComboInSim,
} from '../src/experiments/spirit-siege/simulation/combatStep.ts'
import { createInitialSimulationState } from '../src/experiments/spirit-siege/simulation/engine.ts'
import { buildMapTileLayout } from '../src/experiments/spirit-siege/simulation/paths.ts'
import { stepFixedSimulation } from '../src/experiments/spirit-siege/simulation/step.ts'
import type { SimContext, SimEvent } from '../src/experiments/spirit-siege/simulation/types.ts'
import {
  castShockBellInSim,
  startNextWaveInSim,
} from '../src/experiments/spirit-siege/simulation/waveStep.ts'
import { createGhostInstance } from '../src/experiments/spirit-siege/simulation/waves.ts'
import type { GhostInstance } from '../src/experiments/spirit-siege/types.ts'

describe('spirit-siege headless deterministic simulation', () => {
  it('runs deterministic headless combat replays across waves, upgrades, and powers', () => {
    const mapDef = STORY_MAPS[0]
    if (!mapDef) {
      throw new Error('Expected at least one Spirit Siege story map')
    }
    const tileLayout = buildMapTileLayout(mapDef)
    const runReplay = () => {
      const sim = createInitialSimulationState(400, 20, false, 4242)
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
      const events: string[] = []
      const [padA, padB] = [tileLayout.openTiles[0]?.id, tileLayout.openTiles[1]?.id]
      if (!(padA && padB)) {
        throw new Error('Expected at least two open tiles')
      }
      expect(buildTowerInSim({ sim, ctx, events: [] }, tileLayout, padA, 'fire')).toBe(true)
      expect(buildTowerInSim({ sim, ctx, events: [] }, tileLayout, padB, 'ice')).toBe(true)
      const firstTower = sim.towers[0]
      if (!firstTower) {
        throw new Error('Expected placed fire tower')
      }
      expect(upgradeTowerInSim({ sim, ctx, events: [] }, firstTower.id)).toBe(true)
      startNextWaveInSim({ sim, ctx, events: [] })
      castSpeedBoostInSim({ sim, ctx, events: [] })
      for (let tick = 0; tick < 60 * 14; tick++) {
        if (tick === 240 && sim.ghosts[0]) {
          castShockBellInSim({ sim, ctx, events: [] }, sim.ghosts[0].x, sim.ghosts[0].z)
        }
        for (const ev of stepFixedSimulation(sim, ctx, 1 / 60)) {
          if (ev.type === 'stage_win' || ev.type === 'stage_lose' || ev.type === 'perk_draft') {
            events.push(ev.type)
          }
        }
      }
      return {
        coins: Math.floor(sim.coins),
        hp: sim.houseHealth,
        wave: sim.wave,
        stopped: sim.totalGhostsStopped,
        rngState: sim.rngState,
        elapsed: sim.elapsedSimTime,
        events,
      }
    }
    const runA = runReplay()
    const runB = runReplay()
    expect(runA).toEqual(runB)
    expect(runA.stopped).toBeGreaterThan(0)
    expect(runA.coins).toBeGreaterThan(0)
  })

  const loseRun = (changes: Partial<SimContext> = {}) => {
    const mapDef = STORY_MAPS[0]
    if (!mapDef) {
      throw new Error('Expected at least one Spirit Siege story map')
    }
    const sim = createInitialSimulationState(400, 5, false, 4242)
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
      ...changes,
    }
    const playToLoss = () => {
      for (let tick = 0; tick < 60 * 240 && !sim.stageEnded; tick++) {
        if (!sim.waveActive) {
          startNextWaveInSim({ sim, ctx, events: [] })
        }
        stepFixedSimulation(sim, ctx, 1 / 60)
      }
      if (!sim.stageEnded || sim.houseHealth > 0) {
        throw new Error('Expected the run to be lost')
      }
    }
    playToLoss()
    return { sim, ctx, env: { sim, ctx, events: [] }, playToLoss }
  }

  it('continues a lost campaign run once, with the ghosts back at their gates', () => {
    const { sim, ctx, env, playToLoss } = loseRun()
    const before = {
      coins: sim.coins,
      wave: sim.wave,
      ghosts: sim.ghosts.map((g) => [g.id, g.hp]),
      stopped: sim.totalGhostsStopped,
    }
    expect(before.ghosts.length).toBeGreaterThan(0)

    expect(continueRunInSim(env)).toBe(true)
    expect(sim.stageEnded).toBe(false)
    expect(sim.houseHealth).toBe(2)
    const starts = sim.ghosts.map((g) => ctx.mapDef.paths[g.pathIndex]?.[0])
    const atStart = () => sim.ghosts.map((g) => [g.x, g.z])
    expect(atStart()).toEqual(starts.map((p) => [p?.[0] ?? Number.NaN, p?.[1] ?? Number.NaN]))
    expect({
      coins: sim.coins,
      wave: sim.wave,
      ghosts: sim.ghosts.map((g) => [g.id, g.hp]),
      stopped: sim.totalGhostsStopped,
    }).toEqual(before)

    // Nothing moves in the grace time, then the round goes on.
    const held = atStart()
    for (let tick = 0; tick < 60 * CONTINUE_GRACE_SEC - 1; tick++) {
      stepFixedSimulation(sim, ctx, 1 / 60)
    }
    expect(atStart()).toEqual(held)
    for (let tick = 0; tick < 30; tick++) {
      stepFixedSimulation(sim, ctx, 1 / 60)
    }
    expect(atStart()).not.toEqual(held)

    playToLoss()
    expect(continueRunInSim(env)).toBe(false)
    expect(sim.stageEnded).toBe(true)
  })

  it('never continues a Daily or Endless run', () => {
    expect(continueRunInSim(loseRun({ isDailyMode: true }).env)).toBe(false)
    const endless = loseRun()
    enterEndlessModeInSim(endless.env)
    endless.sim.stageEnded = true
    expect(continueRunInSim(endless.env)).toBe(false)
  })

  it('a ghost pays for each combo once, however often it is hit', () => {
    const [mapDef] = STORY_MAPS
    if (!mapDef) {
      throw new Error('Expected at least one Spirit Siege story map')
    }
    const sim = createInitialSimulationState(0, 20, false, 4242)
    const ghost = (id: number) => {
      const spawn = { id, type: 'fast', pathIndex: 0, mapDef, wave: 1 } as const
      const g = createGhostInstance({
        ...spawn,
        difficulty: 'normal',
        dailyTwist: 'none',
        assistOn: false,
      })
      return Object.assign(g, { reward: 4 })
    }
    const events: SimEvent[] = []
    const hit = (g: GhostInstance, discover: string) =>
      triggerElementalComboInSim(sim, events, {
        ghost: g,
        kind: 'ice',
        discover,
        color: '#ffffff',
        x: 0,
        z: 0,
        intensity: 42,
        shake: 0.36,
        audioKind: 'ice_break_combo',
      })
    const [first, second] = [ghost(1), ghost(2)]
    for (let i = 0; i < 100; i++) {
      hit(first, 'Ice Break')
      hit(first, 'Shock Chain')
    }
    // Shock Chain is the second hit in a row, and Ice Break pays on its next one.
    expect(sim.coins).toBe(2 + 3)
    const scores = events.flatMap((ev) => (ev.type === 'score_delta' ? [ev.delta] : []))
    expect(scores).toEqual([100, 150])
    // Every hit still counts for the goals and the records.
    expect(sim.totalCombosTriggered).toBe(200)
    expect(events.filter((ev) => ev.type === 'goal_progress')).toHaveLength(200)
    // The next ghost pays again, never more than it is worth.
    hit(second, 'Ice Break')
    expect(sim.coins).toBe(2 + 3 + 4)
  })
})

describe('spirit-siege badges', () => {
  it('shows one badge at a place, and words before a sign', () => {
    const sim = createInitialSimulationState(100, 20, false, 1)
    const push = (text: string, x: number, kind: 'armor' | 'shock' | 'shatter' | 'boss') =>
      pushCombatCalloutInSim(sim, [], [text, '#fde047', x, 2, 0, kind])
    const shown = () => sim.callouts.map((c) => `${c.kind} ${c.text}`)
    push('', 0, 'armor')
    push('', 1, 'shock')
    expect(shown()).toEqual(['shock '])
    push('x4 +4', 2, 'shatter')
    push('x5 +5', 1, 'shock')
    push('', 0, 'armor')
    expect(shown()).toEqual(['shock x5 +5'])
    push('BOSS', 1, 'boss')
    push('', 9, 'armor')
    expect(shown()).toEqual(['shock x5 +5', 'boss BOSS', 'armor '])
  })
})
