import type { ReactNode, RefObject } from 'react'
import { formatNumber } from '../../shared/utils/format.ts'
import { THEME } from '../config/theme.ts'
import { getScaledCost, TOWER_ORDER, TOWER_SPECS } from '../config/towers.ts'
import { gameAudio } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'
import type { GameControlApi } from '../simulation/types.ts'
import type {
  DifficultyId,
  HudSnapshot,
  OnboardingStep,
  TowerBranch,
  TowerType,
  TowerUpgradePreview,
} from '../types.ts'
import { GameButton } from './chrome/GameButton.tsx'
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

export interface CommandDockProps {
  readonly hud: HudSnapshot
  readonly difficulty: DifficultyId
  readonly onboardingStep: OnboardingStep
  readonly quickBuildType: TowerType | null
  readonly showTouchControls: boolean
  readonly inspectedUpgrade: TowerUpgradePreview | null
  readonly gameApiRef: RefObject<GameControlApi | null>
  readonly onSetQuickBuildType: (updater: (prev: TowerType | null) => TowerType | null) => void
  readonly onClearInspectedUpgrade: () => void
  readonly onStartUpgradeHold: (payload: TowerUpgradePreview) => void
  readonly onCancelUpgradeHold: () => void
  readonly onUpgradeButtonClick: (payload: TowerUpgradePreview) => void
}

function getShockVariant(
  activeMode: HudSnapshot['activePowerMode'],
  cooldown: number,
): 'gold' | 'iron' | 'ironBrass' {
  if (activeMode === 'shock_bell') {
    return 'gold'
  }
  return cooldown > 0 ? 'iron' : 'ironBrass'
}

function getShockAccent(
  activeMode: HudSnapshot['activePowerMode'],
  cooldown: number,
): string | undefined {
  if (activeMode === 'shock_bell') {
    return '#fef9c3'
  }
  return cooldown > 0 ? undefined : '#fbbf24'
}

function getShockRingClass(
  activeMode: HudSnapshot['activePowerMode'],
  onboardingStep: OnboardingStep,
  cooldown: number,
): string {
  if (activeMode === 'shock_bell') {
    return 'ring-2 ring-amber-200'
  }
  return onboardingStep === 'combat_tip' && cooldown <= 0
    ? 'ring-2 ring-amber-300 animate-pulse'
    : ''
}

function getBoostVariant(activeTimer: number, cooldown: number): 'gold' | 'iron' | 'amethyst' {
  if (activeTimer > 0) {
    return 'gold'
  }
  return cooldown > 0 ? 'iron' : 'amethyst'
}

function getBoostOverlay(hud: HudSnapshot): ReactNode {
  if (hud.boostActiveTimer > 0) {
    return <CooldownRingOverlay progress={hud.boostActiveTimer / 6} color="#0f172a" />
  }
  if (hud.boostCooldown > 0) {
    return (
      <CooldownRingOverlay
        progress={1 - hud.boostCooldown / Math.max(1, hud.boostMaxCooldown)}
        color="#c084fc"
      />
    )
  }
  return undefined
}

function getBoostLabel(activeTimer: number, cooldown: number): string {
  if (activeTimer > 0) {
    return `${Math.ceil(activeTimer)}s`
  }
  return cooldown > 0 ? `${Math.ceil(cooldown)}s` : 'Boost'
}

function getSpeedVariant(speed: 1 | 2 | 3): 'gold' | 'sky' | 'iron' {
  if (speed === 3) {
    return 'gold'
  }
  return speed === 2 ? 'sky' : 'iron'
}

