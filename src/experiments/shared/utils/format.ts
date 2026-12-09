const INT_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})
const TRAILING_DOT_ZERO_RE = /\.0$/u

/** Formats any integer/score/currency consistently with comma grouping (e.g. `1,250`). */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '0'
  }
  return INT_FORMATTER.format(Math.round(value))
}

/** Formats numbers >= 10,000 with compact suffixes (`12.5K`, `1.4M`, `2.1B`). */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '0'
  }
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  if (abs < 1000) {
    return `${sign}${Math.round(abs)}`
  }
  if (abs < 10_000) {
    return `${sign}${INT_FORMATTER.format(Math.round(abs))}`
  }
  if (abs < 1_000_000) {
    const k = abs / 1000
    const str = k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(TRAILING_DOT_ZERO_RE, '')
    return `${sign}${str}K`
  }
  if (abs < 1_000_000_000) {
    const m = abs / 1_000_000
    const str = m >= 100 ? Math.round(m).toString() : m.toFixed(1).replace(TRAILING_DOT_ZERO_RE, '')
    return `${sign}${str}M`
  }
  const b = abs / 1_000_000_000
  const str = b >= 100 ? Math.round(b).toString() : b.toFixed(1).replace(TRAILING_DOT_ZERO_RE, '')
  return `${sign}${str}B`
}

/** Formats a signed delta with comma grouping (e.g. `+1,250` or `-16`). */
export function formatSignedNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '+0'
  }
  const rounded = Math.round(value)
  return `${rounded >= 0 ? '+' : '-'}${INT_FORMATTER.format(Math.abs(rounded))}`
}

/** Formats a signed delta with compact suffixes above 10,000 (e.g. `+25`, `+14.5K`). */
export function formatSignedCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return '0'
  }
  return value > 0 ? `+${formatCompactNumber(value)}` : formatCompactNumber(value)
}

/** Formats a 0–100 percentage as a whole integer (e.g. `85%`). */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) {
    return '0%'
  }
  return `${Math.max(0, Math.min(100, Math.round(value)))}%`
}

/** Formats a countdown in seconds as `M:SS` with zero-padded seconds (e.g. `1:10`). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

/** Formats a score/streak multiplier cleanly using the typographic `×` sign. */
export function formatMultiplier(value: number): string {
  if (!Number.isFinite(value)) {
    return '1×'
  }
  const clean = Math.round(value * 10) / 10
  return Number.isInteger(clean) ? `${clean}×` : `${clean.toFixed(1)}×`
}

/** Formats a current/max counter pair consistently (e.g. `3/8`, `1,200/2,000`). */
export function formatRatio(current: number, max: number): string {
  return `${formatNumber(current)}/${formatNumber(max)}`
}

/** Formats fractional stats (range, fire rate) without trailing zeroes. */
export function formatDecimal(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) {
    return '0'
  }
  return Number(value.toFixed(maxDecimals)).toString()
}
