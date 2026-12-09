import {
  type BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  type InterleavedBufferAttribute,
  LatheGeometry,
  MathUtils,
  Shape,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'

export interface SculptedLatheOptions {
  curveSteps?: number
  radialSegments?: number
  pleatCount?: number
  pleatAmp?: number
  pleatStartY?: number
  pleatEndY?: number
  scallopAmp?: number
  scallopCount?: number
  phiStart?: number
  phiLength?: number
}

function getYBounds(pos: BufferAttribute | InterleavedBufferAttribute): {
  minY: number
  span: number
} {
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y < minY) {
      minY = y
    }
    if (y > maxY) {
      maxY = y
    }
  }
  return { minY, span: Math.max(0.001, maxY - minY) }
}

function applyLathePleatsAndScallops(
  geo: BufferGeometry,
  options: Required<
    Pick<
      SculptedLatheOptions,
      'pleatCount' | 'pleatAmp' | 'pleatStartY' | 'pleatEndY' | 'scallopAmp' | 'scallopCount'
    >
  >,
): void {
  const pos = geo.attributes.position
  const { minY, span } = getYBounds(pos)
  const pleatRange = Math.max(0.01, options.pleatEndY - options.pleatStartY)

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const angle = Math.atan2(z, x)
    const normY = (y - minY) / span

    let nx = x
    let ny = y
    let nz = z

    if (options.pleatAmp > 0 && r > 0.01) {
      const inRange = normY >= options.pleatStartY && normY <= options.pleatEndY
      const mask = inRange ? Math.sin(((normY - options.pleatStartY) / pleatRange) * Math.PI) : 0
      const hemWeight = 1 - normY * 0.55
      const scale = 1 + Math.sin(angle * options.pleatCount) * options.pleatAmp * mask * hemWeight
      nx = x * scale
      nz = z * scale
    }

    if (options.scallopAmp > 0 && normY < 0.35) {
      const edgeMask = (1 - normY / 0.35) ** 1.6
      ny += Math.sin(angle * options.scallopCount) * options.scallopAmp * edgeMask
    }

    pos.setXYZ(i, nx, ny, nz)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
}

/**
 * Creates a smooth LatheGeometry from [radius, y] control points using a SplineCurve,
 * with optional sinusoidal radial cloth pleats and wavy scalloped bottom hem.
 */
export function createSculptedLathe(
  controlPoints: readonly [number, number][],
  options: SculptedLatheOptions = {},
): BufferGeometry {
  const {
    curveSteps = 8,
    radialSegments = 12,
    pleatCount = 0,
    pleatAmp = 0,
    pleatStartY = 0,
    pleatEndY = 1,
    scallopAmp = 0,
    scallopCount = 7,
    phiStart = 0,
    phiLength = Math.PI * 2,
  } = options

  const splinePts = controlPoints.map(([r, y]) => new Vector2(r, y))
  const curve = new SplineCurve(splinePts)
  const sampled = curve.getPoints(curveSteps)
  const geo = new LatheGeometry(sampled, radialSegments, phiStart, phiLength)

  if (pleatAmp > 0 || scallopAmp > 0) {
    applyLathePleatsAndScallops(geo, {
      pleatCount,
      pleatAmp,
      pleatStartY,
      pleatEndY,
      scallopAmp,
      scallopCount,
    })
  }

  return geo
}

export interface TaperedTubeOptions {
  readonly points: readonly [number, number, number][]
  readonly radiusStart: number
  readonly radiusEnd: number
  readonly tubularSegments?: number
  readonly radialSegments?: number
}

/**
 * Creates a smoothly tapered TubeGeometry along a 3D CatmullRom spline (for ghost tails,
 * curved witch hat tips, hair locks, cabriole legs, scroll arms, and smoke ribbons).
 */
export function createTaperedTube({
  points,
  radiusStart,
  radiusEnd,
  tubularSegments = 9,
  radialSegments = 6,
}: TaperedTubeOptions): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)))
  const geo = new TubeGeometry(curve, tubularSegments, 1, radialSegments, false)
  const pos = geo.attributes.position
  const ringStride = radialSegments + 1

  for (let tIdx = 0; tIdx <= tubularSegments; tIdx++) {
    const u = tIdx / tubularSegments
    const center = curve.getPointAt(u)
    const radius = MathUtils.lerp(radiusStart, radiusEnd, u)
    for (let rIdx = 0; rIdx < ringStride; rIdx++) {
      const i = tIdx * ringStride + rIdx
      if (i >= pos.count) {
        continue
      }
      const vx = pos.getX(i) - center.x
      const vy = pos.getY(i) - center.y
      const vz = pos.getZ(i) - center.z
      pos.setXYZ(i, center.x + vx * radius, center.y + vy * radius, center.z + vz * radius)
    }
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a sculpted organic teardrop flame silhouette with slight spiral twist. */
export function createSculptedFlameGeometry(radius = 0.16, height = 0.42): BufferGeometry {
  const geo = createSculptedLathe(
    [
      [0.0, 0.0],
      [radius * 0.72, height * 0.1],
      [radius, height * 0.3],
      [radius * 0.78, height * 0.56],
      [radius * 0.38, height * 0.8],
      [0.0, height],
    ],
    { curveSteps: 6, radialSegments: 8 },
  )
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const u = y / Math.max(0.01, height)
    pos.setX(i, pos.getX(i) + Math.sin(u * Math.PI * 1.4) * radius * 0.25 * u)
    pos.setZ(i, pos.getZ(i) + Math.cos(u * Math.PI) * radius * 0.12 * u)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a 9-ribbed sculpted Victorian pumpkin body (~320 tris, replaces smooth spheres). */
export function createRibbedPumpkinGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, -0.78],
      [0.42, -0.82],
      [0.86, -0.64],
      [1.08, -0.18],
      [1.06, 0.28],
      [0.8, 0.66],
      [0.34, 0.8],
      [0.0, 0.68],
    ],
    {
      curveSteps: 8,
      radialSegments: 22,
      pleatCount: 9,
      pleatAmp: 0.088,
      pleatStartY: 0.06,
      pleatEndY: 0.94,
    },
  )
}

