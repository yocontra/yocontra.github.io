import { afterEach, describe, expect, it } from 'bun:test'
import { getDailyHauntProfile } from '../src/experiments/moonbell-manor/config/daily.ts'
import { getMapLayout, MAP_LAYOUTS } from '../src/experiments/moonbell-manor/config/maps.ts'
import {
  MAX_BOND_LEVEL,
  MAX_UPGRADE_LEVEL,
  TOTAL_SHIFTS,
} from '../src/experiments/moonbell-manor/config/rules.ts'
import {
  buildMoonbellOnboardingMeta,
  resolveMoonbellOnboardingStep,
} from '../src/experiments/moonbell-manor/platform/onboarding.ts'
import {
  DEFAULT_CAREER,
  moonbellSaveStore,
} from '../src/experiments/moonbell-manor/platform/save.ts'
import { computeCameraRig } from '../src/experiments/moonbell-manor/scene/cameraRig.ts'
import {
  computeCornerGlideAssist,
  computeInteractionReaches,
} from '../src/experiments/moonbell-manor/simulation/movementAssist.ts'
import {
  computeFeverState,
  computeNeededTeaMap,
  computeServeScore,
  createGhostOrder,
  findBlessableTrayIndex,
  findTrayMatchForOrder,
} from '../src/experiments/moonbell-manor/simulation/orders.ts'
import {
  advanceGoals,
  clampHarmony,
  computeShiftCompletionBonus,
  computeShiftStars,
  createInitialHud,
  createShiftSummary,
  getEffectiveStationCapacity,
  getShiftConfig,
} from '../src/experiments/moonbell-manor/simulation/shiftState.ts'
import type { ActiveGhostOrder, TrayItem } from '../src/experiments/moonbell-manor/types.ts'
import {
  type GameHostBridge,
  resetHostBridgeForTests,
  setHostBridge,
} from '../src/experiments/shared/host/bridge.ts'
import { mulberry32 } from '../src/experiments/shared/utils/random.ts'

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

function makeOrder(overrides: Partial<ActiveGhostOrder> = {}): ActiveGhostOrder {
  return {
    id: 1,
    tableId: 0,
    archetype: 'gentleman',
    displayName: 'Lord Ashworth',
    bodyColor: '#dbeafe',
    accentColor: '#f59e0b',
    orderKind: 'tea',
    teaType: 'amber',
    firstDelivered: false,
    secondDelivered: false,
    keepsakeType: 'locket',
    patience: 28,
    maxPatience: 28,
    happyTimer: 0,
    departTimer: 0,
    spawnAnim: 1,
    entranceStyle: 'doorway',
    ...overrides,
  }
}

afterEach(() => {
  resetHostBridgeForTests()
})

describe('moonbell-manor maps and daily profile', () => {
  it('defines one unique map layout per midnight shift', () => {
    expect(MAP_LAYOUTS.length).toBe(TOTAL_SHIFTS)
    for (let shift = 1; shift <= TOTAL_SHIFTS; shift++) {
      const layout = getMapLayout(shift)
      expect(layout.shift).toBe(shift)
      expect(layout.tables.length).toBeGreaterThanOrEqual(4)
      expect(layout.counters.length).toBeGreaterThanOrEqual(1)
    }
    expect(getMapLayout(99).shift).toBe(TOTAL_SHIFTS)
  })

  it('produces deterministic daily haunt profiles for the same date', () => {
    const d1 = new Date('2026-08-21T12:00:00.000Z')
    const profileA = getDailyHauntProfile(d1)
    const profileB = getDailyHauntProfile(new Date('2026-08-21T20:00:00.000Z'))
    expect(profileA).toEqual(profileB)
    expect(profileA.contracts.length).toBe(3)
    expect(profileA.shardMultiplier).toBe(1)
    expect(profileA.hauntSpeedScale).toBe(1)
    expect(profileA.forecastName).toBe('')
    expect(profileA.moonPhaseName).toBe('')
  })
})

