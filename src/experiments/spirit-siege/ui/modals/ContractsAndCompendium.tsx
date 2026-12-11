import { formatNumber } from '../../../shared/utils/format.ts'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import { gameAudio } from '../../platform/audio.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import type { DailyGoal, GhostType } from '../../types.ts'
import { GameButton, StackBtn } from '../chrome/GameButton.tsx'
import { GemChip, ModalShell } from '../chrome/ModalShell.tsx'
import { GhostPortraitIcon } from '../icons/GhostIcons.tsx'
import { CheckSealIcon, ChevronNavIcon, StarGemIcon } from '../icons/HudActionIcons.tsx'

const splitRows = (s: string) =>
  s.split('\n').map((r) => r.split('|')) as unknown as readonly (readonly [
    string,
    string,
    string,
  ])[]

const COMBO_ENTRIES = splitRows(
  `Ice Break|#79a7c7|Spirit Lantern bolts shatter chilled ghosts for +50% burst & stop Split Ghosts!
Shock Chain|#9d75b8|Aether Coil hits chilled ghost for +2 extra lightning jumps!
Coin Burn|#d4af37|Burning ghosts drop extra Coins & cuts Heart Ghost healing in half!`,
)
const TRAIT_ENTRIES = splitRows(
  `Armored Bands|#cbd5e1|+42% HP & takes less damage until cracked below 50% HP!
Cloaked Shimmer|#c084fc|Hidden from standard towers—reveal with Chilling Belfry, Seance Shrine, Relic Rifle, or Shock Bell!`,
)

const ModalBackBtn = ({ title, c }: { title: string; c: SiegeController }) => (
  <GameButton
    variant="ironBrass"
    size="md"
    title={title}
    onClick={() => {
      gameAudio.playCrispClick()
      c.setActiveSubModal('none')
    }}
    className="w-full"
  >
    <ChevronNavIcon dir="left" size={16} />
    <span>Back</span>
  </GameButton>
)

function DailyGoalRow({ goal, onClaim }: { goal: DailyGoal; onClaim: () => void }) {
  const done = goal.progress >= goal.target
  let buttonTitle = `Progress: ${formatNumber(goal.progress)} / ${formatNumber(goal.target)}`
  if (goal.claimed) {
    buttonTitle = 'Contract reward already claimed'
  } else if (done) {
    buttonTitle = `Claim +${formatNumber(goal.rewardGems)} Star Gems`
  }
  return (
    <div className="ss-card w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2">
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
        <div className="flex items-center gap-2 text-[11px] md:text-[13px] text-[#b8a786] mt-1 leading-none tabular-nums">
          <span className="leading-none">
            {formatNumber(goal.progress)} / {formatNumber(goal.target)}
          </span>
          <span className="inline-flex items-center gap-1 text-[#a9cce3] font-bold leading-none">
            <StarGemIcon size={10} />
            <span className="leading-none">+{formatNumber(goal.rewardGems)}</span>
          </span>
        </div>
      </div>
      {goal.claimed || done ? (
        <StackBtn
          variant={done && !goal.claimed ? 'emerald' : 'iron'}
          size="sm"
          rivets={false}
          disabled={!done || goal.claimed}
          title={buttonTitle}
          onClick={onClaim}
          className="shrink-0 h-[46px] w-[72px] px-1"
          icon={goal.claimed ? <CheckSealIcon size={16} /> : <StarGemIcon size={16} />}
          label={goal.claimed ? 'Done' : 'Claim'}
          iconClass="h-[16px]"
          labelClass="text-[9px] md:text-[11px] leading-none"
        />
      ) : (
        <GameButton
          variant="iron"
          size="sm"
          disabled
          title={buttonTitle}
          onClick={onClaim}
          className="shrink-0 h-[46px] w-[72px] px-1"
        >
          <span className="text-[10px] md:text-xs leading-none tabular-nums">
            {formatNumber(goal.progress)}/{formatNumber(goal.target)}
          </span>
        </GameButton>
      )}
    </div>
  )
}

