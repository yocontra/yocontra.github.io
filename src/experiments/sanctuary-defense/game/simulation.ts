import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import { DIFFICULTY_SPECS, TOWER_SPECS, getConfig } from '../constants'
import type { InputSnapshot } from '../input'
import type {
  ComboCallout,
  DailyGoalKind,
  DailyTwistId,
  DifficultyId,
  GhostInstance,
  GhostType,
  HomeUpgradesState,
  HudSnapshot,
  MapTier,
  OnboardingStep,
  PerkId,
  PlacedTower,
  RoundBannerInfo,
  ScreenFlashKind,
  StageWinReward,
  TouchState,
  TowerBranch,
  TowerEffectiveStats,
  TowerLevel,
  TowerType,
} from '../types'
import type { GameState } from '../utils/helper'

export const MAX_PROJECTILES = 96
export const MAX_PARTICLES = 240
export const MAX_BEAMS = 36
export const MAX_RINGS = 18
export const MAX_POOLS = 12

export interface ProjectileItem {
  active: boolean
  mode: 'linear' | 'arced'
  towerId: string
  type: TowerType
  branch: TowerBranch
  sx: number
  sy: number
  sz: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  tx: number
  ty: number
  tz: number
  t: number
  duration: number
  arcHeight: number
  maxDist: number
  traveled: number
  pierceLeft: number
  hitIds: Set<number>
  alchCoated: boolean
  alchArmorPierce: boolean
  trailTimer: number
  targetId: number
  speed: number
  damage: number
  towerLevel: number
  splashRadius: number
  color: string
  coreColor: string
  size: number
}

export interface AcidPoolItem {
  active: boolean
  towerId: string
  branch: TowerBranch
  towerLevel: number
  x: number
  z: number
  radius: number
  dps: number
  life: number
  maxLife: number
  tickTimer: number
  color: string
}

export interface ParticleItem {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  size: number
  color: string
}

export interface BeamItem {
  active: boolean
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  life: number
  maxLife: number
  color: string
}

export interface ShockRingItem {
  active: boolean
  x: number
  z: number
  radius: number
  maxRadius: number
  life: number
  maxLife: number
  color: string
}

export interface SpawnQueueEntry {
  type: GhostType
  delay: number
  pathIndex: number
  armored?: boolean
  cloaked?: boolean
}

export interface SimulationState {
  coins: number
  houseHealth: number
  maxHouseHealth: number
  wave: number
  isEndless: boolean
  autoNextWave: boolean
  waveActive: boolean
  waveCountdown: number
  speedMult: 1 | 2 | 3
  shockCooldown: number
  boostCooldown: number
  boostActiveTimer: number
  spawnQueue: SpawnQueueEntry[]
  spawnTimer: number
  nextGhostId: number
  nextCalloutId: number
  ghosts: GhostInstance[]
  towers: PlacedTower[]
  perks: PerkId[]
  projectiles: ProjectileItem[]
  pools: AcidPoolItem[]
  comboStreak: number
  comboStreakTimer: number
  goldenWisp: {
    active: boolean
    x: number
    z: number
    vx: number
    vz: number
    phase: number
    life: number
    lastSpawnWave: number
  }
  particles: ParticleItem[]
  beams: BeamItem[]
  rings: ShockRingItem[]
  callouts: ComboCallout[]
  hudSyncTimer: number
  metaSyncTimer: number
  metaPending: boolean
  pendingScore: number
  stageEnded: boolean
  perkDraftWavesDone: Set<number>
  seenGhosts: Set<GhostType>
  lastWaveGhostsTotal: number
  totalGhostsStopped: number
  totalCombosTriggered: number
  powersUsedCount: number
  wavesCleared: number
  hitStopTimer: number
}

export interface GameControlApi {
  buildTower: (padId: string, type: TowerType) => boolean
  upgradeTower: (towerId: string, branch?: TowerBranch) => boolean
  sellTower: (towerId: string) => void
  cycleTargetRule: (towerId: string) => void
  sendNextWave: () => void
  toggleSpeed: () => void
  toggleAutoNextWave: () => void
  enterEndlessMode: () => void
  activateShockBellMode: () => void
  castSpeedBoost: () => void
  applyPerk: (perk: PerkId) => void
  selectPad: (padId: string | null) => void
  clearSelection: () => void
  adjustZoom: (delta: number) => void
}

