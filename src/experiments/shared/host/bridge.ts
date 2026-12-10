import type { AppLifecycleState, GameSettings, SafeAreaInsets } from '../types.ts'
import {
  applySafeAreaCssVars,
  createHapticsAdapter,
  createStorageAdapter,
  dispatchSettingsUpdate,
  getWebViewBridge,
  hydrateMemoryAndStorage,
  type IncomingHostMessage,
  parseIncomingMessage,
  performWebShare,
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
  postEvent: (type: string, payload?: unknown) => void
  request: <T = unknown>(type: string, payload?: unknown) => Promise<T>
}

const REQUEST_TIMEOUT_MS = 10_000
const settingsListeners = new Set<(settings: Partial<GameSettings>) => void>()
let webAuthTokenProvider: (() => Promise<string | null>) | null = null

/** Registers the browser token provider used when no native host bridge is active. */
export function setWebAuthTokenProvider(provider: (() => Promise<string | null>) | null): void {
  webAuthTokenProvider = provider
}

/** Subscribes to host-pushed settings updates (used by Expo native shells). */
export function subscribeHostSettings(
  listener: (settings: Partial<GameSettings>) => void,
): () => void {
  settingsListeners.add(listener)
  return () => {
    settingsListeners.delete(listener)
  }
}

interface HostEventRoute {
  readonly memoryCache: Map<string, string>
  readonly pending: Map<string, (msg: IncomingHostMessage) => void>
  readonly setLifecycle: (next: AppLifecycleState) => void
  readonly setInsets: (next: SafeAreaInsets) => void
}

function handleIncomingHostPayload(msg: IncomingHostMessage, route: HostEventRoute): void {
  if (msg.id && route.pending.has(msg.id)) {
    const finish = route.pending.get(msg.id)
    route.pending.delete(msg.id)
    finish?.(msg)
    return
  }
  if (msg.type === 'lifecycle:pause' || msg.type === 'pause') {
    route.setLifecycle('background')
  } else if (msg.type === 'lifecycle:resume' || msg.type === 'resume') {
    route.setLifecycle('active')
  } else if (msg.type === 'safeArea:update' || msg.type === 'safeArea') {
    const insets = sanitizeInsets(msg.payload)
    if (insets) {
      route.setInsets(insets)
    }
  } else if (msg.type === 'storage:hydrate' && msg.payload && typeof msg.payload === 'object') {
    hydrateMemoryAndStorage(
      Object.entries(msg.payload as Record<string, unknown>),
      route.memoryCache,
    )
  } else if (msg.type === 'settings:update' && msg.payload && typeof msg.payload === 'object') {
    dispatchSettingsUpdate(msg.payload as Partial<GameSettings>, settingsListeners)
  }
}

function attachHostDomListeners(route: HostEventRoute): void {
  if (typeof globalThis.addEventListener !== 'function') {
    return
  }
  const onMessage = (event: MessageEvent): void => {
    const msg = parseIncomingMessage(event.data)
    if (!msg || (msg.source && msg.source !== 'contra-expo-host' && msg.v !== 1)) {
      return
    }
    handleIncomingHostPayload(msg, route)
  }
  const onLegacyBridgeEvent = (event: Event): void => {
    const msg = parseIncomingMessage((event as CustomEvent<unknown>).detail)
    if (msg && msg.v === 1 && typeof msg.type === 'string') {
      handleIncomingHostPayload(msg, route)
    }
  }
  const resumeIfVisible = (): void => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      route.setLifecycle('active')
    }
  }
  globalThis.addEventListener('message', onMessage)
  globalThis.addEventListener('ow-bridge', onLegacyBridgeEvent)
  globalThis.addEventListener('pagehide', () => route.setLifecycle('background'))
  globalThis.addEventListener('pageshow', resumeIfVisible)
  globalThis.addEventListener('blur', () => route.setLifecycle('background'))
  globalThis.addEventListener('focus', resumeIfVisible)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      route.setLifecycle(document.visibilityState === 'hidden' ? 'background' : 'active')
    })
    document.addEventListener('freeze', () => route.setLifecycle('background'))
    document.addEventListener('resume', resumeIfVisible)
    document.addEventListener('message', onMessage as EventListener)
  }
}