function getWaveButtonTitle(hud: HudSnapshot): string {
  if (!hud.canCallWaveEarly) {
    return hud.waveActive
      ? 'Round in progress — wait for the current wave to clear before calling the next round'
      : 'Next round is not ready to launch yet'
  }
  if (hud.earlyWaveBonus > 0) {
    return `Call the next round early [Space] for +${formatNumber(hud.earlyWaveBonus)} bonus Ghost Coins`
  }
  return 'Launch the next round of ghosts [Space]'
}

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
  return (
    <div className="flex items-center gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1 shrink-0">
      <GameButton
        variant={getShockVariant(hud.activePowerMode, hud.shockCooldown)}
        size="tile"
        rivets={false}
        overlay={
          hud.shockCooldown > 0 ? (
            <CooldownRingOverlay
              progress={1 - hud.shockCooldown / Math.max(1, hud.shockMaxCooldown)}
              color="#fbbf24"
            />
          ) : undefined
        }
        badge={
          showTouchControls ? undefined : (
            <span className="px-1 py-[1px] rounded bg-black/75 border border-amber-300/35 text-[8px] font-black text-amber-200 leading-none">
              Q
            </span>
          )
        }
        title={
          hud.shockCooldown > 0
            ? `Shock Bell [Q] — Recharging (${Math.ceil(hud.shockCooldown)}s remaining)`
            : 'Shock Bell [Q] — Drop a cathedral shockwave anywhere on the path to stun, reveal Cloaked spirits & damage ghosts'
        }
        accentBorder={getShockAccent(hud.activePowerMode, hud.shockCooldown)}
        style={{ fontFamily: THEME.uiFont }}
        onClick={() => gameApiRef.current?.activateShockBellMode()}
        className={`shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[54px] sm:w-[58px] [@media(max-height:450px)]:w-[50px] px-1 ${getShockRingClass(
          hud.activePowerMode,
          onboardingStep,
          hud.shockCooldown,
        )}`}
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[22px] flex items-center justify-center">
            <ShockBellPowerIcon size={21} dark={hud.activePowerMode === 'shock_bell'} />
          </span>
          <span className="text-[10px] font-bold leading-none tabular-nums whitespace-nowrap">
            {hud.shockCooldown > 0 ? `${Math.ceil(hud.shockCooldown)}s` : 'Shock'}
          </span>
        </div>
      </GameButton>

      <GameButton
        variant={getBoostVariant(hud.boostActiveTimer, hud.boostCooldown)}
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        overlay={getBoostOverlay(hud)}
        badge={
          showTouchControls ? undefined : (
            <span className="px-1 py-[1px] rounded bg-black/75 border border-violet-300/35 text-[8px] font-black text-violet-200 leading-none">
              E
            </span>
          )
        }
        title={
          hud.boostCooldown > 0 && hud.boostActiveTimer <= 0
            ? `Speed Boost [E] — Recharging (${Math.ceil(hud.boostCooldown)}s remaining)`
            : "Speed Boost [E] — Overcharges every tower's fire rate for 6 seconds"
        }
        onClick={() => gameApiRef.current?.castSpeedBoost()}
        className={`shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[54px] sm:w-[58px] [@media(max-height:450px)]:w-[50px] px-1 ${
          hud.boostActiveTimer > 0 ? 'ring-2 ring-yellow-200' : ''
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[22px] flex items-center justify-center">
            <SpeedBoostPowerIcon size={21} dark={hud.boostActiveTimer > 0} />
          </span>
          <span className="text-[10px] font-bold leading-none tabular-nums whitespace-nowrap">
            {getBoostLabel(hud.boostActiveTimer, hud.boostCooldown)}
          </span>
        </div>
      </GameButton>

      <div className="hidden sm:block w-px h-10 bg-[#c9a24b]/28 shrink-0" />

      <GameButton
        variant="emerald"
        size="tile"
        rivets
        style={{ fontFamily: THEME.uiFont }}
        disabled={!hud.canCallWaveEarly}
        badge={
          hud.earlyWaveBonus > 0 && hud.canCallWaveEarly ? (
            <span className="px-1 py-[1px] rounded bg-[#072620]/95 border border-[#7ee6cc]/70 text-[8.5px] font-extrabold text-[#fef08a] leading-none tabular-nums">
              +{formatNumber(hud.earlyWaveBonus)}
            </span>
          ) : undefined
        }
        title={getWaveButtonTitle(hud)}
        onClick={() => gameApiRef.current?.sendNextWave()}
        className={`flex-1 sm:flex-initial shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] sm:w-[88px] px-2 ${
          onboardingStep === 'send_wave' ? 'ring-2 ring-amber-200 animate-pulse' : ''
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[22px] flex items-center justify-center">
            <PlayWaveIcon size={22} color="#f8fffd" />
          </span>
          <span className="text-[10px] font-extrabold whitespace-nowrap leading-none">
            Next Round
          </span>
        </div>
      </GameButton>

      <GameButton
        variant={hud.autoNextWave ? 'emerald' : 'iron'}
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title={`Auto-Next Round: ${hud.autoNextWave ? 'ON' : 'OFF'} — automatically sends the next round shortly after clearing`}
        onClick={() => gameApiRef.current?.toggleAutoNextWave()}
        className="shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[58px] sm:w-[60px] [@media(max-height:450px)]:w-[52px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[22px] flex items-center justify-center">
            <AutoLoopIcon size={21} active={hud.autoNextWave} />
          </span>
          <span className="text-[10px] font-bold whitespace-nowrap leading-none">
            {hud.autoNextWave ? 'Auto ON' : 'Auto'}
          </span>
        </div>
      </GameButton>

      <GameButton
        variant={getSpeedVariant(hud.speedMult)}
        size="tile"
        rivets={false}
        style={{ fontFamily: THEME.uiFont }}
        title={`Game Speed [X]: ${hud.speedMult}x — click to cycle between 1x, 2x, and 3x fast-forward`}
        onClick={() => gameApiRef.current?.toggleSpeed()}
        className="shrink-0 h-[50px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] w-[50px] sm:w-[54px] [@media(max-height:450px)]:w-[46px] px-1"
      >
        <div className="flex flex-col items-center justify-center gap-1 leading-none">
          <span className="h-[22px] flex items-center justify-center">
            <SpeedChevronsIcon speed={hud.speedMult} size={21} />
          </span>
          <span className="text-[10px] font-extrabold leading-none tabular-nums">
            {hud.speedMult}x
          </span>
        </div>
      </GameButton>
    </div>
  )
}

