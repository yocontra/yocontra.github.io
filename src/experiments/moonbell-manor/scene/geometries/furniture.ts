import { type BufferGeometry, type CanvasTexture, Path, RepeatWrapping } from 'three'
import { dot, drawTex, fillBox, lines, pen } from '../textures/canvasUtils.ts'
import {
  bevel,
  createSculptedLathe,
  createTaperedTube,
  deformGeo,
  extrudeShape,
  pleatLathe,
  qCurves,
} from './primitives.ts'

export const createOpenBookGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(-0.34, 0.04)
      qCurves(s, [-0.17, 0.14, 0, 0.02, 0.17, 0.14, 0.34, 0.04])
      s.lineTo(0.34, -0.015)
      qCurves(s, [0.17, 0.08, 0, -0.03, -0.17, 0.08, -0.34, -0.015])
    },
    bevel(0.38, 0.01, 0.008, 5),
    'center',
  )

export const createVictorianChairBackGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(-0.24, 0)
      s.bezierCurveTo(-0.29, 0.18, -0.3, 0.48, -0.22, 0.64)
      qCurves(s, [-0.12, 0.68, -0.07, 0.72, 0, 0.78, 0.07, 0.72, 0.12, 0.68, 0.22, 0.64])
      s.bezierCurveTo(0.3, 0.48, 0.29, 0.18, 0.24, 0)
    },
    bevel(0.07, 0.025, 0.022),
    [0, 0, -0.035],
  )

export function createChairSeatGeometry(): BufferGeometry {
  const geo = extrudeShape(
    (s) => {
      s.moveTo(-0.24, -0.24)
      qCurves(
        s,
        [0, -0.29, 0.24, -0.24, 0.29, 0, 0.25, 0.24, 0, 0.27, -0.25, 0.24, -0.29, 0, -0.24, -0.24],
      )
    },
    bevel(0.08, 0.028, 0.025),
  )
  geo.rotateX(Math.PI / 2)
  geo.translate(0, 0.04, 0)
  return geo
}

export const createClockPedimentGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(-0.5, 0)
      s.lineTo(0.5, 0)
      s.lineTo(0.5, 0.14)
      s.bezierCurveTo(0.38, 0.42, 0.18, 0.48, 0.08, 0.24)
      s.lineTo(-0.08, 0.24)
      s.bezierCurveTo(-0.18, 0.48, -0.38, 0.42, -0.5, 0.14)
    },
    bevel(0.62, 0.03, 0.025),
    [0, 0, -0.31],
  )

const COIL_PTS = [
  0, 0, 0, 0.06, 0.18, 0, 0.24, 0.24, 0.05, 0.34, 0.12, 0.12, 0.28, 0.02, -0.04, 0.36, -0.08, 0.08,
  0.3, -0.2, -0.04, 0.35, -0.32, 0.02,
]

export const createAlembicCoilGeometry = (): BufferGeometry =>
  createTaperedTube({
    points: COIL_PTS,
    radiusStart: 0.042,
    radiusEnd: 0.028,
    tubularSegments: 12,
    radialSegments: 6,
  })

export function createFernFrondGeometry(): BufferGeometry {
  const geo = extrudeShape(
    (s) => {
      s.moveTo(0, 0)
      qCurves(
        s,
        [0.11, 0.18, 0.09, 0.38, 0.05, 0.54, 0, 0.66, -0.05, 0.54, -0.09, 0.38, -0.11, 0.18, 0, 0],
      )
    },
    { depth: 0.012, bevelEnabled: false, curveSegments: 5 },
  )
  return deformGeo(geo, (x, y, z) => {
    const u = Math.max(0, y / 0.66)
    return [x, y - u * u * 0.12, z + u * u * 0.36]
  })
}

