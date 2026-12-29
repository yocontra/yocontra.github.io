import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { formatCompactNumber, formatNumber } from '../../shared/utils/format.ts'
import { GHOST_SPECS } from '../config/ghosts.ts'
import { BONUS_PERKS } from '../config/progression.ts'
import { TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type {
  OnboardingPointerSpec,
  OnboardingRibbonSpec,
  OnboardingTone,
} from '../platform/onboarding.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import type { HudSnapshot, ScreenFlashKind, TowerType } from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
import { GothicWaveRibbonBanner, SovereignBossBar } from './chrome/HudGauges.tsx'
import { GAME_DOCK_STYLE } from './chrome/Styles.ts'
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

const TONE_THEME: Record<
  OnboardingTone,
  { bg: string; border: string; text: string; arrow: string; dot: string }
> = {
  gold: {
    bg: 'linear-gradient(180deg, #faeaaf 0%, #d4a63f 100%)',
    border: '#fff2c2',
    text: '#160d02',
    arrow: '#d4a63f',
    dot: 'bg-[#facc15]',
  },
  emerald: {
    bg: 'linear-gradient(180deg, #259279 0%, #0f4739 100%)',
    border: '#7ee6cc',
    text: '#f8fffd',
    arrow: '#0f4739',
    dot: 'bg-[#52bfa4]',
  },
  amber: {
    bg: 'linear-gradient(180deg, #fde68a 0%, #d97706 100%)',
    border: '#fef3c7',
    text: '#1a0c02',
    arrow: '#d97706',
    dot: 'bg-[#fbbf24]',
  },
}

const getDotClass = (dot: number, cur: number, tone: OnboardingTone) => {
  if (dot < cur) {
    return 'w-1.5 bg-[#52bfa4]'
  }
  return dot === cur ? `w-3.5 ${TONE_THEME[tone].dot}` : 'w-1.5 bg-[#c9a24b]/25'
}

function OnboardingProgressRibbon({
  ribbon,
  onSkip,
}: {
  ribbon: OnboardingRibbonSpec
  onSkip: () => void
}) {
  return (
    <div className="ss-banner-in absolute top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[94%]">
      <div
        className="pointer-events-auto inline-flex items-center gap-2 h-[30px] pl-2.5 pr-1.5 rounded-full backdrop-blur-xl border border-[#c9a24b]/60 shadow-xl"
        style={GAME_DOCK_STYLE}
      >
        <div className="flex items-center gap-1">
          {ONBOARDING_STEPS.map((dot) => (
            <span
              key={dot}
              className={`h-1.5 rounded-full transition-all ${getDotClass(dot, ribbon.index, ribbon.tone)}`}
            />
          ))}
        </div>
        <span className="ss-disp text-[11px] sm:text-xs font-bold text-[#f7ecd0] tracking-[0.04em] whitespace-nowrap leading-none">
          {ribbon.tag}
        </span>
        <button
          type="button"
          title="Skip interactive walkthrough"
          onClick={() => {
            gameAudio.playCrispClick()
            onSkip()
          }}
          className="ss-ui cursor-pointer h-[20px] px-2 rounded-full bg-[#1a1324] hover:bg-[#2a2038] border border-[#c9a24b]/45 text-[10px] font-bold text-[#cbbca0] hover:text-[#fff7e2] leading-none transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  )
}

interface AnchorRect {
  readonly boxLeft: number
  readonly arrowOffset: number
  readonly bottom: number
  readonly width: number
}

function measureTargetAnchor(container: HTMLElement, targetId: string): AnchorRect | null {
  const target = container.querySelector(`[data-onboarding-target="${targetId}"]`)
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const cRect = container.getBoundingClientRect()
  const tRect = target.getBoundingClientRect()
  if (cRect.width <= 0 || tRect.width <= 0 || tRect.height <= 0) {
    return null
  }
  const isMobilePickFire = targetId === 'pick_fire' && cRect.width < 640
  let anchorTop = tRect.top
  const dock = target.closest('[data-onboarding-dock="true"]')
  const dockTop = dock instanceof HTMLElement ? dock.getBoundingClientRect().top : tRect.top
  anchorTop = Math.min(anchorTop, dockTop)
  if (!isMobilePickFire) {
    const stripEl = container.querySelector('[data-tower-header-strip="true"] > *')
    if (stripEl instanceof HTMLElement) {
      const stripRect = stripEl.getBoundingClientRect()
      if (stripRect.height > 0) {
        anchorTop = Math.min(anchorTop, stripRect.top)
      }
    }
  }
  const centerX = tRect.left - cRect.left + tRect.width * 0.5
  const pillHalf = 68
  const clampedCenter = Math.max(pillHalf + 8, Math.min(cRect.width - pillHalf - 8, centerX))
  const clearance = cRect.width < 520 ? 12 : 10
  return {
    boxLeft: clampedCenter,
    arrowOffset: Math.max(-44, Math.min(44, centerX - clampedCenter)),
    bottom: Math.max(12, cRect.bottom - anchorTop + clearance),
    width: cRect.width,
  }
}

function AnchoredCoachPointer({ pointer }: { pointer: OnboardingPointerSpec }) {
  const markerRef = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<AnchorRect | null>(null)

  const refresh = useCallback(() => {
    const container = markerRef.current?.parentElement
    if (!container) {
      return
    }
    setRect(measureTargetAnchor(container, pointer.targetId))
  }, [pointer.targetId])

  useLayoutEffect(() => {
    const container = markerRef.current?.parentElement
    if (!container) {
      return
    }
    const target = container.querySelector(`[data-onboarding-target="${pointer.targetId}"]`)
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
    refresh()
    const raf = globalThis.requestAnimationFrame(refresh)
    const settle = globalThis.setTimeout(refresh, 190)
    return () => {
      globalThis.cancelAnimationFrame(raf)
      globalThis.clearTimeout(settle)
    }
  }, [pointer.targetId, refresh])

  useEffect(() => {
    const container = markerRef.current?.parentElement
    if (!container) {
      return
    }
    const timers: ReturnType<typeof globalThis.setTimeout>[] = []
    const scheduleRefresh = () => {
      refresh()
      for (const t of timers.splice(0)) {
        globalThis.clearTimeout(t)
      }
      for (const ms of [180, 450]) {
        timers.push(globalThis.setTimeout(refresh, ms))
      }
    }
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => refresh())
    observer?.observe(container)
    globalThis.addEventListener('resize', scheduleRefresh)
    globalThis.addEventListener('orientationchange', scheduleRefresh)
    globalThis.visualViewport?.addEventListener('resize', scheduleRefresh)
    container.addEventListener('scroll', refresh, { capture: true, passive: true })
    return () => {
      for (const t of timers.splice(0)) {
        globalThis.clearTimeout(t)
      }
      observer?.disconnect()
      globalThis.removeEventListener('resize', scheduleRefresh)
      globalThis.removeEventListener('orientationchange', scheduleRefresh)
      globalThis.visualViewport?.removeEventListener('resize', scheduleRefresh)
      container.removeEventListener('scroll', refresh, true)
    }
  }, [refresh])

  const theme = TONE_THEME[pointer.tone]

  return (
    <div ref={markerRef} className="pointer-events-none absolute inset-0 z-30">
      {rect ? (
        <div
          className="absolute -translate-x-1/2 pointer-events-none"
          style={{ left: `${rect.boxLeft}px`, bottom: `${rect.bottom}px` }}
        >
          <div className="ss-coach-bob relative flex flex-col items-center">
            <div
              className="px-3 py-1.5 rounded-full border-2 flex items-center gap-1.5 shadow-2xl whitespace-nowrap"
              style={{
                backgroundImage: theme.bg,
                borderColor: theme.border,
                color: theme.text,
                boxShadow: '0 8px 22px rgba(0,0,0,0.72)',
              }}
            >
              <span className="ss-disp text-[11px] sm:text-xs font-black tracking-[0.04em] uppercase leading-none">
                {pointer.label}
              </span>
              {pointer.hotkey ? (
                <span className="px-1.5 py-[2px] rounded bg-black/75 border border-white/30 text-[9px] font-black text-[#fff7e2] leading-none">
                  {pointer.hotkey}
                </span>
              ) : null}
            </div>
            <div
              className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[8px] border-l-transparent border-r-transparent -mt-[1px]"
              style={{
                borderTopColor: theme.arrow,
                transform: `translateX(${rect.arrowOffset}px)`,
              }}
            />
          </div>
        </div>
      ) : null}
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

function TopRightStatusRail({ c }: { c: SiegeController }) {
  const { hud, claimableGoalsCount } = c
  if (hud.comboStreak < 2 && claimableGoalsCount <= 0) {
    return null
  }
  return (
    <div
      className="absolute top-2 z-20 flex flex-col items-end gap-1.5 pointer-events-none"
      style={{ right: 'max(8px, var(--game-safe-right, env(safe-area-inset-right, 0px)))' }}
    >
      {hud.comboStreak >= 2 ? (
        <span
          title={`Active Elemental Combo Streak x${hud.comboStreak} (bonus Coins & Score!)`}
          className="ss-banner-in ss-chip ss-disp pointer-events-auto inline-flex items-center justify-center h-[30px] md:h-[34px] px-2.5 md:px-3 rounded-[8px] bg-[#0f2c27]/95 border border-[#52bfa4]/65 text-[#9ce5d1] font-bold text-[11px] md:text-[13px] whitespace-nowrap leading-none shadow-lg tabular-nums"
        >
          <span className="leading-none">COMBO x{formatCompactNumber(hud.comboStreak)}</span>
        </span>
      ) : null}
      {claimableGoalsCount > 0 ? (
        <GameButton
          variant="emerald"
          size="xs"
          rivets={false}
          title="Open Challenges to claim your completed Star Gem rewards"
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
  )
}

export function GameplayOverlays({ c }: { c: SiegeController }) {
  const {
    hud,
    isSimPaused,
    roundBanner,
    screenFlash,
    onboardingRibbon,
    onboardingPointer,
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
  const hasRibbon = Boolean(onboardingRibbon && hud.activePowerMode === 'none' && !hud.bossHud)
  const hideScout = Boolean(
    onboardingRibbon ||
      hud.bossHud ||
      hud.activePowerMode === 'shock_bell' ||
      quickBuildType ||
      hud.selectedPadId,
  )

  return (
    <>
      <TopRightStatusRail c={c} />

      {hud.bossHud && hud.activePowerMode === 'none' && !quickBuildType && !hud.selectedPadId ? (
        <div className="ss-banner-in pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,340px)]">
          <SovereignBossBar {...hud.bossHud} />
        </div>
      ) : null}

      {roundBanner ? (
        <div
          className={`ss-banner-in pointer-events-none absolute inset-x-0 flex justify-center px-3 z-20 ${hud.bossHud || hasRibbon ? 'top-14 [@media(max-height:450px)]:top-12' : 'top-3 [@media(max-height:450px)]:top-2'}`}
        >
          <GothicWaveRibbonBanner {...roundBanner} />
        </div>
      ) : null}

      {flashEl}
      {hasRibbon && onboardingRibbon ? (
        <OnboardingProgressRibbon
          ribbon={onboardingRibbon}
          onSkip={() => c.finishOnboarding(false)}
        />
      ) : null}
      {onboardingPointer && !hud.bossHud && hud.activePowerMode === 'none' ? (
        <AnchoredCoachPointer pointer={onboardingPointer} />
      ) : null}

      {onboardingDoneToast ? (
        <TopPromptPill
          className="ss-ui px-4 py-2 rounded-lg border-[#7ee6cc] text-[#f8fffd] leading-tight"
          style={{ backgroundImage: 'linear-gradient(180deg, #1f7d67 0%, #0b382d 100%)' }}
        >
          <CheckSealIcon size={15} />
          <span>House Ready!</span>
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
      !onboardingRibbon &&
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
