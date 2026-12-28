import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAppLifecycle } from '../shared/platform/device.ts'
import { Game } from './Game.tsx'
import { sound } from './platform/audio.ts'
import { director } from './platform/director.ts'
import { fontsReady } from './platform/fonts.ts'
import { useControls } from './platform/input.ts'
import { saveStore } from './platform/save.ts'
import { AchievementsCard } from './ui/AchievementsCard.tsx'
import { Hud } from './ui/Hud.tsx'
import { PauseCard } from './ui/PauseCard.tsx'
import { ResultCard } from './ui/ResultCard.tsx'
import { RoomMap } from './ui/RoomMap.tsx'
import { SettingsCard } from './ui/SettingsCard.tsx'
import { TitleScreen } from './ui/TitleScreen.tsx'

/** The page shows a splash until the first picture and the letters are there. */
function useSplash(ready: boolean): void {
  useEffect(() => {
    const splash = document.querySelector<HTMLElement>('#spectral-splash')
    if (!(ready && splash)) {
      return
    }
    splash.dataset.ready = ''
    const t = globalThis.setTimeout(() => splash.remove(), 300)
    return () => globalThis.clearTimeout(t)
  }, [ready])
}

export default function App() {
  const s = useSyncExternalStore(director.subscribe, director.snapshot, director.snapshot)
  const [drawn, setDrawn] = useState(false)
  const [lettered, setLettered] = useState(false)
  const onRendered = useCallback(() => setDrawn(true), [])
  const root = useRef<HTMLDivElement>(null)
  useSplash(drawn && lettered && s.ready)
  useEffect(() => {
    fontsReady().then(() => setLettered(true))
  }, [])
  useControls(root)
  useEffect(() => sound.listen(), [])
  useEffect(() => saveStore.subscribe((save) => director.applySettings(save.settings)), [])
  useAppLifecycle(
    () => {
      sound.sleep(true)
      director.pause()
    },
    () => sound.sleep(false),
  )

  const inPlay = s.screen === 'play' || s.screen === 'pause'
  const pausedOverlay =
    (s.screen === 'settings' || s.screen === 'achievements') && s.under === 'pause'
  const titleOverlay =
    s.screen === 'title' ||
    ((s.screen === 'settings' || s.screen === 'achievements') && s.under === 'title')
  return (
    <div className="spectral" ref={root} data-screen={s.screen}>
      <Game onRendered={onRendered} />
      <div className="sp-danger" data-on={s.danger && s.screen === 'play'} aria-hidden="true" />
      {inPlay || pausedOverlay ? <Hud s={s} live={s.screen === 'play'} /> : null}
      {titleOverlay ? <TitleScreen s={s} /> : null}
      {s.screen === 'rooms' && <RoomMap s={s} />}
      {s.screen === 'pause' && <PauseCard s={s} />}
      {(s.screen === 'won' || s.screen === 'lost') && <ResultCard s={s} />}
      {s.screen === 'settings' && <SettingsCard />}
      {s.screen === 'achievements' && <AchievementsCard />}
    </div>
  )
}
