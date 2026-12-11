import type { AppLifecycleState, GameSettings, SafeAreaInsets } from '../types.ts'
import type { GameErrorPayload, IncomingHostMessage, PreferredOrientation } from './protocol.ts'
import {
  applySafeAreaCssVars,
  createHapticsAdapter,
  createStorageAdapter,
  getWebViewBridge,
  hydrateMemoryAndStorage,
  parseIncomingMessage,
  performWebOpenExternal,
  performWebShare,
  readExpoBootstrap,
  sanitizeInsets,
  sendHostMessage,
  ZERO_INSETS,
} from './webFallback.ts'

export type HostBridgeKind = 'web' | 'expo-webview' | 'native'
export type HapticImpactStyle = 'light' | 'medium' | 'heavy'
export type HapticNotificationStyle = 'success' | 'warning' | 'error'
export type SignInPurpose = 'login' | 'register' | 'reauth'

export interface SharePayload {
  readonly title: string
  readonly url: string
  readonly image?: string
}
export interface StorageAdapter {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}
export interface HapticsAdapter {
  impact: (style: HapticImpactStyle) => void
  notification: (style: HapticNotificationStyle) => void
  selection: () => void
  vibrate: (pattern: number | number[]) => void
}
export interface LifecycleAdapter {
  getState: () => AppLifecycleState
  subscribe: (listener: (state: AppLifecycleState) => void) => () => void
}
export interface ViewportAdapter {
  getSafeAreaInsets: () => SafeAreaInsets
  subscribe: (listener: (insets: SafeAreaInsets) => void) => () => void
}
export interface AuthAdapter {
  getAccessToken: () => Promise<string | null>
  signIn: (purpose: SignInPurpose) => Promise<void>
}
export interface GameHostBridge {
  readonly kind: HostBridgeKind
  readonly storage: StorageAdapter
  readonly haptics: HapticsAdapter
  readonly lifecycle: LifecycleAdapter
  readonly viewport: ViewportAdapter
  readonly auth: AuthAdapter
  share: (payload: SharePayload) => Promise<void>
  openExternal: (url: string) => void
  reportError: (payload: GameErrorPayload) => void
  notifyFirstFrame: (gameId: string) => void
  postEvent: (type: string, payload?: unknown) => void
  request: <T = unknown>(type: string, payload?: unknown) => Promise<T>
}

const settingsListeners = new Set<(settings: Partial<GameSettings>) => void>()
const hydrateListeners = new Set<(keys: readonly string[]) => void>()
const backListeners: (() => boolean)[] = []
const firstFrameSent = new Set<string>()
let pendingSettings: Partial<GameSettings> | null = null
let webTokenProvider: (() => Promise<string | null>) | null = null
let detachDom: (() => void) | null = null
let activeBridge: GameHostBridge | null = null

const subSet = <T>(set: Set<T>, fn: T): (() => void) => {
  set.add(fn)
  return () => {
    set.delete(fn)
  }
}

export const setWebAuthTokenProvider = (fn: (() => Promise<string | null>) | null): void => {
  webTokenProvider = fn
}

export function subscribeHostSettings(fn: (s: Partial<GameSettings>) => void): () => void {
  if (pendingSettings) {
    fn(pendingSettings)
  }
  return subSet(settingsListeners, fn)
}

export const subscribeStorageHydrate = (fn: (k: readonly string[]) => void): (() => void) =>
  subSet(hydrateListeners, fn)

export function subscribeBackPress(fn: () => boolean): () => void {
  backListeners.push(fn)
  return () => {
    const i = backListeners.lastIndexOf(fn)
    if (i !== -1) {
      backListeners.splice(i, 1)
    }
  }
}

interface HostRoute {
  readonly cache: Map<string, string>
  readonly pending: Map<string, (msg: IncomingHostMessage) => void>
  readonly setLifecycle: (next: AppLifecycleState) => void
  readonly setInsets: (next: SafeAreaInsets) => void
}

