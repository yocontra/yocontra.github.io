import type { AppLifecycleState, GameSettings, SafeAreaInsets } from '../types.ts'

export type ExpoGameId = 'moonbell-manor' | 'spirit-siege' | 'out-west' | 'out-west-frontier'
export type PreferredOrientation = 'landscape' | 'portrait' | 'any'
export type GameErrorSource = 'webgl-context-lost' | 'canvas-boundary' | 'startup' | 'runtime'

export interface AudioSessionState {
  readonly active: boolean
  readonly muted: boolean
  readonly mode: 'ambient' | 'playback'
}

export interface GameErrorPayload {
  readonly gameId?: string
  readonly source: GameErrorSource
  readonly message: string
  readonly fatal: boolean
}

export interface ExpoBootstrapPayload {
  readonly storage?: Record<string, string>
  readonly safeArea?: Partial<SafeAreaInsets>
  readonly settings?: Partial<GameSettings>
  readonly orientation?: PreferredOrientation
}

/** Global key injected by Expo WebView via `injectedJavaScriptBeforeContentLoaded`. */
export const EXPO_BOOTSTRAP_GLOBAL = '__CONTRA_EXPO_BOOTSTRAP__'

export interface HostEnvelope<TType extends string = string, TPayload = unknown> {
  readonly source: 'contra-game'
  readonly version: 1
  readonly v: 1
  readonly id?: string
  readonly type: TType
  readonly payload?: TPayload
}

export interface IncomingHostMessage {
  readonly source?: string
  readonly v?: number
  readonly id?: string
  readonly ok?: boolean
  readonly type?: string
  readonly payload?: unknown
}

export type GameToHostMessage =
  | HostEnvelope<
      'game:ready',
      { readonly gameId: string; readonly orientation: PreferredOrientation }
    >
  | HostEnvelope<'game:firstFrame', { readonly gameId: string }>
  | HostEnvelope<'game:state', unknown>
  | HostEnvelope<'game:error', GameErrorPayload>
  | HostEnvelope<'game:webglRestored', { readonly gameId: string }>
  | HostEnvelope<'storage:set', { readonly key: string; readonly value: string }>
  | HostEnvelope<'storage:remove', { readonly key: string }>
  | HostEnvelope<'haptics:impact', { readonly style: 'light' | 'medium' | 'heavy' }>
  | HostEnvelope<'haptics:notification', { readonly style: 'success' | 'warning' | 'error' }>
  | HostEnvelope<'haptics:selection'>
  | HostEnvelope<'haptics:vibrate', { readonly pattern: number | number[] }>
  | HostEnvelope<'audio:state', AudioSessionState>
  | HostEnvelope<'navigation:openExternal', { readonly url: string }>
  | HostEnvelope<'navigation:exit', { readonly reason?: string; readonly target?: string }>
  | HostEnvelope<'share', { readonly title: string; readonly url: string; readonly image?: string }>
  | HostEnvelope<'auth:accessToken'>
  | HostEnvelope<'auth:signIn', { readonly purpose: 'login' | 'register' | 'reauth' }>

export type HostToGameMessage =
  | { readonly source?: 'contra-expo-host'; readonly v?: 1; readonly type: 'lifecycle:pause' }
  | { readonly source?: 'contra-expo-host'; readonly v?: 1; readonly type: 'lifecycle:resume' }
  | {
      readonly source?: 'contra-expo-host'
      readonly v?: 1
      readonly type: 'safeArea:update'
      readonly payload: SafeAreaInsets
    }
  | {
      readonly source?: 'contra-expo-host'
      readonly v?: 1
      readonly type: 'storage:hydrate'
      readonly payload: Record<string, string>
    }
  | {
      readonly source?: 'contra-expo-host'
      readonly v?: 1
      readonly type: 'settings:update'
      readonly payload: Partial<GameSettings>
    }
  | { readonly source?: 'contra-expo-host'; readonly v?: 1; readonly type: 'back:pressed' }
  | {
      readonly source?: 'contra-expo-host'
      readonly v?: 1
      readonly id: string
      readonly ok?: boolean
      readonly payload?: unknown
      readonly type?: AppLifecycleState
    }
