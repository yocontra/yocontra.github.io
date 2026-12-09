import type { RefObject } from 'react'
import { blurActiveElement } from '../../../shared/input/touch.ts'
import { getCareerRankInfo, getRelicById, MANOR_TROPHIES } from '../../config/catalog.ts'
import { getMapLayout } from '../../config/maps.ts'
import { TOTAL_SHIFTS } from '../../config/rules.ts'
import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type {
  CareerStats,
  DailyContract,
  DailyHauntProfile,
  GameState,
  GuestbookBonds,
  InnUpgradeId,
  InnUpgrades,
  LedgerTab,
  MapLayoutDef,
  RelicId,
  ShiftSummary,
} from '../../types.ts'
import { InnkeeperGuideModal } from './GuideModal.tsx'
import { ManorLedgerModal } from './LedgerModal.tsx'
import { GameOverModal, VictoryModal } from './OutcomeModals.tsx'
import { PauseModal } from './PauseModal.tsx'
import { ShiftCompleteModal } from './ShiftCompleteModal.tsx'
import { StartModal } from './StartModal.tsx'

export interface MoonbellModalsProps {
  readonly gameState: GameState
  readonly gameStateRef: RefObject<GameState>
  readonly levelStartScoreRef: RefObject<number>
  readonly activeRoom: MapLayoutDef
  readonly dailyProfile: DailyHauntProfile
  readonly moonShards: number
  readonly moonCycle: number
  readonly activeRelic: RelicId
  readonly upgrades: InnUpgrades
  readonly bonds: GuestbookBonds
  readonly career: CareerStats
  readonly contracts: DailyContract[]
  readonly shiftSummary: ShiftSummary | null
  readonly isGameMenuOpen: boolean
  readonly isHowToPlayOpen: boolean
  readonly isGuestbookOpen: boolean
  readonly ledgerTab: LedgerTab
  readonly isMobile: boolean
  readonly sfxMuted: boolean
  readonly musicMuted: boolean
  readonly hapticsOn: boolean
  readonly assistOn: boolean
  readonly onStepWing: (dir: 1 | -1) => void
  readonly onCycleRelic: (dir: 1 | -1) => void
  readonly onStart: () => void
  readonly onStartRun: (level: number, score: number, freshMeta?: boolean) => void
  readonly onStartNextShift: () => void
  readonly onEnterNextMoonCycle: () => void
  readonly onResetGame: () => void
  readonly onClaimContract: (id: DailyContract['id']) => void
  readonly onBuyUpgrade: (id: InnUpgradeId) => void
  readonly onSetGameMenuOpen: (open: boolean) => void
  readonly onSetHowToPlayOpen: (open: boolean) => void
  readonly onSetGuestbookOpen: (open: boolean) => void
  readonly onSetLedgerTab: (tab: LedgerTab) => void
  readonly onQuitToMenu: () => void
  readonly onToggleSfx: () => void
  readonly onToggleMusic: () => void
  readonly onToggleHaptics: () => void
  readonly onToggleAssist: () => void
}

