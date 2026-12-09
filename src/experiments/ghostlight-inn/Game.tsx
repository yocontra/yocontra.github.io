import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { CapsuleCollider, Physics, type RapierRigidBody, RigidBody } from '@react-three/rapier'
import type { MutableRefObject } from 'react'
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import {
  getConfig,
  GHOST_CATALOG,
  KEEPSAKE_META,
  SHIFT_CONFIGS,
  STANDARD_GHOST_ARCHETYPES,
  TEA_KEYS,
  TEA_META,
  TOTAL_SHIFTS,
} from './constants'
import {
  BellSonarWave,
  canCreateWebGLContext,
  CanvasErrorBoundary,
  computeNeededTeaMap,
  findBlessableTrayIndex,
  findTrayMatchForOrder,
  KeepsakePickupMesh,
  MAX_SPARKS,
  PoltergeistChair,
  SilverServingTrayVisual,
  SparkBurstSystem,
  SunLight,
  useVictorianChairAssets,
  WebGlUnavailableFallback,
} from './GameWorldProps'
import { GhostGuestMesh } from './GhostCharacters'
import { haptics } from './haptics'
import {
  BonusShardMoteMesh,
  CaretakerFloorAura,
  EctoplasmSpillMesh,
  FloatingScorePopup,
  ServedTeaTableProp,
  SpectralRiftPortalMesh,
} from './HauntedEffects'
import { InnEnvironment } from './InnEnvironment'
import { InnkeeperCharacter } from './InnkeeperCharacter'
import { type InputSnapshot, useInput } from './input'
import { getMapLayout } from './MapLayouts'
import { approach, shapeStick, type TouchState } from './TouchControls'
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
  GhostEntranceStyle,
  GhostOrderKind,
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
} from './types'
import { formatMultiplier, formatNumber, formatSignedNumber } from './format'
import { isBodyAlive, toVec3 } from './physics'
import { gameAudio } from './audio'

// ============================================================================
// PRE-ALLOCATED SCRATCH OBJECTS (ZERO ALLOCATIONS INSIDE useFrame)
// ============================================================================
const _moveDir = new THREE.Vector3()
const _camDesired = new THREE.Vector3()
const _camLookAt = new THREE.Vector3()
const _cleanseIds: number[] = []
const _sweptIds: number[] = []

const INITIAL_CAMERA = {
  fov: getConfig('fov'),
  near: 0.4,
  far: 140,
  position: [getConfig('cameraX'), getConfig('cameraY'), getConfig('cameraZ')] as [
    number,
    number,
    number,
  ],
}
const WITCHING_HOUR_SECONDS = 18

/** The function form of R3F's `gl` prop (excluding a pre-built renderer). */
type FunctionMember<T> = T extends (...args: infer Args) => infer Result
  ? (...args: Args) => Result
  : never
type CanvasGlFactory = FunctionMember<NonNullable<React.ComponentProps<typeof Canvas>['gl']>>

// ============================================================================
// MAIN SCENE & GAMEPLAY LOOP
// ============================================================================

