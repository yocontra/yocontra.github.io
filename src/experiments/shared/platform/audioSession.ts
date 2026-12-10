import { getHostBridge } from '../host/bridge.ts'
import type { AudioSessionState } from '../host/protocol.ts'

export type AudioSessionMode = 'ambient' | 'playback'

interface AudioSessionLike {
  type: string
}

let sessionMode: AudioSessionMode = 'playback'
let appliedSessionMode: AudioSessionMode | null = null
let lastReportedState: AudioSessionState | null = null

/** Emits deduplicated `audio:state` updates so Expo hosts can coordinate native audio sessions. */
export function reportAudioSessionState(partial: Partial<AudioSessionState>): void {
  const next: AudioSessionState = {
    active: partial.active ?? lastReportedState?.active ?? false,
    muted: partial.muted ?? lastReportedState?.muted ?? false,
    mode: partial.mode ?? sessionMode,
  }
  if (
    lastReportedState &&
    lastReportedState.active === next.active &&
    lastReportedState.muted === next.muted &&
    lastReportedState.mode === next.mode
  ) {
    return
  }
  lastReportedState = next
  getHostBridge().postEvent('audio:state', next)
}

/**
 * Sets the iOS 17.4+ audio session type (`playback` plays through the Ring/Silent switch).
 * Skips redundant writes because assigning the same mode can interrupt active iOS playback.
 */
export function setAudioSessionMode(mode: AudioSessionMode): void {
  sessionMode = mode
  reportAudioSessionState({ mode })
  if (appliedSessionMode === mode || typeof navigator === 'undefined') {
    return
  }
  const session: unknown = Reflect.get(navigator, 'audioSession')
  if (typeof session === 'object' && session !== null && 'type' in session) {
    try {
      ;(session as AudioSessionLike).type = mode
      appliedSessionMode = mode
    } catch {
      // Ignore read-only audioSession implementations.
    }
  }
}

/** Plays a 1-sample silent buffer to finish unlocking WebAudio on older WebKit builds. */
export function playUnlockSilence(ctx: AudioContext): void {
  try {
    const src = ctx.createBufferSource()
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    // Ignore unlock silence errors before user activation.
  }
}
