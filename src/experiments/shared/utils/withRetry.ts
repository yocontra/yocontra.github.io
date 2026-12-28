/** Runs `load` again after each wait, because a server can refuse one file of hundreds for a moment. */
export async function withRetry<T>(
  load: () => Promise<T>,
  waitsMs: readonly number[] = [400, 1500, 4000],
): Promise<T> {
  for (const wait of waitsMs) {
    try {
      return await load()
    } catch {
      await new Promise((done) => setTimeout(done, wait))
    }
  }
  return load()
}
