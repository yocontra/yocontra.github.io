import { ArrowRight, Gamepad, Play } from 'lucide-react'
import { BONUS_PERKS } from '../../config/progression.ts'
import type { PerkId } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { ModalShell } from '../chrome/ModalShell.tsx'
import { PerkIcon } from '../icons/BranchPerkIcons.tsx'
import { CenturyCrownCrest } from '../icons/CrestIcons.tsx'
import {
  CloseCrossIcon,
  PlayWaveIcon,
  ShockBellPowerIcon,
  SpeedBoostPowerIcon,
  UpgradeArrowIcon,
} from '../icons/HudActionIcons.tsx'
import { TowerArtIcon } from '../icons/TowerIcons.tsx'

const CENTURY_REWARDS = [
  '#fef08a|Astral Century Crown (3D Relic):|A radiant hovering golden halo & starlight beam now permanently crowns your 3D House!',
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
      title="Centurion of the House!"
      titleClass="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl bg-gradient-to-b from-[#fffbeb] via-[#fef08a] to-[#d4af37] bg-clip-text text-transparent"
    >
      <p className="text-xs sm:text-sm text-[#f3e7ca] leading-snug">
        You survived the impossible and conquered <strong>The Century Reckoning</strong>! Your House
        is permanently crowned with a mythic relic:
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
  const controls = isMobile
    ? ([
        ['Drag', 'Pan'],
        ['Pinch', 'Zoom'],
        ['Tap Tower', 'Upgrade'],
      ] as const)
    : ([
        ['1–6', 'Pick Tower'],
        ['Space', 'Next Round'],
        ['Q / E', 'Powers'],
        ['X', 'Speed'],
        ['Arrows / Enter', 'Move / Build'],
        ['WASD', 'Pan'],
      ] as const)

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
      <GameButton
        variant="gold"
        size="lg"
        rivets
        title="Launch the interactive in-game walkthrough"
        onClick={onRestartTutorial}
        className="w-full"
      >
        <Play size={18} />
        <span>Play Interactive Walkthrough</span>
      </GameButton>

      <div className="ss-card w-full p-2.5 rounded-[10px] border flex items-center justify-between gap-1.5">
        <div className="flex-1 flex flex-col items-center gap-1 py-1.5 px-1 rounded-[8px] bg-[#120d19]/90 border border-[#c9a24b]/30">
          <TowerArtIcon type="fire" size={26} />
          <span className="ss-disp text-[10px] sm:text-xs font-bold text-[#fef08a] leading-none">
            1. Build
          </span>
        </div>
        <ArrowRight size={14} className="text-[#c9a24b]/70 shrink-0" />
        <div className="flex-1 flex flex-col items-center gap-1 py-1.5 px-1 rounded-[8px] bg-[#120d19]/90 border border-[#52bfa4]/35">
          <PlayWaveIcon size={26} color="#52bfa4" />
          <span className="ss-disp text-[10px] sm:text-xs font-bold text-[#9ce5d1] leading-none">
            2. Wave
          </span>
        </div>
        <ArrowRight size={14} className="text-[#c9a24b]/70 shrink-0" />
        <div className="flex-1 flex flex-col items-center gap-1 py-1.5 px-1 rounded-[8px] bg-[#120d19]/90 border border-[#4ade80]/35">
          <UpgradeArrowIcon size={26} />
          <span className="ss-disp text-[10px] sm:text-xs font-bold text-[#bbf7d0] leading-none">
            3. Lv.5
          </span>
        </div>
      </div>

      <div className="w-full grid grid-cols-2 gap-2">
        <div className="ss-card p-2 rounded-[9px] border flex items-center gap-2">
          <div className="flex items-center -space-x-1 shrink-0">
            <TowerArtIcon type="ice" size={20} />
            <TowerArtIcon type="sun" size={20} />
          </div>
          <div className="min-w-0">
            <div className="ss-disp text-[10.5px] font-bold text-[#67e8f9] leading-tight">
              Ice Break
            </div>
            <div className="ss-ui text-[10px] text-[#cbbca0] leading-none mt-0.5">
              Frost + Lantern
            </div>
          </div>
        </div>
        <div className="ss-card p-2 rounded-[9px] border flex items-center gap-2">
          <div className="flex items-center -space-x-1 shrink-0">
            <TowerArtIcon type="ice" size={20} />
            <TowerArtIcon type="zap" size={20} />
          </div>
          <div className="min-w-0">
            <div className="ss-disp text-[10.5px] font-bold text-[#d8b4fe] leading-tight">
              Shock Chain
            </div>
            <div className="ss-ui text-[10px] text-[#cbbca0] leading-none mt-0.5">
              Frost + Tesla
            </div>
          </div>
        </div>
        <div className="ss-card p-2 rounded-[9px] border flex items-center gap-2">
          <ShockBellPowerIcon size={20} />
          <div className="min-w-0">
            <div className="ss-disp text-[10.5px] font-bold text-[#fde047] leading-tight">
              Shock Bell
            </div>
            <div className="ss-ui text-[10px] text-[#cbbca0] leading-none mt-0.5">
              Stun &amp; Reveal
            </div>
          </div>
        </div>
        <div className="ss-card p-2 rounded-[9px] border flex items-center gap-2">
          <SpeedBoostPowerIcon size={20} />
          <div className="min-w-0">
            <div className="ss-disp text-[10.5px] font-bold text-[#e9d5ff] leading-tight">
              Speed Boost
            </div>
            <div className="ss-ui text-[10px] text-[#cbbca0] leading-none mt-0.5">Rapid Fire</div>
          </div>
        </div>
      </div>

      <div className="ss-card w-full p-2 rounded-[9px] border flex flex-wrap items-center justify-center gap-1.5">
        {controls.map(([keycap, action]) => (
          <span
            key={keycap}
            className="ss-ui inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#0b0811] border border-[#c9a24b]/35 text-[10px] font-semibold text-[#e2d4b5] leading-none"
          >
            <strong className="px-1 py-[1px] rounded bg-[#23192f] border border-[#c9a24b]/50 text-[#fef08a] font-extrabold">
              {keycap}
            </strong>
            <span>{action}</span>
          </span>
        ))}
      </div>

      <GameButton
        variant="ironBrass"
        size="md"
        title="Close How to Play"
        onClick={onClose}
        className="w-full"
      >
        <CloseCrossIcon size={16} />
        <span>Close</span>
      </GameButton>
    </ModalShell>
  )
}