export const createTuftedVelvetTexture = (
  baseHex = '#6b1230',
  creaseHex = '#380719',
): CanvasTexture =>
  drawTex(
    256,
    256,
    (ctx) => {
      fillBox(ctx, [0, 0, 256, 256], baseHex)
      const step = 64
      pen(ctx, creaseHex, 3)
      for (let y = -step; y <= 256 + step; y += step) {
        for (let x = -step; x <= 256 + step; x += step) {
          lines(ctx, [x, y, x + step, y + step, x + step, y, x, y + step])
          ctx.fillStyle = creaseHex
          dot(ctx, x + step / 2, y + step / 2, 5.5)
          ctx.fillStyle = 'rgba(255,215,190,0.22)'
          dot(ctx, x + step / 2 - 1.5, y + step / 2 - 1.5, 2.2)
        }
      }
    },
    { wrapS: RepeatWrapping, wrapT: RepeatWrapping, repeat: [1.5, 1.5] },
  )

export const createGothicFireplaceArchGeometry = (): BufferGeometry =>
  extrudeShape(
    (outer) => {
      outer.moveTo(-1.72, 0)
      outer.lineTo(1.72, 0)
      outer.lineTo(1.72, 2.15)
      outer.lineTo(-1.72, 2.15)
      const hole = new Path()
      hole.moveTo(-0.96, 0.08)
      hole.lineTo(0.96, 0.08)
      hole.lineTo(0.96, 1.15)
      hole.quadraticCurveTo(0.88, 1.68, 0, 1.88)
      hole.quadraticCurveTo(-0.88, 1.68, -0.96, 1.15)
      hole.closePath()
      outer.holes.push(hole)
    },
    bevel(0.72, 0.05, 0.04, 7),
    [0, 0, -0.36],
  )

export const createScrollCorbelGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(0, 0)
      s.lineTo(0, 0.42)
      s.lineTo(0.32, 0.42)
      s.bezierCurveTo(0.34, 0.28, 0.16, 0.24, 0.18, 0.12)
      s.quadraticCurveTo(0.18, 0.02, 0.06, 0)
    },
    bevel(0.16, 0.018, 0.016),
    [0, -0.21, -0.08],
  )

const PEDESTAL_PTS = [
  0.44, 0, 0.42, 0.1, 0.32, 0.18, 0.23, 0.34, 0.2, 0.56, 0.24, 0.76, 0.36, 0.9, 0.4, 0.96,
]
const CHALICE_PTS = [0, 0, 0.22, 0.02, 0.36, 0.1, 0.44, 0.2, 0.4, 0.23, 0.28, 0.12, 0, 0.09]
const CURTAIN_PTS = [0.24, 0, 0.23, 0.45, 0.14, 0.95, 0.22, 1.55, 0.21, 2.3]
const NEWEL_PTS = [
  0.22, 0, 0.22, 0.22, 0.17, 0.3, 0.19, 0.56, 0.14, 0.82, 0.18, 0.98, 0.14, 1.08, 0.21, 1.2, 0.22,
  1.28,
]
const LAMP_PTS = [
  0.24, 0, 0.23, 0.12, 0.18, 0.24, 0.14, 0.48, 0.16, 0.56, 0.095, 0.68, 0.068, 2.25, 0.12, 2.38,
  0.075, 2.48, 0.14, 2.62,
]
const HAT_CROWN_PTS = [
  0, 0, 0, 0, 0.14, 0, 0.015, 0.28, 0.025, 0.075, 0.42, 0.095, 0.165, 0.49, 0.19, 0.23, 0.45, 0.27,
]
const HAT_CROWN_RADII = [0.262, 0.252, 0.21, 0.14, 0.068, 0.018]
const TOQUE_PTS = [0.22, 0, 0.215, 0.13, 0.295, 0.22, 0.32, 0.34, 0.26, 0.46, 0.14, 0.51, 0, 0.5]
const BONNET_PTS = [0.54, -0.04, 0.44, 0.025, 0.27, 0.045, 0.23, 0.14, 0.16, 0.22, 0, 0.25]

export const createShrinePedestalGeometry = (): BufferGeometry =>
  pleatLathe(PEDESTAL_PTS, 10, 16, [8, 0.065, 0.22, 0.84])
export const createShrineChaliceGeometry = (): BufferGeometry =>
  pleatLathe(CHALICE_PTS, 8, 16, [8, 0.055, 0.25, 0.98])
