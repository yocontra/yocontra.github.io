import { type HapticPatternSpec, HapticsBaseEngine } from '../../shared/platform/haptics.ts'

export type HapticPattern =
  | 'tap'
  | 'detent'
  | 'stickGrab'
  | 'stickEdge'
  | 'brew'
  | 'serve'
  | 'bell'
  | 'keepsakeReveal'
  | 'keepsakePickup'
  | 'keepsakeReunite'
  | 'calmProp'
  | 'dash'
  | 'dashReady'
  | 'cleanse'
  | 'ectoSquelch'
  | 'hauntAlert'
  | 'fever'
  | 'witchingHour'
  | 'error'
  | 'harmonyHit'
  | 'upgrade'
  | 'victory'

type SpecRow = readonly [
  vibe: number | readonly number[],
  priority: 1 | 2 | 3,
  holdMs: number,
  mode: 's' | 'l' | 'm' | 'h' | 'ok' | 'warn' | 'err',
]

const IMPACT = { l: 'light', m: 'medium', h: 'heavy' } as const
const NOTIF = { ok: 'success', warn: 'warning', err: 'error' } as const

function toSpec([vibe, priority, holdMs, mode]: SpecRow): HapticPatternSpec {
  const base = { vibe: Array.isArray(vibe) ? [...vibe] : (vibe as number), priority, holdMs }
  if (mode === 's') {
    return { ...base, nativeSelection: true }
  }
  if (mode === 'l' || mode === 'm' || mode === 'h') {
    return { ...base, nativeImpact: IMPACT[mode] }
  }
  return { ...base, nativeNotification: NOTIF[mode] }
}

const RAW_PATTERNS: Record<HapticPattern, SpecRow> = {
  detent: [6, 1, 45, 's'],
  stickGrab: [8, 1, 45, 'l'],
  stickEdge: [5, 1, 90, 's'],
  dashReady: [7, 1, 50, 's'],
  ectoSquelch: [[10, 22, 8], 1, 80, 'l'],
  tap: [10, 1, 36, 'l'],
  brew: [[9, 18, 11, 18, 22], 2, 110, 'm'],
  serve: [[12, 20, 20], 2, 110, 'm'],
  dash: [[18, 14, 10], 2, 90, 'm'],
  bell: [[22, 26, 13, 28, 8, 30, 5], 2, 160, 'h'],
  hauntAlert: [[14, 34, 18], 2, 100, 'warn'],
  keepsakeReveal: [[10, 18, 14, 18, 26], 2, 130, 'ok'],
  keepsakePickup: [[12, 16, 20, 14, 10], 2, 120, 'm'],
  cleanse: [[10, 14, 13, 14, 28], 3, 140, 'm'],
  error: [[28, 30, 28], 2, 110, 'err'],
  calmProp: [[34, 72, 16, 52, 9], 3, 210, 'h'],
  keepsakeReunite: [[16, 20, 22, 20, 28, 22, 46], 3, 240, 'ok'],
  fever: [[14, 16, 18, 16, 24, 16, 36], 3, 220, 'ok'],
  witchingHour: [[36, 70, 36], 3, 220, 'warn'],
  harmonyHit: [[48, 32, 34], 3, 180, 'err'],
  upgrade: [[14, 18, 18, 18, 24, 18, 38], 3, 220, 'ok'],
  victory: [[18, 24, 22, 24, 28, 24, 52], 3, 280, 'ok'],
}

const PATTERN_SPECS = Object.fromEntries(
  Object.entries(RAW_PATTERNS).map(([k, v]) => [k, toSpec(v)]),
) as Record<HapticPattern, HapticPatternSpec>

const SERVE_TIER_SPECS = (
  [
    [[12, 20, 20], 3, 110, 'm'],
    [[10, 16, 16, 16, 26], 3, 140, 'm'],
    [[12, 15, 16, 15, 22, 16, 36], 3, 190, 'h'],
    [[12, 14, 16, 14, 22, 14, 28, 16, 42], 3, 230, 'ok'],
  ] as const
).map(toSpec)

class ManorHapticsEngine extends HapticsBaseEngine {
  trigger(pattern: HapticPattern): void {
    this.dispatchSpec(PATTERN_SPECS[pattern])
  }

  /** Combo-escalating serving haptic — gets noticeably richer & punchier as streak climbs! */
  triggerServe(streak: number): void {
    const idx = Math.max(0, Math.min(SERVE_TIER_SPECS.length - 1, Math.floor(streak) - 1))
    this.dispatchSpec(SERVE_TIER_SPECS[idx])
  }
}

export const haptics = new ManorHapticsEngine()

const finite = (n: number): number => (Number.isFinite(n) ? n : 0)

export const toVec3 = (v: { x: number; y: number; z: number }) => ({
  x: finite(v.x),
  y: finite(v.y),
  z: finite(v.z),
})

export function isBodyAlive(body: { isValid: () => boolean } | null | undefined): boolean {
  try {
    return Boolean(body?.isValid())
  } catch {
    return false
  }
}
