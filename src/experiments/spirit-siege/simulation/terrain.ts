import { mulberry32 } from '../../shared/utils/random.ts'

/**
 * Shared exclusion footprints for all outer-estate storybook landmarks so outer trees,
 * bushes, boulders, and park benches NEVER clip into the Carriage, Well, Shed, Ruin Arch,
 * Gazebo, Scarecrow, or Signpost.
 */
export const OUTER_DIORAMA_EXCLUSIONS: { x: number; z: number; r: number }[] = [
  { x: 14.8, z: 14.2, r: 3.6 },
  { x: -14.6, z: -14.2, r: 2.8 },
  { x: 14.8, z: -14.8, r: 3.8 },
  { x: -20.2, z: -2.5, r: 3.4 },
  { x: 20.8, z: 1.5, r: 3.3 },
  { x: -15.2, z: 13.4, r: 2.9 },
  { x: -19.2, z: 6.8, r: 2.2 },
  { x: -7.0, z: 12.4, r: 2.0 },
  { x: 7.0, z: 12.4, r: 2.0 },
]

const terrainNoiseCache = new Map<number, (x: number, y: number) => number>()

function fadeCurve(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function lerpNum(a: number, b: number, t: number): number {
  return a + t * (b - a)
}

function grad2(h: number, x: number, y: number): number {
  const u = (h & 1) === 0 ? -x : x
  const v = (h & 2) === 0 ? -y : y
  return u + v
}

function getTerrainNoise2D(seed: number): (x: number, y: number) => number {
  const existing = terrainNoiseCache.get(seed)
  if (existing) {
    return existing
  }
  const rng = mulberry32(seed + 77)
  const p = new Uint8Array(512)
  for (let i = 0; i < 256; i++) {
    p[i] = i
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = p[i] ?? 0
    p[i] = p[j] ?? 0
    p[j] = t
  }
  for (let i = 0; i < 256; i++) {
    p[i + 256] = p[i] ?? 0
  }

  const noise2 = (x: number, y: number): number => {
    const xi = Math.floor(x) & 255
    const yi = Math.floor(y) & 255
    const fx = x - Math.floor(x)
    const fy = y - Math.floor(y)
    const u = fadeCurve(fx)
    const v = fadeCurve(fy)
    const a = (p[xi] ?? 0) + yi
    const b = (p[xi + 1] ?? 0) + yi
    return lerpNum(
      lerpNum(grad2(p[a] ?? 0, fx, fy), grad2(p[b] ?? 0, fx - 1, fy), u),
      lerpNum(grad2(p[a + 1] ?? 0, fx, fy - 1), grad2(p[b + 1] ?? 0, fx - 1, fy - 1), u),
      v,
    )
  }

  const fn = (x: number, y: number): number => {
    let sum = 0
    let amp = 0.5
    let freq = 1
    let norm = 0
    for (let i = 0; i < 3; i++) {
      sum += amp * noise2(x * freq, y * freq)
      norm += amp
      amp *= 0.5
      freq *= 2
    }
    return sum / norm
  }
  terrainNoiseCache.set(seed, fn)
  return fn
}

/**
 * Single source of truth for exact terrain elevation Y at any world (x, z).
 * Keeps the playable yard and outer promenade apron flat at Y = 0, then rolls smoothly into hills.
 */
export function getTerrainHeightAt(seed: number, x: number, z: number): number {
  const radial = Math.max(Math.abs(x) / 23.2, Math.abs(z) / 16.8)
  let y = 0
  if (radial > 1.0) {
    const fbm = getTerrainNoise2D(seed)
    const edgeBlend = Math.min(1, (radial - 1.0) / 0.36)
    const smoothBlend = edgeBlend * edgeBlend * (3 - 2 * edgeBlend)
    const hills = (fbm(x * 0.08, z * 0.08) * 0.5 + 0.5) * 3.4
    y = hills * smoothBlend
  }
  const dist = Math.hypot(x, z)
  if (dist > 40) {
    const dropT = (dist - 40) / 12
    y -= dropT * dropT * 4.5
  }
  return y
}
