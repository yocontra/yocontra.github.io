// Deterministic random numbers. The same seed gives the same run on every device.
export class Rng {
  private s: number

  constructor(seed: number) {
    const v = (Math.imul(seed, 2_654_435_761) + 1_013_904_223) >>> 0
    this.s = v === 0 ? 1 : v
  }

  next(): number {
    let x = this.s
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    this.s = x >>> 0
    return this.s
  }

  /** Integer in [0, n). */
  int(n: number): number {
    return n <= 1 ? 0 : this.next() % n
  }

  /** Number in [0, 1). */
  unit(): number {
    return this.next() / 4_294_967_296
  }
}
