// Turns a track into a carpet runner with gilded edges.
import { BufferAttribute } from 'three'
import type { Track } from '../simulation/track.ts'
import type { ModelShape } from './batch.ts'

export const DECK: number = 0.07 // height of the carpet above the track
const ROW: number = 0.1
const HALF: number = 0.58
const SILL: number = 0.4 // the carpet goes on through the door
const POLISH: number = 4
const CARPET: number = 6
// Layers of textures/surfaces.webp.
const WALNUT = 1
const VELVET = 4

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
    const rows = Math.ceil((track.length + SILL) / ROW) + 1
    for (let i = 0; i < rows; i++) {
      track.at(Math.min(track.length, i * ROW))
      const past = Math.max(0, i * ROW - track.length)
      track.x += track.tx * past
      track.z += track.tz * past
      this.deck(track, i)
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
    this.rig.push(kind === CARPET ? VELVET : WALNUT, 0, 0, 0)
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
}
