import { afterEach, describe, expect, it } from 'bun:test'
import {
  type GameHostBridge,
  resetHostBridgeForTests,
  setHostBridge,
} from '../src/experiments/shared/host/bridge.ts'
import { STORY_MAPS } from '../src/experiments/spirit-siege/config/maps.ts'
import { getDailyChallengeInfo } from '../src/experiments/spirit-siege/config/progression.ts'
import {
  getConfig,
  STORY_CAMPAIGN_ROUNDS,
  TOTAL_STORY_LEVELS,
} from '../src/experiments/spirit-siege/config/rules.ts'
import { getWaveDefForRound } from '../src/experiments/spirit-siege/config/waves.ts'
import {
  getOnboardingStepRibbon,
  resolveOnboardingPointer,
  resolveOnboardingStep,
} from '../src/experiments/spirit-siege/platform/onboarding.ts'
import { spiritSiegeSaveStore } from '../src/experiments/spirit-siege/platform/save.ts'
import {
  canTowerSeeCloaked,
  evaluateGhostDamage,
  getEffectiveTowerStats,
  selectTowerTarget,
} from '../src/experiments/spirit-siege/simulation/combat.ts'
import {
  computeKillCoins,
  computeStageWinReward,
  getInitialRunResources,
  getTowerBuildCost,
  getTowerSellRefund,
  getTowerUpgradeCost,
} from '../src/experiments/spirit-siege/simulation/economy.ts'
import {
  buildMapTileLayout,
  getHouseDoorRotY,
  pickRecommendedOpenTile,
  TILE_SIZE,
} from '../src/experiments/spirit-siege/simulation/paths.ts'
import { getTerrainHeightAt } from '../src/experiments/spirit-siege/simulation/terrain.ts'
import {
  advanceGhostAlongPath,
  buildWaveSpawnQueue,
  createGhostInstance,
} from '../src/experiments/spirit-siege/simulation/waves.ts'
import type { HudSnapshot, PlacedTower } from '../src/experiments/spirit-siege/types.ts'

const noop = (): undefined => undefined
const noopUnsub = (): (() => undefined) => noop

function createMemoryHostBridge(): { bridge: GameHostBridge; store: Map<string, string> } {
  const store = new Map<string, string>()
  const bridge: GameHostBridge = {
    kind: 'native',
    storage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value)
      },
      removeItem: (key) => {
        store.delete(key)
      },
    },
    haptics: { impact: noop, notification: noop, selection: noop, vibrate: noop },
    lifecycle: { getState: () => 'active', subscribe: noopUnsub },
    viewport: {
      getSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
      subscribe: noopUnsub,
    },
    auth: {
      getAccessToken: () => Promise.resolve(null),
      signIn: () => Promise.resolve(),
    },
    share: () => Promise.resolve(),
    openExternal: noop,
    reportError: noop,
    notifyFirstFrame: noop,
    postEvent: noop,
    request: () => Promise.reject(new Error('not implemented in test mock')),
  }
  return { bridge, store }
}

function makeTower(overrides: Partial<PlacedTower> = {}): PlacedTower {
  return {
    id: 'tower-1',
    padId: 'tile:0:0',
    type: 'fire',
    level: 1,
    branch: 'none',
    targetRule: 'first',
    position: [0, 0, 0],
    totalSpent: 100,
    pops: 0,
    cooldown: 0,
    recoil: 0,
    aimYaw: 0,
    ...overrides,
  }
}

type StoryMap = (typeof STORY_MAPS)[number]

/** Interior road tiles crossed by two perpendicular segments with no overpass declared there. */
function findUnbridgedCrossings(map: StoryMap): string[] {
  const axesAt = new Map<string, Set<string>>()
  for (const path of map.paths) {
    path.slice(1).forEach((b, i) => {
      const a = path[i] ?? b
      const axis = a[0] === b[0] ? 'ns' : 'ew'
      const steps = (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) / TILE_SIZE
      const [dx, dz] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
      for (let s = 1; s < steps; s++) {
        const key = `${a[0] + dx * s * TILE_SIZE},${a[1] + dz * s * TILE_SIZE}`
        axesAt.set(key, (axesAt.get(key) ?? new Set()).add(axis))
      }
    })
  }
  const bridged = new Set((map.overpasses ?? []).map((ov) => `${ov.x},${ov.z}`))
  return [...axesAt]
    .filter(([key, axes]) => axes.size === 2 && !bridged.has(key))
    .map(([key]) => `L${map.level}@${key}`)
}