describe('moonbell-manor order simulation', () => {
  it('matches standard, blessed, duo, and keepsake orders against the 2-slot tray', () => {
    const tray: TrayItem[] = [
      { kind: 'tea', tea: 'amber', blessed: false },
      { kind: 'tea', tea: 'moonmint', blessed: true },
    ]
    expect(findTrayMatchForOrder(makeOrder({ orderKind: 'tea', teaType: 'amber' }), tray)).toEqual({
      matchIndex: 0,
      duoSlotHit: 0,
    })
    expect(
      findTrayMatchForOrder(makeOrder({ orderKind: 'blessed', teaType: 'amber' }), tray),
    ).toEqual({
      matchIndex: -1,
      duoSlotHit: 0,
    })
    expect(
      findTrayMatchForOrder(makeOrder({ orderKind: 'blessed', teaType: 'moonmint' }), tray),
    ).toEqual({
      matchIndex: 1,
      duoSlotHit: 0,
    })

    const duoOrder = makeOrder({
      orderKind: 'duo',
      teaType: 'starberry',
      secondTeaType: 'moonmint',
    })
    expect(findTrayMatchForOrder(duoOrder, tray)).toEqual({ matchIndex: 1, duoSlotHit: 2 })

    const keepsakeTray: TrayItem[] = [{ kind: 'keepsake', keepsake: 'locket' }]
    expect(
      findTrayMatchForOrder(
        makeOrder({ orderKind: 'keepsake', keepsakeType: 'locket' }),
        keepsakeTray,
      ),
    ).toEqual({ matchIndex: 0, duoSlotHit: 0 })
  })

  it('identifies blessable items and needed offerings accurately', () => {
    const orders = [
      makeOrder({ id: 1, orderKind: 'blessed', teaType: 'amber' }),
      makeOrder({ id: 2, orderKind: 'tea', teaType: 'starberry' }),
    ]
    const tray: TrayItem[] = [
      { kind: 'tea', tea: 'amber', blessed: false },
      { kind: 'tea', tea: 'starberry', blessed: false },
    ]
    expect(findBlessableTrayIndex(tray, orders)).toBe(0)
    expect(computeNeededTeaMap(tray, orders)).toEqual({
      amber: false,
      moonmint: false,
      starberry: false,
    })
    expect(computeNeededTeaMap([], orders)).toEqual({
      amber: true,
      moonmint: false,
      starberry: true,
    })
  })

  it('blesses spare offerings while giving unmet guest requests priority', () => {
    const plain: TrayItem = { kind: 'tea', tea: 'starberry' }
    const amber: TrayItem = { kind: 'tea', tea: 'amber' }
    const order = makeOrder({ orderKind: 'blessed', teaType: 'amber' })
    expect(findBlessableTrayIndex([plain], [])).toBe(0)
    expect(findBlessableTrayIndex([plain], [], true)).toBe(-1)
    expect(findBlessableTrayIndex([plain, amber], [order])).toBe(1)
    expect(findBlessableTrayIndex([plain, amber], [{ ...order, departTimer: 1 }])).toBe(0)
    const blessed = { ...amber, blessed: true }
    expect(findBlessableTrayIndex([blessed, amber], [order], true)).toBe(-1)
    expect(findBlessableTrayIndex([blessed, amber], [order])).toBe(1)
    expect(findBlessableTrayIndex([blessed], [])).toBe(-1)
    expect(findBlessableTrayIndex([], [])).toBe(-1)
    expect(findTrayMatchForOrder(makeOrder({ teaType: 'amber' }), [blessed]).matchIndex).toBe(0)
  })

  it('credits the daily ritual at the Hearth and the trophy only on delivery', () => {
    const daily = {
      id: 'bless_offerings' as const,
      label: 'Bless',
      target: 2,
      progress: 0,
      rewardShards: 1,
      rewardScore: 0,
      claimed: false,
    }
    const ritual = advanceGoals(
      { career: DEFAULT_CAREER, dailyContracts: [daily] },
      'bless_offerings',
    )
    expect(ritual.dailyContracts[0]?.progress).toBe(1)
    expect(ritual.career.totalBlessed).toBe(0)
    const delivered = advanceGoals(ritual, 'deliver_blessed')
    expect(delivered.dailyContracts[0]?.progress).toBe(1)
    expect(delivered.career.totalBlessed).toBe(1)
  })

  it('creates seeded guest orders and scores serves cleanly', () => {
    const daily = getDailyHauntProfile(new Date('2026-08-21T00:00:00.000Z'))
    const order = createGhostOrder({
      id: 7,
      tableId: 2,
      shift: 3,
      moonCycle: 1,
      dailyProfile: daily,
      forceVip: true,
      rng: mulberry32(42),
    })
    expect(order.archetype).toBe('vip')
    expect(order.teaType).toBe(daily.vipFavoriteTea)

    expect(computeFeverState(2, false, 'hearthTongs').active).toBe(false)
    expect(computeFeverState(2, false, 'soulSiphon').active).toBe(false)
    expect(computeFeverState(3, false, 'hearthTongs').active).toBe(true)

    const scoreArgs = {
      orderKind: 'blessed' as const,
      archetype: 'vip' as const,
      matchedKeepsake: false,
      matchedBlessed: true,
      streak: 1,
      feverActive: false,
      copperKettleLevel: 0,
      moonCycle: 1,
      activeRelic: 'hearthTongs' as const,
      dailyForecastName: '',
      dailyShardMultiplier: 1,
      witchingHour: false,
      phantomRushActive: false,
    }
    const baseScore = computeServeScore(scoreArgs)
    expect(
      computeServeScore({
        ...scoreArgs,
        activeRelic: 'gildedLedger',
        dailyForecastName: 'Sacred Hearthlight',
        dailyShardMultiplier: 1.5,
      }),
    ).toEqual(baseScore)
    const boostedScore = computeServeScore({
      ...scoreArgs,
      streak: 4,
      feverActive: true,
      copperKettleLevel: 2,
      moonCycle: 2,
      witchingHour: true,
      phantomRushActive: true,
    })
    expect(boostedScore.points).toBeGreaterThan(baseScore.points)
    expect(boostedScore.shards).toBeGreaterThan(baseScore.shards)
  })
})

