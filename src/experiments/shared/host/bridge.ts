import type { AppLifecycleState, GameSettings, SafeAreaInsets } from '../types.ts'

export type HostBridgeKind = 'web' | 'expo-webview' | 'native'

export type HapticImpactStyle = 'light' | 'medium' | 'heavy'
export type HapticNotificationStyle = 'success' | 'warning' | 'error'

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

export interface GameHostBridge {
  readonly kind: HostBridgeKind
  readonly storage: StorageAdapter
  readonly haptics: HapticsAdapter
  readonly lifecycle: LifecycleAdapter
  readonly viewport: ViewportAdapter
  postEvent: (type: string, payload?: unknown) => void
}

interface HostEnvelope {
  readonly source: 'contra-game'
  readonly version: 1
  readonly type: string
  readonly payload?: unknown
}

interface IncomingHostMessage {
  readonly source?: string
  readonly type?: string
  readonly payload?: unknown
}

interface ReactNativeWebViewLike {
  postMessage: (data: string) => void
}

const ZERO_INSETS: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 }

function getWebViewBridge(): ReactNativeWebViewLike | null {
  const candidate = Reflect.get(globalThis, 'ReactNativeWebView') as
    | Partial<ReactNativeWebViewLike>
    | undefined
  if (candidate && typeof candidate.postMessage === 'function') {
    return candidate as ReactNativeWebViewLike
  }
  return null
}

function sendHostMessage(type: string, payload?: unknown): void {
  const rn = getWebViewBridge()
  if (!rn) {
    return
  }
  const envelope: HostEnvelope = {
    source: 'contra-game',
    version: 1,
    type,
    ...(payload === undefined ? {} : { payload }),
  }
  try {
    rn.postMessage(JSON.stringify(envelope))
  } catch {
    // Ignore serialization or detached WebView errors.
  }
}

function applySafeAreaCssVars(insets: SafeAreaInsets): void {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  root.style.setProperty('--game-safe-top', `${Math.max(0, insets.top)}px`)
  root.style.setProperty('--game-safe-right', `${Math.max(0, insets.right)}px`)
  root.style.setProperty('--game-safe-bottom', `${Math.max(0, insets.bottom)}px`)
  root.style.setProperty('--game-safe-left', `${Math.max(0, insets.left)}px`)
}

function readBrowserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function isCoarseTouchDevice(): boolean {
  return (
    typeof globalThis.matchMedia === 'function' &&
    globalThis.matchMedia('(pointer: coarse)').matches
  )
}

function createIosSwitchHapticTrigger(): () => void {
  let iosLabel: HTMLLabelElement | null = null
  return () => {
    if (typeof document === 'undefined' || !isCoarseTouchDevice()) {
      return
    }
    try {
      if (!iosLabel?.isConnected) {
        const label = document.createElement('label')
        label.setAttribute('aria-hidden', 'true')
        label.style.position = 'fixed'
        label.style.left = '0'
        label.style.top = '0'
        label.style.width = '0'
        label.style.height = '0'
        label.style.overflow = 'hidden'
        label.style.opacity = '0'
        label.style.pointerEvents = 'none'

        const input = document.createElement('input')
        input.type = 'checkbox'
        input.setAttribute('switch', '')
        input.tabIndex = -1
        label.appendChild(input)
        document.body.appendChild(label)
        iosLabel = label
      }
      iosLabel.click()
    } catch {
      // Ignore restricted or non-iOS realms.
    }
  }
}

function fireBrowserVibrate(pattern: number | number[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false
  }
  try {
    navigator.vibrate(pattern)
    return true
  } catch {
    return false
  }
}

function parseIncomingMessage(raw: unknown): IncomingHostMessage | null {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown
      return parsed && typeof parsed === 'object' ? (parsed as IncomingHostMessage) : null
    } catch {
      return null
    }
  }
  return raw && typeof raw === 'object' ? (raw as IncomingHostMessage) : null
}

function sanitizeInsets(raw: unknown): SafeAreaInsets | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Partial<Record<keyof SafeAreaInsets, unknown>>
  const toPx = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0
  return {
    top: toPx(obj.top),
    right: toPx(obj.right),
    bottom: toPx(obj.bottom),
    left: toPx(obj.left),
  }
}

function impactDurationMs(style: HapticImpactStyle): number {
  if (style === 'heavy') {
    return 28
  }
  if (style === 'medium') {
    return 16
  }
  return 10
}

function notificationPattern(style: HapticNotificationStyle): number[] {
  if (style === 'error') {
    return [28, 28, 28]
  }
  if (style === 'warning') {
    return [16, 26, 20]
  }
  return [12, 18, 26]
}

const settingsListeners = new Set<(settings: Partial<GameSettings>) => void>()