/** Distance from each overpass crossing to the ends of its upper segment (ramp room). */
function overpassRampRooms(map: StoryMap): number[] {
  return (map.overpasses ?? []).map((ov) => {
    const path = map.paths[ov.upperPathIndex] ?? []
    const origin: [number, number] = [0, 0]
    const [a, b] = [path[ov.upperSegmentIndex] ?? origin, path[ov.upperSegmentIndex + 1] ?? origin]
    const [p, q, at] = ov.axis === 'ns' ? [a[1], b[1], ov.z] : [a[0], b[0], ov.x]
    return Math.min(at - Math.min(p, q), Math.max(p, q) - at)
  })
}

afterEach(() => {
  resetHostBridgeForTests()
})

describe('spirit-siege maps, terrain, and daily challenge', () => {
  it('validates all 24 story maps have valid tile layouts, house doors, and buildable tiles', () => {
    expect(TOTAL_STORY_LEVELS).toBe(24)
    expect(STORY_MAPS.length).toBe(24)
    for (const map of STORY_MAPS) {
      expect(map.paths.length).toBeGreaterThanOrEqual(1)
      for (const path of map.paths) {
        expect(path.length).toBeGreaterThanOrEqual(2)
        const start = path[0]
        const end = path.at(-1)
        if (!(start && end)) {
          throw new Error(`Invalid path endpoints on ${map.name}`)
        }
        const [pCol, pRow] = [Math.round(start[0] / TILE_SIZE), Math.round(start[1] / TILE_SIZE)]
        const [dCol, dRow] = [Math.round(end[0] / TILE_SIZE), Math.round(end[1] / TILE_SIZE)]
        // At least 5 full tiles strictly between every portal and front door.
        expect(Math.hypot(pCol - dCol, pRow - dRow)).toBeGreaterThanOrEqual(6)
        const walkableTiles = path
          .slice(1)
          .reduce(
            (acc, pt, idx) =>
              acc +
              (Math.abs(pt[0] - (path[idx]?.[0] ?? 0)) + Math.abs(pt[1] - (path[idx]?.[1] ?? 0))) /
                TILE_SIZE,
            0,
          )
        expect(walkableTiles).toBeGreaterThanOrEqual(10)
      }
      for (const ov of map.overpasses ?? []) {
        const path = map.paths[ov.upperPathIndex]
        const a = path?.[ov.upperSegmentIndex]
        const b = path?.[ov.upperSegmentIndex + 1]
        if (!(a && b)) {
          throw new Error(`Invalid overpass segment on ${map.name}`)
        }
        const onSeg =
          ov.axis === 'ns'
            ? a[0] === ov.x &&
              b[0] === ov.x &&
              Math.min(a[1], b[1]) <= ov.z &&
              ov.z <= Math.max(a[1], b[1])
            : a[1] === ov.z &&
              b[1] === ov.z &&
              Math.min(a[0], b[0]) <= ov.x &&
              ov.x <= Math.max(a[0], b[0])
        expect(onSeg).toBe(true)
      }
      const layout = buildMapTileLayout(map)
      expect(layout.tiles.size).toBeGreaterThan(0)
      expect(layout.openTiles.length).toBeGreaterThan(0)
      const openTile = pickRecommendedOpenTile(layout)
      expect(openTile).not.toBeNull()
      const doorRot = getHouseDoorRotY(map)
      expect(Number.isFinite(doorRot)).toBe(true)
      const terrainY = getTerrainHeightAt(map.level, TILE_SIZE, -TILE_SIZE)
      expect(Number.isFinite(terrainY)).toBe(true)
    }
  })

  it('keeps every story map visually sound: props placed, house inside the fence, crossings bridged', () => {
    for (const map of STORY_MAPS) {
      // Every authored landmark renders; invalid tiles are silently dropped otherwise.
      expect(`${map.level}:${buildMapTileLayout(map).props.length}`).toBe(
        `${map.level}:${map.landmarks.length}`,
      )
      // The 3x3 house footprint clips the fence on the outer two rings.
      const [hc, hr] = [map.housePos[0] / TILE_SIZE, map.housePos[2] / TILE_SIZE]
      expect(Math.abs(hc) <= 6 && Math.abs(hr) <= 3).toBe(true)
      expect(findUnbridgedCrossings(map)).toEqual([])
      for (const room of overpassRampRooms(map)) {
        expect(room).toBeGreaterThanOrEqual(3.75)
      }
    }
  })

  it('produces deterministic daily challenges for the same UTC day', () => {
    const a = getDailyChallengeInfo(new Date('2026-09-01T01:00:00.000Z'))
    const b = getDailyChallengeInfo(new Date('2026-09-01T22:00:00.000Z'))
    expect(a.dateKey).toBe(b.dateKey)
    expect(a.mapLevel).toBe(b.mapLevel)
    expect(a.twist).toBe(b.twist)
    expect(a.goals.length).toBe(3)
  })
})

