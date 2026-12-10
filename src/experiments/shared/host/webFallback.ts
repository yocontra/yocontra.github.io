import type { GameSettings, SafeAreaInsets } from '../types.ts'
import type {
  HapticImpactStyle,
  HapticNotificationStyle,
  HapticsAdapter,
  SharePayload,
  StorageAdapter,
} from './bridge.ts'
import {
  EXPO_BOOTSTRAP_GLOBAL,
  type ExpoBootstrapPayload,
  type HostEnvelope,
  type IncomingHostMessage,
} from './protocol.ts'

export interface ReactNativeWebViewLike {
  postMessage: (data: string) => void
}

export const ZERO_INSETS: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 }

export function readExpoBootstrap(): ExpoBootstrapPayload | null {
  const raw: unknown = Reflect.get(globalThis, EXPO_BOOTSTRAP_GLOBAL)
  if (!raw || typeof raw !== 'object') {
    return null
  }
  return raw as ExpoBootstrapPayload
}

export function performWebOpenExternal(url: string): void {
  if (typeof globalThis.open === 'function') {
    globalThis.open(url, '_blank', 'noopener,noreferrer')
  }
}

export function getWebViewBridge(): ReactNativeWebViewLike | null {
  const candidate = Reflect.get(globalThis, 'ReactNativeWebView') as
    | Partial<ReactNativeWebViewLike>
    | undefined
  if (candidate && typeof candidate.postMessage === 'function') {
    return candidate as ReactNativeWebViewLike
  }
  return null
}

export function sendHostMessage(type: string, payload?: unknown, id?: string): void {
  const rn = getWebViewBridge()
  if (!rn) {
    return
  }
  const envelope: HostEnvelope = {
    source: 'contra-game',
    version: 1,
    v: 1,
    ...(id === undefined ? {} : { id }),
    type,
    ...(payload === undefined ? {} : { payload }),
  }
  try {
    rn.postMessage(JSON.stringify(envelope))
  } catch {
    // Ignore serialization or detached WebView errors.
  }
}

export function applySafeAreaCssVars(insets: SafeAreaInsets): void {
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

export function parseIncomingMessage(raw: unknown): IncomingHostMessage | null {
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

export function sanitizeInsets(raw: unknown): SafeAreaInsets | null {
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

export function hydrateMemoryAndStorage(
  entries: [string, unknown][],
  memoryCache: Map<string, string>,
): string[] {
  const store = readBrowserStorage()
  const keys: string[] = []
  for (const [k, v] of entries) {
    if (typeof v !== 'string') {
      continue
    }
    keys.push(k)
    memoryCache.set(k, v)
    try {
      store?.setItem(k, v)
    } catch {
      // Ignore quota issues during hydration.
    }
  }
  return keys
}

export function createStorageAdapter(
  memoryCache: Map<string, string>,
  isExpoWebView: boolean,
): StorageAdapter {
  const readFallback = (key: string): string | null =>
    isExpoWebView ? (memoryCache.get(key) ?? null) : null
  return {
    getItem(key) {
      const store = readBrowserStorage()
      if (store) {
        try {
          const value = store.getItem(key)
          if (value !== null) {
            return value
          }
          return readFallback(key)
        } catch {
          return memoryCache.get(key) ?? null
        }
      }
      return readFallback(key)
    },
    setItem(key, value) {
      const store = readBrowserStorage()
      if (store) {
        try {
          store.setItem(key, value)
          if (isExpoWebView) {
            memoryCache.set(key, value)
          }
        } catch {
          memoryCache.set(key, value)
        }
      } else if (isExpoWebView) {
        memoryCache.set(key, value)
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

export function createHapticsAdapter(isExpoWebView: boolean): HapticsAdapter {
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

export async function performWebShare(p: SharePayload): Promise<void> {
  if (typeof navigator === 'undefined') {
    return
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: p.title, url: p.url })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
    }
  }
  await navigator.clipboard?.writeText(p.url)
}

export function dispatchSettingsUpdate(
  payload: Partial<GameSettings>,
  listeners: Set<(settings: Partial<GameSettings>) => void>,
): void {
  for (const listener of listeners) {
    listener(payload)
  }
}
