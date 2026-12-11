import { gameAudio } from '../../platform/audio.ts'
import { haptics } from '../../platform/haptics.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import { DailyContractsModal, SpectralCompendiumModal } from './ContractsAndCompendium.tsx'
import { EstateAtlasModal } from './EstateAtlasModal.tsx'
import { CenturyCrownModal, HowToPlayModal, PerkDraftModal } from './GuideAndPerks.tsx'
import { StageOutcomeOverlays } from './OutcomeOverlays.tsx'
import { PauseMenuModal } from './PauseModal.tsx'
import { SanctuaryUpgradesDrawer } from './UpgradesDrawer.tsx'

export function SpiritSiegeModals({ c }: { c: SiegeController }) {
  const playing = c.gameState.status === 'PLAYING'
  return (
    <>
      {c.centuryModalOpen && playing ? (
        <CenturyCrownModal
          onClaim={() => {
            gameAudio.playConfirmSelect()
            haptics.tap()
            c.setCenturyModalOpen(false)
          }}
        />
      ) : null}
      {playing && c.perkChoices.length > 0 ? (
        <PerkDraftModal
          perkChoices={c.perkChoices}
          onPickPerk={(pid) => {
            c.gameApiRef.current?.applyPerk(pid)
            c.setPerkChoices([])
          }}
        />
      ) : null}
      {c.isGameMenuOpen && playing ? <PauseMenuModal c={c} /> : null}
      {c.activeSubModal === 'maps' && c.selectedStartMap !== undefined ? (
        <EstateAtlasModal c={c} />
      ) : null}
      {c.activeSubModal === 'upgrades' ? <SanctuaryUpgradesDrawer c={c} /> : null}
      {c.activeSubModal === 'goals' ? <DailyContractsModal c={c} /> : null}
      {c.activeSubModal === 'guide' ? <SpectralCompendiumModal c={c} /> : null}
      {c.isHowToPlayOpen ? (
        <HowToPlayModal
          isMobile={c.isMobile}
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
          onClose={() => {
            gameAudio.playCrispClick()
            c.setIsHowToPlayOpen(false)
          }}
        />
      ) : null}
      <StageOutcomeOverlays c={c} />
    </>
  )
}
