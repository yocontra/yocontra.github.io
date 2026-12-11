import { filterNode, gainNode, impulseBuffer, masterLimiterChain } from '../audio/math.ts'
import { type Building, TOWN } from '../ffa/sim/layout.ts'
export type SpaceKind = 'interior' | 'street' | 'open'
export interface Space {
  kind: SpaceKind
  building?: Building['id']
  slap: number
}
const RETURNS: Readonly<Record<SpaceKind, readonly [number, number]>> = {
  interior: [0.55, 0.08],
  street: [0.14, 0.5],
  open: [0.05, 0.1],
}
const OPEN_ECHO = 0.42
interface Near {
  e: number
  w: number
  n: number
  s: number
}
function facades(p: { x: number; z: number }, b: Building, near: Near): void {
  if (p.z > b.z - 2 && p.z < b.z + b.d + 2) {
    if (b.x > p.x) {
      near.e = Math.min(near.e, b.x - p.x)
    } else if (b.x + b.w < p.x) {
      near.w = Math.min(near.w, p.x - b.x - b.w)
    }
  }
  if (p.x > b.x - 2 && p.x < b.x + b.w + 2) {
    if (b.z > p.z) {
      near.s = Math.min(near.s, b.z - p.z)
    } else if (b.z + b.d < p.z) {
      near.n = Math.min(near.n, p.z - b.z - b.d)
    }
  }
}
export function spaceAt(p: { x: number; y: number; z: number }, buildings = TOWN.buildings): Space {
  const inside = buildings.find(
    (b) =>
      b.hollow &&
      p.x > b.x &&
      p.x < b.x + b.w &&
      p.z > b.z &&
      p.z < b.z + b.d &&
      p.y < b.height + 0.5,
  )
  if (inside) {
    return { kind: 'interior', building: inside.id, slap: 0.03 }
  }
  const near: Near = { e: 99, w: 99, n: 99, s: 99 }
  for (const b of buildings) {
    if (b.height >= 3) {
      facades(p, b, near)
    }
  }
  const across = Math.min(near.n + near.s, near.e + near.w)
  return across < 40
    ? { kind: 'street', slap: Math.min(0.24, Math.max(0.05, (across * 2) / 343)) }
    : { kind: 'open', slap: OPEN_ECHO }
}

export class SpaceReturns {
  readonly master: GainNode
  readonly mute: GainNode
  readonly room: GainNode
  readonly slap: DelayNode
  private readonly roomOut: GainNode
  private readonly slapOut: GainNode
  private readonly ctx: AudioContext
  constructor(ctx: AudioContext, space: Space) {
    this.ctx = ctx
    this.master = masterLimiterChain(ctx, -12, 2).master
    this.mute = gainNode(ctx, 0)
    const convolver = ctx.createConvolver()
    convolver.buffer = impulseBuffer(ctx, 1.3, { lpMix: 0.55, pow: 3, fadeIn: 300 })
    this.room = ctx.createGain()
    this.roomOut = gainNode(ctx, 0, this.master)
    this.room.connect(convolver).connect(this.roomOut)
    this.slap = ctx.createDelay(0.6)
    const band = filterNode(ctx, 'bandpass', 1300, 0.5)
    this.slapOut = gainNode(ctx, 0, this.master)
    this.slap.connect(band).connect(this.slapOut)
    band.connect(gainNode(ctx, 0.28, this.slap))
    this.apply(space)
  }
  apply(space: Space): void {
    const t = this.ctx.currentTime
    const [room, slap] = RETURNS[space.kind]
    this.roomOut.gain.setTargetAtTime(room, t, 0.2)
    this.slapOut.gain.setTargetAtTime(slap, t, 0.2)
    this.slap.delayTime.setTargetAtTime(space.slap, t, 0.2)
  }
  dispose(): void {
    for (const n of [this.room, this.roomOut, this.slap, this.slapOut, this.master, this.mute]) {
      n.disconnect()
    }
  }
}