function handleBackPress(): void {
  for (let i = backListeners.length - 1; i >= 0; i--) {
    if (backListeners[i]?.() === true) {
      return
    }
  }
  sendHostMessage('navigation:exit', { reason: 'back' })
}

function handlePayload(msg: IncomingHostMessage, route: HostRoute): void {
  if (msg.id && route.pending.has(msg.id)) {
    const done = route.pending.get(msg.id)
    route.pending.delete(msg.id)
    done?.(msg)
    return
  }
  const t = msg.type
  if (t === 'lifecycle:pause' || t === 'pause') {
    route.setLifecycle('background')
  } else if (t === 'lifecycle:resume' || t === 'resume') {
    route.setLifecycle('active')
  } else if (t === 'safeArea:update' || t === 'safeArea') {
    const insets = sanitizeInsets(msg.payload)
    if (insets) {
      route.setInsets(insets)
    }
  } else if (t === 'storage:hydrate' && msg.payload && typeof msg.payload === 'object') {
    const keys = hydrateMemoryAndStorage(
      Object.entries(msg.payload as Record<string, unknown>),
      route.cache,
    )
    for (const fn of hydrateListeners) {
      if (keys.length > 0) {
        fn(keys)
      }
    }
  } else if (t === 'settings:update' && msg.payload && typeof msg.payload === 'object') {
    const update = msg.payload as Partial<GameSettings>
    pendingSettings = { ...pendingSettings, ...update }
    for (const fn of settingsListeners) {
      fn(update)
    }
  } else if (t === 'back:pressed') {
    handleBackPress()
  }
}

function attachDom(route: HostRoute): () => void {
  if (typeof globalThis.addEventListener !== 'function') {
    return () => undefined
  }
  const onMsg = (e: Event): void => {
    const m = parseIncomingMessage((e as MessageEvent).data)
    if (m && (!m.source || m.source === 'contra-expo-host' || m.v === 1)) {
      handlePayload(m, route)
    }
  }
  const onBridge = (e: Event): void => {
    const m = parseIncomingMessage((e as CustomEvent<unknown>).detail)
    if (m?.v === 1 && typeof m.type === 'string') {
      handlePayload(m, route)
    }
  }
  const pause = (): void => route.setLifecycle('background')
  const resume = (): void => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      route.setLifecycle('active')
    }
  }
  const onVis = (): void =>
    route.setLifecycle(document.visibilityState === 'hidden' ? 'background' : 'active')
  const winEvs: [string, EventListener][] = [
    ['message', onMsg],
    ['ow-bridge', onBridge],
    ['pagehide', pause],
    ['pageshow', resume],
    ['blur', pause],
    ['focus', resume],
  ]
  const docEvs: [string, EventListener][] = [
    ['visibilitychange', onVis],
    ['freeze', pause],
    ['resume', resume],
    ['message', onMsg],
  ]
  for (const [ev, fn] of winEvs) {
    globalThis.addEventListener(ev, fn)
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    for (const [ev, fn] of docEvs) {
      document.addEventListener(ev, fn)
    }
  }
  return () => {
    if (typeof globalThis.removeEventListener === 'function') {
      for (const [ev, fn] of winEvs) {
        globalThis.removeEventListener(ev, fn)
      }
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      for (const [ev, fn] of docEvs) {
        document.removeEventListener(ev, fn)
      }
    }
  }
}