interface SceneProps {
  gameStatus: GameState['status']
  shiftLevel: number
  setGameState: React.Dispatch<React.SetStateAction<GameState>>
  inputRef: MutableRefObject<InputSnapshot>
  touchRef: MutableRefObject<TouchState>
  gameStateRef: MutableRefObject<GameState>
  isPaused: boolean
  onToggleMenu: () => void
  upgrades: InnUpgrades
  activeRelic: RelicId
  moonCycle: number
  dailyProfile: DailyHauntProfile
  assistOnRef: MutableRefObject<boolean>
  onHudUpdate: (hud: HudTelemetry) => void
  onShiftComplete: (summary: ShiftSummary) => void
  onContractEvent: (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
}

function Scene({
  gameStatus,
  shiftLevel,
  setGameState,
  inputRef,
  touchRef,
  gameStateRef,
  isPaused,
  onToggleMenu,
  upgrades,
  activeRelic,
  moonCycle,
  dailyProfile,
  assistOnRef,
  onHudUpdate,
  onShiftComplete,
  onContractEvent,
  onLaunchCountdown,
}: SceneProps) {
  const { camera, size } = useThree()
  const bodyRef = useRef<RapierRigidBody>(null)
  const playerVisualRef = useRef<THREE.Group>(null)
  const chairAssets = useVictorianChairAssets()

  const shiftIndex = Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, (shiftLevel || 1) - 1))
  const shiftCfg = SHIFT_CONFIGS[shiftIndex]
  const mapLayout = getMapLayout(shiftCfg.shift)

  const [orders, setOrders] = useState<ActiveGhostOrder[]>([])
  const [propsState, setPropsState] = useState<HauntedPropState[]>(() =>
    mapLayout.tables.map((t) => ({
      tableId: t.id,
      haunted: false,
      intensity: 0,
      calmedFlash: 0,
      dropAnim: 0,
    })),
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
  const [nearbyTableId, setNearbyTableId] = useState<number>(-1)
  const [activeTeaTarget, setActiveTeaTarget] = useState<TeaType | null>(null)
  const [hearthTargetActive, setHearthTargetActive] = useState(false)
  const [targetedSpillId, setTargetedSpillId] = useState<number>(-1)

  const ordersRef = useRef<ActiveGhostOrder[]>([])
  const propsRef = useRef<HauntedPropState[]>(
    mapLayout.tables.map((t) => ({
      tableId: t.id,
      haunted: false,
      intensity: 0,
      calmedFlash: 0,
      dropAnim: 0,
    })),
  )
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
  const actionAnimRef = useRef<CaretakerActionAnim>({
    kind: 'none',
    time: 0,
    duration: 0.45,
  })
  const altarPulseRef = useRef<Record<TeaType, number>>({
    amber: 0,
    moonmint: 0,
    starberry: 0,
  })
  const catPounceRef = useRef(0)
  const chairDropRef = useRef<number[]>([0, 0, 0, 0])

  const playerPosRef = useRef(new THREE.Vector3(...mapLayout.playerSpawn))
  const playerRotRef = useRef(0)
  const velRef = useRef({ x: 0, z: 0 })
  const catPosRef = useRef(
    new THREE.Vector3(mapLayout.playerSpawn[0] - 1.4, 0, mapLayout.playerSpawn[2]),
  )
  const catRotRef = useRef(0)
  const bellWaveRef = useRef<BellWaveState>({
    active: false,
    x: 0,
    z: 0,
    progress: 0,
  })

  const sparksRef = useRef<SparkParticle[]>(
    Array.from({ length: MAX_SPARKS }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      colorHex: '#f59e0b',
      size: 0.12,
    })),
  )

  const simRef = useRef({
    harmony: getConfig('maxHarmony'),
    maxHarmony: getConfig('maxHarmony'),
    timeLeft: getConfig('shiftDuration') + shiftCfg.durationBonus,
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
    surgeEvent: '' as SurgeEventKind,
    surgeTimer: 0,
    feverActive: false,
    dashTimer: 0,
    dashCleanseGrace: 0,
    dashCooldown: 0,
    bellCooldown: 0,
    assistAutoPingTimer: 3.5,
    toast: '',
    toastTone: 'gold' as ToastTone,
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
    contextActionTone: 'idle' as ContextActionTone,
    contextPrompt: '',
    baseFov: getConfig('fov'),
  })

  const lastActKeyRef = useRef(false)
  const lastPingKeyRef = useRef(false)
  const lastDashKeyRef = useRef(false)
  const lastCancelKeyRef = useRef(false)
  const lastMouseTapRef = useRef(false)
  const prevAnimRef = useRef<PlayerAnimState>('idle')
  const prevDashingRef = useRef(false)
  const prevInEctoRef = useRef(false)
  const prevFeverRef = useRef(false)
  const prevWitchingRef = useRef(false)
  const prevNearbyRef = useRef(-1)
  const prevTeaTargetRef = useRef<TeaType | null>(null)
  const prevHearthTargetRef = useRef(false)
  const prevTargetedSpillRef = useRef(-1)
  const prevKeepsakeKeyRef = useRef('false:0:compass:false')
  const prevCtxKeyRef = useRef('Act:idle')
  const prevDashReadyRef = useRef(true)
  const lastHudSigRef = useRef('')

  const spawnSparks = useCallback(
    (x: number, y: number, z: number, colorHex: string, count = 16) => {
      const list = sparksRef.current
      let spawned = 0
      for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
        if (!list[i].active) {
          const angle = Math.random() * Math.PI * 2
          const speed = 1.6 + Math.random() * 2.9
          list[i].active = true
          list[i].x = x
          list[i].y = y
          list[i].z = z
          list[i].vx = Math.cos(angle) * speed
          list[i].vy = 2.0 + Math.random() * 2.6
          list[i].vz = Math.sin(angle) * speed
          list[i].life = 0.52 + Math.random() * 0.45
          list[i].maxLife = list[i].life
          list[i].colorHex = colorHex
          list[i].size = 0.08 + Math.random() * 0.11
          spawned++
        }
      }
    },
    [],
  )

  const spawnPopup = useCallback(
    (x: number, y: number, z: number, text: string, tone: WorldPopup['tone'] = 'gold') => {
      const p: WorldPopup = {
        id: simRef.current.nextFxId++,
        x,
        y,
        z,
        text,
        tone,
        life: 1.15,
        maxLife: 1.15,
      }
      popupsRef.current = [...popupsRef.current.slice(-5), p]
      setPopups(popupsRef.current)
    },
    [],
  )

  const spawnRift = useCallback(
    (
      x: number,
      y: number,
      z: number,
      yaw: number,
      color: string,
      kind: SpectralRiftEffect['kind'],
      duration: number,
    ) => {
      const r: SpectralRiftEffect = {
        id: simRef.current.nextFxId++,
        x,
        y,
        z,
        yaw,
        color,
        kind,
        age: 0,
        duration,
      }
      riftsRef.current = [...riftsRef.current.slice(-7), r]
      setRifts(riftsRef.current)
    },
    [],
  )

  const triggerCaretakerAnim = useCallback(
    (kind: CaretakerActionAnim['kind'], duration: number) => {
      actionAnimRef.current = { kind, time: 0, duration }
    },
    [],
  )

  const spawnServedCup = useCallback((tableId: number, tea: TeaType, blessed = false) => {
    const c: ServedCupEffect = {
      id: simRef.current.nextFxId++,
      tableId,
      tea,
      blessed,
      life: 1.55,
      maxLife: 1.55,
      fromPos: [playerPosRef.current.x, 1.15, playerPosRef.current.z],
    }
    servedCupsRef.current = [...servedCupsRef.current.filter((x) => x.tableId !== tableId), c]
    setServedCups(servedCupsRef.current)
  }, [])

  const kickCamera = useCallback((duration = 0.14, magnitude = 0.18) => {
    simRef.current.shakeTimer = Math.max(simRef.current.shakeTimer, duration)
    simRef.current.shakeMag = Math.max(simRef.current.shakeMag, magnitude)
  }, [])

  const setToast = useCallback((msg: string, tone: HudTelemetry['toastTone'] = 'gold') => {
    simRef.current.toast = msg
    simRef.current.toastTone = tone
    simRef.current.toastTimer = 2.6
  }, [])

  const cleanseSpill = useCallback(
    (spillId: number, refundDash: boolean) => {
      const target = spillsRef.current.find((sp) => sp.id === spillId)
      if (!target) return
      spillsRef.current = spillsRef.current.filter((sp) => sp.id !== spillId)
      setSpills(spillsRef.current)

      const s = simRef.current
      const witchMult = s.witchingTriggered ? 2 : 1
      const relicMult = activeRelic === 'quicksilverVelvet' ? 2 : 1
      const cycleMult = 1 + (moonCycle - 1) * 0.2
      const pts = Math.round(60 * witchMult * relicMult * cycleMult)
      s.harmony = Math.min(s.maxHarmony, s.harmony + 4)
      s.shardsEarned += Math.round(5 * relicMult * dailyProfile.shardMultiplier * cycleMult)
      if (refundDash) s.dashCooldown = 0

      gameAudio.playEctoCleanse()
      haptics.trigger('cleanse')
      onContractEvent('cleanse_ecto')
      spawnSparks(target.x, 0.35, target.z, '#34d399', 20)
      spawnPopup(
        target.x,
        1.0,
        target.z,
        refundDash ? `Cleansed ${formatSignedNumber(pts)}` : formatSignedNumber(pts),
        'emerald',
      )
      setGameState((prev) => ({ ...prev, score: prev.score + pts }))
    },
    [
      activeRelic,
      dailyProfile.shardMultiplier,
      moonCycle,
      onContractEvent,
      setGameState,
      spawnPopup,
      spawnSparks,
    ],
  )

  const computeCameraRig = useCallback((width: number, height: number) => {
    const aspect = width / Math.max(1, height)
    const clampedAspect = Math.max(aspect, 0.32)
    // Duo / Fold outer screens (aspect 0.34..0.5) need wider horizontal coverage + stronger X tracking
    const pullback =
      aspect < 1 ? Math.min(1.88, 1.04 / Math.pow(clampedAspect, 0.56)) : aspect < 1.35 ? 1.08 : 1
    const baseFov = getConfig('fov')
    const fov =
      aspect < 1
        ? Math.min(78, baseFov / Math.pow(clampedAspect, 0.36))
        : aspect < 1.35
          ? baseFov + 3
          : baseFov
    const followX = aspect < 0.55 ? 0.72 : aspect < 0.85 ? 0.55 : 0.38
    const lookX = aspect < 0.55 ? 0.62 : aspect < 0.85 ? 0.45 : 0.3
    return { aspect, pullback, fov, followX, lookX }
  }, [])

  useEffect(() => {
    const { pullback, fov } = computeCameraRig(size.width, size.height)
    if (camera instanceof THREE.PerspectiveCamera) {
      simRef.current.baseFov = fov
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (gameStateRef.current.status !== 'PLAYING') {
      camera.position.set(
        getConfig('cameraX'),
        getConfig('cameraY') * pullback,
        getConfig('cameraZ') * pullback,
      )
      camera.lookAt(0, 0.5, 0)
    }
  }, [camera, computeCameraRig, gameStateRef, size.width, size.height])

  // When previewing different Manor Wings on the Start screen, reposition Caretaker & familiar cleanly
  // to each room's open spawn point so they never overlap a bookcase, island, or fountain!
  useEffect(() => {
    if (gameStatus !== 'START') return
    const [sx, sy, sz] = mapLayout.playerSpawn
    playerPosRef.current.set(sx, sy, sz)
    catPosRef.current.set(sx - 1.4, 0.18, sz)
    const body = bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setTranslation(toVec3({ x: sx, y: sy, z: sz }), true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
    const freshProps = mapLayout.tables.map((t) => ({
      tableId: t.id,
      haunted: false,
      intensity: 0,
      calmedFlash: 0,
      dropAnim: 0,
    }))
    propsRef.current = freshProps
    setPropsState(freshProps)
  }, [gameStatus, mapLayout])

  useEffect(() => {
    return () => {
      onLaunchCountdown(null)
    }
  }, [onLaunchCountdown])

  const triggerBellPing = useCallback(() => {
    const s = simRef.current
    if (s.bellCooldown > 0) return
    const clapperBonus = activeRelic === 'silverClapper'
    s.bellCooldown = getConfig('bellCooldown') * (clapperBonus ? 0.7 : 1.0)
    bellWaveRef.current = {
      active: true,
      x: playerPosRef.current.x,
      z: playerPosRef.current.z,
      progress: 0,
    }
    triggerCaretakerAnim('bell', 0.56)
    gameAudio.playSpectralBell()
    haptics.trigger('bell')
    kickCamera(0.12, 0.12)
    spawnSparks(playerPosRef.current.x, 1.35, playerPosRef.current.z, '#2dd4bf', 18)

    if (keepsakeRef.current.active) {
      const baseDur = dailyProfile.forecastName === 'Phantom Mist' ? 20 : 14
      const duration = baseDur + (clapperBonus ? 6 : 0)
      keepsakeRef.current = {
        ...keepsakeRef.current,
        revealedTimer: duration,
      }
      setKeepsake(keepsakeRef.current)
      const pos = mapLayout.alcoves[keepsakeRef.current.alcoveIndex]
      spawnSparks(pos[0], pos[1] + 0.45, pos[2], '#f59e0b', 20)
      haptics.trigger('keepsakeReveal')
      setToast(`${KEEPSAKE_META[keepsakeRef.current.keepsakeType].label} Revealed`, 'gold')
    }

    const bellRadius = (assistOnRef.current ? 8.2 : 6.6) * (clapperBonus ? 1.35 : 1.0)

    const nearSpills = spillsRef.current.filter(
      (sp) =>
        Math.hypot(sp.x - playerPosRef.current.x, sp.z - playerPosRef.current.z) <=
        bellRadius + sp.radius,
    )
    nearSpills.forEach((sp) => cleanseSpill(sp.id, false))

    let calmedCount = 0
    const nextProps = propsRef.current.map((p) => {
      if (!p.haunted) return p
      const tbl = mapLayout.tables[p.tableId]
      const px = tbl.pos[0] + tbl.chairOffset[0]
      const pz = tbl.pos[2] + tbl.chairOffset[2]
      const dist = Math.hypot(px - playerPosRef.current.x, pz - playerPosRef.current.z)
      if (dist <= bellRadius) {
        calmedCount++
        chairDropRef.current[p.tableId] = 1.0
        spawnSparks(px, 0.9, pz, '#d97706', 18)
        return { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
      }
      return p
    })

    if (calmedCount > 0) {
      propsRef.current = nextProps
      setPropsState(nextProps)
      gameAudio.playChairSnap()
      haptics.trigger('calmProp')
      kickCamera(0.18, 0.22)
      const galeMult = dailyProfile.forecastName === 'Poltergeist Gale' ? 2 : 1
      const surgeMult = s.surgeEvent === 'mischief' && s.surgeTimer > 0 ? 2 : 1
      const wardMult = activeRelic === 'wardAmulet' ? 1.5 : 1
      const witchMult = s.witchingTriggered ? 2 : 1
      const cycleMult = 1 + (moonCycle - 1) * 0.2
      const pts = Math.round(
        90 * calmedCount * galeMult * surgeMult * wardMult * witchMult * cycleMult,
      )
      const shards = Math.round(
        7 *
          calmedCount *
          wardMult *
          dailyProfile.shardMultiplier *
          cycleMult *
          (s.witchingTriggered ? 1.25 : 1),
      )
      s.propsCalmed += calmedCount
      s.shardsEarned += shards
      s.harmony = Math.min(s.maxHarmony, s.harmony + 6 * calmedCount)
      setGameState((prev) => ({ ...prev, score: prev.score + pts }))
      for (let i = 0; i < calmedCount; i++) {
        onContractEvent('calm_props')
      }
      spawnPopup(
        playerPosRef.current.x,
        1.9,
        playerPosRef.current.z,
        `Calmed ${formatSignedNumber(pts)}`,
        'violet',
      )
    }
  }, [
    activeRelic,
    assistOnRef,
    cleanseSpill,
    dailyProfile.forecastName,
    dailyProfile.shardMultiplier,
    kickCamera,
    mapLayout.alcoves,
    mapLayout.tables,
    moonCycle,
    onContractEvent,
    setGameState,
    setToast,
    spawnPopup,
    spawnSparks,
    triggerCaretakerAnim,
  ])

  const triggerContextAction = useCallback(() => {
    const s = simRef.current
    const px = playerPosRef.current.x
    const pz = playerPosRef.current.z
    const reachScale = assistOnRef.current ? 1.16 : touchRef.current.usingTouch ? 1.06 : 1.0
    const baseReach = getConfig('interactRadius') * 0.8 * reachScale
    const chairReach = baseReach + 0.15
    const alcoveReach = baseReach + 0.2
    const blessReach = baseReach - 0.15
    const ghostReach = baseReach + 0.15
    const altarReach = baseReach + 0.05

    // Priority 1: Snap down nearby haunted levitating armchair
    for (let i = 0; i < propsRef.current.length; i++) {
      const p = propsRef.current[i]
      if (!p.haunted) continue
      const tbl = mapLayout.tables[p.tableId]
      const cx = tbl.pos[0] + tbl.chairOffset[0]
      const cz = tbl.pos[2] + tbl.chairOffset[2]
      if (Math.hypot(cx - px, cz - pz) <= chairReach) {
        const nextProps = propsRef.current.map((item) =>
          item.tableId === p.tableId
            ? { ...item, haunted: false, intensity: 0, calmedFlash: 0.7 }
            : item,
        )
        propsRef.current = nextProps
        setPropsState(nextProps)
        chairDropRef.current[p.tableId] = 1.0
        triggerCaretakerAnim('calm', 0.44)
        gameAudio.playChairSnap()
        haptics.trigger('calmProp')
        kickCamera(0.18, 0.24)
        spawnSparks(cx, 0.85, cz, '#d97706', 20)
        const galeMult = dailyProfile.forecastName === 'Poltergeist Gale' ? 2 : 1
        const surgeMult = s.surgeEvent === 'mischief' && s.surgeTimer > 0 ? 2 : 1
        const wardMult = activeRelic === 'wardAmulet' ? 1.5 : 1
        const witchMult = s.witchingTriggered ? 2 : 1
        const cycleMult = 1 + (moonCycle - 1) * 0.2
        const pts = Math.round(100 * galeMult * surgeMult * wardMult * witchMult * cycleMult)
        const shards = Math.round(
          8 *
            wardMult *
            dailyProfile.shardMultiplier *
            cycleMult *
            (s.witchingTriggered ? 1.25 : 1),
        )
        s.propsCalmed += 1
        s.shardsEarned += shards
        s.harmony = Math.min(s.maxHarmony, s.harmony + 6)
        setGameState((prev) => ({ ...prev, score: prev.score + pts }))
        onContractEvent('calm_props')
        spawnPopup(cx, 1.85, cz, `Calmed ${formatSignedNumber(pts)}`, 'violet')
        return
      }
    }

    // Priority 1.5: Sweep & cleanse nearby Ectoplasm spill directly with Act / Space / Click!
    for (let i = 0; i < spillsRef.current.length; i++) {
      const sp = spillsRef.current[i]
      if (Math.hypot(sp.x - px, sp.z - pz) <= baseReach * 0.72 + sp.radius * 0.65) {
        triggerCaretakerAnim('calm', 0.36)
        cleanseSpill(sp.id, false)
        return
      }
    }

    // Priority 2: Pick up revealed Keepsake from Curio Alcove
    if (keepsakeRef.current.active && keepsakeRef.current.revealedTimer > 0) {
      const kPos = mapLayout.alcoves[keepsakeRef.current.alcoveIndex]
      if (Math.hypot(kPos[0] - px, kPos[2] - pz) <= alcoveReach) {
        const kType = keepsakeRef.current.keepsakeType
        const nextTray = [...trayRef.current]
        if (nextTray.length < 2) {
          nextTray.push({ kind: 'keepsake', keepsake: kType })
        } else {
          const teaIdx = nextTray.findIndex((item) => item.kind === 'tea')
          if (teaIdx >= 0) {
            nextTray[teaIdx] = { kind: 'keepsake', keepsake: kType }
          } else {
            nextTray[0] = { kind: 'keepsake', keepsake: kType }
          }
        }
        trayRef.current = nextTray
        setTray(nextTray)
        keepsakeRef.current = {
          ...keepsakeRef.current,
          active: false,
          revealedTimer: 0,
        }
        setKeepsake(keepsakeRef.current)
        triggerCaretakerAnim('brew', 0.4)
        gameAudio.playKeepsakePickup()
        haptics.trigger('keepsakePickup')
        spawnSparks(kPos[0], 1.25, kPos[2], '#f59e0b', 22)
        spawnPopup(kPos[0], 1.75, kPos[2], KEEPSAKE_META[kType].label, 'gold')
        return
      }
    }

    // Find closest Ritual Altar within reach first so non-matching ghosts NEVER block brewing!
    let bestTea: TeaType | null = null
    let bestTeaIdx = 0
    let bestTeaDist = Infinity
    for (let idx = 0; idx < TEA_KEYS.length; idx++) {
      const key = TEA_KEYS[idx]
      const cPos = mapLayout.cauldrons[key].pos
      const d = Math.hypot(cPos[0] - px, cPos[2] - pz)
      if (d <= altarReach && d < bestTeaDist) {
        bestTeaDist = d
        bestTea = key
        bestTeaIdx = idx
      }
    }

    // Priority 2.5: Bless an unblessed Spirit Offering at the Sacred Hearthfire Pedestal
    // ONLY when an active guest actually requested a Blessed version of that exact offering!
    const bPos = mapLayout.blessPos
    const blessDist = Math.hypot(bPos[0] - px, bPos[2] - pz)
    const blessableIdx = findBlessableTrayIndex(trayRef.current, ordersRef.current)
    if (
      blessableIdx >= 0 &&
      blessDist <= blessReach &&
      (!bestTea || blessDist <= bestTeaDist + 0.15)
    ) {
      const nextTray = trayRef.current.map((item, idx) =>
        idx === blessableIdx && item.kind === 'tea' ? { ...item, blessed: true } : item,
      )
      trayRef.current = nextTray
      setTray(nextTray)
      triggerCaretakerAnim('brew', 0.45)
      gameAudio.playPowerupChime()
      haptics.trigger('brew')
      spawnSparks(bPos[0], 1.35, bPos[2], '#fde047', 22)
      const soulfireActive = s.surgeEvent === 'soulfire' && s.surgeTimer > 0
      if (soulfireActive) {
        s.harmony = Math.min(s.maxHarmony, s.harmony + 12)
        const blessBonus = 100 * (s.witchingTriggered ? 2 : 1)
        setGameState((prev) => ({ ...prev, score: prev.score + blessBonus }))
        spawnPopup(
          bPos[0],
          1.9,
          bPos[2],
          `Soulfire Blessed ${formatSignedNumber(blessBonus)}`,
          'gold',
        )
      } else {
        spawnPopup(bPos[0], 1.9, bPos[2], 'Hearth Blessed', 'gold')
      }
      return
    }

    // Find closest seated Ghost guest within crisp serve reach
    let closestOrder: ActiveGhostOrder | null = null
    let closestDist = Infinity
    let closestMatchOrder: ActiveGhostOrder | null = null
    let closestMatchDist = Infinity
    for (const o of ordersRef.current) {
      if (o.happyTimer > 0 || o.departTimer > 0 || o.spawnAnim < 0.85) continue
      const gPos = mapLayout.tables[o.tableId].ghostPos
      const d = Math.hypot(gPos[0] - px, gPos[2] - pz)
      if (d <= ghostReach) {
        if (d < closestDist) {
          closestDist = d
          closestOrder = o
        }
        if (findTrayMatchForOrder(o, trayRef.current).matchIndex >= 0 && d < closestMatchDist) {
          closestMatchDist = d
          closestMatchOrder = o
        }
      }
    }

    // Priority 3: Serve seated Ghost guest when holding their matching item
    // (unless Caretaker is standing significantly closer right up against a Ritual Altar!)
    if (closestMatchOrder && (!bestTea || closestMatchDist <= bestTeaDist + 0.35)) {
      const targetOrder = closestMatchOrder
      const { matchIndex: matchIdx, duoSlotHit } = findTrayMatchForOrder(
        targetOrder,
        trayRef.current,
      )

      if (matchIdx >= 0) {
        const matchedItem = trayRef.current[matchIdx]
        const matchedKeepsake = matchedItem.kind === 'keepsake'
        const matchedBlessed = matchedItem.kind === 'tea' && Boolean(matchedItem.blessed)
        const gPos = mapLayout.tables[targetOrder.tableId].ghostPos
        const ghostMeta = GHOST_CATALOG[targetOrder.archetype]

        // Remove consumed item from tray
        const nextTray = trayRef.current.filter((_, idx) => idx !== matchIdx)
        trayRef.current = nextTray
        setTray(nextTray)
        triggerCaretakerAnim('serve', 0.46)

        // Handle PARTIAL Duo Ritual delivery (1 of 2 courses served -> restore patience & await 2nd course!)
        if (targetOrder.orderKind === 'duo') {
          const nextFirst = Boolean(targetOrder.firstDelivered || duoSlotHit === 1)
          const nextSecond = Boolean(targetOrder.secondDelivered || duoSlotHit === 2)
          const servedTea =
            duoSlotHit === 2 && targetOrder.secondTeaType
              ? targetOrder.secondTeaType
              : targetOrder.teaType

          if (!nextFirst || !nextSecond) {
            const coilScoreMult = 1 + upgrades.copperKettle * 0.08
            const cycleMult = 1 + (moonCycle - 1) * 0.2
            const partialPts = Math.round(
              getConfig('scorePerServe') *
                0.7 *
                coilScoreMult *
                cycleMult *
                (s.witchingTriggered ? 2 : 1),
            )
            const partialShards = Math.round(
              5 *
                (1 + upgrades.copperKettle * 0.12) *
                (activeRelic === 'gildedLedger' ? 1.25 : 1) *
                dailyProfile.shardMultiplier *
                cycleMult,
            )
            s.shardsEarned += partialShards
            ordersRef.current = ordersRef.current.map((o) =>
              o.id === targetOrder.id
                ? {
                    ...o,
                    firstDelivered: nextFirst,
                    secondDelivered: nextSecond,
                    patience: Math.min(o.maxPatience, o.patience + o.maxPatience * 0.38),
                  }
                : o,
            )
            setOrders(ordersRef.current)
            setGameState((prev) => ({ ...prev, score: prev.score + partialPts }))
            spawnServedCup(targetOrder.tableId, servedTea, matchedBlessed)
            gameAudio.playServeChime(Math.max(1, s.streak))
            haptics.trigger('serve')
            spawnSparks(gPos[0], 1.15, gPos[2], TEA_META[servedTea].color, 16)
            spawnPopup(
              gPos[0],
              2.0,
              gPos[2],
              `Course 1/2 ${formatSignedNumber(partialPts)}`,
              'teal',
            )
            return
          }
        }

        // Complete Order Payoff (cleanly balanced effort-to-reward hierarchy)!
        s.streak += 1
        if (s.streak > s.bestStreak) s.bestStreak = s.streak

        const feverThreshold = activeRelic === 'soulSiphon' ? 2 : 3
        const justIgnitedFever = s.streak >= feverThreshold && !s.feverActive
        if (justIgnitedFever) {
          s.feverActive = true
          gameAudio.playFeverIgnite()
          haptics.trigger('fever')
          spawnSparks(px, 1.2, pz, '#2dd4bf', 24)
        }

        const coilShardMult = 1 + upgrades.copperKettle * 0.12
        const coilScoreMult = 1 + upgrades.copperKettle * 0.08
        const cycleMult = 1 + (moonCycle - 1) * 0.2
        const streakMult = Math.min(2.25, 1 + (s.streak - 1) * 0.25)
        const witchMult = s.witchingTriggered ? 2 : 1
        const surgeMult = s.surgeEvent === 'phantomRush' && s.surgeTimer > 0 ? 1.5 : 1

        const isDuoFinish = targetOrder.orderKind === 'duo'
        const isBlessedOrder = targetOrder.orderKind === 'blessed'
        const blessForecastMult =
          isBlessedOrder && dailyProfile.forecastName === 'Sacred Hearthlight' ? 1.3 : 1

        const basePts = matchedKeepsake
          ? getConfig('scorePerServe') * 2.5
          : isBlessedOrder
            ? getConfig('scorePerServe') * 2.0
            : isDuoFinish
              ? getConfig('scorePerServe') * 1.5
              : getConfig('scorePerServe') * (matchedBlessed ? 1.35 : 1.0)

        const pts = Math.round(
          basePts *
            ghostMeta.tipMultiplier *
            coilScoreMult *
            streakMult *
            witchMult *
            surgeMult *
            blessForecastMult *
            cycleMult,
        )

        const baseShards = matchedKeepsake ? 24 : isBlessedOrder ? 18 : isDuoFinish ? 15 : 10
        const relicShardMult =
          (activeRelic === 'gildedLedger' ? 1.25 : 1) *
          (isBlessedOrder && activeRelic === 'hearthTongs' ? 1.4 : 1)
        const feverBonusShards = s.feverActive ? (activeRelic === 'soulSiphon' ? 4 : 2) : 0
        const rawShards = baseShards + feverBonusShards
        const shards = Math.round(
          rawShards *
            ghostMeta.tipMultiplier *
            dailyProfile.shardMultiplier *
            coilShardMult *
            relicShardMult *
            cycleMult *
            (s.witchingTriggered ? 1.25 : 1),
        )

        s.served += 1
        if (matchedKeepsake) s.keepsakesReunited += 1
        if (isBlessedOrder) s.blessedServed += 1
        if (isDuoFinish) s.duoServed += 1
        s.shardsEarned += shards
        const harmonyHeal =
          (matchedKeepsake ? 15 : isBlessedOrder ? 12 : isDuoFinish ? 12 : 8) +
          (isBlessedOrder && activeRelic === 'hearthTongs' ? 10 : 0)
        s.harmony = Math.min(s.maxHarmony, s.harmony + harmonyHeal)

        ordersRef.current = ordersRef.current.map((o) =>
          o.id === targetOrder.id ? { ...o, happyTimer: 1.15 } : o,
        )
        setOrders(ordersRef.current)
        setGameState((prev) => ({ ...prev, score: prev.score + pts }))

        spawnRift(
          gPos[0],
          0,
          gPos[2],
          0,
          matchedKeepsake || isBlessedOrder ? '#fbbf24' : TEA_META[targetOrder.teaType].color,
          'ascend',
          1.2,
        )

        if (matchedKeepsake) {
          gameAudio.playKeepsakeAscend()
          haptics.trigger('keepsakeReunite')
          kickCamera(0.2, 0.2)
          spawnSparks(gPos[0], 1.25, gPos[2], '#f59e0b', 28)
          spawnPopup(gPos[0], 2.1, gPos[2], `Reunited ${formatSignedNumber(pts)}`, 'gold')
          onContractEvent('reunite_keepsakes', targetOrder.archetype, s.streak)
        } else {
          const servedTea = matchedItem.kind === 'tea' ? matchedItem.tea : targetOrder.teaType
          spawnServedCup(targetOrder.tableId, servedTea, matchedBlessed)
          if (isBlessedOrder) {
            gameAudio.playKeepsakeAscend()
          } else {
            gameAudio.playServeChime(s.streak)
          }
          if (!justIgnitedFever) {
            haptics.triggerServe(s.streak + (isBlessedOrder || isDuoFinish ? 1 : 0))
          }
          kickCamera(0.12, 0.14)
          spawnSparks(
            gPos[0],
            1.15,
            gPos[2],
            isBlessedOrder ? '#fde047' : TEA_META[servedTea].color,
            24,
          )
          spawnPopup(
            gPos[0],
            2.05,
            gPos[2],
            justIgnitedFever
              ? `Fever ${formatSignedNumber(pts)}`
              : isBlessedOrder
                ? `Blessed ${formatSignedNumber(pts)}`
                : isDuoFinish
                  ? `Duo Complete ${formatSignedNumber(pts)}`
                  : s.streak >= 2
                    ? `${formatMultiplier(s.streak)} ${formatSignedNumber(pts)}`
                    : formatSignedNumber(pts),
            justIgnitedFever ? 'emerald' : isBlessedOrder ? 'gold' : 'teal',
          )
          onContractEvent('serve_teas', targetOrder.archetype, s.streak)
          if (isBlessedOrder) {
            onContractEvent('bless_offerings', undefined, s.streak)
          }
          if (isDuoFinish) {
            onContractEvent('complete_duos', undefined, s.streak)
          }
          if (justIgnitedFever) {
            setToast('Ghostlight Fever · Swift Steps & Bonus Shards', 'teal')
          }
        }
        return
      }
    }

    // Priority 4: Prepare Spirit Offering onto the 2-Slot Silver Ritual Tray
    // (Evaluated BEFORE non-matching ghost hints so nearby guests NEVER block Soulflame/Ecto/Incense altars!)
    if (bestTea) {
      const nextTray = [...trayRef.current]
      if (nextTray.length < 2) {
        nextTray.push({ kind: 'tea', tea: bestTea })
      } else {
        const teaIdx = nextTray.findIndex((item) => item.kind === 'tea')
        if (teaIdx >= 0) {
          nextTray.splice(teaIdx, 1)
          nextTray.push({ kind: 'tea', tea: bestTea })
        } else {
          haptics.trigger('tap')
          setToast('Deliver your Lost Keepsake first', 'gold')
          return
        }
      }
      trayRef.current = nextTray
      setTray(nextTray)
      const cPos = mapLayout.cauldrons[bestTea].pos
      altarPulseRef.current[bestTea] = 1.0
      triggerCaretakerAnim('brew', 0.42)
      gameAudio.playTeaBrew(bestTeaIdx)
      haptics.trigger('brew')
      spawnSparks(cPos[0], 1.78, cPos[2], TEA_META[bestTea].color, 16)
      return
    }

    // Priority 5: Non-matching nearby guest actions (Keepsake Bell convenience or helpful mismatch hint)
    if (closestOrder) {
      if (
        closestOrder.orderKind === 'blessed' &&
        trayRef.current.some(
          (it) => it.kind === 'tea' && it.tea === closestOrder!.teaType && !it.blessed,
        )
      ) {
        gameAudio.playErrorBuzz()
        haptics.trigger('error')
        setToast(
          `Bless ${TEA_META[closestOrder.teaType].shortLabel} at the Hearth Pedestal first`,
          'gold',
        )
        return
      }
      if (
        closestOrder.orderKind === 'keepsake' &&
        !trayRef.current.some((it) => it.kind === 'keepsake')
      ) {
        if (s.bellCooldown <= 0) {
          triggerBellPing()
        }
        return
      }
      if (trayRef.current.length > 0) {
        gameAudio.playErrorBuzz()
        haptics.trigger('error')
        const needLabel =
          closestOrder.orderKind === 'keepsake'
            ? KEEPSAKE_META[closestOrder.keepsakeType].label
            : closestOrder.orderKind === 'blessed'
              ? `Blessed ${TEA_META[closestOrder.teaType].label}`
              : closestOrder.orderKind === 'duo' &&
                  closestOrder.firstDelivered &&
                  closestOrder.secondTeaType
                ? TEA_META[closestOrder.secondTeaType].label
                : TEA_META[closestOrder.teaType].label
        setToast(`${closestOrder.displayName} prefers ${needLabel}`, 'rose')
        return
      }
    }

    gameAudio.playCrispClick()
    haptics.trigger('tap')
  }, [
    activeRelic,
    assistOnRef,
    cleanseSpill,
    dailyProfile.forecastName,
    dailyProfile.shardMultiplier,
    kickCamera,
    mapLayout.alcoves,
    mapLayout.blessPos,
    mapLayout.cauldrons,
    mapLayout.tables,
    moonCycle,
    onContractEvent,
    setGameState,
    setToast,
    spawnPopup,
    spawnRift,
    spawnServedCup,
    spawnSparks,
    touchRef,
    triggerBellPing,
    triggerCaretakerAnim,
    upgrades.copperKettle,
  ])

  const spawnGhostOrder = useCallback(() => {
    const s = simRef.current
    const occupied = new Set(ordersRef.current.map((o) => o.tableId))
    const freeTables = mapLayout.tables.filter((t) => !occupied.has(t.id))
    if (freeTables.length === 0) return

    const chosenTable = freeTables[Math.floor(Math.random() * freeTables.length)]

    // Prefer patrons NOT currently seated so every table showcases a distinct, lively cast!
    const seatedArchetypes = new Set(ordersRef.current.map((o) => o.archetype))
    const freshPool = STANDARD_GHOST_ARCHETYPES.filter((a) => !seatedArchetypes.has(a))
    const pickPool = freshPool.length > 0 ? freshPool : STANDARD_GHOST_ARCHETYPES
    let archetype: GhostArchetypeId = pickPool[Math.floor(Math.random() * pickPool.length)]
    if (shiftCfg.vipGuaranteed && !s.vipSpawned && s.served >= 2) {
      archetype = 'vip'
      s.vipSpawned = true
    }

    const meta = GHOST_CATALOG[archetype]
    const alreadyHoldingKeepsake = trayRef.current.some((it) => it.kind === 'keepsake')
    const cycleBoost = Math.min(0.14, (moonCycle - 1) * 0.05)
    const roll = Math.random()
    let orderKind: GhostOrderKind = 'tea'
    if (!keepsakeRef.current.active && !alreadyHoldingKeepsake && roll < shiftCfg.keepsakeChance) {
      orderKind = 'keepsake'
    } else if (roll < shiftCfg.keepsakeChance + shiftCfg.blessedChance + cycleBoost) {
      orderKind = 'blessed'
    } else if (
      (shiftCfg.duoChance > 0 || moonCycle >= 2) &&
      roll <
        shiftCfg.keepsakeChance + shiftCfg.blessedChance + shiftCfg.duoChance + cycleBoost * 1.5
    ) {
      orderKind = 'duo'
    }

    const teaType: TeaType =
      archetype === 'vip'
        ? dailyProfile.vipFavoriteTea
        : Math.random() < 0.72
          ? meta.favoriteTea
          : TEA_KEYS[Math.floor(Math.random() * TEA_KEYS.length)]
    const altTeas = TEA_KEYS.filter((t) => t !== teaType)
    const secondTeaType =
      orderKind === 'duo' ? altTeas[Math.floor(Math.random() * altTeas.length)] : undefined

    const cyclePatienceScale = Math.max(0.76, 1 - (moonCycle - 1) * 0.06)
    const multiStepBuffer =
      orderKind === 'keepsake'
        ? 1.35
        : orderKind === 'blessed'
          ? 1.32
          : orderKind === 'duo'
            ? 1.38
            : 1.0

    const basePatience =
      getConfig('guestPatienceBase') *
      shiftCfg.patienceScale *
      cyclePatienceScale *
      multiStepBuffer *
      (dailyProfile.forecastName === 'Eerie Stillness' ? 1.15 : 1.0) *
      (assistOnRef.current ? 1.2 : 1.0)

    // Mystical spirits tear open a 3D Spectral Rift behind their table; physical phantoms stride through the Manor Entryway!
    const entranceStyle: GhostEntranceStyle =
      archetype === 'countess' ||
      archetype === 'bookworm' ||
      archetype === 'botanist' ||
      archetype === 'musician' ||
      archetype === 'vip'
        ? 'rift'
        : 'doorway'

    const newOrder: ActiveGhostOrder = {
      id: s.nextGuestId++,
      tableId: chosenTable.id,
      archetype,
      displayName: archetype === 'vip' ? dailyProfile.vipName : meta.name,
      bodyColor: archetype === 'vip' ? dailyProfile.vipColor : meta.bodyColor,
      accentColor: archetype === 'vip' ? dailyProfile.vipAccent : meta.accentColor,
      orderKind,
      teaType,
      secondTeaType,
      firstDelivered: false,
      secondDelivered: false,
      keepsakeType: meta.keepsake,
      patience: basePatience,
      maxPatience: basePatience,
      happyTimer: 0,
      departTimer: 0,
      spawnAnim: 0.001,
      entranceStyle,
      hauntTriggered: false,
    }

    ordersRef.current = [...ordersRef.current, newOrder]
    setOrders(ordersRef.current)

    if (entranceStyle === 'rift') {
      // Tear open a tall glowing vertical Dimensional Rift directly behind their seat!
      const gPos = chosenTable.ghostPos
      const facingYaw =
        Math.atan2(chosenTable.pos[0] - gPos[0], chosenTable.pos[2] - gPos[2]) + Math.PI
      const fwdX = -Math.sin(facingYaw)
      const fwdZ = -Math.cos(facingYaw)
      const rx = gPos[0] - fwdX * 0.92
      const rz = gPos[2] - fwdZ * 0.92
      spawnRift(rx, 1.25, rz, facingYaw, newOrder.accentColor, 'rift', 1.45)
      gameAudio.playRiftTear(archetype === 'vip')
      spawnSparks(rx, 1.2, rz, newOrder.accentColor, 20)
    } else {
      // Open a swirling spectral threshold vortex across the Front Entryway!
      spawnRift(0, 0, 6.55, 0, newOrder.accentColor, 'doorway', 1.25)
      gameAudio.playGhostArrive(false)
      spawnSparks(0, 0.85, 6.55, newOrder.accentColor, 16)
    }

    if (orderKind === 'keepsake') {
      const alcoveIndex = Math.floor(Math.random() * mapLayout.alcoves.length)
      keepsakeRef.current = {
        active: true,
        alcoveIndex,
        keepsakeType: meta.keepsake,
        revealedTimer: 0,
        forTableId: chosenTable.id,
      }
      setKeepsake(keepsakeRef.current)
      setToast(
        `${newOrder.displayName} seeks a ${KEEPSAKE_META[meta.keepsake].label} · Ring Bell`,
        'gold',
      )
    } else if (archetype === 'vip') {
      setToast(`${dailyProfile.vipName} has rifted into the manor`, 'gold')
    }
  }, [
    assistOnRef,
    dailyProfile.forecastName,
    dailyProfile.vipAccent,
    dailyProfile.vipColor,
    dailyProfile.vipFavoriteTea,
    dailyProfile.vipName,
    mapLayout.alcoves.length,
    mapLayout.tables,
    moonCycle,
    setToast,
    shiftCfg.blessedChance,
    shiftCfg.duoChance,
    shiftCfg.keepsakeChance,
    shiftCfg.patienceScale,
    shiftCfg.vipGuaranteed,
    spawnRift,
    spawnSparks,
  ])

  useFrame(({ clock }, delta) => {
    const input = inputRef.current
    const t = touchRef.current

    if (input) {
      const cancelPressed = input.actions.cancel
      if (cancelPressed && !lastCancelKeyRef.current) {
        const status = gameStateRef.current.status
        if (status === 'PLAYING') {
          onToggleMenu()
        } else if (['GAME_OVER', 'VICTORY'].includes(status)) {
          setGameState((prev) => ({ ...prev, status: 'START' }))
        }
      }
      lastCancelKeyRef.current = cancelPressed
    }

    const status = gameStateRef.current.status
    if (status !== 'PLAYING' || isPaused) {
      const body = bodyRef.current
      if (body && isBodyAlive(body)) {
        const cv = body.linvel()
        body.setLinvel(toVec3({ x: 0, y: cv.y, z: 0 }), true)
      }
      return
    }

    const dt = Math.min(delta, 0.1)
    const s = simRef.current
    if (s.finished) return

    s.hearthTickTimer -= dt
    if (s.hearthTickTimer <= 0) {
      s.hearthTickTimer = 1.8 + Math.random() * 2.4
      gameAudio.playHearthTick()
    }

    // --- Post-start Launch Beat ---
    if (s.launchTimer > 0) {
      const stickMoving = t.stickActive && Math.hypot(t.stickX, t.stickY) > 0.25
      const keysMoving =
        input &&
        (input.actions.left || input.actions.right || input.actions.up || input.actions.down)
      s.launchTimer -= dt
      if (s.launchTimer < 0.95 && (stickMoving || keysMoving)) {
        s.launchTimer = 0
      }
      const nextLabel =
        s.launchTimer > 0.55
          ? moonCycle > 1
            ? `Cycle ${moonCycle} · ${mapLayout.roomName}`
            : `Night ${shiftCfg.shift} · ${mapLayout.roomName}`
          : s.launchTimer > 0
            ? 'Doors Open'
            : null
      if (nextLabel !== s.lastLaunchLabel) {
        s.lastLaunchLabel = nextLabel ?? ''
        onLaunchCountdown(nextLabel)
      }
      if (s.launchTimer > 0) {
        const { pullback, followX, lookX } = computeCameraRig(size.width, size.height)
        _camDesired.set(
          playerPosRef.current.x * followX + getConfig('cameraX'),
          getConfig('cameraY') * pullback,
          playerPosRef.current.z * 0.42 + getConfig('cameraZ') * pullback,
        )
        camera.position.lerp(_camDesired, Math.min(1, 5 * dt))
        camera.lookAt(playerPosRef.current.x * lookX, 0.4, -0.4)
        return
      }
    }

    // --- Dash Trigger (evaluated FIRST so dashing in/near Ectoplasm cleanses immediately!) ---
    const dashTap = (t.taps.dash ?? 0) > 0
    if (dashTap) t.taps.dash = 0
    const dashKey = Boolean(input?.actions.dash)
    const dashPressed = dashTap || (dashKey && !lastDashKeyRef.current)
    lastDashKeyRef.current = dashKey

    if (s.dashCooldown > 0) s.dashCooldown = Math.max(0, s.dashCooldown - dt)
    const dashReadyNow = s.dashCooldown <= 0
    if (dashReadyNow && !prevDashReadyRef.current) {
      gameAudio.playDashReady()
      haptics.trigger('dashReady')
    }
    prevDashReadyRef.current = dashReadyNow
    if (s.dashTimer > 0) s.dashTimer = Math.max(0, s.dashTimer - dt)
    if (s.dashCleanseGrace > 0) {
      s.dashCleanseGrace = Math.max(0, s.dashCleanseGrace - dt)
    }

    let justDashed = false
    if (dashPressed && s.dashCooldown <= 0) {
      justDashed = true
      s.dashTimer = getConfig('dashDuration')
      s.dashCleanseGrace = getConfig('dashDuration') + 0.16
      const chandelierCd = Math.max(0.6, 1 - upgrades.chandelier * 0.08)
      const relicCd = activeRelic === 'quicksilverVelvet' ? 0.7 : 1.0
      s.dashCooldown = getConfig('dashCooldown') * chandelierCd * relicCd
      gameAudio.playDashWhoosh()
      haptics.trigger('dash')
      kickCamera(0.12, 0.14)
      spawnSparks(
        playerPosRef.current.x,
        0.45,
        playerPosRef.current.z,
        s.feverActive ? '#2dd4bf' : '#e11d48',
        14,
      )
    }

    // --- Check Ectoplasm Puddle Contact (Swept Dash Cleanse + Walking Slow) ---
    const prevPlayerX = playerPosRef.current.x
    const prevPlayerZ = playerPosRef.current.z
    const canDashCleanse = justDashed || s.dashTimer > 0 || s.dashCleanseGrace > 0
    let steppingInEcto = false

    _cleanseIds.length = 0
    for (let i = 0; i < spillsRef.current.length; i++) {
      const sp = spillsRef.current[i]
      sp.age += dt
      const dist = Math.hypot(sp.x - prevPlayerX, sp.z - prevPlayerZ)
      const cleanseDist = justDashed
        ? sp.radius + 1.25
        : canDashCleanse
          ? sp.radius + 0.95
          : sp.radius + 0.45
      if (dist <= cleanseDist) {
        if (canDashCleanse) {
          _cleanseIds.push(sp.id)
        } else {
          steppingInEcto = true
        }
      }
    }
    if (_cleanseIds.length > 0) {
      for (let i = 0; i < _cleanseIds.length; i++) {
        cleanseSpill(_cleanseIds[i], true)
      }
      steppingInEcto = false
    }

    // --- Player Movement ---
    const body = bodyRef.current
    const visual = playerVisualRef.current
    if (body && visual && isBodyAlive(body)) {
      _moveDir.set(0, 0, 0)
      if (input?.actions) {
        if (input.actions.left) _moveDir.x -= 1
        if (input.actions.right) _moveDir.x += 1
        if (input.actions.up) _moveDir.z -= 1
        if (input.actions.down) _moveDir.z += 1
      }
      if (t.stickActive) {
        const shaped = shapeStick(
          t.stickX,
          t.stickY,
          getConfig('touchDeadZone'),
          getConfig('touchSteerExpo'),
        )
        _moveDir.x += shaped.x
        _moveDir.z += shaped.y
      }

      const lenSq = _moveDir.lengthSq()
      if (lenSq > 1) _moveDir.normalize()
      const isMoving = lenSq > 0.0025

      if (isMoving) {
        s.stepTimer -= dt * (s.dashTimer > 0 ? 1.8 : 1.0)
        if (s.stepTimer <= 0) {
          s.stepTimer = 0.32
          gameAudio.playFootstepSoft(steppingInEcto)
        }
      } else {
        s.stepTimer = 0.08
      }

      if (s.dashTimer > 0 || (s.feverActive && isMoving)) {
        s.dashTrailTimer -= dt
        if (s.dashTrailTimer <= 0) {
          s.dashTrailTimer = s.dashTimer > 0 ? 0.04 : 0.15
          spawnSparks(
            playerPosRef.current.x,
            0.6,
            playerPosRef.current.z,
            s.feverActive ? '#2dd4bf' : '#c084fc',
            s.dashTimer > 0 ? 3 : 1,
          )
        }
      }

      const upgradeSpeedMult = 1 + upgrades.chandelier * 0.08
      const feverSpeedMult = s.feverActive ? (activeRelic === 'soulSiphon' ? 1.2 : 1.15) : 1.0
      const ectoSlowMult = steppingInEcto && s.dashTimer <= 0 ? 0.62 : 1.0
      const dashMult = s.dashTimer > 0 ? getConfig('dashSpeedMultiplier') : 1.0
      const targetSpeed =
        getConfig('playerSpeed') * upgradeSpeedMult * feverSpeedMult * ectoSlowMult * dashMult

      const targetVx = isMoving ? _moveDir.x * targetSpeed : 0
      const targetVz = isMoving ? _moveDir.z * targetSpeed : 0
      const rate = isMoving ? getConfig('steerRate') : getConfig('steerReturnRate')
      velRef.current.x = approach(velRef.current.x, targetVx, rate, dt)
      velRef.current.z = approach(velRef.current.z, targetVz, rate, dt)

      const curVel = body.linvel()
      body.setLinvel(toVec3({ x: velRef.current.x, y: curVel.y, z: velRef.current.z }), true)

      const pos = body.translation()
      playerPosRef.current.set(pos.x, pos.y, pos.z)

      // Post-step swept segment check so ultra-fast dashes never tunnel past an Ectoplasm puddle!
      if (canDashCleanse && spillsRef.current.length > 0) {
        const midX = (prevPlayerX + pos.x) * 0.5
        const midZ = (prevPlayerZ + pos.z) * 0.5
        _sweptIds.length = 0
        for (let i = 0; i < spillsRef.current.length; i++) {
          const sp = spillsRef.current[i]
          const dEnd = Math.hypot(sp.x - pos.x, sp.z - pos.z)
          const dMid = Math.hypot(sp.x - midX, sp.z - midZ)
          if (Math.min(dEnd, dMid) <= sp.radius + 0.95) {
            _sweptIds.push(sp.id)
          }
        }
        for (let i = 0; i < _sweptIds.length; i++) {
          cleanseSpill(_sweptIds[i], true)
        }
      }

      if (isMoving) {
        const targetRotY = Math.atan2(_moveDir.x, _moveDir.z) + Math.PI
        const turn =
          THREE.MathUtils.euclideanModulo(
            targetRotY - playerRotRef.current + Math.PI,
            Math.PI * 2,
          ) - Math.PI
        const maxTurn = 11 * dt
        playerRotRef.current += THREE.MathUtils.clamp(turn, -maxTurn, maxTurn)
      }
      visual.rotation.y = playerRotRef.current

      const nextAnim: 'idle' | 'walk' | 'run' = !isMoving
        ? 'idle'
        : s.dashTimer > 0 || upgrades.chandelier > 0 || s.feverActive
          ? 'run'
          : 'walk'
      if (nextAnim !== prevAnimRef.current) {
        prevAnimRef.current = nextAnim
        setPlayerAnim(nextAnim)
      }
      const dashingNow = s.dashTimer > 0
      if (dashingNow !== prevDashingRef.current) {
        prevDashingRef.current = dashingNow
        setIsDashingState(dashingNow)
      }
    }

    if (steppingInEcto !== prevInEctoRef.current) {
      prevInEctoRef.current = steppingInEcto
      setInEctoState(steppingInEcto)
      if (steppingInEcto) {
        haptics.trigger('ectoSquelch')
      }
    }

    // --- Collect Starfall Dew Bonus Moon-Crystal Motes on contact ---
    if (bonusMotesRef.current.length > 0) {
      let collectedAny = false
      const pXNow = playerPosRef.current.x
      const pZNow = playerPosRef.current.z
      const remaining: BonusShardMote[] = []
      for (const m of bonusMotesRef.current) {
        m.age += dt
        if (Math.hypot(m.x - pXNow, m.z - pZNow) <= 1.1) {
          collectedAny = true
          s.shardsEarned += m.value
          const pts = 75 * (s.witchingTriggered ? 2 : 1)
          setGameState((prev) => ({ ...prev, score: prev.score + pts }))
          gameAudio.playCoinPickup()
          haptics.trigger('keepsakePickup')
          spawnSparks(m.x, 0.85, m.z, '#fde047', 16)
          spawnPopup(m.x, 1.4, m.z, `${formatSignedNumber(m.value)} Shards`, 'gold')
        } else if (m.age < 15) {
          remaining.push(m)
        } else {
          collectedAny = true
        }
      }
      if (collectedAny) {
        bonusMotesRef.current = remaining
        setBonusMotes(remaining)
      }
    }

    // --- Live Context-Target Preview (mirrors triggerContextAction radii & priority 1:1) ---
    const px = playerPosRef.current.x
    const pz = playerPosRef.current.z
    const reachScale = assistOnRef.current ? 1.16 : t.usingTouch ? 1.06 : 1.0
    const baseReach = getConfig('interactRadius') * 0.8 * reachScale
    const chairReach = baseReach + 0.15
    const alcoveReach = baseReach + 0.2
    const blessReach = baseReach - 0.15
    const ghostReach = baseReach + 0.15
    const altarReach = baseReach + 0.05

    let ctxLabel = 'Act'
    let ctxTone: HudTelemetry['contextActionTone'] = 'idle'
    let ctxPrompt = ''
    let teaHighlight: TeaType | null = null
    let hearthHighlight = false
    let spillHighlight = -1

    // Closest altar within reach (for manual click & priority tie-breaking)
    let closestAltar: TeaType | null = null
    let closestAltarDist = Infinity
    for (const key of TEA_KEYS) {
      const cPos = mapLayout.cauldrons[key].pos
      const d = Math.hypot(cPos[0] - px, cPos[2] - pz)
      if (d <= altarReach && d < closestAltarDist) {
        closestAltarDist = d
        closestAltar = key
      }
    }

    let foundContext = false
    for (let i = 0; i < propsRef.current.length; i++) {
      const p = propsRef.current[i]
      if (!p.haunted) continue
      const tbl = mapLayout.tables[p.tableId]
      const cx = tbl.pos[0] + tbl.chairOffset[0]
      const cz = tbl.pos[2] + tbl.chairOffset[2]
      if (Math.hypot(cx - px, cz - pz) <= chairReach) {
        ctxLabel = 'Calm'
        ctxTone = 'violet'
        ctxPrompt = 'Settle Floating Chair'
        foundContext = true
        break
      }
    }

    if (!foundContext && spillsRef.current.length > 0) {
      for (let i = 0; i < spillsRef.current.length; i++) {
        const sp = spillsRef.current[i]
        if (Math.hypot(sp.x - px, sp.z - pz) <= baseReach * 0.72 + sp.radius * 0.65) {
          spillHighlight = sp.id
          ctxLabel = 'Cleanse'
          ctxTone = 'emerald'
          ctxPrompt = 'Cleanse Ectoplasm (or Dash through)'
          foundContext = true
          break
        }
      }
    }

    if (!foundContext && keepsakeRef.current.active && keepsakeRef.current.revealedTimer > 0) {
      const kp = mapLayout.alcoves[keepsakeRef.current.alcoveIndex]
      if (Math.hypot(kp[0] - px, kp[2] - pz) <= alcoveReach) {
        const km = KEEPSAKE_META[keepsakeRef.current.keepsakeType]
        ctxLabel = 'Take'
        ctxTone = 'gold'
        ctxPrompt = `Take ${km.label}`
        foundContext = true
      }
    }

    // Priority 2.5 preview: Sacred Hearth Blessing Pedestal
    // Highlight ONLY when holding an unblessed offering matching an existing blessed request!
    if (!foundContext) {
      const bPos = mapLayout.blessPos
      const blessDist = Math.hypot(bPos[0] - px, bPos[2] - pz)
      const blessableIdx = findBlessableTrayIndex(trayRef.current, ordersRef.current)
      if (
        blessableIdx >= 0 &&
        blessDist <= blessReach &&
        (!closestAltar || blessDist <= closestAltarDist + 0.15)
      ) {
        const blessItem = trayRef.current[blessableIdx]
        if (blessItem && blessItem.kind === 'tea') {
          hearthHighlight = true
          ctxLabel = 'Bless'
          ctxTone = 'gold'
          ctxPrompt = `Bless ${TEA_META[blessItem.tea].label} at Hearth`
          foundContext = true
        }
      }
    }

    let nearId = -1
    let closestOrder: ActiveGhostOrder | null = null
    let closestOrderDist = Infinity
    let closestMatchOrder: ActiveGhostOrder | null = null
    let closestMatchDist = Infinity
    for (const o of ordersRef.current) {
      if (o.happyTimer > 0 || o.departTimer > 0 || o.spawnAnim < 0.85) continue
      const gp = mapLayout.tables[o.tableId].ghostPos
      const d = Math.hypot(gp[0] - px, gp[2] - pz)
      if (d <= ghostReach) {
        if (d < closestOrderDist) {
          closestOrderDist = d
          closestOrder = o
          nearId = o.tableId
        }
        if (findTrayMatchForOrder(o, trayRef.current).matchIndex >= 0 && d < closestMatchDist) {
          closestMatchDist = d
          closestMatchOrder = o
        }
      }
    }

    // Priority 3 preview: Serve matching Ghost (mirrors triggerContextAction tie-breaker)
    if (
      !foundContext &&
      closestMatchOrder &&
      (!closestAltar || closestMatchDist <= closestAltarDist + 0.35)
    ) {
      nearId = closestMatchOrder.tableId
      ctxLabel = 'Offer'
      ctxTone = 'emerald'
      ctxPrompt = `Offer to ${closestMatchOrder.displayName}`
      foundContext = true
    }

    // Priority 4 preview: Ritual Altar (visually highlighted ONLY when needed!)
    if (!foundContext && closestAltar) {
      const neededMap = computeNeededTeaMap(trayRef.current, ordersRef.current)
      if (neededMap[closestAltar]) {
        teaHighlight = closestAltar
        const tm = TEA_META[closestAltar]
        ctxLabel = tm.shortLabel
        ctxTone = closestAltar === 'amber' ? 'gold' : closestAltar === 'moonmint' ? 'teal' : 'rose'
        ctxPrompt = `${tm.verb} ${tm.label}`
        foundContext = true
      }
    }

    // Priority 5 preview: Keepsake Bell or non-actionable Blessed hint (only when not at an altar)
    if (!foundContext && !closestAltar && closestOrder) {
      const needsBellForOrder =
        closestOrder.orderKind === 'keepsake' &&
        keepsakeRef.current.active &&
        keepsakeRef.current.revealedTimer <= 0 &&
        keepsakeRef.current.forTableId === closestOrder.tableId

      if (needsBellForOrder) {
        ctxLabel = 'Bell'
        ctxTone = 'teal'
        ctxPrompt = `Ring Bell for ${closestOrder.displayName}`
        foundContext = true
      } else if (
        closestOrder.orderKind === 'blessed' &&
        trayRef.current.some(
          (it) => it.kind === 'tea' && it.tea === closestOrder!.teaType && !it.blessed,
        )
      ) {
        ctxLabel = 'Act'
        ctxTone = 'idle'
        ctxPrompt = `Bless ${TEA_META[closestOrder.teaType].shortLabel} at Hearth Pedestal first`
      }
    }

    if (!foundContext && !ctxPrompt && steppingInEcto) {
      ctxPrompt = 'Act or Dash to cleanse Ectoplasm'
    }

    s.contextActionLabel = ctxLabel
    s.contextActionTone = ctxTone
    s.contextPrompt = ctxPrompt

    // Tactile Apple-Taptic detent when locking onto a new actionable target!
    const ctxKey = `${ctxLabel}:${ctxTone}`
    if (ctxKey !== prevCtxKeyRef.current) {
      prevCtxKeyRef.current = ctxKey
      if (ctxTone !== 'idle') {
        gameAudio.playContextDetent(ctxTone === 'emerald' || ctxTone === 'gold')
        haptics.trigger('detent')
      }
    }

    if (nearId !== prevNearbyRef.current) {
      prevNearbyRef.current = nearId
      setNearbyTableId(nearId)
    }
    if (teaHighlight !== prevTeaTargetRef.current) {
      prevTeaTargetRef.current = teaHighlight
      setActiveTeaTarget(teaHighlight)
    }
    if (hearthHighlight !== prevHearthTargetRef.current) {
      prevHearthTargetRef.current = hearthHighlight
      setHearthTargetActive(hearthHighlight)
    }
    if (spillHighlight !== prevTargetedSpillRef.current) {
      prevTargetedSpillRef.current = spillHighlight
      setTargetedSpillId(spillHighlight)
    }

    // --- Context-Smart Act & Spectral Bell Ping ---
    const actTap = (t.taps.act ?? 0) > 0
    if (actTap) t.taps.act = 0
    const actKey = Boolean(input?.actions.act || input?.actions.confirm)
    const mouseTap = !t.usingTouch && Boolean(input?.actions.tap)
    const mouseEdge = mouseTap && !lastMouseTapRef.current
    lastMouseTapRef.current = mouseTap
    const actPressed =
      actTap ||
      (actKey && !lastActKeyRef.current) ||
      (mouseEdge && (ctxTone !== 'idle' || closestAltar !== null))
    lastActKeyRef.current = actKey
    if (actPressed) {
      triggerContextAction()
    }

    if (s.bellCooldown > 0) s.bellCooldown = Math.max(0, s.bellCooldown - dt)
    const pingTap = (t.taps.ping ?? 0) > 0
    if (pingTap) t.taps.ping = 0
    const pingHeld = Boolean(t.held.ping || input?.actions.ping)
    const pingEdge = pingTap || (pingHeld && !lastPingKeyRef.current)
    lastPingKeyRef.current = pingHeld
    if (pingEdge || (pingHeld && s.bellCooldown <= 0)) {
      triggerBellPing()
    }

    if (
      assistOnRef.current &&
      keepsakeRef.current.active &&
      keepsakeRef.current.revealedTimer <= 0
    ) {
      s.assistAutoPingTimer -= dt
      if (s.assistAutoPingTimer <= 0) {
        s.assistAutoPingTimer = 4.5
        triggerBellPing()
      }
    }

    // --- Shift Clock, Mid-Shift Paranormal Surge Event & Midnight Witching Hour ---
    s.timeLeft = Math.max(0, s.timeLeft - dt)
    if (s.surgeTimer > 0) {
      s.surgeTimer = Math.max(0, s.surgeTimer - dt)
      if (s.surgeTimer === 0) s.surgeEvent = ''
    }
    if (!s.surgeTriggered && s.timeLeft <= 39 && s.timeLeft > WITCHING_HOUR_SECONDS + 4) {
      s.surgeTriggered = true
      const surgePool: ('starfall' | 'soulfire' | 'phantomRush' | 'mischief')[] = [
        'starfall',
        'soulfire',
        'phantomRush',
        'mischief',
      ]
      const chosen =
        surgePool[(shiftCfg.shift + moonCycle + Math.floor(Math.random() * 4)) % surgePool.length]
      s.surgeEvent = chosen
      s.surgeTimer = 14
      gameAudio.playPowerupChime()
      haptics.trigger('keepsakeReveal')

      if (chosen === 'starfall') {
        const motes: BonusShardMote[] = mapLayout.openFloorSpots.slice(0, 4).map(([mx, mz]) => ({
          id: s.nextFxId++,
          x: mx,
          z: mz,
          age: 0.05,
          value: 8 + (moonCycle - 1) * 2,
        }))
        bonusMotesRef.current = motes
        setBonusMotes(motes)
        setToast('Starfall Dew · Collect Falling Moon-Crystals', 'gold')
      } else if (chosen === 'soulfire') {
        setToast('Soulfire Surge · Hearth Blessings Restore +12 Harmony', 'gold')
      } else if (chosen === 'phantomRush') {
        setToast('Phantom Rush · +50% Spirit Offering Score', 'teal')
      } else {
        setToast('Poltergeist Mischief · 2× Chair Calm Bonus', 'violet')
      }
    }

    if (!s.witchingTriggered && s.timeLeft <= WITCHING_HOUR_SECONDS) {
      s.witchingTriggered = true
      gameAudio.playMidnightChime()
      haptics.trigger('witchingHour')
      kickCamera(0.26, 0.22)
      setToast('Midnight Strikes · Double Score', 'violet')
      spawnPopup(px, 2.2, pz, 'Midnight · 2×', 'violet')
    }

    if (s.toastTimer > 0) {
      s.toastTimer -= dt
      if (s.toastTimer <= 0) s.toast = ''
    }
    if (s.shakeTimer > 0) {
      s.shakeTimer = Math.max(0, s.shakeTimer - dt)
      if (s.shakeTimer === 0) s.shakeMag = 0
    }

    // FloatingScorePopup animates at 60fps via refs — only trigger React state when an item expires!
    if (popupsRef.current.length > 0) {
      let popupsExpired = false
      for (let i = 0; i < popupsRef.current.length; i++) {
        popupsRef.current[i].life -= dt
        if (popupsRef.current[i].life <= 0) popupsExpired = true
      }
      if (popupsExpired) {
        popupsRef.current = popupsRef.current.filter((p) => p.life > 0)
        setPopups(popupsRef.current)
      }
    }
    if (servedCupsRef.current.length > 0) {
      let cupsExpired = false
      for (let i = 0; i < servedCupsRef.current.length; i++) {
        servedCupsRef.current[i].life -= dt
        if (servedCupsRef.current[i].life <= 0) cupsExpired = true
      }
      if (cupsExpired) {
        servedCupsRef.current = servedCupsRef.current.filter((c) => c.life > 0)
        setServedCups(servedCupsRef.current)
      }
    }
    if (riftsRef.current.length > 0) {
      let riftsExpired = false
      for (let i = 0; i < riftsRef.current.length; i++) {
        riftsRef.current[i].age += dt
        if (riftsRef.current[i].age >= riftsRef.current[i].duration) {
          riftsExpired = true
        }
      }
      if (riftsExpired) {
        riftsRef.current = riftsRef.current.filter((r) => r.age < r.duration)
        setRifts(riftsRef.current)
      }
    }

    // Guest Spawner — close the doors smoothly just before 0:00 so no new patrons arrive at Last Call!
    const activeSeatedCount = ordersRef.current.filter(
      (o) => o.happyTimer <= 0 && o.departTimer <= 0,
    ).length
    if (s.timeLeft > 2.5 && activeSeatedCount < shiftCfg.maxConcurrentGuests) {
      s.spawnTimer -= dt * (s.witchingTriggered ? 1.35 : 1.0)
      if (s.spawnTimer <= 0) {
        spawnGhostOrder()
        s.spawnTimer = shiftCfg.spawnInterval
      }
    }

    const patienceDecayRate = Math.max(0.5, 1 - upgrades.gramophone * 0.1)
    let ordersChanged = false
    let spillsDirty = false
    let propsHauntDirty = false
    let trayDirty = false
    const nextOrders: ActiveGhostOrder[] = []
    for (const o of ordersRef.current) {
      if (o.happyTimer > 0) {
        const nh = o.happyTimer - dt
        if (nh > 0) {
          o.happyTimer = nh
          nextOrders.push(o)
        } else {
          ordersChanged = true
        }
        continue
      }
      if (o.departTimer > 0) {
        const nd = o.departTimer - dt
        if (nd > 0) {
          o.departTimer = nd
          nextOrders.push(o)
        } else {
          ordersChanged = true
        }
        continue
      }

      // Choreographed multi-stage Rift-In (~1.4s) or Doorway Glide-In (~1.6s)
      const wasSeated = o.spawnAnim >= 0.85
      const enterSpeed = o.entranceStyle === 'rift' ? 0.72 : 0.62
      o.spawnAnim = Math.min(1, o.spawnAnim + dt * enterSpeed)
      if (!wasSeated && o.spawnAnim >= 0.85) {
        // Trigger immediate React sync the instant this patron settles so their overhead want NEVER delays or misses!
        ordersChanged = true
      }
      if (o.spawnAnim >= 0.96) {
        o.patience -= dt * patienceDecayRate
      }

      // Character-Driven Behavioral Haunt (Cause & Effect!)
      const patienceFrac = o.patience / Math.max(1, o.maxPatience)
      if (!o.hauntTriggered && o.spawnAnim >= 0.98 && patienceFrac < 0.56) {
        o.hauntTriggered = true
        const tbl = mapLayout.tables[o.tableId]
        const wantsEcto =
          spillsRef.current.length < 2 &&
          (o.archetype === 'sailor' ||
            o.archetype === 'botanist' ||
            (spillsRef.current.length === 0 && Math.random() < 0.3))
        if (wantsEcto) {
          // Pick the closest guaranteed open walkway spot near this ghost (never clips furniture!)
          let bestSpot = mapLayout.openFloorSpots[0] ?? [0, 1.2]
          let bestSpotDist = Infinity
          for (const spot of mapLayout.openFloorSpots) {
            const occupied = spillsRef.current.some(
              (sp) => Math.hypot(sp.x - spot[0], sp.z - spot[1]) < 1.35,
            )
            if (occupied) continue
            const d = Math.hypot(spot[0] - tbl.ghostPos[0], spot[1] - tbl.ghostPos[2])
            if (d < bestSpotDist) {
              bestSpotDist = d
              bestSpot = spot
            }
          }
          const [sx, sz] = bestSpot
          const spill: EctoplasmSpill = {
            id: s.nextFxId++,
            x: sx,
            z: sz,
            radius: 0.88,
            age: 0.05,
          }
          spillsRef.current = [...spillsRef.current, spill]
          spillsDirty = true
          gameAudio.playEctoSplat()
          haptics.trigger('ectoSquelch')
          spawnSparks(sx, 0.28, sz, '#10b981', 12)
        } else {
          const currentHaunts = propsRef.current.filter((p) => p.haunted).length
          const maxHaunts = shiftCfg.shift >= 4 ? 2 : 1
          const ownChair = propsRef.current[o.tableId]
          if (ownChair && !ownChair.haunted && currentHaunts < maxHaunts) {
            propsRef.current = propsRef.current.map((p) =>
              p.tableId === o.tableId ? { ...p, haunted: true, intensity: 0.2 } : p,
            )
            propsHauntDirty = true
            gameAudio.playHauntAlert()
            haptics.trigger('hauntAlert')
            spawnSparks(
              tbl.pos[0] + tbl.chairOffset[0],
              0.95,
              tbl.pos[2] + tbl.chairOffset[2],
              '#c026d3',
              16,
            )
          }
        }
      }

      if (o.patience <= 0) {
        ordersChanged = true
        s.streak = 0
        s.feverActive = false
        const dmg = assistOnRef.current ? 11 : 16
        s.harmony = Math.max(0, s.harmony - dmg)
        kickCamera(0.32, 0.36)
        gameAudio.playGhostSad()
        haptics.trigger('harmonyHit')
        setToast(`${o.displayName} departed · ${formatSignedNumber(-dmg)} Harmony`, 'rose')
        // Play dramatic 0.85s storm-out into closing shadow rift instead of popping out!
        o.departTimer = 0.85
        const gp = mapLayout.tables[o.tableId].ghostPos
        spawnRift(gp[0], 0, gp[2], 0, '#e11d48', 'depart', 0.9)
        spawnSparks(gp[0], 0.8, gp[2], '#e11d48', 16)
        if (keepsakeRef.current.active && keepsakeRef.current.forTableId === o.tableId) {
          keepsakeRef.current = {
            ...keepsakeRef.current,
            active: false,
            revealedTimer: 0,
          }
        }
        // Release any orphaned keepsake on the Caretaker's tray if no other active patron seeks it!
        if (o.orderKind === 'keepsake') {
          const anotherNeedsIt = ordersRef.current.some(
            (other) =>
              other.id !== o.id &&
              other.happyTimer <= 0 &&
              other.departTimer <= 0 &&
              other.orderKind === 'keepsake' &&
              other.keepsakeType === o.keepsakeType,
          )
          if (
            !anotherNeedsIt &&
            trayRef.current.some((it) => it.kind === 'keepsake' && it.keepsake === o.keepsakeType)
          ) {
            trayRef.current = trayRef.current.filter(
              (it) => !(it.kind === 'keepsake' && it.keepsake === o.keepsakeType),
            )
            trayDirty = true
          }
        }
        nextOrders.push(o)
        continue
      }
      nextOrders.push(o)
    }

    if (keepsakeRef.current.active && keepsakeRef.current.revealedTimer > 0) {
      keepsakeRef.current.revealedTimer = Math.max(0, keepsakeRef.current.revealedTimer - dt)
    }

    ordersRef.current = nextOrders
    s.orderUiSyncTimer += dt
    const kCur = keepsakeRef.current
    const kKey = `${kCur.active}:${kCur.alcoveIndex}:${kCur.keepsakeType}:${kCur.revealedTimer > 0}`
    const keepsakeChanged = kKey !== prevKeepsakeKeyRef.current
    if (
      ordersChanged ||
      spillsDirty ||
      propsHauntDirty ||
      keepsakeChanged ||
      (s.orderUiSyncTimer >= 0.3 && ordersRef.current.length > 0)
    ) {
      s.orderUiSyncTimer = 0
      if (ordersChanged || ordersRef.current.length > 0) {
        setOrders([...ordersRef.current])
      }
      if (spillsDirty) setSpills([...spillsRef.current])
      if (propsHauntDirty) setPropsState([...propsRef.current])
      if (trayDirty) setTray([...trayRef.current])
      if (keepsakeChanged) {
        prevKeepsakeKeyRef.current = kKey
        setKeepsake({ ...kCur })
      }
    }

    // Check remaining waiting patrons for Last Call closing logic
    const waitingPatronsCount = ordersRef.current.filter(
      (o) => o.happyTimer <= 0 && o.departTimer <= 0,
    ).length
    const closingAllServed = s.timeLeft <= 0 && waitingPatronsCount === 0

    // Gentle late-shift / Witching-Hour ambient poltergeist stir (pauses once clock hits 0:00!)
    s.hauntTimer -= dt * dailyProfile.hauntSpeedScale
    const maxHaunts = shiftCfg.shift >= 4 ? 2 : 1
    const currentHaunts = propsRef.current.filter((p) => p.haunted).length
    if (s.timeLeft > 0 && s.hauntTimer <= 0) {
      s.hauntTimer =
        getConfig('hauntIntervalBase') *
        shiftCfg.hauntIntervalScale *
        1.35 *
        (assistOnRef.current ? 1.25 : 1.0)
      if (currentHaunts < maxHaunts && (s.witchingTriggered || shiftCfg.shift >= 2)) {
        const occupiedIds = ordersRef.current
          .filter((o) => o.happyTimer <= 0 && o.spawnAnim >= 0.95)
          .map((o) => o.tableId)
        const preferred = propsRef.current.filter(
          (p) => !p.haunted && occupiedIds.includes(p.tableId),
        )
        const pool = preferred.length > 0 ? preferred : propsRef.current.filter((p) => !p.haunted)
        if (pool.length > 0) {
          const pick = pool[Math.floor(Math.random() * pool.length)]
          propsRef.current = propsRef.current.map((p) =>
            p.tableId === pick.tableId ? { ...p, haunted: true, intensity: 0.2 } : p,
          )
          setPropsState(propsRef.current)
          const tbl = mapLayout.tables[pick.tableId]
          gameAudio.playHauntAlert()
          haptics.trigger('hauntAlert')
          spawnSparks(
            tbl.pos[0] + tbl.chairOffset[0],
            0.95,
            tbl.pos[2] + tbl.chairOffset[2],
            '#c026d3',
            14,
          )
        }
      }
    }

    let propDirty = false
    let activeHauntsCount = 0
    for (const p of propsRef.current) {
      if (p.calmedFlash > 0) {
        p.calmedFlash = Math.max(0, p.calmedFlash - dt)
        if (p.calmedFlash === 0) propDirty = true
      }
      if (p.haunted) {
        if (closingAllServed) {
          // Once every last patron has been served, settle any remaining floating chairs peacefully
          p.haunted = false
          p.intensity = 0
          p.calmedFlash = 0.5
          chairDropRef.current[p.tableId] = 1.0
          propDirty = true
        } else {
          activeHauntsCount++
          p.intensity = Math.min(1, p.intensity + dt * 0.14)
          const wardScale = activeRelic === 'wardAmulet' ? 0.5 : 1.0
          const drain = (assistOnRef.current ? 1.2 : 2.0) * wardScale * dt
          s.harmony = Math.max(0, s.harmony - drain)
        }
      }
    }
    if (propDirty) setPropsState([...propsRef.current])

    // Mochi the Familiar Companion AI (uses live elapsed clock so she keeps patrolling smoothly during Last Call!)
    if (upgrades.spiritCat > 0) {
      if (s.catCooldown > 0) s.catCooldown -= dt
      const hauntedTarget = propsRef.current.find((p) => p.haunted)
      // Orbit smoothly in open floor lanes clear of central counters, bookcases, screens & fountains
      const patrolAngle = clock.getElapsedTime() * 0.55
      let tx = Math.cos(patrolAngle) * 2.05
      let tz =
        mapLayout.shift === 2
          ? 2.2 + Math.sin(patrolAngle) * 0.55
          : mapLayout.shift === 5
            ? 0.45 + Math.sin(patrolAngle) * 2.15
            : 2.85 + Math.sin(patrolAngle) * 0.75
      if (hauntedTarget) {
        const tbl = mapLayout.tables[hauntedTarget.tableId]
        tx = tbl.pos[0] + tbl.chairOffset[0]
        tz = tbl.pos[2] + tbl.chairOffset[2]
      }
      const dx = tx - catPosRef.current.x
      const dz = tz - catPosRef.current.z
      const d = Math.hypot(dx, dz)
      if (d > 0.25) {
        const speed = hauntedTarget
          ? 4.0 + upgrades.spiritCat * 0.55
          : 2.2 + upgrades.spiritCat * 0.15
        catPosRef.current.x += (dx / d) * speed * dt
        catPosRef.current.z += (dz / d) * speed * dt
        catRotRef.current = Math.atan2(dx, dz) + Math.PI
      } else if (hauntedTarget && s.catCooldown <= 0) {
        s.catCooldown = Math.max(0.85, 2.35 - upgrades.spiritCat * 0.28)
        catPounceRef.current = 1.0
        chairDropRef.current[hauntedTarget.tableId] = 1.0
        propsRef.current = propsRef.current.map((p) =>
          p.tableId === hauntedTarget.tableId
            ? { ...p, haunted: false, intensity: 0, calmedFlash: 0.7 }
            : p,
        )
        setPropsState(propsRef.current)
        gameAudio.playChairSnap()
        haptics.trigger('calmProp')
        spawnSparks(tx, 0.85, tz, '#2dd4bf', 18)
        const catShards = 6 + upgrades.spiritCat * 3
        const catPts = Math.round((75 + upgrades.spiritCat * 25) * (s.witchingTriggered ? 2 : 1))
        s.propsCalmed += 1
        s.shardsEarned += catShards
        s.harmony = Math.min(s.maxHarmony, s.harmony + 5)
        setGameState((prev) => ({ ...prev, score: prev.score + catPts }))
        onContractEvent('calm_props')
        spawnPopup(tx, 1.4, tz, `Mochi ${formatSignedNumber(catPts)}`, 'teal')
      }
      // Elevate Mochi gracefully above any furniture/counter/fountain she crosses so she never clips through solid geometry
      const cx = catPosRef.current.x
      const cz = catPosRef.current.z
      let overObstacle = false
      for (const cnt of mapLayout.counters) {
        if (
          Math.abs(cx - cnt.pos[0]) < cnt.size[0] * 0.5 + 0.45 &&
          Math.abs(cz - cnt.pos[2]) < cnt.size[2] * 0.5 + 0.45
        ) {
          overObstacle = true
          break
        }
      }
      if (!overObstacle) {
        for (const div of mapLayout.dividers) {
          if (
            Math.abs(cx - div.pos[0]) < div.size[0] * 0.5 + 0.45 &&
            Math.abs(cz - div.pos[2]) < div.size[2] * 0.5 + 0.45
          ) {
            overObstacle = true
            break
          }
        }
      }
      if (!overObstacle && mapLayout.fountain) {
        if (
          Math.hypot(cx - mapLayout.fountain.pos[0], cz - mapLayout.fountain.pos[2]) <
          mapLayout.fountain.radius + 0.5
        ) {
          overObstacle = true
        }
      }
      if (!overObstacle && mapLayout.movingScreen) {
        if (
          Math.abs(cz - mapLayout.movingScreen.z) < 0.72 &&
          Math.abs(cx) < mapLayout.movingScreen.railSpan * 0.5
        ) {
          overObstacle = true
        }
      }
      if (!overObstacle) {
        for (const tbl of mapLayout.tables) {
          if (Math.hypot(cx - tbl.pos[0], cz - tbl.pos[2]) < 1.15) {
            overObstacle = true
            break
          }
        }
      }
      const targetCatY = overObstacle ? 1.55 : 0.18
      catPosRef.current.y = approach(catPosRef.current.y, targetCatY, 8, dt)
    }

    // Smooth Cozy Haunted Follow Camera + Subtle Dynamic Dash FOV Kick (Duo Outer, iPhone, iPad & Laptop)
    const { pullback, followX, lookX } = computeCameraRig(size.width, size.height)
    const shakeScale = s.shakeTimer > 0 ? s.shakeMag * Math.min(1, s.shakeTimer * 4) : 0
    const shakeX = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale : 0
    const shakeY = shakeScale > 0 ? (Math.random() - 0.5) * shakeScale * 0.65 : 0

    _camDesired.set(
      playerPosRef.current.x * followX + getConfig('cameraX') + shakeX,
      getConfig('cameraY') * pullback + shakeY,
      playerPosRef.current.z * 0.38 + getConfig('cameraZ') * pullback,
    )
    camera.position.lerp(_camDesired, Math.min(1, 5.2 * dt))
    _camLookAt.set(playerPosRef.current.x * lookX, 0.55, playerPosRef.current.z * 0.3 - 0.5)
    camera.lookAt(_camLookAt)

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = s.baseFov + (s.dashTimer > 0 ? 4.2 : 0)
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = approach(camera.fov, targetFov, 14, dt)
        camera.updateProjectionMatrix()
      }
    }

    if (s.harmony <= 0) {
      s.finished = true
      onLaunchCountdown(null)
      haptics.trigger('harmonyHit')
      setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }))
      return
    }

    // Last Call Closing Time: never cut off while patrons remain!
    // Once clock hits 0:00, doors lock and the shift completes only after EVERY remaining patron
    // has been served (and finishes their golden ascension) or departed.
    if (s.timeLeft <= 0) {
      if (ordersRef.current.length > 0) {
        if (!s.lastCall) {
          s.lastCall = true
        }
        if (!s.lastCallAnnounced && waitingPatronsCount > 0) {
          s.lastCallAnnounced = true
          gameAudio.playConfirmSelect()
          haptics.trigger('keepsakeReveal')
          setToast(
            waitingPatronsCount === 1
              ? 'Last Call · Serve the Final Patron'
              : `Last Call · Serve ${formatNumber(waitingPatronsCount)} Remaining Patrons`,
            'gold',
          )
        }
      } else {
        s.finished = true
        onLaunchCountdown(null)
        haptics.trigger('victory')
        const harmonyRatio = s.harmony / Math.max(1, s.maxHarmony)
        const stars =
          s.served >= shiftCfg.targetServes && harmonyRatio >= 0.72
            ? 3
            : s.served >= Math.max(2, shiftCfg.targetServes - 2) && harmonyRatio >= 0.4
              ? 2
              : 1
        const cycleScale = 1 + (moonCycle - 1) * 0.25
        const timeBonus = Math.round(s.harmony * 5 * cycleScale)
        const shardBonus = Math.round((15 + stars * 10) * cycleScale)
        s.shardsEarned += shardBonus
        const xpEarned =
          100 +
          s.served * 25 +
          s.blessedServed * 40 +
          s.duoServed * 40 +
          s.keepsakesReunited * 50 +
          stars * 60 +
          (moonCycle - 1) * 75
        const summary: ShiftSummary = {
          shift: shiftCfg.shift,
          moonCycle,
          shiftName: mapLayout.roomName,
          servedCount: s.served,
          blessedCount: s.blessedServed,
          duoCount: s.duoServed,
          keepsakesReunited: s.keepsakesReunited,
          propsCalmed: s.propsCalmed,
          shardsEarned: s.shardsEarned,
          xpEarned,
          harmonyRemaining: Math.round(s.harmony),
          stars,
          bestStreak: s.bestStreak,
        }
        setGameState((prev) => ({
          ...prev,
          score: prev.score + timeBonus,
          status: shiftCfg.shift >= TOTAL_SHIFTS ? 'VICTORY' : 'LEVEL_COMPLETE',
        }))
        onShiftComplete(summary)
        return
      }
    }

    s.hudSyncTimer += dt
    if (s.hudSyncTimer >= 0.12) {
      s.hudSyncTimer = 0
      if (s.feverActive !== prevFeverRef.current) {
        prevFeverRef.current = s.feverActive
        setFeverState(s.feverActive)
      }
      if (s.witchingTriggered !== prevWitchingRef.current) {
        prevWitchingRef.current = s.witchingTriggered
        setWitchingHourState(s.witchingTriggered)
      }
      const surgeLabel =
        s.surgeTimer > 0
          ? s.surgeEvent === 'starfall'
            ? 'Starfall Dew'
            : s.surgeEvent === 'soulfire'
              ? 'Soulfire Surge'
              : s.surgeEvent === 'phantomRush'
                ? 'Phantom Rush'
                : s.surgeEvent === 'mischief'
                  ? 'Mischief 2×'
                  : ''
          : ''
      const roundedHarmony = Math.round(s.harmony)
      const ceilTime = Math.ceil(s.timeLeft)
      const bellReady = s.bellCooldown <= 0
      const dashReady = s.dashCooldown <= 0
      const kActive = keepsakeRef.current.active
      const kRev = keepsakeRef.current.revealedTimer > 0
      const traySig = trayRef.current
        .map((it) => (it.kind === 'tea' ? `${it.tea}${it.blessed ? 'B' : ''}` : `K:${it.keepsake}`))
        .join(',')
      const hudSig = `${roundedHarmony}|${ceilTime}|${s.served}|${s.streak}|${traySig}|${s.toast}|${s.toastTone}|${bellReady ? 1 : 0}|${dashReady ? 1 : 0}|${activeHauntsCount}|${kActive ? 1 : 0}|${kRev ? 1 : 0}|${s.contextActionLabel}|${s.contextActionTone}|${s.contextPrompt}|${s.witchingTriggered ? 1 : 0}|${s.lastCall ? 1 : 0}|${s.feverActive ? 1 : 0}|${spillsRef.current.length}|${surgeLabel}`
      if (hudSig !== lastHudSigRef.current) {
        lastHudSigRef.current = hudSig
        onHudUpdate({
          harmony: roundedHarmony,
          maxHarmony: s.maxHarmony,
          timeLeft: ceilTime,
          served: s.served,
          targetServes: shiftCfg.targetServes,
          streak: s.streak,
          tray: [...trayRef.current],
          heldItem: trayRef.current[0] ?? { kind: 'none' },
          toast: s.toast,
          toastTone: s.toastTone,
          bellReady,
          dashReady,
          activeHaunts: activeHauntsCount,
          keepsakeActive: kActive,
          keepsakeRevealed: kRev,
          contextActionLabel: s.contextActionLabel,
          contextActionTone: s.contextActionTone,
          contextPrompt: s.contextPrompt,
          witchingHour: s.witchingTriggered,
          lastCall: s.lastCall,
          feverActive: s.feverActive,
          ectoCount: spillsRef.current.length,
          surgeEventName: surgeLabel,
        })
      }
    }
  })

  const showWorldHtml = gameStatus === 'PLAYING' && !isPaused
  const htmlScale = Math.pow(computeCameraRig(size.width, size.height).pullback, 0.84)
  const hearthBlessHint = findBlessableTrayIndex(tray, orders) >= 0
  const rawNeededTeas = computeNeededTeaMap(tray, orders)
  const neededTeas = useMemo(
    () => ({
      amber: rawNeededTeas.amber,
      moonmint: rawNeededTeas.moonmint,
      starberry: rawNeededTeas.starberry,
    }),
    [rawNeededTeas.amber, rawNeededTeas.moonmint, rawNeededTeas.starberry],
  )

  return (
    <group>
      <InnEnvironment
        layout={mapLayout}
        upgrades={upgrades}
        catPosRef={catPosRef}
        catRotRef={catRotRef}
        catPounceRef={catPounceRef}
        altarPulseRef={altarPulseRef}
        activeTeaTarget={activeTeaTarget}
        neededTeas={neededTeas}
        hearthTargetActive={hearthTargetActive}
        hearthBlessHint={hearthBlessHint}
        paused={isPaused || gameStatus !== 'PLAYING'}
        witchingHour={witchingHourState}
      />

      {/* Dramatic 3D Spectral Rifts, Entryway Vortices & Ascension Light Beams */}
      {rifts.map((rift) => (
        <SpectralRiftPortalMesh key={rift.id} rift={rift} />
      ))}

      {propsState.map((prop) => (
        <PoltergeistChair
          key={prop.tableId}
          tableId={prop.tableId}
          tableSlot={mapLayout.tables[prop.tableId]}
          haunted={prop.haunted}
          calmedFlashActive={prop.calmedFlash > 0}
          chairAssets={chairAssets}
          chairDropRef={chairDropRef}
        />
      ))}

      {spills.map((spill) => (
        <EctoplasmSpillMesh key={spill.id} spill={spill} targeted={targetedSpillId === spill.id} />
      ))}

      {/* Collectible Starfall Dew Moon-Crystal Motes */}
      {bonusMotes.map((mote) => (
        <BonusShardMoteMesh key={mote.id} mote={mote} />
      ))}

      {servedCups.map((cup) => (
        <ServedTeaTableProp key={cup.id} cup={cup} tablePos={mapLayout.tables[cup.tableId].pos} />
      ))}

      {orders.map((order) => {
        const isHoldingMatch = findTrayMatchForOrder(order, tray).matchIndex >= 0
        const needsBellPing =
          order.orderKind === 'keepsake' &&
          keepsake.active &&
          keepsake.revealedTimer <= 0 &&
          keepsake.forTableId === order.tableId
        const isChairHaunted = Boolean(propsState[order.tableId]?.haunted)
        const isLeaving = order.happyTimer > 0 || order.departTimer > 0
        const isSeated = order.spawnAnim >= 0.85 && !isLeaving
        const patiencePct = Math.max(
          0,
          Math.min(100, Math.round((order.patience / Math.max(1, order.maxPatience)) * 100)),
        )
        return (
          <GhostGuestMesh
            key={order.id}
            order={order}
            tableSlot={mapLayout.tables[order.tableId]}
            showHtml={showWorldHtml}
            seated={isSeated}
            patiencePct={patiencePct}
            firstDelivered={Boolean(order.firstDelivered)}
            secondDelivered={Boolean(order.secondDelivered)}
            isNearby={nearbyTableId === order.tableId}
            isHoldingMatch={isHoldingMatch}
            needsBellPing={needsBellPing}
            isChairHaunted={isChairHaunted}
            htmlScale={htmlScale}
          />
        )
      })}

      <KeepsakePickupMesh
        keepsake={keepsake}
        alcoves={mapLayout.alcoves}
        showHtml={showWorldHtml}
        htmlScale={htmlScale}
      />

      {popups.map((popup) => (
        <FloatingScorePopup
          key={popup.id}
          popup={popup}
          showHtml={showWorldHtml}
          htmlScale={htmlScale}
        />
      ))}

      <BellSonarWave bellWaveRef={bellWaveRef} />
      <SparkBurstSystem sparksRef={sparksRef} paused={isPaused} />

      {/* Bespoke Victorian Haunted-Inn Caretaker Player Rig */}
      <RigidBody
        ref={bodyRef}
        colliders={false}
        mass={1}
        type="dynamic"
        position={mapLayout.playerSpawn}
        linearDamping={0}
        lockRotations
      >
        <CapsuleCollider args={[0.45, 0.4]} position={[0, 0.85, 0]} friction={0} />
        <group ref={playerVisualRef}>
          <CaretakerFloorAura feverActive={feverState} inEctoplasm={inEctoState} />
          <InnkeeperCharacter
            state={playerAnim}
            isHolding={tray.length > 0}
            isDashing={isDashingState}
            feverActive={feverState}
            actionAnimRef={actionAnimRef}
          />
          <pointLight
            color={feverState ? '#2dd4bf' : '#f5b461'}
            intensity={feverState ? 13 : 10.5}
            distance={11}
            decay={1.7}
            position={[0.32, 1.35, -0.4]}
            castShadow={false}
          />
          <SilverServingTrayVisual tray={tray} />
        </group>
      </RigidBody>
    </group>
  )
}

