import { afterEach, describe, expect, it } from 'bun:test'
import {
  type GameHostBridge,
  getHostBridge,
  initHostBridge,
  resetHostBridgeForTests,
  setHostBridge,
  setWebAuthTokenProvider,
  subscribeBackPress,
  subscribeHostSettings,
} from '../src/experiments/shared/host/bridge.ts'
import { EXPO_BOOTSTRAP_GLOBAL } from '../src/experiments/shared/host/protocol.ts'
import { approach, shapeStick } from '../src/experiments/shared/input/touch.ts'
import { setAudioSessionMode } from '../src/experiments/shared/platform/audioSession.ts'
import { createGameSaveStore } from '../src/experiments/shared/platform/storage.ts'
import {
  formatClock,
  formatCompactNumber,
  formatDecimal,
  formatMultiplier,
  formatNumber,
  formatPercent,
  formatRatio,
  formatSignedCompactNumber,
  formatSignedNumber,
} from '../src/experiments/shared/utils/format.ts'
import { getTodayDateKey, hashString, mulberry32 } from '../src/experiments/shared/utils/random.ts'

const noop = (): undefined => undefined
const noopUnsub = (): (() => undefined) => noop

function createMemoryHostBridge(kind: GameHostBridge['kind'] = 'native'): {
  bridge: GameHostBridge
  store: Map<string, string>
  events: { type: string; payload: unknown }[]
} {
  const store = new Map<string, string>()
  const events: { type: string; payload: unknown }[] = []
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
      impact: noop,
      notification: noop,
      selection: noop,
      vibrate: noop,
    },
    lifecycle: {
      getState: () => 'active',
      subscribe: noopUnsub,
    },
    viewport: {
      getSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
      subscribe: noopUnsub,
    },
    auth: {
      getAccessToken: () => Promise.resolve('test-token'),
      signIn: () => Promise.resolve(),
    },
    share: () => Promise.resolve(),
    openExternal: (url) => {
      events.push({ type: 'navigation:openExternal', payload: { url } })
    },
    reportError: (payload) => {
      events.push({ type: 'game:error', payload })
    },
    notifyFirstFrame: (gameId) => {
      events.push({ type: 'game:firstFrame', payload: { gameId } })
    },
    postEvent: (type, payload) => {
      events.push({ type, payload })
    },
    request: <T = unknown>() => Promise.reject(new Error(`Unexpected request in mock: ${'' as T}`)),
  }
  return { bridge, store, events }
}

afterEach(() => {
  resetHostBridgeForTests()
  setWebAuthTokenProvider(null)
  Reflect.deleteProperty(globalThis, 'ReactNativeWebView')
  Reflect.deleteProperty(globalThis, EXPO_BOOTSTRAP_GLOBAL)
})

