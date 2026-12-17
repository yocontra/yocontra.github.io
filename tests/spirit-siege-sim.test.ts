import { describe, expect, it } from 'bun:test'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import {
  buildTowerInSim,
  castSpeedBoostInSim,
  upgradeTowerInSim,
} from '../src/experiments/spirit-siege/simulation/actions.ts'
import { createInitialSimulationState } from '../src/experiments/spirit-siege/simulation/engine.ts'
import { buildMapTileLayout } from '../src/experiments/spirit-siege/simulation/paths.ts'
import { stepFixedSimulation } from '../src/experiments/spirit-siege/simulation/step.ts'
import type { SimContext } from '../src/experiments/spirit-siege/simulation/types.ts'
import {
  castShockBellInSim,
  startNextWaveInSim,
} from '../src/experiments/spirit-siege/simulation/waveStep.ts'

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
})
