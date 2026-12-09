import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GHOST_SPECS } from '../constants'
import type { GhostType, TowerBranch, TowerType } from '../types'
import { getSharedModelAssets } from './ModelAssets'

export interface TowerAnimState {
  aimYaw: number
  recoil: number
  shotCount?: number
}

/**
 * Returns the EXACT world-space emitter / muzzle point [x, y, z] matching each 3D tower model's
 * visual barrel tip, bell chamber, plasma terminal orb, parabolic focus crystal, rifle muzzle,
 * or alchemist mortar spout across all 6 tower types, Levels 1–5, and both Level-3 branches!
 */
export function getTowerMuzzleWorldPos(
  towerPos: [number, number, number],
  type: TowerType,
  level: 1 | 2 | 3 | 4 | 5,
  branch: TowerBranch,
  aimYaw: number,
  shotIndex = 0,
): [number, number, number] {
  const sinY = Math.sin(aimYaw)
  const cosY = Math.cos(aimYaw)
  // Right vector in turret local space (+X rotated by aimYaw around Y)
  const rightX = cosY
  const rightZ = -sinY

  let localRight = 0
  let localUp = 1.2
  let localFwd = 0.6

  if (type === 'fire') {
    if (branch === 'coin_flame') {
      // Blunderbuss barrel at y = 0.28 + 0.68 + 0.16, z = 0.54, scaleY = 0.85, mouth +0.58 along tilted barrel
      localUp = 1.17
      localFwd = 1.03
    } else if (level === 1) {
      // Single naval cannon barrel: y = 0.28 + 0.68 + 0.08 + 0.58*1.05*sin(0.14) ≈ 1.13, z ≈ 0.85
      localUp = 1.13
      localFwd = 0.86
    } else {
      // Twin cannons at x = ±0.20, scaleY = 1.08 + (level - 2)*0.08 — alternate left & right barrels!
      const scaleY = 1.08 + (level - 2) * 0.08
      localRight = shotIndex % 2 === 0 ? -0.2 : 0.2
      localUp = 0.28 + 0.68 + 0.1 + 0.58 * scaleY * Math.sin(0.12)
      localFwd = 0.28 + 0.58 * scaleY * Math.cos(0.12)
    }
  } else if (type === 'ice') {
    if (branch === 'weak_ice') {
      // Dutch Frost Windmill rotating sail hub clearing balcony cleanly at [0, 1.88, 0.98]
      localUp = 1.88
      localFwd = 1.06
    } else {
      // Open belfry swinging church bell clapper: Lv.1 = 0.72, Lv.2+ = 1.94
      localUp = level >= 2 ? 1.94 : 0.72
      localFwd = 0.52
    }
  } else if (type === 'zap') {
    if (branch === 'boss_beam') {
      // Observatory dome magenta emitter crystal at turret Y=1.24 + 0.28 = 1.52, z = 0.2 + 1.25 + (lvl-3)*0.18
      localUp = 1.52
      localFwd = 1.45 + (level - 3) * 0.18
    } else if (level <= 2) {
      // Wardenclyffe top plasma sphere at Y = 1.35 + 1.18 = 2.53
      localUp = 2.53
      localFwd = 0.0
    } else {
      // Tall Storm Lattice Pylon spinning crown orb atop pylonH = 1.82 + (lvl-3)*0.30
      localUp = 1.35 + 1.82 + (level - 3) * 0.3 + 0.16
      localFwd = 0.0
    }
  } else if (type === 'sun') {
    // Spirit Lantern Shrine radial bolt manifold nozzles ringing outer cage
    localUp = 1.36
    localFwd = 0.78
  } else if (type === 'sniper') {
    if (branch === 'rapid_shot') {
      // Rotating 4-barrel silver gatling tips at turret Y=2.22 + 0.12 = 2.34
      const len = 1.15 + (level - 3) * 0.16
      localUp = 2.34
      localFwd = 0.88 + len * 0.5
    } else {
      // Long-barrel silver marksman rifle / Relic Lance tip at turret Y=2.22 + 0.14 = 2.36
      const len = 1.45 + (level - 1) * 0.14
      localUp = 2.36
      localFwd = 0.96 + len * 0.5
    }
  } else if (type === 'alch') {
    // Tilted brass alembic mortar spout atop dynamically scaled cauldron & suspension arch
    const cScale = 1.18 + (level - 1) * 0.06
    const turretY = 0.34 + 0.78 * cScale
    const scaleY = 0.78 + (level - 1) * 0.06
    localUp = turretY + 0.12 + 0.58 * scaleY * Math.sin(0.42)
    localFwd = 0.36 + 0.58 * scaleY * Math.cos(0.42)
  }

  return [
    towerPos[0] + sinY * localFwd + rightX * localRight,
    towerPos[1] + localUp,
    towerPos[2] + cosY * localFwd + rightZ * localRight,
  ]
}

/** Real 8-spoke wooden-and-iron artillery wheel for Fire Cannon. */
function SpokedCannonWheel({
  position,
  radius = 0.25,
  woodTex,
}: {
  position: [number, number, number]
  radius?: number
  woodTex: THREE.CanvasTexture
}) {
  const assets = getSharedModelAssets()
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      {/* Satin forged wrought-iron tire rim */}
      <mesh castShadow>
        <torusGeometry args={[radius, 0.036, 8, 18]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#343d52"
          metalness={0.62}
          roughness={0.42}
        />
      </mesh>
      {/* Matte wooden felloe ring */}
      <mesh>
        <torusGeometry args={[radius * 0.84, 0.028, 6, 16]} />
        <meshStandardMaterial map={woodTex} roughness={0.88} metalness={0} />
      </mesh>
      {/* 4 intersecting matte wooden spokes */}
      {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang, i) => (
        <mesh key={`sp-${i}`} rotation={[0, 0, ang]}>
          <boxGeometry args={[radius * 1.65, 0.036, 0.04]} />
          <meshStandardMaterial map={woodTex} roughness={0.88} metalness={0} />
        </mesh>
      ))}
      {/* Warm brushed brass axle hubcap */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.085, 0.14, 10]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.74} roughness={0.32} />
      </mesh>
    </group>
  )
}

/**
 * Studio-Sculpted 3D Tower Models resting strictly at Y = 0!
 * Built from Lathe/Extrude/Helical-Tube geometries + procedural PBR wood, stone, metal,
 * Roman-numeral clock faces, and weathered painted lighthouse masonry.
 * Evolves unmistakably across Levels 1..5 and both Level-3 branches!
 */
