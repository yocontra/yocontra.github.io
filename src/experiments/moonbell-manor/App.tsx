import { useEffect, useState } from 'react'
import { getConfig } from './config/rules.ts'
import { THEME } from './config/theme.ts'
import { Game } from './Game.tsx'
import { HauntedMusic } from './platform/music.tsx'
import { useMoonbellController } from './platform/useMoonbellController.ts'
import { GameplayHud } from './ui/GameplayHud.tsx'
import { MoonbellModals } from './ui/modals/MoonbellModals.tsx'

export default function App() {
  const c = useMoonbellController()
  const [rendered, setRendered] = useState(false)
  const [ready, setReady] = useState(false)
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
    if (!rendered) {
      return
    }
    const splash = document.querySelector<HTMLElement>('#manor-splash')
    const remaining = splash
      ? Math.max(0, 1200 - (performance.now() - Number(splash.dataset.start)))
      : 0
    let removal: ReturnType<typeof globalThis.setTimeout> | undefined
    const timer = globalThis.setTimeout(() => {
      setReady(true)
      if (splash) {
        splash.dataset.ready = 'true'
        splash.setAttribute('aria-hidden', 'true')
        removal = globalThis.setTimeout(() => splash.remove(), 240)
      }
    }, remaining)
    return () => {
      clearTimeout(timer)
      clearTimeout(removal)
    }
  }, [rendered])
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

      {ready ? <MoonbellModals c={c} /> : null}
    </div>
  )
}
