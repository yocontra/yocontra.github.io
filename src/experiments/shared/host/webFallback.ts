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

const IMPACT_MS: Record<HapticImpactStyle, number> = { heavy: 28, medium: 16, light: 10 }
const NOTIFY_PATTERN: Record<HapticNotificationStyle, number[]> = {
  error: [28, 28, 28],
  warning: [16, 26, 20],
  success: [12, 18, 26],
}

export function readExpoBootstrap(): ExpoBootstrapPayload | null {
  const raw: unknown = Reflect.get(globalThis, EXPO_BOOTSTRAP_GLOBAL)
  return raw && typeof raw === 'object' ? (raw as ExpoBootstrapPayload) : null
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
  return candidate && typeof candidate.postMessage === 'function'
    ? (candidate as ReactNativeWebViewLike)
    : null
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
    // Ignore detached WebView errors.
  }
}

export function applySafeAreaCssVars(insets: SafeAreaInsets): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
    style.setProperty(`--game-safe-${edge}`, `${Math.max(0, insets[edge])}px`)
  }
}

function readBrowserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function createIosSwitchHapticTrigger(): () => void {
  let iosLabel: HTMLLabelElement | null = null
  return () => {
    const hasTouch =
      (typeof globalThis.matchMedia === 'function' &&
        (globalThis.matchMedia('(pointer: coarse)').matches ||
          globalThis.matchMedia('(any-pointer: coarse)').matches)) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
    if (typeof document === 'undefined' || !hasTouch) {
      return
    }
    try {
      if (!iosLabel?.isConnected) {
        const switchId = '__contra_ios_haptic_switch'
        const label = document.createElement('label')
        label.setAttribute('aria-hidden', 'true')
        label.htmlFor = switchId
        Object.assign(label.style, {
          position: 'fixed',
          left: '-9999px',
          top: '0',
          width: '52px',
          height: '32px',
          opacity: '0.01',
          pointerEvents: 'none',
          zIndex: '-1',
        })
        const input = document.createElement('input')
        input.id = switchId
        input.type = 'checkbox'
        input.setAttribute('switch', '')
        input.tabIndex = -1
        Object.assign(input.style, {
          width: '51px',
          height: '31px',
          margin: '0',
          pointerEvents: 'none',
        })
        label.appendChild(input)
        document.body.appendChild(label)
        iosLabel = label
      }
      iosLabel.click()
    } catch {
      // Ignore non-iOS or restricted realms.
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
  if (typeof raw !== 'string') {
    return raw && typeof raw === 'object' ? (raw as IncomingHostMessage) : null
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as IncomingHostMessage) : null
  } catch {
    return null
  }
}

export function sanitizeInsets(raw: unknown): SafeAreaInsets | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Partial<Record<keyof SafeAreaInsets, unknown>>
  const px = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  return { top: px(obj.top), right: px(obj.right), bottom: px(obj.bottom), left: px(obj.left) }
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
      // Ignore quota errors.
    }
  }
  return keys
}

export function createStorageAdapter(
  memoryCache: Map<string, string>,
  isExpoWebView: boolean,
): StorageAdapter {
  const readMem = (key: string): string | null =>
    isExpoWebView ? (memoryCache.get(key) ?? null) : null
  return {
    getItem(key) {
      const store = readBrowserStorage()
      if (!store) {
        return readMem(key)
      }
      try {
        return store.getItem(key) ?? readMem(key)
      } catch {
        return memoryCache.get(key) ?? null
      }
    },
    setItem(key, value) {
      try {
        readBrowserStorage()?.setItem(key, value)
        if (isExpoWebView) {
          memoryCache.set(key, value)
        }
      } catch {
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
  const emit = (type: string, pattern: number | number[], payload?: unknown): void => {
    if (isExpoWebView) {
      sendHostMessage(type, payload)
    } else if (!fireBrowserVibrate(pattern)) {
      triggerIosSwitch()
    }
  }
  return {
    impact: (style) => emit('haptics:impact', IMPACT_MS[style], { style }),
    notification: (style) => emit('haptics:notification', NOTIFY_PATTERN[style], { style }),
    selection: () => emit('haptics:selection', 8),
    vibrate: (pattern) => emit('haptics:vibrate', pattern, { pattern }),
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
