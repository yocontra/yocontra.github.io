export type AudioSessionMode = 'ambient' | 'playback'

interface AudioSessionLike {
  type: string
}

let sessionMode: AudioSessionMode | null = null

/**
 * Sets the iOS 17.4+ audio session type (`playback` plays through the Ring/Silent switch).
 * Skips redundant writes because assigning the same mode can interrupt active iOS playback.
 */
export function setAudioSessionMode(mode: AudioSessionMode): void {
  if (sessionMode === mode || typeof navigator === 'undefined') {
    return
  }
  const session: unknown = Reflect.get(navigator, 'audioSession')
  if (typeof session === 'object' && session !== null && 'type' in session) {
    try {
      ;(session as AudioSessionLike).type = mode
      sessionMode = mode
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