describe('spirit-siege economy and waves', () => {
  it('calculates initial resources, upgrade costs, sell refunds, and stage win rewards', () => {
    const map = STORY_MAPS[0]
    if (!map) {
      throw new Error('Expected at least one Spirit Siege story map')
    }

    const resources = getInitialRunResources({
      mapDef: map,
      difficulty: 'normal',
      porchLampsLevel: 2,
      sturdyRoofLevel: 1,
      isHelped: false,
      assistOn: false,
    })
    expect(resources.initialCoins).toBeGreaterThan(getConfig('startingCoins'))
    expect(resources.initialMaxHp).toBeGreaterThan(getConfig('startingHouseHealth'))

    const fireCost = getTowerBuildCost('fire', 'normal')
    const hardCost = getTowerBuildCost('fire', 'hard')
    expect(hardCost).toBeGreaterThan(fireCost)

    const tower = makeTower({ totalSpent: fireCost })
    expect(getTowerUpgradeCost(tower, undefined, 'normal')).toBeGreaterThan(0)
    expect(getTowerSellRefund(tower)).toBeGreaterThan(0)

    const win = computeStageWinReward({
      level: 1,
      houseHealth: 20,
      maxHouseHealth: 20,
      difficulty: 'hard',
      isDaily: true,
    })
    expect(win.stars).toBe(3)
    expect(win.gemsEarned).toBeGreaterThan(0)

    const killCoins = computeKillCoins({
      baseReward: 10,
      isBurning: true,
      isChildSpawn: false,
      fromCoinFlame: true,
      coinFlameLevel: 5,
    })
    expect(killCoins).toBe(15)
  })

  it('builds spawn queues and advances ghosts along map waypoints', () => {
    const map = STORY_MAPS[0]
    if (!map) {
      throw new Error('Expected at least one Spirit Siege story map')
    }

    const waveDef = getWaveDefForRound(map, 1)
    const queue = buildWaveSpawnQueue(waveDef, map.paths.length)
    const firstEntry = queue[0]
    if (!firstEntry) {
      throw new Error('Expected non-empty wave spawn queue')
    }

    const endlessWave = getWaveDefForRound(map, STORY_CAMPAIGN_ROUNDS + 5)
    expect(endlessWave.groups.length).toBeGreaterThan(0)

    const ghost = createGhostInstance({
      id: 1,
      type: firstEntry.type,
      pathIndex: 0,
      mapDef: map,
      wave: 1,
      difficulty: 'normal',
      dailyTwist: 'none',
      assistOn: false,
    })
    const breached = advanceGhostAlongPath(ghost, map, 1.0, 0.5)
    expect(ghost.progress).toBeGreaterThan(0)
    expect(typeof breached).toBe('boolean')
  })
})

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    coins: 200,
    houseHealth: 20,
    maxHouseHealth: 20,
    wave: 1,
    totalWaves: 20,
    isEndless: false,
    continued: false,
    autoNextWave: false,
    waveActive: false,
    ghostsRemaining: 0,
    speedMult: 1,
    shockCooldown: 0,
    shockMaxCooldown: 18,
    boostCooldown: 0,
    boostMaxCooldown: 24,
    boostActiveTimer: 0,
    selectedPadId: null,
    selectedTower: null,
    activePowerMode: 'none',
    nextWavePreview: [],
    canCallWaveEarly: true,
    earlyWaveBonus: 0,
    activePerks: [],
    waveCountdown: 0,
    comboStreak: 0,
    goldenWispActive: false,
    difficulty: 'normal',
    waveTotalGhosts: 0,
    bossHud: null,
    selectedTowerStats: null,
    runStats: { ghostsStopped: 0, combosTriggered: 0, mvpTower: null },
    towerCount: 0,
    maxTowerLevel: 0,
    powersUsedCount: 0,
    wavesCleared: 0,
    ...overrides,
  }
}

