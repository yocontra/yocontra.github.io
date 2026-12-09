import { useFrame, useThree } from '@react-three/fiber'
import type { RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Group, PerspectiveCamera, Vector3 } from 'three'
import { getMapLayout, type MapLayoutDef } from '../config/maps.ts'
import { getConfig, type ShiftConfig } from '../config/rules.ts'
import { isBodyAlive, toVec3 } from '../platform/physics.ts'
import { computeNeededTeaMap, findBlessableTrayIndex } from '../simulation/orders.ts'
import { getShiftConfig } from '../simulation/shiftState.ts'
import type {
  ActiveGhostOrder,
  BellWaveState,
  BonusShardMote,
  CaretakerActionAnim,
  EctoplasmSpill,
  HauntedPropState,
  HiddenKeepsakeState,
  PlayerAnimState,
  ServedCupEffect,
  SpectralRiftEffect,
  TeaType,
  TrayItem,
  WorldPopup,
} from '../types.ts'
import { computeCameraRig } from './cameraRig.ts'
import { useVictorianChairAssets } from './props/ChairAndTray.tsx'
import { SceneWorld } from './SceneWorld.tsx'
import { stepShiftFrame } from './ShiftLoop.ts'
import { createInitialSparkPool } from './sceneEffects.ts'
import {
  createInitialEdgeTrackers,
  createInitialSimState,
  type SceneActionContext,
  type SceneControllerProps,
} from './sceneTypes.ts'

function createInitialChairProps(tableIds: readonly { id: number }[]): HauntedPropState[] {
  return tableIds.map((t) => ({
    tableId: t.id,
    haunted: false,
    intensity: 0,
    calmedFlash: 0,
    dropAnim: 0,
  }))
}

