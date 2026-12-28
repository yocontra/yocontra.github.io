import { useCallback, useEffect, useState } from 'react'
import { getConfig } from './config/rules.ts'
import { Game } from './Game.tsx'
import { gameAudio } from './platform/audio.ts'
import { haptics } from './platform/haptics.ts'
import { AdaptiveMusic } from './platform/music.tsx'
import { resolveMusicIntensity } from './platform/useSpiritSiegeActions.ts'
import {
  type SiegeController,
  useSpiritSiegeController,
} from './platform/useSpiritSiegeController.ts'
import type { GhostType } from './types.ts'
import { CommandDock } from './ui/CommandDock.tsx'
import { ViewportGothicFrame } from './ui/chrome/TitleCrest.tsx'
import { SpiritSiegeModals } from './ui/modals/SpiritSiegeModals.tsx'
import { GameplayOverlays } from './ui/OnboardingCoach.tsx'
import { StartOverlay } from './ui/StartOverlay.tsx'
import { TopHudBar } from './ui/TopHudBar.tsx'

function SiegeViewport({
  c,
  onRendered,
  onMapAssetsReady,
}: {
  c: SiegeController
  onRendered: (ready: true) => void
  onMapAssetsReady: () => void
}) {
  const { homeUpgrades, centuryUnlocked, difficulty } = c.save.meta
  const pushSeen = (field: 'seenGhosts' | 'seenCombos', val: string) =>
    c.updateSave((prev) =>
      (prev.meta[field] as string[]).includes(val)
        ? prev
        : { ...prev, meta: { ...prev.meta, [field]: [...prev.meta[field], val] } },
    )
  const playing = c.gameState.status === 'PLAYING'

  return (
    <div className="flex-1 w-full min-h-0 relative bg-[#120d19] overflow-hidden">
      <Game
        matchKey={c.gameKey}
        onRendered={onRendered}
        onMode={c.setControlMode}
        onPulse={c.handleControlPulse}
        gameState={c.gameState}
        setGameState={c.setGameState}
        gameStateRef={c.gameStateRef}
        externalInputRef={c.sharedInputRef}
        touchRef={c.touchRef}
        isPaused={c.isSimPaused}
        assistOnRef={c.assistOnRef}
        isHelped={c.isHelped}
        homeUpgrades={homeUpgrades}
        dailyTwist={c.dailyTwist}
        difficulty={difficulty}
        isDailyMode={c.isDailyMode}
        startEndless={c.startEndlessMode}
        houseShowcaseMode={c.activeSubModal === 'upgrades'}
        upgradePulseCount={c.upgradePulseCount}
        onboardingStep={c.onboardingStep}
        quickBuildType={c.quickBuildType}
        onClearQuickBuild={() => c.setQuickBuildType(null)}
        gameApiRef={c.gameApiRef}
        onHudUpdate={c.setHud}
        onRequestPerkDraft={c.setPerkChoices}
        onGoalProgress={c.handleGoalProgress}
        onDiscoverGhost={(type: GhostType) => pushSeen('seenGhosts', type)}
        onDiscoverCombo={(combo: string) => pushSeen('seenCombos', combo)}
        centuryCrownUnlocked={centuryUnlocked}
        onCenturyReached={() => {
          c.updateSave((prev) => ({ ...prev, meta: { ...prev.meta, centuryUnlocked: true } }))
          c.setCenturyModalOpen(true)
          gameAudio.playVictoryFanfare()
          haptics.jackpot()
        }}
        onStageWin={c.handleStageWin}
        onBonusGems={(g) =>
          c.updateSave((prev) => ({
            ...prev,
            meta: { ...prev.meta, starGems: prev.meta.starGems + g },
          }))
        }
        onScreenFlash={c.triggerScreenFlash}
        onRoundBanner={c.triggerRoundBanner}
        onToggleMenu={c.handleCancelKey}
        onMapAssetsReady={onMapAssetsReady}
      />

      {playing && <ViewportGothicFrame />}
      {playing && <GameplayOverlays c={c} />}
      {playing && !c.isSimPaused && <CommandDock c={c} />}
    </div>
  )
}

export default function App() {
  const c = useSpiritSiegeController()
  const [rendered, setRendered] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const handleMapAssetsReady = useCallback(() => setMapReady(true), [])
  useEffect(() => {
    if (!rendered) {
      return
    }
    if (mapReady) {
      return
    }
    const cap = globalThis.setTimeout(() => setMapReady(true), 2500)
    return () => clearTimeout(cap)
  }, [rendered, mapReady])
  useEffect(() => {
    if (!(rendered && mapReady)) {
      return
    }
    const splash = document.querySelector<HTMLElement>('#siege-splash')
    const start = Number(splash?.dataset.start)
    const remaining =
      splash && Number.isFinite(start) ? Math.max(0, 200 - (performance.now() - start)) : 0
    let cancelled = false
    let removal: ReturnType<typeof globalThis.setTimeout> | undefined
    let fontCap: ReturnType<typeof globalThis.setTimeout> | undefined
    const minDelay = new Promise<void>((resolve) => {
      globalThis.setTimeout(resolve, remaining)
    })
    const fontsReady = document.fonts
      ? Promise.race([
          document.fonts.ready.then(() => undefined),
          new Promise<void>((resolve) => {
            fontCap = globalThis.setTimeout(resolve, 1500)
          }),
        ])
      : Promise.resolve()
    void Promise.all([minDelay, fontsReady]).then(() => {
      if (cancelled || !splash) {
        return
      }
      splash.dataset.ready = 'true'
      splash.setAttribute('aria-hidden', 'true')
      removal = globalThis.setTimeout(() => splash.remove(), 240)
    })
    return () => {
      cancelled = true
      clearTimeout(fontCap)
      clearTimeout(removal)
    }
  }, [rendered, mapReady])

  return (
    <div className="ss-serif relative w-full h-full overflow-hidden touch-none flex flex-col bg-[#0d0912] text-[#f3e7ca] select-none antialiased">
      <AdaptiveMusic
        isPlaying={c.isMusicPlaying}
        isMuted={c.save.settings.musicMuted}
        volume={getConfig('defaultMusicVolume')}
        intensity={resolveMusicIntensity(c.gameState.status, c.hud)}
        boosted={c.hud.boostActiveTimer > 0}
        speedMult={c.hud.speedMult}
      />
      {c.gameState.status === 'PLAYING' && <TopHudBar c={c} />}
      <SiegeViewport c={c} onRendered={setRendered} onMapAssetsReady={handleMapAssetsReady} />
      {c.gameState.status === 'START' &&
        c.activeSubModal !== 'upgrades' &&
        c.selectedStartMap !== undefined && <StartOverlay c={c} />}
      <SpiritSiegeModals c={c} />
    </div>
  )
}
