/**
 * Mobile audio unlock (spec §11.1):
 *
 * - Resumes the `AudioContext` inside the first `pointerup`/`touchend`/`keydown` (iOS only allows
 *   it there), and plays one silent sample so old WebKit fully unlocks.
 * - Handles `state === 'interrupted'` (a call, Siri) by resuming on the next gesture.
 * - Suspends while the page is hidden, and resumes when it comes back (or on the next gesture if
 *   the browser refuses).
 * - Sets `navigator.audioSession.type` to `'playback'` (a game is audible with the Ring/Silent
 *   switch on; iOS 17.4+) or `'ambient'` (respects the switch) from the player's setting.
 *
 * The DRAW! caption is always shown, so silence never decides a duel.
 */
import {
  type AudioSessionMode,
  playUnlockSilence,
  setAudioSessionMode as setSharedAudioSessionMode,
} from '../../shared/platform/audioSession.ts'
import { onPause, onResume } from './lifecycle.ts'

export type { AudioSessionMode } from '../../shared/platform/audioSession.ts'

const GESTURES = ['pointerup', 'touchend', 'keydown', 'click'] as const
/** Applies the iOS audio session type where supported (Safari 17.4+). No-op elsewhere. */
export function setAudioSessionMode(mode: AudioSessionMode): void {
  setSharedAudioSessionMode(mode)
}
export interface AudioUnlock {
  /** True once a gesture has resumed the context at least once. */
  readonly unlocked: boolean
  dispose: () => void
}
/**
 * Keeps `ctx` running whenever the page is visible and the player has touched it. Call once at
 * boot with the game's single AudioContext.
 */
export function unlockAudio(
  ctx: AudioContext,
  opts: { mode?: AudioSessionMode; onUnlock?: () => void } = {},
): AudioUnlock {
  setAudioSessionMode(opts.mode ?? 'playback')
  let unlocked = false
  let hidden = document.visibilityState === 'hidden'
  let gestureAc: AbortController | null = null
  const disarm = (): void => {
    gestureAc?.abort()
    gestureAc = null
  }
  const onGesture = (): void => {
    if (hidden) {
      return
    }
    void ctx.resume().then(() => {
      if (ctx.state !== 'running') {
        return
      }
      if (!unlocked) {
        unlocked = true
        playUnlockSilence(ctx)
        opts.onUnlock?.()
      }
      disarm()
    })
  }
  const arm = (): void => {
    if (gestureAc) {
      return
    }
    gestureAc = new AbortController()
    for (const ev of GESTURES) {
      globalThis.addEventListener(ev, onGesture, {
        capture: true,
        passive: true,
        signal: gestureAc.signal,
      })
    }
  }
  const onStateChange = (): void => {
    if (ctx.state !== 'running' && !hidden) {
      arm()
    }
  }
  ctx.addEventListener('statechange', onStateChange)
  const offPause = onPause(() => {
    hidden = true
    if (ctx.state === 'running') {
      void ctx.suspend()
    }
  })
  const offResume = onResume(() => {
    hidden = false
    if (!unlocked) {
      arm()
      return
    }
    void ctx
      .resume()
      .catch(() => undefined)
      .then(onStateChange)
  })
  if (ctx.state !== 'running' && !hidden) {
    arm()
  } else if (ctx.state === 'running') {
    unlocked = true
  }
  return {
    get unlocked() {
      return unlocked
    },
    dispose() {
      disarm()
      ctx.removeEventListener('statechange', onStateChange)
      offPause()
      offResume()
    },
  }
}
