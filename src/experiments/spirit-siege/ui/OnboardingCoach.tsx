import { formatNumber } from '../../shared/utils/format.ts'
import { GHOST_SPECS } from '../config/ghosts.ts'
import { BONUS_PERKS } from '../config/progression.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import type { HudSnapshot, OnboardingStep, ScreenFlashKind, TowerType } from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { GothicWaveRibbonBanner, SovereignBossBar } from './chrome/HudGauges.tsx'
import { GAME_DOCK_STYLE } from './chrome/Styles.ts'
import { OrnamentalCorners } from './icons/CrestIcons.tsx'
import { GhostPortraitIcon } from './icons/GhostIcons.tsx'
import {
  CheckSealIcon,
  ShockBellPowerIcon,
  StarGemIcon,
  TowerGridIcon,
} from './icons/HudActionIcons.tsx'
import { TowerArtIcon } from './icons/TowerIcons.tsx'

const TOWER_PLACEMENT_HINTS = Object.fromEntries(
  'fire:Straightaways (linear pierce)|ice:Loops & bends (360° frost)|sun:90° corners (8-way burst)|zap:Dense packs (chain arcs)|sniper:Any back tile (global range)|alch:Path merges (acid puddles)'
    .split('|')
    .map((s) => s.split(':')),
) as Record<TowerType, string>
const ONBOARDING_STEPS = [1, 2, 3, 4, 5] as const
const FLASH_SHADOW: Record<ScreenFlashKind, string> = {
  damage: 'inset 0 0 75px 18px rgba(248, 113, 113, 0.58)',
  power: 'inset 0 0 65px 14px rgba(250, 204, 21, 0.45)',
  combo: 'inset 0 0 55px 12px rgba(103, 232, 249, 0.4)',
}

export interface OnboardingMeta {
  readonly index: number
  readonly title: string
  readonly body: string
}

const getDotClass = (dot: number, cur: number) => {
  if (dot < cur) {
    return 'w-1.5 bg-[#52bfa4]'
  }
  return dot === cur ? 'w-3.5 bg-[#d4af37]' : 'w-1.5 bg-[#c9a24b]/25'
}

