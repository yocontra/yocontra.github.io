import type { RapierRigidBody } from '@react-three/rapier'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { Group, Vector3 } from 'three'
import type { MapLayoutDef } from '../config/maps.ts'
import type { ShiftConfig } from '../config/rules.ts'
import { getConfig } from '../config/rules.ts'
import type { InputSnapshot } from '../platform/input.ts'
import type {
  ActiveGhostOrder,
  BellWaveState,
  BonusShardMote,
  CaretakerActionAnim,
  ContextActionTone,
  ContractKind,
  DailyHauntProfile,
  EctoplasmSpill,
  GameState,
  GhostArchetypeId,
  HauntedPropState,
  HiddenKeepsakeState,
  HudTelemetry,
  InnUpgrades,
  PlayerAnimState,
  RelicId,
  ServedCupEffect,
  ShiftSummary,
  SparkParticle,
  SpectralRiftEffect,
  SurgeEventKind,
  TeaType,
  ToastTone,
  TrayItem,
  WorldPopup,
} from '../types.ts'
import type { TouchState } from '../ui/TouchControls.tsx'

export interface GameProps {
  gameStatus: GameState['status']
  shiftLevel: number
  setGameState: Dispatch<SetStateAction<GameState>>
  gameStateRef: RefObject<GameState>
  externalInputRef?: RefObject<InputSnapshot>
  touchRef: RefObject<TouchState>
  isPaused: boolean
  onToggleMenu: () => void
  upgrades: InnUpgrades
  activeRelic: RelicId
  moonCycle: number
  dailyProfile: DailyHauntProfile
  assistOnRef: RefObject<boolean>
  onHudUpdate: (hud: HudTelemetry) => void
  onShiftComplete: (summary: ShiftSummary) => void
  onContractEvent: (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
}

export interface SceneControllerProps {
  gameStatus: GameState['status']
  shiftLevel: number
  setGameState: Dispatch<SetStateAction<GameState>>
  inputRef: RefObject<InputSnapshot>
  touchRef: RefObject<TouchState>
  gameStateRef: RefObject<GameState>
  isPaused: boolean
  onToggleMenu: () => void
  upgrades: InnUpgrades
  activeRelic: RelicId
  moonCycle: number
  dailyProfile: DailyHauntProfile
  assistOnRef: RefObject<boolean>
  onHudUpdate: (hud: HudTelemetry) => void
  onShiftComplete: (summary: ShiftSummary) => void
  onContractEvent: (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
}

export interface SceneSimState {
  harmony: number
  maxHarmony: number
  timeLeft: number
  served: number
  blessedServed: number
  duoServed: number
  keepsakesReunited: number
  propsCalmed: number
  shardsEarned: number
  streak: number
  bestStreak: number
  nextGuestId: number
  nextFxId: number
  spawnTimer: number
  hauntTimer: number
  vipSpawned: boolean
  witchingTriggered: boolean
  lastCall: boolean
  lastCallAnnounced: boolean
  surgeTriggered: boolean
  surgeEvent: SurgeEventKind
  surgeTimer: number
  feverActive: boolean
  dashTimer: number
  dashCleanseGrace: number
  dashCooldown: number
  bellCooldown: number
  assistAutoPingTimer: number
  toast: string
  toastTone: ToastTone
  toastTimer: number
  hudSyncTimer: number
  orderUiSyncTimer: number
  dashTrailTimer: number
  finished: boolean
  launchTimer: number
  lastLaunchLabel: string
  shakeTimer: number
  shakeMag: number
  catCooldown: number
  stepTimer: number
  hearthTickTimer: number
  contextActionLabel: string
  contextActionTone: ContextActionTone
  contextPrompt: string
  baseFov: number
}

export function createInitialSimState(durationBonus: number): SceneSimState {
  return {
    harmony: getConfig('maxHarmony'),
    maxHarmony: getConfig('maxHarmony'),
    timeLeft: getConfig('shiftDuration') + durationBonus,
    served: 0,
    blessedServed: 0,
    duoServed: 0,
    keepsakesReunited: 0,
    propsCalmed: 0,
    shardsEarned: 0,
    streak: 0,
    bestStreak: 0,
    nextGuestId: 1,
    nextFxId: 1,
    spawnTimer: 1.0,
    hauntTimer: 11.0,
    vipSpawned: false,
    witchingTriggered: false,
    lastCall: false,
    lastCallAnnounced: false,
    surgeTriggered: false,
    surgeEvent: '',
    surgeTimer: 0,
    feverActive: false,
    dashTimer: 0,
    dashCleanseGrace: 0,
    dashCooldown: 0,
    bellCooldown: 0,
    assistAutoPingTimer: 3.5,
    toast: '',
    toastTone: 'gold',
    toastTimer: 0,
    hudSyncTimer: 0,
    orderUiSyncTimer: 0,
    dashTrailTimer: 0,
    finished: false,
    launchTimer: 1.4,
    lastLaunchLabel: '',
    shakeTimer: 0,
    shakeMag: 0.35,
    catCooldown: 0,
    stepTimer: 0,
    hearthTickTimer: 1.2,
    contextActionLabel: 'Act',
    contextActionTone: 'idle',
    contextPrompt: '',
    baseFov: getConfig('fov'),
  }
}

export interface SceneEdgeTrackers {
  lastActKey: boolean
  lastPingKey: boolean
  lastDashKey: boolean
  lastCancelKey: boolean
  lastMouseTap: boolean
  prevAnim: PlayerAnimState
  prevDashing: boolean
  prevInEcto: boolean
  prevFever: boolean
  prevWitching: boolean
  prevNearby: number
  prevTeaTarget: TeaType | null
  prevHearthTarget: boolean
  prevTargetedSpill: number
  prevKeepsakeKey: string
  prevCtxKey: string
  prevDashReady: boolean
  lastHudSig: string
}

export function createInitialEdgeTrackers(): SceneEdgeTrackers {
  return {
    lastActKey: false,
    lastPingKey: false,
    lastDashKey: false,
    lastCancelKey: false,
    lastMouseTap: false,
    prevAnim: 'idle',
    prevDashing: false,
    prevInEcto: false,
    prevFever: false,
    prevWitching: false,
    prevNearby: -1,
    prevTeaTarget: null,
    prevHearthTarget: false,
    prevTargetedSpill: -1,
    prevKeepsakeKey: 'false:0:compass:false',
    prevCtxKey: 'Act:idle',
    prevDashReady: true,
    lastHudSig: '',
  }
}

export interface SceneRefs {
  bodyRef: RefObject<RapierRigidBody | null>
  playerVisualRef: RefObject<Group | null>
  ordersRef: RefObject<ActiveGhostOrder[]>
  propsRef: RefObject<HauntedPropState[]>
  keepsakeRef: RefObject<HiddenKeepsakeState>
  trayRef: RefObject<TrayItem[]>
  spillsRef: RefObject<EctoplasmSpill[]>
  bonusMotesRef: RefObject<BonusShardMote[]>
  popupsRef: RefObject<WorldPopup[]>
  servedCupsRef: RefObject<ServedCupEffect[]>
  riftsRef: RefObject<SpectralRiftEffect[]>
  actionAnimRef: RefObject<CaretakerActionAnim>
  altarPulseRef: RefObject<Record<TeaType, number>>
  catPounceRef: RefObject<number>
  chairDropRef: RefObject<number[]>
  playerPosRef: RefObject<Vector3>
  playerRotRef: RefObject<number>
  velRef: RefObject<{ x: number; z: number }>
  catPosRef: RefObject<Vector3>
  catRotRef: RefObject<number>
  bellWaveRef: RefObject<BellWaveState>
  sparksRef: RefObject<SparkParticle[]>
  simRef: RefObject<SceneSimState>
  trackersRef: RefObject<SceneEdgeTrackers>
}

export interface SceneSetters {
  setOrders: Dispatch<SetStateAction<ActiveGhostOrder[]>>
  setPropsState: Dispatch<SetStateAction<HauntedPropState[]>>
  setKeepsake: Dispatch<SetStateAction<HiddenKeepsakeState>>
  setTray: Dispatch<SetStateAction<TrayItem[]>>
  setSpills: Dispatch<SetStateAction<EctoplasmSpill[]>>
  setBonusMotes: Dispatch<SetStateAction<BonusShardMote[]>>
  setPopups: Dispatch<SetStateAction<WorldPopup[]>>
  setServedCups: Dispatch<SetStateAction<ServedCupEffect[]>>
  setRifts: Dispatch<SetStateAction<SpectralRiftEffect[]>>
  setPlayerAnim: Dispatch<SetStateAction<PlayerAnimState>>
  setIsDashingState: Dispatch<SetStateAction<boolean>>
  setWitchingHourState: Dispatch<SetStateAction<boolean>>
  setFeverState: Dispatch<SetStateAction<boolean>>
  setInEctoState: Dispatch<SetStateAction<boolean>>
  setNearbyTableId: Dispatch<SetStateAction<number>>
  setActiveTeaTarget: Dispatch<SetStateAction<TeaType | null>>
  setHearthTargetActive: Dispatch<SetStateAction<boolean>>
  setTargetedSpillId: Dispatch<SetStateAction<number>>
  setGameState: Dispatch<SetStateAction<GameState>>
}

export interface SceneConfigContext {
  shiftCfg: ShiftConfig
  mapLayout: MapLayoutDef
  upgrades: InnUpgrades
  activeRelic: RelicId
  moonCycle: number
  dailyProfile: DailyHauntProfile
  assistOnRef: RefObject<boolean>
}

export interface SceneCallbacks {
  onToggleMenu: () => void
  onHudUpdate: (hud: HudTelemetry) => void
  onShiftComplete: (summary: ShiftSummary) => void
  onContractEvent: (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
}

export interface SceneActionContext {
  refs: SceneRefs
  setters: SceneSetters
  config: SceneConfigContext
  callbacks: SceneCallbacks
}

export interface SceneContextPreview {
  label: string
  tone: ContextActionTone
  prompt: string
  nearId: number
  teaHighlight: TeaType | null
  hearthHighlight: boolean
  spillHighlight: number
  closestAltar: TeaType | null
}
