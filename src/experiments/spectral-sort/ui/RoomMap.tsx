import { useState } from 'react'
import { LEVELS, levelName, PER_ROOM } from '../config/levels.ts'
import { ROOMS } from '../config/rooms.ts'
import { helpText } from '../platform/care.ts'
import { director, type Snapshot } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { openLevel, roomStars, totalStars } from '../platform/save.ts'
import { BackIcon, LockIcon, NextIcon, Star } from './icons.tsx'
import { Button } from './kit.tsx'
import { useSave } from './useSave.ts'

export function RoomMap({ s }: { readonly s: Snapshot }) {
  const save = useSave()
  const open = openLevel(save)
  const start = s.page * PER_ROOM
  const inside = open >= start && open < start + PER_ROOM
  const [over, setOver] = useState<number | null>(null)
  useFirstFocus(`rooms ${s.page}`)
  const shown = over !== null && over >= start && over < start + PER_ROOM ? over : open
  const line = () => {
    if (start > open) {
      return 'Win the room before this one'
    }
    if (over === null && s.help > 0) {
      return helpText(s.help)
    }
    if (over === null && !inside) {
      return `${roomStars(save, s.page)} of ${PER_ROOM * 3} stars`
    }
    return shown <= open ? levelName(shown) : 'Locked'
  }
  return (
    <div className="sp-rooms">
      <header>
        <Button look="round" label="Back to the title" onPress={director.openTitle}>
          <BackIcon />
        </Button>
        <div className="sp-room-name">
          <small>
            Room {s.page + 1} of {ROOMS}
          </small>
          <h2>{s.roomName}</h2>
        </div>
        <span className="sp-total">
          <Star on={true} /> {totalStars(save)} / {LEVELS * 3}
        </span>
      </header>
      <div className="sp-shelf">
        <Button
          look="round"
          className="sp-turn"
          label="Room before"
          disabled={s.page === 0}
          onPress={() => director.turnPage(-1)}
        >
          <BackIcon />
        </Button>
        <section className="sp-levels" key={s.page}>
          <ol>
            {Array.from({ length: PER_ROOM }, (_, i) => {
              const n = start + i
              const stars = save.stars[n] ?? 0
              return (
                <li key={n}>
                  <button
                    type="button"
                    className="sp-level"
                    data-now={n === open}
                    data-first={n === Math.min(open, start + PER_ROOM - 1) ? '' : undefined}
                    disabled={n > open}
                    aria-label={`Level ${n + 1}, ${levelName(n)}, ${stars} of 3 stars`}
                    onPointerEnter={() => setOver(n)}
                    onPointerLeave={() => setOver(null)}
                    onFocus={() => setOver(n)}
                    onClick={() => director.start(n)}
                  >
                    {n > open ? <LockIcon /> : n + 1}
                  </button>
                  <span className="sp-stars">
                    {[1, 2, 3].map((k) => (
                      <Star key={k} on={stars >= k} />
                    ))}
                  </span>
                </li>
              )
            })}
          </ol>
          <p className="sp-note">{line()}</p>
        </section>
        <Button
          look="round"
          className="sp-turn"
          label="Next room"
          disabled={s.page === ROOMS - 1}
          onPress={() => director.turnPage(1)}
        >
          <NextIcon />
        </Button>
      </div>
    </div>
  )
}
