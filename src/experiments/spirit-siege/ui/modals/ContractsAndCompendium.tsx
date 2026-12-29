import { formatCompactNumber, formatNumber } from '../../../shared/utils/format.ts'
import { GHOST_SPECS } from '../../config/ghosts.ts'
import {
  ACHIEVEMENTS,
  type AchievementSpec,
  getAchievementCounts,
  getAchievementProgress,
} from '../../config/progression.ts'
import { gameAudio } from '../../platform/audio.ts'
import type { SiegeController } from '../../platform/useSpiritSiegeController.ts'
import type { GhostType } from '../../types.ts'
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
  `Ice Break|#79a7c7|Sun Lantern bolts shatter chilled ghosts for +50% burst & stop Split Ghosts!
Shock Chain|#9d75b8|Tesla Coil hits a chilled ghost for +2 extra lightning jumps!
Coin Burn|#d4af37|Burning ghosts drop extra Coins & cut Heart Ghost healing in half!`,
)
const TRAIT_ENTRIES = splitRows(
  `Armored Bands|#cbd5e1|+42% HP & takes less damage until cracked below 50% HP!
Cloaked Shimmer|#c084fc|Hidden from standard towers—reveal with Frost Bell, Beacon Tower, Heavy Rifle, or Shock Bell!`,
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

function AchievementRow({
  spec,
  progress,
  claimed,
  onClaim,
}: {
  spec: AchievementSpec
  progress: number
  claimed: boolean
  onClaim: () => void
}) {
  const done = progress >= spec.target
  let buttonTitle = `Progress: ${formatNumber(progress)} / ${formatNumber(spec.target)}`
  if (claimed) {
    buttonTitle = 'Achievement reward already claimed'
  } else if (done) {
    buttonTitle = `Claim +${formatNumber(spec.rewardGems)} Star Gems`
  }
  return (
    <div className="ss-card w-full p-2.5 rounded-[9px] border flex items-center justify-between gap-2">
      <div className="min-w-0 flex-1">
        <div className="font-bold text-xs sm:text-sm text-[#f7ecd0] leading-tight">
          {spec.title}
        </div>
        <div className="text-[11px] md:text-xs text-[#cbbca0] leading-snug mt-0.5">{spec.desc}</div>
        <div className="w-full h-2 rounded-[3px] bg-[#08060c] border border-[#c9a24b]/30 mt-1.5 overflow-hidden">
          <div
            className="h-full transition-all duration-200"
            style={{
              background: claimed
                ? 'linear-gradient(90deg, #b88b32 0%, #ebd28f 100%)'
                : 'linear-gradient(90deg, #1d6e5c 0%, #52bfa4 100%)',
              width: `${Math.min(100, (progress / spec.target) * 100)}%`,
            }}
          />
        </div>
        <div className="flex items-center gap-2 text-[11px] md:text-[13px] text-[#b8a786] mt-1 leading-none tabular-nums">
          <span className="leading-none">
            {formatNumber(progress)} / {formatNumber(spec.target)}
          </span>
          <span className="inline-flex items-center gap-1 text-[#a9cce3] font-bold leading-none">
            <StarGemIcon size={10} />
            <span className="leading-none">+{formatCompactNumber(spec.rewardGems)}</span>
          </span>
        </div>
      </div>
      {claimed || done ? (
        <StackBtn
          variant={done && !claimed ? 'emerald' : 'iron'}
          size="sm"
          rivets={false}
          disabled={!done || claimed}
          title={buttonTitle}
          onClick={onClaim}
          className="shrink-0 h-[46px] w-[72px] px-1"
          icon={claimed ? <CheckSealIcon size={16} /> : <StarGemIcon size={16} />}
          label={claimed ? 'Done' : 'Claim'}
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
            {formatNumber(progress)}/{formatNumber(spec.target)}
          </span>
        </GameButton>
      )}
    </div>
  )
}

export function DailyContractsModal({ c }: { c: SiegeController }) {
  const { meta } = c.save
  const claimedSet = new Set(meta.claimedAchievements)
  const { total, unlocked, claimable } = getAchievementCounts(meta)
  const claimableGems = ACHIEVEMENTS.reduce((sum, spec) => {
    const ready = !claimedSet.has(spec.id) && getAchievementProgress(meta, spec) >= spec.target
    return ready ? sum + spec.rewardGems : sum
  }, 0)

  return (
    <ModalShell
      titleNode={
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="ss-disp font-black tracking-[0.04em] leading-none text-xl sm:text-2xl text-[#8fe0cb]">
            Challenges
          </h2>
          <span className="ss-chip ss-disp inline-flex items-center justify-center h-[24px] px-2 rounded-[6px] bg-[#120d17] border border-[#52bfa4]/45 text-[#9ce5d1] font-bold text-[11px] leading-none tabular-nums shrink-0">
            {formatNumber(unlocked)} / {formatNumber(total)}
          </span>
        </div>
      }
      accent="#52bfa4"
      borderClass="border-[#52bfa4]/55"
      maxWidthClass="max-w-[540px]"
      panelClass="max-h-[calc(100dvh-16px)] flex flex-col overflow-hidden p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5"
      headerRight={<GemChip starGems={meta.starGems} />}
    >
      {claimable >= 2 ? (
        <GameButton
          variant="emerald"
          size="sm"
          rivets={false}
          title={`Claim all ${formatNumber(claimable)} ready achievement rewards (+${formatNumber(claimableGems)} Star Gems)`}
          onClick={() => c.claimAllAchievements()}
          className="w-full shrink-0"
        >
          <StarGemIcon size={14} />
          <span>
            Claim All ({formatNumber(claimable)}) · +{formatNumber(claimableGems)}
          </span>
        </GameButton>
      ) : null}
      <div className="w-full flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">
        {ACHIEVEMENTS.map((spec) => (
          <AchievementRow
            key={spec.id}
            spec={spec}
            progress={getAchievementProgress(meta, spec)}
            claimed={claimedSet.has(spec.id)}
            onClaim={() => c.claimAchievement(spec.id)}
          />
        ))}
      </div>
      <div className="w-full shrink-0">
        <ModalBackBtn title="Close Challenges" c={c} />
      </div>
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
      panelClass="max-h-[calc(100dvh-24px)] overflow-hidden p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5"
    >
      <div className="flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center gap-3 pr-0.5">
        <EntrySection
          heading="Arcane Tower Combos"
          entries={COMBO_ENTRIES}
          seenNames={seenCombos}
        />
        <EntrySection
          heading="Special Traits (Round 3+)"
          entries={TRAIT_ENTRIES}
          className="text-[12px] md:text-sm"
        />
        <div className="w-full grid grid-cols-1 min-[370px]:grid-cols-2 md:grid-cols-3 gap-1.5 pb-1">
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
      </div>
      <div className="shrink-0 w-full flex justify-center pt-1.5 border-t border-[#79a7c7]/25">
        <ModalBackBtn title="Close Spectral Compendium" c={c} />
      </div>
    </ModalShell>
  )
}
