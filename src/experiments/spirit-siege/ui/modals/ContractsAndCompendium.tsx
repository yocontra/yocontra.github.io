import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { formatNumber } from '../../../shared/utils/format.ts'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import { THEME } from '../../config/theme.ts'
import type { DailyGoal, GhostType } from '../../types.ts'
import { GameButton } from '../chrome/GameButton.tsx'
import { GAME_PANEL_STYLE, VICTORIAN_CARD_STYLE } from '../chrome/Styles.ts'
import { BrassDivider, OrnamentalCorners } from '../icons/CrestIcons.tsx'
import { GhostPortraitIcon } from '../icons/GhostIcons.tsx'
import { CheckSealIcon, ChevronNavIcon, StarGemIcon } from '../icons/HudActionIcons.tsx'

function DailyGoalButtonBody({ goal, done }: { goal: DailyGoal; done: boolean }) {
  if (goal.claimed) {
    return (
      <>
        <span className="h-[16px] flex items-center justify-center">
          <CheckSealIcon size={16} />
        </span>
        <span className="text-[9px] leading-none">Done</span>
      </>
    )
  }
  if (done) {
    return (
      <>
        <span className="h-[16px] flex items-center justify-center">
          <StarGemIcon size={16} />
        </span>
        <span className="text-[9px] leading-none">Claim</span>
      </>
    )
  }
  return (
    <span className="text-[10px] leading-none tabular-nums">
      {formatNumber(goal.progress)}/{formatNumber(goal.target)}
    </span>
  )
}

function DailyGoalRow({ goal, onClaim }: { goal: DailyGoal; onClaim: () => void }) {
  const done = goal.progress >= goal.target
  let buttonTitle = `Progress: ${formatNumber(goal.progress)} / ${formatNumber(goal.target)}`
  if (goal.claimed) {
    buttonTitle = 'Contract reward already claimed'
  } else if (done) {
    buttonTitle = `Claim +${formatNumber(goal.rewardGems)} Star Gems`
  }

  return (
    <div
      className="w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2"
      style={VICTORIAN_CARD_STYLE}
    >
      <div className="min-w-0 flex-1">
        <div className="font-bold text-xs sm:text-sm text-[#f7ecd0]">{goal.label}</div>
        <div className="w-full h-2 rounded-[3px] bg-[#08060c] border border-[#c9a24b]/30 mt-1 overflow-hidden">
          <div
            className="h-full"
            style={{
              background: 'linear-gradient(90deg, #1d6e5c 0%, #52bfa4 100%)',
              width: `${Math.min(100, (goal.progress / goal.target) * 100)}%`,
            }}
          />
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#b8a786] mt-1 leading-none tabular-nums">
          <span className="leading-none">
            {formatNumber(goal.progress)} / {formatNumber(goal.target)}
          </span>
          <span className="inline-flex items-center gap-1 text-[#a9cce3] font-bold leading-none">
            <StarGemIcon size={10} />
            <span className="leading-none">+{formatNumber(goal.rewardGems)}</span>
          </span>
        </div>
      </div>
      <GameButton
        variant={done && !goal.claimed ? 'emerald' : 'iron'}
        size="sm"
        rivets={false}
        disabled={!done || goal.claimed}
        title={buttonTitle}
        onClick={onClaim}
        className="shrink-0 h-[46px] w-[72px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <DailyGoalButtonBody goal={goal} done={done} />
        </div>
      </GameButton>
    </div>
  )
}

