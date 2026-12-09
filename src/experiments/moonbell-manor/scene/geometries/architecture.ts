import { type BufferGeometry, ExtrudeGeometry, Path, Shape } from 'three'
import { createSculptedLathe } from './primitives.ts'

/** Creates a real carved Gothic pointed-arch stone fireplace surround with a hollow firebox cutout. */
export function createGothicFireplaceArchGeometry(): BufferGeometry {
  const outer = new Shape()
  outer.moveTo(-1.72, 0)
  outer.lineTo(1.72, 0)
  outer.lineTo(1.72, 2.15)
  outer.lineTo(-1.72, 2.15)
  outer.closePath()

  const hole = new Path()
  hole.moveTo(-0.96, 0.08)
  hole.lineTo(0.96, 0.08)
  hole.lineTo(0.96, 1.15)
  hole.quadraticCurveTo(0.88, 1.68, 0, 1.88)
  hole.quadraticCurveTo(-0.88, 1.68, -0.96, 1.15)
  hole.closePath()
  outer.holes.push(hole)

  const geo = new ExtrudeGeometry(outer, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 1,
    curveSegments: 7,
  })
  geo.translate(0, 0, -0.36)
  return geo
}

/** Creates a carved Victorian S-scroll wooden corbel bracket (replaces boxy mantel & beam blocks). */
export function createScrollCorbelGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(0, 0.42)
  s.lineTo(0.32, 0.42)
  s.bezierCurveTo(0.34, 0.28, 0.16, 0.24, 0.18, 0.12)
  s.quadraticCurveTo(0.18, 0.02, 0.06, 0)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.translate(0, -0.21, -0.08)
  return geo
}

/** Creates a fluted, sculpted Victorian gothic altar column for the Celestial Blessing Shrine. */
export function createShrinePedestalGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.44, 0.0],
      [0.42, 0.1],
      [0.32, 0.18],
      [0.23, 0.34],
      [0.2, 0.56],
      [0.24, 0.76],
      [0.36, 0.9],
      [0.4, 0.96],
    ],
    {
      curveSteps: 10,
      radialSegments: 16,
      pleatCount: 8,
      pleatAmp: 0.065,
      pleatStartY: 0.22,
      pleatEndY: 0.84,
    },
  )
}

/** Creates a scalloped gothic celestial chalice bowl for the top of the Blessing Shrine. */
export function createShrineChaliceGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.22, 0.02],
      [0.36, 0.1],
      [0.44, 0.2],
      [0.4, 0.23],
      [0.28, 0.12],
      [0.0, 0.09],
    ],
    {
      curveSteps: 8,
      radialSegments: 16,
      pleatCount: 8,
      pleatAmp: 0.055,
      pleatStartY: 0.25,
      pleatEndY: 0.98,
    },
  )
}

/** Creates a pleated, pinched velvet window curtain drape (replaces raw solid cylinder curtains). */
export function createDrapedCurtainGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.24, 0.0],
      [0.23, 0.45],
      [0.14, 0.95],
      [0.22, 1.55],
      [0.21, 2.3],
    ],
    {
      curveSteps: 8,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.12,
      pleatStartY: 0.04,
      pleatEndY: 0.96,
    },
  )
}

/** Creates an ornate turned Victorian newel post (replaces blocky entryway cubes). */
export function createTurnedNewelGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.22, 0.0],
      [0.22, 0.22],
      [0.17, 0.3],
      [0.19, 0.56],
      [0.14, 0.82],
      [0.18, 0.98],
      [0.14, 1.08],
      [0.21, 1.2],
      [0.22, 1.28],
    ],
    { curveSteps: 10, radialSegments: 12 },
  )
}

/** Creates a turned cast-iron Victorian courtyard streetlamp post (~360 tris). */
export function createVictorianLampPostGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.24, 0.0],
      [0.23, 0.12],
      [0.18, 0.24],
      [0.14, 0.48],
      [0.16, 0.56],
      [0.095, 0.68],
      [0.068, 2.25],
      [0.12, 2.38],
      [0.075, 2.48],
      [0.14, 2.62],
    ],
    {
      curveSteps: 10,
      radialSegments: 12,
      pleatCount: 8,
      pleatAmp: 0.045,
      pleatStartY: 0.25,
      pleatEndY: 0.82,
    },
  )
}