export interface GameProps {
  gameState: GameState
  setGameState: Dispatch<SetStateAction<GameState>>
  gameStateRef: MutableRefObject<GameState>
  externalInputRef?: MutableRefObject<InputSnapshot>
  touchRef: MutableRefObject<TouchState>
  isPaused: boolean
  assistOnRef: MutableRefObject<boolean>
  homeUpgrades: HomeUpgradesState
  dailyTwist: DailyTwistId
  difficulty: DifficultyId
  isDailyMode: boolean
  startEndless?: boolean
  houseShowcaseMode?: boolean
  upgradePulseCount?: number
  onboardingStep?: OnboardingStep
  quickBuildType: TowerType | null
  onClearQuickBuild: () => void
  gameApiRef: MutableRefObject<GameControlApi | null>
  onHudUpdate: (hud: HudSnapshot) => void
  onRequestPerkDraft: (choices: PerkId[]) => void
  onGoalProgress: (kind: DailyGoalKind, amount: number) => void
  onDiscoverGhost: (type: GhostType) => void
  onDiscoverCombo: (combo: string) => void
  centuryCrownUnlocked?: boolean
  onCenturyReached?: () => void
  onStageWin: (info: StageWinReward) => void
  onBonusGems?: (gems: number) => void
  onScreenFlash?: (kind: ScreenFlashKind) => void
  onRoundBanner?: (info: RoundBannerInfo) => void
  onToggleMenu: () => void
}

const LEVEL_DMG_MULT: Record<TowerLevel, number> = {
  1: 1.0,
  2: 1.38,
  3: 1.9,
  4: 2.85,
  5: 4.6,
}

const LEVEL_RATE_MULT: Record<TowerLevel, number> = {
  1: 1.0,
  2: 1.12,
  3: 1.24,
  4: 1.4,
  5: 1.62,
}

/** Tight diminishing kill-cash curve: fair through Round 5, then noticeably leaner from Round 6+. */
export function getRoundCashMultiplier(wave: number): number {
  if (wave <= 5) return 0.9
  if (wave <= 12) return 0.7
  if (wave <= 20) return 0.5
  if (wave <= 35) return 0.36
  if (wave <= 55) return 0.23
  if (wave <= 75) return 0.14
  if (wave <= 95) return 0.09
  return 0.06
}

/**
 * 6-Stage Escalating TD Difficulty Curve (Sharp Post-Round-5 Ramp!):
 * - Rd 1–5 (Opening Act): Fair 1.00x -> 1.56x HP, 1.00x -> 1.08x speed
 * - Rd 6–12 (Act II Surge): Steep 1.165x/rd HP (1.82x Rd 6 -> 3.35x Rd 10 -> 4.54x Rd 12), speed -> 1.28x
 * - Rd 13–20 (Act III–IV Siege): 1.145x/rd HP (6.82x Rd 15 -> 13.42x Rd 20), speed -> 1.48x
 * - Rd 21–45 (Early Endless): 1.050x/rd -> ~45.5x HP, speed -> 1.88x
 * - Rd 46–65 (High Endless): 1.058x/rd -> ~140x HP, speed -> 2.20x
 * - Rd 66–85 (The Impossible Wall): 1.088x/rd -> ~498x HP at Rd 80, speed -> 2.65x
 * - Rd 86–100+ (Mythic Century): 1.105x/rd -> ~3,390x HP at Rd 100, speed -> 2.80x
 */
export function getWaveScaling(
  wave: number,
  tier: MapTier,
  difficulty: DifficultyId,
): { waveHpScale: number; lateSpeedRamp: number } {
  const diffSpec = DIFFICULTY_SPECS[difficulty]
  const tierHpBonus =
    tier === 'beginner' ? 0 : tier === 'intermediate' ? 0.08 : tier === 'advanced' ? 0.16 : 0.24

  const rd5Base = 1.56 + tierHpBonus
  const rd12Base = rd5Base * Math.pow(1.165, 7)
  const rd20Base = rd12Base * Math.pow(1.145, 8)
  const rd45Base = rd20Base * Math.pow(1.05, 25)
  const rd65Base = rd45Base * Math.pow(1.058, 20)
  const rd85Base = rd65Base * Math.pow(1.088, 20)
  const rd100Base = rd85Base * Math.pow(1.105, 15)

  const rawWaveHp =
    wave <= 5
      ? 1 + Math.max(0, wave - 1) * 0.14 + tierHpBonus
      : wave <= 12
        ? rd5Base * Math.pow(1.165, wave - 5)
        : wave <= 20
          ? rd12Base * Math.pow(1.145, wave - 12)
          : wave <= 45
            ? rd20Base * Math.pow(1.05, wave - 20)
            : wave <= 65
              ? rd45Base * Math.pow(1.058, wave - 45)
              : wave <= 85
                ? rd65Base * Math.pow(1.088, wave - 65)
                : wave <= 100
                  ? rd85Base * Math.pow(1.105, wave - 85)
                  : rd100Base * Math.pow(1.15, wave - 100)

  const lateSpeedRamp =
    wave <= 5
      ? 1 + Math.max(0, wave - 1) * 0.02
      : wave <= 12
        ? 1.08 + (wave - 5) * 0.028
        : wave <= 20
          ? 1.276 + (wave - 12) * 0.026
          : wave <= 45
            ? 1.484 + (wave - 20) * 0.016
            : wave <= 65
              ? 1.884 + (wave - 45) * 0.016
              : Math.min(2.8, 2.204 + (wave - 65) * 0.028)

  return {
    waveHpScale: rawWaveHp * diffSpec.ghostHpScale,
    lateSpeedRamp,
  }
}

