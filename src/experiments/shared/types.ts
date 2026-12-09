/** Shared 3D coordinate tuple `[x, y, z]`. */
export type Position3D = [number, number, number]

/** Shared top-level run phase across standalone arcade games. */
export type GamePhase = 'START' | 'PLAYING' | 'GAME_OVER' | 'VICTORY' | 'LEVEL_COMPLETE'

/** Shared minimal run state synced between simulation, UI, and host bridge. */
export interface GameState {
  status: GamePhase
  score: number
  level: number
}

/** Persistent user preferences shared across both games. */
export interface GameSettings {
  sfxMuted: boolean
  musicMuted: boolean
  hapticsOn: boolean
  assistOn: boolean
}

/** Safe-area edge insets in CSS pixels (fed by CSS env() or native Expo host). */
export interface SafeAreaInsets {
  top: number
  right: number
  bottom: number
  left: number
}

/** Host application foreground/background state. */
export type AppLifecycleState = 'active' | 'background'
