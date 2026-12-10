import { formatNumber } from '../../shared/utils/format.ts'
import { GHOST_SPECS } from '../config/ghosts.ts'
import { BONUS_PERKS } from '../config/progression.ts'
import { THEME } from '../config/theme.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type {
  HudSnapshot,
  OnboardingStep,
  RoundBannerInfo,
  ScreenFlashKind,
  TowerType,
} from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { GothicWaveRibbonBanner, SovereignBossBar } from './chrome/HudGauges.tsx'
import { GAME_DOCK_STYLE, VICTORIAN_CHIP_STYLE } from './chrome/Styles.ts'
import { OrnamentalCorners } from './icons/CrestIcons.tsx'
import { GhostPortraitIcon } from './icons/GhostIcons.tsx'
import {
  CheckSealIcon,
  ShockBellPowerIcon,
  StarGemIcon,
  TowerGridIcon,
} from './icons/HudActionIcons.tsx'
import { TowerArtIcon } from './icons/TowerIcons.tsx'

const TOWER_PLACEMENT_HINTS: Record<TowerType, string> = {
  fire: 'Straightaways (linear pierce)',
  ice: 'Loops & bends (360° frost)',
  sun: '90° corners (8-way burst)',
  zap: 'Dense packs (chain arcs)',
  sniper: 'Any back tile (global range)',
  alch: 'Path merges (acid puddles)',
}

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

export interface GameplayOverlaysProps {
  readonly hud: HudSnapshot
  readonly isSimPaused: boolean
  readonly claimableGoalsCount: number
  readonly roundBanner: RoundBannerInfo | null
  readonly screenFlash: 'none' | ScreenFlashKind
  readonly onboardingMeta: OnboardingMeta | null
  readonly onboardingStep: OnboardingStep
  readonly onboardingDoneToast: boolean
  readonly quickBuildType: TowerType | null
  readonly onOpenGoals: () => void
  readonly onFinishOnboarding: (showToast: boolean) => void
  readonly onClearSelection: () => void
  readonly onClearQuickBuild: () => void
}