/** Computes effective combat stats for a placed tower including branch, aura, perk & relic buffs. */
export function getEffectiveTowerStats(
  tower: PlacedTower,
  allTowers: PlacedTower[],
  perks: PerkId[],
  upgrades: HomeUpgradesState,
  boostActive: boolean,
  assistOn: boolean,
  centuryCrown = false,
): TowerEffectiveStats {
  const base = TOWER_SPECS[tower.type]
  const lvl = tower.level
  let dmg = base.damage * LEVEL_DMG_MULT[lvl]
  let range = base.range + (lvl - 1) * (tower.type === 'sniper' ? 1.2 : 0.52)
  let fireRate = base.fireRate * LEVEL_RATE_MULT[lvl]
  let splash =
    tower.type === 'sun'
      ? 2.35 + (lvl - 1) * 0.32
      : tower.type === 'alch'
        ? 2.05 + (lvl - 1) * 0.25
        : 0
  let chainCount = tower.type === 'zap' ? 2 + (lvl - 1) : 1

  // Level 3 -> 4 -> 5 branch specializations
  if (lvl >= 3) {
    const tierStep = lvl - 3
    if (tower.branch === 'big_flame') {
      dmg *= 1.48 + tierStep * 0.36
      range += 0.65 + tierStep * 0.45
      if (lvl >= 4) splash = 1.9 + tierStep * 0.55
    } else if (tower.branch === 'coin_flame') {
      fireRate *= 1.2 + tierStep * 0.15
      splash = 1.7 + tierStep * 0.5
    } else if (tower.branch === 'deep_freeze') {
      range += 0.48 + tierStep * 0.38
      if (lvl >= 4) splash = 2.0 + tierStep * 0.6
    } else if (tower.branch === 'weak_ice') {
      fireRate *= 1.18 + tierStep * 0.16
      range += 0.7 + tierStep * 0.42
      if (lvl >= 4) splash = 2.1 + tierStep * 0.55
    } else if (tower.branch === 'multi_zap') {
      chainCount = lvl === 3 ? 5 : lvl === 4 ? 8 : 12
      fireRate *= 1.12 + tierStep * 0.12
    } else if (tower.branch === 'boss_beam') {
      dmg *= 1.42 + tierStep * 0.34
      chainCount = 2
      range += 0.95 + tierStep * 0.5
    } else if (tower.branch === 'mega_blast') {
      splash = 3.5 + tierStep * 0.75
      dmg *= 1.24 + tierStep * 0.28
    } else if (tower.branch === 'team_light') {
      fireRate *= 1.14 + tierStep * 0.1
      range += 0.4 * tierStep
    } else if (tower.branch === 'rapid_shot') {
      fireRate *= 2.05 + tierStep * 0.62
      dmg *= 0.85 + tierStep * 0.24
      if (lvl >= 4) splash = 1.65 + tierStep * 0.45
    } else if (tower.branch === 'heavy_cripple') {
      dmg *= 1.82 + tierStep * 0.54
      range += 1.6 + tierStep * 1.1
    } else if (tower.branch === 'acid_melt') {
      splash = 2.45 + tierStep * 0.52
      dmg *= 1.32 + tierStep * 0.32
      fireRate *= 1.1 + tierStep * 0.14
    } else if (tower.branch === 'war_brew') {
      fireRate *= 1.14 + tierStep * 0.12
      range += 0.4 * tierStep
    }
  }

  // Adjacent support auras from Seance Shrine (speed + stealth sight) & Elixir Brewer (damage + speed + acid coating)
  let bestTeamLightLevel = 0
  let bestWarBrewLevel = 0
  for (let i = 0; i < allTowers.length; i++) {
    const other = allTowers[i]
    if (other.id === tower.id) continue
    const dist = Math.hypot(
      other.position[0] - tower.position[0],
      other.position[2] - tower.position[2],
    )
    if (dist <= 5.8) {
      if (other.branch === 'team_light' && other.level > bestTeamLightLevel) {
        bestTeamLightLevel = other.level
      }
      if (other.branch === 'war_brew' && other.level > bestWarBrewLevel) {
        bestWarBrewLevel = other.level
      }
    }
  }
  if (bestTeamLightLevel >= 3) {
    fireRate *= bestTeamLightLevel === 5 ? 1.55 : bestTeamLightLevel === 4 ? 1.38 : 1.25
    if (bestTeamLightLevel >= 4) {
      dmg *= bestTeamLightLevel === 5 ? 1.25 : 1.15
    }
  }
  if (bestWarBrewLevel >= 3) {
    dmg *= bestWarBrewLevel === 5 ? 1.48 : bestWarBrewLevel === 4 ? 1.34 : 1.22
    fireRate *= bestWarBrewLevel === 5 ? 1.34 : bestWarBrewLevel === 4 ? 1.24 : 1.16
  }

  // Perks, Sanctuary Upgrades, Round 100 Centurion Blessing & Config
  if (perks.includes('longer_range')) range *= 1.2
  if (perks.includes('house_repair')) dmg *= 1.15
  dmg *= 1 + upgrades.bright_windows * 0.1
  dmg *= getConfig('towerDamageScale')
  if (centuryCrown) {
    dmg *= 1.15
    fireRate *= 1.15
  }
  if (assistOn) dmg *= 1.15
  if (boostActive) fireRate *= 1.55

  return {
    dmg,
    range,
    fireRate,
    splash,
    chainCount,
    alchCoated: bestWarBrewLevel >= 3,
    alchArmorPierce: bestWarBrewLevel >= 4,
  }
}

