import { ACHIEVEMENTS } from '../config/achievements.ts'
import { DAILY, ENDLESS, LEVELS, TWISTS, WEEKLY } from '../config/levels.ts'
import { grouped } from '../config/numbers.ts'
import { helpText } from '../platform/care.ts'
import { director, type Snapshot } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { openLevel, totalStars, unlockedCount } from '../platform/save.ts'
import { GearIcon, Star, TrophyIcon } from './icons.tsx'
import { Button } from './kit.tsx'
import { useSave } from './useSave.ts'

const RUNS_OPEN = 3

export function TitleScreen({ s }: { readonly s: Snapshot }) {
  const save = useSave()
  const stars = totalStars(save)
  const trophies = unlockedCount(save)
  const open = openLevel(save) >= RUNS_OPEN
  const streak = save.dailyStreak > 0 && save.dailyDay >= s.day - 1
  useFirstFocus(s.screen)
  const runs = [
    {
      mode: DAILY,
      name: 'Daily',
      note: streak ? `${grouped(save.dailyStreak)} day streak` : 'New today',
    },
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
        <div className="sp-header-actions">
          <Button look="round" label="Settings" onPress={director.openSettings}>
            <GearIcon />
          </Button>
          <Button
            look="round"
            label={`Trophies (${trophies} of ${ACHIEVEMENTS.length})`}
            onPress={director.openAchievements}
          >
            <TrophyIcon />
          </Button>
        </div>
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
        {s.help > 0 ? <p className="sp-note">{helpText(s.help)}</p> : null}
        {!open && s.help === 0 ? <p className="sp-note">Win three levels to open these</p> : null}
      </nav>
    </div>
  )
}