/** Daily Contracts & 7-Night Vigil streak modal. */
export function DailyContractsModal({
  starGems,
  dailyStreak,
  dailyGoals,
  onClaimGoal,
  onClose,
}: {
  starGems: number
  dailyStreak: number
  dailyGoals: DailyGoal[]
  onClaimGoal: (goalId: string) => void
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <div
        className="relative w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#52bfa4]/55 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#52bfa4" />
        <div className="w-full flex items-center justify-between gap-2">
          <h2
            className="text-xl sm:text-2xl font-black text-[#8fe0cb] tracking-[0.04em] leading-none"
            style={{ fontFamily: THEME.displayFont }}
          >
            Daily Contracts
          </h2>
          <span
            title={`Available Star Gems: ${formatNumber(starGems)}`}
            className="ss-chip inline-flex items-center justify-center gap-1.5 h-[28px] px-2.5 rounded-[7px] bg-[#2a1f0f] border border-[#c9a24b]/60 text-[#f5e1a4] font-bold text-xs leading-none tabular-nums"
            style={{ fontFamily: THEME.displayFont }}
          >
            <StarGemIcon size={13} />
            <span className="leading-none">{formatNumber(starGems)}</span>
          </span>
        </div>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#52bfa4" />
        </div>

        <div className="w-full p-2.5 rounded-[9px] border" style={VICTORIAN_CARD_STYLE}>
          <div
            className="text-[11px] font-bold text-[#d4c4a2] mb-2 flex items-center justify-between leading-none"
            style={{ fontFamily: THEME.displayFont }}
          >
            <span className="ss-opt-text">7-Night Vigil</span>
            <span className="ss-opt-text text-[#e8cf8a]">Day {dailyStreak} / 7</span>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <div
                key={day}
                title={`Night ${day} of 7${day <= dailyStreak ? ' — Completed' : ''}`}
                className={`h-[28px] rounded-[5px] flex items-center justify-center text-[10px] font-bold leading-none border ${
                  day <= dailyStreak
                    ? 'text-[#1b1104] border-[#f5e4b3]'
                    : 'bg-[#120d17] text-[#8a7c62] border-[#c9a24b]/25'
                }`}
                style={{
                  fontFamily: THEME.displayFont,
                  ...(day <= dailyStreak
                    ? { backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #b88b32 100%)' }
                    : {}),
                }}
              >
                <span className="ss-opt-text">D{day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full flex flex-col gap-2">
          {dailyGoals.map((goal) => (
            <DailyGoalRow key={goal.id} goal={goal} onClaim={() => onClaimGoal(goal.id)} />
          ))}
        </div>

        <GameButton
          variant="ironBrass"
          size="md"
          title="Close Daily Contracts"
          onClick={onClose}
          className="w-full"
        >
          <ChevronNavIcon dir="left" size={16} />
          <span>Back</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}

function getGhostNameColor(type: GhostType, seen: boolean, specColor: string): string {
  if (!seen) {
    return '#b8aa8f'
  }
  if (type === 'wraith_knight') {
    return '#a5b4fc'
  }
  if (type === 'dreadnought') {
    return '#fca5a5'
  }
  return specColor
}

function CompendiumReferenceCards({ seenCombos }: { seenCombos: string[] }) {
  return (
    <>
      <div className="w-full p-2.5 rounded-[9px] border text-xs" style={VICTORIAN_CARD_STYLE}>
        <div
          className="font-bold text-[#e8cf8a] mb-1.5 tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Arcane Tower Combos
        </div>
        <div className="text-[#e2d4b5] space-y-1.5">
          <div className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              {seenCombos.includes('Ice Break') ? (
                <CheckSealIcon size={14} />
              ) : (
                <span className="w-2 h-2 rotate-45 bg-[#79a7c7]" />
              )}
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">Ice Break:</strong> Spirit Lantern bolts shatter
              chilled ghosts for +50% burst &amp; stop Split Ghosts!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              {seenCombos.includes('Shock Chain') ? (
                <CheckSealIcon size={14} />
              ) : (
                <span className="w-2 h-2 rotate-45 bg-[#9d75b8]" />
              )}
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">Shock Chain:</strong> Aether Coil hits chilled
              ghost for +2 extra lightning jumps!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              {seenCombos.includes('Coin Burn') ? (
                <CheckSealIcon size={14} />
              ) : (
                <span className="w-2 h-2 rotate-45 bg-[#d4af37]" />
              )}
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">Coin Burn:</strong> Burning ghosts drop extra Coins
              &amp; cuts Heart Ghost healing in half!
            </span>
          </div>
        </div>
      </div>

      <div className="w-full p-2.5 rounded-[9px] border text-xs" style={VICTORIAN_CARD_STYLE}>
        <div
          className="font-bold text-[#e8cf8a] mb-1.5 tracking-[0.04em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Special Traits (Round 3+)
        </div>
        <div className="text-[#e2d4b5] space-y-1.5 text-[12px]">
          <div className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rotate-45 bg-[#cbd5e1]" />
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">Armored Bands:</strong> +42% HP &amp; takes less
              damage until cracked below 50% HP!
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rotate-45 bg-[#c084fc]" />
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">Cloaked Shimmer:</strong> Hidden from standard
              towers—reveal with Chilling Belfry, Seance Shrine, Relic Rifle, or Shock Bell!
            </span>
          </div>
        </div>
      </div>
    </>
  )
}

/** Spectral Compendium (Ghost Guide & Combo Tracker) modal. */
export function SpectralCompendiumModal({
  seenGhosts,
  seenCombos,
  onClose,
}: {
  seenGhosts: GhostType[]
  seenCombos: string[]
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50} maxWidthClass="max-w-2xl">
      <div
        className="relative w-full max-h-[calc(100dvh-24px)] overflow-y-auto flex flex-col items-center backdrop-blur-xl border-2 border-[#79a7c7]/55 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
        style={GAME_PANEL_STYLE}
      >
        <OrnamentalCorners color="#79a7c7" />
        <h2
          className="text-xl sm:text-2xl font-black text-[#c8e0f0] tracking-[0.05em]"
          style={{ fontFamily: THEME.displayFont }}
        >
          Spectral Compendium
        </h2>
        <div className="[@media(max-height:450px)]:hidden w-full flex justify-center">
          <BrassDivider color="#79a7c7" />
        </div>

        <CompendiumReferenceCards seenCombos={seenCombos} />

        <div className="w-full grid grid-cols-1 min-[370px]:grid-cols-2 md:grid-cols-3 gap-1.5">
          {(Object.keys(GHOST_SPECS) as GhostType[]).map((gt) => {
            const sp = GHOST_SPECS[gt]
            const seen = seenGhosts.includes(gt)
            return (
              <div
                key={gt}
                className="p-2 rounded-[9px] border flex items-start gap-2"
                style={VICTORIAN_CARD_STYLE}
              >
                <GhostPortraitIcon type={gt} locked={!seen} size={32} />
                <div className="min-w-0">
                  <div
                    className="font-bold text-xs leading-tight"
                    style={{
                      color: getGhostNameColor(gt, seen, sp.color),
                      fontFamily: THEME.displayFont,
                    }}
                  >
                    {seen ? sp.name : 'Unknown Spirit'}
                  </div>
                  <div className="text-[11px] text-[#cbbca0] leading-snug mt-0.5">
                    {seen ? sp.tip : 'Play more rounds to log this spirit.'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <GameButton
          variant="ironBrass"
          size="md"
          title="Close Spectral Compendium"
          onClick={onClose}
          className="w-full"
        >
          <ChevronNavIcon dir="left" size={16} />
          <span>Back</span>
        </GameButton>
      </div>
    </MenuOverlay>
  )
}
