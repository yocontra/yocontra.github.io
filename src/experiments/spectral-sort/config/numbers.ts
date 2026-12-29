// Each number on the screen goes through one of these. The texts are English, so the marks are too.

/** 18400 is "18,400". */
export const grouped = (v: number): string => v.toLocaleString('en-US')

/** "1 candle", "2 candles". */
export const counted = (v: number, one: string): string =>
  `${grouped(v)} ${one}${v === 1 ? '' : 's'}`