/** Renders all Moonbell Manor start, pause, ledger, guide, and shift outcome modals. */
export function MoonbellModals({
  gameState,
  gameStateRef,
  levelStartScoreRef,
  activeRoom,
  dailyProfile,
  moonShards,
  moonCycle,
  activeRelic,
  upgrades,
  bonds,
  career,
  contracts,
  shiftSummary,
  isGameMenuOpen,
  isHowToPlayOpen,
  isGuestbookOpen,
  ledgerTab,
  isMobile,
  sfxMuted,
  musicMuted,
  hapticsOn,
  assistOn,
  onStepWing,
  onCycleRelic,
  onStart,
  onStartRun,
  onStartNextShift,
  onEnterNextMoonCycle,
  onResetGame,
  onClaimContract,
  onBuyUpgrade,
  onSetGameMenuOpen,
  onSetHowToPlayOpen,
  onSetGuestbookOpen,
  onSetLedgerTab,
  onQuitToMenu,
  onToggleSfx,
  onToggleMusic,
  onToggleHaptics,
  onToggleAssist,
}: MoonbellModalsProps) {
  const nextRoom = getMapLayout(
    Math.min(TOTAL_SHIFTS, (shiftSummary?.shift ?? gameState.level) + 1),
  )
  const equippedRelic = getRelicById(activeRelic)
  const rankInfo = getCareerRankInfo(career.xp)
  const unlockedTrophies = MANOR_TROPHIES.filter((t) => t.check(career, upgrades, moonCycle)).length

  return (
    <>
      {gameState.status === 'START' && (
        <StartModal
          dailyProfile={dailyProfile}
          rankInfo={rankInfo}
          unlockedTrophies={unlockedTrophies}
          activeRoom={activeRoom}
          equippedRelic={equippedRelic}
          contracts={contracts}
          onPrevWing={() => onStepWing(-1)}
          onNextWing={() => onStepWing(1)}
          onCycleRelic={onCycleRelic}
          onStart={onStart}
          onOpenLedger={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetGuestbookOpen(true)
          }}
          onOpenGuide={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetHowToPlayOpen(true)
          }}
        />
      )}

      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <PauseModal
          level={gameState.level}
          roomName={activeRoom.roomName}
          score={gameState.score}
          isSfxMuted={sfxMuted}
          isMusicMuted={musicMuted}
          hapticsOn={hapticsOn}
          assistOn={assistOn}
          onResume={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetGameMenuOpen(false)
            blurActiveElement()
          }}
          onTryAgain={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetGameMenuOpen(false)
            onStartRun(gameStateRef.current.level, levelStartScoreRef.current, false)
          }}
          onQuitToMenu={onQuitToMenu}
          onToggleSfx={onToggleSfx}
          onToggleMusic={onToggleMusic}
          onToggleHaptics={onToggleHaptics}
          onToggleAssist={onToggleAssist}
          onOpenGuide={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetHowToPlayOpen(true)
          }}
        />
      )}

      {gameState.status === 'LEVEL_COMPLETE' && shiftSummary !== null && (
        <ShiftCompleteModal
          shiftSummary={shiftSummary}
          nextRoom={nextRoom}
          contracts={contracts}
          moonShards={moonShards}
          upgrades={upgrades}
          equippedRelic={equippedRelic}
          onStartNextShift={onStartNextShift}
          onClaimContract={onClaimContract}
          onBuyUpgrade={onBuyUpgrade}
          onCycleRelic={onCycleRelic}
        />
      )}

      {gameState.status === 'GAME_OVER' && (
        <GameOverModal
          moonCycle={moonCycle}
          level={gameState.level}
          roomName={activeRoom.roomName}
          score={gameState.score}
          onTryAgain={onStart}
          onBackToLobby={onQuitToMenu}
        />
      )}

      {gameState.status === 'VICTORY' && (
        <VictoryModal
          moonCycle={moonCycle}
          score={gameState.score}
          rankInfo={rankInfo}
          onEnterNextCycle={onEnterNextMoonCycle}
          onPlayAgain={onResetGame}
          onOpenLedger={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetGuestbookOpen(true)
          }}
        />
      )}

      {Boolean(isHowToPlayOpen) && (
        <InnkeeperGuideModal
          isMobile={isMobile}
          onClose={() => {
            gameAudio.playCrispClick()
            haptics.trigger('tap')
            onSetHowToPlayOpen(false)
          }}
        />
      )}

      {Boolean(isGuestbookOpen) && (
        <ManorLedgerModal
          rankInfo={rankInfo}
          career={career}
          ledgerTab={ledgerTab}
          unlockedTrophies={unlockedTrophies}
          dailyProfile={dailyProfile}
          bonds={bonds}
          upgrades={upgrades}
          moonCycle={moonCycle}
          onSelectTab={onSetLedgerTab}
          onClose={() => onSetGuestbookOpen(false)}
        />
      )}
    </>
  )
}
