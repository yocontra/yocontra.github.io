import { HapticsBaseEngine } from '../../shared/platform/haptics.ts'

type Tone = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'

interface Feel {
  readonly vibe: readonly number[]
  readonly priority: number
  readonly tone?: Tone
}

/** One pattern for each thing that happens. Small things never cut off big things. */
const FEELS = {
  tick: { vibe: [5], priority: 1 },
  join: { vibe: [6], priority: 1, tone: 'light' },
  miss: { vibe: [16], priority: 1, tone: 'light' },
  fire: { vibe: [7, 8, 10], priority: 1, tone: 'light' },
  swap: { vibe: [8, 10, 14], priority: 1, tone: 'light' },
  match: { vibe: [12, 16, 22], priority: 2, tone: 'medium' },
  big: { vibe: [16, 18, 26, 16, 34], priority: 2, tone: 'heavy' },
  chain: { vibe: [14, 18, 20, 18, 24, 18, 40], priority: 2, tone: 'heavy' },
  star: { vibe: [10, 20, 12, 20, 26], priority: 2, tone: 'medium' },
  power: { vibe: [8, 16, 10, 16, 28], priority: 2, tone: 'medium' },
  burst: { vibe: [10, 24, 12, 24, 16, 24, 32], priority: 3, tone: 'heavy' },
  grand: { vibe: [15, 18, 15, 18, 15, 18, 55], priority: 3, tone: 'success' },
  breach: { vibe: [48, 40, 95], priority: 4, tone: 'warning' },
  win: { vibe: [18, 26, 20, 26, 20, 26, 24, 26, 120], priority: 4, tone: 'success' },
  lose: { vibe: [78, 50, 140], priority: 4, tone: 'error' },
} as const satisfies Record<string, Feel>

export type Buzz = keyof typeof FEELS

class SpectralHaptics extends HapticsBaseEngine {
  buzz(name: Buzz): void {
    const { vibe, priority, tone }: Feel = FEELS[name]
    const holdMs = vibe.reduce((sum, ms) => sum + ms, 0) + 10
    const base = { vibe: [...vibe], priority, holdMs }
    if (!tone) {
      this.dispatchSpec({ ...base, nativeSelection: true })
    } else if (tone === 'success' || tone === 'warning' || tone === 'error') {
      this.dispatchSpec({ ...base, nativeNotification: tone })
    } else {
      this.dispatchSpec({ ...base, nativeImpact: tone })
    }
  }
}

export const haptics = new SpectralHaptics()
