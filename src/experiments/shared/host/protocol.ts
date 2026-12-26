import type { AppLifecycleState, GameSettings, SafeAreaInsets } from '../types.ts'

export type ExpoGameId =
  | 'moonbell-manor'
  | 'spirit-siege'
  | 'spectral-sort'
  | 'out-west'
  | 'out-west-frontier'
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

type OutMsg<T extends string, P = undefined> = P extends undefined
  ? HostEnvelope<T>
  : HostEnvelope<T, P>

export type GameToHostMessage =
  | OutMsg<'game:ready', { readonly gameId: string; readonly orientation: PreferredOrientation }>
  | OutMsg<'game:firstFrame', { readonly gameId: string }>
  | OutMsg<'game:state', unknown>
  | OutMsg<'game:error', GameErrorPayload>
  | OutMsg<'game:webglRestored', { readonly gameId: string }>
  | OutMsg<'storage:set', { readonly key: string; readonly value: string }>
  | OutMsg<'storage:remove', { readonly key: string }>
  | OutMsg<'haptics:impact', { readonly style: 'light' | 'medium' | 'heavy' }>
  | OutMsg<'haptics:notification', { readonly style: 'success' | 'warning' | 'error' }>
  | OutMsg<'haptics:selection'>
  | OutMsg<'haptics:vibrate', { readonly pattern: number | number[] }>
  | OutMsg<'audio:state', AudioSessionState>
  | OutMsg<'navigation:openExternal', { readonly url: string }>
  | OutMsg<'navigation:exit', { readonly reason?: string; readonly target?: string }>
  | OutMsg<'share', { readonly title: string; readonly url: string; readonly image?: string }>
  | OutMsg<'auth:accessToken'>
  | OutMsg<'auth:signIn', { readonly purpose: 'login' | 'register' | 'reauth' }>

type InMsg<T extends string, P = undefined> = {
  readonly source?: 'contra-expo-host'
  readonly v?: 1
  readonly type: T
} & (P extends undefined ? unknown : { readonly payload: P })

export type HostToGameMessage =
  | InMsg<'lifecycle:pause'>
  | InMsg<'lifecycle:resume'>
  | InMsg<'safeArea:update', SafeAreaInsets>
  | InMsg<'storage:hydrate', Record<string, string>>
  | InMsg<'settings:update', Partial<GameSettings>>
  | InMsg<'back:pressed'>
  | {
      readonly source?: 'contra-expo-host'
      readonly v?: 1
      readonly id: string
      readonly ok?: boolean
      readonly payload?: unknown
      readonly type?: AppLifecycleState
    }