function useSceneRuntimeState(
  props: SceneControllerProps,
  shiftCfg: ShiftConfig,
  mapLayout: MapLayoutDef,
) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const playerVisualRef = useRef<Group>(null)

  const [orders, setOrders] = useState<ActiveGhostOrder[]>([])
  const [propsState, setPropsState] = useState<HauntedPropState[]>(() =>
    createInitialChairProps(mapLayout.tables),
  )
  const [keepsake, setKeepsake] = useState<HiddenKeepsakeState>({
    active: false,
    alcoveIndex: 0,
    keepsakeType: 'compass',
    revealedTimer: 0,
    forTableId: -1,
  })
  const [tray, setTray] = useState<TrayItem[]>([])
  const [spills, setSpills] = useState<EctoplasmSpill[]>([])
  const [bonusMotes, setBonusMotes] = useState<BonusShardMote[]>([])
  const [popups, setPopups] = useState<WorldPopup[]>([])
  const [servedCups, setServedCups] = useState<ServedCupEffect[]>([])
  const [rifts, setRifts] = useState<SpectralRiftEffect[]>([])
  const [playerAnim, setPlayerAnim] = useState<PlayerAnimState>('idle')
  const [isDashingState, setIsDashingState] = useState(false)
  const [witchingHourState, setWitchingHourState] = useState(false)
  const [feverState, setFeverState] = useState(false)
  const [inEctoState, setInEctoState] = useState(false)
  const [nearbyTableId, setNearbyTableId] = useState(-1)
  const [activeTeaTarget, setActiveTeaTarget] = useState<TeaType | null>(null)
  const [hearthTargetActive, setHearthTargetActive] = useState(false)
  const [targetedSpillId, setTargetedSpillId] = useState(-1)

  const ordersRef = useRef<ActiveGhostOrder[]>([])
  const propsRef = useRef<HauntedPropState[]>(createInitialChairProps(mapLayout.tables))
  const keepsakeRef = useRef<HiddenKeepsakeState>({
    active: false,
    alcoveIndex: 0,
    keepsakeType: 'compass',
    revealedTimer: 0,
    forTableId: -1,
  })
  const trayRef = useRef<TrayItem[]>([])
  const spillsRef = useRef<EctoplasmSpill[]>([])
  const bonusMotesRef = useRef<BonusShardMote[]>([])
  const popupsRef = useRef<WorldPopup[]>([])
  const servedCupsRef = useRef<ServedCupEffect[]>([])
  const riftsRef = useRef<SpectralRiftEffect[]>([])
  const actionAnimRef = useRef<CaretakerActionAnim>({ kind: 'none', time: 0, duration: 0.45 })
  const altarPulseRef = useRef<Record<TeaType, number>>({ amber: 0, moonmint: 0, starberry: 0 })
  const catPounceRef = useRef(0)
  const chairDropRef = useRef<number[]>([0, 0, 0, 0])

  const playerPosRef = useRef(new Vector3(...mapLayout.playerSpawn))
  const playerRotRef = useRef(0)
  const velRef = useRef({ x: 0, z: 0 })
  const catPosRef = useRef(new Vector3(mapLayout.playerSpawn[0] - 1.4, 0, mapLayout.playerSpawn[2]))
  const catRotRef = useRef(0)
  const bellWaveRef = useRef<BellWaveState>({ active: false, x: 0, z: 0, progress: 0 })
  const sparksRef = useRef(createInitialSparkPool())
  const simRef = useRef(createInitialSimState(shiftCfg.durationBonus))
  const trackersRef = useRef(createInitialEdgeTrackers())

  const actionContext: SceneActionContext = {
    refs: {
      bodyRef,
      playerVisualRef,
      ordersRef,
      propsRef,
      keepsakeRef,
      trayRef,
      spillsRef,
      bonusMotesRef,
      popupsRef,
      servedCupsRef,
      riftsRef,
      actionAnimRef,
      altarPulseRef,
      catPounceRef,
      chairDropRef,
      playerPosRef,
      playerRotRef,
      velRef,
      catPosRef,
      catRotRef,
      bellWaveRef,
      sparksRef,
      simRef,
      trackersRef,
    },
    setters: {
      setOrders,
      setPropsState,
      setKeepsake,
      setTray,
      setSpills,
      setBonusMotes,
      setPopups,
      setServedCups,
      setRifts,
      setPlayerAnim,
      setIsDashingState,
      setWitchingHourState,
      setFeverState,
      setInEctoState,
      setNearbyTableId,
      setActiveTeaTarget,
      setHearthTargetActive,
      setTargetedSpillId,
      setGameState: props.setGameState,
    },
    config: {
      shiftCfg,
      mapLayout,
      upgrades: props.upgrades,
      activeRelic: props.activeRelic,
      moonCycle: props.moonCycle,
      dailyProfile: props.dailyProfile,
      assistOnRef: props.assistOnRef,
    },
    callbacks: {
      onToggleMenu: props.onToggleMenu,
      onHudUpdate: props.onHudUpdate,
      onShiftComplete: props.onShiftComplete,
      onContractEvent: props.onContractEvent,
      onLaunchCountdown: props.onLaunchCountdown,
    },
  }

  return {
    actionContext,
    state: {
      orders,
      propsState,
      keepsake,
      tray,
      spills,
      bonusMotes,
      popups,
      servedCups,
      rifts,
      playerAnim,
      isDashingState,
      witchingHourState,
      feverState,
      inEctoState,
      nearbyTableId,
      activeTeaTarget,
      hearthTargetActive,
      targetedSpillId,
    },
  }
}

