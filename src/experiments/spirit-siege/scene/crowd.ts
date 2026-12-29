/**
 * Effects in one place share a fixed amount of light. One hit or one kill keeps its full look.
 * When a pack falls at the gate, each spark, ring and soul gives way, so the ghosts stay visible.
 */
export interface Glow {
  active: boolean
  x: number
  z: number
  life: number
}

/** `full`: how many of an effect one place shows at full strength. `reach`: the size of a place. */
export interface Crowd {
  full: number
  reach: number
  /** The life of a new effect. The last part of it fades from the count, so no share jumps. */
  life: number
}

export const CROWDS = {
  sparks: { full: 12, reach: 2.4, life: 0.35 },
  rings: { full: 1.6, reach: 3, life: 0.42 },
  souls: { full: 1, reach: 3, life: 0.5 },
  pools: { full: 1.2, reach: 2.2, life: 0.8 },
} satisfies Record<string, Crowd>

/** What is left for the effect at `at`: 1 alone, less for each neighbour, never 0. */
export function crowdShare(items: readonly Glow[], at: number, crowd: Crowd): number {
  const own = items[at]
  if (!own) {
    return 1
  }
  let sum = 1
  for (let i = 0; i < items.length; i++) {
    const o = items[i]
    if (o?.active && i !== at) {
      const [dx, dz] = [o.x - own.x, o.z - own.z]
      const near = 1 - Math.sqrt(dx * dx + dz * dz) / crowd.reach
      if (near > 0) {
        sum += near * Math.min(1, Math.max(0, o.life / crowd.life))
      }
    }
  }
  return Math.min(1, crowd.full / sum)
}
