// Turns a track into a carpet runner with gilded edges, and its hidden parts into stone tunnels.
import { BufferAttribute } from 'three'
import type { Track } from '../simulation/track.ts'
import type { ModelShape } from './batch.ts'

export const DECK: number = 0.07 // height of the carpet above the track
const ROW: number = 0.1
const HALF: number = 0.58
const TUNNEL_R: number = 0.86
const TUNNEL_SIDES: number = 15
const STONES: number = 0.4
const METAL: number = 2
const POLISH: number = 4
const BLOCKS: number = 5
const CARPET: number = 6
// Layers of textures/surfaces.webp.
const WALNUT = 1
const BRASS = 2
const STONE = 3
const VELVET = 4
const LAYER: Readonly<Record<number, number>> = {
  [CARPET]: VELVET,
  [BLOCKS]: STONE,
  [METAL]: BRASS,
}
/** Which joint of the stones each of four rows shows. */
const JOINTS: readonly number[] = [0, 0.5, 1, 0.5]
const RIB_SIDES: readonly number[] = [-1, -1, 0, 0, 1, 1]

export class Carpet {
  readonly shape: ModelShape
  private readonly at: number[] = []
  private readonly normals: number[] = []
  private readonly paint: number[] = []
  private readonly rig: number[] = []
  private readonly kinds: number[] = []
  private readonly index: number[] = []
  private n = 0

  constructor(track: Track) {
    const rows = Math.ceil(track.length / ROW) + 1
    for (let i = 0; i < rows; i++) {
      track.at(Math.min(track.length, i * ROW))
      this.deck(track, i)
    }
    // Tunnels are vaults of stone. They have raised ribs, and a thick arch with a brass rim at each mouth.
    let open = false
    let skin = -1
    const n = Math.ceil(track.length / STONES) + 1
    for (let i = 0; i < n; i++) {
      const d = Math.min(track.length, i * STONES)
      track.at(Math.min(track.length, d + STONES))
      const more = track.hidden && i + 1 < n
      track.at(d)
      if (!track.hidden) {
        open = false
        skin = -1
        continue
      }
      if (!open) {
        this.rib(track, d, 0.16, 1.15, 0.92, BLOCKS)
        this.rib(track, d - 0.17, 0.035, 1.18, 1.0, METAL)
        this.rib(track, d + 0.17, 0.035, 1.1, 1.0, METAL)
      } else if (!more) {
        this.rib(track, d, 0.16, 1.15, 0.92, BLOCKS)
        this.rib(track, d + 0.17, 0.035, 1.18, 1.0, METAL)
        this.rib(track, d - 0.17, 0.035, 1.1, 1.0, METAL)
      } else if (i % 3 === 0) {
        this.rib(track, d, 0.09, 1.075, 0.99, BLOCKS)
      }
      track.at(d)
      skin = this.arch(track, skin, i, 1, 0, BLOCKS, 0.2)
      if (i === 0) {
        this.backWall(track)
      }
      open = true
    }
    this.shape = {
      index: new BufferAttribute(new Uint32Array(this.index), 1),
      attributes: {
        position: new BufferAttribute(new Float32Array(this.at), 3),
        normal: new BufferAttribute(new Float32Array(this.normals), 3),
        uv: new BufferAttribute(new Float32Array(this.n * 2), 2),
        aColor: new BufferAttribute(new Float32Array(this.paint), 4),
        aRig: new BufferAttribute(new Uint8Array(this.rig), 4),
        aKind: new BufferAttribute(new Uint8Array(this.kinds), 4),
      },
    }
    this.at = []
    this.normals = []
    this.paint = []
    this.rig = []
    this.kinds = []
    this.index = []
  }

  /** Closes the tunnel where a path starts, with wedge stones around a middle stone. */
  private backWall(t: Track): void {
    const first = this.n
    const sx = -t.tz
    const sz = t.tx
    const point = (c: number, h: number, r: number, g: number) =>
      this.put(
        t.x + sx * c * TUNNEL_R + t.tx * 0.02,
        t.y + h * 1.42,
        t.z + sz * c * TUNNEL_R + t.tz * 0.02,
        -t.tx,
        0,
        -t.tz,
        BLOCKS,
        r,
        g,
        0.17,
        0.45 + 0.55 * h,
      )
    for (let ring = 0; ring < 2; ring++) {
      const k = ring === 0 ? 1 : 0.45
      for (let i = 0; i <= TUNNEL_SIDES; i++) {
        const a = (i / TUNNEL_SIDES) * Math.PI
        point(Math.cos(a) * k, Math.sin(a) * k, i % 2, ring)
      }
    }
    const inner = first + TUNNEL_SIDES + 1
    const middle = this.n
    point(0, 0.2, 0.5, 0.5)
    for (let i = 0; i < TUNNEL_SIDES; i++) {
      this.quad(first + i, inner + i, inner + i + 1, first + i + 1)
      this.index.push(middle, inner + i, inner + i + 1)
    }
  }

