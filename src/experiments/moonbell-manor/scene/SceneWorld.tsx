import {
  CapsuleCollider,
  CoefficientCombineRule,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier'
import React, { type Dispatch, type SetStateAction } from 'react'
import { type Group, Vector3 } from 'three'
import type { MapLayoutDef } from '../config/maps.ts'
import { getConfig, type ShiftConfig } from '../config/rules.ts'
import { haptics } from '../platform/haptics.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { findTrayMatchForOrder } from '../simulation/orders.ts'
import type * as T from '../types.ts'
import type { TouchState } from '../ui/TouchControls.tsx'
import { GhostGuestMesh } from './characters/GhostMesh.tsx'
import { InnkeeperCharacter } from './characters/InnkeeperMesh.tsx'
import { InnEnvironment } from './environment/InnEnvironment.tsx'
import { OnboardingSceneCues } from './OnboardingSceneCues.tsx'
import {
  PoltergeistChair,
  SilverServingTrayVisual,
  type VictorianChairAssets,
} from './props/ChairAndTray.tsx'
import {
  BellSonarWave,
  CaretakerFloorAura,
  FloatingScorePopup,
  SparkBurstSystem,
} from './props/HauntedEffects.tsx'
import { KeepsakePickupMesh } from './props/KeepsakeAndSun.tsx'
import {
  BonusShardMoteMesh,
  EctoplasmSpillMesh,
  ServedTeaTableProp,
  SpectralRiftPortalMesh,
} from './props/SpiritOfferings.tsx'
import { WorldActionPopup } from './props/WorldActionPopup.tsx'
import { createInitialSparkPool } from './sceneEffects.ts'
import {
  TapDestinationMarker,
  TapFloorHitPlane,
  TapHoverMarker,
  worldActionPopupPos,
} from './TapOverlay.tsx'

export interface GameProps {
  gameStatus: T.GameState['status']
  shiftLevel: number
  setGameState: Dispatch<SetStateAction<T.GameState>>
  gameStateRef: { current: T.GameState }
  externalInputRef?: { current: InputSnapshot }
  touchRef: { current: TouchState }
  showTouchControls: boolean
  useJoystick: boolean
  isPaused: boolean
  onToggleMenu: () => void
  upgrades: T.InnUpgrades
  activeRelic: T.RelicId
  moonCycle: number
  dailyProfile: T.DailyHauntProfile
  assistOnRef: { current: boolean }
  careHelpRef: { current: boolean }
  onHudUpdate: (hud: T.HudTelemetry) => void
  onShiftComplete: (summary: T.ShiftSummary) => void
  onContractEvent: (kind: T.ProgressEvent, archetype?: T.GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
  onboardingStep: T.MoonbellOnboardingStep
}

export type SceneControllerProps = Omit<GameProps, 'externalInputRef'> & {
  inputRef: { current: InputSnapshot }
}

const r = <V,>(current: V): { current: V } => ({ current })

export const emptyKeepsake = (): T.HiddenKeepsakeState => ({
  active: false,
  alcoveIndex: 0,
  keepsakeType: 'compass',
  revealedTimer: 0,
  forTableId: -1,
})

export const createInitialChairProps = (
  tableIds: readonly { id: number }[],
): T.HauntedPropState[] =>
  tableIds.map((t) => ({
    tableId: t.id,
    haunted: false,
    intensity: 0,
    calmedFlash: 0,
    dropAnim: 0,
  }))

export function createInitialRenderState(tableIds: readonly { id: number }[]) {
  return {
    orders: [] as T.ActiveGhostOrder[],
    propsState: createInitialChairProps(tableIds),
    keepsake: emptyKeepsake(),
    tray: [] as T.TrayItem[],
    spills: [] as T.EctoplasmSpill[],
    bonusMotes: [] as T.BonusShardMote[],
    popups: [] as T.WorldPopup[],
    servedCups: [] as T.ServedCupEffect[],
    rifts: [] as T.SpectralRiftEffect[],
    playerAnim: 'idle' as T.PlayerAnimState,
    isDashingState: false,
    witchingHourState: false,
    feverState: false,
    inEctoState: false,
    nearbyTableId: -1,
    activeTeaTarget: null as T.TeaType | null,
    hearthTargetActive: false,
    targetedSpillId: -1,
    hauntedChairTableId: -1,
    contextActionLabel: 'Act',
    contextActionTone: 'idle' as T.ContextActionTone,
    contextPrompt: '',
  }
}

export type SceneRenderState = ReturnType<typeof createInitialRenderState>

export function createInitialSimState(durationBonus: number) {
  const maxHarmony = getConfig('maxHarmony')
  return {
    harmony: maxHarmony,
    maxHarmony,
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
    surgeEvent: '' as T.SurgeEventKind,
    surgeTimer: 0,
    feverActive: false,
    dashTimer: 0,
    dashCleanseGrace: 0,
    dashCooldown: 0,
    bellCooldown: 0,
    assistAutoPingTimer: 3.5,
    toast: '',
    toastTone: 'gold' as T.ToastTone,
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
    tapPath: [] as [number, number][],
    tapGoal: null as [number, number] | null,
    tapStallTimer: 0,
    tapLastDist: 0,
    contextActionLabel: 'Act',
    contextActionTone: 'idle' as T.ContextActionTone,
    contextPrompt: '',
    baseFov: getConfig('fov'),
  }
}

export type SceneSimState = ReturnType<typeof createInitialSimState>

export function createInitialEdgeTrackers() {
  return {
    lastActKey: false,
    lastPingKey: false,
    lastDashKey: false,
    lastCancelKey: false,
    lastMouseTap: false,
    prevAnim: 'idle' as T.PlayerAnimState,
    prevDashing: false,
    prevInEcto: false,
    prevFever: false,
    prevWitching: false,
    prevNearby: -1,
    prevTeaTarget: null as T.TeaType | null,
    prevHearthTarget: false,
    prevTargetedSpill: -1,
    prevHauntedChair: -1,
    prevActionLabel: 'Act',
    prevActionTone: 'idle' as T.ContextActionTone,
    prevContextPrompt: '',
    prevKeepsakeKey: 'false:0:compass:false',
    prevCtxKey: 'Act:idle',
    prevDashReady: true,
    lastTapSeq: 0,
    lastHudSig: '',
    hasPrevPhys: false,
    prevPhysX: 0,
    prevPhysZ: 0,
  }
}

export type SceneEdgeTrackers = ReturnType<typeof createInitialEdgeTrackers>

export function createSceneRefs(mapLayout: MapLayoutDef, shiftCfg: ShiftConfig) {
  const [sx, sy, sz] = mapLayout.playerSpawn
  return {
    bodyRef: r<RapierRigidBody | null>(null),
    playerVisualRef: r<Group | null>(null),
    ordersRef: r<T.ActiveGhostOrder[]>([]),
    propsRef: r(createInitialChairProps(mapLayout.tables)),
    keepsakeRef: r(emptyKeepsake()),
    trayRef: r<T.TrayItem[]>([]),
    spillsRef: r<T.EctoplasmSpill[]>([]),
    bonusMotesRef: r<T.BonusShardMote[]>([]),
    popupsRef: r<T.WorldPopup[]>([]),
    servedCupsRef: r<T.ServedCupEffect[]>([]),
    riftsRef: r<T.SpectralRiftEffect[]>([]),
    actionAnimRef: r<T.CaretakerActionAnim>({ kind: 'none', time: 0, duration: 0.45 }),
    altarPulseRef: r<Record<T.TeaType, number>>({ amber: 0, moonmint: 0, starberry: 0 }),
    catPounceRef: r(0),
    chairDropRef: r([0, 0, 0, 0]),
    playerPosRef: r(new Vector3(sx, sy, sz)),
    playerRotRef: r(0),
    velRef: r({ x: 0, z: 0 }),
    catPosRef: r(new Vector3(sx - 1.4, 0, sz)),
    catRotRef: r(0),
    bellWaveRef: r<T.BellWaveState>({ active: false, x: 0, z: 0, progress: 0 }),
    sparksRef: r(createInitialSparkPool()),
    simRef: r(createInitialSimState(shiftCfg.durationBonus)),
    trackersRef: r(createInitialEdgeTrackers()),
  }
}

export type SceneRefs = ReturnType<typeof createSceneRefs>

export interface SceneActionContext {
  refs: SceneRefs
  patch: (u: Partial<SceneRenderState>) => void
  setGameState: Dispatch<SetStateAction<T.GameState>>
  config: {
    shiftCfg: ShiftConfig
    mapLayout: MapLayoutDef
    upgrades: T.InnUpgrades
    activeRelic: T.RelicId
    moonCycle: number
    dailyProfile: T.DailyHauntProfile
    assistOnRef: { current: boolean }
    careHelpRef: { current: boolean }
    onboardingStep: T.MoonbellOnboardingStep
  }
  callbacks: {
    onToggleMenu: () => void
    onHudUpdate: (hud: T.HudTelemetry) => void
    onShiftComplete: (summary: T.ShiftSummary) => void
    onContractEvent: (
      kind: T.ProgressEvent,
      archetype?: T.GhostArchetypeId,
      streak?: number,
    ) => void
    onLaunchCountdown: (label: string | null) => void
  }
}

export interface SceneContextPreview {
  label: string
  tone: T.ContextActionTone
  prompt: string
  nearId: number
  teaHighlight: T.TeaType | null
  hearthHighlight: boolean
  spillHighlight: number
  hauntedChairTableId: number
  closestAltar: T.TeaType | null
}

export interface SceneWorldProps {
  mapLayout: MapLayoutDef
  upgrades: T.InnUpgrades
  isPaused: boolean
  isPlaying: boolean
  showTouchControls: boolean
  useJoystick: boolean
  touchRef: { current: TouchState }
  onboardingStep: T.MoonbellOnboardingStep
  showWorldHtml: boolean
  htmlScale: number
  neededTeas: Record<T.TeaType, boolean>
  hearthBlessHint: boolean
  chairAssets: VictorianChairAssets
  state: SceneRenderState
  refs: SceneRefs
}

function CaretakerRig({
  refs,
  state,
  playerSpawn,
}: {
  refs: SceneRefs
  state: SceneRenderState
  playerSpawn: T.Position3D
}) {
  return (
    <RigidBody
      ref={refs.bodyRef}
      colliders={false}
      mass={1}
      type="dynamic"
      position={playerSpawn}
      linearDamping={0}
      lockRotations
    >
      <CapsuleCollider
        args={[0.45, 0.4]}
        position={[0, 0.85, 0]}
        friction={0}
        frictionCombineRule={CoefficientCombineRule.Min}
        restitution={0}
        restitutionCombineRule={CoefficientCombineRule.Min}
      />
      <group ref={refs.playerVisualRef}>
        <CaretakerFloorAura feverActive={state.feverState} inEctoplasm={state.inEctoState} />
        <InnkeeperCharacter
          state={state.playerAnim}
          isHolding={state.tray.length > 0}
          isDashing={state.isDashingState}
          feverActive={state.feverState}
          actionAnimRef={refs.actionAnimRef}
        />
        <pointLight
          color={state.feverState ? '#2dd4bf' : '#f5b461'}
          intensity={state.feverState ? 13 : 10.5}
          distance={11}
          decay={1.7}
          position={[0.32, 1.35, -0.4]}
          castShadow={false}
        />
        <React.Suspense fallback={null}>
          <SilverServingTrayVisual tray={state.tray} />
        </React.Suspense>
      </group>
    </RigidBody>
  )
}

/** Pure 3D scene graph rendering the manor environment, guests, effects, and Caretaker rig. */
export function SceneWorld(p: SceneWorldProps) {
  const { state, refs, mapLayout, showWorldHtml, htmlScale } = p
  const tapEnabled = p.isPlaying && !p.isPaused && !(p.showTouchControls && p.useJoystick)
  const hoverEnabled = p.isPlaying && !p.isPaused && !p.showTouchControls
  const triggerActTap = () => {
    p.touchRef.current.taps.act = (p.touchRef.current.taps.act || 0) + 1
    haptics.trigger('tap')
  }
  const triggerBellTap = () => {
    p.touchRef.current.taps.ping = (p.touchRef.current.taps.ping || 0) + 1
    haptics.trigger('bell')
  }
  const worldPopupPos =
    p.isPlaying && !p.isPaused && showWorldHtml ? worldActionPopupPos(mapLayout, state) : null
  return (
    <group>
      <TapFloorHitPlane
        isPlaying={p.isPlaying}
        isPaused={p.isPaused}
        showTouchControls={p.showTouchControls}
        useJoystick={p.useJoystick}
        touchRef={p.touchRef}
        refs={refs}
        mapLayout={mapLayout}
        hasGramophone={p.upgrades.gramophone > 0}
      />
      <TapDestinationMarker touchRef={p.touchRef} active={tapEnabled} />
      <TapHoverMarker touchRef={p.touchRef} active={hoverEnabled} />
      <InnEnvironment
        layout={mapLayout}
        upgrades={p.upgrades}
        playerPosRef={refs.playerPosRef}
        catPosRef={refs.catPosRef}
        catRotRef={refs.catRotRef}
        catPounceRef={refs.catPounceRef}
        altarPulseRef={refs.altarPulseRef}
        activeTeaTarget={state.activeTeaTarget}
        neededTeas={p.neededTeas}
        hearthTargetActive={state.hearthTargetActive}
        hearthBlessHint={p.hearthBlessHint}
        paused={p.isPaused || !p.isPlaying}
        witchingHour={state.witchingHourState}
      />

      {state.rifts.map((rift) => (
        <SpectralRiftPortalMesh key={rift.id} rift={rift} />
      ))}
      {state.propsState.map((prop) => {
        const slot = mapLayout.tables[prop.tableId]
        return slot ? (
          <React.Suspense key={prop.tableId} fallback={null}>
            <PoltergeistChair
              tableId={prop.tableId}
              tableSlot={slot}
              haunted={prop.haunted}
              calmedFlashActive={prop.calmedFlash > 0}
              chairAssets={p.chairAssets}
              chairDropRef={refs.chairDropRef}
            />
          </React.Suspense>
        ) : null
      })}
      {state.spills.map((spill) => (
        <EctoplasmSpillMesh
          key={spill.id}
          spill={spill}
          targeted={state.targetedSpillId === spill.id}
        />
      ))}
      {state.bonusMotes.map((mote) => (
        <BonusShardMoteMesh key={mote.id} mote={mote} />
      ))}
      {state.servedCups.map((cup) => {
        const slot = mapLayout.tables[cup.tableId]
        return slot ? (
          <React.Suspense key={cup.id} fallback={null}>
            <ServedTeaTableProp cup={cup} tablePos={slot.pos} />
          </React.Suspense>
        ) : null
      })}
      {state.orders.map((order) => {
        const tableSlot = mapLayout.tables[order.tableId]
        if (!tableSlot) {
          return null
        }
        const leaving = order.happyTimer > 0 || order.departTimer > 0
        const rawPct = Math.round((order.patience / Math.max(1, order.maxPatience)) * 100)
        const patiencePct = Math.max(0, Math.min(100, rawPct))
        const needsBell =
          order.orderKind === 'keepsake' &&
          state.keepsake.active &&
          state.keepsake.revealedTimer <= 0 &&
          state.keepsake.forTableId === order.tableId
        const isNearby = state.nearbyTableId === order.tableId
        const isHoldingMatch = findTrayMatchForOrder(order, state.tray).matchIndex >= 0
        const seated = order.spawnAnim >= 0.85 && !leaving
        const canTapAct =
          isNearby && seated && (isHoldingMatch || needsBell) && p.isPlaying && !p.isPaused
        const onActionTap = isHoldingMatch ? triggerActTap : triggerBellTap
        return (
          <React.Suspense key={order.id} fallback={null}>
            <GhostGuestMesh
              order={order}
              tableSlot={tableSlot}
              showHtml={showWorldHtml}
              seated={seated}
              patiencePct={patiencePct}
              firstDelivered={Boolean(order.firstDelivered)}
              secondDelivered={Boolean(order.secondDelivered)}
              isNearby={isNearby}
              isHoldingMatch={isHoldingMatch}
              needsBellPing={needsBell}
              isChairHaunted={Boolean(state.propsState[order.tableId]?.haunted)}
              canTapAct={canTapAct}
              onActionTap={onActionTap}
              htmlScale={htmlScale}
            />
          </React.Suspense>
        )
      })}
      <React.Suspense fallback={null}>
        <KeepsakePickupMesh
          keepsake={state.keepsake}
          alcoves={mapLayout.alcoves}
          showHtml={showWorldHtml}
          canTake={state.contextActionLabel === 'Take' && p.isPlaying && !p.isPaused}
          onTakeTap={triggerActTap}
          htmlScale={htmlScale}
        />
      </React.Suspense>
      {worldPopupPos ? (
        <WorldActionPopup
          position={worldPopupPos}
          prompt={state.contextPrompt}
          tone={state.contextActionTone}
          htmlScale={htmlScale}
          onTrigger={triggerActTap}
        />
      ) : null}
      {p.isPlaying ? (
        <OnboardingSceneCues
          step={p.onboardingStep}
          mapLayout={mapLayout}
          state={state}
          refs={refs}
          showHtml={showWorldHtml}
        />
      ) : null}
      {state.popups.map((popup) => (
        <FloatingScorePopup
          key={popup.id}
          popup={popup}
          showHtml={showWorldHtml}
          htmlScale={htmlScale}
        />
      ))}
      <BellSonarWave bellWaveRef={refs.bellWaveRef} />
      <SparkBurstSystem sparksRef={refs.sparksRef} paused={p.isPaused} />
      <React.Suspense fallback={null}>
        <CaretakerRig refs={refs} state={state} playerSpawn={mapLayout.playerSpawn} />
      </React.Suspense>
    </group>
  )
}