function getDotClass(dot: number, current: number): string {
  if (dot < current) {
    return 'w-1.5 bg-[#52bfa4]'
  }
  return dot === current ? 'w-3.5 bg-[#d4af37]' : 'w-1.5 bg-[#c9a24b]/25'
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
            <span
              className="text-[10px] font-bold uppercase tracking-[0.1em] leading-none text-[#d4af37]"
              style={{ fontFamily: THEME.displayFont }}
            >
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
          <div
            className="text-xs sm:text-[13px] font-bold text-[#f7ecd0] leading-tight mt-0.5"
            style={{ fontFamily: THEME.displayFont }}
          >
            {onboardingMeta.title}
          </div>
          <div className="text-[12px] text-[#cbbca0] leading-snug mt-0.5">
            {onboardingMeta.body}
          </div>
        </div>
        <div className="shrink-0 flex flex-col gap-1.5 relative z-10">
          {onboardingStep === 'upgrade_tower' && (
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
          )}
          <GameButton
            variant="iron"
            size="xs"
            rivets={false}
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

function WaveScoutOverlay({
  hud,
  hideScoutOnNarrow,
}: {
  hud: HudSnapshot
  hideScoutOnNarrow: boolean
}) {
  return (
    <div
      className={`absolute top-2 z-10 pointer-events-none flex flex-col gap-1 max-w-[220px] ${
        hideScoutOnNarrow ? 'hidden md:flex' : 'flex'
      }`}
      style={{ left: 'max(8px, var(--game-safe-left, env(safe-area-inset-left, 0px)))' }}
    >
      {!hud.waveActive && hud.nextWavePreview.length > 0 && (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[#c9a24b]/45 backdrop-blur-sm shadow"
          style={VICTORIAN_CHIP_STYLE}
        >
          <span
            className="ss-opt-text text-[10px] font-bold text-[#d4af37] uppercase tracking-[0.08em]"
            style={{ fontFamily: THEME.displayFont }}
          >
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
                <span className="text-[10.5px] font-bold text-[#f3e7ca] tabular-nums leading-none">
                  x{formatNumber(item.count)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {hud.activePerks.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {hud.activePerks.map((pid) => {
            const perk = BONUS_PERKS.find((b) => b.id === pid)
            if (!perk) {
              return null
            }
            return (
              <span
                key={pid}
                title={`${perk.name}: ${perk.desc}`}
                className="inline-flex items-center justify-center h-[22px] px-2 rounded-[6px] border border-[#c9a24b]/40 text-[10px] font-bold leading-none shadow"
                style={{
                  ...VICTORIAN_CHIP_STYLE,
                  color: perk.color,
                  fontFamily: THEME.displayFont,
                }}
              >
                {perk.badge}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Transient HUD overlays: combo badges, boss bar, round banner, onboarding coach, and placement tips. */
export function GameplayOverlays({
  hud,
  isSimPaused,
  claimableGoalsCount,
  roundBanner,
  screenFlash,
  onboardingMeta,
  onboardingStep,
  onboardingDoneToast,
  quickBuildType,
  onOpenGoals,
  onFinishOnboarding,
  onClearSelection,
  onClearQuickBuild,
}: GameplayOverlaysProps) {
  const hideScoutOnNarrow = Boolean(
    onboardingMeta ||
      hud.bossHud ||
      hud.activePowerMode === 'shock_bell' ||
      quickBuildType ||
      hud.selectedPadId,
  )

  return (
    <>
      {!isSimPaused && (hud.comboStreak >= 2 || claimableGoalsCount > 0) && (
        <div
          className="absolute top-2 z-20 flex flex-col items-end gap-1.5 pointer-events-none"
          style={{ right: 'max(8px, var(--game-safe-right, env(safe-area-inset-right, 0px)))' }}
        >
          {hud.comboStreak >= 2 && (
            <span
              title={`Active Elemental Combo Streak x${hud.comboStreak} (bonus Coins & Score!)`}
              className="ss-banner-in ss-chip pointer-events-auto inline-flex items-center justify-center h-[30px] px-2.5 rounded-[8px] bg-[#0f2c27]/95 border border-[#52bfa4]/65 text-[#9ce5d1] font-bold text-[11px] whitespace-nowrap leading-none shadow-lg tabular-nums"
              style={{ fontFamily: THEME.displayFont }}
            >
              <span className="leading-none">COMBO x{hud.comboStreak}</span>
            </span>
          )}
          {claimableGoalsCount > 0 && (
            <GameButton
              variant="emerald"
              size="xs"
              rivets={false}
              title="Open Daily Contracts to claim your completed Star Gem rewards"
              onClick={() => {
                gameAudio.playCrispClick()
                haptics.tap()
                onOpenGoals()
              }}
              className="ss-banner-in pointer-events-auto h-[30px] px-2.5 whitespace-nowrap shadow-lg"
            >
              <StarGemIcon size={12} />
              <span>Claim +{formatNumber(claimableGoalsCount)}</span>
            </GameButton>
          )}
        </div>
      )}

      {!isSimPaused &&
        hud.bossHud &&
        hud.activePowerMode === 'none' &&
        !quickBuildType &&
        !hud.selectedPadId && (
          <div className="ss-banner-in pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,340px)]">
            <SovereignBossBar
              label={hud.bossHud.label}
              hp={hud.bossHud.hp}
              maxHp={hud.bossHud.maxHp}
              iconType={hud.bossHud.iconType}
            />
          </div>
        )}

      {!isSimPaused && roundBanner && (
        <div
          className={`ss-banner-in pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 ${
            hud.bossHud
              ? 'top-16 [@media(max-height:450px)]:top-14'
              : 'top-3 [@media(max-height:450px)]:top-2'
          }`}
        >
          <GothicWaveRibbonBanner
            title={roundBanner.title}
            subtitle={roundBanner.subtitle}
            isBoss={roundBanner.isBoss}
            bossType={roundBanner.bossType}
          />
        </div>
      )}

      {screenFlash !== 'none' && (
        <div
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
          style={{ boxShadow: FLASH_SHADOW[screenFlash] }}
        />
      )}

      {!isSimPaused && onboardingMeta && hud.activePowerMode === 'none' && !hud.bossHud && (
        <OnboardingCoachCard
          onboardingMeta={onboardingMeta}
          onboardingStep={onboardingStep}
          onFinishOnboarding={onFinishOnboarding}
        />
      )}

      {!isSimPaused && onboardingDoneToast && (
        <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
          <div
            className="ss-chip px-4 py-2 rounded-lg border-2 border-[#7ee6cc] text-[#f8fffd] font-bold text-xs leading-tight shadow-xl flex items-center justify-center gap-1.5 text-center"
            style={{
              fontFamily: THEME.uiFont,
              backgroundImage: 'linear-gradient(180deg, #1f7d67 0%, #0b382d 100%)',
            }}
          >
            <CheckSealIcon size={15} />
            <span>You&apos;re Ready — Protect Your Sanctuary!</span>
          </div>
        </div>
      )}

      {!isSimPaused && hud.activePowerMode === 'shock_bell' && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[calc(100%-16px)] max-w-[390px] flex justify-center">
          <div
            className="ss-chip px-3 py-1.5 rounded-xl text-[#1b1104] font-bold text-[11px] sm:text-xs leading-none shadow-xl border-2 border-[#f5e4b3] flex flex-wrap items-center justify-center gap-2 pointer-events-auto text-center"
            style={{
              fontFamily: THEME.displayFont,
              backgroundImage: 'linear-gradient(180deg, #ebd28f 0%, #c89b3c 100%)',
            }}
          >
            <ShockBellPowerIcon size={17} dark />
            <span className="leading-none">Tap path to drop Shock Bell</span>
            <GameButton
              variant="ironBrass"
              size="xs"
              rivets={false}
              title="Cancel Shock Bell targeting (Esc)"
              onClick={onClearSelection}
            >
              Cancel
            </GameButton>
          </div>
        </div>
      )}

      {!isSimPaused &&
        hud.activePowerMode === 'none' &&
        !onboardingMeta &&
        (quickBuildType || hud.selectedPadId) && (
          <div className="ss-banner-in absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[calc(100%-16px)] max-w-[430px] flex justify-center">
            <div
              className="ss-chip px-3 py-1.5 rounded-xl text-[#f3e7ca] font-semibold text-[11px] sm:text-xs leading-tight shadow-xl border-2 border-[#c9a24b]/65 flex items-center justify-center gap-2 pointer-events-auto text-center"
              style={GAME_DOCK_STYLE}
            >
              {quickBuildType ? (
                <>
                  <TowerArtIcon type={quickBuildType} size={18} />
                  <span className="leading-snug">
                    <strong
                      style={{
                        color: TOWER_SPECS[quickBuildType].color,
                        fontFamily: THEME.displayFont,
                      }}
                    >
                      {TOWER_SPECS[quickBuildType].name}:
                    </strong>{' '}
                    {TOWER_PLACEMENT_HINTS[quickBuildType]}
                  </span>
                  <GameButton
                    variant="ironBrass"
                    size="xs"
                    rivets={false}
                    title="Exit tower placement mode"
                    onClick={onClearQuickBuild}
                    className="shrink-0"
                  >
                    Done
                  </GameButton>
                </>
              ) : (
                <>
                  <TowerGridIcon size={16} />
                  <span className="leading-snug">
                    <strong className="text-[#f5e1a4]" style={{ fontFamily: THEME.displayFont }}>
                      Tile Selected:
                    </strong>{' '}
                    Pick a tower below to build here
                  </span>
                  <GameButton
                    variant="ironBrass"
                    size="xs"
                    rivets={false}
                    title="Deselect build tile"
                    onClick={onClearSelection}
                    className="shrink-0"
                  >
                    Cancel
                  </GameButton>
                </>
              )}
            </div>
          </div>
        )}

      {!isSimPaused && <WaveScoutOverlay hud={hud} hideScoutOnNarrow={hideScoutOnNarrow} />}
    </>
  )
}
