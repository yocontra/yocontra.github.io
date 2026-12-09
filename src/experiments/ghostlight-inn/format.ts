// ============================================================================
// Consistent UI Number Formatting Helpers
// ============================================================================
const INT_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

/** Formats any integer/score/currency consistently with thousands separators (e.g. 1,250). */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return INT_FORMATTER.format(Math.round(value))
}

/** Formats a signed delta with consistent grouping (e.g. +1,250 or -16). */
export function formatSignedNumber(value: number): string {
  if (!Number.isFinite(value)) return '+0'
  const rounded = Math.round(value)
  return `${rounded >= 0 ? '+' : '-'}${INT_FORMATTER.format(Math.abs(rounded))}`
}

/** Formats a 0–100 percentage cleanly as a whole integer (e.g. 85%). */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%'
  return `${Math.max(0, Math.min(100, Math.round(value)))}%`
}

/** Formats a countdown in seconds as M:SS with zero-padded seconds (e.g. 1:10, 0:08). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

/** Formats a score/streak multiplier cleanly using the typographic × sign (e.g. 2×, 2.2×). */
export function formatMultiplier(value: number): string {
  if (!Number.isFinite(value)) return '1×'
  const clean = Math.round(value * 10) / 10
  return Number.isInteger(clean) ? `${clean}×` : `${clean.toFixed(1)}×`
}

/** Formats a current/max counter pair consistently (e.g. 3/8, 1,200/2,000). */
export function formatRatio(current: number, max: number): string {
  return `${formatNumber(current)}/${formatNumber(max)}`
}
