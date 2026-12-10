import { getConfig, TOTAL_SHIFTS } from './config/rules.ts'
import { THEME } from './config/theme.ts'
import { Game } from './Game.tsx'
import { gameAudio } from './platform/audio.ts'
import { haptics } from './platform/haptics.ts'
import { HauntedMusic } from './platform/music.tsx'
import { useMoonbellController } from './platform/useMoonbellController.ts'
import { GameplayHud } from './ui/GameplayHud.tsx'
import { MoonbellModals } from './ui/modals/MoonbellModals.tsx'

export default function App() {
  const c = useMoonbellController()
  const { moonShards, moonCycle, activeRelic, upgrades, bonds, career, dailyContracts } =
    c.save.meta
  const { sfxMuted, musicMuted, hapticsOn, assistOn } = c.save.settings

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#0f0c1d] text-white/95 select-none antialiased"
      style={{
        fontFamily: THEME.fontFamily,
        WebkitFontSmoothing: 'antialiased',
        WebkitTapHighlightColor: 'transparent',
        overscrollBehavior: 'none',
      }}
    >
      <HauntedMusic
        isPlaying={c.isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
        shiftLevel={c.gameState.level}
        witchingHour={c.hud.witchingHour}
      />

      <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden">
        <Game
          key={c.gameKey}
          gameStatus={c.gameState.status}
          shiftLevel={c.gameState.level}
          setGameState={c.setGameState}
          gameStateRef={c.gameStateRef}
          externalInputRef={c.sharedInputRef}
          touchRef={c.touchRef}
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
        />

        {c.gameState.status === 'PLAYING' && (
          <GameplayHud
            level={c.gameState.level}
            moonCycle={moonCycle}
            roomName={c.activeRoom.roomName}
            score={c.gameState.score}
            shiftTotalDuration={c.shiftTotalDuration}
            hud={c.hud}
            isOverlayPaused={c.isOverlayPaused}
            showTouchControls={c.showTouchControls}
            touchRef={c.touchRef}
            launchBadge={c.launchBadge}
            onboardingMeta={c.onboardingMeta}
            onboardingDoneToast={c.onboardingDoneToast}
            onSkipOnboarding={c.skipOnboarding}
            onToggleMenu={c.handleToggleMenu}
          />
        )}
      </div>

      <MoonbellModals
        gameState={c.gameState}
        gameStateRef={c.gameStateRef}
        levelStartScoreRef={c.levelStartScoreRef}
        activeRoom={c.activeRoom}
        dailyProfile={c.dailyProfile}
        moonShards={moonShards}
        moonCycle={moonCycle}
        activeRelic={activeRelic}
        upgrades={upgrades}
        bonds={bonds}
        career={career}
        contracts={dailyContracts}
        shiftSummary={c.shiftSummary}
        isGameMenuOpen={c.isGameMenuOpen}
        isHowToPlayOpen={c.isHowToPlayOpen}
        isGuestbookOpen={c.isGuestbookOpen}
        ledgerTab={c.ledgerTab}
        isMobile={c.isMobile}
        sfxMuted={sfxMuted}
        musicMuted={musicMuted}
        hapticsOn={hapticsOn}
        assistOn={assistOn}
        onStepWing={c.stepManorWing}
        onCycleRelic={c.cycleRelic}
        onStart={c.initGame}
        onStartRun={c.startRun}
        onStartNextShift={() => {
          gameAudio.playConfirmSelect()
          haptics.trigger('serve')
          c.startRun(
            Math.min(TOTAL_SHIFTS, c.gameStateRef.current.level + 1),
            c.gameStateRef.current.score,
            false,
          )
        }}
        onEnterNextMoonCycle={() => {
          gameAudio.playUpgradeBuild()
          haptics.trigger('victory')
          c.updateSave((prev) => ({
            ...prev,
            meta: { ...prev.meta, moonCycle: prev.meta.moonCycle + 1 },
          }))
          c.startRun(1, c.gameStateRef.current.score, false)
        }}
        onResetGame={() => {
          gameAudio.playCrispClick()
          haptics.trigger('tap')
          c.startRun(1, 0, true)
        }}
        onClaimContract={c.claimContract}
        onBuyUpgrade={c.buyUpgrade}
        onSetGameMenuOpen={c.setIsGameMenuOpen}
        onSetHowToPlayOpen={c.setIsHowToPlayOpen}
        onSetGuestbookOpen={c.setIsGuestbookOpen}
        onSetLedgerTab={c.setLedgerTab}
        onQuitToMenu={() => {
          gameAudio.playCrispClick()
          haptics.trigger('tap')
          c.setIsGameMenuOpen(false)
          c.setIsHowToPlayOpen(false)
          c.setIsGuestbookOpen(false)
          c.setGameState((prev) => ({ ...prev, status: 'START' }))
        }}
        onToggleSfx={() => {
          const next = gameAudio.toggleMute()
          c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, sfxMuted: next } }))
          haptics.trigger('tap')
        }}
        onToggleMusic={() => {
          c.updateSave((prev) => ({
            ...prev,
            settings: { ...prev.settings, musicMuted: !prev.settings.musicMuted },
          }))
          haptics.trigger('tap')
        }}
        onToggleHaptics={() => {
          gameAudio.playCrispClick()
          const next = haptics.toggle()
          c.updateSave((prev) => ({ ...prev, settings: { ...prev.settings, hapticsOn: next } }))
        }}
        onToggleAssist={() => {
          gameAudio.playCrispClick()
          haptics.trigger('tap')
          c.updateSave((prev) => ({
            ...prev,
            settings: { ...prev.settings, assistOn: !prev.settings.assistOn },
          }))
        }}
      />
    </div>
  )
}
