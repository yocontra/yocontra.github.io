import { useFrame } from '@react-three/fiber'
import React, { type MutableRefObject, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createVictorianCoatTexture } from './PaintedTextures'
import {
  createCaretakerHatCrownGeometry,
  createSculptedFlameGeometry,
  createSculptedLathe,
  createStylizedFaceTexture,
  createTaperedTube,
} from './SculptedGeometries'
import type { CaretakerActionAnim } from './types'

export interface InnkeeperCharacterProps {
  state: 'idle' | 'walk' | 'run'
  isHolding: boolean
  isDashing: boolean
  feverActive?: boolean
  actionAnimRef?: MutableRefObject<CaretakerActionAnim>
}

/**
 * Showcase stylized Victorian Haunted-Inn Caretaker (authored facing -Z, boot soles at Y = 0).
 * Features full-body imperative gesture animations (bell ring, ritual conjure, serving flourish bow,
 * poltergeist ward slam, aerodynamic dash) plus breathing, curious idle glances & hat secondary motion.
 */
export function InnkeeperCharacter({
  state,
  isHolding,
  isDashing,
  feverActive = false,
  actionAnimRef,
}: InnkeeperCharacterProps) {
  const rootRef = useRef<THREE.Group>(null)
  const torsoRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const hatRef = useRef<THREE.Group>(null)
  const capeRef = useRef<THREE.Mesh>(null)
  const leftLegRef = useRef<THREE.Group>(null)
  const rightLegRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const lanternSwingRef = useRef<THREE.Group>(null)
  const hipBellRef = useRef<THREE.Mesh>(null)
  const handBellRef = useRef<THREE.Group>(null)

  const {
    coatGeo,
    capeletGeo,
    hatBrimGeo,
    hatCrownTubeGeo,
    hairBackGeo,
    bangsArcGeo,
    curlLeftGeo,
    curlRightGeo,
    flameGeo,
    sleeveGeo,
    faceTex,
    coatTex,
  } = useMemo(() => {
    // Optimized ~920-tri total hero Caretaker budget (crisp stylized low-mid poly)
    const coat = createSculptedLathe(
      [
        [0.37, 0.0],
        [0.33, 0.16],
        [0.24, 0.36],
        [0.2, 0.5],
        [0.24, 0.68],
        [0.21, 0.82],
        [0.14, 0.88],
      ],
      {
        curveSteps: 7,
        radialSegments: 12,
        pleatCount: 6,
        pleatAmp: 0.055,
        pleatStartY: 0,
        pleatEndY: 0.58,
        scallopAmp: 0.02,
        scallopCount: 6,
      },
    )

    // Capelet pivoted at the collar (y = 0 down to -0.29) so dash flare lifts cleanly without clipping chest!
    const cape = createSculptedLathe(
      [
        [0.39, -0.29],
        [0.34, -0.19],
        [0.26, -0.08],
        [0.16, 0.0],
      ],
      {
        curveSteps: 5,
        radialSegments: 14,
        pleatCount: 6,
        pleatAmp: 0.045,
        pleatStartY: 0,
        pleatEndY: 0.85,
        scallopAmp: 0.016,
        scallopCount: 6,
      },
    )

    // Wide sculpted brim tucking cleanly into the r = 0.262 crown wall with gentle rolled rim (zero skull/hair clipping!)
    const brim = createSculptedLathe(
      [
        [0.23, -0.015],
        [0.265, 0.005],
        [0.34, 0.02],
        [0.46, -0.012],
        [0.52, -0.044],
        [0.505, -0.052],
      ],
      {
        curveSteps: 6,
        radialSegments: 16,
        scallopAmp: 0.015,
        scallopCount: 3,
      },
    )

    const crownTube = createCaretakerHatCrownGeometry()

    // Chestnut hair back tucked cleanly beneath the hatline (max Y = 0.205, max R = 0.225 under brim -> ZERO hat clipping!)
    const hBack = createSculptedLathe(
      [
        [0.19, -0.17],
        [0.265, -0.06],
        [0.272, 0.05],
        [0.235, 0.155],
        [0.14, 0.198],
        [0.0, 0.205],
      ],
      {
        curveSteps: 6,
        radialSegments: 12,
        phiStart: -Math.PI * 0.66,
        phiLength: Math.PI * 1.32,
      },
    )

    const bangs = createTaperedTube(
      [
        [-0.22, 0.09, -0.14],
        [-0.12, 0.152, -0.222],
        [0.02, 0.162, -0.238],
        [0.15, 0.138, -0.214],
        [0.23, 0.08, -0.13],
      ],
      0.048,
      0.044,
      7,
      6,
    )

    const curlL = createTaperedTube(
      [
        [-0.21, 0.12, -0.08],
        [-0.26, -0.01, -0.09],
        [-0.24, -0.14, -0.04],
        [-0.18, -0.2, 0.02],
      ],
      0.062,
      0.024,
      5,
      5,
    )
    const curlR = createTaperedTube(
      [
        [0.21, 0.12, -0.08],
        [0.26, -0.01, -0.09],
        [0.24, -0.14, -0.04],
        [0.18, -0.2, 0.02],
      ],
      0.062,
      0.024,
      5,
      5,
    )

    const sleeve = createSculptedLathe(
      [
        [0.095, -0.32],
        [0.08, -0.25],
        [0.072, -0.12],
        [0.082, 0.0],
        [0.0, 0.05],
      ],
      { curveSteps: 4, radialSegments: 7 },
    )

    const flame = createSculptedFlameGeometry(0.052, 0.15)
    const fTex = createStylizedFaceTexture('caretaker')
    const cTex = createVictorianCoatTexture()

    return {
      coatGeo: coat,
      capeletGeo: cape,
      hatBrimGeo: brim,
      hatCrownTubeGeo: crownTube,
      hairBackGeo: hBack,
      bangsArcGeo: bangs,
      curlLeftGeo: curlL,
      curlRightGeo: curlR,
      flameGeo: flame,
      sleeveGeo: sleeve,
      faceTex: fTex,
      coatTex: cTex,
    }
  }, [])

  useEffect(() => {
    return () => {
      coatGeo.dispose()
      capeletGeo.dispose()
      hatBrimGeo.dispose()
      hatCrownTubeGeo.dispose()
      hairBackGeo.dispose()
      bangsArcGeo.dispose()
      curlLeftGeo.dispose()
      curlRightGeo.dispose()
      flameGeo.dispose()
      sleeveGeo.dispose()
      faceTex.dispose()
      coatTex.dispose()
    }
  }, [
    coatGeo,
    capeletGeo,
    hatBrimGeo,
    hatCrownTubeGeo,
    hairBackGeo,
    bangsArcGeo,
    curlLeftGeo,
    curlRightGeo,
    flameGeo,
    sleeveGeo,
    faceTex,
    coatTex,
  ])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    const isMoving = state !== 'idle'
    const freq = state === 'run' || isDashing ? 11.5 : 8.2
    const amp = state === 'run' || isDashing ? 0.66 : 0.46

    // Advance imperative action gesture timer
    let actKind: CaretakerActionAnim['kind'] = 'none'
    let actU = 0
    if (actionAnimRef && actionAnimRef.current.kind !== 'none') {
      actionAnimRef.current.time += dt
      if (actionAnimRef.current.time >= actionAnimRef.current.duration) {
        actionAnimRef.current.kind = 'none'
        actionAnimRef.current.time = 0
      } else {
        actKind = actionAnimRef.current.kind
        actU = Math.min(
          1,
          actionAnimRef.current.time / Math.max(0.05, actionAnimRef.current.duration),
        )
      }
    }
    const actEnv = actKind !== 'none' ? Math.sin(actU * Math.PI) : 0

    // Show brass bell in left hand during 'bell' ring gesture, clipped at hip otherwise
    const ringingBell = actKind === 'bell'
    if (hipBellRef.current) hipBellRef.current.visible = !ringingBell
    if (handBellRef.current) {
      handBellRef.current.visible = ringingBell
      if (ringingBell) {
        handBellRef.current.rotation.z = Math.sin(actU * Math.PI * 6) * 0.48
      }
    }

    if (rootRef.current) {
      const bounce = isMoving
        ? Math.abs(Math.sin(t * freq)) * (isDashing ? 0.085 : 0.052)
        : Math.sin(t * 2.2) * 0.014
      const actionHop =
        actKind === 'calm'
          ? Math.sin(actU * Math.PI) * 0.08
          : actKind === 'bell'
            ? Math.sin(actU * Math.PI) * 0.05
            : 0
      rootRef.current.position.y = bounce + actionHop

      let targetLean = isDashing ? -0.27 : state === 'run' ? -0.13 : isMoving ? -0.06 : 0
      if (actKind === 'serve') targetLean -= actEnv * 0.24 // polite theatrical bow!
      if (actKind === 'brew') targetLean -= actEnv * 0.16 // lean into altar
      if (actKind === 'bell') targetLean += actEnv * 0.12 // proud lift when ringing bell
      if (actKind === 'calm') targetLean -= Math.sin(actU * Math.PI) * 0.2 // crisp ward snap

      rootRef.current.rotation.x += (targetLean - rootRef.current.rotation.x) * 0.22

      // Subtle dash/action squash & stretch
      const dashStretch = isDashing ? 0.06 : 0
      const calmSquash = actKind === 'calm' && actU > 0.55 ? (1 - actU) * 0.12 : 0
      rootRef.current.scale.set(
        1 - dashStretch * 0.5 + calmSquash,
        1 + dashStretch - calmSquash,
        1 + dashStretch * 0.6 + calmSquash,
      )
    }

    if (torsoRef.current) {
      let targetYaw = isMoving ? Math.sin(t * freq) * 0.085 : Math.sin(t * 1.4) * 0.02
      if (actKind === 'bell') targetYaw += Math.sin(actU * Math.PI * 4) * 0.18
      if (actKind === 'brew') targetYaw += actEnv * 0.22
      if (actKind === 'serve') targetYaw -= actEnv * 0.18
      torsoRef.current.rotation.y += (targetYaw - torsoRef.current.rotation.y) * 0.24
      // Gentle breathing scale on chest
      const breath = 1 + Math.sin(t * 2.5) * 0.015
      torsoRef.current.scale.set(breath, 1, breath)
    }

    if (headRef.current) {
      // Curious idle head glance when standing still; focused gaze when moving/acting
      const idleLookY =
        !isMoving && actKind === 'none'
          ? Math.sin(t * 0.9) * Math.max(0, Math.sin(t * 0.35)) * 0.32
          : 0
      headRef.current.rotation.y += (idleLookY - headRef.current.rotation.y) * 0.1
      headRef.current.rotation.z = isMoving
        ? Math.sin(t * freq * 0.5) * 0.045
        : Math.sin(t * 1.8) * 0.025
      headRef.current.rotation.x =
        (isDashing ? 0.18 : 0) + (actKind === 'bell' ? -actEnv * 0.16 : 0)
    }

    if (hatRef.current) {
      // Secondary springy bounce on the caretaker hat during stride, dash & actions (clamped to never clip hair)
      const hatBob = isMoving ? Math.sin(t * freq - 0.5) * 0.045 : 0
      hatRef.current.rotation.x = -0.05 + hatBob + (isDashing ? 0.09 : 0)
      hatRef.current.rotation.z =
        -0.04 + (actKind === 'bell' ? Math.sin(actU * Math.PI * 5) * 0.1 : 0)
    }

    if (capeRef.current) {
      const capeLift =
        (isDashing ? 0.18 : isMoving ? 0.08 : 0.015) +
        actEnv * 0.08 +
        (isMoving ? Math.sin(t * freq) * 0.04 : 0)
      capeRef.current.rotation.x += (capeLift - capeRef.current.rotation.x) * 0.2
    }

    const legSwing = isMoving ? Math.sin(t * freq) * amp : 0
    if (leftLegRef.current) leftLegRef.current.rotation.x = legSwing
    if (rightLegRef.current) rightLegRef.current.rotation.x = -legSwing

    if (rightArmRef.current) {
      let targetRx = isHolding
        ? 0.62
        : 0.58 + (isMoving ? -legSwing * 0.24 : Math.sin(t * 2.2) * 0.05)
      let targetRz = 0
      if (actKind === 'brew') targetRx = 1.05 * actEnv + 0.45 * (1 - actEnv)
      if (actKind === 'calm') {
        targetRx = actU < 0.4 ? 1.55 : 0.25 // raise lantern high then snap downward!
        targetRz = -actEnv * 0.22
      }
      if (actKind === 'bell') targetRx = 0.85
      rightArmRef.current.rotation.x += (targetRx - rightArmRef.current.rotation.x) * 0.28
      rightArmRef.current.rotation.z += (targetRz - rightArmRef.current.rotation.z) * 0.25
    }

    if (leftArmRef.current) {
      let targetLx = isHolding ? 0.92 : isMoving ? legSwing * 0.52 : Math.sin(t * 2.1 + 1) * 0.05
      let targetLz = 0
      if (actKind === 'bell') {
        // Lift left arm overhead and shake brass Spectral Bell side-to-side!
        targetLx = 2.35
        targetLz = Math.sin(actU * Math.PI * 6) * 0.38
      } else if (actKind === 'brew') {
        targetLx = 1.25 + Math.sin(actU * Math.PI * 2) * 0.32
      } else if (actKind === 'serve') {
        targetLx = 1.45 * actEnv + 0.6 * (1 - actEnv)
        targetLz = 0.2 * actEnv
      } else if (actKind === 'calm') {
        targetLx = actU < 0.4 ? 1.9 : 0.3
        targetLz = actEnv * 0.28
      }
      leftArmRef.current.rotation.x += (targetLx - leftArmRef.current.rotation.x) * 0.32
      leftArmRef.current.rotation.z += (targetLz - leftArmRef.current.rotation.z) * 0.32
    }

    if (lanternSwingRef.current) {
      lanternSwingRef.current.rotation.z =
        Math.sin(t * 4.2) * 0.09 + (actKind === 'calm' ? Math.sin(actU * Math.PI * 4) * 0.35 : 0)
      lanternSwingRef.current.rotation.x =
        (isMoving ? 0.22 : 0) + (isDashing ? 0.35 : 0) + Math.cos(t * 3.6) * 0.07
    }
  })

  return (
    <group ref={rootRef}>
      {/* === ARTICULATED LEGS & SCULPTED LEATHER BOOTS (soles strictly at Y = 0) === */}
      {([-0.125, 0.125] as const).map((lx, idx) => (
        <group key={lx} ref={idx === 0 ? leftLegRef : rightLegRef} position={[lx, 0.48, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.064, 0.24, 7]} />
            <meshStandardMaterial color="#1d1530" roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.35, 0]} castShadow>
            <cylinderGeometry args={[0.076, 0.082, 0.22, 8]} />
            <meshPhysicalMaterial
              color="#33201a"
              roughness={0.44}
              metalness={0.08}
              clearcoat={0.22}
              clearcoatRoughness={0.42}
            />
          </mesh>
          <mesh position={[0, -0.245, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.018, 4, 8]} />
            <meshStandardMaterial color="#4a2e25" roughness={0.52} metalness={0.05} />
          </mesh>
          <mesh position={[0, -0.435, -0.042]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <capsuleGeometry args={[0.045, 0.12, 3, 7]} />
            <meshPhysicalMaterial
              color="#291915"
              roughness={0.42}
              metalness={0.08}
              clearcoat={0.25}
              clearcoatRoughness={0.4}
            />
          </mesh>
          <mesh position={[0, -0.34, -0.09]}>
            <boxGeometry args={[0.06, 0.04, 0.02]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.82}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
        </group>
      ))}

      {/* === UPPER BODY: BROCADE VICTORIAN COAT, CAPELET & SCULPTED HEAD === */}
      <group ref={torsoRef} position={[0, 0.44, 0]}>
        {/* Textured pleated Victorian plum-and-gold brocade coat (DoubleSide hem prevents hollow shadow) */}
        <mesh geometry={coatGeo} position={[0, -0.08, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            map={coatTex}
            roughness={0.74}
            metalness={0.04}
            sheen={0.62}
            sheenRoughness={0.62}
            sheenColor="#b99cff"
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Tailored burgundy velvet vest front + proud antique-brass waistcoat buttons */}
        <mesh position={[0, 0.56, -0.12]} castShadow>
          <capsuleGeometry args={[0.13, 0.18, 4, 10]} />
          <meshPhysicalMaterial
            color="#6b1838"
            roughness={0.68}
            metalness={0.04}
            sheen={0.55}
            sheenRoughness={0.6}
            sheenColor="#fda4af"
          />
        </mesh>
        {[0.61, 0.535, 0.46].map((by) => (
          <mesh key={by} position={[0, by, -0.258]}>
            <octahedronGeometry args={[0.022, 0]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.82}
              roughness={0.24}
              envMapIntensity={1.3}
            />
          </mesh>
        ))}
        {/* Crisp pleated silk cravat & faceted glowing teal spirit brooch */}
        <mesh position={[0, 0.72, -0.212]} rotation={[0.28, 0, 0]}>
          <coneGeometry args={[0.082, 0.16, 6]} />
          <meshStandardMaterial color="#e6dcc9" roughness={0.7} metalness={0.02} />
        </mesh>
        <mesh position={[0, 0.755, -0.26]}>
          <octahedronGeometry args={[0.038, 0]} />
          <meshPhysicalMaterial
            color="#2dd4bf"
            emissive="#14b8a6"
            emissiveIntensity={0.95}
            roughness={0.18}
            metalness={0.15}
            clearcoat={0.75}
          />
        </mesh>
        {/* Polished leather belt, proud brass buckle clasp, & hip spectral bell */}
        <mesh position={[0, 0.415, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.034, 6, 14]} />
          <meshStandardMaterial color="#331e18" roughness={0.46} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.415, -0.262]}>
          <boxGeometry args={[0.105, 0.082, 0.032]} />
          <meshStandardMaterial
            color="#deb04c"
            metalness={0.84}
            roughness={0.24}
            envMapIntensity={1.3}
          />
        </mesh>
        <mesh ref={hipBellRef} position={[-0.255, 0.335, -0.05]}>
          <coneGeometry args={[0.058, 0.1, 8]} />
          <meshStandardMaterial
            color="#e0a63b"
            emissive="#b45309"
            emissiveIntensity={0.35}
            metalness={0.84}
            roughness={0.22}
            envMapIntensity={1.3}
          />
        </mesh>

        {/* Draped ruffled brocade shoulder capelet pivoted cleanly at the collar */}
        <mesh ref={capeRef} geometry={capeletGeo} position={[0, 0.86, 0.015]} castShadow>
          <meshPhysicalMaterial
            map={coatTex}
            color="#dfd2ff"
            roughness={0.74}
            metalness={0.04}
            sheen={0.62}
            sheenRoughness={0.62}
            sheenColor="#c4b5fd"
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* === LEFT ARM (matched brocade velvet sleeve + leather glove) === */}
        <group ref={leftArmRef} position={[-0.29, 0.77, 0]}>
          <mesh geometry={sleeveGeo} castShadow>
            <meshPhysicalMaterial
              map={coatTex}
              roughness={0.74}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.62}
              sheenColor="#b99cff"
            />
          </mesh>
          <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.082, 0.02, 4, 8]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.8}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <sphereGeometry args={[0.062, 7, 6]} />
            <meshStandardMaterial color="#34212d" roughness={0.54} metalness={0.06} />
          </mesh>
          {/* Brass Spectral Handbell raised & shaken during the Bell Ring gesture */}
          <group ref={handBellRef} visible={false} position={[0, -0.44, -0.04]}>
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.1, 6]} />
              <meshStandardMaterial color="#46281f" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.095, 0.15, 10]} />
              <meshStandardMaterial
                color="#f5b841"
                emissive="#2dd4bf"
                emissiveIntensity={0.65}
                metalness={0.84}
                roughness={0.22}
                envMapIntensity={1.3}
              />
            </mesh>
          </group>
        </group>

        {/* === RIGHT ARM (matched brocade velvet sleeve + Wrought-Iron Gothic Lantern) === */}
        <group ref={rightArmRef} position={[0.29, 0.77, 0]}>
          <mesh geometry={sleeveGeo} castShadow>
            <meshPhysicalMaterial
              map={coatTex}
              roughness={0.74}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.62}
              sheenColor="#b99cff"
            />
          </mesh>
          <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.082, 0.02, 4, 8]} />
            <meshStandardMaterial
              color="#d49b38"
              metalness={0.8}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <sphereGeometry args={[0.062, 7, 6]} />
            <meshStandardMaterial color="#34212d" roughness={0.54} metalness={0.06} />
          </mesh>

          {/* 4-Ribbed Wrought-Iron Gothic Lantern with Sculpted Flame Inside */}
          <group ref={lanternSwingRef} position={[0, -0.43, -0.05]}>
            <mesh position={[0, -0.01, 0]}>
              <torusGeometry args={[0.058, 0.013, 4, 8]} />
              <meshStandardMaterial
                color="#d49b38"
                metalness={0.84}
                roughness={0.24}
                envMapIntensity={1.3}
              />
            </mesh>
            <mesh position={[0, -0.09, 0]}>
              <coneGeometry args={[0.145, 0.11, 6]} />
              <meshStandardMaterial
                color="#382c48"
                metalness={0.76}
                roughness={0.34}
                envMapIntensity={1.2}
              />
            </mesh>
            {/* Non-depth-writing clearcoat lantern glass so inner flame renders cleanly */}
            <mesh position={[0, -0.22, 0]}>
              <cylinderGeometry args={[0.095, 0.085, 0.21, 6]} />
              <meshPhysicalMaterial
                color={feverActive ? '#2dd4bf' : '#f59e0b'}
                emissive={feverActive ? '#14b8a6' : '#d97706'}
                emissiveIntensity={feverActive ? 0.72 : 0.52}
                transparent
                opacity={0.42}
                roughness={0.14}
                clearcoat={0.85}
                depthWrite={false}
              />
            </mesh>
            <mesh geometry={flameGeo} position={[0, -0.29, 0]}>
              <meshStandardMaterial
                color={feverActive ? '#5eead4' : '#fbbf24'}
                emissive={feverActive ? '#2dd4bf' : '#f59e0b'}
                emissiveIntensity={feverActive ? 1.85 : 1.65}
                roughness={0.28}
              />
            </mesh>
            {[0, 1, 2, 3].map((ri) => {
              const a = (ri / 4) * Math.PI * 2 + Math.PI / 4
              return (
                <mesh key={ri} position={[Math.cos(a) * 0.095, -0.22, Math.sin(a) * 0.095]}>
                  <cylinderGeometry args={[0.01, 0.01, 0.22, 6]} />
                  <meshStandardMaterial
                    color="#382c48"
                    metalness={0.78}
                    roughness={0.32}
                    envMapIntensity={1.2}
                  />
                </mesh>
              )
            })}
            <mesh position={[0, -0.335, 0]}>
              <cylinderGeometry args={[0.115, 0.085, 0.048, 6]} />
              <meshStandardMaterial
                color="#382c48"
                metalness={0.76}
                roughness={0.34}
                envMapIntensity={1.2}
              />
            </mesh>
          </group>
        </group>

        {/* === SCULPTED HEAD (Unified Satin Skin + Lustrous Chestnut Hair + Velvet Hat) === */}
        <group ref={headRef} position={[0, 1.07, 0]}>
          <mesh position={[0, -0.17, 0]}>
            <cylinderGeometry args={[0.078, 0.09, 0.14, 8]} />
            <meshStandardMaterial color="#dfb394" roughness={0.62} metalness={0.0} />
          </mesh>
          {/* Stylized 12x9 head with painted UV face facing -Z */}
          <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <sphereGeometry args={[0.245, 14, 10]} />
            <meshStandardMaterial map={faceTex} roughness={0.6} metalness={0.0} />
          </mesh>
          <mesh position={[0, -0.005, -0.246]}>
            <sphereGeometry args={[0.026, 6, 5]} />
            <meshStandardMaterial color="#dfb394" roughness={0.6} metalness={0.0} />
          </mesh>
          {[-0.24, 0.24].map((ex) => (
            <mesh key={ex} position={[ex, 0.01, -0.01]}>
              <sphereGeometry args={[0.042, 6, 5]} />
              <meshStandardMaterial color="#dfb394" roughness={0.62} metalness={0.0} />
            </mesh>
          ))}
          {/* Open-Front Chestnut Hair Cap with warm satin sheen */}
          <mesh geometry={hairBackGeo} position={[0, 0.02, 0.01]} castShadow>
            <meshPhysicalMaterial
              color="#43261c"
              roughness={0.48}
              metalness={0.04}
              sheen={0.42}
              sheenRoughness={0.55}
              sheenColor="#9c6348"
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Arched Forehead Bangs & Side Tresses */}
          <mesh geometry={bangsArcGeo} castShadow>
            <meshPhysicalMaterial
              color="#4a2a1f"
              roughness={0.46}
              metalness={0.04}
              sheen={0.42}
              sheenRoughness={0.55}
              sheenColor="#9c6348"
            />
          </mesh>
          <mesh geometry={curlLeftGeo} castShadow>
            <meshPhysicalMaterial
              color="#43261c"
              roughness={0.48}
              metalness={0.04}
              sheen={0.42}
              sheenRoughness={0.55}
              sheenColor="#9c6348"
            />
          </mesh>
          <mesh geometry={curlRightGeo} castShadow>
            <meshPhysicalMaterial
              color="#43261c"
              roughness={0.48}
              metalness={0.04}
              sheen={0.42}
              sheenRoughness={0.55}
              sheenColor="#9c6348"
            />
          </mesh>

          {/* Sculpted Zero-Clipping Haunted-Inn Caretaker Hat (velvet sheen + antique brass buckle) */}
          <group ref={hatRef} position={[0, 0.24, 0.01]} rotation={[-0.05, 0, -0.04]}>
            <mesh geometry={hatBrimGeo} castShadow>
              <meshPhysicalMaterial
                color="#2e1848"
                roughness={0.7}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#b99cff"
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh geometry={hatCrownTubeGeo} castShadow>
              <meshPhysicalMaterial
                color="#381e58"
                roughness={0.7}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#b99cff"
              />
            </mesh>
            {/* Crimson velvet hatband */}
            <mesh position={[0, 0.058, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.258, 0.032, 6, 16]} />
              <meshPhysicalMaterial
                color="#881337"
                roughness={0.64}
                sheen={0.5}
                sheenRoughness={0.6}
                sheenColor="#fda4af"
              />
            </mesh>
            {/* Engraved antique-brass hat buckle */}
            <mesh position={[0, 0.062, -0.288]}>
              <boxGeometry args={[0.1, 0.082, 0.03]} />
              <meshStandardMaterial
                color="#deb04c"
                emissive="#b45309"
                emissiveIntensity={0.35}
                metalness={0.84}
                roughness={0.22}
                envMapIntensity={1.3}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}