/** Binds R3F scene state, simulation refs, lifecycle effects, and per-frame loop to SceneWorld. */
export function SceneController(props: SceneControllerProps) {
  const { camera, size } = useThree()
  const chairAssets = useVictorianChairAssets()
  const shiftCfg = getShiftConfig(props.shiftLevel || 1)
  const mapLayout = getMapLayout(shiftCfg.shift)
  const { actionContext, state } = useSceneRuntimeState(props, shiftCfg, mapLayout)
  const { refs, setters, callbacks } = actionContext

  useEffect(() => {
    const { pullback, fov } = computeCameraRig(size.width, size.height)
    if (camera instanceof PerspectiveCamera) {
      refs.simRef.current.baseFov = fov
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (props.gameStateRef.current.status !== 'PLAYING') {
      camera.position.set(
        getConfig('cameraX'),
        getConfig('cameraY') * pullback,
        getConfig('cameraZ') * pullback,
      )
      camera.lookAt(0, 0.5, 0)
    }
  }, [camera, props.gameStateRef, refs.simRef, size.width, size.height])

  // Reposition Caretaker & familiar when previewing Manor Wings on the Start screen
  useEffect(() => {
    if (props.gameStatus !== 'START') {
      return
    }
    const [sx, sy, sz] = mapLayout.playerSpawn
    refs.playerPosRef.current.set(sx, sy, sz)
    refs.catPosRef.current.set(sx - 1.4, 0.18, sz)
    const body = refs.bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setTranslation(toVec3({ x: sx, y: sy, z: sz }), true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
    const freshProps = createInitialChairProps(mapLayout.tables)
    refs.propsRef.current = freshProps
    setters.setPropsState(freshProps)
  }, [
    mapLayout,
    props.gameStatus,
    refs.bodyRef,
    refs.catPosRef,
    refs.playerPosRef,
    refs.propsRef,
    setters,
  ])

  useEffect(
    () => () => {
      callbacks.onLaunchCountdown(null)
    },
    [callbacks],
  )

  useFrame(({ clock }, delta) => {
    stepShiftFrame({
      ctx: actionContext,
      delta,
      elapsedTime: clock.getElapsedTime(),
      input: props.inputRef.current,
      touch: props.touchRef.current,
      gameStateRef: props.gameStateRef,
      isPaused: props.isPaused,
      camera,
      viewportWidth: size.width,
      viewportHeight: size.height,
    })
  })

  const showWorldHtml = props.gameStatus === 'PLAYING' && !props.isPaused
  const htmlScale = computeCameraRig(size.width, size.height).pullback ** 0.84
  const hearthBlessHint = findBlessableTrayIndex(state.tray, state.orders) >= 0
  const rawNeededTeas = computeNeededTeaMap(state.tray, state.orders)
  const neededTeas = useMemo(
    () => ({
      amber: rawNeededTeas.amber,
      moonmint: rawNeededTeas.moonmint,
      starberry: rawNeededTeas.starberry,
    }),
    [rawNeededTeas.amber, rawNeededTeas.moonmint, rawNeededTeas.starberry],
  )

  return (
    <SceneWorld
      mapLayout={mapLayout}
      upgrades={props.upgrades}
      isPaused={props.isPaused}
      isPlaying={props.gameStatus === 'PLAYING'}
      showWorldHtml={showWorldHtml}
      htmlScale={htmlScale}
      witchingHourState={state.witchingHourState}
      feverState={state.feverState}
      inEctoState={state.inEctoState}
      isDashingState={state.isDashingState}
      playerAnim={state.playerAnim}
      nearbyTableId={state.nearbyTableId}
      activeTeaTarget={state.activeTeaTarget}
      neededTeas={neededTeas}
      hearthTargetActive={state.hearthTargetActive}
      hearthBlessHint={hearthBlessHint}
      targetedSpillId={state.targetedSpillId}
      orders={state.orders}
      propsState={state.propsState}
      keepsake={state.keepsake}
      tray={state.tray}
      spills={state.spills}
      bonusMotes={state.bonusMotes}
      popups={state.popups}
      servedCups={state.servedCups}
      rifts={state.rifts}
      chairAssets={chairAssets}
      bodyRef={refs.bodyRef}
      playerVisualRef={refs.playerVisualRef}
      catPosRef={refs.catPosRef}
      catRotRef={refs.catRotRef}
      catPounceRef={refs.catPounceRef}
      altarPulseRef={refs.altarPulseRef}
      chairDropRef={refs.chairDropRef}
      bellWaveRef={refs.bellWaveRef}
      sparksRef={refs.sparksRef}
      actionAnimRef={refs.actionAnimRef}
    />
  )
}
