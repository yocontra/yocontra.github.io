const STEPS = [2, 1.75, 1.5, 1.25, 1, 0.8] as const
const SLOW = 50
const FAST = 58
const ROUND = 1.5

/** Lowers the number of pixels when the device cannot hold its frame rate, and raises it again when it can. */
export class Quality {
  private at: number
  private time = -2 // the first moments include loading
  private frames = 0
  private good = 0
  private patience = 5
  private before = 0
  private stuck = false
  private readonly top: number

  constructor(max: number) {
    this.top = Math.max(
      0,
      STEPS.findIndex((s) => s <= max),
    )
    this.at = this.top
  }

  get ratio(): number {
    return STEPS[this.at] ?? 1
  }

  /** The next frames are not normal, for example while a room loads. */
  rest(): void {
    this.time = -0.8
    this.frames = 0
  }

  /** Counts a frame. Returns true when the ratio changed. */
  frame(dt: number): boolean {
    if (dt > 0.25) {
      return false
    }
    this.time += dt
    if (this.time < 0) {
      return false
    }
    this.frames++
    if (this.time < ROUND) {
      return false
    }
    const fps = this.frames / this.time
    this.time = 0
    this.frames = 0
    if (this.before > 0 && fps < this.before * 1.08 && !this.stuck) {
      // Fewer pixels did not help, so something else limits the speed. A sharp picture is better then.
      this.stuck = true
      this.before = 0
      this.at = Math.max(this.top, this.at - 1)
      return true
    }
    this.before = 0
    if (fps < SLOW && this.at < STEPS.length - 1 && !this.stuck) {
      this.before = fps
      this.good = 0
      this.patience *= 2
      this.at++
      return true
    }
    this.good = fps > FAST ? this.good + 1 : 0
    if (this.good >= this.patience && this.at > this.top) {
      this.good = 0
      this.at--
      return true
    }
    return false
  }
}