describe('moonbell-manor shift state and save store', () => {
  it('computes clamped configs, initial hud, stars, bonuses, and station capacity', () => {
    expect(getShiftConfig(0).shift).toBe(1)
    expect(getShiftConfig(99).shift).toBe(TOTAL_SHIFTS)
    expect(clampHarmony(-10, 100)).toBe(0)
    expect(clampHarmony(180, 100)).toBe(100)

    const hud = createInitialHud(2)
    expect(hud.targetServes).toBe(getShiftConfig(2).targetServes)
    expect(computeShiftStars(8, 8, 80, 100)).toBe(3)
    expect(computeShiftStars(6, 8, 50, 100)).toBe(2)

    const bonus = computeShiftCompletionBonus(80, 3, 1)
    expect(bonus.timeBonus).toBe(400)
    expect(bonus.shardBonus).toBe(45)

    const summary = createShiftSummary({
      shift: 2,
      moonCycle: 1,
      shiftName: 'Night 2',
      servedCount: 9,
      blessedCount: 2,
      duoCount: 1,
      keepsakesReunited: 1,
      propsCalmed: 2,
      shardsEarned: 70,
      harmony: 80,
      maxHarmony: 100,
      bestStreak: 4,
    })
    expect(summary.stars).toBe(3)
    expect(summary.shardsEarned).toBe(70 + bonus.shardBonus)

    const cap = getEffectiveStationCapacity(1)
    expect(cap.traySlots).toBe(2)
    expect(cap.maxActiveHaunts).toBe(1)
    const lateCap = getEffectiveStationCapacity(5, { spiritCat: 2 })
    expect(lateCap.maxActiveHaunts).toBe(2)
    expect(lateCap.familiarPounceRange).toBeGreaterThan(4)
  })

  it('migrates legacy v1 save keys and clamps invalid upgrade and bond values', () => {
    const { bridge, store } = createMemoryHostBridge()
    setHostBridge(bridge)
    store.set(
      'contra.io/experiments/ghostlight-inn/run:v1',
      JSON.stringify({ level: 3, score: 420 }),
    )

    const migrated = moonbellSaveStore.load()
    expect(migrated.run).toEqual({ level: 3, score: 420 })
    expect(migrated.version).toBe(2)

    const saved = moonbellSaveStore.update((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        moonShards: -20,
        upgrades: {
          ...prev.meta.upgrades,
          copperKettle: MAX_UPGRADE_LEVEL + 4,
        },
        bonds: {
          ...prev.meta.bonds,
          gentleman: MAX_BOND_LEVEL + 9,
        },
      },
    }))
    expect(saved.meta.moonShards).toBe(0)
    expect(saved.meta.upgrades.copperKettle).toBe(MAX_UPGRADE_LEVEL)
    expect(saved.meta.bonds.gentleman).toBe(MAX_BOND_LEVEL)
  })

  it('defaults, migrates, and persists onboardingComplete based on career.totalServed', () => {
    const { bridge, store } = createMemoryHostBridge()
    setHostBridge(bridge)

    const fresh = moonbellSaveStore.load()
    expect(fresh.meta.onboardingComplete).toBe(false)

    const savedTrue = moonbellSaveStore.update((prev) => ({
      ...prev,
      meta: { ...prev.meta, onboardingComplete: true },
    }))
    expect(savedTrue.meta.onboardingComplete).toBe(true)
    expect(moonbellSaveStore.load().meta.onboardingComplete).toBe(true)

    store.set(
      'contra.io/games/moonbell-manor/save:v2',
      JSON.stringify({
        version: 2,
        run: { level: 2, score: 150 },
        meta: { career: { totalServed: 2 } },
      }),
    )
    expect(moonbellSaveStore.load().meta.onboardingComplete).toBe(false)

    store.set(
      'contra.io/games/moonbell-manor/save:v2',
      JSON.stringify({
        version: 2,
        run: { level: 2, score: 350 },
        meta: { career: { totalServed: 3 } },
      }),
    )
    expect(moonbellSaveStore.load().meta.onboardingComplete).toBe(true)
  })
})