/** Creates the default browser / Expo WebView bridge. */
export function createWebOrExpoBridge(): GameHostBridge {
  const isExpoWebView = getWebViewBridge() !== null
  const memoryCache = new Map<string, string>()
  const pending = new Map<string, (msg: IncomingHostMessage) => void>()
  const lifecycleListeners = new Set<(state: AppLifecycleState) => void>()
  const viewportListeners = new Set<(insets: SafeAreaInsets) => void>()
  let seq = 0

  let currentLifecycle: AppLifecycleState =
    typeof document !== 'undefined' && document.visibilityState === 'hidden'
      ? 'background'
      : 'active'
  let currentInsets: SafeAreaInsets = { ...ZERO_INSETS }

  const setLifecycle = (next: AppLifecycleState): void => {
    if (currentLifecycle === next) {
      return
    }
    currentLifecycle = next
    for (const listener of lifecycleListeners) {
      listener(next)
    }
  }

  const setInsets = (next: SafeAreaInsets): void => {
    currentInsets = next
    applySafeAreaCssVars(next)
    for (const listener of viewportListeners) {
      listener(next)
    }
  }

  attachHostDomListeners({ memoryCache, pending, setLifecycle, setInsets })

  const request = <T = unknown>(type: string, payload?: unknown): Promise<T> => {
    if (!getWebViewBridge()) {
      return Promise.reject(new Error('no native bridge'))
    }
    const id = `r${++seq}`
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`bridge ${type} timed out`))
      }, REQUEST_TIMEOUT_MS)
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
    kind: isExpoWebView ? 'expo-webview' : 'web',
    storage: createStorageAdapter(memoryCache, isExpoWebView),
    haptics: createHapticsAdapter(isExpoWebView),
    lifecycle: {
      getState: () => currentLifecycle,
      subscribe(listener) {
        lifecycleListeners.add(listener)
        return () => {
          lifecycleListeners.delete(listener)
        }
      },
    },
    viewport: {
      getSafeAreaInsets: () => currentInsets,
      subscribe(listener) {
        viewportListeners.add(listener)
        return () => {
          viewportListeners.delete(listener)
        }
      },
    },
    auth: {
      async getAccessToken() {
        if (!getWebViewBridge()) {
          return (await webAuthTokenProvider?.()) ?? null
        }
        try {
          const token = await request<unknown>('auth:accessToken')
          return typeof token === 'string' ? token : null
        } catch {
          return null
        }
      },
      async signIn(purpose) {
        if (!getWebViewBridge()) {
          return
        }
        await request('auth:signIn', { purpose })
      },
    },
    share: (payload) =>
      getWebViewBridge()
        ? request('share', payload).then(() => undefined)
        : performWebShare(payload),
    postEvent: (type, payload) => {
      sendHostMessage(type, payload)
    },
    request,
  }
}

let activeBridge: GameHostBridge | null = null

/** Initializes (if needed) and returns the active host bridge. */
export function initHostBridge(gameId?: string): GameHostBridge {
  if (!activeBridge) {
    activeBridge = createWebOrExpoBridge()
  }
  if (gameId) {
    activeBridge.postEvent('game:ready', { gameId })
  }
  return activeBridge
}

/** Returns the active host bridge, creating the default web/Expo bridge lazily. */
export function getHostBridge(): GameHostBridge {
  if (!activeBridge) {
    activeBridge = createWebOrExpoBridge()
  }
  return activeBridge
}

/** Replaces the active host bridge (used by native Expo / test harnesses). */
export function setHostBridge(bridge: GameHostBridge): void {
  activeBridge = bridge
}

/** Clears the cached host bridge instance (intended for unit tests). */
export function resetHostBridgeForTests(): void {
  activeBridge = null
}