describe('shared host bridge', () => {
  it('defaults to web kind when ReactNativeWebView is absent', () => {
    const bridge = initHostBridge('moonbell-manor')
    expect(bridge.kind).toBe('web')
    expect(getHostBridge()).toBe(bridge)
  })

  it('detects ReactNativeWebView and posts envelope messages', () => {
    const posted: string[] = []
    Reflect.set(globalThis, 'ReactNativeWebView', {
      postMessage: (data: string) => {
        posted.push(data)
      },
    })

    const bridge = initHostBridge('spirit-siege')
    expect(bridge.kind).toBe('expo-webview')
    bridge.postEvent('haptics:impact', { style: 'heavy' })

    expect(posted.length).toBe(2)
    const rawReady = posted[0]
    const rawHaptic = posted[1]
    if (!(rawReady && rawHaptic)) {
      throw new Error('Expected two host WebView messages')
    }
    const readyEnvelope = JSON.parse(rawReady) as {
      source: string
      version: number
      type: string
      payload: { gameId: string }
    }
    expect(readyEnvelope.source).toBe('contra-game')
    expect(readyEnvelope.version).toBe(1)
    expect(readyEnvelope.type).toBe('game:ready')
    expect(readyEnvelope.payload.gameId).toBe('spirit-siege')

    const hapticEnvelope = JSON.parse(rawHaptic) as {
      type: string
      payload: { style: string }
    }
    expect(hapticEnvelope.type).toBe('haptics:impact')
    expect(hapticEnvelope.payload.style).toBe('heavy')
  })

  it('supports injecting a custom host bridge via setHostBridge', () => {
    const { bridge, events } = createMemoryHostBridge('native')
    setHostBridge(bridge)

    const resolved = initHostBridge('moonbell-manor')
    expect(resolved).toBe(bridge)
    expect(resolved.kind).toBe('native')
    expect(events).toEqual([
      { type: 'game:ready', payload: { gameId: 'moonbell-manor', orientation: 'any' } },
    ])
  })

  it('uses web auth token provider and rejects RPC requests outside Expo WebView', async () => {
    setWebAuthTokenProvider(() => Promise.resolve('web-cookie-token'))
    const bridge = initHostBridge('out-west')
    expect(await bridge.auth.getAccessToken()).toBe('web-cookie-token')
    await expect(bridge.request('share')).rejects.toThrow('no native bridge')
  })

  it('resolves RPC request envelopes posted back from Expo WebView', async () => {
    const sent: { id: string; type: string }[] = []
    Reflect.set(globalThis, 'ReactNativeWebView', {
      postMessage: (data: string) => {
        const msg = JSON.parse(data) as { id?: string; type: string }
        if (msg.id) {
          sent.push({ id: msg.id, type: msg.type })
          globalThis.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({
                source: 'contra-expo-host',
                v: 1,
                id: msg.id,
                ok: true,
                payload: 'native-jwt-123',
              }),
            }),
          )
        }
      },
    })

    const bridge = initHostBridge('out-west')
    const token = await bridge.auth.getAccessToken()
    expect(token).toBe('native-jwt-123')
    expect(sent).toEqual([{ id: sent[0]?.id ?? '', type: 'auth:accessToken' }])

    setAudioSessionMode('playback')
  })

  it('keeps web fallback storage stateless without localStorage while retaining Expo memory cache', () => {
    const webBridge = initHostBridge('out-west')
    expect(webBridge.kind).toBe('web')
    webBridge.storage.setItem('k', 'v')
    expect(webBridge.storage.getItem('k')).toBeNull()

    resetHostBridgeForTests()
    Reflect.set(globalThis, 'ReactNativeWebView', { postMessage: noop })
    const expoBridge = initHostBridge('out-west')
    expect(expoBridge.kind).toBe('expo-webview')
    expoBridge.storage.setItem('k', 'v')
    expect(expoBridge.storage.getItem('k')).toBe('v')
  })

  it('hydrates pre-boot storage, safeArea, and settings synchronously from Expo bootstrap', () => {
    const posted: { type: string; payload?: unknown }[] = []
    Reflect.set(globalThis, 'ReactNativeWebView', {
      postMessage: (data: string) => {
        posted.push(JSON.parse(data) as { type: string; payload?: unknown })
      },
    })
    Reflect.set(globalThis, EXPO_BOOTSTRAP_GLOBAL, {
      storage: { 'demo/save:v2': '{"level":9}' },
      safeArea: { top: 47, bottom: 34, left: 0, right: 0 },
      settings: { sfxMuted: true },
    })

    const bridge = initHostBridge('moonbell-manor', { orientation: 'landscape' })
    expect(bridge.storage.getItem('demo/save:v2')).toBe('{"level":9}')
    expect(bridge.viewport.getSafeAreaInsets()).toEqual({ top: 47, bottom: 34, left: 0, right: 0 })

    let seenMuted = false
    const unsubSettings = subscribeHostSettings((next) => {
      if (typeof next.sfxMuted === 'boolean') {
        seenMuted = next.sfxMuted
      }
    })
    expect(seenMuted).toBe(true)
    unsubSettings()

    bridge.notifyFirstFrame('moonbell-manor')
    bridge.notifyFirstFrame('moonbell-manor')
    bridge.openExternal('https://contra.io/credits')
    bridge.reportError({
      gameId: 'moonbell-manor',
      source: 'webgl-context-lost',
      message: 'lost',
      fatal: false,
    })

    expect(posted.map((m) => m.type)).toEqual([
      'game:ready',
      'game:firstFrame',
      'navigation:openExternal',
      'game:error',
    ])
    expect(posted[0]?.payload).toEqual({ gameId: 'moonbell-manor', orientation: 'landscape' })
  })

  it('routes back:pressed LIFO and emits navigation:exit when unhandled', () => {
    const posted: { type: string; payload?: unknown }[] = []
    Reflect.set(globalThis, 'ReactNativeWebView', {
      postMessage: (data: string) => {
        posted.push(JSON.parse(data) as { type: string; payload?: unknown })
      },
    })
    initHostBridge('spirit-siege', { orientation: 'landscape' })

    let modalOpen = true
    const offBase = subscribeBackPress(() => false)
    const offModal = subscribeBackPress(() => {
      if (!modalOpen) {
        return false
      }
      modalOpen = false
      return true
    })

    globalThis.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ source: 'contra-expo-host', v: 1, type: 'back:pressed' }),
      }),
    )
    expect(modalOpen).toBe(false)
    expect(posted.some((m) => m.type === 'navigation:exit')).toBe(false)

    globalThis.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ source: 'contra-expo-host', v: 1, type: 'back:pressed' }),
      }),
    )
    expect(posted.some((m) => m.type === 'navigation:exit')).toBe(true)

    offModal()
    offBase()
  })
})

