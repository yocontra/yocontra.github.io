/** Seconds that do not count: the first ones compile shaders and load models. */
const WARM_UP = 6
/** Seconds of play in one measurement. */
const WINDOW = 3
const LEAST_FPS = 50

/** Says when the frame rate stays below 50 for two measurements. A single long gap,
 * such as a hidden tab, does not count. */
export function createPaceWatch() {
  let warm = WARM_UP
  let seconds = 0
  let frames = 0
  let slow = 0
  return (dt: number): boolean => {
    if (dt > 0.25) {
      return false
    }
    if (warm > 0) {
      warm -= dt
      return false
    }
    seconds += dt
    frames += 1
    if (seconds < WINDOW) {
      return false
    }
    slow = frames / seconds < LEAST_FPS ? slow + 1 : 0
    seconds = 0
    frames = 0
    return slow >= 2
  }
}
