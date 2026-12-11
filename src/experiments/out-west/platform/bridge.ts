/**
 * Out West platform facade backed by `src/experiments/shared/host/bridge.ts`.
 * Keeps the existing `platform` object API intact for Out West callers and tests.
 */
import {
  getHostBridge,
  type SharePayload,
  type SignInPurpose,
  setWebAuthTokenProvider,
} from '../../shared/host/bridge.ts'
import { isRecord } from '../contract/validate.ts'
import { onPause, onResume } from './lifecycle.ts'
import { APP_UA, IOS_UA, nativeChannel, onNative, userAgent } from './native.ts'

export type { SharePayload, SignInPurpose } from '../../shared/host/bridge.ts'
export type HapticKind = 'shot' | 'hit' | 'beat'
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}
export interface BridgeEvents {
  pause: undefined
  resume: undefined
  safeArea: Insets
}
export interface BridgeCommands {
  haptic: { kind: HapticKind }
  'tokens.access': undefined
  share: SharePayload
  signIn: { purpose: SignInPurpose }
}
const MAC_PLATFORM = /\bMac/u
export type PlatformKind = 'web' | 'ios-app' | 'android-app'
/** Where access tokens come from: the cookie refresh on the web, the native secure store in the app. */
export interface TokenSource {
  getAccessToken: () => Promise<string | null>
}
export interface Platform {
  readonly kind: PlatformKind
  /** Own shot, being hit, optional heartbeat. Never the call or a fake-out (see haptics.ts). */
  haptic: (kind: HapticKind) => void
  share: (p: SharePayload) => Promise<void>
  /** Current safe-area insets in CSS px (also mirrored into `--sai-*` by viewport.ts). */
  safeArea: () => Insets
  readonly tokens: TokenSource
  /** In the app: opens the system auth session (§11.3). On the web: resolves; use net/auth. */
  signIn: (purpose: SignInPurpose) => Promise<void>
  onPause: (cb: () => void) => () => void
  onResume: (cb: () => void) => () => void
}
/** True inside the Expo WebView shell. */
export const isNativeShell = (): boolean =>
  getHostBridge().kind !== 'web' || (nativeChannel() !== null && APP_UA.test(userAgent()))
/** Detects the shell from the UA token plus the injected channel. */
function detectKind(ua = userAgent(), native = nativeChannel() !== null): PlatformKind {
  const bridgeKind = getHostBridge().kind
  if (!(native && APP_UA.test(ua)) && bridgeKind === 'web') {
    return 'web'
  }
  return IOS_UA.test(ua) ? 'ios-app' : 'android-app'
}
/** True on iPhone/iPad browsers (including iPadOS reporting as a Mac with touch). */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  return (
    IOS_UA.test(navigator.userAgent) ||
    (MAC_PLATFORM.test(navigator.platform) && navigator.maxTouchPoints > 1)
  )
}
const ZERO: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
let nativeInsets: Insets | null = null
function readCssInsets(): Insets {
  if (typeof document === 'undefined') {
    return ZERO
  }
  const style = getComputedStyle(document.documentElement)
  const px = (name: string): number => Number.parseFloat(style.getPropertyValue(name)) || 0
  return {
    top: px('--sai-top'),
    right: px('--sai-right'),
    bottom: px('--sai-bottom'),
    left: px('--sai-left'),
  }
}
/** Native safe-area override, pushed by the app; viewport.ts mirrors it into `--sai-*`. */
export const nativeSafeArea = (): Insets | null => {
  if (nativeInsets) {
    return nativeInsets
  }
  const shared = getHostBridge().viewport.getSafeAreaInsets()
  return shared.top || shared.right || shared.bottom || shared.left ? shared : null
}
onNative('safeArea', (payload) => {
  if (
    isRecord(payload) &&
    ['top', 'right', 'bottom', 'left'].every((k) => typeof payload[k] === 'number')
  ) {
    nativeInsets = payload
    if (typeof globalThis.dispatchEvent === 'function') {
      globalThis.dispatchEvent(new CustomEvent('ow-safe-area'))
    }
  }
})
/** net/auth registers the cookie-refresh token source here (keeps the bridge free of a cycle). */
export function provideWebTokens(source: TokenSource): void {
  setWebAuthTokenProvider(() => source.getAccessToken())
}
export const readStore = (key: string): string | null => {
  try {
    return getHostBridge().storage.getItem(key)
  } catch {
    return null
  }
}
export const writeStore = (key: string, value: string | null): void => {
  try {
    const s = getHostBridge().storage
    if (value === null) {
      s.removeItem(key)
    } else {
      s.setItem(key, value)
    }
  } catch {
    void 0
  }
}
export function readJson<T>(key: string, fallback: T): T {
  const raw = readStore(key)
  if (!raw) {
    return fallback
  }
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
export const writeJson = (key: string, value: unknown): void =>
  writeStore(key, JSON.stringify(value))
const IMPACT = { hit: 'heavy', shot: 'medium', beat: 'light' } as const
function createPlatform(): Platform {
  const b = () => getHostBridge()
  return {
    get kind(): PlatformKind {
      return detectKind()
    },
    haptic: (kind) => {
      if (b().kind !== 'web' || detectKind() !== 'web') {
        b().haptics.impact(IMPACT[kind])
      }
    },
    share: (p) => b().share(p),
    safeArea: () => nativeSafeArea() ?? readCssInsets(),
    tokens: { getAccessToken: () => b().auth.getAccessToken() },
    signIn: (purpose) => b().auth.signIn(purpose),
    onPause,
    onResume,
  }
}
/** The platform this page runs on. */
export const platform: Platform = createPlatform()
