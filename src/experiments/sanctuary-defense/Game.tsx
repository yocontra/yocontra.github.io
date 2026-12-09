import { Environment, Html, Lightformer } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing'
import { Physics } from '@react-three/rapier'
import type { MutableRefObject } from 'react'
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'
import {
  GhostVisual,
  GoldenWispVisual,
  TowerModel,
  TowerPlacementGhost,
  getTowerMuzzleWorldPos,
  type TowerAnimState,
} from './components/GameEntities'
import { getSharedModelAssets } from './components/ModelAssets'
import {
  ArcaneRangeRing,
  MoonDirectionalLight,
  OnboardingBeacon,
  SelectedTileMarker,
  TacticalCameraController,
  getTacticalTextures,
} from './components/TacticalSceneHelpers'
import {
  BuildableGridOverlay,
  CobblePaths,
  GhostGate,
  HauntedHouse,
  MoonlitTerrain,
  YardScenery,
} from './components/WorldProps'
import {
  BONUS_PERKS,
  CENTURY_MILESTONE_ROUND,
  DIFFICULTY_SPECS,
  GHOST_SPECS,
  TOWER_SPECS,
  TOTAL_STORY_LEVELS,
  getConfig,
  getMapForLevel,
  getNextUpgradeSpec,
  getScaledCost,
  getTowerDisplayName,
  getWaveDefForRound,
} from './constants'
import {
  BIOME_PALETTES,
  buildMapTileLayout,
  getHouseDoorRotY,
  getPathElevationAt,
  tileKey,
  worldToTile,
} from './maps'
import {
  MAX_BEAMS,
  MAX_PARTICLES,
  MAX_POOLS,
  MAX_PROJECTILES,
  MAX_RINGS,
  createInitialSimulationState,
  getEffectiveTowerStats,
  getRoundCashMultiplier,
  getWaveScaling,
  type GameProps,
  type SimulationState,
  type SpawnQueueEntry,
} from './game/simulation'
import { type InputSnapshot, useInput } from './input'
import type {
  ComboCallout,
  GhostInstance,
  GhostMetaItem,
  GhostType,
  HouseMapDef,
  PerkId,
  PlacedTower,
  TargetRule,
  TowerBranch,
  TowerType,
} from './types'
import { formatNumber } from './format'
import { haptics } from './haptics'
import { gameAudio } from './audio'
import { isCoarsePointer } from './hooks/useIsMobile'

// Static Canvas configuration (never inline objects on <Canvas>)
const IS_COMPACT_MOBILE_GPU =
  isCoarsePointer() &&
  Math.min(
    window.screen?.width ?? window.innerWidth,
    window.screen?.height ?? window.innerHeight,
  ) <= 560
/** The function form of R3F's `gl` prop (excluding a pre-built renderer). */
type FunctionMember<T> = T extends (...args: infer Args) => infer Result
  ? (...args: Args) => Result
  : never
type CanvasGlFactory = FunctionMember<NonNullable<React.ComponentProps<typeof Canvas>['gl']>>

const CANVAS_DPR: [number, number] = IS_COMPACT_MOBILE_GPU ? [1, 1.5] : [1, 2]
const SHADOW_MAP_SIZE: [number, number] = IS_COMPACT_MOBILE_GPU ? [1024, 1024] : [2048, 2048]
const COMPOSER_MULTISAMPLING = 0
const CANVAS_CAMERA = {
  fov: getConfig('fov'),
  near: 0.5,
  far: 220,
  position: [getConfig('cameraX'), getConfig('cameraY'), getConfig('cameraZ')] as [
    number,
    number,
    number,
  ],
}

// Pre-allocated GC-safe scratch objects for useFrame
const _dummyObj = new THREE.Object3D()
const _tmpColor = new THREE.Color()
const _vecA = new THREE.Vector3()
const _vecB = new THREE.Vector3()
const _upVec = new THREE.Vector3(0, 1, 0)
const _quat = new THREE.Quaternion()

interface SceneInnerProps extends GameProps {
  inputRef: MutableRefObject<InputSnapshot>
  panOffsetRef: MutableRefObject<{ x: number; z: number }>
  zoomRef: MutableRefObject<number>
  dragMovedRef: MutableRefObject<boolean>
  baseFogNear: number
  baseFogFar: number
}