describe('spirit-siege onboarding auto-advance', () => {
  it('advances single steps and falls back cleanly when un-selecting before build', () => {
    expect(resolveOnboardingStep('pick_tower', makeHud(), null)).toBe('pick_tower')
    expect(resolveOnboardingStep('pick_tower', makeHud(), 'fire')).toBe('place_tower')
    expect(resolveOnboardingStep('place_tower', makeHud(), null)).toBe('pick_tower')
    expect(resolveOnboardingStep('pick_tower', makeHud({ selectedPadId: 'tile:0:0' }), null)).toBe(
      'place_tower',
    )
    expect(resolveOnboardingStep('place_tower', makeHud({ towerCount: 1 }), null)).toBe('send_wave')
    expect(resolveOnboardingStep('send_wave', makeHud({ waveActive: true }), null)).toBe(
      'use_shock',
    )
    expect(resolveOnboardingStep('use_shock', makeHud({ powersUsedCount: 1 }), null)).toBe(
      'upgrade_tower',
    )
    expect(resolveOnboardingStep('use_shock', makeHud({ towerCount: 2 }), null)).toBe(
      'upgrade_tower',
    )
    expect(resolveOnboardingStep('upgrade_tower', makeHud({ maxTowerLevel: 2 }), null)).toBe(
      'complete',
    )
  })

  it('greedily skips intermediate steps when players act ahead and completes on tower upgrade', () => {
    expect(resolveOnboardingStep('pick_tower', makeHud({ towerCount: 1 }), null)).toBe('send_wave')
    expect(
      resolveOnboardingStep('pick_tower', makeHud({ towerCount: 1, waveActive: true }), null),
    ).toBe('use_shock')
    expect(
      resolveOnboardingStep('pick_tower', makeHud({ towerCount: 1, wavesCleared: 1 }), null),
    ).toBe('upgrade_tower')
    expect(
      resolveOnboardingStep(
        'pick_tower',
        makeHud({ towerCount: 1, wavesCleared: 1, maxTowerLevel: 2 }),
        null,
      ),
    ).toBe('complete')
    expect(
      resolveOnboardingStep('use_shock', makeHud({ towerCount: 1, maxTowerLevel: 2 }), null),
    ).toBe('complete')
    expect(resolveOnboardingStep('complete', makeHud(), null)).toBe('complete')
  })

  it('resolves anchored pointers and progress ribbons across all interactive states', () => {
    const base = { quickBuildType: null, hasInspectedUpgrade: false, showTouchControls: false }
    const ptr = (
      step: Parameters<typeof resolveOnboardingPointer>[0]['step'],
      hud = makeHud(),
      extra = {},
    ) => resolveOnboardingPointer({ step, hud, ...base, ...extra })

    expect(ptr('pick_tower')).toEqual({
      targetId: 'pick_fire',
      label: 'Pick Flame',
      hotkey: '1',
      tone: 'gold',
    })
    expect(ptr('pick_tower', makeHud(), { showTouchControls: true })).toEqual({
      targetId: 'pick_fire',
      label: 'Tap Flame',
      tone: 'gold',
    })
    expect(ptr('place_tower', makeHud(), { quickBuildType: 'fire' })).toBeNull()
    expect(
      ptr('place_tower', makeHud({ selectedPadId: 'tile:0:0' }), { showTouchControls: true }),
    ).toEqual({ targetId: 'pick_fire', label: 'Build Here', tone: 'gold' })
    expect(ptr('send_wave', makeHud({ towerCount: 1 }))).toEqual({
      targetId: 'send_wave',
      label: 'Start Wave!',
      hotkey: 'Space',
      tone: 'emerald',
    })
    expect(ptr('use_shock', makeHud({ waveActive: true }))).toEqual({
      targetId: 'shock_bell',
      label: 'Drop Shock!',
      hotkey: 'Q',
      tone: 'amber',
    })
    expect(
      ptr('use_shock', makeHud({ waveActive: true, activePowerMode: 'shock_bell' })),
    ).toBeNull()
    expect(ptr('upgrade_tower', makeHud({ towerCount: 1, selectedTower: null }))).toBeNull()
    expect(ptr('upgrade_tower', makeHud({ towerCount: 1, selectedTower: makeTower() }))).toEqual({
      targetId: 'upgrade_lv2',
      label: 'Level Up!',
      tone: 'emerald',
    })
    expect(
      ptr('upgrade_tower', makeHud({ towerCount: 1, selectedTower: makeTower() }), {
        hasInspectedUpgrade: true,
      }),
    ).toEqual({ targetId: 'confirm_upgrade', label: 'Confirm!', tone: 'emerald' })
    expect(ptr('complete')).toBeNull()

    expect(getOnboardingStepRibbon('pick_tower', makeHud())).toEqual({
      index: 1,
      tag: 'Pick Tower',
      tone: 'gold',
    })
    expect(getOnboardingStepRibbon('place_tower', makeHud())).toEqual({
      index: 2,
      tag: 'Place on Map',
      tone: 'gold',
    })
    expect(
      getOnboardingStepRibbon('use_shock', makeHud({ activePowerMode: 'shock_bell' })),
    ).toEqual({ index: 4, tag: 'Tap Ghosts!', tone: 'amber' })
    expect(
      getOnboardingStepRibbon('upgrade_tower', makeHud({ selectedTower: makeTower() })),
    ).toEqual({ index: 5, tag: 'Level Up!', tone: 'emerald' })
    expect(getOnboardingStepRibbon('complete', makeHud())).toBeNull()
  })
})