  private put(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    kind: number,
    r: number,
    g: number,
    b: number,
    ao: number,
  ): void {
    this.n++
    this.at.push(x, y, z)
    this.normals.push(nx, ny, nz)
    this.paint.push(Math.sqrt(r), Math.sqrt(g), Math.sqrt(b), ao)
    // The shader takes the texture coordinates of paths from the place in the room.
    this.rig.push(LAYER[kind] ?? WALNUT, 0, 0, 0)
    this.kinds.push(kind, 0, 0, 0)
  }

  private quad(a: number, b: number, c: number, d: number): void {
    const i = this.index
    i.push(a, c, b, a, d, c)
  }

  private deck(t: Track, row: number): void {
    const sx = -t.tz
    const sz = t.tx
    const top = t.y + DECK
    const low = t.y > 0.2 ? t.y - 0.14 : 0.0
    let zig = (row % 8) / 4
    let slow = (row % 16) / 8
    if (zig > 1) {
      zig = 2 - zig
    }
    if (slow > 1) {
      slow = 2 - slow
    }
    this.put(t.x + sx * HALF, top, t.z + sz * HALF, 0, 1, 0, CARPET, 0, zig, slow, 1)
    this.put(t.x - sx * HALF, top, t.z - sz * HALF, 0, 1, 0, CARPET, 1, zig, slow, 1)
    for (let s = 1; s >= -1; s -= 2) {
      this.put(
        t.x + sx * HALF * s,
        top,
        t.z + sz * HALF * s,
        sx * s * 0.8,
        0.6,
        sz * s * 0.8,
        POLISH,
        0.16,
        0.07,
        0.03,
        1,
      )
      this.put(
        t.x + sx * (HALF + 0.07) * s,
        low,
        t.z + sz * (HALF + 0.07) * s,
        sx * s,
        0,
        sz * s,
        POLISH,
        0.12,
        0.05,
        0.02,
        0.5,
      )
    }
    if (row === 0) {
      return
    }
    const b = this.n - 6
    const a = b - 6
    this.quad(a, a + 1, b + 1, b)
    this.quad(a + 2, b + 2, b + 3, a + 3)
    this.quad(a + 4, a + 5, b + 5, b + 4)
  }

  /** A band around the tunnel at a distance: up, across and down again, with hard corners. */
  private rib(t: Track, d: number, half: number, high: number, low: number, kind: number): void {
    let last = -1
    for (let k = 0; k < 6; k++) {
      t.at(Math.max(0, Math.min(t.length, d + (k < 3 ? -half : half))))
      const side: number = RIB_SIDES[k] ?? 0
      last = this.arch(
        t,
        k % 2 === 1 ? last : -1,
        k < 3 ? 0 : 2,
        k === 0 || k === 5 ? low : high,
        side,
        kind,
        0.36,
      )
    }
  }

  /** One row of points over the path, joined to the row that starts at point from. Returns its own first point. side turns the light direction along the path. */
  private arch(
    t: Track,
    from: number,
    row: number,
    size: number,
    side: number,
    kind: number,
    tone: number,
  ): number {
    const first = this.n
    const sx = -t.tz
    const sz = t.tx
    const up = side === 0 ? 1.0 : 0.0
    for (let i = 0; i <= TUNNEL_SIDES; i++) {
      const a = (i / TUNNEL_SIDES) * Math.PI
      const c = Math.cos(a)
      const h = Math.sin(a)
      const ao = 0.35 + 0.65 * h
      const nx = sx * c * up * 0.86 + t.tx * side
      const ny = h * up * 0.99
      const nz = sz * c * up * 0.86 + t.tz * side
      const x = t.x + sx * c * TUNNEL_R * size
      const y = t.y + h * 1.42 * size
      const z = t.z + sz * c * TUNNEL_R * size
      if (kind === METAL) {
        this.put(x, y, z, nx, ny, nz, METAL, 0.8, 0.43, 0.12, ao)
      } else {
        this.put(x, y, z, nx, ny, nz, BLOCKS, i % 2, JOINTS[row % 4] ?? 0, tone, ao)
      }
    }
    for (let i = 0; from >= 0 && i < TUNNEL_SIDES; i++) {
      this.quad(from + i, from + i + 1, first + i + 1, first + i)
    }
    return first
  }
}
