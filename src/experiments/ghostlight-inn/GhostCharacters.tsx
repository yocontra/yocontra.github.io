import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import * as THREE from 'three'
import { TEA_META, THEME } from './constants'
import {
  ArrowRightIcon,
  CheckSealIcon,
  HearthBlessIcon,
  KeepsakeIcon,
  PlusIcon,
  SpectralBellIcon,
  TeaIcon,
} from './GameIcons'
import type { TableSlotDef } from './MapLayouts'
import { createGhostShroudTexture, createSpellbookPageTexture } from './PaintedTextures'
import {
  createAnchorGeometry,
  createChefToqueGeometry,
  createFernFrondGeometry,
  createFloralBonnetGeometry,
  createGearWheelGeometry,
  createOpenBookGeometry,
  createSculptedFlameGeometry,
  createSculptedLathe,
  createSpiritWingGeometry,
  createStylizedFaceTexture,
  createTaperedTube,
  createViolinBodyGeometry,
} from './SculptedGeometries'
import type { ActiveGhostOrder } from './types'

type GhostArchetypeAssets = ReturnType<typeof createGhostArchetypeAssets>
let _cachedGhostAssets: GhostArchetypeAssets | null = null

function createGhostArchetypeAssets() {
  const ghostTail = createTaperedTube(
    [
      [0, 0.42, 0],
      [0, 0.22, 0.04],
      [0.05, 0.04, 0.14],
      [-0.04, -0.14, 0.24],
      [0.02, -0.26, 0.34],
    ],
    0.24,
    0.015,
    8,
    7,
  )

  const phantomCoat = createSculptedLathe(
    [
      [0.42, 0.24],
      [0.34, 0.46],
      [0.24, 0.68],
      [0.32, 0.9],
      [0.35, 1.04],
      [0.2, 1.14],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.075,
      pleatStartY: 0,
      pleatEndY: 0.65,
      scallopAmp: 0.055,
      scallopCount: 7,
    },
  )

  const mourningGown = createSculptedLathe(
    [
      [0.54, 0.1],
      [0.44, 0.36],
      [0.26, 0.66],
      [0.21, 0.84],
      [0.28, 1.04],
      [0.2, 1.16],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.08,
      pleatStartY: 0,
      pleatEndY: 0.72,
      scallopAmp: 0.05,
      scallopCount: 7,
    },
  )

  const mourningVeil = createSculptedLathe(
    [
      [0.38, 0.62],
      [0.34, 0.94],
      [0.29, 1.2],
      [0.27, 1.4],
      [0.16, 1.54],
      [0.0, 1.58],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      pleatCount: 6,
      pleatAmp: 0.05,
      pleatStartY: 0,
      pleatEndY: 0.65,
      phiStart: -Math.PI * 0.66,
      phiLength: Math.PI * 1.32,
    },
  )

  const diverCoat = createSculptedLathe(
    [
      [0.48, 0.16],
      [0.42, 0.42],
      [0.36, 0.7],
      [0.42, 0.96],
      [0.32, 1.12],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.09,
      pleatStartY: 0,
      pleatEndY: 0.6,
      scallopAmp: 0.075,
      scallopCount: 7,
    },
  )

  const diverHelmet = createSculptedLathe(
    [
      [0.32, 0.0],
      [0.24, 0.06],
      [0.27, 0.18],
      [0.28, 0.34],
      [0.22, 0.47],
      [0.09, 0.54],
      [0.0, 0.56],
    ],
    { curveSteps: 7, radialSegments: 14 },
  )

  const scholarCloak = createSculptedLathe(
    [
      [0.46, 0.18],
      [0.4, 0.44],
      [0.34, 0.72],
      [0.36, 0.98],
      [0.26, 1.16],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 7,
      pleatAmp: 0.07,
      pleatStartY: 0,
      pleatEndY: 0.75,
      scallopAmp: 0.045,
      scallopCount: 7,
    },
  )

  const scholarCowl = createSculptedLathe(
    [
      [0.29, 1.04],
      [0.31, 1.24],
      [0.27, 1.44],
      [0.14, 1.56],
      [0.0, 1.6],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      phiStart: -Math.PI * 0.68,
      phiLength: Math.PI * 1.36,
    },
  )

  const scholarHoodTip = createTaperedTube(
    [
      [0, 1.38, 0.1],
      [0, 1.5, 0.22],
      [0, 1.48, 0.36],
      [0, 1.36, 0.45],
    ],
    0.16,
    0.022,
    6,
    6,
  )

  const topHatCrown = createSculptedLathe(
    [
      [0.36, 0.0],
      [0.2, 0.03],
      [0.19, 0.18],
      [0.22, 0.38],
      [0.25, 0.52],
      [0.0, 0.54],
    ],
    { curveSteps: 6, radialSegments: 14 },
  )

  // Sculpted rounded Victorian pastry chef coat (plump, jolly silhouette!)
  const chefCoat = createSculptedLathe(
    [
      [0.46, 0.18],
      [0.5, 0.45],
      [0.45, 0.72],
      [0.37, 0.98],
      [0.24, 1.15],
    ],
    {
      curveSteps: 7,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.04,
      pleatStartY: 0,
      pleatEndY: 0.45,
      scallopAmp: 0.028,
      scallopCount: 6,
    },
  )

  // High-collared dramatic opera capelet for Maestro Nocturne
  const operaCollar = createSculptedLathe(
    [
      [0.42, 0.88],
      [0.34, 1.06],
      [0.31, 1.24],
      [0.36, 1.38],
    ],
    {
      curveSteps: 5,
      radialSegments: 12,
      phiStart: -Math.PI * 0.64,
      phiLength: Math.PI * 1.28,
    },
  )

  // Riveted brass boiler torso for Baron Clockwork (smooth 16-segment silhouette)
  const automatonTorso = createSculptedLathe(
    [
      [0.34, 0.28],
      [0.36, 0.56],
      [0.42, 0.84],
      [0.38, 1.04],
      [0.24, 1.14],
    ],
    { curveSteps: 7, radialSegments: 16 },
  )

  const mustache = createTaperedTube(
    [
      [-0.19, -0.02, -0.22],
      [-0.12, -0.05, -0.24],
      [0, -0.02, -0.255],
      [0.12, -0.05, -0.24],
      [0.19, -0.02, -0.22],
    ],
    0.014,
    0.014,
    8,
    5,
  )
  const mPos = mustache.attributes.position
  for (let i = 0; i < mPos.count; i++) {
    const mx = Math.abs(mPos.getX(i))
    const boost = 1 + Math.max(0, 1 - mx / 0.19) * 1.15
    mPos.setY(i, -0.035 + (mPos.getY(i) + 0.035) * boost)
  }
  mPos.needsUpdate = true
  mustache.computeVertexNormals()

  const leftArmTube = createTaperedTube(
    [
      [-0.28, 0.96, 0.0],
      [-0.4, 0.84, -0.12],
      [-0.36, 0.72, -0.32],
    ],
    0.095,
    0.055,
    6,
    6,
  )
  const rightArmTube = createTaperedTube(
    [
      [0.28, 0.96, 0.0],
      [0.4, 0.84, -0.12],
      [0.36, 0.72, -0.32],
    ],
    0.095,
    0.055,
    6,
    6,
  )

  const kelpL = createTaperedTube(
    [
      [-0.24, 0.95, 0.12],
      [-0.34, 0.65, 0.24],
      [-0.28, 0.35, 0.32],
    ],
    0.038,
    0.01,
    6,
    5,
  )
  const kelpR = createTaperedTube(
    [
      [0.24, 0.95, 0.12],
      [0.34, 0.65, 0.24],
      [0.28, 0.35, 0.32],
    ],
    0.038,
    0.01,
    6,
    5,
  )

  // New bespoke patron geometries
  const gearWheel = createGearWheelGeometry(0.24, 0.175, 8)
  const smallGear = createGearWheelGeometry(0.14, 0.1, 6)
  const floralBonnet = createFloralBonnetGeometry()
  const fernFrond = createFernFrondGeometry()
  const violinBody = createViolinBodyGeometry()
  const chefToque = createChefToqueGeometry()

  const spiritWing = createSpiritWingGeometry()
  const openBook = createOpenBookGeometry()
  const anchor = createAnchorGeometry()
  const candleFlame = createSculptedFlameGeometry(0.032, 0.1)

  // Painted UV faces & custom shroud fabrics
  const hollowFace = createStylizedFaceTexture('hollow')
  const mourningFace = createStylizedFaceTexture('mourning')
  const eclipseFace = createStylizedFaceTexture('eclipse')
  const botanistFace = createStylizedFaceTexture('botanist')
  const musicianFace = createStylizedFaceTexture('musician')
  const chefFace = createStylizedFaceTexture('chef')
  const spellPageTex = createSpellbookPageTexture()

  const hollowTex = createGhostShroudTexture('#3a2858', '#1e1433', '#d97706', 'baroque')
  const mourningTex = createGhostShroudTexture('#61204b', '#350e28', '#fb7185', 'lace')
  const sailorTex = createGhostShroudTexture('#1d4f57', '#0e292e', '#2dd4bf', 'nautical')
  const scholarTex = createGhostShroudTexture('#352063', '#1b0f38', '#a855f7', 'runes')
  const automatonTex = createGhostShroudTexture('#8f5f28', '#4f2f12', '#f59e0b', 'clockwork')
  const botanistTex = createGhostShroudTexture('#175c4b', '#0c3029', '#6ee7b7', 'botanical')
  const musicianTex = createGhostShroudTexture('#242659', '#111230', '#e6b04c', 'musical')
  const chefTex = createGhostShroudTexture('#dfd5c5', '#b8aa98', '#d97706', 'culinary')
  const vipTex = createGhostShroudTexture('#2a1b4a', '#140b24', '#f59e0b', 'celestial')

  return {
    ghostTail,
    phantomCoat,
    mourningGown,
    mourningVeil,
    diverCoat,
    diverHelmet,
    scholarCloak,
    scholarCowl,
    scholarHoodTip,
    topHatCrown,
    chefCoat,
    operaCollar,
    automatonTorso,
    mustache,
    leftArmTube,
    rightArmTube,
    kelpL,
    kelpR,
    gearWheel,
    smallGear,
    floralBonnet,
    fernFrond,
    violinBody,
    chefToque,
    spiritWing,
    openBook,
    anchor,
    candleFlame,
    hollowFace,
    mourningFace,
    eclipseFace,
    botanistFace,
    musicianFace,
    chefFace,
    spellPageTex,
    hollowTex,
    mourningTex,
    sailorTex,
    scholarTex,
    automatonTex,
    botanistTex,
    musicianTex,
    chefTex,
    vipTex,
  }
}