/** Subscribes to host-pushed settings updates (used by Expo native shells). */
export function subscribeHostSettings(
  listener: (settings: Partial<GameSettings>) => void,
): () => void {
  settingsListeners.add(listener)
  return () => {
    settingsListeners.delete(listener)
  }
}

function hydrateMemoryAndStorage(
  entries: [string, unknown][],
  memoryCache: Map<string, string>,
): void {
  const store = readBrowserStorage()
  for (const [k, v] of entries) {
    if (typeof v !== 'string') {
      continue
    }
    memoryCache.set(k, v)
    try {
      store?.setItem(k, v)
    } catch {
      // Ignore quota issues during hydration.
    }
  }
}

function createStorageAdapter(memoryCache: Map<string, string>): StorageAdapter {
  return {
    getItem(key) {
      if (memoryCache.has(key)) {
        return memoryCache.get(key) ?? null
      }
      const store = readBrowserStorage()
      if (!store) {
        return null
      }
      try {
        const value = store.getItem(key)
        if (value !== null) {
          memoryCache.set(key, value)
        }
        return value
      } catch {
        return null
      }
    },
    setItem(key, value) {
      memoryCache.set(key, value)
      try {
        readBrowserStorage()?.setItem(key, value)
      } catch {
        // Storage full or restricted; keep in memory cache.
      }
      sendHostMessage('storage:set', { key, value })
    },
    removeItem(key) {
      memoryCache.delete(key)
      try {
        readBrowserStorage()?.removeItem(key)
      } catch {
        // Ignore restricted storage.
      }
      sendHostMessage('storage:remove', { key })
    },
  }
}

function createHapticsAdapter(isExpoWebView: boolean): HapticsAdapter {
  const triggerIosSwitch = createIosSwitchHapticTrigger()
  return {
    impact(style) {
      if (isExpoWebView) {
        sendHostMessage('haptics:impact', { style })
        return
      }
      if (!fireBrowserVibrate(impactDurationMs(style))) {
        triggerIosSwitch()
      }
    },
    notification(style) {
      if (isExpoWebView) {
        sendHostMessage('haptics:notification', { style })
        return
      }
      if (!fireBrowserVibrate(notificationPattern(style))) {
        triggerIosSwitch()
      }
    },
    selection() {
      if (isExpoWebView) {
        sendHostMessage('haptics:selection')
        return
      }
      if (!fireBrowserVibrate(8)) {
        triggerIosSwitch()
      }
    },
    vibrate(pattern) {
      if (isExpoWebView) {
        sendHostMessage('haptics:vibrate', { pattern })
        return
      }
      if (!fireBrowserVibrate(pattern)) {
        triggerIosSwitch()
      }
    },
  }
}

/** Creates the default browser / Expo WebView bridge. */
export function createWebOrExpoBridge(): GameHostBridge {
  const isExpoWebView = getWebViewBridge() !== null
  const memoryCache = new Map<string, string>()
  const lifecycleListeners = new Set<(state: AppLifecycleState) => void>()
  const viewportListeners = new Set<(insets: SafeAreaInsets) => void>()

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

  const handleHostPayload = (msg: IncomingHostMessage): void => {
    if (msg.type === 'lifecycle:pause') {
      setLifecycle('background')
    } else if (msg.type === 'lifecycle:resume') {
      setLifecycle('active')
    } else if (msg.type === 'safeArea:update') {
      const insets = sanitizeInsets(msg.payload)
      if (insets) {
        setInsets(insets)
      }
    } else if (msg.type === 'storage:hydrate' && msg.payload && typeof msg.payload === 'object') {
      hydrateMemoryAndStorage(Object.entries(msg.payload as Record<string, unknown>), memoryCache)
    } else if (msg.type === 'settings:update' && msg.payload && typeof msg.payload === 'object') {
      const next = msg.payload as Partial<GameSettings>
      for (const listener of settingsListeners) {
        listener(next)
      }
    }
  }

  if (typeof globalThis.addEventListener === 'function') {
    const onMessage = (event: MessageEvent): void => {
      const msg = parseIncomingMessage(event.data)
      if (!msg || (msg.source && msg.source !== 'contra-expo-host')) {
        return
      }
      handleHostPayload(msg)
    }
    globalThis.addEventListener('message', onMessage)
    globalThis.addEventListener('pagehide', () => setLifecycle('background'))
    globalThis.addEventListener('blur', () => setLifecycle('background'))
    globalThis.addEventListener('focus', () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        setLifecycle('active')
      }
    })
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        setLifecycle(document.visibilityState === 'hidden' ? 'background' : 'active')
      })
      document.addEventListener('message', onMessage as EventListener)
    }
  }

  return {
    kind: isExpoWebView ? 'expo-webview' : 'web',
    storage: createStorageAdapter(memoryCache),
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
    postEvent: (type, payload) => {
      sendHostMessage(type, payload)
    },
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
