import { useEffect, useState } from 'react'
import { getConfig } from './config/rules.ts'
import { THEME } from './config/theme.ts'
import { Game } from './Game.tsx'
import { HauntedMusic } from './platform/music.tsx'
import { useMoonbellController } from './platform/useMoonbellController.ts'
import { GameplayHud } from './ui/GameplayHud.tsx'
import { MoonbellModals } from './ui/modals/MoonbellModals.tsx'

const SPLASH_FONT_QUERIES = [
  '700 16px Cinzel',
  '600 16px Spectral',
  '700 16px Spectral',
  '800 16px Spectral',
  '400 16px Lora',
  '700 16px Lora',
  'italic 400 16px Lora',
]

function waitForSplashFonts(): Promise<unknown> {
  if (typeof document.fonts?.load !== 'function') {
    return Promise.resolve()
  }
  const loads = SPLASH_FONT_QUERIES.map((q) => document.fonts.load(q).catch(() => undefined))
  return Promise.race([
    Promise.all([...loads, document.fonts.ready.catch(() => undefined)]),
    new Promise<void>((resolve) => {
      globalThis.setTimeout(resolve, 1000)
    }),
  ])
}

export default function App() {
  const c = useMoonbellController()
  const [rendered, setRendered] = useState(false)
  // The menu waits at most one second for the room. A slower room fades in behind it.
  const [late, setLate] = useState(false)
  const open = rendered || late
  useEffect(() => {
    const timer = globalThis.setTimeout(() => setLate(true), 1000)
    return () => clearTimeout(timer)
  }, [])
  const [sceneLevel, setSceneLevel] = useState(c.gameState.level)
  useEffect(() => {
    if (c.gameState.status !== 'START') {
      setSceneLevel(c.gameState.level)
      return
    }
    const timer = globalThis.setTimeout(() => setSceneLevel(c.gameState.level), 180)
    return () => globalThis.clearTimeout(timer)
  }, [c.gameState.level, c.gameState.status])
  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    let removal: ReturnType<typeof globalThis.setTimeout> | undefined
    let raf1 = 0
    let raf2 = 0
    const splash = document.querySelector<HTMLElement>('#manor-splash')
    const hideSplash = () => {
      if (cancelled || !splash) {
        return
      }
      splash.dataset.ready = 'true'
      splash.setAttribute('aria-hidden', 'true')
      removal = globalThis.setTimeout(() => splash.remove(), 300)
    }
    const onFontsReady = () => {
      if (cancelled) {
        return
      }
      raf1 = globalThis.requestAnimationFrame(() => {
        if (cancelled) {
          return
        }
        raf2 = globalThis.requestAnimationFrame(hideSplash)
      })
    }
    // The splash adds no waiting time: it leaves with the first drawn menu.
    void waitForSplashFonts().then(onFontsReady)
    return () => {
      cancelled = true
      clearTimeout(removal)
      globalThis.cancelAnimationFrame(raf1)
      globalThis.cancelAnimationFrame(raf2)
    }
  }, [open])
  const { moonCycle, activeRelic, upgrades } = c.save.meta

  return (
    <div
      className="relative w-full h-full overflow-hidden touch-none flex flex-col bg-[#0f0c1d] text-white/95 select-none antialiased"
      style={{
        fontFamily: THEME.fontFamily,
        WebkitFontSmoothing: 'antialiased',
        WebkitTapHighlightColor: 'transparent',
        overscrollBehavior: 'none',
      }}
    >
      <HauntedMusic
        isHome={c.gameState.status === 'START'}
        isPlaying={c.isMusicPlaying}
        isMuted={c.save.settings.musicMuted}
        volume={getConfig('defaultMusicVolume')}
        shiftLevel={c.gameState.level}
        witchingHour={c.hud.witchingHour}
      />

      <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden">
        <Game
          sceneKey={c.gameKey}
          onRendered={setRendered}
          onMode={c.setControlMode}
          gameStatus={c.gameState.status}
          shiftLevel={sceneLevel}
          setGameState={c.setGameState}
          gameStateRef={c.gameStateRef}
          externalInputRef={c.sharedInputRef}
          touchRef={c.touchRef}
          showTouchControls={c.showTouchControls}
          useJoystick={c.useJoystick}
          isPaused={c.isOverlayPaused}
          onToggleMenu={c.handleToggleMenu}
          upgrades={upgrades}
          activeRelic={activeRelic}
          moonCycle={moonCycle}
          dailyProfile={c.dailyProfile}
          assistOnRef={c.assistOnRef}
          careHelpRef={c.careHelpRef}
          onHudUpdate={c.setHud}
          onShiftComplete={c.handleShiftComplete}
          onContractEvent={c.handleContractEvent}
          onLaunchCountdown={c.setLaunchBadge}
          onboardingStep={c.onboardingStep}
        />

        {c.gameState.status === 'PLAYING' && (
          <GameplayHud
            mode={c.controlMode}
            level={c.gameState.level}
            moonCycle={moonCycle}
            roomName={c.activeRoom.roomName}
            score={c.gameState.score}
            shiftTotalDuration={c.shiftTotalDuration}
            hud={c.hud}
            isOverlayPaused={c.isOverlayPaused}
            showTouchControls={c.showTouchControls}
            useJoystick={c.useJoystick}
            touchRef={c.touchRef}
            launchBadge={c.launchBadge}
            onboardingMeta={c.onboardingMeta}
            onboardingDoneToast={c.onboardingDoneToast}
            onSkipOnboarding={c.skipOnboarding}
            onToggleMenu={c.handleToggleMenu}
          />
        )}
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[#0d0917] bg-cover bg-center transition-opacity duration-500 motion-reduce:transition-none"
        // Until the room is drawn, the menu stands before a soft picture of it.
        style={{
          opacity: rendered ? 0 : 1,
          backgroundImage: 'url(/experiments/moonbell-manor/manor-dusk.jpg)',
        }}
      />
      {open ? <MoonbellModals c={c} /> : null}
    </div>
  )
}