function createBridge(): GameHostBridge {
  detachDom?.()
  detachDom = null
  const isExpo = getWebViewBridge() !== null
  const cache = new Map<string, string>()
  const pending = new Map<string, (msg: IncomingHostMessage) => void>()
  const lifeSubs = new Set<(s: AppLifecycleState) => void>()
  const viewSubs = new Set<(i: SafeAreaInsets) => void>()
  let seq = 0
  let life: AppLifecycleState =
    typeof document !== 'undefined' && document.visibilityState === 'hidden'
      ? 'background'
      : 'active'
  let insets: SafeAreaInsets = { ...ZERO_INSETS }

  const boot = readExpoBootstrap()
  if (boot?.storage && typeof boot.storage === 'object') {
    hydrateMemoryAndStorage(Object.entries(boot.storage), cache)
  }
  const bootInsets = boot?.safeArea ? sanitizeInsets(boot.safeArea) : null
  if (bootInsets) {
    insets = bootInsets
    applySafeAreaCssVars(bootInsets)
  }
  if (boot?.settings && typeof boot.settings === 'object') {
    pendingSettings = boot.settings
  }

  const setLifecycle = (next: AppLifecycleState): void => {
    if (life === next) {
      return
    }
    life = next
    for (const fn of lifeSubs) {
      fn(next)
    }
  }
  const setInsets = (next: SafeAreaInsets): void => {
    insets = next
    applySafeAreaCssVars(next)
    for (const fn of viewSubs) {
      fn(next)
    }
  }
  detachDom = attachDom({ cache, pending, setLifecycle, setInsets })

  const request = <T = unknown>(type: string, payload?: unknown): Promise<T> => {
    if (!getWebViewBridge()) {
      return Promise.reject(new Error('no native bridge'))
    }
    const id = `r${++seq}`
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`bridge ${type} timed out`))
      }, 10_000)
      pending.set(id, (msg) => {
        clearTimeout(timer)
        if (msg.ok === false) {
          reject(new Error(typeof msg.payload === 'string' ? msg.payload : `bridge ${type} failed`))
        } else {
          resolve(msg.payload as T)
        }
      })
      sendHostMessage(type, payload, id)
    })
  }

  return {
    kind: isExpo ? 'expo-webview' : 'web',
    storage: createStorageAdapter(cache, isExpo),
    haptics: createHapticsAdapter(isExpo),
    lifecycle: { getState: () => life, subscribe: (fn) => subSet(lifeSubs, fn) },
    viewport: { getSafeAreaInsets: () => insets, subscribe: (fn) => subSet(viewSubs, fn) },
    auth: {
      async getAccessToken() {
        if (!getWebViewBridge()) {
          return (await webTokenProvider?.()) ?? null
        }
        try {
          const tok = await request<unknown>('auth:accessToken')
          return typeof tok === 'string' ? tok : null
        } catch {
          return null
        }
      },
      async signIn(purpose) {
        if (getWebViewBridge()) {
          await request('auth:signIn', { purpose })
        }
      },
    },
    share: (p) =>
      getWebViewBridge() ? request('share', p).then(() => undefined) : performWebShare(p),
    openExternal: (url) =>
      getWebViewBridge()
        ? sendHostMessage('navigation:openExternal', { url })
        : performWebOpenExternal(url),
    reportError: (p) => sendHostMessage('game:error', p),
    notifyFirstFrame: (gameId) => {
      if (!firstFrameSent.has(gameId)) {
        firstFrameSent.add(gameId)
        sendHostMessage('game:firstFrame', { gameId })
      }
    },
    postEvent: (type, payload) => sendHostMessage(type, payload),
    request,
  }
}

export function initHostBridge(
  gameId?: string,
  options?: { readonly orientation?: PreferredOrientation },
): GameHostBridge {
  activeBridge ??= createBridge()
  if (gameId) {
    activeBridge.postEvent('game:ready', { gameId, orientation: options?.orientation ?? 'any' })
  }
  return activeBridge
}

export function getHostBridge(): GameHostBridge {
  activeBridge ??= createBridge()
  return activeBridge
}

export function setHostBridge(bridge: GameHostBridge): void {
  detachDom?.()
  detachDom = null
  activeBridge = bridge
}

export function resetHostBridgeForTests(): void {
  detachDom?.()
  detachDom = null
  activeBridge = null
  firstFrameSent.clear()
  pendingSettings = null
  settingsListeners.clear()
  hydrateListeners.clear()
  backListeners.length = 0
}
