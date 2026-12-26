import { DAILY, ENDLESS, LEVELS, TWISTS, WEEKLY } from '../config/levels.ts'
import { director, type Snapshot } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { openLevel, totalStars } from '../platform/save.ts'
import { GearIcon, Star } from './icons.tsx'
import { Button, grouped } from './kit.tsx'
import { useSave } from './useSave.ts'

const RUNS_OPEN = 3

export function TitleScreen({ s }: { readonly s: Snapshot }) {
  const save = useSave()
  const stars = totalStars(save)
  const open = openLevel(save) >= RUNS_OPEN
  const streak = save.dailyStreak > 0 && save.dailyDay >= s.day - 1
  useFirstFocus(s.screen)
  const runs = [
    { mode: DAILY, name: 'Daily', note: streak ? `${save.dailyStreak} day streak` : 'New today' },
    { mode: WEEKLY, name: 'Weekly', note: TWISTS[s.week % TWISTS.length] ?? '' },
    {
      mode: ENDLESS,
      name: 'Endless',
      note: save.endlessBest > 0 ? grouped(save.endlessBest) : 'How long?',
    },
  ]
  return (
    <div className="sp-title">
      <header>
        <Button look="round" label="Settings" onPress={director.openSettings}>
          <GearIcon />
        </Button>
        {stars > 0 && (
          <span className="sp-total">
            <Star on={true} /> {stars} / {LEVELS * 3}
          </span>
        )}
      </header>
      <div className="sp-name">
        <h1>
          Spectral
          <br />
          Sort
        </h1>
        <p>The Procession</p>
      </div>
      <nav>
        <Button look="main" first={true} onPress={() => director.openMap()}>
          {stars > 0 ? 'Continue' : 'Begin'}
        </Button>
        <div className="sp-runs">
          {runs.map((r) => (
            <Button key={r.name} disabled={!open} onPress={() => director.startRun(r.mode)}>
              {r.name}
              {open && <small>{r.note}</small>}
            </Button>
          ))}
        </div>
        {!open && <p className="sp-note">Win three levels to open these</p>}
      </nav>
    </div>
  )
}