describe('createGameSaveStore', () => {
  interface DemoSave {
    readonly version: 2
    readonly level: number
    readonly score: number
  }

  it('persists validated saves, notifies subscribers, and migrates v1 runs', () => {
    const { bridge, store } = createMemoryHostBridge()
    setHostBridge(bridge)
    store.set('demo/run:v1', JSON.stringify({ level: 4, score: 750 }))

    const saveStore = createGameSaveStore<DemoSave>({
      key: 'demo/save:v2',
      legacyKey: 'demo/run:v1',
      version: 2,
      createDefault: () => ({ version: 2, level: 1, score: 0 }),
      validate: (raw) => {
        const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
        const level =
          typeof rec.level === 'number' && Number.isFinite(rec.level)
            ? Math.max(1, Math.floor(rec.level))
            : 1
        const score =
          typeof rec.score === 'number' && Number.isFinite(rec.score)
            ? Math.max(0, Math.floor(rec.score))
            : 0
        return { version: 2, level, score }
      },
      migrateLegacy: (legacy) => ({
        version: 2,
        level: legacy.level,
        score: legacy.score,
      }),
    })

    const migrated = saveStore.load()
    expect(migrated).toEqual({ version: 2, level: 4, score: 750 })
    expect(store.get('demo/save:v2')).toBe(JSON.stringify({ version: 2, level: 4, score: 750 }))

    const seen: DemoSave[] = []
    const unsub = saveStore.subscribe((next) => {
      seen.push(next)
    })

    const updated = saveStore.update((prev) => ({ ...prev, score: prev.score + 100 }))
    expect(updated.score).toBe(850)
    expect(seen).toEqual([{ version: 2, level: 4, score: 850 }])

    const reset = saveStore.reset()
    expect(reset).toEqual({ version: 2, level: 1, score: 0 })
    unsub()
  })

  it('pushes updated save state to subscribers on async storage:hydrate', () => {
    Reflect.set(globalThis, 'ReactNativeWebView', { postMessage: noop })
    initHostBridge('moonbell-manor')

    const saveStore = createGameSaveStore<DemoSave>({
      key: 'demo/hydrate:v2',
      version: 2,
      createDefault: () => ({ version: 2, level: 1, score: 0 }),
      validate: (raw) => {
        const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
        const level = typeof rec.level === 'number' && Number.isFinite(rec.level) ? rec.level : 1
        const score = typeof rec.score === 'number' && Number.isFinite(rec.score) ? rec.score : 0
        return { version: 2, level, score }
      },
    })

    const snapshots: DemoSave[] = []
    const unsub = saveStore.subscribe((next) => {
      snapshots.push(next)
    })

    globalThis.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({
          source: 'contra-expo-host',
          v: 1,
          type: 'storage:hydrate',
          payload: { 'demo/hydrate:v2': JSON.stringify({ level: 5, score: 1200 }) },
        }),
      }),
    )

    expect(snapshots).toEqual([{ version: 2, level: 5, score: 1200 }])
    unsub()
  })
})

describe('shared formatting, random, and touch helpers', () => {
  it('formats numbers, compact units, clocks, and multipliers', () => {
    expect(formatNumber(12_345.8)).toBe('12,346')
    expect(formatNumber(Number.NaN)).toBe('0')
    expect(formatCompactNumber(950)).toBe('950')
    expect(formatCompactNumber(1500)).toBe('1,500')
    expect(formatCompactNumber(15_000)).toBe('15K')
    expect(formatCompactNumber(2_500_000)).toBe('2.5M')
    expect(formatSignedNumber(42)).toBe('+42')
    expect(formatSignedNumber(0)).toBe('+0')
    expect(formatSignedNumber(-7)).toBe('-7')
    expect(formatSignedCompactNumber(-12_500)).toBe('-12.5K')
    expect(formatPercent(75.4)).toBe('75%')
    expect(formatClock(125)).toBe('2:05')
    expect(formatClock(-5)).toBe('0:00')
    expect(formatMultiplier(1.5)).toBe('1.5×')
    expect(formatRatio(3, 12)).toBe('3/12')
    expect(formatDecimal(7.456, 2)).toBe('7.46')
  })

  it('produces deterministic seeded PRNG values and UTC date keys', () => {
    const a = mulberry32(hashString('moonbell-manor:2026-06-15'))
    const b = mulberry32(hashString('moonbell-manor:2026-06-15'))
    const seqA = [a(), a(), a(), a()]
    const seqB = [b(), b(), b(), b()]
    expect(seqA).toEqual(seqB)
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    expect(getTodayDateKey(new Date('2026-04-09T23:59:59.000Z'))).toBe('2026-04-09')
  })

  it('shapes stick dead-zones and damps values cleanly', () => {
    expect(shapeStick(0.05, 0.05)).toEqual({ x: 0, y: 0 })
    const full = shapeStick(1, 0)
    expect(full.x).toBeCloseTo(1, 5)
    expect(full.y).toBeCloseTo(0, 5)

    const halfWay = approach(0, 10, 4, 0.25)
    expect(halfWay).toBeGreaterThan(0)
    expect(halfWay).toBeLessThan(10)
  })
})
