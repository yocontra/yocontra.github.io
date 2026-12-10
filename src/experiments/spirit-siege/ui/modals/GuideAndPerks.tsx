import { Gamepad, Play, RotateCw } from 'lucide-react'
import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { BONUS_PERKS } from '../../config/progression.ts'
import { THEME } from '../../config/theme.ts'
import type { PerkId } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { GAME_PANEL_STYLE, VICTORIAN_CARD_STYLE } from '../chrome/Styles.ts'
import { PerkIcon } from '../icons/BranchPerkIcons.tsx'
import { BrassDivider, CenturyCrownCrest, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { CloseCrossIcon } from '../icons/HudActionIcons.tsx'

/** Round 100 legendary achievement celebration modal. */
export function CenturyCrownModal({ onClaim }: { onClaim: () => void }) {
  return (
    <MenuOverlay tone="victory" zIndex={55}>
      <div
        className="ss-banner-in relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center border-2 border-[#fef08a] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
        style={{
          ...GAME_PANEL_STYLE,
          backgroundImage:
            'linear-gradient(180deg, rgba(44, 32, 16, 0.97) 0%, rgba(15, 10, 22, 0.99) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(254,240,138,0.45), 0 0 42px rgba(250,204,21,0.35), 0 24px 60px rgba(0,0,0,0.88)',
        }}
      >
        <OrnamentalCorners color="#fef08a" />
        <div className="[@media(max-height:450px)]:hidden">
          <CenturyCrownCrest size={72} />
        </div>
        <span
          className="px-2.5 py-1 rounded-full bg-[#3b290b] border border-[#fef08a]/75 text-[#fef08a] text-[10px] font-extrabold uppercase tracking-[0.14em] leading-none"
          style={{ fontFamily: THEME.uiFont }}
        >
          Round 100 Conquered
        </span>
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black bg-gradient-to-b from-[#fffbeb] via-[#fef08a] to-[#d4af37] bg-clip-text text-transparent tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Centurion of the Sanctuary!
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#fef08a" />
        </div>
        <p className="text-xs sm:text-sm text-[#f3e7ca] leading-snug">
          You survived the impossible and conquered <strong>The Century Reckoning</strong>! Your
          Sanctuary is permanently crowned with a mythic relic:
        </p>
        <div
          className="w-full p-3 rounded-[10px] border text-left space-y-2 text-xs"
          style={VICTORIAN_CARD_STYLE}
        >
          <div className="flex items-start gap-2">
            <span className="text-[#fef08a] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#fef08a]">Astral Century Crown (3D Relic):</strong> A radiant
              hovering golden halo &amp; starlight beam now permanently crowns your 3D Sanctuary!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#6ee7b7] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#6ee7b7]">Centurion&apos;s Ward Blessing:</strong>{' '}
              Permanently grants <strong>+15% Tower Damage &amp; +15% Attack Speed</strong> across
              every estate!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#93c5fd] font-black shrink-0">★</span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong className="text-[#93c5fd]">Mythic Jackpot &amp; Crest:</strong> Awarded{' '}
              <strong>+250 Star Gems</strong>, <strong>+25,000 Score</strong> &amp; the permanent{' '}
              <strong>R100 CENTURION</strong> crest!
            </span>
          </div>
        </div>
        <GameButton
          variant="gold"
          size="lg"
          rivets
          title="Claim the Astral Century Crown relic (+15% Tower DMG & SPD) and continue playing"
          onClick={onClaim}
          className="w-full"
        >
          <Play size={18} />
          <span>CLAIM CROWN &amp; CONTINUE</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}

/** Mid-run Bonus Perk draft modal. */
export function PerkDraftModal({
  perkChoices,
  onPickPerk,
}: {
  perkChoices: PerkId[]
  onPickPerk: (perk: PerkId) => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={45}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/60 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <h2
          className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#e8cf8a] tracking-[0.04em] text-center"
          style={{ fontFamily: THEME.displayFont }}
        >
          Pick a Bonus Perk
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>
        <p className="[@media(max-height:450px)]:hidden text-[#cbbca0] text-sm text-center">
          Choose 1 free arcane boon for the rest of this estate!
        </p>
        <div className="w-full flex flex-col gap-2">
          {perkChoices.map((pid) => {
            const perk = BONUS_PERKS.find((p) => p.id === pid)
            if (!perk) {
              return null
            }
            return (
              <GameButton
                key={pid}
                variant="ironBrass"
                size="md"
                rivets={false}
                accentBorder={perk.color}
                title={`Select ${perk.name} (${perk.badge}): ${perk.desc}`}
                onClick={() => onPickPerk(pid)}
                className="w-full min-h-[60px] h-auto p-3 text-left"
              >
                <div className="w-full flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PerkIcon id={perk.id} size={32} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#f7ecd0] leading-tight">
                        {perk.name}
                      </div>
                      <div
                        className="text-xs text-[#cbbca0] font-medium"
                        style={{ fontFamily: THEME.fontFamily }}
                      >
                        {perk.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className="ss-chip shrink-0 inline-flex items-center justify-center h-[24px] px-2 rounded-[6px] bg-[#0a070e]/85 border border-[#c9a24b]/40 font-bold text-[10px] leading-none"
                    style={{ color: perk.color }}
                  >
                    <span>{perk.badge}</span>
                  </span>
                </div>
              </GameButton>
            )
          })}
        </div>
      </div>
    </MenuOverlay>
  )
}

/** High-z-index How to Play modal returning cleanly to caller. */
export function HowToPlayModal({
  isMobile,
  onRestartTutorial,
  onClose,
}: {
  isMobile: boolean
  onRestartTutorial: () => void
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={1001}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <h2
          className="ss-chip text-2xl font-black text-[#e8cf8a] tracking-[0.04em] leading-none flex items-center justify-center gap-2"
          style={{ fontFamily: THEME.displayFont }}
        >
          <Gamepad size={22} />
          <span className="leading-none">How to Play</span>
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#d4af37" />
        </div>

        <div
          className="w-full space-y-2 text-xs sm:text-sm text-[#e2d4b5] p-3.5 rounded-[9px] border"
          style={VICTORIAN_CARD_STYLE}
        >
          <p>
            <strong>1. Place for Strategic Patterns:</strong> Line up{' '}
            <strong>Soul Culverins (1)</strong> down straightaways to pierce columns; tuck{' '}
            <strong>Chilling Belfries (2)</strong> &amp; 8-way <strong>Spirit Lanterns (4)</strong>{' '}
            into tight bends &amp; corners; cluster <strong>Aether Coils (3)</strong> &amp;
            acid-pool <strong>Alchemists (6)</strong> at merges; put global{' '}
            <strong>Marksmen (5)</strong> on back tiles!
          </p>
          <p>
            <strong>2. Counter Immunities &amp; Combos:</strong> Mix towers to break Ember
            (Fire-immune), Frost (Ice-immune), Iron, Porcelain &amp; Cloaked Phantom Steeds. Pair
            Belfry + Spirit Lantern/Aether for huge combo bursts!
          </p>
          <p>
            <strong>3. 20-Round Campaign, Endless &amp; Round 100 Relic:</strong> Beat 20 escalating
            rounds per estate to advance, then push into Endless Freeplay toward the brutal Round
            80+ wall—and conquer <strong>Round 100</strong> to unlock the permanent{' '}
            <strong>Astral Century Crown</strong> (+15% DMG &amp; SPD forever)!
          </p>
          <p>
            <strong>4. Camera &amp; Shortcuts:</strong>{' '}
            {isMobile
              ? 'Drag with one finger to pan, pinch with two fingers to zoom. External keyboards also work!'
              : 'Drag or WASD/Arrows to pan; scroll, trackpad pinch, or +/- to zoom. Keys 1–6 pick towers, Space sends round, X cycles speed, U upgrades.'}
          </p>
        </div>

        <div className="w-full grid grid-cols-2 gap-2.5">
          <GameButton
            variant="sky"
            size="md"
            title="Restart the 5-step interactive guided tutorial"
            onClick={onRestartTutorial}
          >
            <RotateCw size={16} />
            <span>Tutorial</span>
          </GameButton>
          <GameButton variant="gold" size="md" title="Close How to Play" onClick={onClose}>
            <CloseCrossIcon size={16} />
            <span>Close</span>
          </GameButton>
        </div>
      </div>
    </MenuOverlay>
  )
}