export const createDrapedCurtainGeometry = (): BufferGeometry =>
  pleatLathe(CURTAIN_PTS, 8, 14, [6, 0.12, 0.04, 0.96])
export const createTurnedNewelGeometry = (): BufferGeometry =>
  createSculptedLathe(NEWEL_PTS, { curveSteps: 10, radialSegments: 12 })
export const createVictorianLampPostGeometry = (): BufferGeometry =>
  pleatLathe(LAMP_PTS, 10, 12, [8, 0.045, 0.25, 0.82])
export const createChefToqueGeometry = (): BufferGeometry =>
  pleatLathe(TOQUE_PTS, 8, 16, [9, 0.075, 0.26, 0.94])
export const createFloralBonnetGeometry = (): BufferGeometry =>
  createSculptedLathe(BONNET_PTS, {
    curveSteps: 7,
    radialSegments: 16,
    scallopAmp: 0.028,
    scallopCount: 6,
  })
export const createCaretakerHatCrownGeometry = (): BufferGeometry =>
  createTaperedTube({
    points: HAT_CROWN_PTS,
    radiusStart: 0.262,
    radiusEnd: 0.018,
    radii: HAT_CROWN_RADII,
    tubularSegments: 14,
    radialSegments: 14,
    clampBaseY: true,
  })

export function createSpiritWingGeometry(): BufferGeometry {
  const geo = extrudeShape(
    (s) => {
      s.moveTo(0, 0)
      s.bezierCurveTo(0.22, 0.34, 0.62, 0.44, 0.88, 0.24)
      qCurves(
        s,
        [
          0.76, 0.1, 0.66, 0.12, 0.74, -0.02, 0.56, -0.02, 0.6, -0.15, 0.4, -0.12, 0.4, -0.24, 0.2,
          -0.18, 0.08, -0.12, 0, -0.08,
        ],
      )
    },
    bevel(0.028, 0.014, 0.014),
    'center',
  )
  geo.translate(0.38, 0.06, 0)
  return geo
}

export const createAnchorGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(-0.032, 0.42)
      s.lineTo(0.032, 0.42)
      s.lineTo(0.032, -0.24)
      s.quadraticCurveTo(0.16, -0.22, 0.24, -0.08)
      s.lineTo(0.31, -0.14)
      s.quadraticCurveTo(0.2, -0.36, 0, -0.38)
      s.quadraticCurveTo(-0.2, -0.36, -0.31, -0.14)
      s.lineTo(-0.24, -0.08)
      s.quadraticCurveTo(-0.16, -0.22, -0.032, -0.24)
    },
    bevel(0.05, 0.015, 0.012, 5),
    'center',
  )

export const createGearWheelGeometry = (outerR = 0.24, innerR = 0.175, teeth = 8): BufferGeometry =>
  extrudeShape(
    (s) => {
      const steps = teeth * 4
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2
        const r = i % 4 === 1 || i % 4 === 2 ? outerR : innerR
        const [x, y] = [Math.cos(a) * r, Math.sin(a) * r]
        if (i === 0) {
          s.moveTo(x, y)
        } else {
          s.lineTo(x, y)
        }
      }
      const hole = new Path()
      hole.absarc(0, 0, innerR * 0.42, 0, Math.PI * 2, true)
      s.holes.push(hole)
    },
    bevel(0.04, 0.008, 0.006),
    'center',
  )

export const createViolinBodyGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(0, -0.22)
      for (const b of [
        [0.14, -0.22, 0.16, -0.1, 0.075, -0.02],
        [0.055, 0.01, 0.065, 0.04, 0.11, 0.09],
        [0.135, 0.15, 0.09, 0.21, 0, 0.21],
        [-0.09, 0.21, -0.135, 0.15, -0.11, 0.09],
        [-0.065, 0.04, -0.055, 0.01, -0.075, -0.02],
        [-0.16, -0.1, -0.14, -0.22, 0, -0.22],
      ] as const) {
        s.bezierCurveTo(b[0], b[1], b[2], b[3], b[4], b[5])
      }
    },
    bevel(0.055, 0.012, 0.01),
    'center',
  )
