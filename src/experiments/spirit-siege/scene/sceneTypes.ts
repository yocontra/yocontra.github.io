import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, PointLight } from 'three'
import type { InputSnapshot } from '../platform/input.ts'
import type { GameControlApi, SimulationState } from '../simulation/types.ts'
import type {
  ComboCallout,
  DailyGoalKind,
  DailyTwistId,
  DifficultyId,
  GameState,
  GhostMetaItem,
  GhostType,
  HomeUpgradesState,
  HudSnapshot,
  OnboardingStep,
  PerkId,
  RoundBannerInfo,
  ScreenFlashKind,
  StageWinReward,
  TouchState,
  TowerType,
} from '../types.ts'
import type { TowerAnimState } from './entities/TowerBases.tsx'

export interface GameProps {
  gameState: GameState
  setGameState: Dispatch<SetStateAction<GameState>>
  gameStateRef: RefObject<GameState>
  externalInputRef: RefObject<InputSnapshot>
  touchRef: RefObject<TouchState>
  isPaused: boolean
  assistOnRef: RefObject<boolean>
  /** The run started with free help. */
  isHelped: boolean
  homeUpgrades: HomeUpgradesState
  dailyTwist: DailyTwistId
  difficulty: DifficultyId
  isDailyMode: boolean
  startEndless: boolean
  houseShowcaseMode?: boolean
  upgradePulseCount?: number
  onboardingStep: OnboardingStep
  quickBuildType: TowerType | null
  onClearQuickBuild: () => void
  gameApiRef: RefObject<GameControlApi | null>
  onHudUpdate: (hud: HudSnapshot) => void
  onRequestPerkDraft: (choices: PerkId[]) => void
  onGoalProgress: (kind: DailyGoalKind, amount: number) => void
  onDiscoverGhost: (type: GhostType) => void
  onDiscoverCombo: (combo: string) => void
  centuryCrownUnlocked?: boolean
  onCenturyReached?: () => void
  onStageWin: (reward: StageWinReward) => void
  onBonusGems?: (gems: number) => void
  onScreenFlash?: (kind: ScreenFlashKind) => void
  onRoundBanner?: (banner: RoundBannerInfo) => void
  onToggleMenu: () => void
  onMapAssetsReady?: () => void
}

export interface SceneInnerProps extends GameProps {
  inputRef: RefObject<InputSnapshot>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
  dragMovedRef: RefObject<boolean>
  titleSeenRef: RefObject<boolean>
  baseFogNear: number
  baseFogFar: number
}

export interface SceneCallbacks extends Pick<
  GameProps,
  | 'onHudUpdate'
  | 'onRequestPerkDraft'
  | 'onGoalProgress'
  | 'onDiscoverGhost'
  | 'onDiscoverCombo'
  | 'onStageWin'
  | 'onBonusGems'
  | 'onCenturyReached'
  | 'onScreenFlash'
  | 'onRoundBanner'
  | 'onToggleMenu'
  | 'onClearQuickBuild'
  | 'homeUpgrades'
  | 'quickBuildType'
> {
  centuryCrownUnlocked: boolean
  selectedPadId: string | null
  selectedTowerId: string | null
  activePowerMode: 'none' | 'shock_bell'
}

export interface CombatFlashState {
  intensity: number
  x: number
  y: number
  z: number
  color: string
}

export interface ProjectileVisualSlot {
  fireGroup: Group | null
  sunGroup: Group | null
  alchGroup: Group | null
  fireCoreMat: MeshBasicMaterial | null
  fireShellMat: MeshBasicMaterial | null
  fireTailMat: MeshBasicMaterial | null
  sunCoreMat: MeshBasicMaterial | null
  sunGlowMat: MeshBasicMaterial | null
  alchLiquidMat: MeshBasicMaterial | null
  alchGlowMat: MeshBasicMaterial | null
}

export interface BeamVisualSlot {
  group: Group | null
  coreMat: MeshBasicMaterial | null
  glowMat: MeshBasicMaterial | null
}

export interface PoolVisualRefs {
  projGroupRefs: RefObject<(Group | null)[]>
  projSlotRefs: RefObject<ProjectileVisualSlot[]>
  particleMeshRef: RefObject<InstancedMesh | null>
  beamSlotRefs: RefObject<BeamVisualSlot[]>
  ringMeshRefs: RefObject<(Mesh | null)[]>
  soulMeshRef: RefObject<InstancedMesh | null>
  poolMeshRefs: RefObject<(Mesh | null)[]>
  goldenWispGroupRef: RefObject<Group | null>
}

export interface SceneRuntimeRefs {
  simRef: RefObject<SimulationState>
  callbacksRef: RefObject<SceneCallbacks>
  poolRefs: PoolVisualRefs
  ghostGroupRefs: RefObject<Map<number, Group>>
  towerAnimMapRef: RefObject<Map<string, TowerAnimState>>
  houseHitPulseRef: RefObject<number>
  lastHouseRatioRef: RefObject<number>
  camShakeRef: RefObject<number>
  combatLightRef: RefObject<PointLight | null>
  combatFlashRef: RefObject<CombatFlashState>
}

export interface SceneStateSetters {
  setTowers: Dispatch<SetStateAction<SimulationState['towers']>>
  setGhostMetaList: Dispatch<SetStateAction<GhostMetaItem[]>>
  setSelectedPadId: Dispatch<SetStateAction<string | null>>
  setSelectedTowerId: Dispatch<SetStateAction<string | null>>
  setActivePowerMode: Dispatch<SetStateAction<'none' | 'shock_bell'>>
  setComboCallouts: Dispatch<SetStateAction<ComboCallout[]>>
  setWaveActiveState: Dispatch<SetStateAction<boolean>>
  setBoostActiveVisual: Dispatch<SetStateAction<boolean>>
  setGoldenWispVisible: Dispatch<SetStateAction<boolean>>
}
