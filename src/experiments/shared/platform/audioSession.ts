import { getHostBridge } from '../host/bridge.ts'
import type { AudioSessionState } from '../host/protocol.ts'

export type AudioSessionMode = 'ambient' | 'playback'

let sessionMode: AudioSessionMode = 'playback'
let appliedSessionMode: AudioSessionMode | null = null
let lastReportedState: AudioSessionState | null = null

/** Emits deduplicated `audio:state` updates for native Expo audio coordination. */
export function reportAudioSessionState(partial: Partial<AudioSessionState>): void {
  const next: AudioSessionState = {
    active: partial.active ?? lastReportedState?.active ?? false,
    muted: partial.muted ?? lastReportedState?.muted ?? false,
    mode: partial.mode ?? sessionMode,
  }
  if (
    lastReportedState?.active === next.active &&
    lastReportedState.muted === next.muted &&
    lastReportedState.mode === next.mode
  ) {
    return
  }
  lastReportedState = next
  getHostBridge().postEvent('audio:state', next)
}

/** Sets the iOS 17.4+ audio session type without redundant interrupting writes. */
export function setAudioSessionMode(mode: AudioSessionMode): void {
  sessionMode = mode
  reportAudioSessionState({ mode })
  if (appliedSessionMode === mode || typeof navigator === 'undefined') {
    return
  }
  const session: unknown = Reflect.get(navigator, 'audioSession')
  if (typeof session === 'object' && session !== null && 'type' in session) {
    try {
      ;(session as { type: string }).type = mode
      appliedSessionMode = mode
    } catch {
      // Ignore read-only audioSession implementations.
    }
  }
}

/** Plays a 1-sample silent buffer to finish unlocking WebAudio on older WebKit. */
export function playUnlockSilence(ctx: AudioContext): void {
  try {
    const src = ctx.createBufferSource()
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    // Ignore pre-activation unlock errors.
  }
}
