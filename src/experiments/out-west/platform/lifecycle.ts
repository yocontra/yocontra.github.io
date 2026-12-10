/**
 * Pause and resume hooks delegated to `src/experiments/shared/host/bridge.ts`.
 * Subscribes against the current active bridge so tests calling `setHostBridge` work cleanly.
 */
import { type GameHostBridge, getHostBridge } from '../../shared/host/bridge.ts'

type Listener = () => void

const pauseListeners = new Set<Listener>()
const resumeListeners = new Set<Listener>()

let attachedBridge: GameHostBridge | null = null
let unsubscribeBridge: (() => void) | null = null
let lastState: 'active' | 'background' =
  typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'background' : 'active'

function emit(nextPaused: boolean): void {
  const next = nextPaused ? 'background' : 'active'
  if (lastState === next) {
    return
  }
  lastState = next
  for (const cb of nextPaused ? pauseListeners : resumeListeners) {
    try {
      cb()
    } catch (err) {
      console.error('lifecycle listener failed', err)
    }
  }
}

function ensureBridgeSubscription(): void {
  const bridge = getHostBridge()
  if (attachedBridge === bridge && unsubscribeBridge) {
    return
  }
  unsubscribeBridge?.()
  attachedBridge = bridge
  lastState = bridge.lifecycle.getState()
  unsubscribeBridge = bridge.lifecycle.subscribe((next) => {
    emit(next === 'background')
  })
}

/** True while the page is hidden or the app is backgrounded. */
export const isPaused = (): boolean => getHostBridge().lifecycle.getState() === 'background'

/** Called when the page goes to the background. Returns an unsubscribe. */
export function onPause(cb: Listener): () => void {
  ensureBridgeSubscription()
  pauseListeners.add(cb)
  return () => {
    pauseListeners.delete(cb)
  }
}

/** Called when the page comes back. Returns an unsubscribe. */
export function onResume(cb: Listener): () => void {
  ensureBridgeSubscription()
  resumeListeners.add(cb)
  return () => {
    resumeListeners.delete(cb)
  }
}