export function DailyContractsModal({ c }: { c: SiegeController }) {
  const { starGems, dailyStreak, dailyGoals } = c.save.meta
  return (
    <ModalShell
      title="Daily Contracts"
      titleClass="text-xl sm:text-2xl text-[#8fe0cb]"
      accent="#52bfa4"
      borderClass="border-[#52bfa4]/55"
      headerRight={<GemChip starGems={starGems} />}
    >
      <div className="ss-card w-full p-2.5 rounded-[9px] border">
        <div className="ss-disp text-[11px] md:text-[13px] font-bold text-[#d4c4a2] mb-2 flex items-center justify-between leading-none">
          <span className="ss-opt-text">7-Night Vigil</span>
          <span className="ss-opt-text text-[#e8cf8a]">Day {dailyStreak} / 7</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <div
              key={day}
              title={`Night ${day} of 7${day <= dailyStreak ? ' — Completed' : ''}`}
              className={`ss-disp h-[28px] rounded-[5px] flex items-center justify-center text-[10px] md:text-xs font-bold leading-none border ${day <= dailyStreak ? 'text-[#1b1104] border-[#f5e4b3]' : 'bg-[#120d17] text-[#8a7c62] border-[#c9a24b]/25'}`}
              style={
                day <= dailyStreak
                  ? { backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #b88b32 100%)' }
                  : undefined
              }
            >
              <span className="ss-opt-text">D{day}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="w-full flex flex-col gap-2">
        {dailyGoals.map((goal) => (
          <DailyGoalRow key={goal.id} goal={goal} onClaim={() => c.claimGoal(goal.id)} />
        ))}
      </div>
      <ModalBackBtn title="Close Daily Contracts" c={c} />
    </ModalShell>
  )
}

const getGhostNameColor = (type: GhostType, seen: boolean, specColor: string): string => {
  if (!seen) {
    return '#b8aa8f'
  }
  if (type === 'wraith_knight') {
    return '#a5b4fc'
  }
  return type === 'dreadnought' ? '#fca5a5' : specColor
}

function EntrySection({
  heading,
  entries,
  seenNames,
  className = '',
}: {
  heading: string
  entries: readonly (readonly [string, string, string])[]
  seenNames?: readonly string[]
  className?: string
}) {
  return (
    <div className="ss-card w-full p-2.5 rounded-[9px] border text-xs">
      <div className="ss-disp font-bold text-[#e8cf8a] mb-1.5 tracking-[0.04em]">{heading}</div>
      <div className={`text-[#e2d4b5] space-y-1.5 ${className}`}>
        {entries.map(([name, color, desc]) => (
          <div key={name} className="flex items-start gap-2">
            <span className="w-[14px] h-[16px] mt-[1px] flex items-center justify-center shrink-0">
              {seenNames?.includes(name) ? (
                <CheckSealIcon size={14} />
              ) : (
                <span className="w-2 h-2 rotate-45" style={{ backgroundColor: color }} />
              )}
            </span>
            <span className="leading-snug">
              <strong className="text-[#f7ecd0]">{name}:</strong> {desc}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function SpectralCompendiumModal({ c }: { c: SiegeController }) {
  const { seenGhosts, seenCombos } = c.save.meta
  return (
    <ModalShell
      title="Spectral Compendium"
      titleClass="text-xl sm:text-2xl text-[#c8e0f0] tracking-[0.05em]"
      accent="#79a7c7"
      borderClass="border-[#79a7c7]/55"
      maxWidthClass="max-w-2xl"
      panelClass="max-h-[calc(100dvh-24px)] overflow-y-auto p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5"
    >
      <EntrySection heading="Arcane Tower Combos" entries={COMBO_ENTRIES} seenNames={seenCombos} />
      <EntrySection
        heading="Special Traits (Round 3+)"
        entries={TRAIT_ENTRIES}
        className="text-[12px] md:text-sm"
      />
      <div className="w-full grid grid-cols-1 min-[370px]:grid-cols-2 md:grid-cols-3 gap-1.5">
        {(Object.keys(GHOST_SPECS) as GhostType[]).map((gt) => {
          const [sp, seen] = [GHOST_SPECS[gt], seenGhosts.includes(gt)]
          return (
            <div key={gt} className="ss-card p-2 rounded-[9px] border flex items-start gap-2">
              <GhostPortraitIcon type={gt} locked={!seen} size={32} />
              <div className="min-w-0">
                <div
                  className="ss-disp font-bold text-xs leading-tight"
                  style={{ color: getGhostNameColor(gt, seen, sp.color) }}
                >
                  {seen ? sp.name : 'Unknown Spirit'}
                </div>
                <div className="text-[11px] md:text-[13px] text-[#cbbca0] leading-snug mt-0.5">
                  {seen ? sp.tip : 'Play more rounds to log this spirit.'}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <ModalBackBtn title="Close Spectral Compendium" c={c} />
    </ModalShell>
  )
}