describe('moonbell-manor onboarding progression', () => {
  it('advances step-by-step and greedily across satisfied milestones', () => {
    const baseHud = createInitialHud(1)

    expect(resolveMoonbellOnboardingStep('move_brew', baseHud)).toBe('move_brew')
    expect(
      resolveMoonbellOnboardingStep('move_brew', {
        ...baseHud,
        tray: [{ kind: 'tea', tea: 'amber' }],
      }),
    ).toBe('serve_guest')
    expect(
      resolveMoonbellOnboardingStep('serve_guest', {
        ...baseHud,
        served: 1,
      }),
    ).toBe('dash_move')
    expect(
      resolveMoonbellOnboardingStep('dash_move', {
        ...baseHud,
        served: 1,
        dashReady: false,
      }),
    ).toBe('ring_bell')
    expect(
      resolveMoonbellOnboardingStep('ring_bell', {
        ...baseHud,
        served: 1,
        bellReady: false,
      }),
    ).toBe('complete')
    expect(
      resolveMoonbellOnboardingStep('ring_bell', {
        ...baseHud,
        served: 1,
        keepsakeRevealed: true,
      }),
    ).toBe('complete')

    // Greedy jump from step 1 when multiple milestones are already met
    expect(
      resolveMoonbellOnboardingStep('move_brew', {
        ...baseHud,
        served: 2,
      }),
    ).toBe('ring_bell')
    expect(
      resolveMoonbellOnboardingStep('move_brew', {
        ...baseHud,
        served: 2,
        bellReady: false,
      }),
    ).toBe('complete')
    expect(resolveMoonbellOnboardingStep('complete', baseHud)).toBe('complete')
  })

  it('builds touch- and desktop-tailored interactive onboarding pointers and returns null on complete', () => {
    const desktopMove = buildMoonbellOnboardingMeta('move_brew', false, 'keyboard')
    const touchMove = buildMoonbellOnboardingMeta('move_brew', true)
    expect(desktopMove?.index).toBe(1)
    expect(desktopMove?.total).toBe(4)
    expect(desktopMove?.pointer.targetId).toBe('move')
    expect(desktopMove?.pointer.hotkey).toBe('WASD')
    expect(touchMove?.pointer.targetId).toBe('move')

    const atCauldron = buildMoonbellOnboardingMeta('move_brew', false, 'keyboard', {
      ...createInitialHud(1),
      contextActionLabel: 'Soulflame',
    })
    expect(atCauldron?.pointer.targetId).toBe('act')
    expect(atCauldron?.pointer.hotkey).toBe('SPACE')

    const desktopBell = buildMoonbellOnboardingMeta('ring_bell', false, 'keyboard')
    const touchBell = buildMoonbellOnboardingMeta('ring_bell', true)
    expect(desktopBell?.index).toBe(4)
    expect(desktopBell?.pointer.targetId).toBe('bell')
    expect(desktopBell?.pointer.hotkey).toBe('F')
    expect(touchBell?.pointer.targetId).toBe('act')
    expect(touchBell?.pointer.label).toContain('BELL')

    expect(buildMoonbellOnboardingMeta('complete', false)).toBeNull()
    expect(buildMoonbellOnboardingMeta('complete', true)).toBeNull()
  })

  it('widens chair calm reach and applies tangential corner-glide assist when stalled against furniture', () => {
    const reaches = computeInteractionReaches(false, false)
    expect(reaches.chairReach).toBeCloseTo(reaches.baseReach + 0.25, 4)

    const layout = getMapLayout(1)
    const [table0] = layout.tables
    if (!table0) {
      throw new Error('Expected table 0 on shift 1')
    }
    // Moving freely without impediment produces no extra slide
    expect(
      computeCornerGlideAssist({
        pos: { x: 0, z: 0 },
        prevPos: { x: 0, z: -0.1 },
        moveDir: { x: 0, z: 1 },
        dt: 0.016,
        targetSpeed: 5,
        layout,
      }),
    ).toEqual({ vx: 0, vz: 0 })

    // Stalled clipping the right edge of table0 while walking south (+z) glides right (+x)
    const slideRight = computeCornerGlideAssist({
      pos: { x: table0.pos[0] + 0.4, z: table0.pos[2] - 1.1 },
      prevPos: { x: table0.pos[0] + 0.4, z: table0.pos[2] - 1.102 },
      moveDir: { x: 0, z: 1 },
      dt: 0.016,
      targetSpeed: 5,
      layout,
    })
    expect(slideRight.vx).toBeGreaterThan(2)
    expect(Math.abs(slideRight.vz)).toBeLessThan(0.01)
  })
})

describe('Moonbell camera', () => {
  it('looks down more steeply on a tall phone and keeps the wide framing', () => {
    // Same values as rig() in the native game's logic/src/lighting.rs.
    const wide = computeCameraRig(1280, 720)
    expect([wide.pullback, wide.rise, wide.back, wide.fov]).toEqual([1, 1, 1, 48])
    const phone = computeCameraRig(402, 874)
    expect(phone.fov).toBeCloseTo(57.835, 2)
    expect(phone.pullback).toBeCloseTo(1.397, 3)
    expect(phone.rise / phone.pullback).toBeCloseTo(1.14, 5)
    expect(phone.back / phone.pullback).toBeCloseTo(0.8, 5)
  })
})
