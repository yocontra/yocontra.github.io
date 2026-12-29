// Sends the result of a seeded run to other people. Everyone plays the same daily and weekly line.

import { getHostBridge } from '../../shared/host/bridge.ts'
import { DAILY, WEEKLY } from '../config/levels.ts'
import { grouped } from '../config/numbers.ts'

export interface RunResult {
  readonly mode: number
  readonly finalScore: number
  readonly bestCombo: number
  readonly candles: number
  readonly candlesFull: number
}

export const runName = (mode: number): string => {
  if (mode === DAILY) {
    return 'Daily'
  }
  return mode === WEEKLY ? 'Weekly' : 'Endless'
}

/** Two short lines. A candle shows for each one that still burns. */
export function runText(r: RunResult): string {
  const score = grouped(r.finalScore)
  const chain = r.bestCombo > 1 ? ` · chain x${grouped(r.bestCombo)}` : ''
  const candles =
    r.mode === DAILY || r.mode === WEEKLY
      ? `\n${'🕯️'.repeat(r.candles)}${'▫️'.repeat(Math.max(0, r.candlesFull - r.candles))}`
      : ''
  return `Spectral Sort ${runName(r.mode)}: ${score}${chain}${candles}`
}

/** Opens the share sheet, or copies the text when there is none. */
export async function shareRun(r: RunResult): Promise<'shared' | 'copied' | 'failed'> {
  const text = runText(r)
  const url = `${location.origin}${location.pathname}`
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url })
      return 'shared'
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      return 'copied'
    }
    await getHostBridge().share({ title: text, url })
    return 'shared'
  } catch (err) {
    // A player who closes the sheet did nothing wrong.
    return err instanceof DOMException && err.name === 'AbortError' ? 'shared' : 'failed'
  }
}
