import type { SpectralSave } from './save.ts'

// Help for a player who is about to stop. The signs come only from the save on this device. The native game
// has the same rules in `logic/src/care.rs`.

/** Every player can continue this often on one UTC day. */
export const CONTINUES = 3
export const NO_HELP = 0
export const STUCK = 1 // lost the same level again
export const BOUNCE = 2 // left a run before the first win
export const AWAY = 3 // came back after some days
const LOSSES = 2
const DAYS_AWAY = 3

export const continuesLeft = (s: SpectralSave, day: number): number =>
  s.continueDay === day ? Math.max(0, CONTINUES - s.continueUsed) : CONTINUES

export const useContinue = (s: SpectralSave, day: number): SpectralSave => ({
  ...s,
  continueDay: day,
  continueUsed: s.continueDay === day ? s.continueUsed + 1 : 1,
})

/** Keeps help ready for the next campaign level, at most once a day. */
const offer = (s: SpectralSave, help: number, day: number): SpectralSave =>
  s.help !== NO_HELP || s.helpDay === day ? s : { ...s, help, helpDay: day }

export function noteLoss(s: SpectralSave, level: number, day: number): SpectralSave {
  const lossRun = s.lossRun > 0 && s.lossLevel === level ? s.lossRun + 1 : 1
  const next = { ...s, lossLevel: level, lossRun }
  return lossRun >= LOSSES ? offer(next, STUCK, day) : next
}

export const noteWin = (s: SpectralSave): SpectralSave => ({ ...s, lossLevel: 0, lossRun: 0 })

const won = (s: SpectralSave): boolean => s.stars.some((n) => n > 0)

/** A run starts. The mark stays only if the player closes the game before the run ends. */
export const noteBegin = (s: SpectralSave): SpectralSave => ({ ...s, runOpen: won(s) ? 0 : 1 })

export const noteEnd = (s: SpectralSave): SpectralSave => ({ ...s, runOpen: 0 })

export const noteLeave = (s: SpectralSave, day: number): SpectralSave =>
  won(s) ? noteEnd(s) : offer(noteEnd(s), BOUNCE, day)

export const noteDay = (s: SpectralSave, day: number): SpectralSave => {
  const away = s.seenDay > 0 && day - s.seenDay >= DAYS_AWAY
  return s.seenDay === day ? s : { ...(away ? offer(s, AWAY, day) : s), seenDay: day }
}

/** The game opens. A mark from the last visit says that the player closed it in a run. */
export const noteOpen = (s: SpectralSave, day: number): SpectralSave =>
  s.runOpen > 0 ? noteLeave(noteDay(s, day), day) : noteDay(s, day)

/** What the player reads when help waits, or nothing. */
export function helpText(help: number): string {
  if (help === NO_HELP) {
    return ''
  }
  const next = 'Your next level starts with an extra candle and a full bell.'
  return help === AWAY ? `Welcome back. ${next}` : next
}
