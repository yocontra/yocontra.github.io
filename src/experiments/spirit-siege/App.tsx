import { getConfig, TOTAL_STORY_LEVELS } from './config/rules.ts'
import { THEME } from './config/theme.ts'
import { Game } from './Game.tsx'
import { gameAudio } from './platform/audio.ts'
import { haptics } from './platform/haptics.ts'
import { AdaptiveMusic } from './platform/music.tsx'
import { resolveMusicIntensity } from './platform/useSpiritSiegeActions.ts'
import { useSpiritSiegeController } from './platform/useSpiritSiegeController.ts'
import type { DifficultyId, GhostType } from './types.ts'
import { CommandDock } from './ui/CommandDock.tsx'
import { ViewportGothicFrame } from './ui/chrome/TitleCrest.tsx'
import { SpiritSiegeModals } from './ui/modals/SpiritSiegeModals.tsx'
import { GameplayOverlays } from './ui/OnboardingCoach.tsx'
import { StartOverlay } from './ui/StartOverlay.tsx'
import { TopHudBar } from './ui/TopHudBar.tsx'

type Controller = ReturnType<typeof useSpiritSiegeController>

function SiegeViewport({ c }: { c: Controller }) {
  const { homeUpgrades, centuryUnlocked, difficulty } = c.save.meta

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
        onRequestPerkDraft={(choices) => c.setPerkChoices(choices)}
        onGoalProgress={c.handleGoalProgress}
        onDiscoverGhost={(type: GhostType) =>
          c.updateSave((prev) =>
            prev.meta.seenGhosts.includes(type)
              ? prev
              : { ...prev, meta: { ...prev.meta, seenGhosts: [...prev.meta.seenGhosts, type] } },
          )
        }
        onDiscoverCombo={(combo: string) =>
          c.updateSave((prev) =>
            prev.meta.seenCombos.includes(combo)
              ? prev
              : { ...prev, meta: { ...prev.meta, seenCombos: [...prev.meta.seenCombos, combo] } },
          )
        }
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

      {c.gameState.status === 'PLAYING' && <ViewportGothicFrame />}

      {c.gameState.status === 'PLAYING' && (
        <GameplayOverlays
          hud={c.hud}
          isSimPaused={c.isSimPaused}
          claimableGoalsCount={c.claimableGoalsCount}
          roundBanner={c.roundBanner}
          screenFlash={c.screenFlash}
          onboardingMeta={c.onboardingMeta}
          onboardingStep={c.onboardingStep}
          onboardingDoneToast={c.onboardingDoneToast}
          quickBuildType={c.quickBuildType}
          onOpenGoals={() => c.setActiveSubModal('goals')}
          onFinishOnboarding={c.finishOnboarding}
          onClearSelection={() => c.gameApiRef.current?.clearSelection()}
          onClearQuickBuild={() => c.setQuickBuildType(null)}
        />
      )}

      {c.gameState.status === 'PLAYING' && !c.isSimPaused && (
        <CommandDock
          hud={c.hud}
          difficulty={difficulty}
          onboardingStep={c.onboardingStep}
          quickBuildType={c.quickBuildType}
          showTouchControls={c.showTouchControls}
          inspectedUpgrade={c.inspectedUpgrade}
          gameApiRef={c.gameApiRef}
          onSetQuickBuildType={c.setQuickBuildType}
          onClearInspectedUpgrade={() => c.setInspectedUpgrade(null)}
          onStartUpgradeHold={c.startUpgradeHold}
          onCancelUpgradeHold={c.cancelUpgradeHold}
          onUpgradeButtonClick={c.handleUpgradeButtonClick}
        />
      )}
    </div>
  )
}

