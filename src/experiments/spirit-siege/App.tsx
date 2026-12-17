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

function SiegeViewport({ c }: { c: SiegeController }) {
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
        key={c.gameKey}
        gameState={c.gameState}
        setGameState={c.setGameState}
        gameStateRef={c.gameStateRef}
        externalInputRef={c.sharedInputRef}
        touchRef={c.touchRef}
        isPaused={c.isSimPaused}
        assistOnRef={c.assistOnRef}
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
      />

      {playing && <ViewportGothicFrame />}
      {playing && <GameplayOverlays c={c} />}
      {playing && !c.isSimPaused && <CommandDock c={c} />}
    </div>
  )
}

export default function App() {
  const c = useSpiritSiegeController()
  return (
    <div className="ss-serif relative w-full h-full overflow-hidden touch-none flex flex-col bg-[#0d0912] text-[#f3e7ca] select-none antialiased">
      <AdaptiveMusic
        isPlaying={c.isMusicPlaying}
        isMuted={c.save.settings.musicMuted}
        volume={getConfig('defaultMusicVolume')}
        intensity={resolveMusicIntensity(c.gameState.status, c.hud)}
        boosted={c.hud.boostActiveTimer > 0}
      />
      {c.gameState.status === 'PLAYING' && <TopHudBar c={c} />}
      <SiegeViewport c={c} />
      {c.gameState.status === 'START' &&
        c.activeSubModal !== 'upgrades' &&
        c.selectedStartMap !== undefined && <StartOverlay c={c} />}
      <SpiritSiegeModals c={c} />
    </div>
  )
}
