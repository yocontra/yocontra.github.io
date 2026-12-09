import type { RefObject } from 'react'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { GameControlApi } from '../../simulation/types.ts'
import type {
  ActiveSubModal,
  DailyGoal,
  GameState,
  GhostType,
  HomeUpgradeId,
  HomeUpgradesState,
  HouseMapDef,
  HudSnapshot,
  MapTier,
  PerkId,
  StageWinReward,
} from '../../types.ts'
import { DailyContractsModal, SpectralCompendiumModal } from './ContractsAndCompendium.tsx'
import { EstateAtlasModal } from './EstateAtlasModal.tsx'
import { CenturyCrownModal, HowToPlayModal, PerkDraftModal } from './GuideAndPerks.tsx'
import { StageOutcomeOverlays } from './OutcomeOverlays.tsx'
import { PauseMenuModal } from './PauseModal.tsx'
import { SanctuaryUpgradesDrawer } from './UpgradesDrawer.tsx'

export interface SpiritSiegeModalsProps {
  readonly gameState: GameState
  readonly gameStateRef: RefObject<GameState>
  readonly levelStartScoreRef: RefObject<number>
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly hud: HudSnapshot
  readonly isMobile: boolean
  readonly isDailyMode: boolean
  readonly currentMapName: string
  readonly selectedStartLevel: number
  readonly selectedStartMap: HouseMapDef | undefined
  readonly filteredGalleryMaps: HouseMapDef[]
  readonly mapFilterTier: 'all' | MapTier
  readonly starGems: number
  readonly dailyStreak: number
  readonly dailyGoals: DailyGoal[]
  readonly homeUpgrades: HomeUpgradesState
  readonly houseStars: Record<number, number>
  readonly seenGhosts: GhostType[]
  readonly seenCombos: string[]
  readonly lastStageReward: StageWinReward | null
  readonly centuryModalOpen: boolean
  readonly perkChoices: PerkId[]
  readonly isGameMenuOpen: boolean
  readonly isHowToPlayOpen: boolean
  readonly activeSubModal: ActiveSubModal
  readonly sfxMuted: boolean
  readonly musicMuted: boolean
  readonly hapticsOn: boolean
  readonly assistOn: boolean
  readonly onCloseCenturyModal: () => void
  readonly onClearPerks: () => void
  readonly onSetGameMenuOpen: (open: boolean) => void
  readonly onSetHowToPlayOpen: (open: boolean) => void
  readonly onSetActiveSubModal: (modal: ActiveSubModal) => void
  readonly onSetMapFilterTier: (tier: 'all' | MapTier) => void
  readonly onSelectMapLevel: (level: number) => void
  readonly onStartRun: (level: number, score: number, daily?: boolean, endless?: boolean) => void
  readonly onQuitToMenu: () => void
  readonly onToggleSfx: () => void
  readonly onToggleMusic: () => void
  readonly onToggleHaptics: () => void
  readonly onToggleAssist: () => void
  readonly onBuyUpgrade: (id: HomeUpgradeId) => void
  readonly onClaimGoal: (id: string) => void
  readonly onRestartTutorial: () => void
  readonly onNextStoryHouse: () => void
  readonly onContinueEndless: () => void
  readonly onPlayAgain: () => void
  readonly onTryAgain: () => void
}

