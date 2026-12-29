import type { ComponentProps, CSSProperties, ReactNode, RefObject } from 'react'
import { formatCompactNumber, formatNumber } from '../../shared/utils/format.ts'
import { getScaledCost, TOWER_ORDER, TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { SiegeController } from '../platform/useSpiritSiegeController.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type { HudSnapshot, OnboardingStep, TowerBranch } from '../types.ts'
import { type GameButtonVariant, StackBtn } from './chrome/GameButton.tsx'
import { GAME_DOCK_STYLE } from './chrome/Styles.ts'
import { IllustratedTowerCard } from './chrome/TowerCard.tsx'
import { CooldownRingOverlay, OrnamentalCorners } from './icons/CrestIcons.tsx'
import {
  AutoLoopIcon,
  PlayWaveIcon,
  ShockBellPowerIcon,
  SpeedBoostPowerIcon,
  SpeedChevronsIcon,
} from './icons/HudActionIcons.tsx'
import { TowerHeaderStrip, TowerInspector, UpgradePreviewCard } from './TowerInspector.tsx'

const hkBadge = (key: string, tone: string, showTouch: boolean) =>
  showTouch ? undefined : (
    <span
      className={`px-1 py-[1px] rounded bg-black/75 border ${tone} text-[8px] md:text-[10px] font-black leading-none`}
    >
      {key}
    </span>
  )

const getShockState = (hud: HudSnapshot, step: OnboardingStep) => {
  const [active, ready] = [hud.activePowerMode === 'shock_bell', hud.shockCooldown <= 0]
  let [variant, accent, ring]: [GameButtonVariant, string | undefined, string] = [
    'iron',
    undefined,
    '',
  ]
  if (active) {
    ;[variant, accent, ring] = ['gold', '#fef9c3', 'ring-2 ring-amber-200']
  } else if (ready) {
    ;[variant, accent, ring] = [
      'ironBrass',
      '#fbbf24',
      step === 'use_shock' ? 'ring-2 ring-amber-300 ss-coach-glow' : '',
    ]
  }
  return {
    variant,
    accent,
    ring,
    title: ready
      ? 'Shock Bell [Q] — Drop a cathedral shockwave anywhere on the path to stun, reveal Cloaked spirits & damage ghosts'
      : `Shock Bell [Q] — Recharging (${Math.ceil(hud.shockCooldown)}s remaining)`,
  }
}

const getWaveTitle = (hud: HudSnapshot) => {
  if (!hud.canCallWaveEarly) {
    return hud.waveActive
      ? 'Round in progress — wait for the current wave to clear before calling the next round'
      : 'Next round is not ready to launch yet'
  }
  return hud.earlyWaveBonus > 0
    ? `Call the next round early [Space] for +${formatNumber(hud.earlyWaveBonus)} bonus Ghost Coins`
    : 'Launch the next round of ghosts [Space]'
}

const SPEED_VARIANTS = { 1: 'iron', 2: 'sky', 3: 'gold' } as const
const Tile = (p: ComponentProps<typeof StackBtn>) => (
  <StackBtn ui size="tile" iconClass="h-[19px] sm:h-[21px]" {...p} />
)

function PowersAndWaveRail({
  hud,
  onboardingStep,
  showTouchControls,
  gameApiRef,
}: {
  hud: HudSnapshot
  onboardingStep: OnboardingStep
  showTouchControls: boolean
  gameApiRef: RefObject<GameControlApi | null>
}) {
  const [shock, boostActive] = [getShockState(hud, onboardingStep), hud.boostActiveTimer > 0]
  let [boostVariant, boostLabel]: [GameButtonVariant, string] = ['amethyst', 'Boost']
  if (boostActive) {
    ;[boostVariant, boostLabel] = ['gold', `${Math.ceil(hud.boostActiveTimer)}s`]
  } else if (hud.boostCooldown > 0) {
    ;[boostVariant, boostLabel] = ['iron', `${Math.ceil(hud.boostCooldown)}s`]
  }
  const ring = (p: number, color: string) => <CooldownRingOverlay progress={p} color={color} />
  let boostOv: ReactNode
  if (boostActive) {
    boostOv = ring(hud.boostActiveTimer / 6, '#0f172a')
  } else if (hud.boostCooldown > 0) {
    boostOv = ring(1 - hud.boostCooldown / Math.max(1, hud.boostMaxCooldown), '#c084fc')
  }
  const lbl =
    'text-[9.5px] min-[740px]:text-[10.5px] min-[900px]:text-xs font-bold leading-none tabular-nums whitespace-nowrap'
  const api = () => gameApiRef.current
  const shockOv =
    hud.shockCooldown > 0
      ? ring(1 - hud.shockCooldown / Math.max(1, hud.shockMaxCooldown), '#fbbf24')
      : undefined
  const earlyBadge =
    hud.earlyWaveBonus > 0 && hud.canCallWaveEarly ? (
      <span className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] md:text-[10.5px] font-extrabold text-[#fef08a] leading-none tabular-nums">
        +{formatCompactNumber(hud.earlyWaveBonus)}
      </span>
    ) : undefined
  return (
    <div className="ss-dock-action-row w-full flex items-center gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1 min-w-0">
      <Tile
        variant={shock.variant}
        overlay={shockOv}
        badge={hkBadge('Q', 'border-amber-300/35 text-amber-200', showTouchControls)}
        title={shock.title}
        accentBorder={shock.accent}
        data-onboarding-target="shock_bell"
        onClick={() => api()?.activateShockBellMode()}
        className={`flex-1 min-w-0 h-full px-0.5 sm:px-1 ${shock.ring}`}
        icon={<ShockBellPowerIcon size={21} dark={hud.activePowerMode === 'shock_bell'} />}
        label={hud.shockCooldown > 0 ? `${Math.ceil(hud.shockCooldown)}s` : 'Shock'}
        labelClass={lbl}
      />
      <Tile
        variant={boostVariant}
        overlay={boostOv}
        badge={hkBadge('E', 'border-violet-300/35 text-violet-200', showTouchControls)}
        title={
          hud.boostCooldown > 0 && !boostActive
            ? `Speed Boost [E] — Recharging (${Math.ceil(hud.boostCooldown)}s remaining)`
            : "Speed Boost [E] — Overcharges every tower's fire rate for 7.5 seconds"
        }
        onClick={() => api()?.castSpeedBoost()}
        className={`flex-1 min-w-0 h-full px-0.5 sm:px-1 ${boostActive ? 'ring-2 ring-yellow-200' : ''}`}
        icon={<SpeedBoostPowerIcon size={21} dark={boostActive} />}
        label={boostLabel}
        labelClass={lbl}
      />
      <div className="ss-dock-inner-divider w-px h-10 bg-[#c9a24b]/28 shrink-0" />
      <Tile
        variant="emerald"
        rivets
        disabled={!hud.canCallWaveEarly}
        badge={earlyBadge}
        title={getWaveTitle(hud)}
        data-onboarding-target="send_wave"
        onClick={() => api()?.sendNextWave()}
        className={`flex-[1.55] min-w-0 h-full px-1 sm:px-1.5 ${onboardingStep === 'send_wave' ? 'ring-2 ring-amber-200 ss-coach-glow' : ''}`}
        icon={<PlayWaveIcon size={22} color="#f8fffd" />}
        label="Next Round"
        labelClass="text-[9.5px] min-[740px]:text-[10.5px] min-[900px]:text-xs font-extrabold whitespace-nowrap leading-none"
      />
      <Tile
        variant={hud.autoNextWave ? 'emerald' : 'iron'}
        title={`Auto-Next Round: ${hud.autoNextWave ? 'ON' : 'OFF'} — automatically sends the next round shortly after clearing`}
        onClick={() => api()?.toggleAutoNextWave()}
        className="flex-[1.12] min-w-0 h-full px-0.5 sm:px-1"
        icon={<AutoLoopIcon size={21} active={hud.autoNextWave} />}
        label={hud.autoNextWave ? 'Auto ON' : 'Auto'}
        labelClass="text-[9.5px] min-[740px]:text-[10.5px] min-[900px]:text-xs font-bold whitespace-nowrap leading-none"
      />
      <Tile
        variant={SPEED_VARIANTS[hud.speedMult]}
        title={`Game Speed [X]: ${hud.speedMult}x — click to cycle between 1x, 2x, and 3x fast-forward`}
        onClick={() => api()?.toggleSpeed()}
        className="flex-[0.83] min-w-0 h-full px-0.5 sm:px-1"
        icon={<SpeedChevronsIcon speed={hud.speedMult} size={21} />}
        label={`${hud.speedMult}x`}
        labelClass="text-[9.5px] min-[740px]:text-[10.5px] min-[900px]:text-xs font-extrabold leading-none tabular-nums"
      />
    </div>
  )
}

export function CommandDock({ c }: { c: SiegeController }) {
  const { hud, onboardingStep, quickBuildType, showTouchControls, inspectedUpgrade, gameApiRef } = c
  const difficulty = c.save.meta.difficulty
  const onUpgrade = (towerId: string, branch?: TowerBranch) => {
    if (gameApiRef.current?.upgradeTower(towerId, branch)) {
      c.setInspectedUpgrade(null)
    }
  }
  const dockVars = {
    '--ss-dock-bg': GAME_DOCK_STYLE.backgroundImage,
    '--ss-dock-shadow': GAME_DOCK_STYLE.boxShadow,
  } as CSSProperties

  return (
    <div
      className="ss-safe-x8 absolute inset-x-0 z-20 pointer-events-none flex flex-col items-center gap-1.5"
      style={{ bottom: 'calc(8px + var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
    >
      {hud.selectedTower && inspectedUpgrade?.towerId === hud.selectedTower.id ? (
        <UpgradePreviewCard
          inspectedUpgrade={inspectedUpgrade}
          coins={hud.coins}
          onboardingStep={onboardingStep}
          onUpgrade={onUpgrade}
          onClose={() => c.setInspectedUpgrade(null)}
        />
      ) : null}
      {hud.selectedTower &&
      !inspectedUpgrade &&
      !(onboardingStep === 'upgrade_tower' && hud.selectedTower.level === 1) ? (
        <div data-tower-header-strip="true" className="contents">
          <TowerHeaderStrip tower={hud.selectedTower} stats={hud.selectedTowerStats} />
        </div>
      ) : null}
      <div className="ss-dock-host" style={dockVars}>
        <div data-onboarding-dock="true" className="ss-dock-shell tabular-nums">
          <div className="ss-dock-corners-merged pointer-events-none absolute inset-0 rounded-[inherit]">
            <OrnamentalCorners color="#d4af37" />
          </div>
          <div className="ss-dock-segment ss-dock-towers">
            <div className="ss-dock-corners-split pointer-events-none absolute inset-0 rounded-[inherit]">
              <OrnamentalCorners color="#d4af37" />
            </div>
            <div className="ss-dock-tower-row w-full flex items-center min-w-0">
              {hud.selectedTower ? (
                <TowerInspector
                  tower={hud.selectedTower}
                  coins={hud.coins}
                  difficulty={difficulty}
                  onboardingStep={onboardingStep}
                  inspectedUpgrade={inspectedUpgrade}
                  onCycleTargetRule={(id) => gameApiRef.current?.cycleTargetRule(id)}
                  onSellTower={(id) => gameApiRef.current?.sellTower(id)}
                  onClearSelection={() => gameApiRef.current?.clearSelection()}
                  onStartUpgradeHold={c.startUpgradeHold}
                  onCancelUpgradeHold={c.cancelUpgradeHold}
                  onUpgradeButtonClick={c.handleUpgradeButtonClick}
                />
              ) : (
                <div className="w-full h-full grid grid-cols-6 gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1">
                  {TOWER_ORDER.map((tType) => {
                    const [sp, isPad] = [TOWER_SPECS[tType], Boolean(hud.selectedPadId)]
                    const cost = getScaledCost(sp.cost, difficulty)
                    const canAfford = hud.coins >= cost
                    const needStr = `Need ${formatNumber(cost - hud.coins)} more Ghost Coins`
                    const pickFire =
                      onboardingStep === 'pick_tower' || (isPad && onboardingStep === 'place_tower')
                    const highlighted = canAfford && pickFire && tType === 'fire'
                    return (
                      <IllustratedTowerCard
                        key={tType}
                        type={tType}
                        label={sp.shortName}
                        cost={cost}
                        hotkey={sp.hotkey}
                        title={`${sp.name} [${sp.hotkey}] (${formatNumber(cost)} Coins) — ${canAfford ? sp.summary : needStr}`}
                        accentColor={sp.color}
                        canAfford={canAfford}
                        disabled={isPad && !canAfford}
                        selected={!isPad && quickBuildType === tType}
                        showHotkey={!(showTouchControls || isPad)}
                        highlighted={highlighted}
                        data-onboarding-target={tType === 'fire' ? 'pick_fire' : undefined}
                        onClick={() => {
                          if (hud.selectedPadId) {
                            gameApiRef.current?.buildTower(hud.selectedPadId, tType)
                          } else {
                            gameAudio.playCrispClick()
                            haptics.tap()
                            c.setQuickBuildType((prev) => (prev === tType ? null : tType))
                          }
                        }}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          </div>
          <div className="ss-dock-divider w-px h-10 bg-[#c9a24b]/30 shrink-0" />
          <div className="ss-dock-segment ss-dock-actions">
            <div className="ss-dock-corners-split pointer-events-none absolute inset-0 rounded-[inherit]">
              <OrnamentalCorners color="#d4af37" />
            </div>
            <PowersAndWaveRail
              hud={hud}
              onboardingStep={onboardingStep}
              showTouchControls={showTouchControls}
              gameApiRef={gameApiRef}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
