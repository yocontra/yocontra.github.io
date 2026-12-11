/**
 * Player settings that live outside a run, per device: music and effects volume, vibration,
 * reduced motion and graphics quality. Stored under `ow.settings.v1` in localStorage, wrapped
 * (private windows and blocked storage fall back to the defaults and just don't remember).
 */
import {
  type GameHostBridge,
  getHostBridge,
  subscribeStorageHydrate,
} from '../shared/host/bridge.ts'
import { asRecord, readBool } from '../shared/utils/validate.ts'
export type Graphics = 'auto' | 'low' | 'high'
export interface Settings {
  /** Music bus, 0..1. */
  music: number
  /** Effects bus (shots and the street; the bell ignores every slider), 0..1. */
  sfx: number
  /** Voices (barks, taunts, grunts), 0..1. */
  voice: number
  /** Other players' proximity voice, 0..1. */
  voiceChatVolume: number
  /** Opt-in proximity chat (off until the player asks for it). */
  voiceChat: boolean
  /** Hold to talk (true) or an open microphone. */
  voicePushToTalk: boolean
  /** Buzz on your own shot and on a hit (never on the call). */
  vibration: boolean
  /** iOS: play through the Ring/Silent switch (`playback` vs `ambient`). */
  silentAudio: boolean
  /** Renderer tier: auto picks by device; low and high force it. Applies on the next load. */
  graphics: Graphics
}
export const DEFAULT_SETTINGS: Readonly<Settings> = {
  music: 0.8,
  sfx: 1,
  voice: 1,
  voiceChatVolume: 1,
  voiceChat: false,
  voicePushToTalk: true,
  vibration: true,
  silentAudio: true,
  graphics: 'auto',
}
const KEY = 'ow.settings.v1'
const GRAPHICS: readonly Graphics[] = ['auto', 'low', 'high']
const unit = (v: unknown, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d
function read(): Settings {
  let raw: unknown = null
  try {
    const s = getHostBridge().storage.getItem(KEY)
    raw = s ? JSON.parse(s) : null
  } catch {
    // blocked storage or a smudged entry: the defaults
  }
  const v = asRecord(raw) ?? {}
  return {
    music: unit(v.music, DEFAULT_SETTINGS.music),
    sfx: unit(v.sfx, DEFAULT_SETTINGS.sfx),
    voice: unit(v.voice, DEFAULT_SETTINGS.voice),
    voiceChatVolume: unit(v.voiceChatVolume, DEFAULT_SETTINGS.voiceChatVolume),
    voiceChat: readBool(v.voiceChat, DEFAULT_SETTINGS.voiceChat),
    voicePushToTalk: readBool(v.voicePushToTalk, DEFAULT_SETTINGS.voicePushToTalk),
    vibration: readBool(v.vibration, DEFAULT_SETTINGS.vibration),
    silentAudio: readBool(v.silentAudio, DEFAULT_SETTINGS.silentAudio),
    graphics: GRAPHICS.includes(v.graphics as Graphics)
      ? (v.graphics as Graphics)
      : DEFAULT_SETTINGS.graphics,
  }
}
let current: Settings | null = null
let currentBridge: GameHostBridge | null = null
const listeners = new Set<(s: Readonly<Settings>) => void>()
subscribeStorageHydrate((keys) => {
  if (keys.includes(KEY)) {
    currentBridge = getHostBridge()
    current = read()
    for (const cb of listeners) {
      cb(current)
    }
  }
})
export function getSettings(): Readonly<Settings> {
  const bridge = getHostBridge()
  if (!current || currentBridge !== bridge) {
    currentBridge = bridge
    current = read()
  }
  return current
}
export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  const next = { ...getSettings(), [key]: value }
  const bridge = getHostBridge()
  currentBridge = bridge
  current = next
  try {
    bridge.storage.setItem(KEY, JSON.stringify(next))
  } catch {
    // private mode: this visit only
  }
  for (const cb of listeners) {
    cb(next)
  }
}
export function onSettings(cb: (s: Readonly<Settings>) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
/** Switches kept in the run's save (`save.ts` `settings`) that the Settings sheet edits too. */
export type RunFlag = 'reducedMotion' | 'captions' | 'mono' | 'toggleWalk'
let run: { get: (k: RunFlag) => boolean; set: (k: RunFlag, on: boolean) => void } | null = null
/** Hand the switches to the run's save (the one the duel reads). */
export function bindRunFlags(
  get: (k: RunFlag) => boolean,
  set: (k: RunFlag, on: boolean) => void,
): void {
  run = { get, set }
}
/** One switch; unbound, reduced motion follows the system and captions are on. */
export function runFlag(k: RunFlag): boolean {
  if (run) {
    return run.get(k)
  }
  if (k === 'reducedMotion') {
    return (
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }
  return k === 'captions'
}
export function setRunFlag(k: RunFlag, on: boolean): void {
  run?.set(k, on)
  for (const cb of listeners) {
    cb(getSettings())
  }
}
/** Reduced motion, resolved: the player's setting, else the system preference. */
export const reducedMotion = (): boolean => runFlag('reducedMotion')
