import { afterEach, describe, expect, it } from 'bun:test'
import { platform, provideWebTokens } from '../src/experiments/out-west/platform/bridge.ts'
import { haptic, setHapticsEnabled } from '../src/experiments/out-west/platform/haptics.ts'
import { isPaused, onPause, onResume } from '../src/experiments/out-west/platform/lifecycle.ts'
import { emptyMeta, load, loadMeta, save, saveMeta } from '../src/experiments/out-west/save.ts'
import { getSettings, setSetting } from '../src/experiments/out-west/settings.ts'
import {
  type GameHostBridge,
  type HapticImpactStyle,
  resetHostBridgeForTests,
  setHostBridge,
  setWebAuthTokenProvider,
} from '../src/experiments/shared/host/bridge.ts'
import type { AppLifecycleState } from '../src/experiments/shared/types.ts'

const noop = (): undefined => undefined

function createMemoryBridge(kind: GameHostBridge['kind'] = 'native'): {
  bridge: GameHostBridge
  store: Map<string, string>
  impacts: HapticImpactStyle[]
  setLifecycle: (next: AppLifecycleState) => void
  shareCalls: string[]
  signInPurposes: string[]
} {
  const store = new Map<string, string>()
  const impacts: HapticImpactStyle[] = []
  const shareCalls: string[] = []
  const signInPurposes: string[] = []
  const lifecycleListeners = new Set<(state: AppLifecycleState) => void>()
  let state: AppLifecycleState = 'active'

  const bridge: GameHostBridge = {
    kind,
    storage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value)
      },
      removeItem: (key) => {
        store.delete(key)
      },
    },
    haptics: {
      impact: (style) => {
        impacts.push(style)
      },
      notification: noop,
      selection: noop,
      vibrate: noop,
    },
    lifecycle: {
      getState: () => state,
      subscribe: (listener) => {
        lifecycleListeners.add(listener)
        return () => {
          lifecycleListeners.delete(listener)
        }
      },
    },
    viewport: {
      getSafeAreaInsets: () => ({ top: 44, right: 0, bottom: 34, left: 0 }),
      subscribe: () => noop,
    },
    auth: {
      getAccessToken: () => Promise.resolve('expo-native-token'),
      signIn: (purpose) => {
        signInPurposes.push(purpose)
        return Promise.resolve()
      },
    },
    share: (payload) => {
      shareCalls.push(payload.url)
      return Promise.resolve()
    },
    openExternal: noop,
    reportError: noop,
    notifyFirstFrame: noop,
    postEvent: noop,
    request: () => Promise.reject(new Error('not implemented in test mock')),
  }

  return {
    bridge,
    store,
    impacts,
    shareCalls,
    signInPurposes,
    setLifecycle: (next) => {
      state = next
      for (const listener of lifecycleListeners) {
        listener(next)
      }
    },
  }
}

afterEach(() => {
  resetHostBridgeForTests()
  setWebAuthTokenProvider(null)
  setHapticsEnabled(true)
})

describe('out-west unified host bridge integration', () => {
  it('routes save and meta persistence through the host bridge storage', () => {
    const { bridge, store } = createMemoryBridge()
    setHostBridge(bridge)

    const initial = load()
    initial.level = 7
    initial.bestTotal = 1450
    save(initial)
    expect(load().level).toBe(7)
    expect(load().bestTotal).toBe(1450)
    expect(store.has('out-west-3d')).toBe(true)

    const meta = emptyMeta()
    meta.clears = 2
    meta.legendBest = 12
    saveMeta(meta)
    expect(loadMeta().clears).toBe(2)
    expect(loadMeta().legendBest).toBe(12)
    expect(store.has('out-west-meta')).toBe(true)
  })

  it('routes player settings through the host bridge storage without localStorage', () => {
    const { bridge, store } = createMemoryBridge()
    setHostBridge(bridge)

    expect(getSettings().music).toBe(0.8)
    setSetting('music', 0.35)
    setSetting('graphics', 'high')
    expect(store.has('ow.settings.v1')).toBe(true)

    resetHostBridgeForTests()
    const fresh = createMemoryBridge()
    setHostBridge(fresh.bridge)
    expect(getSettings().music).toBe(0.8)
  })

  it('forwards haptics, lifecycle, share, and auth through the shared host bridge', async () => {
    const { bridge, impacts, setLifecycle, shareCalls, signInPurposes } = createMemoryBridge()
    setHostBridge(bridge)

    haptic('shot')
    haptic('hit')
    haptic('beat')
    expect(impacts).toEqual(['medium', 'heavy', 'light'])

    let pauses = 0
    let resumes = 0
    const offPause = onPause(() => {
      pauses += 1
    })
    const offResume = onResume(() => {
      resumes += 1
    })

    expect(isPaused()).toBe(false)
    setLifecycle('background')
    expect(isPaused()).toBe(true)
    expect(pauses).toBe(1)

    setLifecycle('active')
    expect(isPaused()).toBe(false)
    expect(resumes).toBe(1)

    await platform.share({ title: 'Out West', url: 'https://contra.io/experiments/out-west/' })
    expect(shareCalls).toEqual(['https://contra.io/experiments/out-west/'])

    await platform.signIn('login')
    expect(signInPurposes).toEqual(['login'])
    expect(await platform.tokens.getAccessToken()).toBe('expo-native-token')
    expect(platform.safeArea()).toEqual({ top: 44, right: 0, bottom: 34, left: 0 })

    provideWebTokens({ getAccessToken: () => Promise.resolve('cookie-jwt') })
    offPause()
    offResume()
  })
})
