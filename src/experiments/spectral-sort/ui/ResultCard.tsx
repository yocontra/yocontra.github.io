import { useEffect, useState } from 'react'
import { ENDLESS } from '../config/levels.ts'
import { director, type Snapshot } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { Star } from './icons.tsx'
import { Button, Card, grouped } from './kit.tsx'

const COUNT = 900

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
    return `The ghosts reached the door. You freed ${s.share}% of the procession.`
  }
  return s.bestCombo > 1 ? `Best chain x${s.bestCombo}  ·  Aim ${s.aim}%` : `Aim ${s.aim}%`
}

/** What can help in the next try. */
function advice(s: Snapshot): string {
  if (s.host > 0) {
    return `The Host still has ${s.host} of ${s.hostFull}. Free ghosts right beside them.`
  }
  if (s.bell !== 'idle') {
    return 'The bell was full. Ring it when a crowd is near the door.'
  }
  return 'Free the ghosts at the front first. A gap makes the line roll back.'
}

export function ResultCard({ s }: { readonly s: Snapshot }) {
  const won = s.screen === 'won'
  const count = useCount(s.finalScore)
  useFirstFocus(s.screen)
  const sad = s.mode === ENDLESS ? 'The night ends' : 'The candles are out'
  const next = won && !s.last
  return (
    <Card title={won ? 'They rest' : sad} note={s.title} tone={won ? 'plain' : 'sad'}>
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
      {won || s.endless ? null : <p className="sp-note sp-advice">{advice(s)}</p>}
      {next ? (
        <Button look="main" first={true} onPress={() => director.start(s.level + 1)}>
          Next level
        </Button>
      ) : (
        <Button look="main" first={true} onPress={director.again}>
          {won ? 'Play again' : 'Try again'}
        </Button>
      )}
      <div className="sp-pair">
        {next ? <Button onPress={director.again}>Play again</Button> : null}
        <Button onPress={director.leave}>{s.mode === 0 ? 'Rooms' : 'Title'}</Button>
      </div>
    </Card>
  )
}