export interface GameProps {
  gameStatus: GameState['status']
  shiftLevel: number
  setGameState: React.Dispatch<React.SetStateAction<GameState>>
  gameStateRef: MutableRefObject<GameState>
  externalInputRef?: MutableRefObject<InputSnapshot>
  touchRef: MutableRefObject<TouchState>
  isPaused: boolean
  onToggleMenu: () => void
  upgrades: InnUpgrades
  activeRelic: RelicId
  moonCycle: number
  dailyProfile: DailyHauntProfile
  assistOnRef: MutableRefObject<boolean>
  onHudUpdate: (hud: HudTelemetry) => void
  onShiftComplete: (summary: ShiftSummary) => void
  onContractEvent: (kind: ContractKind, archetype?: GhostArchetypeId, streak?: number) => void
  onLaunchCountdown: (label: string | null) => void
}

export const Game = React.memo(function Game({
  gameStatus,
  shiftLevel,
  setGameState,
  gameStateRef,
  externalInputRef,
  touchRef,
  isPaused,
  onToggleMenu,
  upgrades,
  activeRelic,
  moonCycle,
  dailyProfile,
  assistOnRef,
  onHudUpdate,
  onShiftComplete,
  onContractEvent,
  onLaunchCountdown,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useInput(containerRef, { enabled: true, externalInputRef })
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext)
  const [postEnabled, setPostEnabled] = useState(false)
  const isMobileDevice = useMemo(
    () =>
      typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false),
    [],
  )
  const dprRange = useMemo<[number, number]>(
    () => (isMobileDevice ? [1, 1.75] : [1, 2]),
    [isMobileDevice],
  )

  const activeLayout = getMapLayout(shiftLevel || 1)
  const sceneBgColor = useMemo(
    () =>
      new THREE.Color(activeLayout.skyTint || dailyProfile.skyTint || getConfig('backgroundColor')),
    [activeLayout.skyTint, dailyProfile.skyTint],
  )
  const sceneProps = useMemo(() => ({ background: sceneBgColor }), [sceneBgColor])

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', {
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }) ?? undefined)
          : undefined
      const renderer = new THREE.WebGLRenderer({
        ...defaultProps,
        ...(context ? { context } : {}),
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      })
      window.requestAnimationFrame(() => setPostEnabled(true))
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 0.88
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      return renderer
    } catch (err) {
      console.error(err)
      setWebGlAvailable(false)
      // R3F accepts an async gl factory at runtime. A never-settling renderer
      // keeps the failed canvas inert while the WebGL fallback UI renders; the
      // sync factory typings need the unreachable value narrowed explicitly.
      return new Promise<never>(() => {}) as never
    }
  }, [])

  return (
    <div ref={containerRef} className="w-full h-full canvas-wrapper">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows="soft"
            dpr={dprRange}
            camera={INITIAL_CAMERA}
            gl={createGlRenderer}
            scene={sceneProps}
            style={{ width: '100%', height: '100%' }}
          >
            <fog attach="fog" args={[activeLayout.skyTint, 18, 46]} />
            <Suspense fallback={null}>
              <Environment resolution={128} frames={1}>
                {/* Warm candlelight overhead dome so brass, copper & silver gleam cleanly */}
                <Lightformer
                  form="circle"
                  intensity={1.25}
                  color="#f0c890"
                  scale={7}
                  position={[6, 10, 6]}
                />
                {/* Cool silver-blue moonlit side fill for metallic rim definition */}
                <Lightformer
                  form="rect"
                  intensity={1.05}
                  color="#7ba4e8"
                  scale={[12, 6, 1]}
                  position={[-7, 7, -9]}
                />
                {/* Warm hearth bounce reflection ring */}
                <Lightformer
                  form="ring"
                  intensity={0.9}
                  color="#d97706"
                  scale={6}
                  position={[0, 4, -8]}
                />
                {/* Soft plum manor floor bounce */}
                <Lightformer
                  form="rect"
                  intensity={0.55}
                  color="#4e2a7a"
                  scale={[16, 16, 1]}
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[0, -5, 0]}
                />
              </Environment>

              <ambientLight
                color={getConfig('ambientColor')}
                intensity={getConfig('ambientIntensity')}
              />
              <SunLight isMobileDevice={isMobileDevice} />
              <hemisphereLight
                color={getConfig('hemiSkyColor')}
                groundColor={getConfig('hemiGroundColor')}
                intensity={getConfig('hemiIntensity')}
              />

              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate
                paused={isPaused || gameStatus !== 'PLAYING'}
              >
                <Scene
                  gameStatus={gameStatus}
                  shiftLevel={shiftLevel}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  gameStateRef={gameStateRef}
                  isPaused={isPaused}
                  onToggleMenu={onToggleMenu}
                  upgrades={upgrades}
                  activeRelic={activeRelic}
                  moonCycle={moonCycle}
                  dailyProfile={dailyProfile}
                  assistOnRef={assistOnRef}
                  onHudUpdate={onHudUpdate}
                  onShiftComplete={onShiftComplete}
                  onContractEvent={onContractEvent}
                  onLaunchCountdown={onLaunchCountdown}
                />
              </Physics>

              {/* Hardware WebGL2 MSAA + Bloom + Vignette (deferred 1 frame so first paint never stalls) */}
              {postEnabled && (
                <EffectComposer multisampling={isMobileDevice ? 2 : 4} enableNormalPass={false}>
                  <Bloom
                    luminanceThreshold={1.45}
                    luminanceSmoothing={0.85}
                    intensity={0.26}
                    mipmapBlur
                  />
                  <Vignette eskil={false} offset={0.18} darkness={0.48} />
                </EffectComposer>
              )}
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  )
})
