import type { ThreeEvent } from '@react-three/fiber'
import { useFrame } from '@react-three/fiber'
import {
  CapsuleCollider,
  CoefficientCombineRule,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier'
import { type Dispatch, type SetStateAction, useRef } from 'react'
import { DoubleSide, type Group, type Mesh, Vector3 } from 'three'
import type { MapLayoutDef } from '../config/maps.ts'
import { getConfig, type ShiftConfig } from '../config/rules.ts'
import { haptics } from '../platform/haptics.ts'
import type { InputSnapshot } from '../platform/input.ts'
import { findTrayMatchForOrder } from '../simulation/orders.ts'
import { resolveTapTarget } from '../simulation/tapTarget.ts'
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
import { createInitialSparkPool } from './sceneEffects.ts'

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
    tapAutoAct: false,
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

function TapDestinationMarker({
  touchRef,
  active,
}: {
  touchRef: { current: TouchState }
  active: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const ring = ringRef.current
    if (!ring) {
      return
    }
    const target = active ? touchRef.current.tapTarget : null
    ring.visible = Boolean(target)
    if (target) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 5.2) * 0.14
      ring.position.set(target[0], 0.045, target[1])
      ring.scale.set(s, s, 1)
    }
  })
  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.3, 0.45, 28]} />
      <meshBasicMaterial color="#f6da92" transparent opacity={0.78} side={DoubleSide} />
    </mesh>
  )
}

function TapFloorHitPlane({ p }: { p: SceneWorldProps }) {
  const tapPtr = useRef<number | null>(null)
  const tapEnabled = p.isPlaying && !p.isPaused && p.showTouchControls && !p.useJoystick
  if (!tapEnabled) {
    return null
  }
  const routeTap = (e: ThreeEvent<PointerEvent>, triggerHaptic: boolean) => {
    e.stopPropagation()
    const { refs, mapLayout } = p
    const waitingTableIds = refs.ordersRef.current
      .filter((o) => o.happyTimer <= 0 && o.departTimer <= 0)
      .map((o) => o.tableId)
    const hauntedTableIds = refs.propsRef.current
      .filter((prop) => prop.haunted)
      .map((prop) => prop.tableId)
    const ks = refs.keepsakeRef.current
    const alcove = ks.active && ks.revealedTimer > 0 ? mapLayout.alcoves[ks.alcoveIndex] : undefined
    const revealedAlcovePos: readonly [number, number] | null = alcove
      ? [alcove[0], alcove[2]]
      : null
    const holdingPlainTea = refs.trayRef.current.some(
      (item) => item.kind === 'tea' && !item.blessed,
    )
    const pl = refs.playerPosRef.current
    const resolved = resolveTapTarget(mapLayout, [e.point.x, e.point.z], {
      playerPos: [pl.x, pl.z],
      hasGramophone: p.upgrades.gramophone > 0,
      holdingPlainTea,
      waitingTableIds,
      hauntedTableIds,
      revealedAlcovePos,
    })
    p.touchRef.current.tapTarget = resolved.destination
    p.touchRef.current.tapAutoAct = resolved.autoAct
    p.touchRef.current.tapSeq += 1
    if (triggerHaptic) {
      haptics.trigger('tap')
    }
  }
  return (
    <mesh
      position={[0, 0.01, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerDown={(e) => {
        tapPtr.current = e.pointerId
        routeTap(e, true)
      }}
      onPointerMove={(e) => {
        if (tapPtr.current === e.pointerId && e.buttons > 0) {
          routeTap(e, false)
        }
      }}
      onPointerUp={(e) => {
        if (tapPtr.current === e.pointerId) {
          tapPtr.current = null
        }
      }}
      onPointerCancel={(e) => {
        if (tapPtr.current === e.pointerId) {
          tapPtr.current = null
        }
      }}
    >
      <planeGeometry args={[18, 18]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

/** Pure 3D scene graph rendering the manor environment, guests, effects, and Caretaker rig. */
export function SceneWorld(p: SceneWorldProps) {
  const { state, refs, mapLayout, showWorldHtml, htmlScale } = p
  const tapEnabled = p.isPlaying && !p.isPaused && p.showTouchControls && !p.useJoystick
  return (
    <group>
      <TapFloorHitPlane p={p} />
      <TapDestinationMarker touchRef={p.touchRef} active={tapEnabled} />
      <InnEnvironment
        layout={mapLayout}
        upgrades={p.upgrades}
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
          <PoltergeistChair
            key={prop.tableId}
            tableId={prop.tableId}
            tableSlot={slot}
            haunted={prop.haunted}
            calmedFlashActive={prop.calmedFlash > 0}
            chairAssets={p.chairAssets}
            chairDropRef={refs.chairDropRef}
          />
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
        return slot ? <ServedTeaTableProp key={cup.id} cup={cup} tablePos={slot.pos} /> : null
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
        return (
          <GhostGuestMesh
            key={order.id}
            order={order}
            tableSlot={tableSlot}
            showHtml={showWorldHtml}
            seated={order.spawnAnim >= 0.85 && !leaving}
            patiencePct={patiencePct}
            firstDelivered={Boolean(order.firstDelivered)}
            secondDelivered={Boolean(order.secondDelivered)}
            isNearby={state.nearbyTableId === order.tableId}
            isHoldingMatch={findTrayMatchForOrder(order, state.tray).matchIndex >= 0}
            needsBellPing={needsBell}
            isChairHaunted={Boolean(state.propsState[order.tableId]?.haunted)}
            htmlScale={htmlScale}
          />
        )
      })}
      <KeepsakePickupMesh
        keepsake={state.keepsake}
        alcoves={mapLayout.alcoves}
        showHtml={showWorldHtml}
        htmlScale={htmlScale}
      />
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
      <RigidBody
        ref={refs.bodyRef}
        colliders={false}
        mass={1}
        type="dynamic"
        position={mapLayout.playerSpawn}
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
          <SilverServingTrayVisual tray={state.tray} />
        </group>
      </RigidBody>
    </group>
  )
}
