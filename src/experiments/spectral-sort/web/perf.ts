// Rive paints the vector HUD and composites the 3D plate onto one WebGL2
// canvas. Its default backing store is CSS size times devicePixelRatio, which
// is 3x (~3 MP) on iPhones and gets redrawn every frame. Cap the backing scale
// at 2x and a pixel ceiling so phones keep crisp vector edges without paying
// 9x fill; the 3D pass has its own adaptive resolution budget in render.as.

const MAX_CANVAS_PIXELS = 4_200_000
const SLOW_FPS = 55
const WARMUP_MS = 2500
const WINDOW_MS = 1200
const MAX_FRAME_GAP_MS = 250

export function preferredCanvasDpr(canvas: HTMLCanvasElement): number {
  const width = canvas.clientWidth || globalThis.innerWidth || 1
  const height = canvas.clientHeight || globalThis.innerHeight || 1
  let ratio = Math.min(globalThis.devicePixelRatio || 1, 2)
  const budgetRatio = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(width * height, 1))
  if (ratio > budgetRatio) {
    ratio = budgetRatio
  }
  if (ratio < 1) {
    ratio = 1
  }
  return Math.round(ratio * 8) / 8
}

// Fallback for slow phones when the Rive vector HUD and compositing at 2x are
// the remaining cost after the 3D script has already adapted. It only steps
// the backing ratio down (2 -> 1.5 -> 1.25 -> 1), never up, ignoring hidden
// tabs and long frames (resize/GC/compositor hitches) and waiting 2.5 s for
// the script's controller to settle before acting. Two consecutive 1.2 s
// windows below 55 fps trigger a single 0.25 step.
export class CanvasBackingRatio {
  private ratio = 0
  private last = 0
  private acc = 0
  private frames = 0
  private slow = 0
  private readyAt = 0

  start(canvas: HTMLCanvasElement, now: number): number {
    this.ratio = preferredCanvasDpr(canvas)
    this.readyAt = now + WARMUP_MS
    this.slow = 0
    this.resetWindow(now)
    return this.ratio
  }

  resize(canvas: HTMLCanvasElement): number {
    const cap = preferredCanvasDpr(canvas)
    if (this.ratio <= 0 || cap < this.ratio) {
      this.ratio = cap
    }
    return this.ratio
  }

  /** Call once per animation frame. Returns the new DPR when it steps down, otherwise 0. */
  tick(now: number, active: boolean): number {
    if (!active) {
      this.resetWindow(now)
      this.slow = 0
      return 0
    }
    const dt = now - this.last
    this.last = now
    if (dt > MAX_FRAME_GAP_MS || dt < 0) {
      this.acc = 0
      this.frames = 0
      return 0
    }
    if (now < this.readyAt) {
      this.acc = 0
      this.frames = 0
      return 0
    }
    this.acc += dt
    this.frames += 1
    if (this.acc < WINDOW_MS) {
      return 0
    }
    const fps = (this.frames * 1000) / Math.max(this.acc, 1)
    this.acc = 0
    this.frames = 0
    if (fps >= SLOW_FPS) {
      this.slow = 0
      return 0
    }
    this.slow += 1
    if (this.slow < 2 || this.ratio <= 1) {
      return 0
    }
    this.slow = 0
    const next = Math.max(1, Math.round((this.ratio - 0.25) * 8) / 8)
    if (next >= this.ratio - 0.001) {
      return 0
    }
    this.ratio = next
    this.last = now
    return next
  }

  private resetWindow(now: number): void {
    this.last = now
    this.acc = 0
    this.frames = 0
  }
}
