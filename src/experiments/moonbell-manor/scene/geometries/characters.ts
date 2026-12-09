import {
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  MathUtils,
  Path,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three'
import { createSculptedLathe } from './primitives.ts'

/** Creates a curved, beveled organic Spirit Wing (left or right) via ExtrudeGeometry. */
export function createSpiritWingGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.22, 0.34, 0.62, 0.44, 0.88, 0.24)
  s.quadraticCurveTo(0.76, 0.1, 0.66, 0.12)
  s.quadraticCurveTo(0.74, -0.02, 0.56, -0.02)
  s.quadraticCurveTo(0.6, -0.15, 0.4, -0.12)
  s.quadraticCurveTo(0.4, -0.24, 0.2, -0.18)
  s.quadraticCurveTo(0.08, -0.12, 0, -0.08)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.center()
  geo.translate(0.38, 0.06, 0)
  return geo
}

/** Creates a classic sculpted Sailor Anchor with curved flukes & ring. */
export function createAnchorGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.032, 0.42)
  s.lineTo(0.032, 0.42)
  s.lineTo(0.032, -0.24)
  s.quadraticCurveTo(0.16, -0.22, 0.24, -0.08)
  s.lineTo(0.31, -0.14)
  s.quadraticCurveTo(0.2, -0.36, 0, -0.38)
  s.quadraticCurveTo(-0.2, -0.36, -0.31, -0.14)
  s.lineTo(-0.24, -0.08)
  s.quadraticCurveTo(-0.16, -0.22, -0.032, -0.24)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 5,
  })
  geo.center()
  return geo
}

/**
 * Creates a smooth curved Victorian Caretaker witch/innkeeper hat crown with a solid closed base
 * and zero-kink bent spire (prevents hair or skull clipping at any animation tilt angle).
 */
export function createCaretakerHatCrownGeometry(): BufferGeometry {
  const controlPts: [number, number, number][] = [
    [0, 0.0, 0],
    [0, 0.14, 0.0],
    [0.015, 0.28, 0.025],
    [0.075, 0.42, 0.095],
    [0.165, 0.49, 0.19],
    [0.23, 0.45, 0.27],
  ]
  const radii = [0.262, 0.252, 0.21, 0.14, 0.068, 0.018]
  const curve = new CatmullRomCurve3(controlPts.map(([x, y, z]) => new Vector3(x, y, z)))
  const segs = 14
  const radSegs = 14
  const geo = new TubeGeometry(curve, segs, 1, radSegs, false)
  const pos = geo.attributes.position
  const ringStride = radSegs + 1

  for (let tIdx = 0; tIdx <= segs; tIdx++) {
    const u = tIdx / segs
    const center = curve.getPointAt(u)
    const scaled = u * (radii.length - 1)
    const lo = Math.min(radii.length - 2, Math.floor(scaled))
    const frac = scaled - lo
    const smoothFrac = frac * frac * (3 - 2 * frac)
    const radius = MathUtils.lerp(radii[lo], radii[lo + 1], smoothFrac)

    for (let rIdx = 0; rIdx < ringStride; rIdx++) {
      const i = tIdx * ringStride + rIdx
      if (i >= pos.count) {
        continue
      }
      const vx = pos.getX(i) - center.x
      const vy = pos.getY(i) - center.y
      const vz = pos.getZ(i) - center.z
      const ny = tIdx === 0 ? 0 : center.y + vy * radius
      pos.setXYZ(i, center.x + vx * radius, ny, center.z + vz * radius)
    }
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a notched Victorian brass clockwork gear wheel for Baron Clockwork. */
export function createGearWheelGeometry(outerR = 0.24, innerR = 0.175, teeth = 8): BufferGeometry {
  const s = new Shape()
  const steps = teeth * 4
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const isTooth = i % 4 === 1 || i % 4 === 2
    const r = isTooth ? outerR : innerR
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) {
      s.moveTo(x, y)
    } else {
      s.lineTo(x, y)
    }
  }
  s.closePath()
  const hole = new Path()
  hole.absarc(0, 0, innerR * 0.42, 0, Math.PI * 2, true)
  s.holes.push(hole)

  const geo = new ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  })
  geo.center()
  return geo
}

/** Creates a classic hourglass-waisted mahogany violin body for Maestro Nocturne. */
export function createViolinBodyGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, -0.22)
  s.bezierCurveTo(0.14, -0.22, 0.16, -0.1, 0.075, -0.02)
  s.bezierCurveTo(0.055, 0.01, 0.065, 0.04, 0.11, 0.09)
  s.bezierCurveTo(0.135, 0.15, 0.09, 0.21, 0, 0.21)
  s.bezierCurveTo(-0.09, 0.21, -0.135, 0.15, -0.11, 0.09)
  s.bezierCurveTo(-0.065, 0.04, -0.055, 0.01, -0.075, -0.02)
  s.bezierCurveTo(-0.16, -0.1, -0.14, -0.22, 0, -0.22)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.center()
  return geo
}

/** Creates a tall fluted puff pastry-chef toque hat for Chef Potage. */
export function createChefToqueGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.22, 0.0],
      [0.215, 0.13],
      [0.295, 0.22],
      [0.32, 0.34],
      [0.26, 0.46],
      [0.14, 0.51],
      [0.0, 0.5],
    ],
    {
      curveSteps: 8,
      radialSegments: 16,
      pleatCount: 9,
      pleatAmp: 0.075,
      pleatStartY: 0.26,
      pleatEndY: 0.94,
    },
  )
}

/** Creates a broad wavy-brimmed Victorian Conservatory botanical sun-bonnet for Madame Belladonna. */
export function createFloralBonnetGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.54, -0.04],
      [0.44, 0.025],
      [0.27, 0.045],
      [0.23, 0.14],
      [0.16, 0.22],
      [0.0, 0.25],
    ],
    {
      curveSteps: 7,
      radialSegments: 16,
      scallopAmp: 0.028,
      scallopCount: 6,
    },
  )
}
