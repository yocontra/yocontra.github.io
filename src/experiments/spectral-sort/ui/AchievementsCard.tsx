import { ACHIEVEMENTS, achievementProgress, achievementUnlocked } from '../config/achievements.ts'
import { director } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { unlockedCount } from '../platform/save.ts'
import { TrophyIcon } from './icons.tsx'
import { Button, Card } from './kit.tsx'
import { useSave } from './useSave.ts'

export function AchievementsCard() {
  const save = useSave()
  const unlocked = unlockedCount(save)
  useFirstFocus('achievements')
  return (
    <Card title="Trophies" note={`${unlocked} / ${ACHIEVEMENTS.length} unlocked`} wide={true}>
      <ul className="sp-trophies">
        {ACHIEVEMENTS.map((def) => {
          const done = achievementUnlocked(def, save)
          const current = achievementProgress(def, save)
          const pct = Math.round((current / def.target) * 100)
          return (
            <li key={def.id} className="sp-trophy" data-unlocked={done}>
              <span className="sp-trophy-icon" aria-hidden="true">
                <TrophyIcon />
              </span>
              <div className="sp-trophy-copy">
                <strong>{def.title}</strong>
                <small>{def.goal}</small>
                <div className="sp-trophy-bar" aria-hidden="true">
                  <i style={{ transform: `scaleX(${pct / 100})` }} />
                </div>
              </div>
              <span className="sp-trophy-count">
                {current} / {def.target}
              </span>
            </li>
          )
        })}
      </ul>
      <Button look="main" first={true} onPress={director.closeAchievements}>
        Done
      </Button>
    </Card>
  )
}
