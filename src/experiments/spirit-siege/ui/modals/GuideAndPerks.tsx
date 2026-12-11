import { Gamepad, Play, RotateCw } from 'lucide-react'
import { BONUS_PERKS } from '../../config/progression.ts'
import type { PerkId } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { ModalShell } from '../chrome/ModalShell.tsx'
import { PerkIcon } from '../icons/BranchPerkIcons.tsx'
import { CenturyCrownCrest } from '../icons/CrestIcons.tsx'
import { CloseCrossIcon } from '../icons/HudActionIcons.tsx'

const CENTURY_REWARDS = [
  '#fef08a|Astral Century Crown (3D Relic):|A radiant hovering golden halo & starlight beam now permanently crowns your 3D Sanctuary!',
  "#6ee7b7|Centurion's Ward Blessing:|Permanently grants +15% Tower Damage & +15% Attack Speed across every estate!",
  '#93c5fd|Mythic Jackpot & Crest:|Awarded +250 Star Gems, +25,000 Score & the permanent R100 CENTURION crest!',
].map((s) => s.split('|'))

export function CenturyCrownModal({ onClaim }: { onClaim: () => void }) {
  return (
    <ModalShell
      tone="victory"
      zIndex={55}
      accent="#fef08a"
      borderClass="border-[#fef08a]"
      panelClass="ss-banner-in max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center"
      panelStyle={{
        backgroundImage:
          'linear-gradient(180deg, rgba(44, 32, 16, 0.97) 0%, rgba(15, 10, 22, 0.99) 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(254,240,138,0.45), 0 0 42px rgba(250,204,21,0.35), 0 24px 60px rgba(0,0,0,0.88)',
      }}
      topSlot={
        <>
          <div className="[@media(max-height:450px)]:hidden">
            <CenturyCrownCrest size={72} />
          </div>
          <span className="ss-ui px-2.5 py-1 rounded-full bg-[#3b290b] border border-[#fef08a]/75 text-[#fef08a] text-[10px] md:text-xs font-extrabold uppercase tracking-[0.14em] leading-none">
            Round 100 Conquered
          </span>
        </>
      }
      title="Centurion of the Sanctuary!"
      titleClass="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl bg-gradient-to-b from-[#fffbeb] via-[#fef08a] to-[#d4af37] bg-clip-text text-transparent"
    >
      <p className="text-xs sm:text-sm text-[#f3e7ca] leading-snug">
        You survived the impossible and conquered <strong>The Century Reckoning</strong>! Your
        Sanctuary is permanently crowned with a mythic relic:
      </p>
      <div className="ss-card w-full p-3 rounded-[10px] border text-left space-y-2 text-xs">
        {CENTURY_REWARDS.map(([color, title, desc]) => (
          <div key={title} className="flex items-start gap-2">
            <span className="font-black shrink-0" style={{ color }}>
              ★
            </span>
            <span className="text-[#f7ecd0] leading-snug">
              <strong style={{ color }}>{title}</strong> {desc}
            </span>
          </div>
        ))}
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
    </ModalShell>
  )
}

export function PerkDraftModal({
  perkChoices,
  onPickPerk,
}: {
  perkChoices: PerkId[]
  onPickPerk: (perk: PerkId) => void
}) {
  return (
    <ModalShell
      title="Pick a Bonus Perk"
      zIndex={45}
      borderClass="border-[#c9a24b]/60"
      titleClass="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl text-[#e8cf8a] text-center"
    >
      <p className="[@media(max-height:450px)]:hidden text-[#cbbca0] text-sm text-center">
        Choose 1 free arcane boon for the rest of this estate!
      </p>
      <div className="w-full flex flex-col gap-2">
        {perkChoices.map((pid) => {
          const perk = BONUS_PERKS.find((p) => p.id === pid)
          return perk ? (
            <GameButton
              key={pid}
              variant="ironBrass"
              size="md"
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
                    <div className="ss-serif text-xs md:text-sm text-[#cbbca0] font-medium">
                      {perk.desc}
                    </div>
                  </div>
                </div>
                <span
                  className="ss-chip shrink-0 inline-flex items-center justify-center h-[24px] px-2 rounded-[6px] bg-[#0a070e]/85 border border-[#c9a24b]/40 font-bold text-[10px] md:text-xs leading-none"
                  style={{ color: perk.color }}
                >
                  <span>{perk.badge}</span>
                </span>
              </div>
            </GameButton>
          ) : null
        })}
      </div>
    </ModalShell>
  )
}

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
    <ModalShell
      zIndex={1001}
      titleNode={
        <h2 className="ss-chip ss-disp text-2xl font-black text-[#e8cf8a] tracking-[0.04em] leading-none flex items-center justify-center gap-2">
          <Gamepad size={22} />
          <span className="leading-none">How to Play</span>
        </h2>
      }
    >
      <div className="ss-card w-full space-y-2 text-xs sm:text-sm text-[#e2d4b5] p-3.5 rounded-[9px] border">
        {(
          [
            [
              '1. Place for Strategic Patterns:',
              'Line up Soul Culverins (1) down straightaways to pierce columns; tuck Chilling Belfries (2) & 8-way Spirit Lanterns (4) into tight bends & corners; cluster Aether Coils (3) & acid-pool Alchemists (6) at merges; put global Marksmen (5) on back tiles!',
            ],
            [
              '2. Counter Immunities & Combos:',
              'Mix towers to break Ember (Fire-immune), Frost (Ice-immune), Iron, Porcelain & Cloaked Phantom Steeds. Pair Belfry + Spirit Lantern/Aether for huge combo bursts!',
            ],
            [
              '3. 20-Round Campaign, Endless & Round 100 Relic:',
              'Beat 20 escalating rounds per estate to advance, then push into Endless Freeplay toward the brutal Round 80+ wall—and conquer Round 100 to unlock the permanent Astral Century Crown (+15% DMG & SPD forever)!',
            ],
            [
              '4. Camera & Shortcuts:',
              isMobile
                ? 'Drag with one finger to pan, pinch with two fingers to zoom. External keyboards also work!'
                : 'Drag or WASD/Arrows to pan; scroll, trackpad pinch, or +/- to zoom. Keys 1–6 pick towers, Space sends round, X cycles speed, U upgrades.',
            ],
          ] as const
        ).map(([heading, body]) => (
          <p key={heading}>
            <strong>{heading}</strong> {body}
          </p>
        ))}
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
    </ModalShell>
  )
}