/**
 * Lazily builds & caches all 9 patron meshes and painted textures once across shifts
 * (zero startup overhead while on the Title Screen!).
 */
export function getSharedGhostArchetypeGeometries(): GhostArchetypeAssets {
  if (!_cachedGhostAssets) {
    _cachedGhostAssets = createGhostArchetypeAssets()
  }
  return _cachedGhostAssets
}

/**
 * Nine sculptural Victorian haunted-manor apparitions (authored facing -Z) with
 * calibrated PBR velvet/metal/porcelain materials, zero-clipping hoods & props,
 * choreographed rift/doorway entrances, and ornate radial order medallions.
 */
export const GhostGuestMesh = React.memo(function GhostGuestMesh({
  order,
  tableSlot,
  showHtml,
  seated,
  patiencePct,
  firstDelivered,
  secondDelivered,
  isNearby,
  isHoldingMatch,
  needsBellPing,
  isChairHaunted,
  htmlScale = 1,
}: {
  order: ActiveGhostOrder
  tableSlot: TableSlotDef
  showHtml: boolean
  seated: boolean
  patiencePct: number
  firstDelivered: boolean
  secondDelivered: boolean
  isNearby: boolean
  isHoldingMatch: boolean
  needsBellPing: boolean
  isChairHaunted: boolean
  htmlScale?: number
  key?: React.Key
}) {
  const geos = getSharedGhostArchetypeGeometries()
  const rootRef = useRef<THREE.Group>(null)
  const auraRingRef = useRef<THREE.Mesh>(null)
  const tailRef = useRef<THREE.Mesh>(null)
  const quirkRefA = useRef<THREE.Group>(null)
  const quirkRefB = useRef<THREE.Group>(null)
  const armsRef = useRef<THREE.Group>(null)

  const tablePos = tableSlot.ghostPos
  const baseFacingYaw =
    Math.atan2(tableSlot.pos[0] - tablePos[0], tableSlot.pos[2] - tablePos[2]) + Math.PI
  const offeringMeta = TEA_META[order.teaType]
  const urgent = patiencePct < 30 && seated

  const ringRadius = 29
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringDashOffset = ringCircumference * (1 - patiencePct / 100)

  const fwdX = -Math.sin(baseFacingYaw)
  const fwdZ = -Math.cos(baseFacingYaw)

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    const excited = isNearby && isHoldingMatch && seated
    const bobSpeed = excited ? 6.0 : 2.6
    const bobAmp = excited ? 0.15 : 0.1
    const bob = Math.sin(t * bobSpeed + order.id * 1.3) * bobAmp

    if (order.happyTimer > 0) {
      const u = Math.min(1, 1 - order.happyTimer / 1.15)
      const lift =
        u < 0.18 ? -Math.sin((u / 0.18) * Math.PI) * 0.12 : Math.pow((u - 0.18) / 0.82, 2) * 3.1
      const stretchY = u < 0.18 ? 0.92 : 1 + ((u - 0.18) / 0.82) * 0.55
      const shrinkXZ = Math.max(0.04, 1 - Math.pow(u, 1.8))
      g.position.set(tablePos[0], 0.4 + lift, tablePos[2])
      g.rotation.set(0, baseFacingYaw + u * Math.PI * 3.0, 0)
      g.scale.set(shrinkXZ, shrinkXZ * stretchY, shrinkXZ)
      if (armsRef.current) {
        armsRef.current.rotation.x = -0.85
      }
    } else if (order.departTimer > 0) {
      const u = Math.min(1, 1 - order.departTimer / 0.85)
      const sink =
        u < 0.25 ? 0.14 * Math.sin((u / 0.25) * Math.PI) : -Math.pow((u - 0.25) / 0.75, 2) * 1.6
      const shrink = Math.max(0.04, 1 - Math.pow(Math.max(0, (u - 0.2) / 0.8), 1.6))
      const shakeX = u < 0.35 ? Math.sin(t * 42) * 0.08 : 0
      g.position.set(tablePos[0] + shakeX, 0.38 + sink, tablePos[2])
      g.rotation.set(
        u < 0.25 ? -0.25 : 0.15,
        baseFacingYaw - u * Math.PI * 2.5,
        Math.sin(t * 24) * 0.12,
      )
      g.scale.set(shrink, shrink * (1 + u * 0.35), shrink)
      if (armsRef.current) {
        armsRef.current.rotation.x = -0.45 + Math.sin(t * 22) * 0.2
      }
    } else if (order.spawnAnim < 1) {
      const raw = Math.min(1, order.spawnAnim)

      if (order.entranceStyle === 'rift') {
        if (raw < 0.24) {
          g.position.set(tablePos[0] - fwdX * 0.95, 0.38, tablePos[2] - fwdZ * 0.95)
          g.rotation.set(0, baseFacingYaw, 0)
          g.scale.set(0.001, 0.001, 0.001)
        } else if (raw < 0.78) {
          const e = (raw - 0.24) / 0.54
          const ease = 1 - Math.pow(1 - e, 3)
          const distBack = (1 - ease) * 0.95
          const emergeScaleXZ = 0.15 + ease * 0.85
          const emergeStretchY = 1.38 - ease * 0.38
          g.position.set(
            tablePos[0] - fwdX * distBack,
            0.38 + Math.sin(e * Math.PI) * 0.18,
            tablePos[2] - fwdZ * distBack,
          )
          g.rotation.set(
            (1 - ease) * 0.22,
            baseFacingYaw + Math.sin((1 - ease) * Math.PI) * 0.28,
            0,
          )
          g.scale.set(emergeScaleXZ, emergeStretchY, emergeScaleXZ)
          if (armsRef.current) {
            armsRef.current.rotation.x = -0.5 * (1 - ease)
          }
        } else {
          const f = (raw - 0.78) / 0.22
          const bow = Math.sin(f * Math.PI) * 0.24
          const squash = Math.sin(f * Math.PI) * 0.06
          g.position.set(tablePos[0], 0.36 + bob, tablePos[2])
          g.rotation.set(bow, baseFacingYaw, 0)
          g.scale.set(1 + squash, 1 - squash, 1 + squash)
          if (armsRef.current) {
            armsRef.current.rotation.x = -0.35 * Math.sin(f * Math.PI)
          }
        }
      } else {
        const moveU = Math.min(1, raw / 0.82)
        const ease = moveU < 0.5 ? 2 * moveU * moveU : 1 - Math.pow(-2 * moveU + 2, 2) / 2

        const p0x = 0
        const p0z = 6.65
        const sideSign = tablePos[0] >= 0 ? 1 : -1
        const ctrlX = sideSign * 2.08
        const ctrlZ = tablePos[2] > 2.0 ? 5.65 : 5.25
        const p2x = tablePos[0]
        const p2z = tablePos[2]

        const inv = 1 - ease
        const gx = inv * inv * p0x + 2 * inv * ease * ctrlX + ease * ease * p2x
        const gz = inv * inv * p0z + 2 * inv * ease * ctrlZ + ease * ease * p2z

        const tx = 2 * inv * (ctrlX - p0x) + 2 * ease * (p2x - ctrlX)
        const tz = 2 * inv * (ctrlZ - p0z) + 2 * ease * (p2z - ctrlZ)
        const travelYaw = Math.atan2(tx, tz) + Math.PI
        const turnBlend = moveU > 0.75 ? (moveU - 0.75) / 0.25 : 0
        const yawDiff =
          THREE.MathUtils.euclideanModulo(baseFacingYaw - travelYaw + Math.PI, Math.PI * 2) -
          Math.PI
        const curYaw = travelYaw + yawDiff * turnBlend

        const strideBob = Math.abs(Math.sin(raw * Math.PI * 5)) * 0.14
        const bankZ = moveU < 0.9 ? -Math.sign(tablePos[0]) * Math.sin(moveU * Math.PI) * 0.16 : 0
        const pitchX = raw > 0.82 ? Math.sin(((raw - 0.82) / 0.18) * Math.PI) * 0.25 : -0.14

        const fadeIn = Math.min(1, raw * 4.5)
        g.position.set(gx, 0.36 + strideBob, gz)
        g.rotation.set(pitchX, curYaw, bankZ)
        g.scale.setScalar(fadeIn)
        if (armsRef.current) {
          armsRef.current.rotation.x = Math.sin(raw * Math.PI * 5) * 0.22
        }
      }
    } else {
      const shiverX = urgent ? Math.sin(t * 26 + order.id) * 0.045 : 0
      const swayZ = urgent
        ? Math.sin(t * 14 + order.id) * 0.06
        : Math.sin(t * 1.5 + order.id) * 0.025
      g.position.set(tablePos[0] + shiverX, 0.36 + bob, tablePos[2])
      g.rotation.set(excited ? 0.08 : 0, baseFacingYaw + Math.sin(t * 1.2 + order.id) * 0.12, swayZ)
      const pulse = excited ? 1.07 : 1.0
      g.scale.set(pulse, pulse, pulse)
      if (armsRef.current) {
        armsRef.current.rotation.x = excited
          ? -0.34 + Math.sin(t * 11) * 0.14
          : urgent
            ? -0.2 + Math.sin(t * 14) * 0.12
            : Math.sin(t * 2.2) * 0.06
      }
    }

    if (tailRef.current) {
      const tailFreq = order.spawnAnim < 0.85 ? 7.5 : 3.1
      tailRef.current.rotation.y = Math.sin(t * tailFreq + order.id) * 0.26
      tailRef.current.rotation.x =
        (order.spawnAnim < 0.85 ? 0.28 : 0) + Math.cos(t * 2.4 + order.id) * 0.1
    }

    if (auraRingRef.current) {
      auraRingRef.current.rotation.z = t * 2.0
    }

    if (quirkRefA.current) {
      const arrivingBow =
        order.spawnAnim > 0.78 && order.spawnAnim < 1.0
          ? Math.sin(((order.spawnAnim - 0.78) / 0.22) * Math.PI)
          : 0
      if (order.archetype === 'gentleman') {
        quirkRefA.current.position.y =
          1.34 + arrivingBow * 0.16 + Math.sin(t * (excited ? 6.8 : 2.8)) * (excited ? 0.1 : 0.045)
        quirkRefA.current.rotation.z = arrivingBow * 0.22 + Math.sin(t * 1.9) * 0.08
      } else if (order.archetype === 'countess') {
        quirkRefA.current.rotation.y = t * (excited ? 2.4 : 1.05)
      } else if (order.archetype === 'sailor') {
        quirkRefA.current.rotation.z = Math.sin(t * 2.1) * 0.14
      } else if (order.archetype === 'bookworm') {
        quirkRefA.current.position.y = 0.72 + Math.sin(t * 3.2) * 0.05
        quirkRefA.current.rotation.x = 0.42 + Math.sin(t * 2.2) * 0.07
      } else if (order.archetype === 'automaton') {
        // Spinning clockwork brass gears on Baron Clockwork's back
        const gearSpeed = excited ? 4.8 : urgent ? 3.5 : 1.6
        if (quirkRefA.current.children[0]) {
          quirkRefA.current.children[0].rotation.z = t * gearSpeed
        }
        if (quirkRefA.current.children[1]) {
          quirkRefA.current.children[1].rotation.z = -t * gearSpeed * 1.4
        }
      } else if (order.archetype === 'botanist') {
        // Orbiting glowing moon-blossom petals around Madame Belladonna
        quirkRefA.current.rotation.y = t * (excited ? 2.2 : 0.9)
      } else if (order.archetype === 'musician') {
        // Violin bow actively sawing back and forth across the violin strings!
        const bowSpeed = excited ? 7.5 : 3.6
        quirkRefA.current.position.x = 0.06 + Math.sin(t * bowSpeed) * 0.16
        quirkRefA.current.rotation.z = -0.35 + Math.cos(t * bowSpeed) * 0.12
      } else if (order.archetype === 'chef') {
        // Silver cloche lid peeking gently upward to reveal his glowing soufflé!
        const peek = 0.08 + Math.max(0, Math.sin(t * (excited ? 5.2 : 2.2))) * 0.16
        quirkRefA.current.position.y = peek
        quirkRefA.current.rotation.z = Math.sin(t * 2.4) * 0.08
      } else if (order.archetype === 'vip') {
        const wingBoost = arrivingBow * 0.45 + (excited ? 0.2 : 0)
        const flap = Math.sin(t * (excited ? 6.5 : 2.5)) * 0.26
        if (quirkRefA.current.children[0]) {
          quirkRefA.current.children[0].rotation.y = 0.25 + flap + wingBoost
        }
        if (quirkRefA.current.children[1]) {
          quirkRefA.current.children[1].rotation.y = -0.25 - flap - wingBoost
        }
      }
    }

    if (quirkRefB.current) {
      quirkRefB.current.rotation.y = -t * (order.archetype === 'musician' ? 1.5 : 1.2)
    }
  })

  const barColor = patiencePct > 50 ? '#34d399' : patiencePct > 25 ? '#fbbf24' : '#f43f5e'

  return (
    <group ref={rootRef} position={[tablePos[0], 0.36, tablePos[2]]}>
      {/* =================================================================== */}
      {/* 1. LORD HOLLOW — Baroque Tailcoat Gentleman Phantom                 */}
      {/* =================================================================== */}
      {order.archetype === 'gentleman' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#3b2d56"
              emissive="#92400e"
              emissiveIntensity={0.32}
              transparent
              opacity={0.74}
              roughness={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={geos.phantomCoat} castShadow>
            <meshPhysicalMaterial
              map={geos.hollowTex}
              roughness={0.62}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.6}
              sheenColor="#f59e0b"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.99, -0.35]} rotation={[0.32, 0, 0]}>
            <coneGeometry args={[0.088, 0.2, 10]} />
            <meshPhysicalMaterial
              color="#881337"
              roughness={0.58}
              sheen={0.5}
              sheenRoughness={0.58}
              sheenColor="#fda4af"
            />
          </mesh>
          <mesh position={[0, 1.02, -0.395]}>
            <octahedronGeometry args={[0.03, 0]} />
            <meshStandardMaterial
              color="#e6b04c"
              metalness={0.84}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
          <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2, 0.038, 5, 12]} />
            <meshStandardMaterial
              color="#c89643"
              metalness={0.82}
              roughness={0.26}
              envMapIntensity={1.25}
            />
          </mesh>

          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.hollowTex}
                roughness={0.62}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#f59e0b"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.hollowTex}
                roughness={0.62}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#f59e0b"
              />
            </mesh>
            <mesh position={[-0.36, 0.72, -0.34]}>
              <sphereGeometry args={[0.058, 8, 6]} />
              <meshStandardMaterial color="#cfc7d8" roughness={0.52} metalness={0.0} />
            </mesh>
            <group position={[0.36, 0.72, -0.34]}>
              <mesh>
                <sphereGeometry args={[0.058, 8, 6]} />
                <meshStandardMaterial color="#cfc7d8" roughness={0.52} metalness={0.0} />
              </mesh>
              <group position={[0.02, 0, -0.02]} rotation={[0.08, 0, -0.1]}>
                <mesh position={[0, -0.24, 0]}>
                  <cylinderGeometry args={[0.02, 0.015, 0.88, 8]} />
                  <meshStandardMaterial color="#2e1914" roughness={0.44} metalness={0.08} />
                </mesh>
                <mesh position={[0, 0.21, 0]}>
                  <sphereGeometry args={[0.052, 8, 8]} />
                  <meshStandardMaterial
                    color="#deb04c"
                    metalness={0.85}
                    roughness={0.22}
                    envMapIntensity={1.3}
                  />
                </mesh>
                <mesh position={[0, -0.68, 0]}>
                  <cylinderGeometry args={[0.016, 0.014, 0.06, 6]} />
                  <meshStandardMaterial
                    color="#deb04c"
                    metalness={0.84}
                    roughness={0.24}
                    envMapIntensity={1.25}
                  />
                </mesh>
              </group>
            </group>
          </group>

          <group ref={quirkRefA} position={[0, 1.34, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <sphereGeometry args={[0.23, 14, 10]} />
              <meshStandardMaterial
                map={geos.hollowFace}
                emissiveMap={geos.hollowFace}
                emissive="#f59e0b"
                emissiveIntensity={0.22}
                roughness={0.5}
                metalness={0.0}
              />
            </mesh>
            <mesh geometry={geos.mustache}>
              <meshStandardMaterial color="#e2dce8" roughness={0.56} metalness={0.0} />
            </mesh>
            <mesh position={[0.084, 0.01, -0.228]} rotation={[0, -0.32, 0]}>
              <torusGeometry args={[0.065, 0.012, 5, 12]} />
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.86}
                roughness={0.2}
                envMapIntensity={1.3}
              />
            </mesh>
            <group position={[0, 0.2, 0]} rotation={[0.05, 0, -0.1]}>
              <mesh geometry={geos.topHatCrown} castShadow>
                <meshPhysicalMaterial
                  color="#1f1734"
                  roughness={0.56}
                  sheen={0.55}
                  sheenRoughness={0.58}
                  sheenColor="#c4b5fd"
                />
              </mesh>
              <mesh position={[0, 0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.2, 0.032, 5, 14]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.82}
                  roughness={0.24}
                  envMapIntensity={1.25}
                />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 2. LADY MOURNING — Lace-Gowned Veiled Gothic Banshee                */}
      {/* =================================================================== */}
      {order.archetype === 'countess' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#631b3e"
              emissive="#be123c"
              emissiveIntensity={0.3}
              transparent
              opacity={0.72}
              roughness={0.45}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={geos.mourningGown} castShadow>
            <meshPhysicalMaterial
              map={geos.mourningTex}
              emissive="#881337"
              emissiveIntensity={0.14}
              roughness={0.58}
              metalness={0.04}
              sheen={0.62}
              sheenRoughness={0.58}
              sheenColor="#fda4af"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geos.mourningVeil} position={[0, 0, 0.02]} castShadow>
            <meshPhysicalMaterial
              map={geos.mourningTex}
              roughness={0.56}
              sheen={0.52}
              sheenRoughness={0.6}
              sheenColor="#fda4af"
              transparent
              opacity={0.76}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 1.3, -0.02]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <sphereGeometry args={[0.21, 14, 10]} />
            <meshStandardMaterial
              map={geos.mourningFace}
              emissiveMap={geos.mourningFace}
              emissive="#fb7185"
              emissiveIntensity={0.2}
              roughness={0.44}
              metalness={0.0}
            />
          </mesh>
          <mesh position={[0, 1.46, -0.02]} rotation={[Math.PI / 2.15, 0, Math.PI]}>
            <torusGeometry args={[0.168, 0.018, 5, 14, Math.PI]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
          <mesh position={[0, 1.51, -0.185]}>
            <octahedronGeometry args={[0.032, 0]} />
            <meshStandardMaterial
              color="#fda4af"
              emissive="#e11d48"
              emissiveIntensity={1.3}
              roughness={0.22}
            />
          </mesh>

          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.mourningTex}
                emissive="#881337"
                emissiveIntensity={0.14}
                roughness={0.58}
                metalness={0.04}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#fda4af"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.mourningTex}
                emissive="#881337"
                emissiveIntensity={0.14}
                roughness={0.58}
                metalness={0.04}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#fda4af"
              />
            </mesh>
            <group position={[0.38, 0.78, -0.38]} rotation={[0.15, -0.32, -0.15]}>
              <mesh>
                <torusGeometry args={[0.135, 0.022, 5, 14]} />
                <meshStandardMaterial
                  color="#cbd5e1"
                  metalness={0.86}
                  roughness={0.2}
                  envMapIntensity={1.35}
                />
              </mesh>
              <mesh>
                <circleGeometry args={[0.125, 14]} />
                <meshPhysicalMaterial
                  color="#e11d48"
                  emissive="#fb7185"
                  emissiveIntensity={0.85}
                  roughness={0.12}
                  metalness={0.32}
                  clearcoat={0.85}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh position={[0, 0, -0.012]} rotation={[0, Math.PI, 0]}>
                <circleGeometry args={[0.132, 14]} />
                <meshStandardMaterial
                  color="#94a3b8"
                  metalness={0.86}
                  roughness={0.24}
                  envMapIntensity={1.3}
                />
              </mesh>
              <mesh position={[0, -0.21, 0]}>
                <cylinderGeometry args={[0.02, 0.015, 0.16, 10]} />
                <meshStandardMaterial
                  color="#cbd5e1"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            </group>
          </group>

          <group ref={quirkRefA} position={[0, 1.56, 0]}>
            {[0, 1, 2, 3].map((ci) => {
              const a = (ci / 4) * Math.PI * 2
              return (
                <group
                  key={ci}
                  position={[Math.cos(a) * 0.42, Math.sin(ci * 2) * 0.03, Math.sin(a) * 0.42]}
                >
                  <mesh>
                    <cylinderGeometry args={[0.026, 0.03, 0.17, 6]} />
                    <meshStandardMaterial color="#d8ccd2" roughness={0.55} />
                  </mesh>
                  <mesh geometry={geos.candleFlame} position={[0, 0.085, 0]}>
                    <meshStandardMaterial
                      color="#fda4af"
                      emissive="#e11d48"
                      emissiveIntensity={1.65}
                      roughness={0.28}
                    />
                  </mesh>
                </group>
              )
            })}
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 3. CAP'N BARNACLE — Mark-V Copper Diving-Helmet Sea Wraith          */}
      {/* =================================================================== */}
      {order.archetype === 'sailor' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#114d52"
              emissive="#0d9488"
              emissiveIntensity={0.34}
              transparent
              opacity={0.76}
              roughness={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={geos.diverCoat} castShadow>
            <meshPhysicalMaterial
              map={geos.sailorTex}
              roughness={0.58}
              metalness={0.05}
              sheen={0.48}
              sheenRoughness={0.62}
              sheenColor="#5eead4"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geos.kelpL}>
            <meshStandardMaterial color="#0d6e68" roughness={0.72} metalness={0.02} />
          </mesh>
          <mesh geometry={geos.kelpR}>
            <meshStandardMaterial color="#0d6e68" roughness={0.72} metalness={0.02} />
          </mesh>

          <group position={[0, 1.06, 0]}>
            <mesh geometry={geos.diverHelmet} castShadow>
              <meshPhysicalMaterial
                color="#a66f32"
                metalness={0.82}
                roughness={0.28}
                clearcoat={0.32}
                envMapIntensity={1.3}
              />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((bi) => {
              const a = (bi / 6) * Math.PI * 2
              return (
                <mesh key={bi} position={[Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28]}>
                  <octahedronGeometry args={[0.024, 0]} />
                  <meshStandardMaterial
                    color="#deb04c"
                    metalness={0.86}
                    roughness={0.22}
                    envMapIntensity={1.3}
                  />
                </mesh>
              )
            })}
            {([-0.282, 0.282] as const).map((sx) => (
              <group
                key={sx}
                position={[sx, 0.27, 0]}
                rotation={[0, sx < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
              >
                <mesh>
                  <circleGeometry args={[0.092, 12]} />
                  <meshPhysicalMaterial
                    color="#0f766e"
                    emissive="#14b8a6"
                    emissiveIntensity={0.9}
                    roughness={0.14}
                    clearcoat={0.8}
                  />
                </mesh>
                <mesh position={[0, 0, 0.006]}>
                  <torusGeometry args={[0.095, 0.02, 5, 12]} />
                  <meshStandardMaterial
                    color="#c88d36"
                    metalness={0.86}
                    roughness={0.24}
                    envMapIntensity={1.3}
                  />
                </mesh>
              </group>
            ))}
            <group position={[0, 0.27, -0.286]}>
              <mesh rotation={[0, Math.PI, 0]}>
                <circleGeometry args={[0.145, 14]} />
                <meshPhysicalMaterial
                  color="#0f766e"
                  emissive="#14b8a6"
                  emissiveIntensity={1.08}
                  roughness={0.14}
                  clearcoat={0.8}
                />
              </mesh>
              <mesh position={[0, 0, -0.006]}>
                <torusGeometry args={[0.15, 0.025, 5, 14]} />
                <meshStandardMaterial
                  color="#c88d36"
                  metalness={0.86}
                  roughness={0.24}
                  envMapIntensity={1.3}
                />
              </mesh>
              {[-0.052, 0.052].map((ex) => (
                <mesh key={ex} position={[ex, 0.015, -0.014]}>
                  <octahedronGeometry args={[0.028, 0]} />
                  <meshStandardMaterial
                    color="#ccfbf1"
                    emissive="#2dd4bf"
                    emissiveIntensity={1.75}
                    roughness={0.22}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0, -0.026]}>
                <cylinderGeometry args={[0.012, 0.012, 0.28, 6]} />
                <meshStandardMaterial
                  color="#c88d36"
                  metalness={0.85}
                  roughness={0.25}
                  envMapIntensity={1.3}
                />
              </mesh>
              <mesh position={[0, 0, -0.026]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.012, 0.012, 0.28, 6]} />
                <meshStandardMaterial
                  color="#c88d36"
                  metalness={0.85}
                  roughness={0.25}
                  envMapIntensity={1.3}
                />
              </mesh>
            </group>
          </group>

          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.sailorTex}
                roughness={0.58}
                metalness={0.05}
                sheen={0.48}
                sheenRoughness={0.62}
                sheenColor="#5eead4"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.sailorTex}
                roughness={0.58}
                metalness={0.05}
                sheen={0.48}
                sheenRoughness={0.62}
                sheenColor="#5eead4"
              />
            </mesh>
            {[-0.36, 0.36].map((hx) => (
              <mesh key={hx} position={[hx, 0.72, -0.34]}>
                <sphereGeometry args={[0.064, 8, 6]} />
                <meshStandardMaterial
                  color="#5eead4"
                  emissive="#0d9488"
                  emissiveIntensity={0.42}
                  roughness={0.38}
                />
              </mesh>
            ))}
          </group>

          <group ref={quirkRefA} position={[0.42, 0.96, 0.36]} rotation={[0.1, -0.35, -0.25]}>
            <mesh geometry={geos.anchor} castShadow>
              <meshStandardMaterial
                color="#477378"
                emissive="#0f766e"
                emissiveIntensity={0.42}
                metalness={0.78}
                roughness={0.3}
                envMapIntensity={1.25}
              />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <torusGeometry args={[0.075, 0.02, 5, 12]} />
              <meshStandardMaterial
                color="#c88d36"
                metalness={0.84}
                roughness={0.24}
                envMapIntensity={1.25}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 4. ARCHIVIST VEX — Open-Cowl Rune Scholar & Painted Grimoire        */}
      {/* =================================================================== */}
      {order.archetype === 'bookworm' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#341a61"
              emissive="#7c3aed"
              emissiveIntensity={0.34}
              transparent
              opacity={0.74}
              roughness={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={geos.scholarCloak} castShadow>
            <meshPhysicalMaterial
              map={geos.scholarTex}
              roughness={0.62}
              metalness={0.04}
              sheen={0.58}
              sheenRoughness={0.6}
              sheenColor="#c4b5fd"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geos.scholarCowl} castShadow>
            <meshPhysicalMaterial
              map={geos.scholarTex}
              roughness={0.62}
              metalness={0.04}
              sheen={0.55}
              sheenRoughness={0.6}
              sheenColor="#c4b5fd"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geos.scholarHoodTip} castShadow>
            <meshPhysicalMaterial
              map={geos.scholarTex}
              roughness={0.62}
              metalness={0.04}
              sheen={0.55}
              sheenRoughness={0.6}
              sheenColor="#c4b5fd"
            />
          </mesh>
          <mesh position={[0, 1.24, -0.02]}>
            <sphereGeometry args={[0.21, 12, 9]} />
            <meshStandardMaterial color="#0b0618" roughness={0.95} metalness={0.0} />
          </mesh>
          {[-0.092, 0.092].map((ex) => (
            <group key={ex} position={[ex, 1.24, -0.212]}>
              <mesh>
                <octahedronGeometry args={[0.034, 0]} />
                <meshStandardMaterial
                  color="#e9d5ff"
                  emissive="#a855f7"
                  emissiveIntensity={1.85}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 0, -0.024]}>
                <torusGeometry args={[0.066, 0.012, 5, 12]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 1.24, -0.236]}>
            <boxGeometry args={[0.052, 0.014, 0.014]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>

          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.scholarTex}
                roughness={0.62}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#c4b5fd"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.scholarTex}
                roughness={0.62}
                metalness={0.04}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#c4b5fd"
              />
            </mesh>
            {[-0.36, 0.36].map((hx) => (
              <mesh key={hx} position={[hx, 0.72, -0.34]}>
                <sphereGeometry args={[0.056, 8, 6]} />
                <meshStandardMaterial
                  color="#c4b5fd"
                  emissive="#7c3aed"
                  emissiveIntensity={0.42}
                  roughness={0.4}
                />
              </mesh>
            ))}
          </group>

          <group ref={quirkRefA} position={[0, 0.72, -0.58]} rotation={[0.42, 0, 0]}>
            <mesh position={[0, -0.035, 0]} castShadow>
              <boxGeometry args={[0.72, 0.035, 0.42]} />
              <meshStandardMaterial color="#4c1d95" roughness={0.55} metalness={0.06} />
            </mesh>
            <mesh geometry={geos.openBook} position={[0, 0.01, 0]} castShadow>
              <meshStandardMaterial
                map={geos.spellPageTex}
                emissiveMap={geos.spellPageTex}
                emissive="#7c3aed"
                emissiveIntensity={0.22}
                roughness={0.68}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 5. BARON CLOCKWORK — Riveted Brass Victorian Automaton              */}
      {/* =================================================================== */}
      {order.archetype === 'automaton' && (
        <group>
          {/* Floating ember-jet pedestal thruster beneath chassis */}
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#78350f"
              emissive="#f59e0b"
              emissiveIntensity={0.65}
              transparent
              opacity={0.72}
              roughness={0.35}
              depthWrite={false}
            />
          </mesh>
          {/* Riveted Antique Brass Chassis */}
          <mesh geometry={geos.automatonTorso} castShadow>
            <meshPhysicalMaterial
              map={geos.automatonTex}
              metalness={0.8}
              roughness={0.28}
              clearcoat={0.28}
              envMapIntensity={1.35}
            />
          </mesh>
          {/* Exposed Glowing Boiler Furnace Core Window on Chest */}
          <group position={[0, 0.8, -0.375]}>
            <mesh>
              <torusGeometry args={[0.12, 0.024, 6, 14]} />
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.86}
                roughness={0.22}
                envMapIntensity={1.35}
              />
            </mesh>
            <mesh rotation={[0, Math.PI, 0]}>
              <circleGeometry args={[0.11, 14]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={1.45}
                roughness={0.24}
              />
            </mesh>
            <mesh position={[0, 0, -0.015]}>
              <cylinderGeometry args={[0.012, 0.012, 0.22, 6]} />
              <meshStandardMaterial color="#4a2c16" metalness={0.82} roughness={0.3} />
            </mesh>
          </group>
          {/* Copper Collar Flange */}
          <mesh position={[0, 1.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.04, 6, 14]} />
            <meshStandardMaterial
              color="#b86b2a"
              metalness={0.84}
              roughness={0.26}
              envMapIntensity={1.3}
            />
          </mesh>

          {/* Articulated Brass Automaton Head + Glass Optical Visor + Copper Bowler Cap */}
          <group position={[0, 1.36, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.205, 0.22, 0.34, 18]} />
              <meshPhysicalMaterial
                color="#9a6428"
                metalness={0.82}
                roughness={0.28}
                clearcoat={0.3}
                envMapIntensity={1.35}
              />
            </mesh>
            {/* Domed Brass Cap + Tilted Miniature Boiler Hat */}
            <mesh position={[0, 0.17, 0]} castShadow>
              <sphereGeometry args={[0.205, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial
                color="#b87630"
                metalness={0.84}
                roughness={0.26}
                envMapIntensity={1.35}
              />
            </mesh>
            <group position={[0, 0.28, 0]} rotation={[0.06, 0, -0.1]}>
              <mesh>
                <cylinderGeometry args={[0.29, 0.3, 0.032, 14]} />
                <meshStandardMaterial
                  color="#3c2618"
                  metalness={0.72}
                  roughness={0.34}
                  envMapIntensity={1.2}
                />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <cylinderGeometry args={[0.17, 0.19, 0.18, 12]} />
                <meshStandardMaterial
                  color="#4d2f1c"
                  metalness={0.74}
                  roughness={0.32}
                  envMapIntensity={1.2}
                />
              </mesh>
              {/* Tiny Brass Steam Whistle Chimney */}
              <mesh position={[0.11, 0.2, 0.02]}>
                <cylinderGeometry args={[0.032, 0.038, 0.16, 8]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.88}
                  roughness={0.2}
                  envMapIntensity={1.35}
                />
              </mesh>
            </group>
            {/* Glowing Optical Lens Visor facing -Z */}
            <mesh position={[0, 0.01, -0.205]}>
              <boxGeometry args={[0.28, 0.12, 0.05]} />
              <meshStandardMaterial color="#21140c" metalness={0.7} roughness={0.32} />
            </mesh>
            {[-0.075, 0.075].map((ex) => (
              <mesh key={ex} position={[ex, 0.01, -0.236]}>
                <sphereGeometry args={[0.04, 10, 8]} />
                <meshStandardMaterial
                  color="#fef9c3"
                  emissive="#fbbf24"
                  emissiveIntensity={1.75}
                  roughness={0.18}
                />
              </mesh>
            ))}
            {/* Brass Steam-Vent Ear Valves */}
            {([-0.23, 0.23] as const).map((ex) => (
              <mesh key={ex} position={[ex, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.045, 0.08, 8]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            ))}
          </group>

          {/* Interlocking Spinning Brass Clockwork Gears Mounted on Back */}
          <group ref={quirkRefA} position={[0, 0.88, 0.4]}>
            <mesh geometry={geos.gearWheel} position={[-0.08, 0.05, 0]} castShadow>
              <meshStandardMaterial
                color="#deb04c"
                metalness={0.88}
                roughness={0.2}
                envMapIntensity={1.35}
              />
            </mesh>
            <mesh geometry={geos.smallGear} position={[0.2, -0.1, 0.02]} castShadow>
              <meshStandardMaterial
                color="#c27a34"
                metalness={0.86}
                roughness={0.24}
                envMapIntensity={1.35}
              />
            </mesh>
          </group>

          {/* Piston Brass Arms + Spherical Brass Shoulder Joints */}
          <group ref={armsRef}>
            {([-0.34, 0.34] as const).map((sx) => (
              <mesh key={sx} position={[sx, 0.96, 0]}>
                <sphereGeometry args={[0.095, 10, 8]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.35}
                />
              </mesh>
            ))}
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.automatonTex}
                metalness={0.8}
                roughness={0.28}
                envMapIntensity={1.3}
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.automatonTex}
                metalness={0.8}
                roughness={0.28}
                envMapIntensity={1.3}
              />
            </mesh>
            {[-0.36, 0.36].map((hx) => (
              <mesh key={hx} position={[hx, 0.72, -0.34]}>
                <sphereGeometry args={[0.062, 8, 6]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 6. MADAME BELLADONNA — Conservatory Moon-Blossom Botanical Spirit   */}
      {/* =================================================================== */}
      {order.archetype === 'botanist' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#0f4f42"
              emissive="#10b981"
              emissiveIntensity={0.34}
              transparent
              opacity={0.74}
              roughness={0.48}
              depthWrite={false}
            />
          </mesh>
          {/* Petal-Flared Botanical Emerald Velvet Gown */}
          <mesh geometry={geos.mourningGown} castShadow>
            <meshPhysicalMaterial
              map={geos.botanistTex}
              emissive="#065f46"
              emissiveIntensity={0.14}
              roughness={0.62}
              metalness={0.04}
              sheen={0.64}
              sheenRoughness={0.58}
              sheenColor="#6ee7b7"
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Painted Serene Moonlit-Sage Face */}
          <mesh position={[0, 1.32, -0.01]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <sphereGeometry args={[0.215, 14, 10]} />
            <meshStandardMaterial
              map={geos.botanistFace}
              emissiveMap={geos.botanistFace}
              emissive="#34d399"
              emissiveIntensity={0.18}
              roughness={0.46}
              metalness={0.0}
            />
          </mesh>
          {/* Broad Sculpted Botanical Sun-Bonnet crowned with Arching Fern Fronds & Moon-Blossoms */}
          <group position={[0, 1.47, 0.01]} rotation={[-0.08, 0, 0.04]}>
            <mesh geometry={geos.floralBonnet} castShadow>
              <meshPhysicalMaterial
                map={geos.botanistTex}
                roughness={0.66}
                sheen={0.58}
                sheenRoughness={0.6}
                sheenColor="#a7f3d0"
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Sculpted Arching Botanical Fern Plumes tucked into hatband */}
            {[-0.6, 0.15, 0.85].map((ang, fi) => (
              <mesh
                key={fi}
                geometry={geos.fernFrond}
                position={[0.16, 0.09, -0.14]}
                rotation={[0.35, ang, -0.45]}
                scale={[0.58, 0.56, 0.58]}
              >
                <meshStandardMaterial
                  color="#10b981"
                  emissive="#059669"
                  emissiveIntensity={0.28}
                  roughness={0.62}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
            {/* Luminous Moon-Blossom Buds around hatband */}
            {[-0.22, 0.04, 0.24].map((bx, bi) => (
              <mesh key={bi} position={[bx, 0.11, -0.22]}>
                <octahedronGeometry args={[0.055, 0]} />
                <meshStandardMaterial
                  color={bi === 1 ? '#fef08a' : '#a7f3d0'}
                  emissive={bi === 1 ? '#f59e0b' : '#34d399'}
                  emissiveIntensity={1.25}
                  roughness={0.28}
                />
              </mesh>
            ))}
          </group>

          {/* Matching Botanical Sleeves + Floating Glass Moon-Terrarium Orb */}
          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.botanistTex}
                emissive="#065f46"
                emissiveIntensity={0.14}
                roughness={0.62}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#6ee7b7"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.botanistTex}
                emissive="#065f46"
                emissiveIntensity={0.14}
                roughness={0.62}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#6ee7b7"
              />
            </mesh>
            <group position={[0.36, 0.78, -0.4]}>
              <mesh>
                <sphereGeometry args={[0.13, 12, 10]} />
                <meshPhysicalMaterial
                  color="#a7f3d0"
                  transparent
                  opacity={0.34}
                  roughness={0.1}
                  clearcoat={0.9}
                  depthWrite={false}
                />
              </mesh>
              <mesh>
                <octahedronGeometry args={[0.065, 0]} />
                <meshStandardMaterial
                  color="#6ee7b7"
                  emissive="#10b981"
                  emissiveIntensity={1.45}
                  roughness={0.25}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.132, 0.015, 5, 14]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.86}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            </group>
          </group>

          {/* Gently Orbiting Emerald Moon-Blossom Petals */}
          <group ref={quirkRefA} position={[0, 1.0, 0]}>
            {[0, 1, 2, 3].map((pi) => {
              const a = (pi / 4) * Math.PI * 2
              return (
                <mesh
                  key={pi}
                  position={[Math.cos(a) * 0.56, Math.sin(pi * 1.8) * 0.16, Math.sin(a) * 0.56]}
                  rotation={[0.4, a, 0.3]}
                >
                  <octahedronGeometry args={[0.048, 0]} />
                  <meshStandardMaterial
                    color={pi % 2 === 0 ? '#6ee7b7' : '#fef08a'}
                    emissive={pi % 2 === 0 ? '#10b981' : '#f59e0b'}
                    emissiveIntensity={1.2}
                    roughness={0.28}
                  />
                </mesh>
              )
            })}
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 7. MAESTRO NOCTURNE — Masked Phantom Opera Violinist                */}
      {/* =================================================================== */}
      {order.archetype === 'musician' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#1e2257"
              emissive="#3b82f6"
              emissiveIntensity={0.34}
              transparent
              opacity={0.76}
              roughness={0.48}
              depthWrite={false}
            />
          </mesh>
          {/* Indigo & Gold Musical-Staff Opera Tailcoat */}
          <mesh geometry={geos.phantomCoat} castShadow>
            <meshPhysicalMaterial
              map={geos.musicianTex}
              roughness={0.58}
              metalness={0.06}
              sheen={0.62}
              sheenRoughness={0.58}
              sheenColor="#93c5fd"
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Dramatic Sweeping High Opera Collar */}
          <mesh geometry={geos.operaCollar} position={[0, 0, 0.04]} castShadow>
            <meshPhysicalMaterial
              color="#59122b"
              roughness={0.64}
              sheen={0.58}
              sheenRoughness={0.58}
              sheenColor="#fda4af"
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Painted Porcelain Half-Mask Opera Face */}
          <group position={[0, 1.32, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <sphereGeometry args={[0.215, 14, 10]} />
              <meshStandardMaterial
                map={geos.musicianFace}
                emissiveMap={geos.musicianFace}
                emissive="#93c5fd"
                emissiveIntensity={0.18}
                roughness={0.42}
                metalness={0.0}
              />
            </mesh>
            {/* Swept Silver Composer Hair Waves */}
            <mesh position={[0, 0.14, 0.04]} rotation={[-0.2, 0, 0]} castShadow>
              <sphereGeometry args={[0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshPhysicalMaterial
                color="#d8dee9"
                roughness={0.46}
                sheen={0.45}
                sheenRoughness={0.52}
                sheenColor="#ffffff"
              />
            </mesh>
          </group>

          {/* Matching Indigo Opera Arms + Floating Mahogany Violin & Active Sawing Bow */}
          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.musicianTex}
                roughness={0.58}
                metalness={0.06}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#93c5fd"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.musicianTex}
                roughness={0.58}
                metalness={0.06}
                sheen={0.62}
                sheenRoughness={0.58}
                sheenColor="#93c5fd"
              />
            </mesh>
            {/* Sculpted Lacquered Mahogany Spectral Violin */}
            <group position={[-0.22, 0.88, -0.44]} rotation={[0.45, 0.35, -0.55]}>
              <mesh geometry={geos.violinBody} castShadow>
                <meshPhysicalMaterial
                  color="#8c3b1e"
                  roughness={0.28}
                  metalness={0.08}
                  clearcoat={0.75}
                  clearcoatRoughness={0.18}
                />
              </mesh>
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.022, 0.028, 0.28, 8]} />
                <meshStandardMaterial color="#2a1610" roughness={0.46} />
              </mesh>
              <mesh position={[0, 0.06, -0.036]}>
                <boxGeometry args={[0.026, 0.46, 0.012]} />
                <meshStandardMaterial
                  color="#deb04c"
                  metalness={0.84}
                  roughness={0.22}
                  envMapIntensity={1.3}
                />
              </mesh>
            </group>
            {/* Animated Violin Bow sawing rhythmically across strings */}
            <group ref={quirkRefA} position={[0.06, 0.92, -0.52]} rotation={[0.2, 0.1, -0.35]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.01, 0.012, 0.68, 6]} />
                <meshStandardMaterial color="#4a2216" roughness={0.42} />
              </mesh>
              <mesh position={[0, -0.016, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.005, 0.005, 0.62, 5]} />
                <meshStandardMaterial
                  color="#fef9c3"
                  emissive="#fde047"
                  emissiveIntensity={0.65}
                  roughness={0.35}
                />
              </mesh>
            </group>
          </group>

          {/* Orbiting Luminous Musical Note Gems */}
          <group ref={quirkRefB} position={[0, 1.48, 0]}>
            {[0, 1, 2].map((ni) => {
              const a = (ni / 3) * Math.PI * 2
              return (
                <mesh
                  key={ni}
                  position={[Math.cos(a) * 0.48, Math.sin(ni * 2) * 0.08, Math.sin(a) * 0.48]}
                >
                  <octahedronGeometry args={[0.052, 0]} />
                  <meshStandardMaterial
                    color={ni % 2 === 0 ? '#fde047' : '#93c5fd'}
                    emissive={ni % 2 === 0 ? '#f59e0b' : '#3b82f6'}
                    emissiveIntensity={1.35}
                    roughness={0.24}
                  />
                </mesh>
              )
            })}
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 8. CHEF POTAGE — Jovial Spectral Patissier & Floating Soufflé       */}
      {/* =================================================================== */}
      {order.archetype === 'chef' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#78350f"
              emissive="#d97706"
              emissiveIntensity={0.32}
              transparent
              opacity={0.72}
              roughness={0.5}
              depthWrite={false}
            />
          </mesh>
          {/* Plump Double-Breasted Cream & Burgundy Pastry-Chef Coat */}
          <mesh geometry={geos.chefCoat} castShadow>
            <meshPhysicalMaterial
              map={geos.chefTex}
              roughness={0.72}
              metalness={0.02}
              sheen={0.45}
              sheenRoughness={0.68}
              sheenColor="#fef3c7"
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Crisp Burgundy Chef Neckerchief */}
          <mesh position={[0, 1.09, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.23, 0.045, 6, 14]} />
            <meshPhysicalMaterial
              color="#881337"
              roughness={0.62}
              sheen={0.52}
              sheenRoughness={0.58}
              sheenColor="#fda4af"
            />
          </mesh>
          <mesh position={[0, 0.99, -0.32]} rotation={[0.35, 0, 0]}>
            <coneGeometry args={[0.095, 0.18, 6]} />
            <meshPhysicalMaterial
              color="#881337"
              roughness={0.62}
              sheen={0.52}
              sheenRoughness={0.58}
              sheenColor="#fda4af"
            />
          </mesh>

          {/* Jolly Painted Rosy Face, Handlebar Mustache & Tall Fluted Chef Toque */}
          <group position={[0, 1.32, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <sphereGeometry args={[0.23, 14, 10]} />
              <meshStandardMaterial map={geos.chefFace} roughness={0.56} metalness={0.0} />
            </mesh>
            <mesh geometry={geos.mustache} position={[0, -0.015, 0.005]}>
              <meshStandardMaterial color="#f5efe6" roughness={0.58} metalness={0.0} />
            </mesh>
            {/* Tall Sculpted Pleated Pastry-Chef Toque Hat */}
            <group position={[0, 0.18, 0.01]} rotation={[-0.06, 0, 0.05]}>
              <mesh geometry={geos.chefToque} castShadow>
                <meshPhysicalMaterial
                  color="#efe8dc"
                  roughness={0.72}
                  sheen={0.42}
                  sheenRoughness={0.7}
                  sheenColor="#ffffff"
                />
              </mesh>
              <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.222, 0.024, 5, 14]} />
                <meshStandardMaterial color="#881337" roughness={0.62} />
              </mesh>
            </group>
          </group>

          {/* Matching Cream Sleeves + Floating Silver Cloche Platter with Glowing Soufflé */}
          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.chefTex}
                roughness={0.72}
                sheen={0.45}
                sheenRoughness={0.68}
                sheenColor="#fef3c7"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.chefTex}
                roughness={0.72}
                sheen={0.45}
                sheenRoughness={0.68}
                sheenColor="#fef3c7"
              />
            </mesh>
            {[-0.36, 0.36].map((hx) => (
              <mesh key={hx} position={[hx, 0.72, -0.34]}>
                <sphereGeometry args={[0.058, 8, 6]} />
                <meshStandardMaterial color="#e5c8b2" roughness={0.58} />
              </mesh>
            ))}
            {/* Floating Silver Serving Cloche hovering before Chef Potage */}
            <group position={[0, 0.66, -0.56]}>
              <mesh>
                <cylinderGeometry args={[0.26, 0.22, 0.032, 16]} />
                <meshStandardMaterial
                  color="#cbd5e1"
                  metalness={0.86}
                  roughness={0.2}
                  envMapIntensity={1.35}
                />
              </mesh>
              {/* Glowing Golden Zero-Gravity Midnight Soufflé inside */}
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.125, 0.11, 0.14, 12]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#f59e0b"
                  emissiveIntensity={0.85}
                  roughness={0.45}
                />
              </mesh>
              {/* Animated Peeking Silver Dome Cloche Lid */}
              <group ref={quirkRefA} position={[0, 0.1, 0]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshPhysicalMaterial
                    color="#d8e0ea"
                    metalness={0.88}
                    roughness={0.18}
                    clearcoat={0.45}
                    envMapIntensity={1.4}
                    side={THREE.DoubleSide}
                  />
                </mesh>
                <mesh position={[0, 0.25, 0]}>
                  <sphereGeometry args={[0.042, 8, 8]} />
                  <meshStandardMaterial
                    color="#deb04c"
                    metalness={0.88}
                    roughness={0.2}
                    envMapIntensity={1.35}
                  />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      )}

      {/* =================================================================== */}
      {/* 9. THE ECLIPSE SOVEREIGN — Celestial Dual-Winged Masked Patron      */}
      {/* =================================================================== */}
      {order.archetype === 'vip' && (
        <group>
          <mesh ref={tailRef} geometry={geos.ghostTail}>
            <meshStandardMaterial
              color="#3d2754"
              emissive="#b45309"
              emissiveIntensity={0.38}
              transparent
              opacity={0.78}
              roughness={0.45}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={geos.phantomCoat} castShadow>
            <meshPhysicalMaterial
              map={geos.vipTex}
              roughness={0.46}
              metalness={0.16}
              sheen={0.68}
              sheenRoughness={0.55}
              sheenColor="#fbbf24"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.25, 0.048, 5, 14]} />
            <meshStandardMaterial
              color="#deb04c"
              metalness={0.86}
              roughness={0.22}
              envMapIntensity={1.35}
            />
          </mesh>
          <group position={[0, 1.36, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <sphereGeometry args={[0.225, 14, 10]} />
              <meshPhysicalMaterial
                map={geos.eclipseFace}
                emissiveMap={geos.eclipseFace}
                emissive="#f59e0b"
                emissiveIntensity={0.32}
                roughness={0.32}
                clearcoat={0.55}
              />
            </mesh>
            <mesh position={[0, 0.02, 0.14]}>
              <torusGeometry args={[0.34, 0.026, 5, 16]} />
              <meshStandardMaterial
                color="#f5b841"
                emissive="#d97706"
                emissiveIntensity={1.1}
                metalness={0.86}
                roughness={0.2}
                envMapIntensity={1.35}
              />
            </mesh>
            <group position={[0, 0.2, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.175, 0.026, 6, 16]} />
                <meshStandardMaterial
                  color="#deb04c"
                  emissive="#b45309"
                  emissiveIntensity={0.42}
                  metalness={0.88}
                  roughness={0.2}
                  envMapIntensity={1.35}
                />
              </mesh>
              {[0, 1, 2, 3, 4].map((ci) => {
                const a = (ci / 5) * Math.PI * 2 - Math.PI / 2
                const h = ci === 0 ? 0.19 : 0.14
                return (
                  <group key={ci} position={[Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.17]}>
                    <mesh position={[0, h * 0.5, 0]}>
                      <coneGeometry args={[0.036, h, 5]} />
                      <meshStandardMaterial
                        color="#e6b04c"
                        emissive="#b45309"
                        emissiveIntensity={0.48}
                        metalness={0.88}
                        roughness={0.2}
                        envMapIntensity={1.35}
                      />
                    </mesh>
                    <mesh position={[0, h + 0.018, 0]}>
                      <sphereGeometry args={[0.022, 6, 6]} />
                      <meshStandardMaterial
                        color="#fef08a"
                        emissive="#fde047"
                        emissiveIntensity={1.45}
                        roughness={0.22}
                      />
                    </mesh>
                  </group>
                )
              })}
            </group>
          </group>
          <group ref={armsRef}>
            <mesh geometry={geos.leftArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.vipTex}
                roughness={0.46}
                metalness={0.16}
                sheen={0.68}
                sheenRoughness={0.55}
                sheenColor="#fbbf24"
              />
            </mesh>
            <mesh geometry={geos.rightArmTube} castShadow>
              <meshPhysicalMaterial
                map={geos.vipTex}
                roughness={0.46}
                metalness={0.16}
                sheen={0.68}
                sheenRoughness={0.55}
                sheenColor="#fbbf24"
              />
            </mesh>
          </group>
          <group ref={quirkRefA} position={[0, 0.96, 0.26]}>
            <group position={[-0.08, 0, 0]}>
              <mesh geometry={geos.spiritWing} scale={[-1, 1, 1]}>
                <meshStandardMaterial
                  color="#e0a63b"
                  emissive="#b45309"
                  emissiveIntensity={0.55}
                  transparent
                  opacity={0.82}
                  roughness={0.32}
                  depthWrite={false}
                />
              </mesh>
              <mesh
                geometry={geos.spiritWing}
                position={[0.04, -0.14, 0.04]}
                scale={[-0.78, 0.78, 0.9]}
              >
                <meshStandardMaterial
                  color="#7c3aed"
                  emissive="#6d28d9"
                  emissiveIntensity={0.5}
                  transparent
                  opacity={0.72}
                  roughness={0.34}
                  depthWrite={false}
                />
              </mesh>
            </group>
            <group position={[0.08, 0, 0]}>
              <mesh geometry={geos.spiritWing}>
                <meshStandardMaterial
                  color="#e0a63b"
                  emissive="#b45309"
                  emissiveIntensity={0.55}
                  transparent
                  opacity={0.82}
                  roughness={0.32}
                  depthWrite={false}
                />
              </mesh>
              <mesh
                geometry={geos.spiritWing}
                position={[-0.04, -0.14, 0.04]}
                scale={[0.78, 0.78, 0.9]}
              >
                <meshStandardMaterial
                  color="#7c3aed"
                  emissive="#6d28d9"
                  emissiveIntensity={0.5}
                  transparent
                  opacity={0.72}
                  roughness={0.34}
                  depthWrite={false}
                />
              </mesh>
            </group>
          </group>
          <group ref={quirkRefB} position={[0, 0.72, 0]}>
            {[0, 1, 2].map((mi) => {
              const a = (mi / 3) * Math.PI * 2
              return (
                <mesh key={mi} position={[Math.cos(a) * 0.64, 0.04, Math.sin(a) * 0.64]}>
                  <sphereGeometry args={[0.055, 8, 6]} />
                  <meshStandardMaterial
                    color="#2dd4bf"
                    emissive="#14b8a6"
                    emissiveIntensity={1.05}
                    roughness={0.24}
                  />
                </mesh>
              )
            })}
          </group>
        </group>
      )}

      {/* Subtle amethyst poltergeist aura when THIS guest is haunting their chair */}
      {isChairHaunted && seated && (
        <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.018, 6, 28]} />
          <meshStandardMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={1.15}
            roughness={0.28}
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Ground highlight ring ONLY when Caretaker has a helpful action for this guest (matching item or unrevealed keepsake Bell) */}
      {isNearby && seated && (isHoldingMatch || needsBellPing) && (
        <mesh ref={auraRingRef} position={[0, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.82, 28]} />
          <meshBasicMaterial
            color={isHoldingMatch ? '#34d399' : '#2dd4bf'}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Ornate Handcrafted Brass-Filigree Order Medallions (Standard, Blessed, Duo & Keepsake!) */}
      {showHtml && seated && (
        <Html
          position={[0, 2.48, 0]}
          center
          distanceFactor={11.2 * htmlScale}
          zIndexRange={[10, 0]}
        >
          {order.orderKind === 'duo' && order.secondTeaType ? (
            <div className="pointer-events-none select-none flex flex-col items-center">
              <div
                className={`relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-[12px] bg-gradient-to-b from-[#23173a]/95 to-[#120c22]/95 backdrop-blur-md border-2 shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_10px_28px_rgba(0,0,0,0.72)] transition-transform ${
                  isNearby && isHoldingMatch
                    ? 'scale-110 border-[#5eead4] ring-2 ring-[#4ad4c4]/75'
                    : urgent
                      ? 'border-[#e06c86] ring-2 ring-[#e06c86]/75'
                      : 'border-[#c89643]/85'
                }`}
                style={{ fontFamily: THEME.displayFont }}
              >
                <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-amber-300/70" />
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-300/70" />
                <div className="flex items-center gap-1.5">
                  <span
                    className={`relative w-[36px] h-[36px] rounded-xl flex items-center justify-center border ${
                      firstDelivered
                        ? 'bg-emerald-950/90 border-emerald-400/70 opacity-65'
                        : 'bg-[#0e0a1a]/90 border-amber-200/30'
                    }`}
                  >
                    <TeaIcon type={order.teaType} size={26} />
                    {firstDelivered && (
                      <span className="absolute -top-1.5 -right-1.5">
                        <CheckSealIcon size={15} />
                      </span>
                    )}
                  </span>
                  <PlusIcon size={13} className="text-amber-200 shrink-0" />
                  <span
                    className={`relative w-[36px] h-[36px] rounded-xl flex items-center justify-center border ${
                      secondDelivered
                        ? 'bg-emerald-950/90 border-emerald-400/70 opacity-65'
                        : 'bg-[#0e0a1a]/90 border-amber-200/30'
                    }`}
                  >
                    <TeaIcon type={order.secondTeaType} size={26} />
                    {secondDelivered && (
                      <span className="absolute -top-1.5 -right-1.5">
                        <CheckSealIcon size={15} />
                      </span>
                    )}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#090612] border border-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{ width: `${patiencePct}%`, backgroundColor: barColor }}
                  />
                </div>
                <span className="gl-display-text text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
                  Duo Ritual
                </span>
              </div>
              <svg
                width="16"
                height="9"
                viewBox="0 0 16 9"
                className="-mt-[1px] drop-shadow"
                aria-hidden="true"
              >
                <polygon
                  points="1,0 15,0 8,8.5"
                  fill="#120c22"
                  stroke="#fcd34d"
                  strokeOpacity="0.75"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          ) : order.orderKind === 'blessed' ? (
            <div className="pointer-events-none select-none flex flex-col items-center">
              <div
                className={`relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-[12px] bg-gradient-to-b from-[#331f16]/95 to-[#190f24]/95 backdrop-blur-md border-2 shadow-[inset_0_1px_0_rgba(246,218,146,0.35),0_10px_28px_rgba(200,150,67,0.38)] transition-transform ${
                  isNearby && isHoldingMatch
                    ? 'scale-110 border-[#5eead4] ring-2 ring-[#4ad4c4]/75'
                    : urgent
                      ? 'border-[#e06c86] ring-2 ring-[#e06c86]/75'
                      : 'border-[#d4a24c]'
                }`}
                style={{ fontFamily: THEME.displayFont }}
              >
                <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-amber-300" />
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-300" />
                <div className="flex items-center gap-1.5">
                  <TeaIcon type={order.teaType} size={30} />
                  <ArrowRightIcon size={15} className="text-amber-300 shrink-0" />
                  <HearthBlessIcon size={24} />
                </div>
                <div className="w-full h-2 rounded-full bg-[#090612] border border-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{ width: `${patiencePct}%`, backgroundColor: barColor }}
                  />
                </div>
                <span className="gl-display-text text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
                  Blessed {offeringMeta.shortLabel}
                </span>
              </div>
              <svg
                width="16"
                height="9"
                viewBox="0 0 16 9"
                className="-mt-[1px] drop-shadow"
                aria-hidden="true"
              >
                <polygon
                  points="1,0 15,0 8,8.5"
                  fill="#190f24"
                  stroke="#fcd34d"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          ) : (
            <div className="pointer-events-none select-none flex flex-col items-center">
              <div
                className={`relative w-[72px] h-[72px] rounded-full bg-gradient-to-b from-[#23193b]/95 to-[#110c21]/95 backdrop-blur-md flex items-center justify-center shadow-[inset_0_1px_0_rgba(254,243,199,0.25),0_10px_28px_rgba(0,0,0,0.7)] transition-transform ${
                  isNearby && isHoldingMatch
                    ? 'scale-110 ring-2 ring-emerald-300/95 shadow-[0_0_24px_rgba(52,211,153,0.6)]'
                    : urgent
                      ? 'ring-2 ring-rose-400/95'
                      : ''
                }`}
              >
                <svg
                  width="72"
                  height="72"
                  viewBox="0 0 72 72"
                  className="absolute inset-0"
                  aria-hidden="true"
                >
                  <circle
                    cx="36"
                    cy="36"
                    r="34.5"
                    fill="none"
                    stroke={isNearby && isHoldingMatch ? '#6ee7b7' : urgent ? '#fb7185' : '#d97706'}
                    strokeWidth="1.6"
                  />
                  <circle cx="36" cy="2.2" r="2" fill="#fde68a" />
                  <circle cx="36" cy="69.8" r="2" fill="#fde68a" />
                  <circle cx="2.2" cy="36" r="2" fill="#fde68a" />
                  <circle cx="69.8" cy="36" r="2" fill="#fde68a" />
                  <g transform="rotate(-90 36 36)">
                    <circle
                      cx="36"
                      cy="36"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="4.6"
                    />
                    <circle
                      cx="36"
                      cy="36"
                      r={ringRadius}
                      fill="none"
                      stroke={barColor}
                      strokeWidth="4.6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                    />
                  </g>
                </svg>
                <div className="relative z-10 flex items-center justify-center">
                  {order.orderKind === 'keepsake' ? (
                    <KeepsakeIcon type={order.keepsakeType} size={35} className="block" />
                  ) : (
                    <TeaIcon type={order.teaType} size={35} className="block" />
                  )}
                </div>
                {order.orderKind === 'keepsake' && (
                  <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-teal-950 border border-teal-300 flex items-center justify-center shadow">
                    <SpectralBellIcon size={14} className="block" />
                  </span>
                )}
              </div>
              <span
                className="-mt-1.5 relative z-20 min-w-[66px] h-[18px] inline-flex items-center justify-center px-2.5 rounded-[7px] bg-gradient-to-b from-[#25193d] to-[#120c21] border border-[#c89643]/65 text-[9.5px] font-bold tracking-[0.07em] uppercase shadow-[0_3px_8px_rgba(0,0,0,0.65)]"
                style={{
                  color:
                    isNearby && isHoldingMatch
                      ? '#6ee7d8'
                      : order.orderKind === 'keepsake'
                        ? '#f6da92'
                        : offeringMeta.color,
                  fontFamily: THEME.displayFont,
                }}
              >
                <span className="gl-display-text">
                  {isNearby && isHoldingMatch
                    ? 'Serve'
                    : order.orderKind === 'keepsake'
                      ? 'Keepsake'
                      : offeringMeta.shortLabel}
                </span>
              </span>
              <svg
                width="12"
                height="7"
                viewBox="0 0 12 7"
                className="-mt-[1px]"
                aria-hidden="true"
              >
                <polygon
                  points="1,0 11,0 6,6.5"
                  fill="#120c21"
                  stroke="#fcd34d"
                  strokeOpacity="0.6"
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          )}
        </Html>
      )}
    </group>
  )
})