/** Allocates a fresh zero-GC simulation pool state for a match. */
export function createInitialSimulationState(
  initialCoins: number,
  initialMaxHp: number,
  startEndless: boolean,
): SimulationState {
  return {
    coins: initialCoins,
    houseHealth: initialMaxHp,
    maxHouseHealth: initialMaxHp,
    wave: 0,
    isEndless: startEndless,
    autoNextWave: getConfig('autoStartWaves'),
    waveActive: false,
    waveCountdown: 0,
    speedMult: 1,
    shockCooldown: 0,
    boostCooldown: 0,
    boostActiveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    nextGhostId: 1,
    nextCalloutId: 1,
    ghosts: [],
    towers: [],
    perks: [],
    projectiles: Array.from({ length: MAX_PROJECTILES }, (): ProjectileItem => ({
      active: false,
      mode: 'linear',
      towerId: '',
      type: 'fire',
      branch: 'none',
      sx: 0,
      sy: 2,
      sz: 0,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      tx: 0,
      ty: 1,
      tz: 0,
      t: 0,
      duration: 0.3,
      arcHeight: 1.4,
      maxDist: 8,
      traveled: 0,
      pierceLeft: 1,
      hitIds: new Set<number>(),
      alchCoated: false,
      alchArmorPierce: false,
      trailTimer: 0,
      targetId: -1,
      speed: 15,
      damage: 10,
      towerLevel: 1,
      splashRadius: 0,
      color: '#fb923c',
      coreColor: '#fef9c3',
      size: 0.32,
    })),
    pools: Array.from({ length: MAX_POOLS }, (): AcidPoolItem => ({
      active: false,
      towerId: '',
      branch: 'none',
      towerLevel: 1,
      x: 0,
      z: 0,
      radius: 1.9,
      dps: 14,
      life: 0,
      maxLife: 4.2,
      tickTimer: 0,
      color: '#34d399',
    })),
    comboStreak: 0,
    comboStreakTimer: 0,
    goldenWisp: {
      active: false,
      x: -14,
      z: 0,
      vx: 3.4,
      vz: 0,
      phase: 0,
      life: 0,
      lastSpawnWave: 0,
    },
    particles: Array.from({ length: MAX_PARTICLES }, (): ParticleItem => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      size: 0.14,
      color: '#ffffff',
    })),
    beams: Array.from({ length: MAX_BEAMS }, (): BeamItem => ({
      active: false,
      ax: 0,
      ay: 0,
      az: 0,
      bx: 0,
      by: 0,
      bz: 0,
      life: 0,
      maxLife: 0.14,
      color: '#c084fc',
    })),
    rings: Array.from({ length: MAX_RINGS }, (): ShockRingItem => ({
      active: false,
      x: 0,
      z: 0,
      radius: 0.2,
      maxRadius: 3.0,
      life: 0,
      maxLife: 0.4,
      color: '#fde047',
    })),
    callouts: [],
    hudSyncTimer: 0,
    metaSyncTimer: 0,
    metaPending: false,
    pendingScore: 0,
    stageEnded: false,
    perkDraftWavesDone: new Set<number>(),
    seenGhosts: new Set<GhostType>(),
    lastWaveGhostsTotal: 0,
    totalGhostsStopped: 0,
    totalCombosTriggered: 0,
    powersUsedCount: 0,
    wavesCleared: 0,
    hitStopTimer: 0,
  }
}
