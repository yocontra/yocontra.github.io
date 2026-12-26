const STEPS = [2, 1.75, 1.5, 1.25, 1, 0.8] as const
const SLOW = 50
const FAST = 58
const ROUND = 1.5

/** Lowers the number of pixels when the device cannot hold its frame rate, and raises it again when it can. */
const TRIES = 3

export class Quality {
  private at: number
  private readonly top: number
  private time = -2 // the first moments include loading
  private frames = 0
  private good = 0
  private patience = 5
  // A search goes down some steps. With vertical sync one step often changes nothing, but two or three do.
  private from = 0
  private before = 0 // frames for each second when the search began, 0 without a search
  private tries = 0
  private stuck = false // fewer pixels do not help in this room

  constructor(max: number) {
    const i = STEPS.findIndex((s) => s <= max)
    this.top = i < 0 ? STEPS.length - 1 : i
    this.at = this.top
  }

  get ratio(): number {
    return STEPS[this.at] ?? 1
  }

  /** A room loads: these frames do not count, and the new room can need another ratio. */
  rest(): void {
    this.time = -0.8
    this.frames = 0
    this.before = 0
    this.stuck = false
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
    const old = this.at
    this.judge(fps)
    return this.at !== old
  }

  private judge(fps: number): void {
    const last = this.at === STEPS.length - 1
    if (this.before > 0) {
      if (fps >= this.before * 1.08) {
        this.before = 0
      } else if (last || this.tries >= TRIES) {
        // Something else limits the speed. A sharp picture is better then.
        this.before = 0
        this.stuck = true
        this.at = this.from
        return
      } else {
        this.tries++
        this.at++
        return
      }
    }
    if (fps < SLOW && !last && !this.stuck) {
      this.from = this.at
      this.before = fps
      this.tries = 1
      this.good = 0
      this.patience *= 2
      this.at++
      return
    }
    this.good = fps > FAST ? this.good + 1 : 0
    if (this.good >= this.patience && this.at > this.top) {
      this.good = 0
      this.at--
    }
  }
}
