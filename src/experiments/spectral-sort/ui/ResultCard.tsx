import { useEffect, useState } from 'react'
import { achievementProgress, nextTrophy, trophiesIn } from '../config/achievements.ts'
import { ENDLESS } from '../config/levels.ts'
import { grouped } from '../config/numbers.ts'
import { sound } from '../platform/audio.ts'
import { helpText } from '../platform/care.ts'
import { director, type Snapshot } from '../platform/director.ts'
import { haptics } from '../platform/haptics.ts'
import { useFirstFocus } from '../platform/input.ts'
import { shareRun } from '../platform/share.ts'
import { ShareIcon, Star } from './icons.tsx'
import { Button, Card } from './kit.tsx'
import { Medal } from './Medal.tsx'
import { useSave } from './useSave.ts'

const COUNT = 900
const MEDAL_WAIT = 1700 // the stars come first

/** Counts up to the score. */
function useCount(to: number): number {
  const [v, setV] = useState(0)
  useEffect(() => {
    let frame = 0
    const from = performance.now() + 200
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - from) / COUNT))
      setV(Math.round(to * (1 - (1 - k) ** 3)))
      if (k < 1) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to])
  return v
}

function detail(s: Snapshot, won: boolean): string {
  if (!(won || s.endless)) {
    return `The dolls reached the door. You freed ${s.share}% of the procession.`
  }
  return s.bestCombo > 1 ? `Best chain x${grouped(s.bestCombo)}  ·  Aim ${s.aim}%` : `Aim ${s.aim}%`
}

/** What can help in the next try. */
function advice(s: Snapshot): string {
  if (s.host > 0) {
    return `The Host still has ${grouped(s.host)} of ${grouped(s.hostFull)}. Free dolls next to the Host.`
  }
  if (s.bell !== 'idle') {
    return 'Your Blast was ready. Ring the bell when a crowd is near the door.'
  }
  return 'Free the dolls at the front first. A gap makes the line roll back.'
}

/** New trophies, or after a win the one that is nearest. A loss shows only what helps now. */
function Trophies({ unlocked, won }: { readonly unlocked: number; readonly won: boolean }) {
  const save = useSave()
  const fresh = trophiesIn(unlocked)
  useEffect(() => {
    if (unlocked === 0) {
      return
    }
    const timer = setTimeout(() => {
      sound.play('ready', 0.9)
      haptics.buzz('grand')
    }, MEDAL_WAIT)
    return () => clearTimeout(timer)
  }, [unlocked])
  if (fresh.length > 0) {
    return (
      <ul className="sp-goals" role="status">
        {fresh.slice(0, 2).map((def, i) => (
          <li
            key={def.id}
            className="sp-goal"
            data-new={true}
            style={{ animationDelay: `${(MEDAL_WAIT + i * 260) / 1000}s` }}
          >
            <Medal id={def.id} lit={true} />
            <span>
              <small>New trophy</small>
              <strong>{def.title}</strong>
            </span>
          </li>
        ))}
      </ul>
    )
  }
  const near = nextTrophy(save)
  if (!(near && won)) {
    return null
  }
  const now = achievementProgress(near, save)
  return (
    <div className="sp-goal">
      <Medal id={near.id} lit={false} />
      <span>
        <small>{near.goal}</small>
        <span className="sp-trophy-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${now / near.target})` }} />
        </span>
      </span>
      <b>
        {grouped(now)} / {grouped(near.target)}
      </b>
    </div>
  )
}

function Share({ s }: { readonly s: Snapshot }) {
  const [said, setSaid] = useState('Share')
  const send = async () => {
    const how = await shareRun(s)
    if (how !== 'shared') {
      setSaid(how === 'copied' ? 'Copied' : 'No luck')
      setTimeout(() => setSaid('Share'), 1800)
    }
  }
  return (
    <Button onPress={() => void send()}>
      <ShareIcon /> {said}
    </Button>
  )
}

export function ResultCard({ s }: { readonly s: Snapshot }) {
  const won = s.screen === 'won'
  const count = useCount(s.finalScore)
  useFirstFocus(s.screen)
  const sad = s.mode === ENDLESS ? 'The night ends' : 'The candles are out'
  const next = won && !s.last
  return (
    <Card title={won ? 'They rest' : sad} note={s.title} tone={won ? 'plain' : 'sad'} wide={true}>
      <div className="sp-outcome">
        {won && (
          <div className="sp-result-stars" role="img" aria-label={`${s.stars} of 3 stars`}>
            {[1, 2, 3].map((k) => (
              <span
                key={k}
                style={{ animationDelay: `${0.45 + (k - 1) * 0.38}s` }}
                data-on={s.stars >= k}
              >
                <Star on={s.stars >= k} />
              </span>
            ))}
          </div>
        )}
        <strong className="sp-final">{grouped(count)}</strong>
        <p className="sp-note" data-record={s.record}>
          {s.record ? 'New best!' : detail(s, won)}
        </p>
        {won || s.endless ? null : (
          <>
            <span className="sp-progress sp-freed" aria-hidden="true">
              <i style={{ transform: `scaleX(${s.share / 100})` }} />
            </span>
            <p className="sp-note">{helpText(s.help) || advice(s)}</p>
          </>
        )}
        {won && s.stars < 3 && s.mode === 0 ? (
          <p className="sp-note">Keep every candle to get 3 stars.</p>
        ) : null}
      </div>
      <div className="sp-choices">
        <Trophies unlocked={s.unlocked} won={won || s.endless} />
        {s.continues > 0 ? (
          <Button look="main" first={true} onPress={director.continueRun}>
            Continue this level
            <small>{s.continues} left today</small>
          </Button>
        ) : null}
        {next ? (
          <Button look="main" first={true} onPress={() => director.start(s.level + 1)}>
            Next level
          </Button>
        ) : (
          <Button
            look={s.continues > 0 ? 'plain' : 'main'}
            first={s.continues === 0}
            onPress={director.again}
          >
            {won ? 'Play again' : 'Try again'}
          </Button>
        )}
        <div className="sp-pair">
          {next ? <Button onPress={director.again}>Play again</Button> : null}
          {s.mode === 0 ? null : <Share s={s} />}
          <Button onPress={director.leave}>{s.mode === 0 ? 'Rooms' : 'Title'}</Button>
        </div>
      </div>
    </Card>
  )
}