/** Creates a sculpted swept-wing night-bat silhouette (~160 tris, replaces 8-tri octahedra). */
export function createBatSilhouetteGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0.22)
  s.lineTo(0.08, 0.34)
  s.lineTo(0.14, 0.2)
  s.quadraticCurveTo(0.52, 0.44, 0.98, 0.14)
  s.quadraticCurveTo(0.76, -0.02, 0.64, -0.16)
  s.quadraticCurveTo(0.46, -0.02, 0.32, -0.22)
  s.quadraticCurveTo(0.16, -0.1, 0, -0.28)
  s.quadraticCurveTo(-0.16, -0.1, -0.32, -0.22)
  s.quadraticCurveTo(-0.46, -0.02, -0.64, -0.16)
  s.quadraticCurveTo(-0.76, -0.02, -0.98, 0.14)
  s.quadraticCurveTo(-0.52, 0.44, -0.14, 0.2)
  s.lineTo(-0.08, 0.34)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 5,
  })
  geo.center()
  return geo
}

/** Creates a single sculpted scalloped Luna-Moth wing (mirror on X for pair, ~96 tris per wing). */
export function createMothWingGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0.01)
  s.bezierCurveTo(0.05, 0.085, 0.13, 0.095, 0.17, 0.04)
  s.quadraticCurveTo(0.155, -0.015, 0.09, -0.028)
  s.quadraticCurveTo(0.12, -0.075, 0.075, -0.105)
  s.quadraticCurveTo(0.035, -0.08, 0, -0.042)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.004,
    bevelEnabled: false,
    curveSegments: 6,
  })
  geo.translate(0, 0, -0.002)
  return geo
}

/** Creates a lobed autumn maple/oak leaf geometry (~120 tris, replaces 5-sided pentagons). */
export function createMapleLeafGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, -0.82)
  s.lineTo(0.16, -0.42)
  s.lineTo(0.68, -0.52)
  s.lineTo(0.42, -0.1)
  s.lineTo(0.92, 0.14)
  s.lineTo(0.44, 0.3)
  s.lineTo(0.56, 0.68)
  s.lineTo(0.18, 0.56)
  s.lineTo(0, 0.96)
  s.lineTo(-0.18, 0.56)
  s.lineTo(-0.56, 0.68)
  s.lineTo(-0.44, 0.3)
  s.lineTo(-0.92, 0.14)
  s.lineTo(-0.42, -0.1)
  s.lineTo(-0.68, -0.52)
  s.lineTo(-0.16, -0.42)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 2,
  })
  geo.center()
  return geo
}

/** Creates a sculpted fluted Victorian rosebud blossom (~180 tris, replaces dodecahedron). */
export function createRosebudGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.024, 0.012],
      [0.046, 0.038],
      [0.052, 0.068],
      [0.038, 0.088],
      [0.018, 0.074],
      [0.0, 0.062],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 5,
      pleatAmp: 0.16,
      pleatStartY: 0.2,
      pleatEndY: 0.95,
    },
  )
}

/** Creates a curved feathered Victorian writing quill plume (~130 tris). */
export function createQuillFeatherGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(0.01, 0.07)
  s.quadraticCurveTo(0.058, 0.14, 0.048, 0.22)
  s.quadraticCurveTo(0.03, 0.28, 0, 0.31)
  s.quadraticCurveTo(-0.028, 0.27, -0.042, 0.2)
  s.quadraticCurveTo(-0.046, 0.13, -0.01, 0.07)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: false,
    curveSegments: 6,
  })
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const u = Math.max(0, y / 0.31)
    pos.setZ(i, pos.getZ(i) - u * u * 0.065)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a melted-wax drip taper candle pillar (~180 tris, replaces raw cylinders). */
export function createDripCandleGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.064, 0.0],
      [0.062, 0.26],
      [0.069, 0.33],
      [0.056, 0.38],
      [0.032, 0.365],
      [0.0, 0.36],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      pleatCount: 5,
      pleatAmp: 0.08,
      pleatStartY: 0.52,
      pleatEndY: 0.92,
    },
  )
}

/** Creates a sculpted fluted Victorian mini-lantern for the wall garland (~140 tris). */
export function createMiniLanternCageGeometry(): BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, -0.11],
      [0.045, -0.09],
      [0.095, -0.02],
      [0.082, 0.06],
      [0.042, 0.095],
      [0.0, 0.115],
    ],
    {
      curveSteps: 5,
      radialSegments: 10,
      pleatCount: 5,
      pleatAmp: 0.09,
      pleatStartY: 0.15,
      pleatEndY: 0.85,
    },
  )
}