function Scene({
  gameState,
  setGameState,
  inputRef,
  gameStateRef,
  isPaused,
  assistOnRef,
  homeUpgrades,
  dailyTwist,
  difficulty,
  isDailyMode,
  startEndless,
  houseShowcaseMode = false,
  upgradePulseCount = 0,
  onboardingStep,
  quickBuildType,
  onClearQuickBuild,
  gameApiRef,
  onHudUpdate,
  onRequestPerkDraft,
  onGoalProgress,
  centuryCrownUnlocked = false,
  onCenturyReached,
  onDiscoverGhost,
  onDiscoverCombo,
  onStageWin,
  onBonusGems,
  onScreenFlash,
  onRoundBanner,
  onToggleMenu,
  touchRef,
  panOffsetRef,
  zoomRef,
  dragMovedRef,
  baseFogNear,
  baseFogFar,
}: SceneInnerProps) {
  const mapDef: HouseMapDef = useMemo(
    () => getMapForLevel(gameState.level, dailyTwist),
    [gameState.level, dailyTwist],
  )
  const tileLayout = useMemo(() => buildMapTileLayout(mapDef), [mapDef])

  // Dynamically pick the highest-value open grass tile (best path coverage) for Onboarding Step 2!
  const recommendedTile = useMemo(() => {
    const pathCells: { x: number; z: number }[] = []
    tileLayout.tiles.forEach((cell) => {
      if (cell.kind === 'path') pathCells.push({ x: cell.x, z: cell.z })
    })
    let best = tileLayout.openTiles[0] ?? null
    let bestScore = -Infinity
    for (const tile of tileLayout.openTiles) {
      let covered = 0
      for (const pc of pathCells) {
        const d = Math.hypot(tile.x - pc.x, tile.z - pc.z)
        if (d <= 5.5) covered += 1
      }
      // Slight tie-breaker favoring central, clearly visible spots
      const centerBonus = -Math.hypot(tile.x, tile.z) * 0.12
      const score = covered + centerBonus
      if (score > bestScore) {
        bestScore = score
        best = tile
      }
    }
    return best
  }, [tileLayout])

  // Discrete React state (ONLY updated on build/sell/upgrade/spawn/death — NEVER per-frame!)
  const [towers, setTowers] = useState<PlacedTower[]>([])
  const [ghostMetaList, setGhostMetaList] = useState<GhostMetaItem[]>([])
  const [selectedPadId, setSelectedPadId] = useState<string | null>(null)
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null)
  const [activePowerMode, setActivePowerMode] = useState<'none' | 'shock_bell'>('none')
  const [comboCallouts, setComboCallouts] = useState<ComboCallout[]>([])
  const [waveActiveState, setWaveActiveState] = useState(false)
  const [boostActiveVisual, setBoostActiveVisual] = useState(false)
  const [goldenWispVisible, setGoldenWispVisible] = useState(false)

  // Imperative refs for 60fps simulation & pooled 3D visuals
  const ghostGroupRefs = useRef<Map<number, THREE.Group>>(new Map())
  const towerAnimMapRef = useRef<Map<string, TowerAnimState>>(new Map())
  const projGroupRefs = useRef<(THREE.Group | null)[]>([])
  const projCoreMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const projShellMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const projTailMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const particleMeshRef = useRef<THREE.InstancedMesh>(null)
  const beamMeshRefs = useRef<(THREE.Mesh | null)[]>([])
  const ringMeshRefs = useRef<(THREE.Mesh | null)[]>([])
  const poolMeshRefs = useRef<(THREE.Mesh | null)[]>([])
  const goldenWispGroupRef = useRef<THREE.Group>(null)
  const houseHitPulseRef = useRef(0)
  const lastHouseRatioRef = useRef(1)
  const camShakeRef = useRef(0)
  const combatLightRef = useRef<THREE.PointLight>(null)
  const combatFlashRef = useRef({ intensity: 0, x: 0, y: 2, z: 0, color: '#fde047' })
  const shockReticleRef = useRef<THREE.Group>(null)
  const hoverTileGroupRef = useRef<THREE.Group>(null)
  const hoverSquareMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const hoverRangeMeshRef = useRef<THREE.Mesh>(null)

  const diffSpec = DIFFICULTY_SPECS[difficulty]
  const initialMaxHp = Math.max(
    1,
    Math.round(getConfig('startingHouseHealth') * diffSpec.houseHpScale) +
      homeUpgrades.sturdy_roof * 2,
  )
  // Tight tier & multi-lane starting coin allocation so opening placements stay strategic
  const tierStartBonus =
    mapDef.tier === 'beginner'
      ? 0
      : mapDef.tier === 'intermediate'
        ? 35
        : mapDef.tier === 'advanced'
          ? 70
          : 115
  const multiLaneBonus = Math.max(0, mapDef.paths.length - 2) * 20
  const initialCoins =
    getConfig('startingCoins') +
    tierStartBonus +
    multiLaneBonus +
    homeUpgrades.porch_lamps * 20 +
    (assistOnRef.current ? 35 : 0)

  const simRef = useRef<SimulationState>(
    createInitialSimulationState(initialCoins, initialMaxHp, Boolean(startEndless)),
  )

  // Keep latest callbacks in refs for stable useFrame access
  const callbacksRef = useRef({
    onHudUpdate,
    onRequestPerkDraft,
    onGoalProgress,
    onDiscoverGhost,
    onDiscoverCombo,
    onStageWin,
    onBonusGems,
    onCenturyReached,
    centuryCrownUnlocked,
    onScreenFlash,
    onRoundBanner,
    onToggleMenu,
    onClearQuickBuild,
    homeUpgrades,
    quickBuildType,
    selectedPadId,
    selectedTowerId,
    activePowerMode,
  })
  callbacksRef.current = {
    onHudUpdate,
    onRequestPerkDraft,
    onGoalProgress,
    onDiscoverGhost,
    onDiscoverCombo,
    onStageWin,
    onBonusGems,
    onCenturyReached,
    centuryCrownUnlocked,
    onScreenFlash,
    onRoundBanner,
    onToggleMenu,
    onClearQuickBuild,
    homeUpgrades,
    quickBuildType,
    selectedPadId,
    selectedTowerId,
    activePowerMode,
  }

  const getPowerMaxCooldown = useCallback((which: 'shock' | 'boost') => {
    const base =
      which === 'shock' ? getConfig('shockBellCooldown') : getConfig('speedBoostCooldown')
    const perkFactor = simRef.current.perks.includes('fast_recharge') ? 0.7 : 1.0
    const upgradeFactor = 1 - callbacksRef.current.homeUpgrades.lucky_bells * 0.1
    return Math.max(5, Math.round(base * perkFactor * upgradeFactor))
  }, [])

  const pushHudSnapshot = useCallback(() => {
    const s = simRef.current
    const hasMoreWaves = s.isEndless || s.wave < mapDef.waves.length
    const upcomingRoundNum = s.wave + 1
    const previewWave = hasMoreWaves
      ? getWaveDefForRound(mapDef, upcomingRoundNum, dailyTwist)
      : null
    const previewMap = new Map<GhostType, number>()
    if (previewWave) {
      for (const g of previewWave.groups) {
        previewMap.set(g.type, (previewMap.get(g.type) ?? 0) + g.count)
      }
    }
    const nextWavePreview = Array.from(previewMap.entries()).map(([type, count]) => ({
      type,
      count,
    }))
    const selectedTower =
      s.towers.find((t) => t.id === callbacksRef.current.selectedTowerId) ?? null
    const selectedTowerStats = selectedTower
      ? (() => {
          const st = getEffectiveTowerStats(
            selectedTower,
            s.towers,
            s.perks,
            callbacksRef.current.homeUpgrades,
            s.boostActiveTimer > 0,
            assistOnRef.current,
            callbacksRef.current.centuryCrownUnlocked,
          )
          return {
            dmg: Math.round(st.dmg),
            range: Number(st.range.toFixed(1)),
            fireRate: Number(st.fireRate.toFixed(2)),
          }
        })()
      : null

    // Live Boss, Dreadnought & Ghost Ship Health aggregation for cinematic top-center Boss Bar
    let bossHp = 0
    let bossMaxHp = 0
    let bossCount = 0
    let hasKingBoss = false
    let hasDreadnought = false
    for (let i = 0; i < s.ghosts.length; i++) {
      const g = s.ghosts[i]
      if (g.type === 'boss' || g.type === 'dreadnought' || g.type === 'ship') {
        bossHp += Math.max(0, g.hp)
        bossMaxHp += g.maxHp
        bossCount += 1
        if (g.type === 'boss') hasKingBoss = true
        if (g.type === 'dreadnought') hasDreadnought = true
      }
    }
    const bossLabel =
      bossCount > 1
        ? hasKingBoss
          ? `Sovereign Armada (x${bossCount})`
          : hasDreadnought
            ? `Dreadnought Fleet (x${bossCount})`
            : `Ghost Ships (x${bossCount})`
        : hasKingBoss
          ? 'Ghost Boss'
          : hasDreadnought
            ? 'Crimson Dreadnought'
            : 'Ghost Ship'
    const bossIconType: GhostType = hasKingBoss ? 'boss' : hasDreadnought ? 'dreadnought' : 'ship'

    // MVP Tower calculation for Post-Match Breakdown
    let mvp: PlacedTower | null = null
    for (let i = 0; i < s.towers.length; i++) {
      if (!mvp || s.towers[i].pops > mvp.pops) {
        mvp = s.towers[i]
      }
    }

    const canCallWaveEarly =
      hasMoreWaves && (!s.waveActive || (s.spawnQueue.length === 0 && s.ghosts.length <= 4))
    const earlyWaveBonus = s.waveActive ? 25 : s.wave > 0 ? 15 : 0

    callbacksRef.current.onHudUpdate({
      coins: Math.floor(s.coins),
      houseHealth: s.houseHealth,
      maxHouseHealth: s.maxHouseHealth,
      wave: Math.max(1, s.wave),
      totalWaves: mapDef.waves.length,
      isEndless: s.isEndless,
      autoNextWave: s.autoNextWave,
      waveActive: s.waveActive,
      ghostsRemaining: s.ghosts.length + s.spawnQueue.length,
      waveTotalGhosts: Math.max(1, s.lastWaveGhostsTotal),
      bossHud:
        bossCount > 0
          ? {
              hp: Math.ceil(bossHp),
              maxHp: Math.max(1, bossMaxHp),
              count: bossCount,
              label: bossLabel,
              iconType: bossIconType,
            }
          : null,
      selectedTowerStats,
      runStats: {
        ghostsStopped: s.totalGhostsStopped,
        combosTriggered: s.totalCombosTriggered,
        mvpTower:
          mvp && mvp.pops > 0
            ? {
                type: mvp.type,
                name: getTowerDisplayName(mvp.type, mvp.level, mvp.branch),
                pops: mvp.pops,
              }
            : null,
      },
      speedMult: s.speedMult,
      shockCooldown: s.shockCooldown,
      shockMaxCooldown: getPowerMaxCooldown('shock'),
      boostCooldown: s.boostCooldown,
      boostMaxCooldown: getPowerMaxCooldown('boost'),
      boostActiveTimer: s.boostActiveTimer,
      selectedPadId: callbacksRef.current.selectedPadId,
      selectedTower: selectedTower ? { ...selectedTower } : null,
      activePowerMode: callbacksRef.current.activePowerMode,
      nextWavePreview,
      canCallWaveEarly,
      earlyWaveBonus,
      activePerks: [...s.perks],
      waveCountdown: s.waveCountdown,
      comboStreak: s.comboStreak,
      goldenWispActive: s.goldenWisp.active,
      difficulty,
      towerCount: s.towers.length,
      maxTowerLevel: s.towers.reduce((mx, t) => Math.max(mx, t.level), 0),
      powersUsedCount: s.powersUsedCount,
      wavesCleared: s.wavesCleared,
    })
  }, [mapDef, dailyTwist, difficulty, assistOnRef, getPowerMaxCooldown])

  // Pre-initialize particle InstancedMesh matrices & instanceColor once on mount
  useEffect(() => {
    const mesh = particleMeshRef.current
    if (!mesh) return
    _tmpColor.set('#ffffff')
    for (let i = 0; i < MAX_PARTICLES; i++) {
      _dummyObj.position.set(0, -100, 0)
      _dummyObj.scale.setScalar(0.001)
      _dummyObj.updateMatrix()
      mesh.setMatrixAt(i, _dummyObj.matrix)
      mesh.setColorAt(i, _tmpColor)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  const spawnBurstParticles = useCallback(
    (x: number, y: number, z: number, color: string, count = 8, speed = 3.2) => {
      const pool = simRef.current.particles
      let spawned = 0
      for (let i = 0; i < pool.length && spawned < count; i++) {
        const p = pool[i]
        if (!p.active) {
          p.active = true
          p.x = x
          p.y = y
          p.z = z
          const a = Math.random() * Math.PI * 2
          const sp = (0.35 + Math.random() * 0.65) * speed
          p.vx = Math.cos(a) * sp
          p.vy = 1.6 + Math.random() * 2.8
          p.vz = Math.sin(a) * sp
          p.life = 0.35 + Math.random() * 0.35
          p.maxLife = p.life
          p.size = 0.12 + Math.random() * 0.12
          p.color = color
          spawned++
        }
      }
    },
    [],
  )

  /** Spawns a tight directional muzzle cone jet shooting straight out of a tower's barrel/orb/nozzle! */
  const spawnMuzzleParticles = useCallback(
    (
      x: number,
      y: number,
      z: number,
      dirX: number,
      dirY: number,
      dirZ: number,
      color: string,
      count = 5,
      speed = 3.6,
    ) => {
      const pool = simRef.current.particles
      const len = Math.max(0.001, Math.hypot(dirX, dirY, dirZ))
      const nx = dirX / len
      const ny = dirY / len
      const nz = dirZ / len
      let spawned = 0
      for (let i = 0; i < pool.length && spawned < count; i++) {
        const p = pool[i]
        if (!p.active) {
          p.active = true
          p.x = x
          p.y = y
          p.z = z
          const sp = (0.55 + Math.random() * 0.55) * speed
          p.vx = (nx + (Math.random() - 0.5) * 0.45) * sp
          p.vy = (ny + (Math.random() - 0.3) * 0.45) * sp + 0.6
          p.vz = (nz + (Math.random() - 0.5) * 0.45) * sp
          p.life = 0.18 + Math.random() * 0.18
          p.maxLife = p.life
          p.size = 0.1 + Math.random() * 0.08
          p.color = color
          spawned++
        }
      }
    },
    [],
  )

  /** Spawns a dramatic 3-segment jagged forked 3D lightning bolt between two world points! */
  const spawnBeam = useCallback(
    (ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: string) => {
      const pool = simRef.current.beams
      const segs = 3
      let px = ax
      let py = ay
      let pz = az
      for (let sIdx = 1; sIdx <= segs; sIdx++) {
        const frac = sIdx / segs
        const isLast = sIdx === segs
        const jitter = isLast ? 0 : 0.42
        const nx = ax + (bx - ax) * frac + (Math.random() - 0.5) * jitter
        const ny = ay + (by - ay) * frac + (isLast ? 0 : 0.25 + (Math.random() - 0.5) * 0.35)
        const nz = az + (bz - az) * frac + (Math.random() - 0.5) * jitter

        for (let i = 0; i < pool.length; i++) {
          if (!pool[i].active) {
            pool[i].active = true
            pool[i].ax = px
            pool[i].ay = py
            pool[i].az = pz
            pool[i].bx = nx
            pool[i].by = ny
            pool[i].bz = nz
            pool[i].life = 0.2
            pool[i].maxLife = 0.2
            pool[i].color = sIdx === 2 ? '#ffffff' : color
            break
          }
        }
        px = nx
        py = ny
        pz = nz
      }
    },
    [],
  )

  const spawnShockRing = useCallback((x: number, z: number, maxRadius: number, color: string) => {
    const pool = simRef.current.rings
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        pool[i].active = true
        pool[i].x = x
        pool[i].z = z
        pool[i].radius = 0.3
        pool[i].maxRadius = maxRadius
        pool[i].life = 0.42
        pool[i].maxLife = 0.42
        pool[i].color = color
        break
      }
    }
  }, [])

  /** Spawns a lingering bubbling corrosive ectoplasm puddle on the cobblestone path (Plague Alchemist). */
  const spawnAcidPool = useCallback(
    (
      x: number,
      z: number,
      radius: number,
      dps: number,
      duration: number,
      towerId: string,
      branch: TowerBranch,
      towerLevel: number,
      color: string,
    ) => {
      const pools = simRef.current.pools
      let targetIdx = pools.findIndex((pl) => !pl.active)
      if (targetIdx === -1) {
        // Recycle the oldest pool cleanly
        let minLife = Infinity
        for (let i = 0; i < pools.length; i++) {
          if (pools[i].life < minLife) {
            minLife = pools[i].life
            targetIdx = i
          }
        }
      }
      const pl = pools[Math.max(0, targetIdx)]
      pl.active = true
      pl.towerId = towerId
      pl.branch = branch
      pl.towerLevel = towerLevel
      pl.x = x
      pl.z = z
      pl.radius = radius
      pl.dps = dps
      pl.life = duration
      pl.maxLife = duration
      pl.tickTimer = 0.1
      pl.color = color
    },
    [],
  )

  const triggerCombatFlash = useCallback(
    (x: number, y: number, z: number, color: string, intensity = 14, shake = 0) => {
      // Cap dynamic point light radiance so HalfFloat Bloom never overflows into NaN black flashes!
      const safeIntensity = Math.min(18, Math.max(0, intensity * 0.32))
      combatFlashRef.current = { intensity: safeIntensity, x, y, z, color }
      if (shake > 0) {
        camShakeRef.current = Math.min(1.4, Math.max(camShakeRef.current, shake))
      }
    },
    [],
  )

  const handleHouseHit = useCallback(
    (damage: number) => {
      const s = simRef.current
      s.houseHealth = Math.max(0, s.houseHealth - damage)
      lastHouseRatioRef.current = s.houseHealth / s.maxHouseHealth
      houseHitPulseRef.current = 1.0
      triggerCombatFlash(mapDef.housePos[0], 2.5, mapDef.housePos[2], '#f87171', 42, 0.9)
      gameAudio.playHouseAlarm()
      haptics.houseHit()
      callbacksRef.current.onScreenFlash?.('damage')
      spawnBurstParticles(mapDef.housePos[0], 1.8, mapDef.housePos[2], '#f87171', 18, 4.5)
      if (s.houseHealth <= 0) {
        s.stageEnded = true
        const flush = s.pendingScore
        s.pendingScore = 0
        setGameState((prev) => ({ ...prev, score: prev.score + flush, status: 'GAME_OVER' }))
        pushHudSnapshot()
        return true
      }
      return false
    },
    [mapDef.housePos, spawnBurstParticles, setGameState, pushHudSnapshot, triggerCombatFlash],
  )

  const pushCallout = useCallback(
    (text: string, color: string, x: number, y: number, z: number) => {
      const s = simRef.current
      const item: ComboCallout = {
        id: s.nextCalloutId++,
        text,
        color,
        x,
        y,
        z,
        life: 1.05,
      }
      s.callouts = [...s.callouts.slice(-5), item]
      setComboCallouts([...s.callouts])
    },
    [],
  )

  const syncGhostMetaList = useCallback(() => {
    const list = simRef.current.ghosts.map((g) => ({
      id: g.id,
      type: g.type,
      isChilled: g.chillTimer > 0,
      isFrozen: g.freezeTimer > 0,
      isBurning: g.burnTimer > 0,
      isAcid: g.acidTimer > 0,
      isWeak: g.weakTimer > 0,
      isHidden: g.isHidden,
      isArmored: g.isArmored && g.armorIntact,
      isHitFlash: false,
      hpBucket: Math.max(0, Math.min(10, Math.ceil((g.hp / g.maxHp) * 10))),
    }))
    setGhostMetaList(list)
  }, [])

  const spawnGhostEntity = useCallback(
    (
      type: GhostType,
      pathIndex: number,
      overridePos?: { x: number; z: number; waypointIndex: number; progress?: number },
      mods?: { armored?: boolean; cloaked?: boolean; isChildSpawn?: boolean },
    ) => {
      const s = simRef.current
      const spec = GHOST_SPECS[type]
      const path = mapDef.paths[pathIndex % mapDef.paths.length]
      const startX = overridePos ? overridePos.x : path[0][0]
      const startZ = overridePos ? overridePos.z : path[0][1]
      const { waveHpScale, lateSpeedRamp } = getWaveScaling(s.wave, mapDef.tier, difficulty)
      const cashScale = getRoundCashMultiplier(s.wave)
      const twistSpeed = dailyTwist === 'fast_ghosts' ? 1.2 : 1.0
      const twistReward = dailyTwist === 'fast_ghosts' ? 1.2 : 1.0
      const assistSpeed = assistOnRef.current ? 0.85 : 1.0
      const isChildSpawn = Boolean(mods?.isChildSpawn)
      const isArmored = Boolean(mods?.armored) || type === 'wraith_knight'
      const isCloaked =
        (Boolean(mods?.cloaked) || type === 'wraith_knight') &&
        type !== 'ship' &&
        type !== 'dreadnought' &&
        type !== 'boss'
      const armorHpMult = isArmored ? 1.42 : 1.0
      const maxHp = Math.round(spec.hp * waveHpScale * armorHpMult)

      const ghost: GhostInstance = {
        id: s.nextGhostId++,
        type,
        pathIndex: pathIndex % mapDef.paths.length,
        waypointIndex: overridePos ? overridePos.waypointIndex : 1,
        progress: overridePos?.progress ?? 0,
        x: startX,
        y: 0,
        z: startZ,
        yaw: 0,
        hp: maxHp,
        maxHp,
        speed:
          spec.speed *
          getConfig('ghostSpeedScale') *
          diffSpec.ghostSpeedScale *
          twistSpeed *
          assistSpeed *
          lateSpeedRamp,
        // Child spawns from ships/dreadnoughts/porcelain/split drop minimal 1c to prevent cash loops!
        reward: isChildSpawn
          ? 1
          : Math.max(1, Math.round(spec.reward * (isArmored ? 1.15 : 1) * twistReward * cashScale)),
        scoreValue: Math.round(spec.score * (isArmored ? 1.35 : 1) * diffSpec.scoreMult),
        damageToHouse: spec.damage + (isArmored ? 1 : 0),
        chillTimer: 0,
        freezeTimer: 0,
        weakTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        acidTimer: 0,
        acidDps: 0,
        isChildSpawn,
        sneakPhase: Math.random() * Math.PI * 2,
        isHidden: isCloaked,
        isArmored,
        armorIntact: isArmored,
        isCloaked,
        regenDelayTimer: 0,
        hitFlash: 0,
        bossRallyTimer: 0,
        scale: spec.scale,
      }
      s.ghosts.push(ghost)
      if (type === 'boss' || type === 'ship' || type === 'dreadnought') {
        gameAudio.playBossRoar()
        haptics.bossSpawn()
        camShakeRef.current = Math.max(camShakeRef.current, type === 'dreadnought' ? 0.65 : 0.45)
      }
      if (!s.seenGhosts.has(type)) {
        s.seenGhosts.add(type)
        callbacksRef.current.onDiscoverGhost(type)
      }
      syncGhostMetaList()
    },
    [mapDef, dailyTwist, diffSpec, assistOnRef, syncGhostMetaList],
  )

  const damageGhost = useCallback(
    (
      ghost: GhostInstance,
      rawDamage: number,
      opts?: {
        fromFire?: boolean
        fromIce?: boolean
        fromSun?: boolean
        fromAlch?: boolean
        fromShockBell?: boolean
        fromIceBreak?: boolean
        fromCoinFlame?: boolean
        pierceArmor?: boolean
        alchCoated?: boolean
        coinFlameLevel?: number
        sourceColor?: string
        sourceTowerId?: string
      },
    ): boolean => {
      if (ghost.hp <= 0) return false
      const s = simRef.current
      const armorBrokenByStatus = ghost.weakTimer > 0 || ghost.acidTimer > 0

      // 1. EMBER WRAITH: Immune to Fire Cannon unless acid-melted!
      if (ghost.type === 'ember' && opts?.fromFire && !armorBrokenByStatus && !opts?.alchCoated) {
        gameAudio.playHitImpact('fire', true)
        if (ghost.hitFlash <= 0) {
          ghost.hitFlash = 0.18
          pushCallout('FIRE IMMUNE!', '#fb923c', ghost.x, ghost.y + 2.1, ghost.z)
        }
        return false
      }

      // 2. FROST BANSHEE: Immune to Ice Clock unless acid-melted!
      if (ghost.type === 'frost' && opts?.fromIce && !armorBrokenByStatus && !opts?.alchCoated) {
        gameAudio.playHitImpact('ice', true)
        if (ghost.hitFlash <= 0) {
          ghost.hitFlash = 0.18
          pushCallout('ICE IMMUNE!', '#7dd3fc', ghost.x, ghost.y + 2.1, ghost.z)
        }
        return false
      }

      // 3. IRON GHOST: Immune to standard Ice, Spark & un-upgraded Rifle unless cracked by Fire, Sun, Alchemist, Shock Bell, or Armor-Pierce!
      if (
        ghost.type === 'iron' &&
        !armorBrokenByStatus &&
        !opts?.fromFire &&
        !opts?.fromSun &&
        !opts?.fromAlch &&
        !opts?.fromShockBell &&
        !opts?.pierceArmor &&
        !opts?.alchCoated
      ) {
        gameAudio.playHitImpact('fire', true)
        if (ghost.hitFlash <= 0) {
          ghost.hitFlash = 0.18
          pushCallout('IRON! USE LANTERN/ALCH', '#cbd5e1', ghost.x, ghost.y + 2.1, ghost.z)
        }
        return false
      }

      let dmg = rawDamage
      // 4. PHANTOM STEED: Heavy elemental resistance vs Fire & Ice unless acid-melted!
      if (
        ghost.type === 'wraith_knight' &&
        (opts?.fromFire || opts?.fromIce) &&
        !armorBrokenByStatus &&
        !opts?.alchCoated
      ) {
        dmg *= 0.35
        gameAudio.playHitImpact('fire', true)
      }

      // 5. Heavy, Porcelain & Fortified Armored Shell reduction
      const isPorcelainArmored = ghost.type === 'porcelain' && ghost.hp > ghost.maxHp * 0.45
      const armorBlocked =
        (ghost.type === 'heavy' || isPorcelainArmored || ghost.armorIntact) &&
        !armorBrokenByStatus &&
        !opts?.fromSun &&
        !opts?.fromAlch &&
        !opts?.pierceArmor
      if (armorBlocked) {
        dmg *= isPorcelainArmored ? 0.55 : ghost.armorIntact ? 0.68 : 0.7
        gameAudio.playHitImpact('fire', true)
      }
      if (ghost.weakTimer > 0) dmg *= 1.45
      if (ghost.acidTimer > 0) dmg *= 1.25
      ghost.hp -= dmg
      ghost.hitFlash = 0.14
      ghost.regenDelayTimer = 0.95

      // Visibly crack & shatter Fortified Steel Bands once below 50% HP!
      if (ghost.armorIntact && ghost.hp > 0 && ghost.hp <= ghost.maxHp * 0.5) {
        ghost.armorIntact = false
        spawnBurstParticles(ghost.x, ghost.y + 1.1, ghost.z, '#cbd5e1', 12, 4.0)
        gameAudio.playSwordClash()
        pushCallout('ARMOR CRACKED!', '#fde047', ghost.x, ghost.y + 2.2, ghost.z)
      }

      if (ghost.hp <= 0) {
        s.totalGhostsStopped += 1
        if (opts?.sourceTowerId) {
          const srcTower = s.towers.find((t) => t.id === opts.sourceTowerId)
          if (srcTower) srcTower.pops += 1
        }
        const coinMult = opts?.fromCoinFlame
          ? opts.coinFlameLevel && opts.coinFlameLevel >= 5
            ? 1.5
            : opts.coinFlameLevel === 4
              ? 1.4
              : 1.3
          : 1.2
        const burnBonus = ghost.burnTimer > 0 && !ghost.isChildSpawn ? coinMult : 1.0
        const earnedCoins = Math.max(1, Math.round(ghost.reward * burnBonus))
        s.coins += earnedCoins
        // Batch score increments cleanly into 4Hz sync instead of triggering full-App React re-render on every kill!
        s.pendingScore += ghost.scoreValue
        callbacksRef.current.onGoalProgress('stop_ghosts', 1)

        if (ghost.burnTimer > 0) {
          callbacksRef.current.onDiscoverCombo('Coin Burn')
        }

        const isBoss = ghost.type === 'boss'
        const isShip = ghost.type === 'ship'
        const isDread = ghost.type === 'dreadnought'
        const isGiant = isBoss || isShip || isDread
        spawnBurstParticles(
          ghost.x,
          ghost.y + 1.1,
          ghost.z,
          opts?.sourceColor ?? GHOST_SPECS[ghost.type].color,
          isGiant ? 36 : 12,
          isGiant ? 6.2 : 3.4,
        )
        gameAudio.playGhostBanish(isGiant, ghost.type)
        if (isGiant) {
          haptics.bossKill()
          s.hitStopTimer = isDread || isBoss ? 0.06 : 0.045
          const ringColor = isDread ? '#ef4444' : isShip ? '#2dd4bf' : '#fbbf24'
          spawnShockRing(ghost.x, ghost.z, isDread ? 5.2 : 4.2, ringColor)
          triggerCombatFlash(ghost.x, 2.2, ghost.z, ringColor, 56, 1.1)
          callbacksRef.current.onScreenFlash?.('power')
          if (s.isEndless && (isBoss || isDread)) {
            callbacksRef.current.onBonusGems?.(5)
            pushCallout('+5 GEMS!', '#fde047', ghost.x, 2.7, ghost.z)
          }
        } else {
          haptics.pop(s.comboStreak)
        }

        // CRIMSON DREADNOUGHT: Releases 2 Spectral Ghost Ships when cracked open!
        if (isDread) {
          pushCallout('DREADNOUGHT CRACKED! 2 SHIPS!', '#fb7185', ghost.x, ghost.y + 3.1, ghost.z)
          for (let sh = 0; sh < 2; sh++) {
            spawnGhostEntity(
              'ship',
              ghost.pathIndex,
              {
                x: ghost.x + (sh === 0 ? -0.55 : 0.55),
                z: ghost.z + (sh === 0 ? 0.45 : -0.45),
                waypointIndex: ghost.waypointIndex,
                progress: ghost.progress,
              },
              { isChildSpawn: true },
            )
          }
        }

        // GHOST SHIP: Releases 1 Heavy Ghost + 2 Fast Ghosts right at the wreck!
        if (isShip) {
          pushCallout('SHIP SUNK! CREW ESCAPED!', '#2dd4bf', ghost.x, ghost.y + 2.9, ghost.z)
          spawnGhostEntity(
            'heavy',
            ghost.pathIndex,
            {
              x: ghost.x,
              z: ghost.z,
              waypointIndex: ghost.waypointIndex,
              progress: ghost.progress,
            },
            { isChildSpawn: true },
          )
          for (let f = 0; f < 2; f++) {
            const ang = f * Math.PI + 0.5
            spawnGhostEntity(
              'fast',
              ghost.pathIndex,
              {
                x: ghost.x + Math.cos(ang) * 0.6,
                z: ghost.z + Math.sin(ang) * 0.6,
                waypointIndex: ghost.waypointIndex,
                progress: ghost.progress,
              },
              { isChildSpawn: true },
            )
          }
        }

        // PORCELAIN GOLEM: Cracks open into 2 Split Ghosts unless shattered by Ice Break!
        if (ghost.type === 'porcelain' && !opts?.fromIceBreak) {
          pushCallout('SHELL SHATTERED!', '#e7d7c1', ghost.x, ghost.y + 2.3, ghost.z)
          for (let sp = 0; sp < 2; sp++) {
            spawnGhostEntity(
              'split',
              ghost.pathIndex,
              {
                x: ghost.x + (sp === 0 ? -0.42 : 0.42),
                z: ghost.z + (sp === 0 ? 0.3 : -0.3),
                waypointIndex: ghost.waypointIndex,
                progress: ghost.progress,
              },
              { isChildSpawn: true },
            )
          }
        }

        if (isBoss && s.wave >= 20 && !opts?.fromIceBreak) {
          spawnGhostEntity(
            'ship',
            ghost.pathIndex,
            {
              x: ghost.x,
              z: ghost.z,
              waypointIndex: ghost.waypointIndex,
              progress: ghost.progress,
            },
            { isChildSpawn: true },
          )
          for (let wk = 0; wk < 2; wk++) {
            spawnGhostEntity(
              'wraith_knight',
              ghost.pathIndex,
              {
                x: ghost.x + (wk === 0 ? -0.5 : 0.5),
                z: ghost.z + (wk === 0 ? 0.35 : -0.35),
                waypointIndex: ghost.waypointIndex,
                progress: ghost.progress,
              },
              { isChildSpawn: true },
            )
          }
        }

        if (ghost.type === 'split' && !opts?.fromIceBreak) {
          spawnGhostEntity(
            'fast',
            ghost.pathIndex,
            {
              x: ghost.x - 0.35,
              z: ghost.z + 0.25,
              waypointIndex: ghost.waypointIndex,
              progress: ghost.progress,
            },
            { isChildSpawn: true },
          )
          spawnGhostEntity(
            'fast',
            ghost.pathIndex,
            {
              x: ghost.x + 0.35,
              z: ghost.z - 0.25,
              waypointIndex: ghost.waypointIndex,
              progress: ghost.progress,
            },
            { isChildSpawn: true },
          )
        }
        return true
      }
      return false
    },
    [setGameState, spawnBurstParticles, spawnGhostEntity, pushCallout, triggerCombatFlash],
  )

  // Trigger Shock Bell special power at (x, z)
  const castShockBellAt = useCallback(
    (x: number, z: number) => {
      const s = simRef.current
      if (s.shockCooldown > 0) return
      s.shockCooldown = getPowerMaxCooldown('shock')
      s.powersUsedCount += 1
      setActivePowerMode('none')
      gameAudio.playShockBellPower()
      haptics.power()
      s.hitStopTimer = 0.032 // Crisp resonant impact beat on Shock Bell drop
      triggerCombatFlash(x, 2.2, z, '#fde047', 55, 1.0)
      callbacksRef.current.onScreenFlash?.('power')
      spawnShockRing(x, z, 4.4, '#fde047')
      spawnBurstParticles(x, 0.8, z, '#fde047', 28, 5.2)
      pushCallout('SHOCK BELL!', '#fde047', x, 2.2, z)
      callbacksRef.current.onGoalProgress('use_powers', 1)

      let anyKilled = false
      for (let i = s.ghosts.length - 1; i >= 0; i--) {
        const g = s.ghosts[i]
        if (Math.hypot(g.x - x, g.z - z) <= 4.4) {
          if (g.type !== 'ship' && g.type !== 'dreadnought' && g.type !== 'boss') {
            g.freezeTimer = Math.max(g.freezeTimer, 2.4)
          }
          g.chillTimer = Math.max(g.chillTimer, 3.6)
          g.isCloaked = false
          g.isHidden = false
          const isGiant = g.type === 'ship' || g.type === 'dreadnought' || g.type === 'boss'
          const pctChip = Math.round(g.maxHp * (isGiant ? 0.03 : 0.06))
          const killed = damageGhost(g, 60 + Math.min(420, s.wave * 10) + pctChip, {
            fromShockBell: true,
            sourceColor: '#fde047',
          })
          if (killed) {
            s.ghosts.splice(i, 1)
            anyKilled = true
          }
        }
      }
      if (anyKilled || s.ghosts.length > 0) syncGhostMetaList()
      pushHudSnapshot()
    },
    [
      getPowerMaxCooldown,
      spawnShockRing,
      spawnBurstParticles,
      pushCallout,
      damageGhost,
      syncGhostMetaList,
      pushHudSnapshot,
    ],
  )

  // Start / call next round (supports Round 1..Infinity!)
  const sendNextWave = useCallback(() => {
    const s = simRef.current
    if (s.stageEnded) return
    if (!s.isEndless && s.wave >= mapDef.waves.length) return
    if (s.waveActive && !(s.spawnQueue.length === 0 && s.ghosts.length <= 4)) {
      return
    }

    const wasEarly = s.waveActive || (s.wave > 0 && s.waveCountdown > 0.5)
    if (wasEarly) {
      const bonus = s.waveActive ? 25 : 15
      s.coins += bonus
      setGameState((prev) => ({ ...prev, score: prev.score + bonus * 2 }))
      callbacksRef.current.onGoalProgress('early_wave', 1)
      pushCallout(`+${formatNumber(bonus)} EARLY!`, '#4ade80', 0, 2.2, 2)
    }

    const nextRoundNum = s.wave + 1
    const waveDef = getWaveDefForRound(mapDef, nextRoundNum, dailyTwist)
    s.wave = nextRoundNum
    s.waveActive = true
    s.waveCountdown = 0
    setWaveActiveState(true)

    const queue: SpawnQueueEntry[] = []
    for (const grp of waveDef.groups) {
      for (let i = 0; i < grp.count; i++) {
        queue.push({
          type: grp.type,
          delay: i === 0 ? 0.32 : grp.interval,
          pathIndex: grp.pathIndex ?? i % mapDef.paths.length,
          armored: grp.armored,
          cloaked: grp.cloaked,
        })
      }
    }
    s.spawnQueue.push(...queue)
    s.lastWaveGhostsTotal = s.ghosts.length + s.spawnQueue.length
    s.spawnTimer = 0.18
    gameAudio.playWaveHorn()
    haptics.waveStart()

    const hasBoss = queue.some((q) => q.type === 'boss')
    const hasDread = queue.some((q) => q.type === 'dreadnought')
    const hasShip = queue.some((q) => q.type === 'ship')
    const hasSteed = queue.some((q) => q.type === 'wraith_knight')
    const hasPorcelain = queue.some((q) => q.type === 'porcelain')
    const hasEmber = queue.some((q) => q.type === 'ember')
    const hasFrost = queue.some((q) => q.type === 'frost')
    const hasIron = queue.some((q) => q.type === 'iron')
    const hasRegen = queue.some((q) => q.type === 'regen')
    const hasCloaked = queue.some((q) => q.cloaked)
    const hasArmored = queue.some((q) => q.armored)
    callbacksRef.current.onRoundBanner?.({
      title:
        nextRoundNum === CENTURY_MILESTONE_ROUND
          ? 'ROUND 100 — CENTURY RECKONING'
          : nextRoundNum === 6
            ? 'ROUND 6 — THE HAUNTING SURGES'
            : `ROUND ${nextRoundNum}`,
      subtitle:
        nextRoundNum === CENTURY_MILESTONE_ROUND
          ? 'SURVIVE THIS ARMADA TO CLAIM THE ASTRAL CENTURY CROWN!'
          : nextRoundNum === 6
            ? 'GHOSTS GROW STRONGER & FASTER FROM HERE — UPGRADE YOUR DEFENSES!'
            : hasDread && hasBoss
              ? 'DREADNOUGHT & SOVEREIGN ARMADA!'
              : hasDread
                ? 'CRIMSON DREADNOUGHT INCOMING!'
                : hasSteed
                  ? 'PHANTOM STEED CAVALRY — NEED STEALTH SIGHT!'
                  : hasShip && hasBoss
                    ? 'GHOST SHIP & BOSS FLEET!'
                    : hasShip
                      ? 'GHOST SHIP INCOMING!'
                      : hasBoss
                        ? 'GHOST KING APPROACHING!'
                        : hasPorcelain
                          ? 'PORCELAIN GOLEMS — MELT THEIR SHELLS!'
                          : hasEmber && hasFrost
                            ? 'EMBER & FROST IMMUNITY WAVE!'
                            : hasCloaked && hasArmored
                              ? 'CLOAKED & ARMORED ASSAULT!'
                              : hasRegen
                                ? 'HEART GHOSTS REGENERATE — BURST THEM!'
                                : hasIron
                                  ? 'IRON GHOSTS — USE CULVERIN, LANTERN OR ALCH!'
                                  : 'DEFEND YOUR SANCTUARY',
      isBoss: hasBoss || hasDread || hasShip,
      bossType: hasBoss ? 'boss' : hasDread ? 'dreadnought' : hasShip ? 'ship' : undefined,
    })

    pushHudSnapshot()
  }, [mapDef, dailyTwist, setGameState, pushCallout, pushHudSnapshot])

  // Build tower on ANY open buildable grass tile in the yard!
  const buildTower = useCallback(
    (padId: string, type: TowerType): boolean => {
      const s = simRef.current
      const cell = tileLayout.tiles.get(padId)
      if (!cell || cell.kind !== 'open') return false
      if (s.towers.some((t) => t.padId === padId)) return false
      const spec = TOWER_SPECS[type]
      const buildCost = getScaledCost(spec.cost, difficulty)
      if (s.coins < buildCost) {
        gameAudio.playErrorBuzz()
        haptics.error()
        return false
      }

      s.coins -= buildCost
      const newTower: PlacedTower = {
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        padId,
        type,
        level: 1,
        branch: 'none',
        targetRule: 'first',
        position: [cell.x, 0, cell.z],
        totalSpent: buildCost,
        pops: 0,
        cooldown: 0.15,
        recoil: 0,
        aimYaw: 0,
      }
      towerAnimMapRef.current.set(newTower.id, { aimYaw: 0, recoil: 0 })
      s.towers = [...s.towers, newTower]
      setTowers([...s.towers])
      setSelectedPadId(null)
      setSelectedTowerId(newTower.id)
      spawnBurstParticles(cell.x, 0.8, cell.z, spec.color, 16, 3.4)
      triggerCombatFlash(cell.x, 1.6, cell.z, spec.color, 26, 0.22)
      gameAudio.playTowerBuild(type)
      haptics.build()
      pushHudSnapshot()
      return true
    },
    [tileLayout, difficulty, spawnBurstParticles, pushHudSnapshot, triggerCombatFlash],
  )

  // Upgrade tower IMMUTABLY so React.memo re-renders the new 3D model on the EXACT frame you click!
  const upgradeTower = useCallback(
    (towerId: string, branch?: TowerBranch): boolean => {
      const s = simRef.current
      const idx = s.towers.findIndex((t) => t.id === towerId)
      if (idx === -1) return false
      const prevTower = s.towers[idx]
      if (prevTower.level >= 5) return false
      const spec = TOWER_SPECS[prevTower.type]
      let updatedTower: PlacedTower | null = null

      if (prevTower.level === 1) {
        const cost2 = getScaledCost(spec.upgrade2Cost, difficulty)
        if (s.coins < cost2) {
          gameAudio.playErrorBuzz()
          haptics.error()
          return false
        }
        s.coins -= cost2
        updatedTower = {
          ...prevTower,
          level: 2,
          totalSpent: prevTower.totalSpent + cost2,
        }
        gameAudio.playTowerUpgrade(2)
        haptics.upgrade(2)
        triggerCombatFlash(prevTower.position[0], 2.0, prevTower.position[2], spec.color, 34, 0.28)
        spawnBurstParticles(prevTower.position[0], 1.5, prevTower.position[2], spec.color, 20, 4.0)
      } else if (prevTower.level === 2 && branch) {
        const bSpec = spec.branches.find((b) => b.id === branch)
        const cost3 = bSpec ? getScaledCost(bSpec.cost, difficulty) : Infinity
        if (!bSpec || s.coins < cost3) {
          gameAudio.playErrorBuzz()
          haptics.error()
          return false
        }
        s.coins -= cost3
        updatedTower = {
          ...prevTower,
          level: 3,
          branch,
          totalSpent: prevTower.totalSpent + cost3,
        }
        gameAudio.playTowerUpgrade(3)
        haptics.upgrade(3)
        triggerCombatFlash(
          prevTower.position[0],
          2.2,
          prevTower.position[2],
          bSpec.accentColor,
          44,
          0.36,
        )
        spawnBurstParticles(
          prevTower.position[0],
          1.8,
          prevTower.position[2],
          bSpec.accentColor,
          28,
          4.6,
        )
        pushCallout(
          bSpec.name.toUpperCase() + '!',
          bSpec.accentColor,
          prevTower.position[0],
          2.8,
          prevTower.position[2],
        )
        callbacksRef.current.onGoalProgress('upgrade_l3', 1)
      } else if (prevTower.level === 3 || prevTower.level === 4) {
        const nextSpec = getNextUpgradeSpec(prevTower.type, prevTower.level, prevTower.branch)
        const nextCost = nextSpec ? getScaledCost(nextSpec.cost, difficulty) : Infinity
        if (!nextSpec || s.coins < nextCost) {
          gameAudio.playErrorBuzz()
          haptics.error()
          return false
        }
        s.coins -= nextCost
        const nextLvl = (prevTower.level + 1) as 4 | 5
        updatedTower = {
          ...prevTower,
          level: nextLvl,
          totalSpent: prevTower.totalSpent + nextCost,
        }
        gameAudio.playTowerUpgrade(nextLvl)
        haptics.upgrade(nextLvl)
        triggerCombatFlash(
          prevTower.position[0],
          2.4,
          prevTower.position[2],
          nextSpec.accentColor,
          nextLvl === 5 ? 56 : 44,
          nextLvl === 5 ? 0.52 : 0.36,
        )
        spawnBurstParticles(
          prevTower.position[0],
          2.0,
          prevTower.position[2],
          nextSpec.accentColor,
          nextLvl === 5 ? 38 : 26,
          nextLvl === 5 ? 5.2 : 4.4,
        )
        pushCallout(
          `${nextSpec.name.toUpperCase()} LV.${nextLvl}!`,
          nextSpec.accentColor,
          prevTower.position[0],
          3.0,
          prevTower.position[2],
        )
      }

      if (!updatedTower) return false
      const nextList = [...s.towers]
      nextList[idx] = updatedTower
      s.towers = nextList
      setTowers(nextList)
      pushHudSnapshot()
      return true
    },
    [difficulty, spawnBurstParticles, pushCallout, pushHudSnapshot, triggerCombatFlash],
  )

  const sellTower = useCallback(
    (towerId: string) => {
      const s = simRef.current
      const idx = s.towers.findIndex((t) => t.id === towerId)
      if (idx === -1) return
      const tower = s.towers[idx]
      const refund = Math.round(tower.totalSpent * 0.72)
      s.coins += refund
      towerAnimMapRef.current.delete(tower.id)
      s.towers = s.towers.filter((t) => t.id !== towerId)
      setTowers([...s.towers])
      setSelectedTowerId(null)
      spawnBurstParticles(tower.position[0], 0.9, tower.position[2], '#fbbf24', 12, 2.8)
      gameAudio.playTowerSell()
      haptics.sell()
      pushHudSnapshot()
    },
    [spawnBurstParticles, pushHudSnapshot],
  )

  const cycleTargetRule = useCallback(
    (towerId: string) => {
      const s = simRef.current
      const idx = s.towers.findIndex((t) => t.id === towerId)
      if (idx === -1) return
      const order: TargetRule[] = ['first', 'last', 'close', 'strong']
      const curr = s.towers[idx]
      const nextRule = order[(order.indexOf(curr.targetRule) + 1) % order.length]
      const nextList = [...s.towers]
      nextList[idx] = { ...curr, targetRule: nextRule }
      s.towers = nextList
      gameAudio.playCrispClick()
      haptics.tick()
      setTowers(nextList)
      pushHudSnapshot()
    },
    [pushHudSnapshot],
  )

  // Tap Golden Bonus Wisp for an instant +35 Ghost Coin jackpot!
  const catchGoldenWisp = useCallback(() => {
    const s = simRef.current
    if (!s.goldenWisp.active) return
    const wx = s.goldenWisp.x
    const wz = s.goldenWisp.z
    s.goldenWisp.active = false
    setGoldenWispVisible(false)
    const bonus = 22 + Math.min(45, s.wave * 2)
    s.coins += bonus
    setGameState((prev) => ({ ...prev, score: prev.score + 200 }))
    spawnShockRing(wx, wz, 3.4, '#fde047')
    spawnBurstParticles(wx, 1.7, wz, '#fde047', 26, 5.0)
    triggerCombatFlash(wx, 2.2, wz, '#fde047', 46, 0.32)
    gameAudio.playGoldenWispCatch()
    haptics.jackpot()
    callbacksRef.current.onScreenFlash?.('power')
    pushCallout(`+${formatNumber(bonus)} BONUS COINS!`, '#fde047', wx, 2.6, wz)
    pushHudSnapshot()
  }, [
    setGameState,
    spawnShockRing,
    spawnBurstParticles,
    triggerCombatFlash,
    pushCallout,
    pushHudSnapshot,
  ])

  const registerComboStreak = useCallback(() => {
    const s = simRef.current
    s.totalCombosTriggered += 1
    s.comboStreak = Math.min(5, s.comboStreak + 1)
    s.comboStreakTimer = 7.0
    if (s.comboStreak >= 2) {
      const streakCoins = s.comboStreak * 2
      s.coins += streakCoins
      setGameState((prev) => ({ ...prev, score: prev.score + s.comboStreak * 30 }))
    }
  }, [setGameState])

  // Expose imperative API to App.tsx
  useEffect(() => {
    gameApiRef.current = {
      buildTower,
      upgradeTower,
      sellTower,
      cycleTargetRule,
      sendNextWave,
      toggleSpeed: () => {
        const curr = simRef.current.speedMult
        simRef.current.speedMult = curr === 1 ? 2 : curr === 2 ? 3 : 1
        gameAudio.playCrispClick()
        haptics.tick()
        pushHudSnapshot()
      },
      toggleAutoNextWave: () => {
        simRef.current.autoNextWave = !simRef.current.autoNextWave
        simRef.current.waveCountdown = simRef.current.autoNextWave ? 1.5 : 0
        gameAudio.playCrispClick()
        haptics.tick()
        pushHudSnapshot()
      },
      enterEndlessMode: () => {
        const s = simRef.current
        s.isEndless = true
        s.stageEnded = false
        s.waveCountdown = s.autoNextWave ? 2.0 : 0
        pushCallout('ENDLESS FREEPLAY!', '#fde047', 0, 3.0, 0)
        gameAudio.playPowerupChime()
        haptics.upgrade()
        pushHudSnapshot()
      },
      activateShockBellMode: () => {
        if (simRef.current.shockCooldown > 0) {
          gameAudio.playErrorBuzz()
          haptics.error()
          return
        }
        setActivePowerMode((prev) => (prev === 'shock_bell' ? 'none' : 'shock_bell'))
        setSelectedPadId(null)
        setSelectedTowerId(null)
        gameAudio.playCrispClick()
        haptics.tap()
      },
      castSpeedBoost: () => {
        const s = simRef.current
        if (s.boostCooldown > 0) {
          gameAudio.playErrorBuzz()
          haptics.error()
          return
        }
        s.boostCooldown = getPowerMaxCooldown('boost')
        s.boostActiveTimer = 6.0
        s.powersUsedCount += 1
        setBoostActiveVisual(true)
        gameAudio.playSpeedBoostPower()
        haptics.power()
        triggerCombatFlash(0, 4.0, 0, '#fde047', 46, 0.35)
        callbacksRef.current.onScreenFlash?.('power')
        pushCallout('SPEED BOOST!', '#fde047', 0, 2.8, 0)
        callbacksRef.current.onGoalProgress('use_powers', 1)
        pushHudSnapshot()
      },
      applyPerk: (perk: PerkId) => {
        const s = simRef.current
        if (!s.perks.includes(perk)) {
          s.perks.push(perk)
        }
        if (perk === 'house_repair') {
          s.houseHealth = Math.min(s.maxHouseHealth, s.houseHealth + 4)
          lastHouseRatioRef.current = s.houseHealth / s.maxHouseHealth
        }
        if (perk === 'fast_recharge') {
          s.shockCooldown = Math.max(0, s.shockCooldown * 0.7)
          s.boostCooldown = Math.max(0, s.boostCooldown * 0.7)
        }
        gameAudio.playPerkPick()
        haptics.jackpot()
        pushHudSnapshot()
      },
      selectPad: (padId: string | null) => {
        setSelectedTowerId(null)
        setSelectedPadId(padId)
        pushHudSnapshot()
      },
      clearSelection: () => {
        setSelectedPadId(null)
        setSelectedTowerId(null)
        setActivePowerMode('none')
        pushHudSnapshot()
      },
      adjustZoom: (delta: number) => {
        zoomRef.current = THREE.MathUtils.clamp(zoomRef.current + delta, 0.62, 1.32)
      },
    }
  }, [
    gameApiRef,
    buildTower,
    upgradeTower,
    sellTower,
    cycleTargetRule,
    sendNextWave,
    getPowerMaxCooldown,
    pushCallout,
    pushHudSnapshot,
    zoomRef,
  ])

  // Initial HUD sync on mount
  useEffect(() => {
    pushHudSnapshot()
  }, [pushHudSnapshot])

  // Update HUD when selection or power mode changes
  useEffect(() => {
    pushHudSnapshot()
  }, [selectedPadId, selectedTowerId, activePowerMode, pushHudSnapshot])

  // Celebratory golden upgrade shimmer right around the 3D Haunted House whenever a Manor Upgrade is bought!
  const prevUpgradePulseRef = useRef(upgradePulseCount)
  useEffect(() => {
    if (upgradePulseCount > prevUpgradePulseRef.current) {
      prevUpgradePulseRef.current = upgradePulseCount
      const [hx, , hz] = mapDef.housePos
      spawnShockRing(hx, hz, 5.4, '#fde047')
      spawnBurstParticles(hx, 3.2, hz, '#fde047', 28, 4.8)
      triggerCombatFlash(hx, 3.6, hz, '#fde047', 58, 0.25)
    }
  }, [upgradePulseCount, mapDef.housePos, spawnShockRing, spawnBurstParticles, triggerCombatFlash])

  // Live pointer hover feedback snapped cleanly to any yard tile (0 React re-renders!)
  const handleGroundMove = useCallback(
    (pt: { x: number; y: number; z: number }) => {
      const grp = hoverTileGroupRef.current
      if (!grp) return
      // Don't leave phantom hover tiles stuck on touch-only devices (iPhone / iPad)
      if (
        touchRef.current.usingTouch ||
        gameStateRef.current.status !== 'PLAYING' ||
        callbacksRef.current.activePowerMode === 'shock_bell'
      ) {
        grp.visible = false
        return
      }
      const { col, row } = worldToTile(pt.x, pt.z)
      const key = tileKey(col, row)
      const cell = tileLayout.tiles.get(key)
      if (!cell) {
        grp.visible = false
        return
      }
      const occupied = simRef.current.towers.some((t) => t.padId === key)
      const isOpen = cell.kind === 'open' && !occupied
      const qb = callbacksRef.current.quickBuildType

      // Show crisp green/red footprint whenever quick-building OR hovering an open buildable tile
      if (!qb && !isOpen) {
        grp.visible = false
        return
      }

      grp.visible = true
      grp.position.set(cell.x, 0.05, cell.z)
      const canAfford =
        !qb || simRef.current.coins >= getScaledCost(TOWER_SPECS[qb].cost, difficulty)
      const valid = isOpen && canAfford

      if (hoverSquareMatRef.current) {
        hoverSquareMatRef.current.color.set(qb ? (valid ? '#4ade80' : '#f87171') : '#7dd3fc')
        hoverSquareMatRef.current.opacity = qb ? 0.45 : 0.25
      }
      if (hoverRangeMeshRef.current) {
        if (qb && isOpen) {
          const r = TOWER_SPECS[qb].range
          hoverRangeMeshRef.current.visible = true
          hoverRangeMeshRef.current.scale.set(r, r, 1)
          const rMat = hoverRangeMeshRef.current.material as THREE.MeshBasicMaterial
          rMat.color.set(valid ? TOWER_SPECS[qb].color : '#f87171')
        } else {
          hoverRangeMeshRef.current.visible = false
        }
      }
    },
    [tileLayout, difficulty, gameStateRef],
  )

  // Tap ANY open grass tile without a prop on it to select or instantly build!
  const handleGroundClick = useCallback(
    (pt: { x: number; y: number; z: number }) => {
      if (dragMovedRef.current) return
      if (callbacksRef.current.activePowerMode === 'shock_bell') {
        castShockBellAt(pt.x, pt.z)
        return
      }

      const { col, row } = worldToTile(pt.x, pt.z)
      const key = tileKey(col, row)
      const cell = tileLayout.tiles.get(key)
      const existingTower = simRef.current.towers.find((t) => t.padId === key)

      if (existingTower) {
        setSelectedPadId(null)
        setSelectedTowerId((prev) => (prev === existingTower.id ? null : existingTower.id))
        gameAudio.playCrispClick()
        haptics.tap()
        return
      }

      if (cell && cell.kind === 'open') {
        const qb = callbacksRef.current.quickBuildType
        if (qb) {
          const built = buildTower(key, qb)
          // Stay in quick-build if player can still afford another tower, else clear cleanly
          if (built && simRef.current.coins < getScaledCost(TOWER_SPECS[qb].cost, difficulty)) {
            callbacksRef.current.onClearQuickBuild()
          }
          return
        }
        setSelectedTowerId(null)
        setSelectedPadId((prev) => (prev === key ? null : key))
        gameAudio.playCrispClick()
        haptics.tap()
        return
      }

      // Clicked blocked tile or outside grid
      if (callbacksRef.current.quickBuildType) {
        gameAudio.playErrorBuzz()
        haptics.error()
      } else if (callbacksRef.current.selectedPadId || callbacksRef.current.selectedTowerId) {
        setSelectedPadId(null)
        setSelectedTowerId(null)
      }
    },
    [tileLayout, difficulty, castShockBellAt, buildTower, dragMovedRef],
  )

  const lastCancelRef = useRef(false)
  const lastConfirmRef = useRef(false)

  // Main 60fps simulation loop (zero-allocation, no setState per frame!)
  useFrame((state, delta) => {
    const input = inputRef.current
    if (input) {
      const cancelPressed = input.actions.cancel
      if (cancelPressed && !lastCancelRef.current) {
        const currentStatus = gameStateRef.current.status
        if (currentStatus === 'PLAYING' && callbacksRef.current.activePowerMode !== 'none') {
          setActivePowerMode('none')
        } else {
          callbacksRef.current.onToggleMenu()
        }
      }
      lastCancelRef.current = cancelPressed

      const confirmPressed = input.actions.confirm
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null
      const uiControlFocused =
        activeEl instanceof HTMLElement &&
        activeEl.matches('button:not([disabled]), input, select, textarea, [role="button"]')
      if (
        confirmPressed &&
        !lastConfirmRef.current &&
        !uiControlFocused &&
        gameStateRef.current.status === 'PLAYING' &&
        !isPaused
      ) {
        sendNextWave()
      }
      lastConfirmRef.current = confirmPressed
    }

    // Live 3D ground raycast tracking for Shock Bell reticle so aiming feels tactile & exact
    if (shockReticleRef.current && callbacksRef.current.activePowerMode === 'shock_bell') {
      shockReticleRef.current.rotation.z = state.clock.getElapsedTime() * 2.4
      const hitPlane = state.raycaster.ray.origin
      const dir = state.raycaster.ray.direction
      if (Math.abs(dir.y) > 0.001) {
        const t = -hitPlane.y / dir.y
        if (t > 0 && t < 120) {
          const rx = THREE.MathUtils.clamp(hitPlane.x + dir.x * t, -15, 15)
          const rz = THREE.MathUtils.clamp(hitPlane.z + dir.z * t, -11, 11)
          shockReticleRef.current.position.set(rx, 0.22, rz)
        }
      }
    }

    // Smoothly decay dynamic combat flash point light
    if (combatLightRef.current) {
      if (combatFlashRef.current.intensity > 0.05) {
        combatFlashRef.current.intensity = Math.max(
          0,
          combatFlashRef.current.intensity - delta * 36,
        )
        combatLightRef.current.position.set(
          combatFlashRef.current.x,
          combatFlashRef.current.y,
          combatFlashRef.current.z,
        )
        combatLightRef.current.color.set(combatFlashRef.current.color)
        combatLightRef.current.intensity = combatFlashRef.current.intensity
      } else {
        combatLightRef.current.intensity = 0
      }
    }

    // Keep golden manor upgrade burst particles & shock rings animating smoothly during the live House Showcase!
    if (houseShowcaseMode) {
      const sShow = simRef.current
      const showDt = Math.min(delta, 0.06)
      if (particleMeshRef.current) {
        const partPool = sShow.particles
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const pt = partPool[i]
          if (pt.active) {
            pt.life -= showDt
            if (pt.life <= 0) {
              pt.active = false
              _dummyObj.position.set(0, -100, 0)
              _dummyObj.scale.setScalar(0.001)
            } else {
              pt.x += pt.vx * showDt
              pt.y += pt.vy * showDt
              pt.z += pt.vz * showDt
              pt.vy -= 4.2 * showDt
              const k = Math.max(0.01, pt.life / pt.maxLife)
              _dummyObj.position.set(pt.x, Math.max(0.08, pt.y), pt.z)
              _dummyObj.scale.setScalar(Math.max(0.005, pt.size * k * 1.25))
              _tmpColor.set(pt.color)
              particleMeshRef.current.setColorAt(i, _tmpColor)
            }
            _dummyObj.updateMatrix()
            particleMeshRef.current.setMatrixAt(i, _dummyObj.matrix)
          }
        }
        particleMeshRef.current.instanceMatrix.needsUpdate = true
        if (particleMeshRef.current.instanceColor) {
          particleMeshRef.current.instanceColor.needsUpdate = true
        }
      }
      for (let i = 0; i < MAX_RINGS; i++) {
        const r = sShow.rings[i]
        const m = ringMeshRefs.current[i]
        if (!m) continue
        if (r.active) {
          r.life -= showDt
          if (r.life <= 0) {
            r.active = false
            m.visible = false
          } else {
            m.visible = true
            const progress = 1 - r.life / r.maxLife
            const currR = r.maxRadius * (0.28 + progress * 0.82)
            m.position.set(r.x, 0.22, r.z)
            m.rotation.z = progress * 1.45 + i * 0.8
            m.scale.set(currR, currR, 1)
            const mat = m.material as THREE.MeshBasicMaterial
            mat.color.set(r.color)
            mat.opacity = (1 - progress) * 0.92
          }
        } else {
          m.visible = false
        }
      }
    }

    if (gameState.status !== 'PLAYING' || isPaused) return

    const s = simRef.current
    if (s.stageEnded) return

    const rawDt = Math.min(delta, 0.08)
    if (s.hitStopTimer > 0) {
      s.hitStopTimer = Math.max(0, s.hitStopTimer - rawDt)
    }
    const dt = rawDt * s.speedMult * (s.hitStopTimer > 0 ? 0.15 : 1.0)

    // Cooldowns & Combo Streak timer
    if (s.shockCooldown > 0) s.shockCooldown = Math.max(0, s.shockCooldown - rawDt)
    if (s.boostCooldown > 0) s.boostCooldown = Math.max(0, s.boostCooldown - rawDt)
    if (s.boostActiveTimer > 0) {
      s.boostActiveTimer = Math.max(0, s.boostActiveTimer - dt)
      if (s.boostActiveTimer <= 0) setBoostActiveVisual(false)
    }
    if (s.comboStreakTimer > 0) {
      s.comboStreakTimer -= rawDt
      if (s.comboStreakTimer <= 0) {
        s.comboStreak = 0
      }
    }

    // Spawn & weave Interactive Golden Bonus Wisp every 4 waves (Rd 4, 8, 12, 16, 20...)
    if (
      s.waveActive &&
      s.wave >= 4 &&
      s.wave % 4 === 0 &&
      s.goldenWisp.lastSpawnWave !== s.wave &&
      !s.goldenWisp.active &&
      s.spawnQueue.length <= 4
    ) {
      s.goldenWisp.lastSpawnWave = s.wave
      s.goldenWisp.active = true
      const fromLeft = s.wave % 8 === 4
      s.goldenWisp.x = fromLeft ? -15 : 15
      s.goldenWisp.z = (Math.random() - 0.5) * 10
      s.goldenWisp.vx = fromLeft ? 3.1 : -3.1
      s.goldenWisp.phase = Math.random() * Math.PI * 2
      s.goldenWisp.life = 11.5
      setGoldenWispVisible(true)
      pushCallout('GOLDEN WISP! TAP IT!', '#fde047', s.goldenWisp.x * 0.5, 2.8, s.goldenWisp.z)
    }
    if (s.goldenWisp.active) {
      s.goldenWisp.life -= rawDt
      s.goldenWisp.x += s.goldenWisp.vx * rawDt
      s.goldenWisp.z +=
        Math.sin(state.clock.getElapsedTime() * 2.2 + s.goldenWisp.phase) * 2.4 * rawDt
      if (goldenWispGroupRef.current) {
        goldenWispGroupRef.current.position.set(s.goldenWisp.x, 0, s.goldenWisp.z)
      }
      if (s.goldenWisp.life <= 0 || Math.abs(s.goldenWisp.x) > 17) {
        s.goldenWisp.active = false
        setGoldenWispVisible(false)
      }
    }

    // Auto-start next round countdown when Auto-Next is toggled on (works infinitely!)
    if (
      !s.waveActive &&
      s.wave > 0 &&
      (s.isEndless || s.wave < mapDef.waves.length) &&
      s.autoNextWave
    ) {
      s.waveCountdown = s.waveCountdown > 0 ? s.waveCountdown - rawDt : 2.2
      if (s.waveCountdown <= 0.05) {
        sendNextWave()
      }
    }

    // 1. Spawn queued ghosts (preserving Armored & Cloaked modifiers!)
    if (s.spawnQueue.length > 0) {
      s.spawnTimer -= dt
      if (s.spawnTimer <= 0) {
        const next = s.spawnQueue.shift()!
        spawnGhostEntity(next.type, next.pathIndex, undefined, {
          armored: next.armored,
          cloaked: next.cloaked,
        })
        s.spawnTimer = s.spawnQueue[0]?.delay ?? 0.5
      }
    }

    // 2. Move ghosts & apply status effects (structuralDirty = spawn/kill syncs immediately; statusDirty throttled to 10Hz!)
    let structuralDirty = false
    let statusDirty = false
    for (let i = s.ghosts.length - 1; i >= 0; i--) {
      const g = s.ghosts[i]
      const prevChilled = g.chillTimer > 0
      const prevFrozen = g.freezeTimer > 0
      const prevBurn = g.burnTimer > 0
      const prevAcid = g.acidTimer > 0
      const prevHidden = g.isHidden
      const prevArmor = g.armorIntact
      const prevBucket = Math.ceil((g.hp / g.maxHp) * 10)

      if (g.chillTimer > 0) g.chillTimer = Math.max(0, g.chillTimer - dt)
      if (g.freezeTimer > 0) g.freezeTimer = Math.max(0, g.freezeTimer - dt)
      if (g.weakTimer > 0) g.weakTimer = Math.max(0, g.weakTimer - dt)
      if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt)
      if (g.regenDelayTimer > 0) g.regenDelayTimer = Math.max(0, g.regenDelayTimer - dt)

      // HEART GHOST (Regrow): Pauses briefly while under fire, regrows 8.5%/s when left untouched!
      if (g.type === 'regen' && g.freezeTimer <= 0 && g.hp > 0 && g.hp < g.maxHp) {
        const regenRate = g.regenDelayTimer > 0 ? 0.0 : 0.085
        const burnPenalty = g.burnTimer > 0 ? 0.45 : 1.0
        if (regenRate > 0) {
          g.hp = Math.min(g.maxHp, g.hp + g.maxHp * regenRate * burnPenalty * dt)
        }
      }

      // Sneaky Ghost phases in & out and surges +18% faster while hidden unless revealed!
      if (g.type === 'sneaky') {
        g.sneakPhase += dt * 1.25
        g.isHidden = g.chillTimer <= 0 && g.freezeTimer <= 0 && Math.sin(g.sneakPhase) > 0.25
      } else {
        g.isHidden = g.isCloaked
      }

      // Ghost Boss actively rallies & summons escorts every 8.8s (upgraded escorts from Round 15+)!
      if (g.type === 'boss' && g.freezeTimer <= 0) {
        g.bossRallyTimer += dt
        if (g.bossRallyTimer >= 8.8) {
          g.bossRallyTimer = 0
          gameAudio.playBossRoar()
          haptics.bossSpawn()
          spawnShockRing(g.x, g.z, 3.8, '#f43f5e')
          pushCallout('BOSS SUMMON!', '#fb7185', g.x, 2.9, g.z)
          const escortType: GhostType = s.wave >= 15 ? 'sneaky' : 'fast'
          spawnGhostEntity(
            escortType,
            g.pathIndex,
            {
              x: g.x - 0.45,
              z: g.z + 0.32,
              waypointIndex: g.waypointIndex,
              progress: g.progress,
            },
            { isChildSpawn: true, armored: s.wave >= 18 },
          )
          spawnGhostEntity(
            escortType,
            g.pathIndex,
            {
              x: g.x + 0.45,
              z: g.z - 0.32,
              waypointIndex: g.waypointIndex,
              progress: g.progress,
            },
            { isChildSpawn: true, armored: s.wave >= 18 },
          )
          structuralDirty = true
        }
      }

      // Burn DoT (credits sourceTowerId & Cursed Thurible coin bonus accurately!)
      if (g.burnTimer > 0) {
        g.burnTimer = Math.max(0, g.burnTimer - dt)
        const died = damageGhost(g, g.burnDps * dt, {
          fromFire: true,
          fromCoinFlame: g.burnFromCoinFlame,
          coinFlameLevel: g.burnCoinFlameLevel,
          sourceTowerId: g.burnSourceTowerId,
          sourceColor: '#fb923c',
        })
        if (died) {
          s.ghosts.splice(i, 1)
          structuralDirty = true
          continue
        }
      }

      // Corrosive Acid DoT (strips Iron, Ember, Frost & Armor resistances and credits Alchemist pops!)
      if (g.acidTimer > 0) {
        g.acidTimer = Math.max(0, g.acidTimer - dt)
        const died = damageGhost(g, g.acidDps * dt, {
          fromAlch: true,
          sourceTowerId: g.acidSourceTowerId,
          sourceColor: '#34d399',
        })
        if (died) {
          s.ghosts.splice(i, 1)
          structuralDirty = true
          continue
        }
      }

      // Boss aura speeds up nearby ghosts by +20%!
      let bossBoost = 1.0
      if (g.type !== 'boss') {
        for (let j = 0; j < s.ghosts.length; j++) {
          const other = s.ghosts[j]
          if (other.type === 'boss' && Math.hypot(other.x - g.x, other.z - g.z) < 4.8) {
            bossBoost = 1.2
            break
          }
        }
      }

      // Path movement (Dreadnought & Ship resist slows; Frost Banshee is immune to chills!)
      const slowFactor =
        g.type === 'dreadnought'
          ? g.freezeTimer > 0
            ? 0.35
            : g.chillTimer > 0
              ? 0.85
              : 1.0
          : g.type === 'ship'
            ? g.freezeTimer > 0
              ? 0.25
              : g.chillTimer > 0
                ? 0.78
                : 1.0
            : g.type === 'frost' && g.acidTimer <= 0
              ? 1.0
              : g.freezeTimer > 0
                ? 0
                : g.chillTimer > 0
                  ? 0.56
                  : 1.0
      const stealthBurst = g.type === 'sneaky' && g.isHidden ? 1.18 : 1.0
      const moveDist = g.speed * slowFactor * bossBoost * stealthBurst * dt
      const path = mapDef.paths[g.pathIndex]
      const wp = path[g.waypointIndex]

      if (wp) {
        const dx = wp[0] - g.x
        const dz = wp[1] - g.z
        const dist = Math.hypot(dx, dz)
        if (dist <= moveDist + 0.05) {
          g.x = wp[0]
          g.z = wp[1]
          g.waypointIndex += 1
          g.progress += dist
        } else if (dist > 0.0001) {
          g.x += (dx / dist) * moveDist
          g.z += (dz / dist) * moveDist
          g.progress += moveDist
          // Ghosts authored facing -Z -> atan2(dx, dz) + Math.PI
          const targetYaw = Math.atan2(dx, dz) + Math.PI
          const diff =
            THREE.MathUtils.euclideanModulo(targetYaw - g.yaw + Math.PI, Math.PI * 2) - Math.PI
          g.yaw += THREE.MathUtils.clamp(diff, -8 * dt, 8 * dt)
        }
      }

      // Reached Sanctuary!
      if (g.waypointIndex >= path.length) {
        const lost = handleHouseHit(g.damageToHouse)
        s.ghosts.splice(i, 1)
        structuralDirty = true
        if (lost) return
        continue
      }

      // Compute smooth vertical elevation Y when climbing up/over an Overpass Viaduct Bridge!
      const segIdx = Math.max(0, g.waypointIndex - 1)
      g.y = getPathElevationAt(mapDef, g.pathIndex, segIdx, g.x, g.z)

      // Imperative 3D transform + zero-rerender hit-recoil pop!
      const grp = ghostGroupRefs.current.get(g.id)
      if (grp) {
        const isGiant = g.type === 'boss' || g.type === 'ship' || g.type === 'dreadnought'
        const laneStagger = isGiant ? 0 : ((g.id % 5) - 2) * 0.16
        const offX = Math.cos(g.yaw) * laneStagger
        const offZ = -Math.sin(g.yaw) * laneStagger
        const bob = Math.sin(state.clock.getElapsedTime() * 4.2 + g.id) * 0.11
        grp.position.set(g.x + offX, g.y + 0.03 + Math.max(0, bob), g.z + offZ)
        grp.rotation.y = g.yaw
        grp.scale.setScalar(g.hitFlash > 0 ? 1.07 : 1.0)
      }

      const nowBucket = Math.ceil((g.hp / g.maxHp) * 10)
      if (
        prevChilled !== g.chillTimer > 0 ||
        prevFrozen !== g.freezeTimer > 0 ||
        prevBurn !== g.burnTimer > 0 ||
        prevAcid !== g.acidTimer > 0 ||
        prevHidden !== g.isHidden ||
        prevArmor !== g.armorIntact ||
        prevBucket !== nowBucket
      ) {
        statusDirty = true
      }
    }

    // 3. Towers aim and fire
    const strongerIce = s.perks.includes('stronger_ice')
    const hotSparks = s.perks.includes('hot_sparks')

    for (let tIdx = 0; tIdx < s.towers.length; tIdx++) {
      const tower = s.towers[tIdx]
      let anim = towerAnimMapRef.current.get(tower.id)
      if (!anim) {
        anim = { aimYaw: tower.aimYaw, recoil: 0 }
        towerAnimMapRef.current.set(tower.id, anim)
      }
      if (anim.recoil > 0) anim.recoil = Math.max(0, anim.recoil - dt * 5.2)
      if (tower.cooldown > 0) {
        tower.cooldown -= dt
        continue
      }

      const stats = getEffectiveTowerStats(
        tower,
        s.towers,
        s.perks,
        callbacksRef.current.homeUpgrades,
        s.boostActiveTimer > 0,
        assistOnRef.current,
        callbacksRef.current.centuryCrownUnlocked,
      )

      // Check if this tower can detect Cloaked/Sneaky ghosts (Ice Clock, Relic Rifle, OR buffed by Sun Temple!)
      const canSeeCloaked =
        tower.type === 'ice' ||
        tower.branch === 'team_light' ||
        tower.branch === 'heavy_cripple' ||
        s.towers.some(
          (other) =>
            other.branch === 'team_light' &&
            Math.hypot(
              other.position[0] - tower.position[0],
              other.position[2] - tower.position[2],
            ) <= 5.8,
        )

      // Select target according to tower targetRule
      let best: GhostInstance | null = null
      let bestScore = -Infinity
      for (let gIdx = 0; gIdx < s.ghosts.length; gIdx++) {
        const g = s.ghosts[gIdx]
        if (g.isHidden && !canSeeCloaked) continue
        const d = Math.hypot(g.x - tower.position[0], g.z - tower.position[2])
        if (d > stats.range) continue

        const score =
          tower.targetRule === 'first'
            ? g.progress
            : tower.targetRule === 'last'
              ? -g.progress
              : tower.targetRule === 'strong'
                ? g.hp * 10 + g.progress
                : -d
        if (score > bestScore) {
          bestScore = score
          best = g
        }
      }

      if (!best) continue

      tower.cooldown = 1 / stats.fireRate
      anim.recoil = 1.0
      anim.shotCount = (anim.shotCount ?? 0) + 1
      anim.aimYaw = Math.atan2(best.x - tower.position[0], best.z - tower.position[2])
      tower.aimYaw = anim.aimYaw

      // Exact world-space emitter point matching this tower's actual 3D barrel/orb/bell/nozzle!
      const [muzzleX, muzzleY, muzzleZ] = getTowerMuzzleWorldPos(
        tower.position,
        tower.type,
        tower.level,
        tower.branch,
        anim.aimYaw,
        anim.shotCount,
      )
      const aimDirX = best.x - muzzleX
      const aimDirY = best.y + 1.05 - muzzleY
      const aimDirZ = best.z - muzzleZ

      if (tower.type === 'zap') {
        // Instant 3-segment jagged chain lightning emerging from exact Tesla plasma orb or Ray Dome crystal!
        const isShockChain = best.chillTimer > 0 || best.freezeTimer > 0
        const beamColor = isShockChain
          ? '#67e8f9'
          : tower.branch === 'boss_beam'
            ? '#f472b6'
            : '#c084fc'
        spawnMuzzleParticles(
          muzzleX,
          muzzleY,
          muzzleZ,
          aimDirX,
          aimDirY,
          aimDirZ,
          beamColor,
          5,
          3.2,
        )
        if (isShockChain) {
          registerComboStreak()
          gameAudio.playShockChainCombo(s.comboStreak)
          haptics.combo(s.comboStreak)
          triggerCombatFlash(best.x, 1.8, best.z, '#67e8f9', 36, 0.34)
          callbacksRef.current.onScreenFlash?.('combo')
          callbacksRef.current.onGoalProgress('trigger_combos', 1)
          callbacksRef.current.onDiscoverCombo('Shock Chain')
          const streakSuffix = s.comboStreak >= 2 ? ` x${s.comboStreak}` : ''
          pushCallout(`SHOCK CHAIN!${streakSuffix}`, '#c084fc', best.x, 2.3, best.z)
        } else {
          gameAudio.playZapArc(stats.chainCount)
          triggerCombatFlash(best.x, 1.4, best.z, beamColor, 18, 0)
        }
        const maxJumps = stats.chainCount + (isShockChain ? 2 : 0)
        const hitIds = new Set<number>()
        let curr: GhostInstance | null = best
        let prevX = muzzleX
        let prevY = muzzleY
        let prevZ = muzzleZ

        for (let jump = 0; jump < maxJumps && curr; jump++) {
          hitIds.add(curr.id)
          spawnBeam(prevX, prevY, prevZ, curr.x, curr.y + 1.0, curr.z, beamColor)
          prevX = curr.x
          prevY = curr.y + 1.0
          prevZ = curr.z

          let hitDmg = stats.dmg * (jump === 0 ? 1 : 0.78)
          if (isShockChain) hitDmg *= 1.25
          if (
            tower.branch === 'boss_beam' &&
            (curr.type === 'heavy' ||
              curr.type === 'boss' ||
              curr.type === 'ship' ||
              curr.type === 'dreadnought' ||
              curr.type === 'porcelain' ||
              curr.type === 'wraith_knight' ||
              curr.type === 'iron')
          ) {
            hitDmg *= tower.level === 5 ? 3.2 : tower.level === 4 ? 2.4 : 1.8
          }

          const killed = damageGhost(curr, hitDmg, {
            sourceColor: beamColor,
            sourceTowerId: tower.id,
            pierceArmor: tower.branch === 'boss_beam' || stats.alchArmorPierce,
            alchCoated: stats.alchCoated,
          })
          if (killed) {
            const idx = s.ghosts.findIndex((gg) => gg.id === curr!.id)
            if (idx !== -1) s.ghosts.splice(idx, 1)
            structuralDirty = true
          }

          // Find next jump target
          let nextTarget: GhostInstance | null = null
          let nearestDist = 4.2
          for (const cand of s.ghosts) {
            if (hitIds.has(cand.id) || cand.isHidden) continue
            const d = Math.hypot(cand.x - prevX, cand.z - prevZ)
            if (d < nearestDist) {
              nearestDist = d
              nextTarget = cand
            }
          }
          curr = nextTarget
        }
      } else if (tower.type === 'ice') {
        // CHILLING BELFRY: 360° RADIAL FROST TOLL WAVE! (Best placed inside hairpin loops & bends!)
        const tollColor =
          tower.branch === 'deep_freeze'
            ? '#e0f2fe'
            : tower.branch === 'weak_ice'
              ? '#22d3ee'
              : '#38bdf8'
        spawnShockRing(tower.position[0], tower.position[2], stats.range, tollColor)
        spawnShockRing(tower.position[0], tower.position[2], stats.range * 0.55, '#f0f9ff')
        spawnBurstParticles(muzzleX, muzzleY, muzzleZ, tollColor, 12, 3.6)
        gameAudio.playIceChime(tower.level)
        triggerCombatFlash(tower.position[0], 1.8, tower.position[2], tollColor, 26, 0.14)

        const chillDur = (2.9 + tower.level * 0.55) * (strongerIce ? 1.5 : 1.0)
        for (let gIdx = s.ghosts.length - 1; gIdx >= 0; gIdx--) {
          const g = s.ghosts[gIdx]
          if (Math.hypot(g.x - tower.position[0], g.z - tower.position[2]) > stats.range) continue
          if (g.isCloaked) {
            g.isCloaked = false
            g.isHidden = false
            pushCallout('REVEALED!', '#67e8f9', g.x, g.y + 2.0, g.z)
          } else if (g.type === 'sneaky') {
            g.isHidden = false
          }
          if (g.type !== 'frost' || g.acidTimer > 0) {
            g.chillTimer = Math.max(g.chillTimer, chillDur)
            if (
              g.type !== 'ship' &&
              g.type !== 'dreadnought' &&
              tower.branch === 'deep_freeze' &&
              Math.random() < 0.52 + (tower.level - 3) * 0.16
            ) {
              g.freezeTimer = Math.max(g.freezeTimer, 1.45 + (tower.level - 3) * 0.4)
            }
            if (tower.branch === 'weak_ice') {
              g.weakTimer = Math.max(g.weakTimer, 4.4 + (tower.level - 3) * 0.8)
            }
          }
          const killed = damageGhost(g, stats.dmg, {
            fromIce: true,
            pierceArmor: tower.branch === 'weak_ice' || stats.alchArmorPierce,
            alchCoated: stats.alchCoated,
            sourceColor: tollColor,
            sourceTowerId: tower.id,
          })
          if (killed) {
            s.ghosts.splice(gIdx, 1)
            structuralDirty = true
          } else {
            statusDirty = true
          }
        }
      } else if (tower.type === 'sun') {
        // SPIRIT LANTERN SHRINE: 8 / 12 / 16-WAY RADIAL CORNER STARBURST VOLLEY! (Best tucked in 90° bends!)
        const boltCount = tower.branch === 'mega_blast' ? (tower.level >= 5 ? 16 : 12) : 8
        const projColor =
          tower.branch === 'team_light'
            ? '#6ee7b7'
            : tower.branch === 'mega_blast'
              ? '#fbbf24'
              : '#fde047'
        const pPool = s.projectiles
        const spd = 17.5
        const boltRange = stats.range + 1.1
        const baseY = 1.36

        for (let bi = 0; bi < boltCount; bi++) {
          const ang = (bi * Math.PI * 2) / boltCount
          const dx = Math.cos(ang)
          const dz = Math.sin(ang)
          const sx = tower.position[0] + dx * 0.76
          const sz = tower.position[2] + dz * 0.76

          for (let pIdx = 0; pIdx < pPool.length; pIdx++) {
            const p = pPool[pIdx]
            if (!p.active) {
              p.active = true
              p.mode = 'linear'
              p.towerId = tower.id
              p.type = 'sun'
              p.branch = tower.branch
              p.sx = sx
              p.sy = baseY
              p.sz = sz
              p.x = sx
              p.y = baseY
              p.z = sz
              p.vx = dx * spd
              p.vy = -0.35
              p.vz = dz * spd
              p.maxDist = boltRange
              p.traveled = 0
              p.pierceLeft = tower.level >= 4 ? 3 : 2
              p.hitIds.clear()
              p.alchCoated = stats.alchCoated
              p.alchArmorPierce = stats.alchArmorPierce
              p.trailTimer = 0
              p.targetId = -1
              p.speed = spd
              p.damage = stats.dmg
              p.towerLevel = tower.level
              p.splashRadius = tower.branch === 'mega_blast' && tower.level >= 4 ? 1.75 : 0
              p.color = projColor
              p.coreColor = '#ffffff'
              p.size = 0.28 + tower.level * 0.025
              break
            }
          }
        }
        // Exorcist Censer Lv.4+ also emits a pulsing exorcism blast ring!
        if (tower.branch === 'mega_blast' && tower.level >= 4) {
          spawnShockRing(tower.position[0], tower.position[2], stats.range * 0.72, '#fde047')
        }
        spawnBurstParticles(tower.position[0], baseY, tower.position[2], projColor, 8, 3.0)
        gameAudio.playSunCast()
        triggerCombatFlash(tower.position[0], baseY + 0.3, tower.position[2], projColor, 24, 0.12)
      } else if (tower.type === 'fire') {
        // SOUL CULVERIN: STRAIGHT-LINE PIERCING SPECTRAL FLAME LANCES! (Best lined up down straightaways!)
        const pPool = s.projectiles
        const projColor =
          tower.branch === 'coin_flame'
            ? '#facc15'
            : tower.branch === 'big_flame'
              ? '#ef4444'
              : '#fb923c'
        const baseYaw = anim.aimYaw
        const fanOffsets =
          tower.branch === 'coin_flame'
            ? tower.level >= 4
              ? [-0.34, -0.17, 0, 0.17, 0.34]
              : [-0.22, 0, 0.22]
            : [0]
        const pierceCap =
          tower.branch === 'big_flame'
            ? tower.level === 5
              ? 8
              : tower.level === 4
                ? 6
                : 4
            : tower.level >= 2
              ? 4
              : 3
        const spd = 19.5
        const maxDist = stats.range + 2.4

        for (let fi = 0; fi < fanOffsets.length; fi++) {
          const ang = baseYaw + fanOffsets[fi]
          const dx = Math.sin(ang)
          const dz = Math.cos(ang)
          for (let pIdx = 0; pIdx < pPool.length; pIdx++) {
            const p = pPool[pIdx]
            if (!p.active) {
              p.active = true
              p.mode = 'linear'
              p.towerId = tower.id
              p.type = 'fire'
              p.branch = tower.branch
              p.sx = muzzleX
              p.sy = muzzleY
              p.sz = muzzleZ
              p.x = muzzleX
              p.y = muzzleY
              p.z = muzzleZ
              p.vx = dx * spd
              p.vy = -0.18
              p.vz = dz * spd
              p.maxDist = maxDist
              p.traveled = 0
              p.pierceLeft = pierceCap
              p.hitIds.clear()
              p.alchCoated = stats.alchCoated
              p.alchArmorPierce = stats.alchArmorPierce
              p.trailTimer = 0
              p.targetId = -1
              p.speed = spd
              p.damage = fanOffsets.length > 1 ? stats.dmg * 0.72 : stats.dmg
              p.towerLevel = tower.level
              p.splashRadius = stats.splash
              p.color = projColor
              p.coreColor = '#fef9c3'
              p.size = 0.33 + tower.level * 0.032
              break
            }
          }
        }
        spawnMuzzleParticles(
          muzzleX,
          muzzleY,
          muzzleZ,
          aimDirX,
          Math.max(0.3, aimDirY),
          aimDirZ,
          projColor,
          6,
          4.2,
        )
        gameAudio.playFireCast(tower.level)
      } else if (tower.type === 'sniper') {
        // SILVER MARKSMAN: Global backline silver rifle! (Relic Rifle pierces up to 3 lined-up spirits!)
        const tracerColor =
          tower.branch === 'heavy_cripple'
            ? '#fde047'
            : tower.branch === 'rapid_shot'
              ? '#38bdf8'
              : '#e2e8f0'
        spawnBeam(muzzleX, muzzleY, muzzleZ, best.x, best.y + 1.15, best.z, tracerColor)
        spawnMuzzleParticles(
          muzzleX,
          muzzleY,
          muzzleZ,
          aimDirX,
          aimDirY,
          aimDirZ,
          tracerColor,
          6,
          4.4,
        )
        spawnBurstParticles(best.x, best.y + 1.1, best.z, tracerColor, 10, 3.6)
        gameAudio.playSniperCrack(tower.level)
        triggerCombatFlash(
          best.x,
          1.5,
          best.z,
          tracerColor,
          24,
          tower.branch === 'heavy_cripple' ? 0.25 : 0,
        )

        let hitDmg = stats.dmg
        const isBigTarget =
          best.type === 'heavy' ||
          best.type === 'porcelain' ||
          best.type === 'wraith_knight' ||
          best.type === 'ship' ||
          best.type === 'dreadnought' ||
          best.type === 'boss'
        if (tower.branch === 'heavy_cripple') {
          if (isBigTarget) {
            hitDmg *= tower.level === 5 ? 2.9 : tower.level === 4 ? 2.2 : 1.6
          }
          best.freezeTimer = Math.max(
            best.freezeTimer,
            tower.level === 5 ? 1.15 : tower.level === 4 ? 0.85 : 0.55,
          )
          best.weakTimer = Math.max(best.weakTimer, 3.2)
          if (best.isCloaked) {
            best.isCloaked = false
            best.isHidden = false
          }
          if (tower.level >= 4) {
            spawnShockRing(best.x, best.z, 1.7, '#fde047')
          }
        }

        const pierce = tower.branch === 'heavy_cripple' || stats.alchArmorPierce
        if (stats.splash > 0) {
          spawnShockRing(best.x, best.z, stats.splash, '#94a3b8')
          for (let gIdx = s.ghosts.length - 1; gIdx >= 0; gIdx--) {
            const gg = s.ghosts[gIdx]
            if (Math.hypot(gg.x - best.x, gg.z - best.z) <= stats.splash) {
              const dmgShare = gg.id === best.id ? hitDmg : hitDmg * 0.55
              const killed = damageGhost(gg, dmgShare, {
                sourceColor: tracerColor,
                sourceTowerId: tower.id,
                pierceArmor: pierce,
                alchCoated: stats.alchCoated,
              })
              if (killed) {
                s.ghosts.splice(gIdx, 1)
                structuralDirty = true
              }
            }
          }
        } else {
          const killed = damageGhost(best, hitDmg, {
            sourceColor: tracerColor,
            sourceTowerId: tower.id,
            pierceArmor: pierce,
            alchCoated: stats.alchCoated,
          })
          if (killed) {
            const idx = s.ghosts.findIndex((gg) => gg.id === best!.id)
            if (idx !== -1) s.ghosts.splice(idx, 1)
            structuralDirty = true
          }
        }
      } else {
        // PLAGUE ALCHEMIST: High-arcing lobbed ectoplasm flask that shatters into a LINGERING ACID POOL!
        const pPool = s.projectiles
        const flightDist = Math.max(1.2, Math.hypot(best.x - muzzleX, best.z - muzzleZ))
        const spd = 13.0
        const projColor = tower.branch === 'war_brew' ? '#a3e635' : '#34d399'

        for (let pIdx = 0; pIdx < pPool.length; pIdx++) {
          const p = pPool[pIdx]
          if (!p.active) {
            p.active = true
            p.mode = 'arced'
            p.towerId = tower.id
            p.type = 'alch'
            p.branch = tower.branch
            p.sx = muzzleX
            p.sy = muzzleY
            p.sz = muzzleZ
            p.x = muzzleX
            p.y = muzzleY
            p.z = muzzleZ
            p.tx = best.x
            p.ty = best.y + 0.5
            p.tz = best.z
            p.t = 0
            p.duration = Math.max(0.18, flightDist / spd)
            p.arcHeight = 2.2 + flightDist * 0.16
            p.trailTimer = 0
            p.targetId = best.id
            p.speed = spd
            p.damage = stats.dmg
            p.towerLevel = tower.level
            p.splashRadius = stats.splash
            p.color = projColor
            p.coreColor = '#dcfce7'
            p.size = 0.34 + tower.level * 0.025
            break
          }
        }
        spawnMuzzleParticles(
          muzzleX,
          muzzleY,
          muzzleZ,
          aimDirX,
          Math.max(1.8, aimDirY + 2.2),
          aimDirZ,
          projColor,
          5,
          3.2,
        )
        gameAudio.playAlchSplash(tower.level)
      }
    }

    // 4 & 5. Advance BOTH Linear-Piercing Bolts (Soul Culverin / Spirit Lantern) & Arced Lobbed Flasks (Alchemist)!
    const pPool = s.projectiles
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = pPool[i]
      const grp = projGroupRefs.current[i]

      if (!p.active) {
        if (grp && grp.visible) grp.visible = false
        continue
      }

      const prevX = p.x
      const prevY = p.y
      const prevZ = p.z

      if (p.mode === 'linear') {
        const stepX = p.vx * dt
        const stepY = p.vy * dt
        const stepZ = p.vz * dt
        p.x += stepX
        p.y = Math.max(0.75, p.y + stepY)
        p.z += stepZ
        p.traveled += Math.hypot(stepX, stepZ)

        // Collision check against EVERY ghost intersected along this linear trajectory!
        const hitRadius = p.type === 'fire' ? 0.92 : 0.84
        for (let gIdx = s.ghosts.length - 1; gIdx >= 0 && p.pierceLeft > 0; gIdx--) {
          const g = s.ghosts[gIdx]
          if (p.hitIds.has(g.id)) continue
          const extraR =
            g.type === 'dreadnought' || g.type === 'boss'
              ? 0.72
              : g.type === 'ship'
                ? 0.55
                : g.type === 'heavy' || g.type === 'porcelain'
                  ? 0.25
                  : 0
          if (Math.hypot(g.x - p.x, g.z - p.z) <= hitRadius + extraR) {
            p.hitIds.add(g.id)
            p.pierceLeft -= 1

            const isChilled = g.chillTimer > 0 || g.freezeTimer > 0
            const isIceBreak = p.type === 'sun' && isChilled
            if (isIceBreak) {
              registerComboStreak()
              gameAudio.playIceBreakCombo(s.comboStreak)
              haptics.combo(s.comboStreak)
              triggerCombatFlash(g.x, 1.8, g.z, '#67e8f9', 42, 0.36)
              callbacksRef.current.onScreenFlash?.('combo')
              callbacksRef.current.onGoalProgress('trigger_combos', 1)
              callbacksRef.current.onDiscoverCombo('Ice Break')
              const streakSuffix = s.comboStreak >= 2 ? ` x${s.comboStreak}` : ''
              pushCallout(`ICE BREAK!${streakSuffix}`, '#67e8f9', g.x, 2.35, g.z)
            }
            if (p.type === 'sun' && g.type === 'sneaky') {
              g.isHidden = false
            }
            if (p.type === 'fire' && g.type !== 'ember') {
              const burnDps = (8 + p.towerLevel * 6) * (hotSparks ? 2 : 1)
              g.burnTimer = 3.2
              g.burnDps = Math.max(g.burnDps, burnDps)
              g.burnSourceTowerId = p.towerId
              g.burnFromCoinFlame = p.branch === 'coin_flame'
              g.burnCoinFlameLevel = p.towerLevel
              // Hot Sparks perk ignites nearby ghosts around the struck spirit!
              if (hotSparks) {
                for (let hIdx = 0; hIdx < s.ghosts.length; hIdx++) {
                  const ng = s.ghosts[hIdx]
                  if (ng.id === g.id || ng.type === 'ember') continue
                  if (Math.hypot(ng.x - g.x, ng.z - g.z) <= 1.85) {
                    ng.burnTimer = Math.max(ng.burnTimer, 2.4)
                    ng.burnDps = Math.max(ng.burnDps, burnDps * 0.75)
                    ng.burnSourceTowerId = p.towerId
                    ng.burnFromCoinFlame = p.branch === 'coin_flame'
                    ng.burnCoinFlameLevel = p.towerLevel
                  }
                }
              }
            }
            const mult = isIceBreak ? (strongerIce ? 1.75 : 1.5) : 1.0
            spawnBurstParticles(g.x, g.y + 1.0, g.z, p.color, 6, 2.8)
            gameAudio.playHitImpact(p.type, false)

            const killed = damageGhost(g, p.damage * mult, {
              fromFire: p.type === 'fire',
              fromSun: p.type === 'sun',
              fromIceBreak: isIceBreak,
              fromCoinFlame: p.branch === 'coin_flame',
              pierceArmor: p.type === 'sun' || p.alchArmorPierce,
              alchCoated: p.alchCoated,
              coinFlameLevel: p.towerLevel,
              sourceColor: p.color,
              sourceTowerId: p.towerId,
            })
            if (killed) {
              s.ghosts.splice(gIdx, 1)
              structuralDirty = true
            }

            // Explosive terminal detonation for Hellfire Mortar / Exorcist Censer!
            if (p.pierceLeft <= 0 && p.splashRadius > 0) {
              spawnShockRing(p.x, p.z, p.splashRadius, p.color)
              spawnBurstParticles(p.x, 1.0, p.z, p.color, 14, 4.2)
              if (p.type === 'sun') gameAudio.playSunBlast(p.towerLevel)
              for (let sIdx = s.ghosts.length - 1; sIdx >= 0; sIdx--) {
                const sg = s.ghosts[sIdx]
                if (p.hitIds.has(sg.id)) continue
                if (Math.hypot(sg.x - p.x, sg.z - p.z) <= p.splashRadius) {
                  const sKilled = damageGhost(sg, p.damage * 0.65, {
                    fromFire: p.type === 'fire',
                    fromSun: p.type === 'sun',
                    fromCoinFlame: p.branch === 'coin_flame',
                    pierceArmor: p.type === 'sun' || p.alchArmorPierce,
                    alchCoated: p.alchCoated,
                    sourceColor: p.color,
                    sourceTowerId: p.towerId,
                  })
                  if (sKilled) {
                    s.ghosts.splice(sIdx, 1)
                    structuralDirty = true
                  }
                }
              }
            }
          }
        }

        if (p.pierceLeft <= 0 || p.traveled >= p.maxDist) {
          p.active = false
          if (grp) grp.visible = false
          continue
        }
      } else {
        // Arced parabolic lobbed Alchemist flask -> shatters & drops a LINGERING BUBBLING ACID POOL!
        const target = s.ghosts.find((g) => g.id === p.targetId)
        if (target) {
          p.tx = target.x
          p.ty = target.y + 0.5
          p.tz = target.z
        }
        p.t += dt / p.duration

        if (p.t >= 1.0) {
          p.active = false
          if (grp) grp.visible = false

          const radius = p.splashRadius || 2.15
          spawnShockRing(p.tx, p.tz, radius, p.color)
          gameAudio.playAlchSplash(p.towerLevel)
          triggerCombatFlash(p.tx, 1.4, p.tz, p.color, 22, 0.1)
          spawnBurstParticles(p.tx, 0.7, p.tz, p.color, 16, 3.8)

          // Drop lingering corrosive ectoplasm puddle on the cobblestone path!
          const poolDur = p.branch === 'acid_melt' ? 5.6 : 4.2
          const poolDps = (12 + p.towerLevel * 10) * (p.branch === 'acid_melt' ? 1.55 : 1.0)
          spawnAcidPool(
            p.tx,
            p.tz,
            radius * 0.92,
            poolDps,
            poolDur,
            p.towerId,
            p.branch,
            p.towerLevel,
            p.color,
          )

          for (let gIdx = s.ghosts.length - 1; gIdx >= 0; gIdx--) {
            const g = s.ghosts[gIdx]
            if (Math.hypot(g.x - p.tx, g.z - p.tz) <= radius) {
              g.acidTimer = Math.max(g.acidTimer, 4.8 + p.towerLevel * 0.5)
              g.acidDps = Math.max(g.acidDps, 9 + p.towerLevel * 8)
              g.acidSourceTowerId = p.towerId
              let mult = 1.0
              if (
                p.branch === 'acid_melt' &&
                p.towerLevel >= 4 &&
                (g.type === 'porcelain' ||
                  g.type === 'heavy' ||
                  g.type === 'iron' ||
                  g.type === 'ship' ||
                  g.type === 'dreadnought' ||
                  g.armorIntact)
              ) {
                mult *= p.towerLevel === 5 ? 2.5 : 1.9
              }
              const killed = damageGhost(g, p.damage * mult, {
                fromAlch: true,
                pierceArmor: true,
                sourceColor: p.color,
                sourceTowerId: p.towerId,
              })
              if (killed) {
                s.ghosts.splice(gIdx, 1)
                structuralDirty = true
              }
            }
          }
          continue
        }

        const u = Math.min(1, p.t)
        p.x = p.sx + (p.tx - p.sx) * u
        p.z = p.sz + (p.tz - p.sz) * u
        p.y = p.sy + (p.ty - p.sy) * u + Math.sin(u * Math.PI) * p.arcHeight
      }

      // Shed glowing flight trail particles!
      p.trailTimer += rawDt
      if (p.trailTimer >= 0.04) {
        p.trailTimer = 0
        spawnBurstParticles(p.x, p.y, p.z, p.color, 1, 0.85)
      }

      // Update 3D projectile visual transform & colors
      if (grp) {
        grp.visible = true
        grp.position.set(p.x, p.y, p.z)
        grp.scale.setScalar(p.size)
        _vecA.set(p.x - prevX, p.y - prevY, p.z - prevZ)
        if (_vecA.lengthSq() > 0.00001) {
          _vecA.normalize()
          _quat.setFromUnitVectors(_upVec, _vecA)
          grp.quaternion.copy(_quat)
        }
        const coreMat = projCoreMatRefs.current[i]
        const shellMat = projShellMatRefs.current[i]
        const tailMat = projTailMatRefs.current[i]
        if (coreMat) coreMat.color.set(p.coreColor)
        if (shellMat) shellMat.color.set(p.color)
        if (tailMat) tailMat.color.set(p.color)
      }
    }

    // 5B. Update Lingering Bubbling Alchemist Acid Pools on the Track!
    for (let i = 0; i < MAX_POOLS; i++) {
      const pl = s.pools[i]
      const m = poolMeshRefs.current[i]
      if (!pl.active) {
        if (m && m.visible) m.visible = false
        continue
      }
      pl.life -= dt
      if (pl.life <= 0) {
        pl.active = false
        if (m) m.visible = false
        continue
      }
      pl.tickTimer -= dt
      if (pl.tickTimer <= 0) {
        pl.tickTimer = 0.25
        if (Math.random() < 0.45) {
          spawnBurstParticles(
            pl.x + (Math.random() - 0.5) * pl.radius,
            0.2,
            pl.z + (Math.random() - 0.5) * pl.radius,
            pl.color,
            1,
            1.1,
          )
        }
        for (let gIdx = s.ghosts.length - 1; gIdx >= 0; gIdx--) {
          const g = s.ghosts[gIdx]
          if (Math.hypot(g.x - pl.x, g.z - pl.z) <= pl.radius) {
            g.acidTimer = Math.max(g.acidTimer, 3.0)
            g.acidDps = Math.max(g.acidDps, 8 + pl.towerLevel * 6)
            g.acidSourceTowerId = pl.towerId
            const killed = damageGhost(g, pl.dps * 0.25, {
              fromAlch: true,
              pierceArmor: true,
              sourceColor: pl.color,
              sourceTowerId: pl.towerId,
            })
            if (killed) {
              s.ghosts.splice(gIdx, 1)
              structuralDirty = true
            }
          }
        }
      }
      if (m) {
        m.visible = true
        const fade = Math.min(1, pl.life / 0.8)
        const pulse = 1 + Math.sin(state.clock.getElapsedTime() * 4.5 + i) * 0.04
        m.position.set(pl.x, 0.112 + i * 0.0025, pl.z)
        m.rotation.z = state.clock.getElapsedTime() * 0.25 + i
        m.scale.set(pl.radius * 2 * pulse, pl.radius * 2 * pulse, 1)
        const mat = m.material as THREE.MeshBasicMaterial
        mat.color.set(pl.color)
        mat.opacity = fade * 0.84
      }
    }

    // 6. Update ONLY active instanced burst particles (skips 240 idle matrix uploads when quiet!)
    if (particleMeshRef.current) {
      const partPool = s.particles
      let anyParticleMoved = false
      let anyColorUpdated = false
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = partPool[i]
        if (!pt.active) continue
        anyParticleMoved = true
        pt.life -= rawDt
        if (pt.life <= 0) {
          pt.active = false
          _dummyObj.position.set(0, -100, 0)
          _dummyObj.scale.setScalar(0.001)
        } else {
          pt.x += pt.vx * rawDt
          pt.y += pt.vy * rawDt
          pt.z += pt.vz * rawDt
          pt.vy -= 5.8 * rawDt
          const k = Math.max(0.01, pt.life / pt.maxLife)
          _dummyObj.position.set(pt.x, Math.max(0.05, pt.y), pt.z)
          _dummyObj.scale.setScalar(Math.max(0.005, pt.size * k))
          _tmpColor.set(pt.color)
          particleMeshRef.current.setColorAt(i, _tmpColor)
          anyColorUpdated = true
        }
        _dummyObj.updateMatrix()
        particleMeshRef.current.setMatrixAt(i, _dummyObj.matrix)
      }
      if (anyParticleMoved) {
        particleMeshRef.current.instanceMatrix.needsUpdate = true
      }
      if (anyColorUpdated && particleMeshRef.current.instanceColor) {
        particleMeshRef.current.instanceColor.needsUpdate = true
      }
    }

    // 7. Update lightning beam meshes
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = s.beams[i]
      const m = beamMeshRefs.current[i]
      if (!m) continue
      if (b.active) {
        b.life -= rawDt
        if (b.life <= 0) {
          b.active = false
          m.visible = false
        } else {
          m.visible = true
          _vecA.set(b.ax, b.ay, b.az)
          _vecB.set(b.bx, b.by, b.bz)
          const len = _vecA.distanceTo(_vecB)
          if (len > 0.002) {
            m.position.copy(_vecA).lerp(_vecB, 0.5)
            _vecB.sub(_vecA).divideScalar(len)
            _quat.setFromUnitVectors(_upVec, _vecB)
            m.quaternion.copy(_quat)
            m.scale.set(1, Math.max(0.1, len), 1)
          } else {
            m.visible = false
          }
          const mat = m.material as THREE.MeshBasicMaterial
          mat.color.set(b.color)
          mat.opacity = b.life / b.maxLife
        }
      } else {
        m.visible = false
      }
    }

    // 8. Update custom painted spinning starburst spell shockwave decals
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = s.rings[i]
      const m = ringMeshRefs.current[i]
      if (!m) continue
      if (r.active) {
        r.life -= rawDt
        if (r.life <= 0) {
          r.active = false
          m.visible = false
        } else {
          m.visible = true
          const progress = 1 - r.life / r.maxLife
          const currR = r.maxRadius * (0.28 + progress * 0.82)
          m.position.set(r.x, 0.195 + i * 0.003, r.z)
          m.rotation.z = progress * 1.45 + i * 0.8
          m.scale.set(currR, currR, 1)
          const mat = m.material as THREE.MeshBasicMaterial
          mat.color.set(r.color)
          mat.opacity = (1 - progress) * 0.92
        }
      } else {
        m.visible = false
      }
    }

    // 9. Age floating combo callouts
    if (s.callouts.length > 0) {
      let changed = false
      for (let i = s.callouts.length - 1; i >= 0; i--) {
        s.callouts[i].life -= rawDt
        if (s.callouts[i].life <= 0) {
          s.callouts.splice(i, 1)
          changed = true
        }
      }
      if (changed) setComboCallouts([...s.callouts])
    }

    // 10. Check round clear, Bonus Perk Drafts, Story Win & Infinite Endless progression!
    if (s.waveActive && s.spawnQueue.length === 0 && s.ghosts.length === 0) {
      s.waveActive = false
      s.wavesCleared += 1
      setWaveActiveState(false)

      const clearedWaveDef = getWaveDefForRound(mapDef, s.wave, dailyTwist)
      const perkCoinBonus = s.perks.includes('wave_coins') ? 40 : 0
      const totalClearCoins = (clearedWaveDef?.clearBonus ?? 35) + perkCoinBonus
      s.coins += totalClearCoins
      const waveBonusScore = s.wave * 110 + s.pendingScore
      s.pendingScore = 0
      setGameState((prev) => ({ ...prev, score: prev.score + waveBonusScore }))
      gameAudio.playWaveClear()
      haptics.waveClear()

      if (!s.isEndless && s.wave >= mapDef.waves.length) {
        s.stageEnded = true
        const hpPct = s.houseHealth / s.maxHouseHealth
        const stars = hpPct >= 0.9 ? 3 : hpPct >= 0.5 ? 2 : 1
        const gemsEarned = Math.round((stars * 10 + (isDailyMode ? 25 : 5)) * diffSpec.gemMult)
        callbacksRef.current.onStageWin({
          stars,
          gemsEarned,
          isDaily: isDailyMode,
          level: mapDef.level,
        })
        if (isDailyMode || mapDef.level >= TOTAL_STORY_LEVELS) {
          setGameState((prev) => ({
            ...prev,
            score: prev.score + s.houseHealth * 25,
            status: 'VICTORY',
          }))
        } else {
          setGameState((prev) => ({
            ...prev,
            score: prev.score + s.houseHealth * 20,
            status: 'LEVEL_COMPLETE',
          }))
        }
        pushHudSnapshot()
        return
      } else {
        if (s.wave === CENTURY_MILESTONE_ROUND) {
          // LEGENDARY ROUND 100 ACHIEVEMENT: THE ASTRAL CENTURY CROWN!
          const [hx, , hz] = mapDef.housePos
          spawnShockRing(hx, hz, 8.5, '#fef08a')
          spawnShockRing(0, 0, 12.0, '#fde047')
          spawnBurstParticles(hx, 3.8, hz, '#fef08a', 44, 6.4)
          triggerCombatFlash(hx, 4.2, hz, '#fef08a', 55, 0.75)
          callbacksRef.current.onScreenFlash?.('power')
          callbacksRef.current.onBonusGems?.(250)
          setGameState((prev) => ({ ...prev, score: prev.score + 25000 }))
          pushCallout('ROUND 100 CONQUERED! ASTRAL CROWN!', '#fef08a', 0, 3.2, 0)
          callbacksRef.current.onCenturyReached?.()
        } else if (s.isEndless && s.wave % 5 === 0) {
          const milestoneGems = 10 + Math.min(40, Math.floor(s.wave / 5) * 2)
          callbacksRef.current.onBonusGems?.(milestoneGems)
          pushCallout(`ROUND ${s.wave} CLEAR! +${milestoneGems} GEMS`, '#fde047', 0, 2.8, 0)
        }

        // Draft 1 Bonus Perk after each Act milestone (Rd 5, 10, 15) + Endless Rd 25, 30, 35...
        const shouldDraft =
          (s.wave === 5 ||
            s.wave === 10 ||
            s.wave === 15 ||
            (s.isEndless && s.wave >= 25 && s.wave % 5 === 0)) &&
          !s.perkDraftWavesDone.has(s.wave)
        const remainingPerks = BONUS_PERKS.filter((p) => !s.perks.includes(p.id))
        if (shouldDraft && remainingPerks.length > 0) {
          s.perkDraftWavesDone.add(s.wave)
          // Only offer perks the player does NOT already own (never duplicate already-active perks!)
          const shuffled = [...remainingPerks].sort(() => Math.random() - 0.5).slice(0, 3)
          callbacksRef.current.onRequestPerkDraft(shuffled.map((p) => p.id))
        } else {
          pushCallout(
            `ROUND ${s.wave} CLEAR! +${formatNumber(totalClearCoins)}c`,
            '#4ade80',
            0,
            2.5,
            0,
          )
        }

        if (s.autoNextWave) {
          s.waveCountdown = 2.2
        }
      }
      pushHudSnapshot()
    }

    // Immediate sync on spawns/kills; throttle status/HP-bar updates cleanly to 10Hz to eliminate combat micro-stutters!
    if (statusDirty) s.metaPending = true
    s.metaSyncTimer += rawDt
    if (structuralDirty || (s.metaPending && s.metaSyncTimer >= 0.1)) {
      s.metaPending = false
      s.metaSyncTimer = 0
      syncGhostMetaList()
    }

    // Periodic lightweight HUD & batched Score sync (4Hz) — eliminates 90% of root React re-renders!
    s.hudSyncTimer += rawDt
    if (s.hudSyncTimer >= 0.25) {
      s.hudSyncTimer = 0
      if (s.pendingScore > 0) {
        const addScore = s.pendingScore
        s.pendingScore = 0
        setGameState((prev) => ({ ...prev, score: prev.score + addScore }))
      }
      pushHudSnapshot()
    }
  })

  const selectedTowerObj = towers.find((t) => t.id === selectedTowerId) ?? null
  const selectedTowerRange = selectedTowerObj
    ? getEffectiveTowerStats(
        selectedTowerObj,
        towers,
        simRef.current.perks,
        homeUpgrades,
        simRef.current.boostActiveTimer > 0,
        assistOnRef.current,
        centuryCrownUnlocked,
      ).range
    : 0
  const selectedTileCell = selectedPadId ? (tileLayout.tiles.get(selectedPadId) ?? null) : null
  const occupiedTileIds = useMemo(() => new Set(towers.map((t) => t.padId)), [towers])
  const { rangeRingTex, shockReticleTex } = useMemo(() => getTacticalTextures(), [])
  const { impactBurstTex, acidPoolTex } = useMemo(() => getSharedModelAssets(), [])

  return (
    <group>
      <TacticalCameraController
        inputRef={inputRef}
        panOffsetRef={panOffsetRef}
        zoomRef={zoomRef}
        camShakeRef={camShakeRef}
        isPaused={isPaused}
        isStartMenu={gameState.status === 'START'}
        houseShowcaseMode={houseShowcaseMode}
        housePos={mapDef.housePos}
        houseDoorYaw={getHouseDoorRotY(mapDef)}
        baseFogNear={baseFogNear}
        baseFogFar={baseFogFar}
      />

      {/* Dynamic Combat Flash Light for explosions, combos & spells (decay=2 prevents HalfFloat radiance overflow!) */}
      <pointLight
        ref={combatLightRef}
        position={[0, 2, 0]}
        color="#fde047"
        intensity={0}
        distance={14}
        decay={2}
        castShadow={false}
      />

      {/* Biome-styled undulating terrain + Rapier thick floor & boundary colliders */}
      <MoonlitTerrain
        seed={mapDef.seed}
        biome={mapDef.biome}
        onGroundClick={handleGroundClick}
        onGroundMove={handleGroundMove}
      />

      {/* Subtle full-yard buildable grass grid (brightens while building or during placement onboarding!) */}
      <BuildableGridOverlay
        tileLayout={tileLayout}
        occupiedTileIds={occupiedTileIds}
        emphasize={Boolean(quickBuildType || selectedPadId || onboardingStep === 'place_tower')}
      />

      {/* Interactive 3D Onboarding Beacons (Guides first tower placement & first tower upgrade!) */}
      {gameState.status === 'PLAYING' &&
        !isPaused &&
        onboardingStep === 'place_tower' &&
        recommendedTile &&
        !occupiedTileIds.has(recommendedTile.id) && (
          <OnboardingBeacon position={[recommendedTile.x, 0, recommendedTile.z]} color="#fbbf24" />
        )}
      {gameState.status === 'PLAYING' &&
        !isPaused &&
        onboardingStep === 'upgrade_tower' &&
        !selectedTowerId &&
        towers.length > 0 && (
          <OnboardingBeacon position={towers[0].position} color="#4ade80" elevated />
        )}

      {/* Live zero-rerender 3D hover tile, actual 3D Tower Preview & range ring */}
      <group ref={hoverTileGroupRef} visible={false}>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[1.88, 1.88]} />
          <meshBasicMaterial
            ref={hoverSquareMatRef}
            color="#4ade80"
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>
        {quickBuildType && <TowerPlacementGhost type={quickBuildType} />}
        <mesh
          ref={hoverRangeMeshRef}
          position={[0, 0.09, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[2, 2]} />
          <meshBasicMaterial
            map={rangeRingTex}
            color="#fde047"
            transparent
            opacity={0.85}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Selected buildable grass tile frame */}
      {selectedTileCell && (
        <SelectedTileMarker
          position={[selectedTileCell.x, 0, selectedTileCell.z]}
          color={quickBuildType ? TOWER_SPECS[quickBuildType].color : '#fde047'}
          range={quickBuildType ? TOWER_SPECS[quickBuildType].range : 0}
        />
      )}

      {/* Seamless auto-tiled cobblestone paths + true 3D stone arch overpass viaduct bridges */}
      <CobblePaths
        paths={mapDef.paths}
        overpasses={mapDef.overpasses}
        seed={mapDef.seed}
        biome={mapDef.biome}
        waveActive={waveActiveState}
      />

      {/* Ghost spawn gates */}
      {mapDef.paths.map((path, idx) => {
        const [sx, sz] = path[0]
        const [nx, nz] = path[1]
        const rotY = Math.atan2(nx - sx, nz - sz)
        return (
          <GhostGate
            key={`gate-${idx}`}
            position={[sx, 0, sz]}
            rotY={rotY}
            waveActive={waveActiveState}
          />
        )
      })}

      {/* Defended Sanctuary — door automatically faces the cobblestone sidewalk leading to it */}
      <HauntedHouse
        position={mapDef.housePos}
        rotY={getHouseDoorRotY(mapDef)}
        style={mapDef.houseStyle}
        healthRatioRef={lastHouseRatioRef}
        upgrades={homeUpgrades}
        hitPulseRef={houseHitPulseRef}
        centuryCrown={centuryCrownUnlocked}
      />

      {/* Curated landmarks + bridges + creek + outer forest strictly synced to tileLayout */}
      <YardScenery
        mapDef={mapDef}
        tileLayout={tileLayout}
        luckyBellsLevel={homeUpgrades.lucky_bells}
      />

      {/* Placed 3D Towers — explicit primitive props guarantee INSTANT upgrade visuals & zero false pop-in! */}
      {towers.map((tower) => (
        <group
          key={tower.id}
          position={tower.position}
          onClick={(e) => {
            e.stopPropagation()
            if (dragMovedRef.current) return
            if (activePowerMode === 'shock_bell') {
              castShockBellAt(tower.position[0], tower.position[2])
              return
            }
            setSelectedPadId(null)
            setSelectedTowerId((prev) => (prev === tower.id ? null : tower.id))
            gameAudio.playCrispClick()
            haptics.tap()
          }}
        >
          <TowerModel
            towerId={tower.id}
            type={tower.type}
            level={tower.level}
            branch={tower.branch}
            isSelected={selectedTowerId === tower.id}
            isBoosted={boostActiveVisual}
            animMapRef={towerAnimMapRef}
          />
        </group>
      ))}

      {/* Interactive Golden Bonus Ghost Wisp (Tap for +35 Bonus Coins!) */}
      {goldenWispVisible && (
        <group
          ref={goldenWispGroupRef}
          position={[simRef.current.goldenWisp.x, 0, simRef.current.goldenWisp.z]}
        >
          <GoldenWispVisual onTap={catchGoldenWisp} />
        </group>
      )}

      {/* Custom Painted Rotating Arcane Compass Range Ring for selected placed tower */}
      {selectedTowerObj && (
        <ArcaneRangeRing
          position={selectedTowerObj.position}
          range={selectedTowerRange}
          color={TOWER_SPECS[selectedTowerObj.type].color}
        />
      )}

      {/* Custom Painted 3D Shock Bell Arcane Reticle (tracks pointer directly across the yard!) */}
      {activePowerMode === 'shock_bell' && (
        <group ref={shockReticleRef} position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh raycast={() => null}>
            <planeGeometry args={[8.9, 8.9]} />
            <meshBasicMaterial
              map={shockReticleTex}
              color="#fef08a"
              transparent
              opacity={0.95}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Wandering Ghosts (transforms driven imperatively by ref in useFrame; O(1) lookup!) */}
      {(() => {
        const byId = new Map<number, GhostInstance>()
        const list = simRef.current.ghosts
        for (let i = 0; i < list.length; i++) byId.set(list[i].id, list[i])
        return ghostMetaList.map((gm) => {
          const gData = byId.get(gm.id)
          return (
            <group
              key={gm.id}
              position={gData ? [gData.x, gData.y, gData.z] : [0, -20, 0]}
              ref={(el) => {
                if (el) ghostGroupRefs.current.set(gm.id, el)
                else ghostGroupRefs.current.delete(gm.id)
              }}
              onClick={(e) => {
                if (activePowerMode === 'shock_bell' && gData) {
                  e.stopPropagation()
                  castShockBellAt(gData.x, gData.z)
                }
              }}
            >
              <GhostVisual
                ghostId={gm.id}
                type={gm.type}
                isChilled={gm.isChilled}
                isFrozen={gm.isFrozen}
                isBurning={gm.isBurning}
                isAcid={gm.isAcid}
                isWeak={gm.isWeak}
                isHidden={gm.isHidden}
                isArmored={gm.isArmored}
                isHitFlash={gm.isHitFlash}
                hpRatio={gm.hpBucket / 10}
              />
            </group>
          )
        })
      })()}

      {/* Bespoke Pooled 3D Spirit-Spear & Flask Projectiles (Crystal Bolt Core + Arcane Collar + Tapered Comet Streak) */}
      {Array.from({ length: MAX_PROJECTILES }, (_, i) => (
        <group
          key={`prj-${i}`}
          ref={(el) => {
            projGroupRefs.current[i] = el
          }}
          visible={false}
        >
          {/* Razor-sharp incandescent inner spear crystal */}
          <mesh scale={[0.55, 1.35, 0.55]} raycast={() => null}>
            <octahedronGeometry args={[0.85, 0]} />
            <meshBasicMaterial
              ref={(el) => {
                projCoreMatRefs.current[i] = el
              }}
              color="#fef9c3"
            />
          </mesh>
          {/* Glowing arcane energy collar halo around bolt */}
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.72, 0.16, 6, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                projShellMatRefs.current[i] = el
              }}
              color="#fb923c"
              transparent
              opacity={0.82}
            />
          </mesh>
          {/* Sleek tapered luminous comet streak trailing behind bolt */}
          <mesh position={[0, -1.5, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
            <coneGeometry args={[0.48, 2.5, 6]} />
            <meshBasicMaterial
              ref={(el) => {
                projTailMatRefs.current[i] = el
              }}
              color="#fb923c"
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}

      {/* Pooled Lingering Bubbling Alchemist Acid Puddles on the Track! */}
      {Array.from({ length: MAX_POOLS }, (_, i) => (
        <mesh
          key={`pl-${i}`}
          ref={(el) => {
            poolMeshRefs.current[i] = el
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={acidPoolTex}
            color="#34d399"
            transparent
            opacity={0.82}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Pooled Instanced Burst & Trail Particles (frustumCulled={false} so particles NEVER disappear!) */}
      <instancedMesh
        ref={particleMeshRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      {/* Pooled Lightning Beams */}
      {Array.from({ length: MAX_BEAMS }, (_, i) => (
        <mesh
          key={`bm-${i}`}
          ref={(el) => {
            beamMeshRefs.current[i] = el
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.08, 0.08, 1, 6]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.9} />
        </mesh>
      ))}

      {/* Pooled Hand-Painted Arcane Starburst Impact Decals */}
      {Array.from({ length: MAX_RINGS }, (_, i) => (
        <mesh
          key={`rg-${i}`}
          ref={(el) => {
            ringMeshRefs.current[i] = el
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={() => null}
        >
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={impactBurstTex}
            color="#fde047"
            transparent
            opacity={0.9}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* World-space Carved Game Combat Stamp Popups — strictly hidden when paused or modal open! */}
      {gameState.status === 'PLAYING' &&
        !isPaused &&
        comboCallouts.map((c) => (
          <Html
            key={c.id}
            position={[c.x, c.y, c.z]}
            center
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              className="px-2.5 py-0.5 rounded-[6px] font-bold text-[11px] tracking-[0.06em] uppercase whitespace-nowrap border-2"
              style={{
                fontFamily: "'Cinzel', Georgia, serif",
                backgroundImage:
                  'linear-gradient(180deg, rgba(28, 21, 35, 0.97) 0%, rgba(13, 9, 18, 0.98) 100%)',
                borderColor: c.color,
                color: c.color,
                boxShadow: `0 6px 16px rgba(0,0,0,0.82), 0 0 12px ${c.color}44`,
                textShadow: '0 2px 4px rgba(0,0,0,0.95)',
              }}
            >
              {c.text}
            </div>
          </Html>
        ))}
    </group>
  )
}

/** Canvas error boundary: a WebGL probe decides whether the scene can mount. */
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true
  try {
    const probeCanvas = document.createElement('canvas')
    probeCanvas.width = 1
    probeCanvas.height = 1
    const gl = probeCanvas.getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    probeCanvas.width = 0
    probeCanvas.height = 0
    return true
  } catch {
    return false
  }
}

function WebGlUnavailableFallback() {
  return (
    <div
      role="alert"
      className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-300 p-6 text-center text-sm"
    >
      3D graphics unavailable on this device or browser tab.
    </div>
  )
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i

class CanvasErrorBoundary extends Component<
  { readonly children: React.ReactNode },
  { readonly error: Error | null }
> {
  state: { readonly error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error)
    }
  }

  render() {
    const { error } = this.state
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error
      }
      return <WebGlUnavailableFallback />
    }
    return this.props.children
  }
}

export function Game(props: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  // CRITICAL: Keep useInput bound on containerRef so desktop keyboard stays active every frame!
  const inputRef = useInput(containerRef, {
    enabled: true,
    externalInputRef: props.externalInputRef,
  })
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext)
  const panOffsetRef = useRef({ x: 0, z: 0 })
  const zoomRef = useRef(1.0)
  const dragMovedRef = useRef(false)
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)
  const dragResetTimerRef = useRef<number>(0)
  const dragRef = useRef<{
    id: number | null
    startX: number
    startY: number
    lastX: number
    lastY: number
    moved: boolean
  }>({ id: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false })

  // Non-passive wheel listener so MacBook & iPad trackpad pinch-zoom (ctrlKey wheel) zooms 3D yard smoothly instead of zooming the browser page!
  const isPausedRef = useRef(props.isPaused)
  isPausedRef.current = props.isPaused
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (isPausedRef.current || props.gameStateRef.current.status !== 'PLAYING') return
      e.preventDefault()
      // Normalize mouse wheel vs smooth trackpad pinch/scroll deltas across macOS, Windows & iPadOS
      const step = Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY))
      const scale = e.ctrlKey ? 0.0055 : 0.0012
      zoomRef.current = THREE.MathUtils.clamp(zoomRef.current + step * scale, 0.62, 1.32)
    }
    const onBlur = () => {
      activePointersRef.current.clear()
      pinchDistRef.current = null
      dragRef.current.id = null
      dragMovedRef.current = false
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('blur', onBlur)
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('blur', onBlur)
      if (dragResetTimerRef.current) window.clearTimeout(dragResetTimerRef.current)
    }
  }, [props.gameStateRef])

  const createGlRenderer = useCallback<CanvasGlFactory>((defaultProps) => {
    try {
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', {
              alpha: false,
              antialias: false,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }) ?? undefined)
          : undefined
      const renderer = new THREE.WebGLRenderer({
        ...defaultProps,
        ...(context ? { context } : {}),
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      })
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.0
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      return renderer
    } catch (err) {
      console.error(err)
      setWebGlAvailable(false)
      // Keep the canvas suspended while the WebGL fallback screen renders.
      return new Promise<never>(() => {}) as never
    }
  }, [])

  const activeMap = useMemo(
    () => getMapForLevel(props.gameState.level, props.dailyTwist),
    [props.gameState.level, props.dailyTwist],
  )
  const activeBiome = BIOME_PALETTES[activeMap.biome]
  const bgColor = activeBiome.fogColor
  const fogNear = props.dailyTwist === 'foggy_night' ? 28 : 44
  const fogFar = props.dailyTwist === 'foggy_night' ? 66 : 96

  return (
    <div
      ref={containerRef}
      className="w-full h-full canvas-wrapper touch-none select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (props.isPaused || props.gameState.status !== 'PLAYING') return
        if (dragResetTimerRef.current) {
          window.clearTimeout(dragResetTimerRef.current)
          dragResetTimerRef.current = 0
        }
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (activePointersRef.current.size === 2) {
          const pts = Array.from(activePointersRef.current.values())
          pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
          dragRef.current.id = null
          dragMovedRef.current = true
          return
        }
        dragMovedRef.current = false
        dragRef.current = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
        }
      }}
      onPointerMove={(e) => {
        // Recover cleanly if a laptop mouse button was released outside the window
        if (e.pointerType === 'mouse' && e.buttons === 0 && dragRef.current.id === e.pointerId) {
          activePointersRef.current.delete(e.pointerId)
          dragRef.current.id = null
          dragMovedRef.current = false
          return
        }
        if (activePointersRef.current.has(e.pointerId)) {
          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }
        if (activePointersRef.current.size === 2) {
          const pts = Array.from(activePointersRef.current.values())
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
          if (pinchDistRef.current && dist > 10) {
            const delta = pinchDistRef.current - dist
            zoomRef.current = THREE.MathUtils.clamp(zoomRef.current + delta * 0.0032, 0.62, 1.32)
          }
          pinchDistRef.current = dist
          dragMovedRef.current = true
          return
        }
        if (dragRef.current.id !== e.pointerId) return
        const threshold = e.pointerType === 'touch' ? 14 : 6
        if (
          !dragRef.current.moved &&
          Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) <
            threshold
        ) {
          return
        }
        const dx = e.clientX - dragRef.current.lastX
        const dy = e.clientY - dragRef.current.lastY
        dragRef.current.moved = true
        dragMovedRef.current = true
        dragRef.current.lastX = e.clientX
        dragRef.current.lastY = e.clientY
        const panScale = (e.pointerType === 'touch' ? 0.032 : 0.026) * zoomRef.current
        panOffsetRef.current.x = THREE.MathUtils.clamp(
          panOffsetRef.current.x - dx * panScale,
          -13,
          13,
        )
        panOffsetRef.current.z = THREE.MathUtils.clamp(
          panOffsetRef.current.z - dy * panScale,
          -8.5,
          8.5,
        )
      }}
      onPointerUp={(e) => {
        activePointersRef.current.delete(e.pointerId)
        if (activePointersRef.current.size < 2) pinchDistRef.current = null
        if (dragRef.current.id === e.pointerId) {
          dragRef.current.id = null
          // 50ms guard absorbs delayed iOS Safari synthetic click after pan drag
          if (dragResetTimerRef.current) window.clearTimeout(dragResetTimerRef.current)
          dragResetTimerRef.current = window.setTimeout(() => {
            dragMovedRef.current = false
            dragResetTimerRef.current = 0
          }, 50)
        }
      }}
      onPointerCancel={(e) => {
        activePointersRef.current.delete(e.pointerId)
        if (activePointersRef.current.size < 2) pinchDistRef.current = null
        if (dragRef.current.id === e.pointerId) {
          dragRef.current.id = null
          dragMovedRef.current = false
        }
      }}
    >
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows
            dpr={CANVAS_DPR}
            camera={CANVAS_CAMERA}
            gl={createGlRenderer}
            className="w-full h-full block"
          >
            <color attach="background" args={[bgColor]} />
            <fog attach="fog" args={[bgColor, fogNear, fogFar]} />
            <Suspense fallback={null}>
              {/* Studio Procedural IBL Environment Map for crisp PBR metallic, water, brass & glass reflections */}
              <Environment resolution={256} frames={1} environmentIntensity={0.72}>
                {/* Cool moonlit zenith panel */}
                <Lightformer
                  form="rect"
                  intensity={2.2}
                  color={activeBiome.sunTint}
                  scale={[28, 28, 1]}
                  position={[6, 18, 6]}
                  rotation={[Math.PI / 2, 0, 0]}
                />
                {/* Warm manor horizon bounce panel */}
                <Lightformer
                  form="ring"
                  intensity={1.6}
                  color={activeBiome.rimTint}
                  scale={14}
                  position={[-14, 6, -12]}
                  target={[0, 0, 0]}
                />
                {/* Soft sky horizon band */}
                <Lightformer
                  form="rect"
                  intensity={0.9}
                  color={activeBiome.moonHalo}
                  scale={[40, 8, 1]}
                  position={[0, 7, 20]}
                  target={[0, 0, 0]}
                />
                {/* Deep twilight ground fill */}
                <Lightformer
                  form="rect"
                  intensity={0.35}
                  color={activeBiome.fogColor}
                  scale={[40, 40, 1]}
                  position={[0, -10, 0]}
                  rotation={[-Math.PI / 2, 0, 0]}
                />
              </Environment>

              {/* Multi-layered Cinematic Lighting Rig: rich twilight shadow fill + crisp key + warm rim */}
              <ambientLight
                color={activeBiome.ambientTint}
                intensity={getConfig('ambientIntensity')}
              />
              <MoonDirectionalLight
                sunColor={activeBiome.sunTint}
                rimColor={activeBiome.rimTint}
                shadowMapSize={SHADOW_MAP_SIZE}
              />
              <hemisphereLight
                color={getConfig('hemiSkyColor')}
                groundColor={getConfig('hemiGroundColor')}
                intensity={getConfig('hemiIntensity')}
              />

              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate={false}
                paused={props.isPaused || props.gameState.status !== 'PLAYING'}
              >
                <Scene
                  {...props}
                  inputRef={inputRef}
                  panOffsetRef={panOffsetRef}
                  zoomRef={zoomRef}
                  dragMovedRef={dragMovedRef}
                  baseFogNear={fogNear}
                  baseFogFar={fogFar}
                />
              </Physics>

              {/* High-clarity post-processing: SMAA anti-aliasing (zero MSAA FBO black-flash bug!) + selective Bloom + Vignette */}
              <EffectComposer multisampling={COMPOSER_MULTISAMPLING} enableNormalPass={false}>
                <SMAA />
                <Bloom
                  luminanceThreshold={1.15}
                  luminanceSmoothing={0.85}
                  intensity={0.32}
                  levels={5}
                  mipmapBlur
                />
                <Vignette eskil={false} offset={0.3} darkness={0.4} />
              </EffectComposer>
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  )
}