describe('spirit-siege combat and save store', () => {
  it('handles elemental immunities, armor cracking, camo detection, and targeting', () => {
    const map = STORY_MAPS[0]
    if (!map) {
      throw new Error('Expected at least one Spirit Siege story map')
    }

    const fireTower = makeTower({ type: 'fire', position: [0, 0, 0] })
    const belfry = makeTower({ id: 'tower-2', type: 'ice', position: [1, 0, 0] })
    const stats = getEffectiveTowerStats(fireTower, [fireTower, belfry], {
      perks: ['longer_range'],
      upgrades: { porch_lamps: 0, sturdy_roof: 0, bright_windows: 1, lucky_bells: 0 },
      boostActive: false,
      assistOn: false,
    })
    expect(stats.dmg).toBeGreaterThan(0)
    expect(canTowerSeeCloaked(belfry, [fireTower, belfry])).toBe(true)

    const ember = createGhostInstance({
      id: 10,
      type: 'ember',
      pathIndex: 0,
      mapDef: map,
      wave: 5,
      difficulty: 'normal',
      dailyTwist: 'none',
      assistOn: false,
    })
    const blocked = evaluateGhostDamage(ember, 50, { fromFire: true })
    expect(blocked.blockedReason).toBe('fire_immune')
    expect(blocked.damageDealt).toBe(0)

    const fastGhost = createGhostInstance({
      id: 11,
      type: 'fast',
      pathIndex: 0,
      mapDef: map,
      wave: 1,
      difficulty: 'normal',
      dailyTwist: 'none',
      assistOn: false,
      overridePos: { x: 2, z: 0, waypointIndex: 1, progress: 2 },
    })
    const target = selectTowerTarget(fireTower, [fastGhost], stats.range, false)
    expect(target?.id).toBe(11)

    const hit = evaluateGhostDamage(fastGhost, fastGhost.maxHp + 10)
    expect(hit.killed).toBe(true)
  })

  it('migrates legacy v1 save keys and validates meta bounds', () => {
    const { bridge, store } = createMemoryHostBridge()
    setHostBridge(bridge)
    store.set(
      'contra.io/experiments/sanctuary-defense/run:v1',
      JSON.stringify({ level: 4, score: 1200 }),
    )

    const migrated = spiritSiegeSaveStore.load()
    expect(migrated.run).toEqual({ level: 4, score: 1200 })
    expect(migrated.version).toBe(2)

    const saved = spiritSiegeSaveStore.update((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        starGems: -50,
        homeUpgrades: { porch_lamps: 99, sturdy_roof: 2, bright_windows: 1, lucky_bells: 0 },
      },
    }))
    expect(saved.meta.starGems).toBe(0)
    expect(saved.meta.homeUpgrades.porch_lamps).toBe(3)
  })
})