/** Renders all Spirit Siege submodals, pause menu, perk draft, and outcome overlays. */
export function SpiritSiegeModals(props: SpiritSiegeModalsProps) {
  const {
    gameState,
    gameStateRef,
    levelStartScoreRef,
    gameApiRef,
    hud,
    isMobile,
    isDailyMode,
    currentMapName,
    selectedStartLevel,
    selectedStartMap,
    filteredGalleryMaps,
    mapFilterTier,
    starGems,
    dailyStreak,
    dailyGoals,
    homeUpgrades,
    houseStars,
    seenGhosts,
    seenCombos,
    lastStageReward,
    centuryModalOpen,
    perkChoices,
    isGameMenuOpen,
    isHowToPlayOpen,
    activeSubModal,
    sfxMuted,
    musicMuted,
    hapticsOn,
    assistOn,
  } = props

  return (
    <>
      {Boolean(centuryModalOpen) && gameState.status === 'PLAYING' && (
        <CenturyCrownModal
          onClaim={() => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            props.onCloseCenturyModal()
          }}
        />
      )}

      {gameState.status === 'PLAYING' && perkChoices.length > 0 && (
        <PerkDraftModal
          perkChoices={perkChoices}
          onPickPerk={(pid) => {
            gameApiRef.current?.applyPerk(pid)
            props.onClearPerks()
          }}
        />
      )}

      {Boolean(isGameMenuOpen) && gameState.status === 'PLAYING' && (
        <PauseMenuModal
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          hapticsOn={hapticsOn}
          assistOn={assistOn}
          onResume={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            props.onSetGameMenuOpen(false)
          }}
          onRetryLevel={() => {
            gameAudio.playCrispClick()
            props.onSetGameMenuOpen(false)
            props.onStartRun(gameStateRef.current.level, levelStartScoreRef.current, isDailyMode)
          }}
          onQuitToMenu={props.onQuitToMenu}
          onToggleSfx={props.onToggleSfx}
          onToggleMusic={props.onToggleMusic}
          onToggleHaptics={props.onToggleHaptics}
          onToggleAssist={props.onToggleAssist}
          onOpenHowToPlay={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            props.onSetHowToPlayOpen(true)
          }}
          onOpenGoals={() => {
            gameAudio.playCrispClick()
            haptics.tap()
            props.onSetActiveSubModal('goals')
          }}
        />
      )}

      {activeSubModal === 'maps' && selectedStartMap !== undefined && (
        <EstateAtlasModal
          mapFilterTier={mapFilterTier}
          selectedStartLevel={selectedStartLevel}
          selectedStartMap={selectedStartMap}
          filteredGalleryMaps={filteredGalleryMaps}
          houseStars={houseStars}
          onFilterChange={props.onSetMapFilterTier}
          onSelectMap={props.onSelectMapLevel}
          onPlayMap={(lvl, endless) => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            props.onStartRun(lvl, 0, false, endless)
          }}
          onClose={() => {
            gameAudio.playCrispClick()
            props.onSetActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'upgrades' && (
        <SanctuaryUpgradesDrawer
          currentMapName={currentMapName}
          starGems={starGems}
          homeUpgrades={homeUpgrades}
          onBuyUpgrade={props.onBuyUpgrade}
          onClose={() => {
            gameAudio.playCrispClick()
            props.onSetActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'goals' && (
        <DailyContractsModal
          starGems={starGems}
          dailyStreak={dailyStreak}
          dailyGoals={dailyGoals}
          onClaimGoal={props.onClaimGoal}
          onClose={() => {
            gameAudio.playCrispClick()
            props.onSetActiveSubModal('none')
          }}
        />
      )}

      {activeSubModal === 'guide' && (
        <SpectralCompendiumModal
          seenGhosts={seenGhosts}
          seenCombos={seenCombos}
          onClose={() => {
            gameAudio.playCrispClick()
            props.onSetActiveSubModal('none')
          }}
        />
      )}

      {Boolean(isHowToPlayOpen) && (
        <HowToPlayModal
          isMobile={isMobile}
          onRestartTutorial={props.onRestartTutorial}
          onClose={() => {
            gameAudio.playCrispClick()
            props.onSetHowToPlayOpen(false)
          }}
        />
      )}

      <StageOutcomeOverlays
        status={gameState.status}
        hideForUpgrades={activeSubModal === 'upgrades'}
        isDailyMode={isDailyMode}
        score={gameState.score}
        wave={hud.wave}
        totalWaves={hud.totalWaves}
        isEndless={hud.isEndless}
        starGems={starGems}
        lastStageReward={lastStageReward}
        runStats={hud.runStats}
        onNextStoryHouse={props.onNextStoryHouse}
        onContinueEndless={props.onContinueEndless}
        onOpenUpgrades={() => {
          gameAudio.playCrispClick()
          props.onSetActiveSubModal('upgrades')
        }}
        onPlayAgain={props.onPlayAgain}
        onTryAgain={props.onTryAgain}
        onQuitToMenu={props.onQuitToMenu}
      />
    </>
  )
}