/** Unified bottom tactical dock: tower picker / inspector + powers + round controls. */
export function CommandDock({
  hud,
  difficulty,
  onboardingStep,
  quickBuildType,
  showTouchControls,
  inspectedUpgrade,
  gameApiRef,
  onSetQuickBuildType,
  onClearInspectedUpgrade,
  onStartUpgradeHold,
  onCancelUpgradeHold,
  onUpgradeButtonClick,
}: CommandDockProps) {
  const handleConfirmUpgrade = (towerId: string, branch?: TowerBranch): void => {
    const ok = gameApiRef.current?.upgradeTower(towerId, branch)
    if (ok) {
      onClearInspectedUpgrade()
    }
  }

  const upgradeCard =
    hud.selectedTower && inspectedUpgrade && inspectedUpgrade.towerId === hud.selectedTower.id ? (
      <UpgradePreviewCard
        inspectedUpgrade={inspectedUpgrade}
        coins={hud.coins}
        onUpgrade={handleConfirmUpgrade}
        onClose={onClearInspectedUpgrade}
      />
    ) : null

  return (
    <div
      className="absolute inset-x-0 z-20 pointer-events-none flex flex-col items-center gap-1.5"
      style={{
        bottom: 'calc(8px + var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))',
        paddingLeft: 'max(8px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
        paddingRight: 'max(8px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
      }}
    >
      {upgradeCard}

      {hud.selectedTower && !inspectedUpgrade && (
        <TowerHeaderStrip tower={hud.selectedTower} stats={hud.selectedTowerStats} />
      )}

      <div
        className="relative pointer-events-auto w-full sm:w-auto max-w-full overflow-x-auto ss-no-scrollbar touch-auto backdrop-blur-xl border-2 border-[#c9a24b]/55 rounded-xl px-1.5 sm:px-2.5 py-1.5 [@media(max-height:450px)]:py-1 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-1.5 [@media(max-height:450px)]:gap-1 tabular-nums"
        style={GAME_DOCK_STYLE}
      >
        <OrnamentalCorners color="#d4af37" />

        <div className="h-[62px] sm:w-[450px] sm:h-[68px] [@media(max-height:450px)]:h-[56px] [@media(max-height:450px)]:sm:w-[378px] flex items-center justify-center sm:justify-start min-w-0 shrink-0">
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
              onStartUpgradeHold={onStartUpgradeHold}
              onCancelUpgradeHold={onCancelUpgradeHold}
              onUpgradeButtonClick={onUpgradeButtonClick}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 [@media(max-height:450px)]:gap-1 overflow-x-auto ss-no-scrollbar">
              {TOWER_ORDER.map((tType) => {
                const sp = TOWER_SPECS[tType]
                const scaledCost = getScaledCost(sp.cost, difficulty)
                const isTileBuild = Boolean(hud.selectedPadId)
                const selected = !isTileBuild && quickBuildType === tType
                const canAfford = hud.coins >= scaledCost
                const highlighted =
                  ((onboardingStep === 'pick_tower' ||
                    (isTileBuild && onboardingStep === 'place_tower')) &&
                    tType === 'fire' &&
                    canAfford) ||
                  (!isTileBuild && onboardingStep === 'combat_tip' && tType === 'ice' && canAfford)

                return (
                  <IllustratedTowerCard
                    key={tType}
                    type={tType}
                    label={sp.shortName}
                    cost={scaledCost}
                    hotkey={sp.hotkey}
                    title={
                      canAfford
                        ? `${sp.name} [${sp.hotkey}] (${formatNumber(scaledCost)} Coins) — ${sp.summary}`
                        : `${sp.name} [${sp.hotkey}] (${formatNumber(scaledCost)} Coins) — Need ${formatNumber(scaledCost - hud.coins)} more Ghost Coins`
                    }
                    accentColor={sp.color}
                    canAfford={canAfford}
                    disabled={isTileBuild && !canAfford}
                    selected={selected}
                    showHotkey={!(showTouchControls || isTileBuild)}
                    highlighted={highlighted}
                    onClick={() => {
                      if (hud.selectedPadId) {
                        gameApiRef.current?.buildTower(hud.selectedPadId, tType)
                      } else {
                        gameAudio.playCrispClick()
                        haptics.tap()
                        onSetQuickBuildType((prev) => (prev === tType ? null : tType))
                      }
                    }}
                  />
                )
              })}
            </div>
          )}
        </div>

        <div className="hidden sm:block w-px h-10 bg-[#c9a24b]/30 shrink-0" />

        <PowersAndWaveRail
          hud={hud}
          onboardingStep={onboardingStep}
          showTouchControls={showTouchControls}
          gameApiRef={gameApiRef}
        />
      </div>
    </div>
  )
}
