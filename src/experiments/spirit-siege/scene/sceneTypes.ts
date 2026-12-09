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
}

export interface SceneInnerProps extends GameProps {
  inputRef: RefObject<InputSnapshot>
  panOffsetRef: RefObject<{ x: number; z: number }>
  zoomRef: RefObject<number>
  dragMovedRef: RefObject<boolean>
  baseFogNear: number
  baseFogFar: number
}

export interface SceneCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void
  onRequestPerkDraft: (choices: PerkId[]) => void
  onGoalProgress: (kind: DailyGoalKind, amount: number) => void
  onDiscoverGhost: (type: GhostType) => void
  onDiscoverCombo: (combo: string) => void
  onStageWin: (reward: StageWinReward) => void
  onBonusGems?: (gems: number) => void
  onCenturyReached?: () => void
  centuryCrownUnlocked: boolean
  onScreenFlash?: (kind: ScreenFlashKind) => void
  onRoundBanner?: (banner: RoundBannerInfo) => void
  onToggleMenu: () => void
  onClearQuickBuild: () => void
  homeUpgrades: HomeUpgradesState
  quickBuildType: TowerType | null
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

export interface PoolVisualRefs {
  projGroupRefs: RefObject<(Group | null)[]>
  projCoreMatRefs: RefObject<(MeshBasicMaterial | null)[]>
  projShellMatRefs: RefObject<(MeshBasicMaterial | null)[]>
  projTailMatRefs: RefObject<(MeshBasicMaterial | null)[]>
  particleMeshRef: RefObject<InstancedMesh | null>
  beamMeshRefs: RefObject<(Mesh | null)[]>
  ringMeshRefs: RefObject<(Mesh | null)[]>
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
