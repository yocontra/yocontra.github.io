/**
 * Native channel helpers routed through `src/experiments/shared/host/bridge.ts` while preserving
 * Out West's legacy `ow-bridge` CustomEvent listeners and `OutWestApp/<n>` user-agent token.
 */
import { getHostBridge } from '../../shared/host/bridge.ts'
import type { BridgeCommands, BridgeEvents } from './bridge-types.ts'

export const APP_UA = /\bOutWestApp\/\d+/u
export const IOS_UA = /\b(?:iPhone|iPad|iPod)\b|\bOS \d+_\d+ like Mac OS X/u

interface NativeChannel {
  postMessage: (message: string) => void
}

interface BridgeDetail {
  v?: number
  id?: string
  type?: string
  payload?: unknown
}

export function nativeChannel(): NativeChannel | null {
  const rn: unknown = Reflect.get(globalThis, 'ReactNativeWebView')
  if (typeof rn === 'object' && rn !== null && 'postMessage' in rn) {
    const candidate = rn as Partial<NativeChannel>
    if (typeof candidate.postMessage === 'function') {
      return candidate as NativeChannel
    }
  }
  return null
}

export const userAgent = (): string => (typeof navigator === 'undefined' ? '' : navigator.userAgent)

/** Fire-and-forget message to the native side. No-op on the web. */
export function post<K extends keyof BridgeCommands>(type: K, payload?: BridgeCommands[K]): void {
  getHostBridge().postEvent(type, payload)
}

/** Request/response to the native side. Rejects on the web, on timeout, or when native says no. */
export function request<K extends keyof BridgeCommands>(
  type: K,
  payload?: BridgeCommands[K],
): Promise<unknown> {
  return getHostBridge().request(type, payload)
}

/** Subscribes to a native event (`pause`, `resume`, `safeArea`). Returns an unsubscribe. */
export function onNative<K extends keyof BridgeEvents>(
  type: K,
  cb: (payload: BridgeEvents[K]) => void,
): () => void {
  const bridge = getHostBridge()
  if (type === 'pause' || type === 'resume') {
    const target = type === 'pause' ? 'background' : 'active'
    let prev = bridge.lifecycle.getState()
    return bridge.lifecycle.subscribe((next) => {
      if (next === prev) {
        return
      }
      prev = next
      if (next === target) {
        cb(undefined as BridgeEvents[K])
      }
    })
  }

  if (type === 'safeArea') {
    const offViewport = bridge.viewport.subscribe((insets) => {
      cb(insets as BridgeEvents[K])
    })
    const onLegacy = (event: Event): void => {
      const detail = (event as CustomEvent<unknown>).detail as BridgeDetail | undefined
      if (detail?.v === 1 && detail.type === 'safeArea') {
        cb(detail.payload as BridgeEvents[K])
      }
    }
    if (typeof globalThis.addEventListener === 'function') {
      globalThis.addEventListener('ow-bridge', onLegacy)
    }
    return () => {
      offViewport()
      if (typeof globalThis.removeEventListener === 'function') {
        globalThis.removeEventListener('ow-bridge', onLegacy)
      }
    }
  }

  return () => undefined
}
