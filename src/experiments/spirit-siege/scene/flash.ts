/**
 * Keeps the game at three flashes in any second or fewer, for players who are sensitive to
 * flashing. The twin of `flash.rs` in the Exact version. All times are in seconds.
 */
import type { ScreenFlashKind } from '../types.ts'
import { FLARE_HOLD } from './world/manorDoor.ts'

/** How long the screen's edge stays lit. A new flash in that time keeps it lit. */
export const EDGE_SECONDS = 0.35

/** The combat light, the screen edge and the manor's flare share the flashes of a second. */
export interface FlashGate {
  /** When the last three flashes started. */
  starts: number[]
  edgeUntil: number
  edgeKind: ScreenFlashKind
  /** Whether the manor may flare for the last breach. */
  breachFlares: boolean
  /** When it last did. */
  breachLitAt: number
}

export const createFlashGate = (): FlashGate => ({
  starts: [-10, -10, -10],
  edgeUntil: 0,
  edgeKind: 'damage',
  breachFlares: true,
  breachLitAt: -10,
})

/**
 * Asks to start a flash now and leave `spare` of the second's three for others. What starts
 * together is one flash.
 */
export function askFlash(gate: FlashGate, now: number, spare = 0): boolean {
  if (gate.starts.some((start) => now - start < 0.04)) {
    return true
  }
  if (gate.starts.filter((start) => now - start < 1.02).length + spare >= 3) {
    return false
  }
  gate.starts = [...gate.starts.slice(1), now]
  return true
}

/** Lights the screen's edge. Gives the kind to show, or null when it must stay dark. */
export function lightEdge(
  gate: FlashGate,
  now: number,
  kind: ScreenFlashKind,
): ScreenFlashKind | null {
  const isLit = now < gate.edgeUntil
  if (!(isLit || askFlash(gate, now))) {
    return null
  }
  // Damage takes over a lit edge; nothing else changes its colour, so that cannot flash.
  if (!isLit || kind === 'damage') {
    gate.edgeKind = kind
  }
  gate.edgeUntil = now + EDGE_SECONDS
  return gate.edgeKind
}

/** A ghost got in: decides whether the manor's flare may start or stay up. */
export function strikeManor(gate: FlashGate, now: number): void {
  gate.breachFlares = now - gate.breachLitAt < FLARE_HOLD || askFlash(gate, now)
  if (gate.breachFlares) {
    gate.breachLitAt = now
  }
}

/** The one light that shots, hits, kills and powers share. */
export interface CombatFlashState {
  intensity: number
  x: number
  y: number
  z: number
  color: string
  /** Seconds the light still keeps its strength. */
  hold: number
  /** Where it glides while it is held: slowly, or the ground it leaves and finds would flash. */
  toward: [number, number, number]
}

export const createCombatFlash = (): CombatFlashState => ({
  intensity: 0,
  x: 0,
  y: 2,
  z: 0,
  color: '#fde047',
  hold: 0,
  toward: [0, 2, 0],
})

/** Lights at least this strong are powers and kills of giants. A weaker one leaves a flash free. */
const STRONG = 40

/**
 * Starts a flash. When the gate is shut, a light that is still up stays up and glides toward the
 * new place instead, so quick fire gives a steady light.
 */
export function strikeLight(
  light: CombatFlashState,
  gate: FlashGate,
  now: number,
  [x, y, z, color, strength]: readonly [number, number, number, string, number],
): void {
  const intensity = Math.min(18, strength * 0.32)
  if (light.intensity < intensity * 0.7 && askFlash(gate, now, strength < STRONG ? 1 : 0)) {
    Object.assign(light, { x, y, z, color, intensity, hold: 0 })
  } else if (light.intensity > 0) {
    light.hold = 0.2
  }
  light.toward = [x, y, z]
}

export function stepLight(light: CombatFlashState, dt: number): void {
  if (light.hold <= 0) {
    light.intensity = Math.max(0, light.intensity - dt * 36)
    return
  }
  light.hold -= dt
  const [x, y, z] = light.toward
  light.x += (x - light.x) * dt * 0.2
  light.y += (y - light.y) * dt * 0.2
  light.z += (z - light.z) * dt * 0.2
}