export const TowerModel = React.memo(function TowerModel({
  towerId,
  type,
  level,
  branch,
  isSelected,
  isBoosted,
  animMapRef,
}: {
  towerId: string
  type: TowerType
  level: 1 | 2 | 3 | 4 | 5
  branch: TowerBranch
  isSelected: boolean
  isBoosted: boolean
  animMapRef: React.MutableRefObject<Map<string, TowerAnimState>>
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rootScaleRef = useRef<THREE.Group>(null)
  const popAnimRef = useRef(0)
  const lastAnimKeyRef = useRef<string>(`${level}_${branch}`)
  const turretRef = useRef<THREE.Group>(null)
  const recoilBarrelRef = useRef<THREE.Group>(null)
  const muzzleFlashRef = useRef<THREE.Mesh>(null)
  const spinARef = useRef<THREE.Group>(null)
  const spinBRef = useRef<THREE.Group>(null)
  const swingBellRef = useRef<THREE.Group>(null)
  const clockHandsRef = useRef<THREE.Group>(null)
  const runeBaseRef = useRef<THREE.Mesh>(null)
  const sunAuraMeshRef = useRef<THREE.Mesh>(null)

  // Trigger elastic spring pop-in ONLY on initial build OR when level/branch actually upgrades!
  useEffect(() => {
    const nextKey = `${level}_${branch}`
    if (nextKey !== lastAnimKeyRef.current) {
      lastAnimKeyRef.current = nextKey
      popAnimRef.current = 0
    }
  }, [level, branch])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const speedK = isBoosted ? 2.1 : 1.0
    const anim = animMapRef.current.get(towerId)
    const aimYaw = anim ? anim.aimYaw : 0
    const recoil = anim ? anim.recoil : 0

    if (popAnimRef.current < 1) {
      popAnimRef.current = Math.min(1, popAnimRef.current + delta * 4.2)
      const p = popAnimRef.current
      const overshoot = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.2 - (1 - p) * (1 - p) * 0.62 : 1
      if (rootScaleRef.current) {
        rootScaleRef.current.scale.setScalar(Math.max(0.25, overshoot))
      }
    } else if (rootScaleRef.current && rootScaleRef.current.scale.x !== 1) {
      rootScaleRef.current.scale.setScalar(1)
    }

    if (turretRef.current) {
      turretRef.current.rotation.y = aimYaw
    }

    if (recoilBarrelRef.current) {
      recoilBarrelRef.current.position.z = -recoil * 0.28
    }

    if (muzzleFlashRef.current) {
      if (recoil > 0.55) {
        muzzleFlashRef.current.visible = true
        muzzleFlashRef.current.scale.setScalar(0.6 + (recoil - 0.55) * 2.2)
      } else {
        muzzleFlashRef.current.visible = false
      }
    }

    if (spinARef.current) {
      spinARef.current.rotation.z = t * (2.6 + recoil * 4.5) * speedK
    }
    if (spinBRef.current) {
      spinBRef.current.rotation.y = t * (1.8 + level * 0.25) * speedK
    }
    if (swingBellRef.current) {
      swingBellRef.current.rotation.z = Math.sin(t * 3.4 * speedK) * (0.18 + recoil * 0.44)
    }
    if (clockHandsRef.current) {
      clockHandsRef.current.children.forEach((faceGrp) => {
        const hands = faceGrp.children
        if (hands[2]) hands[2].rotation.z = -t * 1.4 * speedK
        if (hands[3]) hands[3].rotation.z = -t * 0.22 * speedK
      })
    }
    if (runeBaseRef.current) {
      runeBaseRef.current.rotation.z = t * (0.28 + level * 0.08) * speedK
    }
    if (sunAuraMeshRef.current) {
      sunAuraMeshRef.current.rotation.z = -t * 0.22
    }
  })

  const lvl = level
  const br = branch
  const runeTex =
    type === 'fire'
      ? assets.fireRuneTex
      : type === 'ice' || type === 'sniper'
        ? assets.iceRuneTex
        : type === 'zap'
          ? assets.zapRuneTex
          : assets.sunRuneTex
  const runeSize = 2.45 + (lvl - 1) * 0.14

  return (
    <group ref={rootScaleRef}>
      {/* Soft Ground Contact Shadow anchoring every tower firmly to the terrain */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.18, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>

      {/* Hand-Painted Rotating Elemental Arcane Pedestal Medallion beneath every tower! */}
      <mesh
        ref={runeBaseRef}
        position={[0, 0.042, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[runeSize, runeSize]} />
        <meshBasicMaterial
          map={runeTex}
          transparent
          opacity={Math.min(0.95, 0.52 + lvl * 0.09 + (isBoosted ? 0.2 : 0))}
          depthWrite={false}
        />
      </mesh>

      {/* ================================================================== */}
      {/* 1. FIRE CANNON: Sculpted Lathe Naval Cannon + Extruded Carriage    */}
      {/* ================================================================== */}
      {type === 'fire' && (
        <group>
          {/* Planked timber artillery turntable deck resting at Y = 0 */}
          <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.96, 1.04, 0.22, 12]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.24, 0]} receiveShadow>
            <cylinderGeometry args={[0.88, 0.92, 0.06, 12]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              roughness={0.8}
            />
          </mesh>
          {/* Forged iron turntable track ring + outer corner stone pedestals with twin soul-ember braziers (100% clear of 360° swivel!) */}
          <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.86, 0.04, 8, 20]} />
            <meshStandardMaterial
              map={br === 'coin_flame' ? assets.brassTex : assets.wroughtIronTex}
              color={br === 'coin_flame' ? '#f5d076' : '#334155'}
              metalness={0.8}
              roughness={0.3}
            />
          </mesh>
          {[-0.84, 0.84].map((bx, bi) => (
            <group key={`sbz-${bi}`} position={[bx, 0, 0.62]}>
              <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.14, 0.18, 0.28, 8]} />
                <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
              </mesh>
              <mesh position={[0, 0.36, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.06, 0.2, 6]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
              <mesh geometry={assets.flameGeom} position={[0, 0.46, 0]} scale={0.42}>
                <meshStandardMaterial
                  color="#fef08a"
                  emissive={br === 'coin_flame' ? '#eab308' : '#f97316'}
                  emissiveIntensity={2.2}
                />
              </mesh>
            </group>
          ))}

          {/* Pyramid of cannonballs OR overflowing gold chest seated on outer rear ledge (zero swivel clipping!) */}
          {br === 'coin_flame' ? (
            <group position={[-0.78, 0.0, -0.68]} rotation={[0, 0.55, 0]}>
              <mesh position={[0, 0.14, 0]} castShadow>
                <boxGeometry args={[0.42, 0.28, 0.28]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.31, 0]}>
                <boxGeometry args={[0.36, 0.09, 0.22]} />
                <meshStandardMaterial
                  color="#fde047"
                  emissive="#eab308"
                  emissiveIntensity={1.6}
                  metalness={0.65}
                />
              </mesh>
            </group>
          ) : (
            <group position={[-0.84, 0.13, -0.64]}>
              <mesh position={[0, 0, 0]} castShadow>
                <sphereGeometry args={[0.12, 10, 10]} />
                <meshStandardMaterial map={assets.metalTex} metalness={0.82} roughness={0.32} />
              </mesh>
              <mesh position={[0.22, 0, 0.06]} castShadow>
                <sphereGeometry args={[0.12, 10, 10]} />
                <meshStandardMaterial map={assets.metalTex} metalness={0.82} roughness={0.32} />
              </mesh>
              <mesh position={[0.11, 0.18, 0.02]} castShadow>
                <sphereGeometry args={[0.12, 10, 10]} />
                <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.3} />
              </mesh>
            </group>
          )}

          {/* Swiveling Artillery Carriage & Lathe-Turned Cannon Barrel */}
          <group ref={turretRef} position={[0, 0.27, 0]}>
            {/* Extruded Stepped Naval Gun-Carriage Side Cheeks */}
            <mesh
              geometry={assets.carriageCheekGeom}
              position={[-0.36, 0.38, -0.04]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.woodTex}
                bumpMap={assets.woodBump}
                bumpScale={0.04}
                color={lvl >= 4 ? '#9c6644' : '#ffffff'}
                roughness={0.8}
              />
            </mesh>
            <mesh
              geometry={assets.carriageCheekGeom}
              position={[0.36, 0.38, -0.04]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.woodTex}
                bumpMap={assets.woodBump}
                bumpScale={0.04}
                color={lvl >= 4 ? '#9c6644' : '#ffffff'}
                roughness={0.8}
              />
            </mesh>
            {/* Front & rear wooden axle transoms */}
            <mesh position={[0, 0.28, 0.26]} castShadow>
              <boxGeometry args={[0.88, 0.12, 0.14]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.25, -0.36]} castShadow>
              <boxGeometry args={[0.88, 0.12, 0.14]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
            </mesh>

            {/* 4 Authentic 8-Spoke Artillery Wheels resting strictly tangent to the turntable deck! */}
            <SpokedCannonWheel
              position={[-0.48, 0.286, 0.26]}
              radius={0.25}
              woodTex={assets.woodTex}
            />
            <SpokedCannonWheel
              position={[0.48, 0.286, 0.26]}
              radius={0.25}
              woodTex={assets.woodTex}
            />
            <SpokedCannonWheel
              position={[-0.48, 0.256, -0.36]}
              radius={0.22}
              woodTex={assets.woodTex}
            />
            <SpokedCannonWheel
              position={[0.48, 0.256, -0.36]}
              radius={0.22}
              woodTex={assets.woodTex}
            />

            {/* Level 2+ Riveted Front Blast Shield */}
            {lvl >= 2 && (
              <mesh position={[0, 0.64, 0.36]} rotation={[-0.18, 0, 0]} castShadow>
                <boxGeometry args={[0.96, 0.54, 0.08]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color={
                    br === 'coin_flame' ? '#eab308' : br === 'big_flame' ? '#991b1b' : '#94a3b8'
                  }
                  metalness={0.78}
                  roughness={0.32}
                />
              </mesh>
            )}

            {/* Recoiling Lathe-Turned Cannon Barrel(s) OR Alchemist Gold Kettle */}
            <group ref={recoilBarrelRef} position={[0, 0.68, 0]}>
              {br === 'coin_flame' ? (
                <group>
                  {/* Sculpted Cast-Iron Alchemist Kettle Belly */}
                  <mesh
                    geometry={assets.cauldronGeom}
                    position={[0, -0.18, -0.16]}
                    scale={1 + (lvl - 3) * 0.12}
                    castShadow
                  >
                    <meshStandardMaterial
                      map={assets.metalTex}
                      color="#475569"
                      metalness={0.8}
                      roughness={0.28}
                    />
                  </mesh>
                  {/* Bubbling molten gold surface strictly fitted inside rolled kettle rim */}
                  <mesh position={[0, -0.18 + 0.65 * (1 + (lvl - 3) * 0.12), -0.16]}>
                    <cylinderGeometry
                      args={[
                        0.33 * (1 + (lvl - 3) * 0.12),
                        0.33 * (1 + (lvl - 3) * 0.12),
                        0.07,
                        14,
                      ]}
                    />
                    <meshStandardMaterial
                      color="#fef08a"
                      emissive="#eab308"
                      emissiveIntensity={2.3}
                    />
                  </mesh>
                  {/* Lathe-turned gilded brass blunderbuss barrel */}
                  <mesh
                    geometry={assets.cannonBarrelGeom}
                    position={[0, 0.16, 0.54]}
                    rotation={[Math.PI / 2 - 0.1, 0, 0]}
                    scale={[1.15, 0.85, 1.15]}
                    castShadow
                  >
                    <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
                  </mesh>
                  {lvl >= 4 && (
                    <>
                      <mesh
                        geometry={assets.cannonBarrelGeom}
                        position={[-0.36, 0.18, 0.42]}
                        rotation={[Math.PI / 2 - 0.1, 0, 0]}
                        scale={[0.58, 0.72, 0.58]}
                        castShadow
                      >
                        <meshStandardMaterial color="#facc15" metalness={0.88} roughness={0.18} />
                      </mesh>
                      <mesh
                        geometry={assets.cannonBarrelGeom}
                        position={[0.36, 0.18, 0.42]}
                        rotation={[Math.PI / 2 - 0.1, 0, 0]}
                        scale={[0.58, 0.72, 0.58]}
                        castShadow
                      >
                        <meshStandardMaterial color="#facc15" metalness={0.88} roughness={0.18} />
                      </mesh>
                    </>
                  )}
                  {lvl >= 5 && (
                    <group ref={spinARef} position={[0, 0.86, -0.16]}>
                      <mesh>
                        <torusGeometry args={[0.46, 0.06, 8, 20]} />
                        <meshStandardMaterial
                          color="#fde047"
                          emissive="#f59e0b"
                          emissiveIntensity={2.1}
                        />
                      </mesh>
                    </group>
                  )}
                </group>
              ) : (
                <group>
                  {lvl === 1 ? (
                    <mesh
                      geometry={assets.cannonBarrelGeom}
                      position={[0, 0.08, 0.24]}
                      rotation={[Math.PI / 2 - 0.14, 0, 0]}
                      scale={[1.05, 1.05, 1.05]}
                      castShadow
                    >
                      <meshStandardMaterial
                        map={assets.metalTex}
                        color="#4a5568"
                        metalness={0.62}
                        roughness={0.42}
                      />
                    </mesh>
                  ) : (
                    <>
                      <mesh
                        geometry={assets.cannonBarrelGeom}
                        position={[-0.2, 0.1, 0.28]}
                        rotation={[Math.PI / 2 - 0.12, 0, 0]}
                        scale={[0.92, 1.08 + (lvl - 2) * 0.08, 0.92]}
                        castShadow
                      >
                        <meshStandardMaterial
                          map={assets.metalTex}
                          color={lvl >= 3 ? '#992424' : '#4a5568'}
                          metalness={0.62}
                          roughness={0.42}
                        />
                      </mesh>
                      <mesh
                        geometry={assets.cannonBarrelGeom}
                        position={[0.2, 0.1, 0.28]}
                        rotation={[Math.PI / 2 - 0.12, 0, 0]}
                        scale={[0.92, 1.08 + (lvl - 2) * 0.08, 0.92]}
                        castShadow
                      >
                        <meshStandardMaterial
                          map={assets.metalTex}
                          color={lvl >= 3 ? '#992424' : '#4a5568'}
                          metalness={0.62}
                          roughness={0.42}
                        />
                      </mesh>
                    </>
                  )}
                  {/* Precision-fitted brass ghost-ward muzzle collar(s) + glowing molten bore(s) at exact barrel tips! */}
                  {(() => {
                    const scaleY = lvl === 1 ? 1.05 : 1.08 + (lvl - 2) * 0.08
                    const tilt = lvl === 1 ? 0.14 : 0.12
                    const baseY = lvl === 1 ? 0.08 : 0.1
                    const baseZ = lvl === 1 ? 0.24 : 0.28
                    const mY = baseY + 0.56 * scaleY * Math.sin(tilt)
                    const mZ = baseZ + 0.56 * scaleY * Math.cos(tilt)
                    const xs = lvl === 1 ? [0] : [-0.2, 0.2]
                    return (
                      <>
                        {xs.map((bx, bi) => (
                          <group key={`mz-${bi}`} position={[bx, mY, mZ]} rotation={[-tilt, 0, 0]}>
                            <mesh>
                              <torusGeometry args={[lvl === 1 ? 0.2 : 0.175, 0.036, 8, 16]} />
                              <meshStandardMaterial
                                map={assets.brassTex}
                                metalness={0.84}
                                roughness={0.24}
                              />
                            </mesh>
                            <mesh position={[0, 0, -0.02]}>
                              <sphereGeometry args={[lvl === 1 ? 0.11 : 0.095, 10, 10]} />
                              <meshBasicMaterial color="#fef08a" />
                            </mesh>
                          </group>
                        ))}
                        <mesh
                          ref={muzzleFlashRef}
                          position={[0, mY + 0.02, mZ + 0.22]}
                          visible={false}
                        >
                          <octahedronGeometry args={[0.38, 0]} />
                          <meshBasicMaterial color="#fef08a" transparent opacity={0.92} />
                        </mesh>
                      </>
                    )
                  })()}
                  {/* Mounted Gothic Spirit-Sight Lantern cleanly perched atop breech / Lv.3+ boiler! */}
                  <mesh
                    geometry={assets.victorianLanternGeom}
                    position={[0, lvl >= 3 ? 0.56 : 0.42, lvl >= 3 ? -0.34 : -0.06]}
                    scale={0.58}
                  >
                    <meshStandardMaterial
                      color="#fef08a"
                      emissive="#fb923c"
                      emissiveIntensity={2.1}
                    />
                  </mesh>

                  {lvl >= 3 && (
                    <group>
                      {/* Riveted rear siege furnace boiler */}
                      <mesh position={[0, 0.18, -0.36]} castShadow>
                        <boxGeometry args={[0.68, 0.48, 0.54]} />
                        <meshStandardMaterial
                          map={assets.metalTex}
                          color="#7f1d1d"
                          metalness={0.75}
                          roughness={0.35}
                        />
                      </mesh>
                      <mesh position={[-0.26, 0.56, 0.15]} rotation={[-0.4, 0, 0.35]} castShadow>
                        <coneGeometry args={[0.1, 0.46, 6]} />
                        <meshStandardMaterial color="#fbbf24" metalness={0.82} roughness={0.24} />
                      </mesh>
                      <mesh position={[0.26, 0.56, 0.15]} rotation={[-0.4, 0, -0.35]} castShadow>
                        <coneGeometry args={[0.1, 0.46, 6]} />
                        <meshStandardMaterial color="#fbbf24" metalness={0.82} roughness={0.24} />
                      </mesh>
                    </group>
                  )}

                  {lvl >= 4 && (
                    <>
                      <mesh position={[-0.28, 0.72, -0.4]} castShadow>
                        <cylinderGeometry args={[0.09, 0.13, 0.7, 10]} />
                        <meshStandardMaterial
                          map={assets.metalTex}
                          metalness={0.8}
                          roughness={0.3}
                        />
                      </mesh>
                      <mesh position={[0.28, 0.72, -0.4]} castShadow>
                        <cylinderGeometry args={[0.09, 0.13, 0.7, 10]} />
                        <meshStandardMaterial
                          map={assets.metalTex}
                          metalness={0.8}
                          roughness={0.3}
                        />
                      </mesh>
                      <mesh position={[-0.28, 1.1, -0.4]}>
                        <sphereGeometry args={[0.13, 8, 8]} />
                        <meshStandardMaterial
                          color="#fb923c"
                          emissive="#ef4444"
                          emissiveIntensity={2.2}
                        />
                      </mesh>
                      <mesh position={[0.28, 1.1, -0.4]}>
                        <sphereGeometry args={[0.13, 8, 8]} />
                        <meshStandardMaterial
                          color="#fb923c"
                          emissive="#ef4444"
                          emissiveIntensity={2.2}
                        />
                      </mesh>
                    </>
                  )}

                  {lvl >= 5 && (
                    <>
                      <mesh position={[-0.66, 0.54, -0.15]} rotation={[0.2, 0.3, 0.65]} castShadow>
                        <boxGeometry args={[0.76, 0.08, 0.5]} />
                        <meshStandardMaterial
                          color="#ef4444"
                          emissive="#f97316"
                          emissiveIntensity={1.6}
                          metalness={0.55}
                        />
                      </mesh>
                      <mesh position={[0.66, 0.54, -0.15]} rotation={[0.2, -0.3, -0.65]} castShadow>
                        <boxGeometry args={[0.76, 0.08, 0.5]} />
                        <meshStandardMaterial
                          color="#ef4444"
                          emissive="#f97316"
                          emissiveIntensity={1.6}
                          metalness={0.55}
                        />
                      </mesh>
                    </>
                  )}
                </group>
              )}
            </group>
          </group>
        </group>
      )}

      {/* ================================================================== */}
      {/* 2. ICE CLOCK: Ashlar Stone Clocktower + Real Roman Dials + Lathe Bell */}
      {/* ================================================================== */}
      {type === 'ice' && (
        <group>
          {/* Carved stone snowy foundation plinth resting at Y = 0 */}
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.66, 0.32, 1.66]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.06}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[1.7, 0.06, 1.7]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.42} />
          </mesh>

          {br === 'weak_ice' ? (
            /* PATH B: DUTCH FROST WINDMILL TOWER (Lv.3..5) */
            <group>
              <mesh position={[0, 1.28, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.56, 0.8, 1.9, 10]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.06}
                  roughness={0.82}
                />
              </mesh>
              {/* Timber balcony catwalk with rail cleanly seated below rotating sails */}
              <mesh position={[0, 1.18, 0]} castShadow>
                <cylinderGeometry args={[0.86, 0.78, 0.14, 10]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
              </mesh>
              <mesh position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.84, 0.035, 6, 16]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
              </mesh>
              {/* Sculpted curved cupola windmill cap */}
              <mesh
                geometry={assets.cupolaRoofGeom}
                position={[0, 2.2, 0]}
                scale={[1.25, 1.2, 1.25]}
                castShadow
              >
                <meshStandardMaterial
                  map={assets.slateRoofTex}
                  bumpMap={assets.slateRoofBump}
                  bumpScale={0.04}
                  color="#38bdf8"
                  roughness={0.48}
                  metalness={0.32}
                />
              </mesh>
              {/* Rotating 4-Blade (or 6-Blade Lv.4+) Lattice Frost Windmill Sails cleanly proud of balcony! */}
              <group ref={turretRef} position={[0, 1.88, 0]}>
                <mesh position={[0, 0, 0.68]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.11, 0.64, 10]} />
                  <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
                </mesh>
                <group ref={spinARef} position={[0, 0, 0.98]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.15, 0.15, 0.26, 10]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
                  </mesh>
                  {(lvl >= 4 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).map((k, _, arr) => {
                    const ang = (k * Math.PI * 2) / arr.length
                    return (
                      <group key={`bl-${k}`} rotation={[0, 0, ang]}>
                        <mesh position={[0, 0.62, 0]} castShadow>
                          <boxGeometry args={[0.075, 1.18, 0.055]} />
                          <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
                        </mesh>
                        <mesh position={[0.14, 0.68, 0.02]}>
                          <boxGeometry args={[0.26, 0.9, 0.03]} />
                          <meshStandardMaterial
                            color="#bae6fd"
                            emissive="#38bdf8"
                            emissiveIntensity={0.9 + (lvl - 3) * 0.4}
                            transparent
                            opacity={0.92}
                          />
                        </mesh>
                      </group>
                    )
                  })}
                </group>
              </group>
              {lvl >= 5 &&
                [0, 1, 2, 3, 4, 5].map((k) => {
                  const a = (k * Math.PI) / 3
                  return (
                    <mesh key={`ch-${k}`} position={[Math.cos(a) * 0.78, 1.48, Math.sin(a) * 0.78]}>
                      <cylinderGeometry args={[0.04, 0.04, 0.58, 8]} />
                      <meshStandardMaterial
                        color="#e0f2fe"
                        emissive="#22d3ee"
                        emissiveIntensity={1.9}
                      />
                    </mesh>
                  )
                })}
            </group>
          ) : (
            /* BASE (Lv.1-2) & PATH A: VICTORIAN ICE CLOCKTOWER -> WINTER SPIRE (Lv.3-5) */
            <group>
              {/* Ashlar Stone Clock-House with Real Roman-Numeral Clock Faces on ALL 4 SIDES! */}
              {lvl >= 2 && (
                <group>
                  <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
                    <boxGeometry args={[1.32, 1.26, 1.32]} />
                    <meshStandardMaterial
                      map={assets.stoneTex}
                      bumpMap={assets.stoneBump}
                      bumpScale={0.06}
                      color={lvl >= 3 ? '#bae6fd' : '#e2e8f0'}
                      roughness={0.8}
                    />
                  </mesh>
                  {/* Stone corner quoins */}
                  {[
                    [-0.65, 0.94, 0.65],
                    [0.65, 0.94, 0.65],
                    [-0.65, 0.94, -0.65],
                    [0.65, 0.94, -0.65],
                  ].map((qp, i) => (
                    <mesh key={`cq-${i}`} position={qp as [number, number, number]} castShadow>
                      <boxGeometry args={[0.14, 1.28, 0.14]} />
                      <meshStandardMaterial color="#94a3b8" roughness={0.78} />
                    </mesh>
                  ))}
                  {/* 4-Sided Illuminated Roman Numeral Clock Dials with Brass Bezels */}
                  <group ref={clockHandsRef}>
                    {[
                      { pos: [0, 1.04, 0.67] as [number, number, number], rotY: 0 },
                      { pos: [0, 1.04, -0.67] as [number, number, number], rotY: Math.PI },
                      { pos: [0.67, 1.04, 0] as [number, number, number], rotY: Math.PI / 2 },
                      { pos: [-0.67, 1.04, 0] as [number, number, number], rotY: -Math.PI / 2 },
                    ].map((face, fi) => (
                      <group key={`cf-${fi}`} position={face.pos} rotation={[0, face.rotY, 0]}>
                        <mesh>
                          <circleGeometry args={[0.42, 22]} />
                          <meshStandardMaterial
                            map={assets.clockFaceTex}
                            emissive="#bae6fd"
                            emissiveIntensity={0.45}
                          />
                        </mesh>
                        <mesh>
                          <torusGeometry args={[0.42, 0.048, 8, 22]} />
                          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.24} />
                        </mesh>
                        <mesh position={[0, 0, 0.02]}>
                          <boxGeometry args={[0.04, 0.3, 0.02]} />
                          <meshBasicMaterial color="#0f172a" />
                        </mesh>
                        <mesh position={[0, 0, 0.03]}>
                          <boxGeometry args={[0.055, 0.2, 0.02]} />
                          <meshBasicMaterial color="#1e293b" />
                        </mesh>
                      </group>
                    ))}
                  </group>
                </group>
              )}

              {/* Open 4-Post Timber/Frost Bell Chamber holding True Lathe-Sculpted Church Bell! */}
              <group position={[0, lvl >= 2 ? 1.56 : 0.34, 0]}>
                {[
                  [-0.52, 0.56, 0.52],
                  [0.52, 0.56, 0.52],
                  [-0.52, 0.56, -0.52],
                  [0.52, 0.56, -0.52],
                ].map((cp, i) => (
                  <mesh key={`bp-${i}`} position={cp as [number, number, number]} castShadow>
                    <boxGeometry args={[0.16, 1.16, 0.16]} />
                    <meshStandardMaterial
                      map={lvl >= 3 ? assets.stoneTex : assets.woodTex}
                      color={lvl >= 3 ? '#bae6fd' : '#ffffff'}
                      roughness={0.74}
                    />
                  </mesh>
                ))}
                {/* Heavy timber yoke beam */}
                <mesh position={[0, 1.08, 0]} castShadow>
                  <boxGeometry args={[1.22, 0.15, 0.2]} />
                  <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
                </mesh>

                {/* Physically Swinging Lathe-Turned Flared Church Bell with Clapper! */}
                <group ref={swingBellRef} position={[0, 1.02, 0]}>
                  <mesh
                    geometry={assets.churchBellGeom}
                    position={[0, -0.68, 0]}
                    scale={1.06}
                    castShadow
                  >
                    <meshStandardMaterial
                      map={assets.brassTex}
                      color={lvl >= 3 ? '#93c5fd' : '#f5d076'}
                      emissive={lvl >= 3 ? '#38bdf8' : '#0284c7'}
                      emissiveIntensity={lvl >= 3 ? 1.4 : 0.38}
                      metalness={0.78}
                      roughness={0.26}
                    />
                  </mesh>
                  <mesh position={[0, -0.72, 0]}>
                    <sphereGeometry args={[0.11, 10, 10]} />
                    <meshStandardMaterial
                      color="#e0f2fe"
                      emissive="#38bdf8"
                      emissiveIntensity={2.0}
                    />
                  </mesh>
                </group>

                {/* Steep Gothic Belfry Spire Roof anchored cleanly at eaves Y = 1.14 regardless of Lv.4–5 spire height! */}
                {(() => {
                  const roofH = 1.2 + (lvl >= 4 ? 0.55 : 0)
                  const roofTipY = 1.14 + roofH
                  return (
                    <>
                      <mesh
                        position={[0, 1.14 + roofH * 0.5, 0]}
                        rotation={[0, Math.PI / 4, 0]}
                        castShadow
                      >
                        <coneGeometry args={[1.18, roofH, 4]} />
                        <meshStandardMaterial
                          map={assets.slateRoofTex}
                          bumpMap={assets.slateRoofBump}
                          bumpScale={0.04}
                          color={lvl >= 3 ? '#38bdf8' : '#7a87a8'}
                          roughness={0.62}
                          metalness={0.18}
                        />
                      </mesh>
                      {/* Gothic Iron Belfry Finial Cross perched cleanly atop spire peak */}
                      <mesh position={[0, roofTipY + 0.18, 0]}>
                        <cylinderGeometry args={[0.02, 0.04, 0.44, 6]} />
                        <meshStandardMaterial
                          map={assets.wroughtIronTex}
                          metalness={0.82}
                          roughness={0.28}
                        />
                      </mesh>
                      <mesh position={[0, roofTipY + 0.24, 0]}>
                        <boxGeometry args={[0.24, 0.036, 0.036]} />
                        <meshStandardMaterial
                          map={assets.wroughtIronTex}
                          metalness={0.82}
                          roughness={0.28}
                        />
                      </mesh>
                      {/* 4 Hanging Glacial Icicle Pendants attached cleanly to roof corner eaves */}
                      {[
                        [-0.76, 0.99, 0.76],
                        [0.76, 0.99, 0.76],
                        [-0.76, 0.99, -0.76],
                        [0.76, 0.99, -0.76],
                      ].map((ip, ii) => (
                        <mesh
                          key={`ic-${ii}`}
                          position={ip as [number, number, number]}
                          rotation={[Math.PI, 0, 0]}
                        >
                          <coneGeometry args={[0.06, 0.3, 5]} />
                          <meshStandardMaterial
                            color="#e0f2fe"
                            emissive="#38bdf8"
                            emissiveIntensity={1.2}
                            roughness={0.2}
                          />
                        </mesh>
                      ))}
                      {lvl >= 5 && (
                        <group ref={spinBRef} position={[0, roofTipY + 0.56, 0]}>
                          {[0, 1, 2].map((k) => (
                            <mesh key={`sf-${k}`} rotation={[0, (k * Math.PI) / 3, 0]}>
                              <boxGeometry args={[0.96, 0.1, 0.1]} />
                              <meshStandardMaterial
                                color="#f0f9ff"
                                emissive="#38bdf8"
                                emissiveIntensity={2.2}
                              />
                            </mesh>
                          ))}
                        </group>
                      )}
                    </>
                  )
                })()}

                {lvl >= 4 &&
                  [-0.86, 0.86].map((sx, idx) => (
                    <group key={`ms-${idx}`} position={[sx, -0.3, 0]}>
                      <mesh position={[0, 0.45, 0]} castShadow>
                        <cylinderGeometry args={[0.18, 0.24, 0.9, 8]} />
                        <meshStandardMaterial
                          map={assets.stoneTex}
                          color="#bae6fd"
                          roughness={0.45}
                        />
                      </mesh>
                      <mesh position={[0, 1.18, 0]} castShadow>
                        <coneGeometry args={[0.26, 0.64, 8]} />
                        <meshStandardMaterial
                          color="#e0f2fe"
                          emissive="#38bdf8"
                          emissiveIntensity={1.1}
                        />
                      </mesh>
                    </group>
                  ))}
              </group>
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* 3. SPARK COIL: Helical Copper Tube Coil + Porcelain Insulator + Lab */}
      {/* ================================================================== */}
      {type === 'zap' && (
        <group>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.68, 0.24, 1.68]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              roughness={0.86}
            />
          </mesh>

          {br === 'boss_beam' ? (
            /* PATH B: RIVETED BRASS ASTRONOMICAL RAY OBSERVATORY (Lv.3..5) */
            <group>
              <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.76, 0.84, 0.98, 16]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.05}
                  color="#94a3b8"
                  roughness={0.72}
                />
              </mesh>
              {/* Twin glowing magenta plasma condenser cylinders mounted cleanly outside stone drum with brass collars */}
              {[-0.9, 0.9].map((tx, idx) => (
                <group key={`pt-${idx}`} position={[tx, 0.72, 0]}>
                  <mesh position={[tx > 0 ? -0.14 : 0.14, 0.12, 0]}>
                    <boxGeometry args={[0.22, 0.08, 0.12]} />
                    <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
                  </mesh>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.16, 0.16, 0.76, 12]} />
                    <meshStandardMaterial
                      color="#f472b6"
                      emissive="#db2777"
                      emissiveIntensity={1.9}
                    />
                  </mesh>
                  <mesh position={[0, 0.4, 0]}>
                    <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
                    <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.22} />
                  </mesh>
                  <mesh position={[0, -0.4, 0]}>
                    <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
                    <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.22} />
                  </mesh>
                </group>
              ))}
              {/* Rotating Riveted Brass Observatory Dome + Stepped Telescope Ray Cannon */}
              <group ref={turretRef} position={[0, 1.24, 0]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.74, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                  <meshStandardMaterial
                    map={assets.metalTex}
                    color="#c98528"
                    metalness={0.7}
                    roughness={0.34}
                  />
                </mesh>
                <group ref={recoilBarrelRef} position={[0, 0.28, 0.2]}>
                  <mesh
                    geometry={assets.cannonBarrelGeom}
                    position={[0, 0, 0.62]}
                    rotation={[Math.PI / 2, 0, 0]}
                    scale={[0.82, 1.15 + (lvl - 3) * 0.16, 0.82]}
                    castShadow
                  >
                    <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.18} />
                  </mesh>
                  <mesh position={[0, 0, 1.25 + (lvl - 3) * 0.18]}>
                    <sphereGeometry args={[0.18, 12, 12]} />
                    <meshStandardMaterial
                      color="#fbcfe8"
                      emissive="#ec4899"
                      emissiveIntensity={2.6}
                    />
                  </mesh>
                  {lvl >= 4 && (
                    <mesh position={[0, 0, 0.88]}>
                      <torusGeometry args={[0.32, 0.048, 8, 18]} />
                      <meshStandardMaterial
                        color="#f472b6"
                        emissive="#db2777"
                        emissiveIntensity={2.1}
                      />
                    </mesh>
                  )}
                </group>
                {lvl >= 5 && (
                  <group ref={spinBRef} position={[0, 0.48, 0]}>
                    <mesh rotation={[0.5, 0, 0]}>
                      <torusGeometry args={[0.98, 0.055, 8, 24]} />
                      <meshStandardMaterial
                        color="#f472b6"
                        emissive="#a855f7"
                        emissiveIntensity={2.2}
                      />
                    </mesh>
                  </group>
                )}
              </group>
            </group>
          ) : (
            /* BASE (Lv.1-2) & PATH A: VICTORIAN GENERATOR SHACK -> STORM LATTICE PYLON (Lv.3-5) */
            <group>
              {/* Riveted metal & timber generator house */}
              <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.2, 0.94, 1.1]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#94a3b8"
                  metalness={0.55}
                  roughness={0.52}
                />
              </mesh>
              <mesh position={[0, 1.24, 0]} rotation={[0, 0, 0.1]} castShadow>
                <boxGeometry args={[1.4, 0.12, 1.26]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#64748b"
                  metalness={0.72}
                  roughness={0.38}
                />
              </mesh>
              {/* Glowing Glass Leyden Battery Jars with brass caps */}
              {[-0.72, ...(lvl >= 2 ? [0.72] : [])].map((jx, idx) => (
                <group key={`lj-${idx}`} position={[jx, 0.56, 0.34]}>
                  <mesh>
                    <cylinderGeometry args={[0.15, 0.15, 0.54, 12]} />
                    <meshStandardMaterial
                      color="#d8b4fe"
                      emissive="#a855f7"
                      emissiveIntensity={2.0}
                    />
                  </mesh>
                  <mesh position={[0, 0.29, 0]}>
                    <cylinderGeometry args={[0.17, 0.17, 0.06, 10]} />
                    <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.22} />
                  </mesh>
                </group>
              ))}
              {/* Lv.2+ Spinning Brass Dynamo Flywheel */}
              {lvl >= 2 && (
                <group ref={spinARef} position={[0.66, 0.72, -0.18]} rotation={[0, Math.PI / 2, 0]}>
                  <mesh>
                    <torusGeometry args={[0.31, 0.055, 8, 16]} />
                    <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.22} />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[0.58, 0.06, 0.05]} />
                    <meshStandardMaterial color="#f59e0b" metalness={0.82} />
                  </mesh>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <boxGeometry args={[0.58, 0.06, 0.05]} />
                    <meshStandardMaterial color="#f59e0b" metalness={0.82} />
                  </mesh>
                </group>
              )}

              {/* Horizontal riveted iron mounting collar bridging pitched roof cleanly to vertical coil/pylon */}
              <mesh position={[0, 1.28, 0]} castShadow>
                <cylinderGeometry args={[0.52, 0.58, 0.16, 12]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#334155"
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>

              {/* True Ribbed Porcelain Insulator + Helical Copper Coil (Lv.1-2) OR Tall Storm Pylon (Lv.3-5) */}
              {lvl <= 2 ? (
                <group ref={turretRef} position={[0, 1.35, 0]}>
                  <mesh geometry={assets.insulatorGeom} scale={[0.92, 0.95, 0.92]} castShadow>
                    <meshStandardMaterial
                      map={assets.porcelainTex}
                      roughness={0.32}
                      metalness={0.06}
                    />
                  </mesh>
                  <mesh geometry={assets.helixCoilGeom} castShadow>
                    <meshStandardMaterial
                      map={assets.brassTex}
                      color="#e09042"
                      metalness={0.74}
                      roughness={0.3}
                    />
                  </mesh>
                  {/* Wardenclyffe Torus Terminal Crown + Glowing Plasma Orb */}
                  <mesh position={[0, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.26, 0.08, 10, 20]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, 1.18, 0]}>
                    <sphereGeometry args={[0.2, 12, 12]} />
                    <meshStandardMaterial
                      color="#f3e8ff"
                      emissive="#a855f7"
                      emissiveIntensity={2.6}
                    />
                  </mesh>
                  {/* Orbiting Brass Seance Astrolabe Containment Ring around Plasma Orb */}
                  <group ref={spinBRef} position={[0, 1.18, 0]}>
                    <mesh rotation={[0.55, 0, 0]}>
                      <torusGeometry args={[0.38, 0.028, 8, 20]} />
                      <meshStandardMaterial
                        map={assets.brassTex}
                        metalness={0.84}
                        roughness={0.24}
                      />
                    </mesh>
                  </group>
                </group>
              ) : (
                (() => {
                  const pylonH = 1.82 + (lvl - 3) * 0.3
                  return (
                    <group position={[0, 1.35, 0]}>
                      {[
                        [-0.32, pylonH * 0.5, 0.32],
                        [0.32, pylonH * 0.5, 0.32],
                        [-0.32, pylonH * 0.5, -0.32],
                        [0.32, pylonH * 0.5, -0.32],
                      ].map((lp, i) => (
                        <mesh
                          key={`lt-${i}`}
                          position={lp as [number, number, number]}
                          rotation={[lp[2] > 0 ? -0.11 : 0.11, 0, lp[0] > 0 ? 0.11 : -0.11]}
                          castShadow
                        >
                          <cylinderGeometry args={[0.045, 0.068, pylonH, 8]} />
                          <meshStandardMaterial
                            map={assets.metalTex}
                            metalness={0.82}
                            roughness={0.28}
                          />
                        </mesh>
                      ))}
                      {/* Horizontal Structural Lattice Rings */}
                      {[0.38, 0.74].map((u, ri) => (
                        <mesh
                          key={`lr-${ri}`}
                          position={[0, pylonH * u, 0]}
                          rotation={[Math.PI / 2, 0, 0]}
                        >
                          <torusGeometry args={[0.42 - u * 0.14, 0.032, 6, 16]} />
                          <meshStandardMaterial
                            map={assets.wroughtIronTex}
                            metalness={0.8}
                            roughness={0.3}
                          />
                        </mesh>
                      ))}
                      {/* True 3D Helical Copper Coil nested cleanly inside lattice tower */}
                      <mesh
                        geometry={assets.helixCoilGeom}
                        position={[0, 0.35, 0]}
                        scale={[0.8, 1.15 + (lvl - 3) * 0.24, 0.8]}
                        castShadow
                      >
                        <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.18} />
                      </mesh>
                      <group ref={spinBRef} position={[0, pylonH + 0.16, 0]}>
                        <mesh>
                          <sphereGeometry args={[0.28 + (lvl - 3) * 0.04, 14, 14]} />
                          <meshStandardMaterial
                            color="#f3e8ff"
                            emissive="#a855f7"
                            emissiveIntensity={2.8}
                          />
                        </mesh>
                        <mesh>
                          <boxGeometry args={[1.18 + (lvl - 3) * 0.24, 0.075, 0.075]} />
                          <meshStandardMaterial color="#d97706" metalness={0.85} />
                        </mesh>
                        {[-0.6 - (lvl - 3) * 0.12, 0.6 + (lvl - 3) * 0.12].map((ox, i) => (
                          <mesh key={`so-${i}`} position={[ox, 0, 0]}>
                            <sphereGeometry args={[0.14, 10, 10]} />
                            <meshStandardMaterial
                              color="#67e8f9"
                              emissive="#38bdf8"
                              emissiveIntensity={2.4}
                            />
                          </mesh>
                        ))}
                      </group>
                    </group>
                  )
                })()
              )}
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* 4. SPIRIT LANTERN SHRINE: 8-Way Gothic Exorcist Lantern & Censer   */}
      {/* ================================================================== */}
      {type === 'sun' && (
        <group>
          {/* Stepped Octagonal Carved Ashlar Crypt Pedestal resting cleanly at Y = 0 */}
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.96, 1.08, 0.28, 8]} />
            <meshStandardMaterial
              map={assets.mossStoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.06}
              roughness={0.88}
              metalness={0}
            />
          </mesh>
          <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.78, 0.88, 0.2, 8]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color={br === 'team_light' ? '#e5dfed' : '#94a3b8'}
              roughness={0.82}
            />
          </mesh>
          {/* Fluted Stone Sanctuary Stem */}
          <mesh position={[0, 0.66, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.46, 0.62, 0.48, 8]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              color={br === 'team_light' ? '#d8d2e0' : '#475569'}
              roughness={0.82}
            />
          </mesh>

          {/* 4 Corner Wax Vigil Candles & Iron Saucers seated cleanly on the outer octagonal stone step ledge! */}
          {[0, 1, 2, 3].map((ci) => {
            const a = (ci * Math.PI) / 2 + Math.PI / 4
            return (
              <group key={`vc-${ci}`} position={[Math.cos(a) * 0.9, 0.28, Math.sin(a) * 0.9]}>
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.085, 0.07, 0.04, 8]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    metalness={0.76}
                    roughness={0.34}
                  />
                </mesh>
                <mesh position={[0, 0.16, 0]} castShadow>
                  <cylinderGeometry args={[0.048, 0.056, 0.24, 8]} />
                  <meshStandardMaterial map={assets.boneTex} roughness={0.68} />
                </mesh>
                <mesh geometry={assets.flameGeom} position={[0, 0.29, 0]} scale={0.34}>
                  <meshStandardMaterial
                    color="#fef08a"
                    emissive="#f59e0b"
                    emissiveIntensity={2.3}
                  />
                </mesh>
              </group>
            )
          })}

          {/* Ornate Forged-Brass Radial Manifold Ring + 8/12/16-Way Spirit-Bolt Nozzles cleanly outside cage pillars! */}
          <group position={[0, 1.36, 0]}>
            <mesh position={[0, -0.44, 0]} castShadow>
              <cylinderGeometry args={[0.68, 0.56, 0.16, 8]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262438"
                metalness={0.72}
                roughness={0.36}
              />
            </mesh>
            {/* Horizontal Brass Collector Manifold Collar anchoring all radial firing nozzles */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.56, 0.052, 8, 24]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
            </mesh>
            {(() => {
              const nozzleCount = br === 'mega_blast' ? (lvl >= 5 ? 16 : 12) : 8
              return Array.from({ length: nozzleCount }, (_, ni) => {
                const ang = (ni * Math.PI * 2) / nozzleCount
                return (
                  <group
                    key={`noz-${ni}`}
                    position={[Math.cos(ang) * 0.64, 0, Math.sin(ang) * 0.64]}
                    rotation={[0, -ang, 0]}
                  >
                    <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
                      <cylinderGeometry args={[0.048, 0.072, 0.22, 8]} />
                      <meshStandardMaterial
                        map={assets.brassTex}
                        metalness={0.82}
                        roughness={0.26}
                      />
                    </mesh>
                    <mesh position={[0.12, 0, 0]}>
                      <sphereGeometry args={[0.045, 8, 8]} />
                      <meshBasicMaterial color={br === 'team_light' ? '#a7f3d0' : '#fef08a'} />
                    </mesh>
                  </group>
                )
              })
            })()}
          </group>

          {/* Ornate Gothic Wrought-Iron & Brass Spirit Lantern Cage (pillars tucked cleanly inside manifold ring!) */}
          <group position={[0, 0.94, 0]}>
            {(() => {
              const pillarCount = br === 'team_light' ? (lvl >= 5 ? 6 : 4) : 6
              const colH = 1.05 + (lvl - 1) * 0.1
              return Array.from({ length: pillarCount }, (_, pi) => {
                const a = (pi * Math.PI * 2) / pillarCount
                const rad = 0.48
                return (
                  <group
                    key={`glp-${pi}`}
                    position={[Math.cos(a) * rad, colH * 0.5, Math.sin(a) * rad]}
                  >
                    <mesh castShadow>
                      <cylinderGeometry args={[0.044, 0.056, colH, 8]} />
                      <meshStandardMaterial
                        map={br === 'team_light' ? assets.plasterTrimTex : assets.wroughtIronTex}
                        color={br === 'team_light' ? '#e5dfed' : '#2a2840'}
                        metalness={br === 'team_light' ? 0.1 : 0.76}
                        roughness={br === 'team_light' ? 0.55 : 0.34}
                      />
                    </mesh>
                    {lvl >= 2 && pi % 2 === 0 && (
                      <group position={[Math.cos(a) * 0.24, colH * 0.32, Math.sin(a) * 0.24]}>
                        <mesh
                          position={[-Math.cos(a) * 0.12, 0.1, -Math.sin(a) * 0.12]}
                          rotation={[0, -a, 0]}
                        >
                          <boxGeometry args={[0.24, 0.03, 0.03]} />
                          <meshStandardMaterial
                            map={assets.wroughtIronTex}
                            metalness={0.78}
                            roughness={0.34}
                          />
                        </mesh>
                        <mesh geometry={assets.victorianLanternGeom} scale={0.5}>
                          <meshStandardMaterial
                            color="#fef08a"
                            emissive="#f59e0b"
                            emissiveIntensity={2.1}
                          />
                        </mesh>
                      </group>
                    )}
                  </group>
                )
              })
            })()}

            {/* Translucent Amber/Emerald Spectral Glass Core Chamber */}
            <mesh position={[0, 0.54, 0]}>
              <cylinderGeometry args={[0.35, 0.38, 0.88, 12]} />
              <meshStandardMaterial
                color={br === 'team_light' ? '#a7f3d0' : '#fef08a'}
                emissive={br === 'team_light' ? '#34d399' : '#f59e0b'}
                emissiveIntensity={1.25}
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>

            {/* Blazing Levitating Soul-Flame Crystal + Counter-Rotating Brass Astrolabe Containment Rings! */}
            <group ref={spinBRef} position={[0, 0.56, 0]}>
              <mesh>
                <octahedronGeometry args={[0.24 + (lvl - 1) * 0.024, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={br === 'team_light' ? '#34d399' : '#fbbf24'}
                  emissiveIntensity={2.6}
                />
              </mesh>
              <mesh rotation={[0.55, 0, 0]}>
                <torusGeometry args={[0.34, 0.026, 8, 22]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh rotation={[-0.6, Math.PI / 2, 0]}>
                <torusGeometry args={[0.29, 0.022, 8, 22]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.85} roughness={0.22} />
              </mesh>
            </group>

            {/* Upper Gothic Cornice Crown + Sculpted Concave Witch's-Cap Slate Spire Roof! */}
            {(() => {
              const capY = 1.05 + (lvl - 1) * 0.1
              const spireScaleY = 0.64 + (lvl - 1) * 0.06
              const spireTipY = 0.06 + 2.34 * spireScaleY
              return (
                <group position={[0, capY, 0]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.74, 0.64, 0.14, 8]} />
                    <meshStandardMaterial
                      map={br === 'team_light' ? assets.brassTex : assets.wroughtIronTex}
                      metalness={0.78}
                      roughness={0.3}
                    />
                  </mesh>
                  <mesh
                    geometry={assets.victorianSpireGeom}
                    position={[0, 0.06, 0]}
                    scale={[0.76, spireScaleY, 0.76]}
                    castShadow
                  >
                    <meshStandardMaterial
                      map={br === 'team_light' ? assets.brassTex : assets.slateRoofTex}
                      bumpMap={assets.slateRoofBump}
                      bumpScale={0.04}
                      color={
                        br === 'mega_blast'
                          ? '#b45309'
                          : br === 'team_light'
                            ? '#f5d076'
                            : '#7b82a8'
                      }
                      metalness={br === 'team_light' ? 0.72 : 0.2}
                      roughness={br === 'team_light' ? 0.3 : 0.68}
                    />
                  </mesh>
                  {/* Branch A Lv.4+: Spinning Exorcism Censer Blade Halo floating cleanly ABOVE spire tip! */}
                  {br === 'mega_blast' && lvl >= 4 && (
                    <group position={[0, spireTipY + 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <group ref={spinARef}>
                        <mesh>
                          <torusGeometry args={[0.42, 0.032, 8, 20]} />
                          <meshStandardMaterial
                            map={assets.brassTex}
                            metalness={0.86}
                            roughness={0.22}
                          />
                        </mesh>
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
                          const a = (k * Math.PI) / 4
                          return (
                            <mesh
                              key={`exr-${k}`}
                              position={[Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0]}
                              rotation={[0, 0, a - Math.PI / 2]}
                            >
                              <coneGeometry args={[0.07, 0.32, 4]} />
                              <meshStandardMaterial
                                color="#fde047"
                                emissive="#f59e0b"
                                emissiveIntensity={2.2}
                              />
                            </mesh>
                          )
                        })}
                      </group>
                    </group>
                  )}
                  {/* Branch B Lv.3+: Floating Glowing All-Seeing Seance Sanctuary Eye Finial strictly ABOVE spire tip! */}
                  {br === 'team_light' && (
                    <group position={[0, spireTipY + 0.34, 0]}>
                      <mesh>
                        <torusGeometry args={[0.34, 0.042, 8, 20]} />
                        <meshStandardMaterial
                          map={assets.brassTex}
                          emissive="#eab308"
                          emissiveIntensity={1.2}
                          metalness={0.84}
                        />
                      </mesh>
                      <mesh>
                        <sphereGeometry args={[0.15, 12, 12]} />
                        <meshStandardMaterial
                          color="#dcfce7"
                          emissive="#34d399"
                          emissiveIntensity={2.5}
                        />
                      </mesh>
                    </group>
                  )}
                </group>
              )
            })()}
          </group>
        </group>
      )}

      {/* ================================================================== */}
      {/* 5. SILVER MARKSMAN: Victorian Belfry Watchtower + Silver Rifle     */}
      {/* ================================================================== */}
      {type === 'sniper' && (
        <group>
          {/* Octagonal stone watchtower base resting cleanly at Y = 0 */}
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.82, 0.94, 0.48, 8]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.06}
              roughness={0.86}
            />
          </mesh>
          {/* Tall dark-timber sniper perch legs & observation deck */}
          {[
            [-0.48, 1.1, 0.48],
            [0.48, 1.1, 0.48],
            [-0.48, 1.1, -0.48],
            [0.48, 1.1, -0.48],
          ].map((lp, i) => (
            <mesh key={`sp-${i}`} position={lp as [number, number, number]} castShadow>
              <boxGeometry args={[0.14, 1.4, 0.14]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
          ))}
          {/* Octagonal Watchtower Observation Deck so brass parapet & balusters sit 100% flush! */}
          <mesh position={[0, 1.84, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.84, 0.88, 0.16, 8]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.8} />
          </mesh>
          {/* Brass parapet railing with 8 grounded balusters + wall-bracketed Hunter's Lantern */}
          <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.76, 0.034, 8, 20]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.78} roughness={0.3} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((bi) => {
            const a = (bi * Math.PI) / 4
            return (
              <mesh key={`sb-${bi}`} position={[Math.cos(a) * 0.76, 1.98, Math.sin(a) * 0.76]}>
                <cylinderGeometry args={[0.02, 0.022, 0.24, 6]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
            )
          })}
          {/* Bracketed Amber Victorian Hunter's Lantern attached cleanly to front-right perch post */}
          <group position={[0.64, 1.6, 0.64]}>
            <mesh position={[-0.1, 0.12, -0.1]} rotation={[0, Math.PI / 4, 0]}>
              <boxGeometry args={[0.035, 0.035, 0.26]} />
              <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.78} roughness={0.34} />
            </mesh>
            <mesh geometry={assets.victorianLanternGeom} scale={0.56}>
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.0} />
            </mesh>
          </group>

          {/* Swiveling Silver Rifle / Gatling Repeater / Relic Lance Turret (Lv.2+ Gothic Canopy rotates WITH turret — ZERO post clipping!) */}
          <group ref={turretRef} position={[0, 2.22, 0]}>
            {lvl >= 2 && (
              <group position={[0, 0.34, 0]}>
                {[-0.44, 0.44].map((cx, ci) => (
                  <mesh key={`sc-${ci}`} position={[cx, -0.02, -0.34]} castShadow>
                    <cylinderGeometry args={[0.034, 0.04, 0.86, 6]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                ))}
                <mesh position={[0, 0.68, -0.1]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[0.92, 0.68, 4]} />
                  <meshStandardMaterial
                    map={assets.slateRoofTex}
                    bumpMap={assets.slateRoofBump}
                    bumpScale={0.04}
                    color={br === 'heavy_cripple' ? '#475569' : '#64748b'}
                    roughness={0.72}
                  />
                </mesh>
              </group>
            )}
            {/* Brass Gimbal Pedestal */}
            <mesh position={[0, -0.1, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.34, 0.36, 10]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#475569"
                metalness={0.72}
                roughness={0.34}
              />
            </mesh>
            {/* Armored Gothic Marksman Shield Plate */}
            {lvl >= 2 && (
              <mesh position={[0, 0.12, 0.3]} castShadow>
                <boxGeometry args={[0.74, 0.42, 0.07]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color={
                    br === 'heavy_cripple' ? '#cbd5e1' : br === 'rapid_shot' ? '#d97706' : '#64748b'
                  }
                  metalness={0.82}
                  roughness={0.28}
                />
              </mesh>
            )}
            <group ref={recoilBarrelRef}>
              {/* Main Rifle Receiver */}
              <mesh position={[0, 0.1, 0.02]} castShadow>
                <boxGeometry args={[0.28, 0.24, 0.72]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.78} />
              </mesh>
              {br === 'rapid_shot' ? (
                /* Rotating Multi-Barrel Silver Gatling Repeater (Lv.3..5) */
                <group ref={spinARef} position={[0, 0.12, 0.88]}>
                  {[0, 1, 2, 3].map((bi) => {
                    const a = (bi * Math.PI) / 2
                    return (
                      <mesh
                        key={`gb-${bi}`}
                        position={[Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0]}
                        rotation={[Math.PI / 2, 0, 0]}
                        castShadow
                      >
                        <cylinderGeometry args={[0.045, 0.05, 1.15 + (lvl - 3) * 0.16, 8]} />
                        <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
                      </mesh>
                    )
                  })}
                  <mesh position={[0, 0, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
                    <meshStandardMaterial color="#d4af37" metalness={0.84} roughness={0.24} />
                  </mesh>
                </group>
              ) : (
                /* Long-Barrel Silver Marksman Rifle -> Relic Lance Cannon */
                <group>
                  <mesh position={[0, 0.14, 0.96]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry
                      args={[
                        br === 'heavy_cripple' ? 0.085 : 0.058,
                        br === 'heavy_cripple' ? 0.12 : 0.08,
                        1.45 + (lvl - 1) * 0.14,
                        10,
                      ]}
                    />
                    <meshStandardMaterial
                      map={assets.metalTex}
                      color="#e2e8f0"
                      metalness={0.86}
                      roughness={0.2}
                    />
                  </mesh>
                  {/* Illuminated Brass Spyglass Scope */}
                  <mesh position={[0, 0.34, 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.065, 0.055, 0.64, 10]} />
                    <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
                  </mesh>
                  <mesh position={[0, 0.34, 0.58]}>
                    <sphereGeometry args={[0.06, 8, 8]} />
                    <meshBasicMaterial color={br === 'heavy_cripple' ? '#f87171' : '#38bdf8'} />
                  </mesh>
                </group>
              )}
              <mesh
                ref={muzzleFlashRef}
                position={[
                  0,
                  br === 'rapid_shot' ? 0.12 : 0.14,
                  br === 'rapid_shot'
                    ? 0.88 + (1.15 + (lvl - 3) * 0.16) * 0.52
                    : 0.96 + (1.45 + (lvl - 1) * 0.14) * 0.52,
                ]}
                visible={false}
              >
                <octahedronGeometry args={[0.32, 0]} />
                <meshBasicMaterial color="#e0f2fe" transparent opacity={0.95} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* ================================================================== */}
      {/* 6. PLAGUE ALCHEMIST: Apothecary Stone Crucible & Bubbling Vat      */}
      {/* ================================================================== */}
      {type === 'alch' &&
        (() => {
          const cScale = 1.18 + (lvl - 1) * 0.06
          const bellyR = 0.52 * cScale
          const rimY = 0.34 + 0.68 * cScale
          const archR = bellyR + 0.15
          const turretY = 0.34 + 0.78 * cScale
          return (
            <group>
              {/* Cobble apothecary plinth resting cleanly at Y = 0 */}
              <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.98, 1.08, 0.28, 12]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.05}
                  roughness={0.86}
                />
              </mesh>
              {/* 3 Forged-Iron Tripod Legs supporting Cauldron above Plinth */}
              {[0, 1, 2].map((li) => {
                const a = (li * Math.PI * 2) / 3
                return (
                  <mesh
                    key={`tl-${li}`}
                    position={[Math.cos(a) * 0.34 * cScale, 0.34, Math.sin(a) * 0.34 * cScale]}
                    castShadow
                  >
                    <cylinderGeometry args={[0.045, 0.065, 0.22, 6]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      metalness={0.78}
                      roughness={0.34}
                    />
                  </mesh>
                )
              })}
              {/* Cast-Iron Tripod Cauldron Vat */}
              <mesh
                geometry={assets.cauldronGeom}
                position={[0, 0.34, 0]}
                scale={cScale}
                castShadow
              >
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color={br === 'war_brew' ? '#b45309' : '#384152'}
                  metalness={0.76}
                  roughness={0.32}
                />
              </mesh>
              {/* Grounded Gothic Wrought-Iron Suspension Arch (vertical posts anchored into plinth -> ZERO floating!) */}
              {[-archR, archR].map((ax, ai) => (
                <mesh key={`ap-${ai}`} position={[ax, 0.28 + (rimY - 0.28) * 0.5, 0]} castShadow>
                  <cylinderGeometry args={[0.042, 0.05, rimY - 0.28, 8]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    metalness={0.78}
                    roughness={0.34}
                  />
                </mesh>
              ))}
              <mesh position={[0, rimY, 0]} castShadow>
                <torusGeometry args={[archR, 0.042, 8, 22, Math.PI]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
              {/* Glowing Brass Alembic Condenser Pipe Coiled Snugly Around Cauldron Belly */}
              <mesh position={[0, 0.34 + 0.38 * cScale, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[bellyR + 0.035, 0.038, 8, 22]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
              </mesh>
              {/* Glowing Bubbling Ectoplasm / Golden Elixir Pool strictly fitted inside Cauldron Rim */}
              <mesh position={[0, 0.34 + 0.65 * cScale, 0]}>
                <cylinderGeometry args={[0.37 * cScale, 0.37 * cScale, 0.07, 16]} />
                <meshStandardMaterial
                  color={br === 'war_brew' ? '#bef264' : '#34d399'}
                  emissive={br === 'war_brew' ? '#84cc16' : '#10b981'}
                  emissiveIntensity={2.1}
                />
              </mesh>
              {/* Bubbling Glass Alchemy Flasks seated cleanly on outer Plinth Ledge (zero cauldron clipping!) */}
              {[0, 1, 2].map((fi) => {
                const a = (fi * Math.PI * 2) / 3 + Math.PI / 6
                const fr = Math.max(0.84, bellyR + 0.2)
                return (
                  <group key={`af-${fi}`} position={[Math.cos(a) * fr, 0.28, Math.sin(a) * fr]}>
                    <mesh position={[0, 0.02, 0]}>
                      <cylinderGeometry args={[0.14, 0.16, 0.04, 10]} />
                      <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
                    </mesh>
                    <mesh position={[0, 0.17, 0]} castShadow>
                      <sphereGeometry args={[0.14, 10, 10]} />
                      <meshStandardMaterial
                        color={br === 'war_brew' ? '#fde047' : '#4ade80'}
                        emissive={br === 'war_brew' ? '#eab308' : '#10b981'}
                        emissiveIntensity={1.6}
                        transparent
                        opacity={0.88}
                      />
                    </mesh>
                    <mesh position={[0, 0.33, 0]}>
                      <cylinderGeometry args={[0.048, 0.058, 0.14, 8]} />
                      <meshStandardMaterial color="#d4af37" metalness={0.82} roughness={0.26} />
                    </mesh>
                  </group>
                )
              })}
              {/* Rotating Brass Alembic Mortar Nozzle perched cleanly above cauldron rim */}
              <group ref={turretRef} position={[0, turretY, 0]}>
                <group ref={recoilBarrelRef}>
                  <mesh
                    geometry={assets.cannonBarrelGeom}
                    position={[0, 0.12, 0.36]}
                    rotation={[Math.PI / 2 - 0.42, 0, 0]}
                    scale={[0.82, 0.78 + (lvl - 1) * 0.06, 0.82]}
                    castShadow
                  >
                    <meshStandardMaterial
                      map={br === 'war_brew' ? assets.brassTex : assets.metalTex}
                      color={br === 'war_brew' ? '#f5d076' : '#14b8a6'}
                      metalness={0.76}
                      roughness={0.3}
                    />
                  </mesh>
                </group>
              </group>
              {lvl >= 3 && (
                <group ref={spinBRef} position={[0, rimY + archR + 0.18, 0]}>
                  {[0, 1, 2].map((oi) => {
                    const a = (oi * Math.PI * 2) / 3
                    return (
                      <mesh key={`ao-${oi}`} position={[Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56]}>
                        <octahedronGeometry args={[0.12 + (lvl - 3) * 0.022, 0]} />
                        <meshStandardMaterial
                          color={br === 'war_brew' ? '#fef08a' : '#86efac'}
                          emissive={br === 'war_brew' ? '#a3e635' : '#10b981'}
                          emissiveIntensity={2.2}
                        />
                      </mesh>
                    )
                  })}
                </group>
              )}
            </group>
          )
        })()}

      {/* Level star pips cleanly floating above base rim */}
      <group position={[0, 0.24, 0.96]}>
        {Array.from({ length: lvl }, (_, idx) => {
          const offset = (idx - (lvl - 1) * 0.5) * 0.2
          return (
            <mesh key={`lv-${idx}`} position={[offset, 0, 0]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshBasicMaterial color={lvl === 5 ? '#fde047' : '#e0f2fe'} />
            </mesh>
          )
        })}
      </group>

      {(branch === 'team_light' || branch === 'war_brew') && (
        <mesh
          ref={sunAuraMeshRef}
          position={[0, 0.102 + ((towerId.charCodeAt(towerId.length - 1) || 0) % 7) * 0.002, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <planeGeometry args={[11.4, 11.4]} />
          <meshBasicMaterial
            map={assets.sunAuraTex}
            color={branch === 'war_brew' ? '#86efac' : '#fef08a'}
            transparent
            opacity={0.76}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {isBoosted && (
        <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.0, 1.22, 24]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}

      {isSelected && (
        <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.04, 1.24, 28]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
})

/**
 * Studio-Sculpted Paranormal Ghost Characters (authored facing -Z, resting cleanly above Y = 0).
 * Every ghost class has a bespoke multi-part silhouette AND a dedicated per-archetype
 * secondary-motion animation rig (phase-offset per ghostId so waves never move in robotic unison!):
 * - fast:    Darting Comet Wisp with whipping S-curve tail, shrieking face & banked weave
 * - lantern: Victorian Lamplighter with tilted top hat, bobbing crook & pendulum brass lantern
 * - heavy:   Possessed Iron Dread Knight with glowing soul-core, swinging flail & lumbering thud
 * - sneaky:  Weeping Porcelain-Mask Phantom with eerie horror head-cock & fluttering silk shawls
 * - split:   Gemini Poltergeist Twins orbiting each other on a stretching helical ectoplasm tether
 * - boss:    Phantom Sovereign with roaring articulated jaw, sweeping soul-scepter & 3 weaving wisps
 */
export const GhostVisual = React.memo(function GhostVisual({
  ghostId = 0,
  type,
  isChilled,
  isFrozen,
  isBurning,
  isAcid = false,
  isWeak,
  isHidden,
  isArmored = false,
  isHitFlash,
  hpRatio,
}: {
  ghostId?: number
  type: GhostType
  isChilled: boolean
  isFrozen: boolean
  isBurning: boolean
  isAcid?: boolean
  isWeak: boolean
  isHidden: boolean
  isArmored?: boolean
  isHitFlash?: boolean
  hpRatio: number
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const phase = useMemo(() => (ghostId * 1.6180339887) % (Math.PI * 2), [ghostId])
  const spawnAgeRef = useRef(0)
  const animClockRef = useRef(0)

  // Articulated rig refs for bespoke per-archetype paranormal animations
  const animRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const armLRef = useRef<THREE.Group>(null)
  const armRRef = useRef<THREE.Group>(null)
  const propPendulumRef = useRef<THREE.Group>(null)
  const tailOrShawlRef = useRef<THREE.Group>(null)
  const ornamentRef = useRef<THREE.Group>(null)
  const crownRef = useRef<THREE.Group>(null)
  const jawRef = useRef<THREE.Group>(null)
  const twinARef = useRef<THREE.Group>(null)
  const twinBRef = useRef<THREE.Group>(null)
  const tetherRef = useRef<THREE.Mesh>(null)
  const heartRef = useRef<THREE.Mesh>(null)
  const sailRef = useRef<THREE.Mesh>(null)
  const burnFlamesRef = useRef<THREE.Group>(null)
  const spec = GHOST_SPECS[type]

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08)
    if (spawnAgeRef.current < 1) {
      spawnAgeRef.current = Math.min(1, spawnAgeRef.current + dt * 2.5)
    }

    // Chilled ghosts physically animate in sluggish slow-motion; Frozen ghosts lock solid!
    const timeRate = isFrozen ? 0 : isChilled ? 0.42 : 1.0
    animClockRef.current += dt * timeRate
    const t = animClockRef.current + phase

    // Smooth spawn materialization rise-up + subtle hit recoil
    const sp = spawnAgeRef.current
    const spawnScale = sp < 1 ? 0.35 + (1 - Math.pow(1 - sp, 3)) * 0.65 : 1.0
    const hitTilt = isHitFlash ? -0.26 : 0
    const chillShiver = isChilled && !isFrozen ? Math.sin(t * 36) * 0.03 : 0

    if (animRef.current) {
      if (type === 'fast') {
        // Darting erratic side-to-side weave + aggressive forward sprint bank (strictly clears Y=0.09 road!)
        const weave = Math.sin(t * 6.4)
        const bank = Math.cos(t * 6.4)
        animRef.current.position.set(weave * 0.22 + chillShiver, 0.12 + Math.sin(t * 8.2) * 0.08, 0)
        animRef.current.rotation.set(0.32 + hitTilt + Math.sin(t * 5.2) * 0.06, 0, -bank * 0.32)
        const stretch = 1 + Math.sin(t * 8.2) * 0.08
        animRef.current.scale.set(
          spawnScale * (1 / Math.sqrt(stretch)),
          spawnScale * stretch,
          spawnScale * (1.06 + Math.abs(weave) * 0.08),
        )
      } else if (type === 'lantern') {
        // Graceful Victorian haunting glide floating well above the cobblestones so hem NEVER clips!
        animRef.current.position.set(
          Math.sin(t * 2.1) * 0.08 + chillShiver,
          0.16 + Math.sin(t * 3.4) * 0.08,
          0,
        )
        animRef.current.rotation.set(
          0.05 + hitTilt + Math.sin(t * 2.4) * 0.04,
          0,
          Math.cos(t * 2.1) * 0.07,
        )
        const breath = Math.sin(t * 3.4) * 0.04
        animRef.current.scale.set(
          spawnScale * (1 - breath * 0.4),
          spawnScale * (1 + breath),
          spawnScale * (1 - breath * 0.4),
        )
      } else if (type === 'heavy') {
        // Ominous lumbering weighted thud with armored shoulder swagger (strictly clears Y=0.09 road!)
        const stomp = Math.abs(Math.sin(t * 2.6))
        const sway = Math.sin(t * 2.6)
        animRef.current.position.set(chillShiver, stomp * 0.13 + 0.1, 0)
        animRef.current.rotation.set(0.06 + hitTilt + stomp * 0.04, 0, sway * 0.09)
        animRef.current.scale.set(
          spawnScale * (1 + (1 - stomp) * 0.035),
          spawnScale * (1 - (1 - stomp) * 0.035),
          spawnScale * (1 + (1 - stomp) * 0.035),
        )
      } else if (type === 'sneaky') {
        // Silky serpentine shadow-drift + eerie phase ripple floating cleanly above cobblestones!
        const ripple = isHidden ? Math.sin(t * 16) * 0.08 : 0
        animRef.current.position.set(
          Math.sin(t * 3.6) * 0.14 + ripple + chillShiver,
          0.14 + Math.sin(t * 4.4) * 0.08,
          0,
        )
        animRef.current.rotation.set(
          0.12 + hitTilt,
          Math.sin(t * 2.8) * 0.14,
          Math.cos(t * 3.6) * 0.08,
        )
        animRef.current.scale.set(
          spawnScale * (isHidden ? 0.88 + Math.sin(t * 12) * 0.07 : 1.0),
          spawnScale * (1.03 + Math.sin(t * 4.4) * 0.05),
          spawnScale,
        )
      } else if (type === 'iron') {
        // Heavy clanking cast-iron plodding march
        const clank = Math.abs(Math.sin(t * 3.0))
        animRef.current.position.set(chillShiver, 0.08 + clank * 0.08, 0)
        animRef.current.rotation.set(0.05 + hitTilt, 0, Math.sin(t * 3.0) * 0.09)
        animRef.current.scale.setScalar(spawnScale)
      } else if (type === 'regen') {
        // Pulsing organic heartbeat hover cleanly above cobblestones
        const beat = Math.pow(Math.max(0, Math.sin(t * 4.8)), 4)
        animRef.current.position.set(
          Math.sin(t * 2.4) * 0.08 + chillShiver,
          0.14 + Math.sin(t * 3.8) * 0.08,
          0,
        )
        animRef.current.rotation.set(0.06 + hitTilt, 0, Math.cos(t * 2.4) * 0.07)
        animRef.current.scale.setScalar(spawnScale * (1 + beat * 0.08))
      } else if (type === 'ship' || type === 'dreadnought') {
        // Rolling spectral galleon / ironclad sky-dreadnought pitching cleanly above road & bridge decks!
        const lift = type === 'dreadnought' ? 0.56 : 0.32
        animRef.current.position.set(chillShiver, lift + Math.sin(t * 1.8) * 0.12, 0)
        animRef.current.rotation.set(
          Math.sin(t * 1.8) * 0.05 + hitTilt * 0.28,
          0,
          Math.sin(t * 1.35) * 0.065,
        )
        animRef.current.scale.setScalar(spawnScale)
      } else if (type === 'wraith_knight') {
        // Galloping phantom nightmare steed bounding cleanly above Y=0.09 road!
        const gallop = Math.abs(Math.sin(t * 7.2))
        animRef.current.position.set(chillShiver, 0.16 + gallop * 0.22, 0)
        animRef.current.rotation.set(
          0.12 + Math.sin(t * 7.2) * 0.1 + hitTilt,
          0,
          Math.cos(t * 7.2) * 0.06,
        )
        animRef.current.scale.setScalar(spawnScale)
      } else if (type === 'ember' || type === 'frost' || type === 'porcelain') {
        // Hovering elemental / porcelain cadence cleanly above cobblestones
        const rate = type === 'porcelain' ? 2.8 : 4.2
        animRef.current.position.set(
          Math.sin(t * 2.5) * 0.09 + chillShiver,
          0.14 + Math.sin(t * rate) * 0.09,
          0,
        )
        animRef.current.rotation.set(0.08 + hitTilt, 0, Math.cos(t * 2.5) * 0.08)
        animRef.current.scale.setScalar(spawnScale)
      } else if (type === 'split') {
        // Unstable vibrating binary wobble cleanly above road
        animRef.current.position.set(chillShiver, 0.14 + Math.sin(t * 4.2) * 0.08, 0)
        animRef.current.rotation.set(hitTilt, 0, Math.sin(t * 3.8) * 0.06)
        animRef.current.scale.setScalar(spawnScale)
      } else {
        // Boss: Majestic hovering levitation surge cleanly above road!
        animRef.current.position.set(chillShiver, Math.sin(t * 2.2) * 0.15 + 0.16, 0)
        animRef.current.rotation.set(
          0.05 + hitTilt + Math.sin(t * 1.8) * 0.05,
          0,
          Math.sin(t * 1.5) * 0.06,
        )
        const breath = Math.sin(t * 2.2) * 0.04
        animRef.current.scale.set(
          spawnScale * (1 - breath * 0.35),
          spawnScale * (1 + breath),
          spawnScale * (1 - breath * 0.35),
        )
      }
    }

    // Secondary-motion articulated animations per ghost type
    if (!isFrozen) {
      if (type === 'fast') {
        if (tailOrShawlRef.current) {
          // Rapidly whipping comet tail
          tailOrShawlRef.current.rotation.y = Math.sin(t * 12.5) * 0.42
          tailOrShawlRef.current.rotation.x = Math.cos(t * 9.5) * 0.16
        }
        if (armLRef.current) armLRef.current.rotation.x = 0.7 + Math.sin(t * 11) * 0.35
        if (armRRef.current) armRRef.current.rotation.x = 0.7 - Math.sin(t * 11) * 0.35
      } else if (type === 'lantern') {
        if (armRRef.current) {
          // Scout lantern arm bobbing gently up/down
          armRRef.current.rotation.x = Math.sin(t * 3.1) * 0.2
        }
        if (armLRef.current) {
          armLRef.current.rotation.x = Math.sin(t * 3.1 + 1.8) * 0.24
        }
        if (propPendulumRef.current) {
          // Secondary lag pendulum swing on hanging Victorian brass lantern!
          propPendulumRef.current.rotation.z = Math.sin(t * 3.4 - 0.8) * 0.32
          propPendulumRef.current.rotation.x = Math.cos(t * 2.8 - 0.5) * 0.2
        }
        if (headRef.current) {
          // Top hat & head subtly bobbing without clipping into draped collar
          headRef.current.rotation.z = Math.sin(t * 2.3) * 0.07
          headRef.current.rotation.y = Math.sin(t * 1.6) * 0.1
        }
      } else if (type === 'heavy') {
        if (headRef.current) {
          // Menacing slow helm scan left & right
          headRef.current.rotation.y = Math.sin(t * 1.4) * 0.32
        }
        if (armRRef.current) {
          // Heavy pumping flail arm
          armRRef.current.rotation.x = Math.sin(t * 2.6) * 0.42
        }
        if (armLRef.current) {
          armLRef.current.rotation.x = -Math.sin(t * 2.6) * 0.3
        }
        if (propPendulumRef.current) {
          // Heavy iron ball-and-chain lagging swing
          propPendulumRef.current.rotation.z = Math.sin(t * 3.2 - 0.7) * 0.45
          propPendulumRef.current.rotation.x = Math.cos(t * 2.6 - 0.9) * 0.35
        }
        if (ornamentRef.current) {
          ornamentRef.current.rotation.y = t * 1.4
        }
      } else if (type === 'sneaky') {
        if (headRef.current) {
          // Unsettling paranormal head-cock twitch tuned so mask never clips cowl
          const pulse = Math.sin(t * 1.7)
          const snapTilt = pulse > 0.55 ? 0.24 : pulse < -0.65 ? -0.22 : Math.sin(t * 3.2) * 0.06
          headRef.current.rotation.z = snapTilt
        }
        if (tailOrShawlRef.current) {
          // Fluttering twin silk shadow shawls
          tailOrShawlRef.current.rotation.y = Math.sin(t * 5.8) * 0.25
          tailOrShawlRef.current.rotation.x = Math.sin(t * 4.4) * 0.16
        }
        if (armLRef.current) armLRef.current.rotation.x = Math.sin(t * 4.2) * 0.28
        if (armRRef.current) armRRef.current.rotation.x = Math.sin(t * 4.2 + 1.4) * 0.28
        if (ornamentRef.current) ornamentRef.current.rotation.y = -t * 2.4
      } else if (type === 'split') {
        // Binary-star orbiting twins straining apart with clean separation so they NEVER collide/clip!
        const orbAng = t * 2.4
        const spread = 0.36 + Math.sin(t * 4.8) * 0.07
        const ox = Math.cos(orbAng) * spread
        const oz = Math.sin(orbAng) * spread * 0.58
        if (twinARef.current) {
          twinARef.current.position.set(-ox, 0.06 + Math.sin(t * 5.4) * 0.09, -oz)
          twinARef.current.rotation.z = Math.sin(t * 5.4) * 0.16
        }
        if (twinBRef.current) {
          twinBRef.current.position.set(ox, 0.1 + Math.cos(t * 5.4) * 0.09, oz)
          twinBRef.current.rotation.z = -Math.cos(t * 5.4) * 0.16
        }
        if (tetherRef.current) {
          tetherRef.current.rotation.y = -orbAng
          tetherRef.current.rotation.x = t * 5.0
          tetherRef.current.scale.set(spread / 0.28, 1, 1)
        }
      } else if (type === 'iron') {
        if (ornamentRef.current) ornamentRef.current.rotation.y = -t * 1.2
      } else if (type === 'regen') {
        if (heartRef.current) {
          // Double-thump anatomical heartbeat pulse!
          const beatA = Math.pow(Math.max(0, Math.sin(t * 4.8)), 6)
          const beatB = Math.pow(Math.max(0, Math.sin(t * 4.8 - 0.7)), 6)
          const s = 1 + beatA * 0.34 + beatB * 0.22
          heartRef.current.scale.setScalar(s)
          heartRef.current.rotation.y = Math.sin(t * 2.2) * 0.35
        }
        if (ornamentRef.current) ornamentRef.current.rotation.y = t * 2.2
      } else if (type === 'ship') {
        if (sailRef.current) {
          // Billowing spectral wind surge on main sail
          sailRef.current.scale.set(1, 1, 1 + Math.sin(t * 3.2) * 0.22)
        }
        if (propPendulumRef.current) {
          // Swinging prow ghost-lantern
          propPendulumRef.current.rotation.z = Math.sin(t * 2.8) * 0.26
        }
      } else if (type === 'dreadnought') {
        if (ornamentRef.current) {
          ornamentRef.current.rotation.z = t * 7.5
        }
      } else if (
        type === 'ember' ||
        type === 'frost' ||
        type === 'porcelain' ||
        type === 'wraith_knight'
      ) {
        if (ornamentRef.current) {
          ornamentRef.current.rotation.y = t * (type === 'wraith_knight' ? 3.2 : 1.9)
        }
      } else if (type === 'boss') {
        if (headRef.current) {
          // Regal imperious slow gaze scan
          headRef.current.rotation.y = Math.sin(t * 1.1) * 0.18
          headRef.current.rotation.z = Math.sin(t * 1.5) * 0.04
        }
        if (crownRef.current) {
          // Dignified floating Gothic Crown levitating cleanly above sculpted brow (subtle royal sway, no dizzy spinning!)
          crownRef.current.position.y = 2.54 + Math.sin(t * 2.4) * 0.06
          crownRef.current.rotation.z = Math.sin(t * 1.6) * 0.05
        }
        if (jawRef.current) {
          // Rhythmic spectral war-roar / summoning chant jaw hinge!
          const roar = Math.pow(Math.max(0, Math.sin(t * 2.1)), 2)
          jawRef.current.position.y = -0.28 - roar * 0.09
          jawRef.current.rotation.x = roar * 0.4
        }
        if (tailOrShawlRef.current) {
          // Majestic royal damask cape billowing in the midnight wind (+Z)
          tailOrShawlRef.current.rotation.x = 0.08 + Math.sin(t * 2.6) * 0.1
          tailOrShawlRef.current.rotation.y = Math.sin(t * 1.8) * 0.08
        }
        if (armRRef.current) {
          // Imperious sweeping Grand Soul-Reliquary Scepter arm
          armRRef.current.rotation.x = -0.22 + Math.sin(t * 2.2) * 0.3
          armRRef.current.rotation.z = -0.14 + Math.cos(t * 2.2) * 0.1
        }
        if (armLRef.current) {
          // Beckoning clawed royal summoning gauntlet
          armLRef.current.rotation.x = 0.24 + Math.sin(t * 2.2 + 1.5) * 0.26
          armLRef.current.rotation.z = 0.12 + Math.sin(t * 1.9) * 0.08
        }
        if (ornamentRef.current) {
          // 3 Orbiting crimson-gold Sovereign soul wisps weaving harmonically around the Ghost King
          ornamentRef.current.rotation.y = t * 1.45
          ornamentRef.current.children.forEach((child, ci) => {
            if (ci > 0) {
              child.position.y = 0.15 + Math.sin(t * 3.4 + ci * 2.1) * 0.3
            }
          })
        }
      }
    }

    // Animated licking soul-flames when ghost is burning
    if (burnFlamesRef.current && isBurning) {
      burnFlamesRef.current.rotation.y = t * 3.5
      const flScale = 0.85 + Math.sin(t * 16) * 0.22
      burnFlamesRef.current.scale.set(1, flScale, 1)
    }
  })

  const bodyColor = isHitFlash
    ? '#ffffff'
    : isFrozen
      ? '#e0f2fe'
      : isChilled
        ? '#67e8f9'
        : isBurning
          ? '#fb923c'
          : spec.color
  const emissiveColor = isHitFlash
    ? '#ffffff'
    : isFrozen
      ? '#38bdf8'
      : isBurning
        ? '#ea580c'
        : spec.glow
  const opacity = isHidden ? 0.22 : 0.94
  const barWidth =
    type === 'dreadnought'
      ? 2.15
      : type === 'boss' || type === 'ship'
        ? 1.75
        : type === 'heavy' || type === 'porcelain' || type === 'wraith_knight'
          ? 1.2
          : 0.92
  const barY =
    type === 'dreadnought'
      ? 3.65
      : type === 'boss'
        ? 3.45
        : type === 'ship'
          ? 3.55
          : type === 'heavy' || type === 'porcelain' || type === 'wraith_knight'
            ? 2.45
            : 2.12

  const ringZOff = (ghostId % 11) * 0.0018

  return (
    <group scale={spec.scale * (isHitFlash ? 1.08 : 1.0)}>
      <mesh position={[0, 0.098 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry
          args={[
            type === 'dreadnought' ? 1.38 : type === 'ship' ? 1.15 : type === 'boss' ? 0.82 : 0.56,
            18,
          ]}
        />
        <meshBasicMaterial
          color="#020617"
          transparent
          opacity={isHidden ? 0.12 : 0.42}
          depthWrite={false}
        />
      </mesh>
      <group ref={animRef}>
        {/* ================================================================ */}
        {/* 1. FAST GHOST: Shrieking Comet Wisp with Whipping S-Curve Tail   */}
        {/* ================================================================ */}
        {type === 'fast' && (
          <group>
            <mesh geometry={assets.fastWispGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={1.25}
                roughness={0.3}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Glowing inner ectoplasmic heart visible inside core */}
            <mesh position={[0, 0.92, 0]}>
              <sphereGeometry args={[0.17, 10, 10]} />
              <meshBasicMaterial color="#e0f2fe" transparent opacity={opacity * 0.9} />
            </mesh>
            {/* Articulated whipping comet S-curve tail (+Z) */}
            <group ref={tailOrShawlRef}>
              <mesh geometry={assets.ghostTailCurveGeom}>
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.25}
                  roughness={0.3}
                  transparent
                  opacity={opacity * 0.88}
                />
              </mesh>
            </group>
            {/* Swept-back ectoplasmic ear/mane ribbons */}
            <mesh position={[-0.28, 1.2, 0.18]} rotation={[0.55, 0.32, 0.65]}>
              <coneGeometry args={[0.1, 0.48, 10]} />
              <meshStandardMaterial
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={1.2}
                transparent
                opacity={opacity * 0.85}
              />
            </mesh>
            <mesh position={[0.28, 1.2, 0.18]} rotation={[0.55, -0.32, -0.65]}>
              <coneGeometry args={[0.1, 0.48, 10]} />
              <meshStandardMaterial
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={1.2}
                transparent
                opacity={opacity * 0.85}
              />
            </mesh>
            {/* Two forward-reaching wisp claw arms positioned cleanly outside torso (-Z) */}
            <group ref={armLRef} position={[-0.35, 0.92, -0.12]}>
              <mesh rotation={[0.45, 0, 0.28]}>
                <capsuleGeometry args={[0.055, 0.22, 6, 8]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.2}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
            <group ref={armRRef} position={[0.35, 0.92, -0.12]}>
              <mesh rotation={[0.45, 0, -0.28]}>
                <capsuleGeometry args={[0.055, 0.22, 6, 8]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.2}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
            {/* Expressive angled glowing eyes & shrieking "O" mouth cleanly proud of face (-Z) */}
            <mesh position={[-0.12, 1.07, -0.34]} rotation={[0, 0, -0.25]}>
              <sphereGeometry args={[0.072, 10, 10]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0.12, 1.07, -0.34]} rotation={[0, 0, 0.25]}>
              <sphereGeometry args={[0.072, 10, 10]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <mesh position={[-0.11, 1.09, -0.4]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0.13, 1.09, -0.4]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Shrieking spooky "O" mouth */}
            <mesh position={[0, 0.9, -0.35]} scale={[0.75, 1.2, 0.6]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 2. LANTERN GHOST: Victorian Lamplighter with Top Hat & Crook     */}
        {/* ================================================================ */}
        {type === 'lantern' && (
          <group>
            {/* Deeply pleated hand-painted draped spectral cloak (DoubleSide so underside hem never clips!) */}
            <mesh geometry={assets.ghostSheetGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={0.98}
                roughness={0.38}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Tattered dark Victorian shoulder capelet cleanly draped OUTSIDE cloak */}
            <mesh position={[0, 0.96, 0]} castShadow>
              <cylinderGeometry args={[0.39, 0.56, 0.28, 16, 1, true]} />
              <meshStandardMaterial
                map={assets.velvetTex}
                color="#0c6b52"
                emissive="#047857"
                emissiveIntensity={0.45}
                roughness={0.8}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Head + Tilted Victorian Top Hat seated cleanly atop crown */}
            <group ref={headRef} position={[0, 1.24, 0]}>
              <mesh
                geometry={assets.ghostTopHatGeom}
                position={[0, 0.28, 0.02]}
                rotation={[-0.1, 0, 0.14]}
                castShadow
              >
                <meshStandardMaterial
                  map={assets.velvetTex}
                  color="#262b3d"
                  roughness={0.82}
                  metalness={0.08}
                />
              </mesh>
              <mesh position={[0.02, 0.36, 0.02]} rotation={[Math.PI / 2 - 0.1, 0.14, 0]}>
                <torusGeometry args={[0.21, 0.024, 8, 18]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.72} roughness={0.32} />
              </mesh>
              {/* Hollow shadowed eye sockets + warm glowing watchman pupils cleanly proud of face (-Z) */}
              <mesh position={[-0.12, 0.02, -0.36]}>
                <sphereGeometry args={[0.072, 10, 10]} />
                <meshBasicMaterial color="#022c22" />
              </mesh>
              <mesh position={[0.12, 0.02, -0.36]}>
                <sphereGeometry args={[0.072, 10, 10]} />
                <meshBasicMaterial color="#022c22" />
              </mesh>
              <mesh position={[-0.12, 0.02, -0.415]}>
                <sphereGeometry args={[0.036, 8, 8]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
              <mesh position={[0.12, 0.02, -0.415]}>
                <sphereGeometry args={[0.036, 8, 8]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            </group>
            {/* Left articulated robed arm */}
            <group ref={armLRef} position={[-0.36, 1.0, -0.14]}>
              <mesh position={[0, -0.12, -0.1]} rotation={[0.75, 0, 0.32]}>
                <capsuleGeometry args={[0.075, 0.28, 6, 10]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.0}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
            {/* Right articulated Lamplighter arm wielding curved crook + swinging brass lantern! */}
            <group ref={armRRef} position={[0.38, 1.0, -0.16]}>
              <mesh position={[0, -0.04, -0.14]} rotation={[1.05, 0, -0.18]}>
                <capsuleGeometry args={[0.075, 0.3, 6, 10]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.0}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <mesh geometry={assets.lanternCrookGeom} position={[0.08, 0.06, -0.26]} castShadow>
                <meshStandardMaterial color="#273142" metalness={0.62} roughness={0.42} />
              </mesh>
              {/* Physically swinging Victorian Brass Lantern hanging from crook tip */}
              <group ref={propPendulumRef} position={[0.08, 0.6, -0.6]}>
                <mesh geometry={assets.victorianLanternGeom} position={[0, -0.22, 0]} scale={0.92}>
                  <meshStandardMaterial
                    color="#fef08a"
                    emissive="#f59e0b"
                    emissiveIntensity={2.2}
                    roughness={0.28}
                  />
                </mesh>
              </group>
            </group>
          </group>
        )}

        {/* ================================================================ */}
        {/* 3. HEAVY GHOST: Possessed Iron Dread Knight with Swinging Flail  */}
        {/* ================================================================ */}
        {type === 'heavy' && (
          <group>
            {/* Dark tattered armored phantom skirt tucked cleanly inside Gothic breastplate */}
            <mesh geometry={assets.ghostSheetGeom} scale={[0.92, 0.92, 0.92]} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={0.92}
                roughness={0.46}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Sculpted Lathe Fluted Gothic Breastplate Cuirass encasing torso cleanly */}
            <mesh
              geometry={assets.knightArmorCuirassGeom}
              position={[0, 0.7, 0]}
              scale={[1.14, 1.06, 1.14]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.metalTex}
                color="#475569"
                metalness={0.65}
                roughness={0.4}
              />
            </mesh>
            {/* Glowing spectral furnace heart pulsing cleanly on chest crest */}
            <mesh position={[0, 1.22, -0.5]}>
              <octahedronGeometry args={[0.13, 1]} />
              <meshStandardMaterial color="#fef08a" emissive="#ef4444" emissiveIntensity={2.2} />
            </mesh>
            {/* Articulated Left Armored Arm & Shield-Gauntlet */}
            <group ref={armLRef} position={[-0.56, 1.32, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.25, 14, 12]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#64748b"
                  metalness={0.65}
                  roughness={0.38}
                />
              </mesh>
              <mesh position={[-0.06, -0.32, -0.14]} rotation={[0.45, 0, 0.14]} castShadow>
                <capsuleGeometry args={[0.11, 0.34, 6, 10]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#334155"
                  metalness={0.65}
                  roughness={0.4}
                />
              </mesh>
            </group>
            {/* Articulated Right Armored Arm swinging a Heavy Spectral Ball-and-Chain Flail! */}
            <group ref={armRRef} position={[0.56, 1.32, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.25, 14, 12]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#64748b"
                  metalness={0.65}
                  roughness={0.38}
                />
              </mesh>
              <mesh position={[0.06, -0.3, -0.16]} rotation={[0.65, 0, -0.14]} castShadow>
                <capsuleGeometry args={[0.11, 0.34, 6, 10]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#334155"
                  metalness={0.65}
                  roughness={0.4}
                />
              </mesh>
              {/* Forged iron gauntlet cuff joining forearm seamlessly to flail chain pivot */}
              <mesh position={[0.08, -0.38, -0.32]} castShadow>
                <sphereGeometry args={[0.1, 10, 10]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#475569"
                  metalness={0.72}
                  roughness={0.34}
                />
              </mesh>
              {/* Hanging Chain & Spiked Iron Spectral Shackle Ball clearing ground cleanly */}
              <group ref={propPendulumRef} position={[0.08, -0.38, -0.32]}>
                <mesh geometry={assets.shackleChainGeom} scale={[1, 0.76, 1]} castShadow>
                  <meshStandardMaterial
                    map={assets.metalTex}
                    color="#475569"
                    metalness={0.68}
                    roughness={0.36}
                  />
                </mesh>
                <group position={[0.02, -0.56, -0.1]}>
                  <mesh castShadow>
                    <sphereGeometry args={[0.18, 12, 10]} />
                    <meshStandardMaterial
                      map={assets.metalTex}
                      color="#334155"
                      metalness={0.72}
                      roughness={0.34}
                    />
                  </mesh>
                  <mesh>
                    <torusGeometry args={[0.2, 0.032, 8, 14]} />
                    <meshStandardMaterial
                      color="#f87171"
                      emissive="#ef4444"
                      emissiveIntensity={1.8}
                    />
                  </mesh>
                </group>
              </group>
            </group>
            {/* Articulated Barbute Knight Helm + Curved TubeGeometry Bull Horns */}
            <group ref={headRef} position={[0, 1.56, 0]}>
              <mesh position={[0, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.27, 0.35, 0.48, 14]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#334155"
                  metalness={0.68}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[0, 0.38, 0]} castShadow>
                <sphereGeometry args={[0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
                <meshStandardMaterial
                  map={assets.metalTex}
                  color="#334155"
                  metalness={0.68}
                  roughness={0.36}
                />
              </mesh>
              <mesh geometry={assets.knightHornLGeom} position={[0, -1.5, 0]} castShadow>
                <meshStandardMaterial map={assets.boneTex} roughness={0.48} metalness={0} />
              </mesh>
              <mesh geometry={assets.knightHornRGeom} position={[0, -1.5, 0]} castShadow>
                <meshStandardMaterial map={assets.boneTex} roughness={0.48} metalness={0} />
              </mesh>
              {/* Fierce glowing visor eyes cleanly proud of helmet visor (-Z) */}
              <mesh position={[-0.12, 0.14, -0.355]} rotation={[0, 0, -0.18]}>
                <boxGeometry args={[0.13, 0.055, 0.05]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
              <mesh position={[0.12, 0.14, -0.355]} rotation={[0, 0, 0.18]}>
                <boxGeometry args={[0.13, 0.055, 0.05]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            </group>
            {/* Grinding Iron Shackle Halo around waist */}
            <group ref={ornamentRef} position={[0, 0.85, 0]}>
              <mesh rotation={[Math.PI / 2.2, 0.25, 0]}>
                <torusGeometry args={[0.78, 0.065, 10, 22]} />
                <meshStandardMaterial map={assets.metalTex} metalness={0.68} roughness={0.36} />
              </mesh>
              {[-0.78, 0.78].map((sx, si) => (
                <mesh key={`shk-${si}`} position={[sx, 0, 0]}>
                  <dodecahedronGeometry args={[0.14, 0]} />
                  <meshStandardMaterial
                    color="#f87171"
                    emissive="#ef4444"
                    emissiveIntensity={1.7}
                  />
                </mesh>
              ))}
            </group>
          </group>
        )}

        {/* ================================================================ */}
        {/* 4. SNEAKY GHOST: Weeping Porcelain-Mask Phantom & Silk Shawls    */}
        {/* ================================================================ */}
        {type === 'sneaky' && (
          <group>
            <mesh geometry={assets.sneakyCloakGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={isHidden ? 0.5 : 1.2}
                roughness={0.38}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Articulated Masked Head with unsettling paranormal head-cock */}
            <group ref={headRef} position={[0, 1.24, -0.02]}>
              {/* Deep hooded cowl framing the porcelain mask */}
              <mesh position={[0, 0.02, -0.16]} rotation={[0.25, 0, 0]}>
                <torusGeometry args={[0.25, 0.085, 10, 18]} />
                <meshStandardMaterial
                  color="#2e1065"
                  emissive="#6d28d9"
                  emissiveIntensity={0.65}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              {/* Sculpted Curved Pale Porcelain Theater Mask cleanly proud of cowl (-Z) */}
              <mesh
                geometry={assets.porcelainMaskGeom}
                position={[0, -0.02, -0.17]}
                rotation={[0, Math.PI, 0]}
              >
                <meshStandardMaterial
                  map={assets.porcelainTex}
                  color="#ffffff"
                  roughness={0.28}
                  metalness={0.06}
                  transparent
                  opacity={Math.min(1, opacity + 0.06)}
                />
              </mesh>
              {/* Hollow weeping dark eyes + violet glow pupils */}
              <mesh position={[-0.08, 0.03, -0.37]} rotation={[0, 0, 0.22]}>
                <boxGeometry args={[0.09, 0.04, 0.04]} />
                <meshBasicMaterial color="#1e1b4b" />
              </mesh>
              <mesh position={[0.08, 0.03, -0.37]} rotation={[0, 0, -0.22]}>
                <boxGeometry args={[0.09, 0.04, 0.04]} />
                <meshBasicMaterial color="#1e1b4b" />
              </mesh>
              <mesh position={[-0.08, 0.03, -0.395]}>
                <sphereGeometry args={[0.022, 6, 6]} />
                <meshBasicMaterial color="#f0abfc" />
              </mesh>
              <mesh position={[0.08, 0.03, -0.395]}>
                <sphereGeometry args={[0.022, 6, 6]} />
                <meshBasicMaterial color="#f0abfc" />
              </mesh>
              {/* Eerie curved tragic frown */}
              <mesh position={[0, -0.09, -0.36]}>
                <torusGeometry args={[0.055, 0.015, 6, 12, Math.PI]} />
                <meshBasicMaterial color="#1e1b4b" />
              </mesh>
            </group>
            {/* Creeping delicate clawed hands */}
            <group ref={armLRef} position={[-0.3, 0.96, -0.18]}>
              <mesh rotation={[0.9, 0, 0.25]}>
                <capsuleGeometry args={[0.055, 0.3, 6, 8]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.1}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
            <group ref={armRRef} position={[0.3, 0.96, -0.18]}>
              <mesh rotation={[0.9, 0, -0.25]}>
                <capsuleGeometry args={[0.055, 0.3, 6, 8]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.1}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
            {/* Fluttering Twin Translucent Shadow Shawl Ribbons (+Z) */}
            <group ref={tailOrShawlRef} position={[0, 1.15, 0.16]}>
              <mesh
                geometry={assets.shawlRibbonGeom}
                position={[-0.18, 0, 0]}
                rotation={[0, -0.18, 0]}
              >
                <meshStandardMaterial
                  color="#c4b5fd"
                  emissive="#7c3aed"
                  emissiveIntensity={1.1}
                  transparent
                  opacity={opacity * 0.72}
                />
              </mesh>
              <mesh
                geometry={assets.shawlRibbonGeom}
                position={[0.18, -0.04, 0]}
                rotation={[0, 0.18, 0]}
              >
                <meshStandardMaterial
                  color="#c4b5fd"
                  emissive="#7c3aed"
                  emissiveIntensity={1.1}
                  transparent
                  opacity={opacity * 0.72}
                />
              </mesh>
            </group>
            {/* Shimmering Phase Veil Ring */}
            <group ref={ornamentRef} position={[0, 0.85, 0]}>
              <mesh rotation={[Math.PI / 2.1, 0.2, 0]}>
                <torusGeometry args={[0.6, 0.032, 8, 22]} />
                <meshStandardMaterial
                  color="#d8b4fe"
                  emissive="#a855f7"
                  emissiveIntensity={1.6}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            </group>
          </group>
        )}

        {/* ================================================================ */}
        {/* 5. SPLIT GHOST: Binary-Orbiting Gemini Poltergeist Twins         */}
        {/* ================================================================ */}
        {type === 'split' && (
          <group>
            {/* Twin A (Slightly taller, grinning mischievous phantom) */}
            <group ref={twinARef} position={[-0.28, 0.06, 0]}>
              <mesh geometry={assets.fastWispGeom} scale={0.78} castShadow>
                <meshStandardMaterial
                  map={assets.ghostClothTex}
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.2}
                  roughness={0.3}
                  side={THREE.DoubleSide}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <mesh position={[-0.08, 0.86, -0.25]}>
                <sphereGeometry args={[0.052, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0.08, 0.86, -0.25]}>
                <sphereGeometry args={[0.052, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
              {/* Cheeky grin */}
              <mesh position={[0, 0.75, -0.25]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.065, 0.016, 6, 12, Math.PI]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
            </group>
            {/* Twin B (Slightly smaller, wide-eyed surprised phantom) */}
            <group ref={twinBRef} position={[0.28, 0.12, 0]}>
              <mesh geometry={assets.fastWispGeom} scale={0.72} castShadow>
                <meshStandardMaterial
                  map={assets.ghostClothTex}
                  color={bodyColor}
                  emissive={emissiveColor}
                  emissiveIntensity={1.2}
                  roughness={0.3}
                  side={THREE.DoubleSide}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <mesh position={[-0.08, 0.8, -0.23]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0.08, 0.8, -0.23]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0, 0.68, -0.23]}>
                <sphereGeometry args={[0.048, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
            </group>
            {/* Twisting, stretching Helical Ectoplasmic Tether uniting the twins! */}
            <mesh ref={tetherRef} geometry={assets.twinTetherGeom} position={[0, 0.86, 0]}>
              <meshStandardMaterial
                color="#ecfccb"
                emissive="#a3e635"
                emissiveIntensity={2.0}
                transparent
                opacity={0.92}
              />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 6. IRON GHOST: Riveted Cast-Iron Bell Furnace Spirit             */}
        {/* ================================================================ */}
        {type === 'iron' && (
          <group>
            {/* Heavy riveted cast-iron furnace diving/bell shell with molten seams */}
            <mesh geometry={assets.ironHelmGeom} castShadow>
              <meshStandardMaterial
                map={assets.ironFurnaceTex}
                color={isHitFlash ? '#ffffff' : isWeak ? '#67e8f9' : '#e2e8f0'}
                metalness={0.76}
                roughness={0.34}
                transparent={isHidden}
                opacity={opacity}
              />
            </mesh>
            {/* Brass bolt collar & top smokestack vent */}
            <mesh position={[0, 1.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.45, 0.048, 8, 18]} />
              <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.32} />
            </mesh>
            <mesh position={[0, 1.72, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.15, 0.24, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.36} />
            </mesh>
            {/* Glowing orange furnace slit eyes cleanly proud of riveted iron shell (-Z) */}
            <mesh position={[0, 1.06, -0.44]}>
              <boxGeometry args={[0.38, 0.11, 0.06]} />
              <meshBasicMaterial color="#1e293b" />
            </mesh>
            <mesh position={[-0.1, 1.06, -0.475]}>
              <boxGeometry args={[0.11, 0.055, 0.03]} />
              <meshBasicMaterial color="#fb923c" />
            </mesh>
            <mesh position={[0.1, 1.06, -0.475]}>
              <boxGeometry args={[0.11, 0.055, 0.03]} />
              <meshBasicMaterial color="#fb923c" />
            </mesh>
            {/* Orbiting forged iron plates with clean radial clearance */}
            <group ref={ornamentRef} position={[0, 0.72, 0]}>
              {[0, 1, 2].map((k) => {
                const a = (k * Math.PI * 2) / 3
                return (
                  <mesh
                    key={`ip-${k}`}
                    position={[Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62]}
                    rotation={[0, -a, 0]}
                  >
                    <boxGeometry args={[0.1, 0.34, 0.24]} />
                    <meshStandardMaterial
                      map={assets.metalTex}
                      color="#64748b"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                )
              })}
            </group>
          </group>
        )}

        {/* ================================================================ */}
        {/* 7. HEART GHOST: Rapidly Regenerating Rose-Emerald Spirit         */}
        {/* ================================================================ */}
        {type === 'regen' && (
          <group>
            {/* Translucent rose-tinted spectral shroud (depthWrite=false reveals beating heart cleanly!) */}
            <mesh geometry={assets.ghostSheetGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={bodyColor}
                emissive={emissiveColor}
                emissiveIntensity={0.82}
                roughness={0.34}
                transparent
                depthWrite={false}
                opacity={isHidden ? 0.18 : 0.62}
              />
            </mesh>
            {/* Visibly Beating 3D Emerald-Rose Heart Core inside chest! */}
            <mesh ref={heartRef} geometry={assets.heartCoreGeom} position={[0, 1.02, -0.05]}>
              <meshStandardMaterial
                color="#4ade80"
                emissive="#22c55e"
                emissiveIntensity={2.2}
                roughness={0.22}
              />
            </mesh>
            {/* Orbiting life-spark healing motes */}
            <group ref={ornamentRef} position={[0, 1.0, 0]}>
              {[0, 1, 2].map((k) => {
                const a = (k * Math.PI * 2) / 3
                return (
                  <mesh
                    key={`hm-${k}`}
                    position={[Math.cos(a) * 0.6, Math.sin(k * 2) * 0.2, Math.sin(a) * 0.6]}
                  >
                    <octahedronGeometry args={[0.095, 0]} />
                    <meshStandardMaterial
                      color="#86efac"
                      emissive="#4ade80"
                      emissiveIntensity={2.0}
                    />
                  </mesh>
                )
              })}
            </group>
            {/* Expressive glowing emerald eyes cleanly proud of face (-Z forward) */}
            <mesh position={[-0.12, 1.24, -0.365]}>
              <sphereGeometry args={[0.068, 8, 8]} />
              <meshBasicMaterial color="#dcfce7" />
            </mesh>
            <mesh position={[0.12, 1.24, -0.365]}>
              <sphereGeometry args={[0.068, 8, 8]} />
              <meshBasicMaterial color="#dcfce7" />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 8. GHOST SHIP: Giant Floating Spectral Galleon                   */}
        {/* ================================================================ */}
        {type === 'ship' && (
          <group>
            {/* Sculpted curved wooden spectral galleon hull (faces -Z) */}
            <mesh geometry={assets.shipHullGeom} castShadow receiveShadow>
              <meshStandardMaterial
                map={assets.woodTex}
                color={isHitFlash ? '#ffffff' : hpRatio < 0.45 ? '#7f1d1d' : '#1e3a4c'}
                emissive={hpRatio < 0.45 ? '#991b1b' : '#0d9488'}
                emissiveIntensity={hpRatio < 0.45 ? 0.55 : 0.45}
                roughness={0.72}
              />
            </mesh>
            {/* Elevated Stern Captain's Cabin (+Z) with glowing teal windows */}
            <mesh position={[0, 1.28, 0.92]} castShadow>
              <boxGeometry args={[1.1, 0.72, 0.86]} />
              <meshStandardMaterial map={assets.woodTex} color="#1e293b" roughness={0.78} />
            </mesh>
            {[-0.32, 0, 0.32].map((wx, wi) => (
              <mesh key={`scw-${wi}`} position={[wx, 1.32, 1.36]}>
                <boxGeometry args={[0.2, 0.28, 0.04]} />
                <meshBasicMaterial color="#5eead4" />
              </mesh>
            ))}
            {/* Glowing side cannon portholes & protruding iron gun barrels contoured cleanly outside curved galleon planking */}
            {[-1, 1].map((side, si) =>
              [
                { z: -0.55, x: 0.8 },
                { z: 0.0, x: 0.87 },
                { z: 0.55, x: 0.81 },
              ].map((pt, pi) => (
                <group key={`cp-${si}-${pi}`} position={[side * pt.x, 0.76, pt.z]}>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.055, 0.07, 0.16, 8]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#1e293b"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                  <mesh position={[side * 0.085, 0, 0]}>
                    <sphereGeometry args={[0.055, 8, 8]} />
                    <meshBasicMaterial color="#fde047" />
                  </mesh>
                </group>
              )),
            )}
            {/* Main Mast, Yardarm & Crow's Nest */}
            <mesh position={[0, 1.85, -0.05]} castShadow>
              <cylinderGeometry args={[0.075, 0.11, 2.35, 10]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
            <mesh position={[0, 2.55, -0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.048, 0.052, 1.75, 8]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
            <mesh position={[0, 2.95, -0.05]}>
              <cylinderGeometry args={[0.22, 0.16, 0.24, 10]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
            {/* Billowing Hand-Painted Spectral Galleon Sail with Skull-Compass Crest! */}
            <mesh
              ref={sailRef}
              geometry={assets.shipSailGeom}
              position={[0, 1.85, -0.14]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.shipSailTex}
                emissiveMap={assets.shipSailTex}
                color={hpRatio < 0.45 ? '#fda4af' : '#ccfbf1'}
                emissive={hpRatio < 0.45 ? '#e11d48' : '#14b8a6'}
                emissiveIntensity={0.95}
                roughness={0.42}
                transparent
                opacity={0.9}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Forward Bowsprit & Swinging Prow Spectral Lantern (-Z) */}
            <mesh position={[0, 1.05, -1.72]} rotation={[Math.PI / 2 - 0.3, 0, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.07, 1.0, 8]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
            </mesh>
            <group ref={propPendulumRef} position={[0, 1.18, -2.14]}>
              <mesh geometry={assets.victorianLanternGeom} position={[0, -0.2, 0]} scale={0.95}>
                <meshStandardMaterial color="#fef08a" emissive="#2dd4bf" emissiveIntensity={2.4} />
              </mesh>
            </group>
          </group>
        )}

        {/* ================================================================ */}
        {/* 8B. EMBER WRAITH: Blazing Furnace-Ash Spirit (Fire-Immune!)      */}
        {/* ================================================================ */}
        {type === 'ember' && (
          <group>
            <mesh geometry={assets.ghostSheetGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={isHitFlash ? '#ffffff' : '#ea580c'}
                emissive="#f97316"
                emissiveIntensity={1.45}
                roughness={0.34}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Wrought-iron brazier ribcage & blazing cinder crown */}
            <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.42, 0.055, 8, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.36} />
            </mesh>
            <group ref={ornamentRef} position={[0, 1.56, 0]}>
              {[0, 1, 2, 3].map((k) => {
                const a = (k * Math.PI) / 2
                return (
                  <mesh
                    key={`em-${k}`}
                    geometry={assets.flameGeom}
                    position={[Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34]}
                    scale={0.75}
                  >
                    <meshStandardMaterial
                      color="#fef08a"
                      emissive="#f97316"
                      emissiveIntensity={2.3}
                    />
                  </mesh>
                )
              })}
            </group>
            <mesh position={[-0.12, 1.24, -0.365]}>
              <sphereGeometry args={[0.072, 8, 8]} />
              <meshBasicMaterial color="#fef9c3" />
            </mesh>
            <mesh position={[0.12, 1.24, -0.365]}>
              <sphereGeometry args={[0.072, 8, 8]} />
              <meshBasicMaterial color="#fef9c3" />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 8C. FROST BANSHEE: Glacial Mourning Specter (Ice-Immune!)        */}
        {/* ================================================================ */}
        {type === 'frost' && (
          <group>
            <mesh geometry={assets.sneakyCloakGeom} castShadow>
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={isHitFlash ? '#ffffff' : '#bae6fd'}
                emissive="#0ea5e9"
                emissiveIntensity={1.15}
                roughness={0.22}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Jagged Glacial Tiara & Orbiting Icicle Shards */}
            <group ref={ornamentRef} position={[0, 1.15, 0]}>
              {[0, 1, 2, 3].map((k) => {
                const a = (k * Math.PI) / 2
                return (
                  <mesh
                    key={`fr-${k}`}
                    position={[Math.cos(a) * 0.56, 0.05, Math.sin(a) * 0.56]}
                    rotation={[0.2, a, 0]}
                  >
                    <octahedronGeometry args={[0.14, 0]} />
                    <meshStandardMaterial
                      color="#f0f9ff"
                      emissive="#38bdf8"
                      emissiveIntensity={1.8}
                    />
                  </mesh>
                )
              })}
            </group>
            {/* Sculpted Multi-Spire Glacial Crown Tiara seated cleanly on hood */}
            <group position={[0, 1.56, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.2, 0.032, 6, 16]} />
                <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.6} />
              </mesh>
              {[0, 1, 2, 3].map((tk) => {
                const ta = (tk * Math.PI) / 2
                return (
                  <mesh
                    key={`ft-${tk}`}
                    position={[Math.cos(ta) * 0.19, 0.14, Math.sin(ta) * 0.19]}
                  >
                    <coneGeometry args={[0.055, 0.28, 5]} />
                    <meshStandardMaterial
                      color="#f0f9ff"
                      emissive="#7dd3fc"
                      emissiveIntensity={1.7}
                    />
                  </mesh>
                )
              })}
            </group>
            <mesh position={[-0.1, 1.24, -0.285]}>
              <sphereGeometry args={[0.064, 8, 8]} />
              <meshBasicMaterial color="#0c4a6e" />
            </mesh>
            <mesh position={[0.1, 1.24, -0.285]}>
              <sphereGeometry args={[0.064, 8, 8]} />
              <meshBasicMaterial color="#0c4a6e" />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 8D. PORCELAIN GOLEM: Cracked Victorian China Armor Shell         */}
        {/* ================================================================ */}
        {type === 'porcelain' && (
          <group>
            <mesh geometry={assets.ironHelmGeom} scale={[1.08, 1.06, 1.08]} castShadow>
              <meshStandardMaterial
                map={assets.porcelainTex}
                color={isHitFlash ? '#ffffff' : hpRatio < 0.55 ? '#e9d5ff' : '#ffffff'}
                emissive={hpRatio < 0.55 ? '#9333ea' : '#7c3aed'}
                emissiveIntensity={hpRatio < 0.55 ? 0.9 : 0.22}
                roughness={0.22}
                metalness={0.12}
                transparent={isHidden}
                opacity={opacity}
              />
            </mesh>
            {/* Gilded Porcelain Mantle Rings + Glowing Cracked Seam Halo */}
            <mesh position={[0, 1.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.51, 0.055, 8, 20]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.24} />
            </mesh>
            <group ref={ornamentRef} position={[0, 0.85, 0]}>
              <mesh rotation={[Math.PI / 2.2, 0.3, 0]}>
                <torusGeometry args={[0.68, 0.04, 8, 22]} />
                <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={1.8} />
              </mesh>
            </group>
            <mesh position={[-0.13, 1.12, -0.485]}>
              <boxGeometry args={[0.13, 0.06, 0.04]} />
              <meshBasicMaterial color="#6b21a8" />
            </mesh>
            <mesh position={[0.13, 1.12, -0.485]}>
              <boxGeometry args={[0.13, 0.06, 0.04]} />
              <meshBasicMaterial color="#6b21a8" />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 8E. PHANTOM STEED: Sculpted Armored Headless Nightmare Rider     */}
        {/* ================================================================ */}
        {type === 'wraith_knight' && (
          <group>
            {/* Sleek Sculpted Capsule Obsidian-Indigo Phantom Horse Barrel + Caparison Armor (faces -Z) */}
            <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.32, 0.78, 8, 14]} />
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color={isHitFlash ? '#ffffff' : '#2e296e'}
                emissive="#4f46e5"
                emissiveIntensity={0.8}
                roughness={0.36}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Gilded Breastplate Bard & Flowing Spectral Horse Tail (+Z) */}
            <mesh position={[0, 0.98, -0.48]} rotation={[0.3, 0, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.31, 0.36, 10]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#475569"
                metalness={0.72}
                roughness={0.34}
              />
            </mesh>
            <mesh
              geometry={assets.ghostTailCurveGeom}
              position={[0, 0.28, 0.56]}
              scale={[0.9, 0.9, 0.85]}
            >
              <meshStandardMaterial
                color="#67e8f9"
                emissive="#0ea5e9"
                emissiveIntensity={1.5}
                transparent
                opacity={opacity * 0.9}
              />
            </mesh>
            {/* Sculpted Arching Tapered Horse Neck + Glowing Spectral Mane Crest (-Z) */}
            <mesh position={[0, 1.28, -0.48]} rotation={[-0.44, 0, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.22, 0.58, 10]} />
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color="#2e296e"
                emissive="#4f46e5"
                emissiveIntensity={0.8}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Forward Tapered Spectral Horse Skull Head, Pointed Ears & Blazing Cyan Eyes (-Z) */}
            <mesh position={[0, 1.52, -0.76]} rotation={[Math.PI / 2 + 0.32, 0, 0]} castShadow>
              <capsuleGeometry args={[0.15, 0.28, 6, 10]} />
              <meshStandardMaterial
                map={assets.ghostClothTex}
                color="#3b3696"
                emissive="#6366f1"
                emissiveIntensity={0.95}
                transparent
                opacity={opacity}
              />
            </mesh>
            {[-0.1, 0.1].map((ex, ei) => (
              <React.Fragment key={`he-${ei}`}>
                <mesh position={[ex, 1.72, -0.64]} rotation={[-0.2, 0, ex > 0 ? -0.2 : 0.2]}>
                  <coneGeometry args={[0.045, 0.16, 6]} />
                  <meshStandardMaterial
                    color="#3b3696"
                    emissive="#6366f1"
                    emissiveIntensity={0.9}
                  />
                </mesh>
                <mesh position={[ex * 1.15, 1.55, -0.94]}>
                  <sphereGeometry args={[0.048, 8, 8]} />
                  <meshBasicMaterial color="#38bdf8" />
                </mesh>
              </React.Fragment>
            ))}
            {/* Armored Headless Rider Draped Cloak Mantle + Levitating Soul-Flame Head */}
            <mesh
              geometry={assets.ghostSheetGeom}
              position={[0, 1.04, 0.14]}
              scale={[0.72, 0.64, 0.72]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.bossMantleTex}
                color="#4338ca"
                emissive="#6366f1"
                emissiveIntensity={0.85}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            <group ref={ornamentRef} position={[0, 2.22, 0.14]}>
              <mesh geometry={assets.victorianLanternGeom} scale={0.76}>
                <meshStandardMaterial color="#bae6fd" emissive="#0ea5e9" emissiveIntensity={2.4} />
              </mesh>
            </group>
            {/* 4 Sculpted Spectral Legs & Blazing Hooves */}
            {[
              [-0.22, 0.48, -0.44],
              [0.22, 0.48, -0.44],
              [-0.22, 0.48, 0.44],
              [0.22, 0.48, 0.44],
            ].map((hp, hi) => (
              <group key={`wh-${hi}`} position={hp as [number, number, number]}>
                <mesh position={[0, 0.08, 0]}>
                  <cylinderGeometry args={[0.068, 0.055, 0.46, 8]} />
                  <meshStandardMaterial
                    color="#2e296e"
                    emissive="#4f46e5"
                    emissiveIntensity={0.9}
                  />
                </mesh>
                <mesh position={[0, -0.18, 0]}>
                  <cylinderGeometry args={[0.058, 0.08, 0.14, 8]} />
                  <meshStandardMaterial
                    color="#38bdf8"
                    emissive="#0ea5e9"
                    emissiveIntensity={2.0}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* ================================================================ */}
        {/* 8F. CRIMSON DREADNOUGHT: Colossal Ironclad Victorian War-Zeppelin */}
        {/* ================================================================ */}
        {type === 'dreadnought' && (
          <group>
            {/* Colossal Armored Crimson-Iron Hull Envelope (faces -Z) */}
            <mesh position={[0, 1.85, 0]} scale={[0.92, 0.82, 1.75]} castShadow>
              <sphereGeometry args={[1.05, 18, 14]} />
              <meshStandardMaterial
                map={assets.bossMantleTex}
                color={isHitFlash ? '#ffffff' : hpRatio < 0.45 ? '#ef4444' : '#991b1b'}
                emissive="#7f1d1d"
                emissiveIntensity={0.55}
                metalness={0.52}
                roughness={0.38}
              />
            </mesh>
            {/* Heavy Brass Armored Ribs elliptically contoured flush to the War-Zeppelin envelope! */}
            {[
              { rz: -0.85, k: 0.895 },
              { rz: 0, k: 1.005 },
              { rz: 0.85, k: 0.895 },
            ].map((rib, ri) => (
              <mesh
                key={`dr-${ri}`}
                position={[0, 1.85, rib.rz]}
                scale={[0.97 * rib.k, 0.868 * rib.k, 1]}
              >
                <torusGeometry args={[1.0, 0.068, 8, 24]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
              </mesh>
            ))}
            {/* Twin Brass Suspension Struts linking hull to Gondola */}
            {[-0.36, 0.36].map((sx, si) => (
              <mesh key={`ds-${si}`} position={[sx, 1.04, 0]}>
                <boxGeometry args={[0.07, 0.34, 1.1]} />
                <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
              </mesh>
            ))}
            {/* Suspended Armored Gondola with Glowing Furnace Windows */}
            <mesh position={[0, 0.78, 0]} castShadow>
              <boxGeometry args={[0.88, 0.56, 1.65]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#334155"
                metalness={0.78}
                roughness={0.34}
              />
            </mesh>
            {[-0.45, 0, 0.45].map((wz, wi) => (
              <React.Fragment key={`dw-${wi}`}>
                <mesh position={[-0.46, 0.82, wz]}>
                  <boxGeometry args={[0.04, 0.2, 0.24]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
                <mesh position={[0.46, 0.82, wz]}>
                  <boxGeometry args={[0.04, 0.2, 0.24]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              </React.Fragment>
            ))}
            {/* Forward Armored Ram Prow (-Z) + Rear Spinning Brass Propeller (+Z) */}
            <mesh position={[0, 1.85, -1.96]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.42, 0.62, 8]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
            </mesh>
            {/* Brass Tail Propeller Drive Hub connecting stern hull cleanly to spinning propeller */}
            <mesh position={[0, 1.85, 1.84]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.24, 0.24, 10]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
            </mesh>
            <group ref={ornamentRef} position={[0, 1.85, 1.96]}>
              <mesh>
                <boxGeometry args={[1.35, 0.14, 0.08]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <boxGeometry args={[1.35, 0.14, 0.08]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
              </mesh>
            </group>
            {/* Armored Side Stabilizer Fins */}
            <mesh position={[-1.02, 1.85, 0.65]} castShadow>
              <boxGeometry args={[0.62, 0.08, 0.92]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#7f1d1d"
                metalness={0.7}
                roughness={0.35}
              />
            </mesh>
            <mesh position={[1.02, 1.85, 0.65]} castShadow>
              <boxGeometry args={[0.62, 0.08, 0.92]} />
              <meshStandardMaterial
                map={assets.metalTex}
                color="#7f1d1d"
                metalness={0.7}
                roughness={0.35}
              />
            </mesh>
          </group>
        )}

        {/* ================================================================ */}
        {/* 9. GHOST KING (Phantom Sovereign): Sculpted Lich-King Monarch    */}
        {/*    - Anatomical Skull + Roaring Jaw + Jeweled 6-Spire Crown      */}
        {/*    - Billowing Damask Cape, Spiked Pauldrons & Soul-Reliquary!   */}
        {/* ================================================================ */}
        {type === 'boss' && (
          <group>
            {/* Undulating Royal Crimson & Gold Damask Spectral Lower Shroud */}
            <mesh geometry={assets.bossMantleGeom} scale={[0.96, 0.84, 0.96]} castShadow>
              <meshStandardMaterial
                map={assets.bossMantleTex}
                color={isHitFlash ? '#ffffff' : '#f8e6ea'}
                emissive="#9f1239"
                emissiveIntensity={0.62}
                roughness={0.42}
                side={THREE.DoubleSide}
                transparent
                opacity={opacity}
              />
            </mesh>
            {/* Glowing Spectral Ectoplasm Vortex Core shimmering inside lower shroud */}
            <mesh position={[0, 0.62, 0]}>
              <coneGeometry args={[0.38, 0.88, 12]} />
              <meshStandardMaterial
                color="#fda4af"
                emissive="#e11d48"
                emissiveIntensity={1.65}
                transparent
                opacity={0.72}
              />
            </mesh>

            {/* Ornate Gilded Front Royal Tabard Sash hanging cleanly down front (-Z) */}
            <mesh position={[0, 0.72, -0.58]} rotation={[-0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.34, 0.82, 0.04]} />
              <meshStandardMaterial
                map={assets.bossMantleTex}
                color="#fef08a"
                emissive="#be123c"
                emissiveIntensity={0.42}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, 0.31, -0.63]} rotation={[-0.14, 0, Math.PI / 4]}>
              <boxGeometry args={[0.24, 0.24, 0.042]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
            </mesh>

            {/* Sculpted Gothic Fluted Obsidian-Crimson Royal Cuirass */}
            <mesh
              geometry={assets.knightArmorCuirassGeom}
              position={[0, 0.96, -0.02]}
              scale={[1.34, 1.15, 1.32]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#261320"
                metalness={0.76}
                roughness={0.32}
              />
            </mesh>
            {/* Gilded Royal Waist Belt & Ribcage Sternum Emblem + Blazing Sovereign Ruby Core (-Z) */}
            <mesh position={[0, 1.06, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.45, 0.055, 8, 20]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
            </mesh>
            {[-0.24, -0.08, 0.08].map((ry, ri) => (
              <mesh
                key={`rib-${ri}`}
                position={[0, 1.48 + ry, -0.49 - (1 - Math.abs(ri - 1)) * 0.04]}
                rotation={[0, 0, 0]}
              >
                <boxGeometry args={[0.52 - ri * 0.06, 0.045, 0.06]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
              </mesh>
            ))}
            <mesh position={[0, 1.44, -0.58]}>
              <octahedronGeometry args={[0.145, 0]} />
              <meshStandardMaterial
                color="#fff1f2"
                emissive="#f43f5e"
                emissiveIntensity={2.6}
                roughness={0.18}
              />
            </mesh>
            <mesh position={[0, 1.44, -0.56]}>
              <torusGeometry args={[0.17, 0.028, 8, 16]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
            </mesh>

            {/* High Flared Royal Gothic Mantle Collar + Flowing Billowing Cape Train (+Z) */}
            <mesh
              geometry={assets.bossCollarGeom}
              position={[0, 1.78, 0.34]}
              rotation={[-0.26, 0, 0]}
              scale={[1.15, 1.12, 1.1]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.bossMantleTex}
                emissive="#9f1239"
                emissiveIntensity={0.58}
                roughness={0.44}
              />
            </mesh>
            {/* Gilded Collar Rim + Brooch Clasps */}
            <mesh position={[0, 1.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.5, 0.085, 10, 24]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
            </mesh>
            <group ref={tailOrShawlRef} position={[0, 1.76, 0.3]}>
              <mesh geometry={assets.bossCapeGeom} castShadow>
                <meshStandardMaterial
                  map={assets.bossMantleTex}
                  color="#ffffff"
                  emissive="#881337"
                  emissiveIntensity={0.48}
                  roughness={0.48}
                  side={THREE.DoubleSide}
                  transparent
                  opacity={Math.min(1, opacity + 0.04)}
                />
              </mesh>
            </group>

            {/* Layered Spiked Obsidian & Gold Gothic Pauldrons (Left & Right) */}
            {[-1, 1].map((side, si) => (
              <group
                key={`bpld-${si}`}
                position={[side * 0.66, 1.66, -0.02]}
                rotation={[0, 0, side * -0.34]}
              >
                <mesh geometry={assets.bossPauldronGeom} castShadow>
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#2a1624"
                    metalness={0.78}
                    roughness={0.3}
                  />
                </mesh>
                <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.36, 0.036, 8, 18]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
                </mesh>
                {/* Upward-swept Royal Gothic Pauldron Crest Spires */}
                <mesh position={[side * 0.12, 0.34, 0]} rotation={[0, 0, side * -0.24]} castShadow>
                  <coneGeometry args={[0.085, 0.44, 6]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[side * 0.28, 0.2, 0]} rotation={[0, 0, side * -0.58]} castShadow>
                  <coneGeometry args={[0.06, 0.28, 6]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
                </mesh>
              </group>
            ))}

            {/* Articulated Sculpted Sovereign Lich-Skull Head + Roaring Mandible Jawbone */}
            <group ref={headRef} position={[0, 2.2, -0.02]}>
              {/* Ethereal Spine / Spectral Soul-Throat Flame inside neck */}
              <mesh position={[0, -0.28, 0.02]}>
                <cylinderGeometry args={[0.12, 0.16, 0.34, 10]} />
                <meshStandardMaterial color="#fecdd3" emissive="#e11d48" emissiveIntensity={2.0} />
              </mesh>
              {/* Anatomically Sculpted Bone Cranium (Brow Ridge, Cheekbones, Recessed Sockets!) */}
              <mesh geometry={assets.bossSkullGeom} castShadow>
                <meshStandardMaterial
                  map={assets.boneTex}
                  color="#fff3c4"
                  emissive="#d97706"
                  emissiveIntensity={0.62}
                  roughness={0.38}
                  metalness={0.08}
                />
              </mesh>
              {/* Deep Shadowed Eye Cavities + Blazing Crimson-Gold Sovereign Eyes (-Z) */}
              <mesh position={[-0.135, 0.02, -0.29]}>
                <sphereGeometry args={[0.082, 10, 10]} />
                <meshBasicMaterial color="#1a040c" />
              </mesh>
              <mesh position={[0.135, 0.02, -0.29]}>
                <sphereGeometry args={[0.082, 10, 10]} />
                <meshBasicMaterial color="#1a040c" />
              </mesh>
              <mesh position={[-0.135, 0.02, -0.35]}>
                <sphereGeometry args={[0.044, 8, 8]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
              <mesh position={[0.135, 0.02, -0.35]}>
                <sphereGeometry args={[0.044, 8, 8]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
              {/* Subtle Crimson Eye-Flame Wisps trailing from sockets */}
              <mesh position={[-0.145, 0.05, -0.36]} rotation={[0.3, 0, 0.35]} scale={0.28}>
                <coneGeometry args={[0.12, 0.42, 6]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              <mesh position={[0.145, 0.05, -0.36]} rotation={[0.3, 0, -0.35]} scale={0.28}>
                <coneGeometry args={[0.12, 0.42, 6]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              {/* Dark Nasal Cavity & Articulated Roaring Spectral Mandible Jawbone */}
              <mesh position={[0, -0.09, -0.32]} rotation={[0, 0, Math.PI]}>
                <coneGeometry args={[0.045, 0.09, 4]} />
                <meshBasicMaterial color="#1a040c" />
              </mesh>
              <group ref={jawRef} position={[0, -0.28, -0.18]}>
                <mesh geometry={assets.bossJawGeom} castShadow>
                  <meshStandardMaterial
                    map={assets.boneTex}
                    color="#fde68a"
                    emissive="#b45309"
                    emissiveIntensity={0.55}
                    roughness={0.38}
                  />
                </mesh>
              </group>
            </group>

            {/* Floating Jeweled 6-Spire Gothic Cathedral Crown + Backlit Golden Sovereign Halo! */}
            <group ref={crownRef} position={[0, 2.54, -0.02]}>
              <mesh geometry={assets.bossCrownGeom} castShadow>
                <meshStandardMaterial
                  map={assets.brassTex}
                  color="#fef08a"
                  emissive="#f59e0b"
                  emissiveIntensity={1.15}
                  metalness={0.86}
                  roughness={0.2}
                />
              </mesh>
              {/* Embedded Ruby Crown Jewels ringing the circlet band */}
              {[0, 1, 2, 3, 4, 5].map((ji) => {
                const ja = (ji * Math.PI) / 3 - Math.PI / 2
                return (
                  <mesh key={`cj-${ji}`} position={[Math.cos(ja) * 0.38, 0.1, Math.sin(ja) * 0.38]}>
                    <octahedronGeometry args={[ji === 0 ? 0.068 : 0.048, 0]} />
                    <meshStandardMaterial
                      color="#ffe4e6"
                      emissive="#f43f5e"
                      emissiveIntensity={2.4}
                    />
                  </mesh>
                )
              })}
              {/* Regal Backlit Sovereign Iron-and-Gold Sunburst Halo Arc behind Crown */}
              <mesh position={[0, 0.18, 0.24]}>
                <torusGeometry args={[0.64, 0.028, 8, 28]} />
                <meshStandardMaterial
                  map={assets.brassTex}
                  color="#fde047"
                  emissive="#f59e0b"
                  emissiveIntensity={1.45}
                  metalness={0.85}
                />
              </mesh>
            </group>

            {/* Articulated Left Commanding Armored Gauntlet + Levitating Summoning Soul-Orb */}
            <group ref={armLRef} position={[-0.68, 1.56, -0.06]}>
              <mesh position={[0, -0.18, -0.16]} rotation={[0.78, 0, 0.22]} castShadow>
                <capsuleGeometry args={[0.105, 0.32, 6, 10]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#3a1728"
                  metalness={0.68}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[-0.06, -0.32, -0.32]} castShadow>
                <sphereGeometry args={[0.11, 10, 10]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
              </mesh>
              <mesh position={[-0.08, -0.44, -0.48]} rotation={[1.2, 0, 0.16]} castShadow>
                <cylinderGeometry args={[0.11, 0.09, 0.28, 8]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
              </mesh>
              {/* Clawed Royal Gauntlet Fingertips + Pulsing Crimson Summoning Orb */}
              {[-0.06, 0, 0.06].map((fx, fi) => (
                <mesh
                  key={`lc-${fi}`}
                  position={[-0.08 + fx, -0.48, -0.66]}
                  rotation={[-Math.PI / 2, 0, 0]}
                >
                  <coneGeometry args={[0.024, 0.14, 5]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
                </mesh>
              ))}
              <mesh position={[-0.08, -0.32, -0.72]}>
                <octahedronGeometry args={[0.13, 0]} />
                <meshStandardMaterial color="#fecdd3" emissive="#f43f5e" emissiveIntensity={2.5} />
              </mesh>
            </group>

            {/* Articulated Right Scepter Arm wielding the Grand Sovereign Soul-Reliquary Scepter! */}
            <group ref={armRRef} position={[0.68, 1.56, -0.06]}>
              <mesh position={[0, -0.18, -0.16]} rotation={[0.82, 0, -0.22]} castShadow>
                <capsuleGeometry args={[0.105, 0.32, 6, 10]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#3a1728"
                  metalness={0.68}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[0.06, -0.3, -0.32]} castShadow>
                <sphereGeometry args={[0.11, 10, 10]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
              </mesh>
              <mesh position={[0.08, -0.38, -0.44]} rotation={[1.15, 0, -0.14]} castShadow>
                <cylinderGeometry args={[0.11, 0.09, 0.26, 8]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
              </mesh>
              {/* Grand Sovereign Soul-Reliquary Scepter (tall gilded staff + crescent cage + blazing crystal!) */}
              <group position={[0.1, -0.26, -0.52]}>
                <mesh position={[0, 0.24, 0]} castShadow>
                  <cylinderGeometry args={[0.042, 0.052, 2.05, 10]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.24} />
                </mesh>
                {/* Bottom gilded butt-spike */}
                <mesh position={[0, -0.84, 0]} rotation={[Math.PI, 0, 0]}>
                  <coneGeometry args={[0.065, 0.24, 6]} />
                  <meshStandardMaterial map={assets.brassTex} metalness={0.86} roughness={0.22} />
                </mesh>
                {/* Top Ornate Crescent Reliquary Cage cradling the Sovereign Soul Crystal */}
                <group position={[0, 1.38, 0]}>
                  <mesh>
                    <torusGeometry args={[0.28, 0.04, 8, 22]} />
                    <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
                  </mesh>
                  <mesh rotation={[0, Math.PI / 2, 0]}>
                    <torusGeometry args={[0.24, 0.028, 8, 20]} />
                    <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, 0.38, 0]}>
                    <coneGeometry args={[0.075, 0.34, 4]} />
                    <meshStandardMaterial map={assets.brassTex} metalness={0.88} roughness={0.2} />
                  </mesh>
                  <mesh>
                    <octahedronGeometry args={[0.17, 0]} />
                    <meshStandardMaterial
                      color="#fffbeb"
                      emissive="#f43f5e"
                      emissiveIntensity={2.8}
                    />
                  </mesh>
                </group>
              </group>
            </group>

            {/* 3 Harmonic-Weaving Sovereign Soul-Wisp Escorts orbiting the Ghost King */}
            <group ref={ornamentRef} position={[0, 1.24, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.12, 0.044, 8, 28]} />
                <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={1.65} />
              </mesh>
              {[0, 1, 2].map((k) => {
                const a = (k * Math.PI * 2) / 3
                return (
                  <mesh
                    key={`bo-${k}`}
                    geometry={assets.flameGeom}
                    position={[Math.cos(a) * 1.12, 0.15, Math.sin(a) * 1.12]}
                    scale={0.78}
                  >
                    <meshStandardMaterial
                      color="#fef08a"
                      emissive="#fbbf24"
                      emissiveIntensity={2.2}
                    />
                  </mesh>
                )
              })}
            </group>
          </group>
        )}
        {/* Visual Fortified/Armored Steel Bands nested inside animRef & sized per-archetype so they NEVER clip hulls, limbs, or twins! */}
        {isArmored &&
          (() => {
            const bandY =
              type === 'dreadnought'
                ? 1.85
                : type === 'boss'
                  ? 1.22
                  : type === 'ship'
                    ? 0.92
                    : type === 'wraith_knight'
                      ? 0.96
                      : 0.72
            const bandR =
              type === 'dreadnought'
                ? 1.18
                : type === 'ship'
                  ? 1.05
                  : type === 'boss'
                    ? 0.88
                    : type === 'wraith_knight'
                      ? 0.76
                      : type === 'split'
                        ? 0.68
                        : type === 'heavy' || type === 'porcelain'
                          ? 0.64
                          : 0.52
            return (
              <group position={[0, bandY, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[bandR, 0.055, 8, 22]} />
                  <meshStandardMaterial
                    map={assets.metalTex}
                    color="#94a3b8"
                    metalness={0.78}
                    roughness={0.32}
                  />
                </mesh>
                <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[bandR * 0.94, 0.04, 8, 22]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.72} roughness={0.34} />
                </mesh>
              </group>
            )
          })()}
      </group>

      {/* Subtle Cloaked Violet Shimmer Ring for Cloaked Special Ghosts */}
      {isHidden && type !== 'sneaky' && (
        <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.65, 20]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.65} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Sculpted Jagged Frost Crystal Cluster when Frozen */}
      {isFrozen && (
        <mesh geometry={assets.iceCrystalClusterGeom} position={[0, 0.96, 0]}>
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={1.15}
            roughness={0.14}
            metalness={0.12}
            transparent
            opacity={0.48}
          />
        </mesh>
      )}

      {/* Animated Licking Soul-Flames when Burning */}
      {isBurning && (
        <group ref={burnFlamesRef} position={[0, 0.35, 0]}>
          {[0, 1, 2].map((k) => {
            const a = (k * Math.PI * 2) / 3
            return (
              <mesh
                key={`bf-${k}`}
                geometry={assets.flameGeom}
                position={[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4]}
                scale={0.72}
              >
                <meshStandardMaterial color="#fef08a" emissive="#f97316" emissiveIntensity={2.2} />
              </mesh>
            )
          })}
        </group>
      )}

      {(isChilled || isFrozen) && (
        <mesh position={[0, 0.118 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.62, 20]} />
          <meshBasicMaterial
            color={isFrozen ? '#e0f2fe' : '#38bdf8'}
            transparent
            opacity={0.88}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {isAcid && (
        <mesh position={[0, 0.138 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.66, 20]} />
          <meshBasicMaterial
            color="#4ade80"
            transparent
            opacity={0.86}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {isWeak && (
        <mesh position={[0, 0.158 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.6, 0.72, 20]} />
          <meshBasicMaterial
            color="#f472b6"
            transparent
            opacity={0.84}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {(type === 'boss' || type === 'dreadnought') && (
        <mesh position={[0, 0.106 + ringZOff, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.45, 1.62, 32]} />
          <meshBasicMaterial
            color="#fbbf24"
            transparent
            opacity={0.42}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Only show floating health bar once ghost has taken damage */}
      {hpRatio < 0.99 && (
        <group position={[0, barY, 0]}>
          <mesh position={[0, 0, -0.015]}>
            <planeGeometry args={[barWidth + 0.08, 0.16]} />
            <meshBasicMaterial color="#020617" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-(barWidth * (1 - Math.max(0.02, hpRatio))) * 0.5, 0, 0.01]}>
            <planeGeometry args={[barWidth * Math.max(0.02, hpRatio), 0.1]} />
            <meshBasicMaterial
              color={hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#fbbf24' : '#f87171'}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}
    </group>
  )
})

/** Live 3D Placement Preview of the actual tower you're about to build! */
export const TowerPlacementGhost = React.memo(function TowerPlacementGhost({
  type,
}: {
  type: TowerType
}) {
  const emptyAnimRef = useRef<Map<string, TowerAnimState>>(new Map())
  return (
    <group scale={0.96} raycast={() => null}>
      <TowerModel
        towerId={`__preview_${type}`}
        type={type}
        level={1}
        branch="none"
        isSelected={false}
        isBoosted={false}
        animMapRef={emptyAnimRef}
      />
    </group>
  )
})

/** Interactive Bonus Golden Ghost Wisp (Tap for bonus Ghost Coins!). */
export function GoldenWispVisual({ onTap }: { onTap: () => void }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const orbRef = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const groundRuneRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 3.2
      orbRef.current.position.y = 1.65 + Math.sin(t * 5.2) * 0.28
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 3.8
    }
    if (groundRuneRef.current) {
      groundRuneRef.current.rotation.z = t * 2.1
    }
  })

  return (
    <group
      onClick={(e) => {
        e.stopPropagation()
        onTap()
      }}
    >
      <mesh position={[0, 1.6, 0]} visible={false}>
        <sphereGeometry args={[1.35, 10, 10]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={groundRuneRef} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial
          map={assets.sunRuneTex}
          color="#fef08a"
          transparent
          opacity={0.9}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <group ref={orbRef} position={[0, 1.65, 0]}>
        <mesh castShadow>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={2.6}
            metalness={0.4}
            roughness={0.2}
          />
        </mesh>
        <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[0.82, 0.075, 8, 20]} />
          <meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={2.2} />
        </mesh>
      </group>
    </group>
  )
}