function SiegeModalsHost({ c }: { c: Controller }) {
  const m = c.save.meta
  const s = c.save.settings

  return (
    <SpiritSiegeModals
      gameState={c.gameState}
      gameStateRef={c.gameStateRef}
      levelStartScoreRef={c.levelStartScoreRef}
      gameApiRef={c.gameApiRef}
      hud={c.hud}
      isMobile={c.isMobile}
      isDailyMode={c.isDailyMode}
      currentMapName={c.currentMapName}
      selectedStartLevel={c.selectedStartLevel}
      selectedStartMap={c.selectedStartMap}
      filteredGalleryMaps={c.filteredGalleryMaps}
      mapFilterTier={c.mapFilterTier}
      starGems={m.starGems}
      dailyStreak={m.dailyStreak}
      dailyGoals={m.dailyGoals}
      homeUpgrades={m.homeUpgrades}
      houseStars={m.houseStars}
      seenGhosts={m.seenGhosts}
      seenCombos={m.seenCombos}
      lastStageReward={c.lastStageReward}
      centuryModalOpen={c.centuryModalOpen}
      perkChoices={c.perkChoices}
      isGameMenuOpen={c.isGameMenuOpen}
      isHowToPlayOpen={c.isHowToPlayOpen}
      activeSubModal={c.activeSubModal}
      sfxMuted={s.sfxMuted}
      musicMuted={s.musicMuted}
      hapticsOn={s.hapticsOn}
      assistOn={s.assistOn}
      onCloseCenturyModal={() => c.setCenturyModalOpen(false)}
      onClearPerks={() => c.setPerkChoices([])}
      onSetGameMenuOpen={c.setIsGameMenuOpen}
      onSetHowToPlayOpen={c.setIsHowToPlayOpen}
      onSetActiveSubModal={c.setActiveSubModal}
      onSetMapFilterTier={c.setMapFilterTier}
      onSelectMapLevel={c.selectMapLevel}
      onStartRun={c.startRun}
      onQuitToMenu={c.quitToMainMenu}
      onToggleSfx={() => {
        const next = gameAudio.toggleMute()
        c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, sfxMuted: next } }))
        haptics.tick()
        if (!next) {
          gameAudio.playCrispClick()
        }
      }}
      onToggleMusic={() => {
        haptics.tick()
        gameAudio.playCrispClick()
        c.updateSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, musicMuted: !prev.settings.musicMuted },
        }))
      }}
      onToggleHaptics={() => {
        const next = haptics.toggle()
        c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, hapticsOn: next } }))
        gameAudio.playCrispClick()
      }}
      onToggleAssist={() => {
        gameAudio.playCrispClick()
        haptics.tap()
        c.updateSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, assistOn: !prev.settings.assistOn },
        }))
      }}
      onBuyUpgrade={c.buyHomeUpgrade}
      onClaimGoal={c.claimGoal}
      onRestartTutorial={() => {
        gameAudio.playConfirmSelect()
        haptics.tap()
        c.setOnboardingStep('pick_tower')
        c.updateSave((prev) => ({ ...prev, meta: { ...prev.meta, onboardingComplete: false } }))
        c.setIsHowToPlayOpen(false)
        c.setIsGameMenuOpen(false)
        if (c.gameStateRef.current.status !== 'PLAYING') {
          c.startRun(c.selectedStartLevel, 0, false, false)
        }
      }}
      onNextStoryHouse={() => {
        const nextLvl = Math.min(TOTAL_STORY_LEVELS, c.gameStateRef.current.level + 1)
        c.setSelectedStartLevel(nextLvl)
        gameAudio.playConfirmSelect()
        c.startRun(nextLvl, c.gameStateRef.current.score, false)
      }}
      onContinueEndless={() => {
        c.flagsRef.current.won = false
        c.setGameState((prev) => ({ ...prev, status: 'PLAYING' }))
        c.gameApiRef.current?.enterEndlessMode()
      }}
      onPlayAgain={() => {
        gameAudio.playConfirmSelect()
        haptics.tap()
        c.startRun(1, 0, false)
      }}
      onTryAgain={c.initGame}
    />
  )
}

export default function App() {
  const c = useSpiritSiegeController()
  const m = c.save.meta

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#0d0912] text-[#f3e7ca] select-none antialiased"
      style={{ fontFamily: THEME.fontFamily }}
    >
      <AdaptiveMusic
        isPlaying={c.isMusicPlaying}
        isMuted={c.save.settings.musicMuted}
        volume={getConfig('defaultMusicVolume')}
        intensity={resolveMusicIntensity(c.gameState.status, c.hud)}
        boosted={c.hud.boostActiveTimer > 0}
      />

      {c.gameState.status === 'PLAYING' && (
        <TopHudBar
          hud={c.hud}
          score={c.gameState.score}
          difficulty={m.difficulty}
          isDailyMode={c.isDailyMode}
          dailyTwist={c.dailyTwist}
          currentMapName={c.currentMapName}
          coinPop={c.coinPop}
          onOpenMenu={() => c.setIsGameMenuOpen(true)}
        />
      )}

      <SiegeViewport c={c} />

      {c.gameState.status === 'START' &&
        c.activeSubModal !== 'upgrades' &&
        c.selectedStartMap !== undefined && (
          <StartOverlay
            starGems={m.starGems}
            dailyStreak={m.dailyStreak}
            bestEndlessRound={m.bestEndlessRound}
            centuryUnlocked={m.centuryUnlocked}
            claimableGoalsCount={c.claimableGoalsCount}
            selectedStartLevel={c.selectedStartLevel}
            selectedStartMap={c.selectedStartMap}
            houseStars={m.houseStars}
            difficulty={m.difficulty}
            dailyCompletedToday={c.dailyCompletedToday}
            dailyTwist={c.dailyTwist}
            onSelectMapLevel={c.selectMapLevel}
            onSetDifficulty={(did: DifficultyId) =>
              c.updateSave((prev) => ({ ...prev, meta: { ...prev.meta, difficulty: did } }))
            }
            onOpenSubModal={c.setActiveSubModal}
            onOpenHowToPlay={() => c.setIsHowToPlayOpen(true)}
            onStartCampaign={c.initGame}
            onStartEndless={() => {
              gameAudio.playConfirmSelect()
              haptics.tap()
              c.startRun(c.selectedStartLevel, 0, false, true)
            }}
            onStartDaily={() => {
              gameAudio.playConfirmSelect()
              haptics.tap()
              c.startRun(c.dailyInfo.mapLevel, 0, true)
            }}
          />
        )}

      <SiegeModalsHost c={c} />
    </div>
  )
}