function OnboardingCoachCard({
  onboardingMeta,
  onboardingStep,
  onFinishOnboarding,
}: {
  onboardingMeta: OnboardingMeta
  onboardingStep: OnboardingStep
  onFinishOnboarding: (showToast: boolean) => void
}) {
  return (
    <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[92%] max-w-[368px]">
      <div
        className="relative pointer-events-auto px-3.5 py-2.5 rounded-xl backdrop-blur-xl border-2 border-[#c9a24b]/60 flex items-center justify-between gap-2.5"
        style={GAME_DOCK_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />
        <div className="min-w-0 flex-1 relative z-10">
          <div className="flex items-center gap-2 leading-none">
            <span className="ss-disp text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] leading-none text-[#d4af37]">
              Step {onboardingMeta.index}/5
            </span>
            <div className="flex items-center gap-1">
              {ONBOARDING_STEPS.map((dot) => (
                <span
                  key={dot}
                  className={`h-1.5 rounded-[2px] transition-all ${getDotClass(dot, onboardingMeta.index)}`}
                />
              ))}
            </div>
          </div>
          <div className="ss-disp text-xs sm:text-[13px] md:text-[15px] font-bold text-[#f7ecd0] leading-tight mt-0.5">
            {onboardingMeta.title}
          </div>
          <div className="text-[12px] md:text-sm text-[#cbbca0] leading-snug mt-0.5">
            {onboardingMeta.body}
          </div>
        </div>
        <div className="shrink-0 flex flex-col gap-1.5 relative z-10">
          {onboardingStep === 'upgrade_tower' ? (
            <GameButton
              variant="emerald"
              size="xs"
              rivets={false}
              title="Complete the interactive tutorial"
              onClick={() => onFinishOnboarding(true)}
              className="whitespace-nowrap"
            >
              Got It
            </GameButton>
          ) : null}
          <GameButton
            variant="iron"
            size="xs"
            title="Dismiss the interactive tutorial"
            onClick={() => {
              gameAudio.playCrispClick()
              onFinishOnboarding(false)
            }}
            className="whitespace-nowrap"
          >
            Skip
          </GameButton>
        </div>
      </div>
    </div>
  )
}

function WaveScoutOverlay({ hud, hideScout }: { hud: HudSnapshot; hideScout: boolean }) {
  return (
    <div
      className={`absolute top-2 z-10 pointer-events-none flex flex-col gap-1 max-w-[220px] ${hideScout ? 'hidden md:flex' : 'flex'}`}
      style={{ left: 'max(8px, var(--game-safe-left, env(safe-area-inset-left, 0px)))' }}
    >
      {!hud.waveActive && hud.nextWavePreview.length > 0 ? (
        <div className="ss-chip-bg inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[#c9a24b]/45 backdrop-blur-sm shadow">
          <span className="ss-disp ss-opt-text text-[10px] md:text-xs font-bold text-[#d4af37] uppercase tracking-[0.08em]">
            Next:
          </span>
          <div className="flex items-center gap-1.5">
            {hud.nextWavePreview.slice(0, 4).map((item) => (
              <div
                key={item.type}
                className="inline-flex items-center gap-0.5 leading-none"
                title={`${GHOST_SPECS[item.type].name} x${formatNumber(item.count)} — ${GHOST_SPECS[item.type].tip}`}
              >
                <GhostPortraitIcon type={item.type} size={20} />
                <span className="text-[10.5px] md:text-xs font-bold text-[#f3e7ca] tabular-nums leading-none">
                  x{formatNumber(item.count)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {hud.activePerks.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {hud.activePerks.map((pid) => {
            const perk = BONUS_PERKS.find((b) => b.id === pid)
            return perk ? (
              <span
                key={pid}
                title={`${perk.name}: ${perk.desc}`}
                className="ss-chip-bg ss-disp inline-flex items-center justify-center h-[22px] md:h-[26px] px-2 md:px-2.5 rounded-[6px] border border-[#c9a24b]/40 text-[10px] md:text-xs font-bold leading-none shadow"
                style={{ color: perk.color }}
              >
                {perk.badge}
              </span>
            ) : null
          })}
        </div>
      ) : null}
    </div>
  )
}

function TopPromptPill({
  className,
  style,
  children,
}: {
  className: string
  style: React.CSSProperties
  children: React.ReactNode
}) {
  return (
    <div className="ss-banner-in absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[calc(100%-16px)] max-w-[430px] flex justify-center">
      <div
        className={`ss-chip px-3 py-1.5 rounded-xl font-bold text-[11px] sm:text-xs md:text-sm shadow-xl border-2 flex flex-wrap items-center justify-center gap-2 pointer-events-auto text-center ${className}`}
        style={style}
      >
        {children}
      </div>
    </div>
  )
}

function PlacementPromptBar({
  quickBuildType,
  onClear,
}: {
  quickBuildType: TowerType | null
  onClear: () => void
}) {
  return (
    <TopPromptPill
      className="border-[#c9a24b]/65 text-[#f3e7ca] font-semibold leading-tight"
      style={GAME_DOCK_STYLE}
    >
      {quickBuildType ? (
        <TowerArtIcon type={quickBuildType} size={18} />
      ) : (
        <TowerGridIcon size={16} />
      )}
      <span className="leading-snug">
        {quickBuildType ? (
          <>
            <strong className="ss-disp" style={{ color: TOWER_SPECS[quickBuildType].color }}>
              {TOWER_SPECS[quickBuildType].name}:
            </strong>{' '}
            {TOWER_PLACEMENT_HINTS[quickBuildType]}
          </>
        ) : (
          <>
            <strong className="ss-disp text-[#f5e1a4]">Tile Selected:</strong> Pick a tower below to
            build here
          </>
        )}
      </span>
      <GameButton
        variant="ironBrass"
        size="xs"
        title={quickBuildType ? 'Exit tower placement mode' : 'Deselect build tile'}
        onClick={onClear}
        className="shrink-0"
      >
        {quickBuildType ? 'Done' : 'Cancel'}
      </GameButton>
    </TopPromptPill>
  )
}

export function GameplayOverlays({ c }: { c: SiegeController }) {
  const {
    hud,
    isSimPaused,
    claimableGoalsCount,
    roundBanner,
    screenFlash,
    onboardingMeta,
    onboardingStep,
    onboardingDoneToast,
    quickBuildType,
  } = c
  const clearSel = () => c.gameApiRef.current?.clearSelection()
  const flashEl =
    screenFlash === 'none' ? null : (
      <div
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
        style={{ boxShadow: FLASH_SHADOW[screenFlash] }}
      />
    )
  if (isSimPaused) {
    return flashEl
  }
  const hideScout = Boolean(
    onboardingMeta ||
      hud.bossHud ||
      hud.activePowerMode === 'shock_bell' ||
      quickBuildType ||
      hud.selectedPadId,
  )

  return (
    <>
      {hud.comboStreak >= 2 || claimableGoalsCount > 0 ? (
        <div
          className="absolute top-2 z-20 flex flex-col items-end gap-1.5 pointer-events-none"
          style={{ right: 'max(8px, var(--game-safe-right, env(safe-area-inset-right, 0px)))' }}
        >
          {hud.comboStreak >= 2 ? (
            <span
              title={`Active Elemental Combo Streak x${hud.comboStreak} (bonus Coins & Score!)`}
              className="ss-banner-in ss-chip ss-disp pointer-events-auto inline-flex items-center justify-center h-[30px] md:h-[34px] px-2.5 md:px-3 rounded-[8px] bg-[#0f2c27]/95 border border-[#52bfa4]/65 text-[#9ce5d1] font-bold text-[11px] md:text-[13px] whitespace-nowrap leading-none shadow-lg tabular-nums"
            >
              <span className="leading-none">COMBO x{hud.comboStreak}</span>
            </span>
          ) : null}
          {claimableGoalsCount > 0 ? (
            <GameButton
              variant="emerald"
              size="xs"
              rivets={false}
              title="Open Daily Contracts to claim your completed Star Gem rewards"
              onClick={() => {
                gameAudio.playCrispClick()
                haptics.tap()
                c.setActiveSubModal('goals')
              }}
              className="ss-banner-in pointer-events-auto h-[30px] px-2.5 whitespace-nowrap shadow-lg"
            >
              <StarGemIcon size={12} />
              <span>Claim +{formatNumber(claimableGoalsCount)}</span>
            </GameButton>
          ) : null}
        </div>
      ) : null}

      {hud.bossHud && hud.activePowerMode === 'none' && !quickBuildType && !hud.selectedPadId ? (
        <div className="ss-banner-in pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,340px)]">
          <SovereignBossBar {...hud.bossHud} />
        </div>
      ) : null}

      {roundBanner ? (
        <div
          className={`ss-banner-in pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 ${hud.bossHud ? 'top-16 [@media(max-height:450px)]:top-14' : 'top-3 [@media(max-height:450px)]:top-2'}`}
        >
          <GothicWaveRibbonBanner {...roundBanner} />
        </div>
      ) : null}

      {flashEl}
      {onboardingMeta && hud.activePowerMode === 'none' && !hud.bossHud ? (
        <OnboardingCoachCard
          onboardingMeta={onboardingMeta}
          onboardingStep={onboardingStep}
          onFinishOnboarding={c.finishOnboarding}
        />
      ) : null}

      {onboardingDoneToast ? (
        <TopPromptPill
          className="ss-ui px-4 py-2 rounded-lg border-[#7ee6cc] text-[#f8fffd] leading-tight"
          style={{ backgroundImage: 'linear-gradient(180deg, #1f7d67 0%, #0b382d 100%)' }}
        >
          <CheckSealIcon size={15} />
          <span>You&apos;re Ready — Protect Your Sanctuary!</span>
        </TopPromptPill>
      ) : null}

      {hud.activePowerMode === 'shock_bell' ? (
        <TopPromptPill
          className="ss-disp border-[#f5e4b3] text-[#1b1104] leading-none"
          style={{ backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #c89b3c 100%)' }}
        >
          <ShockBellPowerIcon size={17} dark />
          <span className="leading-none">Tap path to drop Shock Bell</span>
          <GameButton
            variant="ironBrass"
            size="xs"
            title="Cancel Shock Bell targeting (Esc)"
            onClick={clearSel}
          >
            Cancel
          </GameButton>
        </TopPromptPill>
      ) : null}

      {hud.activePowerMode === 'none' &&
      !onboardingMeta &&
      (quickBuildType || hud.selectedPadId) ? (
        <PlacementPromptBar
          quickBuildType={quickBuildType}
          onClear={quickBuildType ? () => c.setQuickBuildType(null) : clearSel}
        />
      ) : null}

      <WaveScoutOverlay hud={hud} hideScout={hideScout} />
    </>
  )
}
