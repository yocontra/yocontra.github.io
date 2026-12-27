import { afterEach, describe, expect, it } from 'bun:test'
import {
  type GameHostBridge,
  resetHostBridgeForTests,
  setHostBridge,
} from '../src/experiments/shared/host/bridge.ts'
import {
  DAILY_REWARD_LIMIT,
  resolveRewardOffers,
  rewardsLeft,
  takeReward,
} from '../src/experiments/spirit-siege/platform/rewards.ts'
import {
  type SpiritSiegeMetaSave,
  spiritSiegeSaveStore,
} from '../src/experiments/spirit-siege/platform/save.ts'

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

describe('spirit-siege daily rewards', () => {
  afterEach(resetHostBridgeForTests)

  it('gives 3 doubled wins and 3 continues on each later local day', () => {
    const { bridge, store } = createMemoryHostBridge()
    setHostBridge(bridge)
    // A save from before the daily rewards has no counts.
    const old = spiritSiegeSaveStore.load()
    const { rewardDay: _day, doublesUsed: _doubles, continuesUsed: _continues, ...meta } = old.meta
    store.set('contra.io/games/spirit-siege/save:v2', JSON.stringify({ ...old, meta }))
    const loaded = spiritSiegeSaveStore.load().meta
    expect(rewardsLeft(loaded, 'double')).toBe(DAILY_REWARD_LIMIT)
    expect(rewardsLeft(loaded, 'continue')).toBe(DAILY_REWARD_LIMIT)

    const [monday, tuesday] = ['2026-10-05', '2026-10-06']
    let day: SpiritSiegeMetaSave = { ...loaded, rewardDay: monday }
    for (let i = 0; i < DAILY_REWARD_LIMIT; i++) {
      const next = takeReward(day, 'double', monday)
      if (!next) {
        throw new Error('Expected a reward to be left')
      }
      day = next
    }
    expect(takeReward(day, 'double', monday)).toBeNull()
    expect(rewardsLeft(day, 'continue', monday)).toBe(DAILY_REWARD_LIMIT)
    // A clock that moves back gives nothing.
    expect(takeReward(day, 'double', '2026-10-04')).toBeNull()
    expect(rewardsLeft(day, 'double', tuesday)).toBe(DAILY_REWARD_LIMIT)
    expect(takeReward(day, 'double', tuesday)?.doublesUsed).toBe(1)
  })

  it('keeps the counts of today and clamps them on load', () => {
    const { bridge } = createMemoryHostBridge()
    setHostBridge(bridge)
    const saved = spiritSiegeSaveStore.update((prev) => ({
      ...prev,
      meta: { ...prev.meta, doublesUsed: 2, continuesUsed: 99 },
    }))
    expect(rewardsLeft(saved.meta, 'double')).toBe(1)
    expect(rewardsLeft(saved.meta, 'continue')).toBe(0)
    expect(rewardsLeft(spiritSiegeSaveStore.load().meta, 'double')).toBe(1)
  })

  it('offers a double for a win and a continue for a lost campaign run', () => {
    const { bridge } = createMemoryHostBridge()
    setHostBridge(bridge)
    const { meta } = spiritSiegeSaveStore.load()
    const win = { stars: 3, gemsEarned: 20, isDaily: false, level: 1 }
    const lost = {
      isPro: true,
      meta,
      status: 'GAME_OVER' as const,
      win: null,
      isDailyMode: false,
      hud: { isEndless: false, continued: false },
    }
    const won = { ...lost, status: 'LEVEL_COMPLETE' as const, win }
    expect(resolveRewardOffers(lost)).toEqual({
      doublesLeft: 3,
      continuesLeft: 3,
      canDouble: false,
      canContinue: true,
    })
    expect(resolveRewardOffers(won)).toMatchObject({ canDouble: true, canContinue: false })
    expect(resolveRewardOffers({ ...won, win: { ...win, doubled: true } }).canDouble).toBe(false)
    const noOffer = [
      { ...lost, isPro: false },
      { ...lost, isDailyMode: true },
      { ...lost, hud: { isEndless: true, continued: false } },
      { ...lost, hud: { isEndless: false, continued: true } },
      { ...lost, meta: { ...meta, continuesUsed: 3 } },
    ]
    expect(noOffer.map((p) => resolveRewardOffers(p).canContinue)).toEqual(noOffer.map(() => false))
  })
})
