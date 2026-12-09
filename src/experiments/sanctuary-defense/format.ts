/** Shared numeric formatting helpers. */

/**
 * Consistent human-readable number formatter used across the entire app:
 * - < 1,000: exact integer ("42", "850")
 * - 1,000 – 9,999: comma-grouped integer ("1,250", "9,400")
 * - 10,000+: compact suffix ("12.5K", "150K", "1.4M", "2.1B")
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  if (abs < 1000) return `${sign}${Math.round(abs)}`
  if (abs < 10_000) return `${sign}${Math.round(abs).toLocaleString('en-US')}`
  if (abs < 1_000_000) {
    const k = abs / 1_000
    const str = k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, '')
    return `${sign}${str}K`
  }
  if (abs < 1_000_000_000) {
    const m = abs / 1_000_000
    const str = m >= 100 ? Math.round(m).toString() : m.toFixed(1).replace(/\.0$/, '')
    return `${sign}${str}M`
  }
  const b = abs / 1_000_000_000
  const str = b >= 100 ? Math.round(b).toString() : b.toFixed(1).replace(/\.0$/, '')
  return `${sign}${str}B`
}

/** Formats a signed delta cleanly (e.g. "+25", "+1,200", "+14.5K"). */
export function formatSignedNumber(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0'
  return value > 0 ? `+${formatNumber(value)}` : formatNumber(value)
}

/** Formats fractional gameplay stats (range, fire rate) consistently without trailing zeroes. */
export function formatDecimal(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '0'
  return Number(value.toFixed(maxDecimals)).toString()
}
