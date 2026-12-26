import arrowIcon from '../assets/textures/icon_arrow.webp?url'
import eyeIcon from '../assets/textures/icon_eye.webp?url'
import hourglassIcon from '../assets/textures/icon_hourglass.webp?url'
import { director, type Snapshot } from '../platform/director.ts'
import { BellIcon, Candle, PauseIcon } from './icons.tsx'
import { Button, grouped } from './kit.tsx'

const RING = 2 * Math.PI * 26

function Ring({ value }: { readonly value: number }) {
  return (
    <svg className="sp-ring" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="26" />
      <circle cx="30" cy="30" r="26" strokeDasharray={RING} strokeDashoffset={RING * (1 - value)} />
    </svg>
  )
}

function Power({ icon, left, name }: { icon: string; left: number; name: string }) {
  return left > 0 ? (
    <span className="sp-power" role="img" aria-label={name}>
      <Ring value={left} />
      {/* biome-ignore lint/performance/noImgElement: Next.js is not in use here */}
      <img src={icon} alt="" width={64} height={64} />
    </span>
  ) : null
}

export function Hud({ s, live }: { readonly s: Snapshot; readonly live: boolean }) {
  return (
    <div className="sp-hud">
      <div className="sp-left">
        <div className="sp-candles" role="img" aria-label={`${s.candles} candles left`}>
          {Array.from({ length: s.candlesFull }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the candles never change their order
            <Candle key={i} lit={i < s.candles} />
          ))}
        </div>
        <div className="sp-powers">
          <Power icon={hourglassIcon} left={s.slow} name="Slow" />
          <Power icon={arrowIcon} left={s.reverse} name="Turn back" />
          <Power icon={eyeIcon} left={s.beam} name="True sight" />
        </div>
      </div>
      <div className="sp-score">
        <strong>{grouped(s.score)}</strong>
        {s.endless ? (
          <small>{s.freed} freed</small>
        ) : (
          <span className="sp-progress">
            <i style={{ transform: `scaleX(${Math.max(0.02, s.progress)})` }} />
          </span>
        )}
      </div>
      {live ? (
        <>
          <div className="sp-right">
            {s.streak > 1 && (
              <span className="sp-streak" key={s.streak}>
                {s.streak} in a row
              </span>
            )}
            <Button look="round" label="Pause" onPress={director.pause}>
              <PauseIcon />
            </Button>
          </div>
          <div className="sp-bell" data-state={s.bell}>
            <Button look="round" label="Banish bell" onPress={director.arm} quiet={true}>
              <Ring value={s.charge} />
              <BellIcon />
            </Button>
            <small>{s.bell === 'armed' ? 'Shoot!' : 'Banish'}</small>
          </div>
          {s.hint ? (
            <p className="sp-hint" role="status">
              {s.hint}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
