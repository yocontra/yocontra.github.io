import {
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  type ExtrudeGeometryOptions,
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

function applyLathePleatsAndScallops(geo: BufferGeometry, opts: SculptedLatheOptions): void {
  const {
    pleatCount = 0,
    pleatAmp = 0,
    pleatStartY = 0,
    pleatEndY = 1,
    scallopAmp = 0,
    scallopCount = 7,
  } = opts
  const pos = geo.attributes.position
  let [minY, maxY] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  const [span, pleatRange] = [Math.max(0.001, maxY - minY), Math.max(0.01, pleatEndY - pleatStartY)]
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const [r, angle, normY] = [Math.hypot(x, z), Math.atan2(z, x), (y - minY) / span]
    let [nx, ny, nz] = [x, y, z]
    if (pleatAmp > 0 && r > 0.01) {
      const inBand = normY >= pleatStartY && normY <= pleatEndY
      const mask = inBand ? Math.sin(((normY - pleatStartY) / pleatRange) * Math.PI) : 0
      const scale = 1 + Math.sin(angle * pleatCount) * pleatAmp * mask * (1 - normY * 0.55)
      nx *= scale
      nz *= scale
    }
    if (scallopAmp > 0 && normY < 0.35) {
      ny += Math.sin(angle * scallopCount) * scallopAmp * (1 - normY / 0.35) ** 1.6
    }
    pos.setXYZ(i, nx, ny, nz)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
}

export function createSculptedLathe(
  controlPoints: readonly [number, number][] | readonly number[],
  options: SculptedLatheOptions = {},
): BufferGeometry {
  const { curveSteps = 8, radialSegments = 12, phiStart = 0, phiLength = Math.PI * 2 } = options
  const curve = new SplineCurve(chunkPts(controlPoints, 2).map(([r, y]) => new Vector2(r, y)))
  const geo = new LatheGeometry(curve.getPoints(curveSteps), radialSegments, phiStart, phiLength)
  if ((options.pleatAmp ?? 0) > 0 || (options.scallopAmp ?? 0) > 0) {
    applyLathePleatsAndScallops(geo, options)
  }
  return geo
}

export interface TaperedTubeOptions {
  readonly points: readonly [number, number, number][] | readonly number[]
  readonly radiusStart: number
  readonly radiusEnd: number
  readonly tubularSegments?: number
  readonly radialSegments?: number
  readonly radii?: readonly number[] | undefined
  readonly clampBaseY?: boolean | undefined
  readonly mirrorX?: boolean | undefined
}

function chunkPts(pts: readonly (readonly number[])[] | readonly number[], n: number): number[][] {
  if (typeof pts[0] !== 'number') {
    return (pts as readonly (readonly number[])[]).map((p) => [...p])
  }
  const nums = pts as readonly number[]
  const out: number[][] = []
  for (let i = 0; i < nums.length; i += n) {
    out.push(nums.slice(i, i + n))
  }
  return out
}

/** Creates a smoothly tapered TubeGeometry along a 3D CatmullRom spline. */
export function createTaperedTube(opts: TaperedTubeOptions): BufferGeometry {
  const {
    points,
    radiusStart,
    radiusEnd,
    tubularSegments = 9,
    radialSegments = 6,
    radii,
    clampBaseY,
    mirrorX,
  } = opts
  const curve = new CatmullRomCurve3(
    chunkPts(points, 3).map(([x, y, z]) => new Vector3(mirrorX ? -x : x, y, z)),
  )
  const geo = new TubeGeometry(curve, tubularSegments, 1, radialSegments, false)
  const pos = geo.attributes.position
  const ringStride = radialSegments + 1

  for (let tIdx = 0; tIdx <= tubularSegments; tIdx++) {
    const u = tIdx / tubularSegments
    const center = curve.getPointAt(u)
    let radius = MathUtils.lerp(radiusStart, radiusEnd, u)
    if (radii && radii.length >= 2) {
      const scaled = u * (radii.length - 1)
      const lo = Math.min(radii.length - 2, Math.floor(scaled))
      const f = scaled - lo
      radius = MathUtils.lerp(radii[lo], radii[lo + 1], f * f * (3 - 2 * f))
    }
    for (let rIdx = 0; rIdx < ringStride; rIdx++) {
      const i = tIdx * ringStride + rIdx
      if (i >= pos.count) {
        continue
      }
      const ny = clampBaseY && tIdx === 0 ? 0 : center.y + (pos.getY(i) - center.y) * radius
      pos.setXYZ(
        i,
        center.x + (pos.getX(i) - center.x) * radius,
        ny,
        center.z + (pos.getZ(i) - center.z) * radius,
      )
    }
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Builds a Shape, extrudes it, optionally centers or translates it. */
export function extrudeShape(
  build: (s: Shape) => void,
  opts: ExtrudeGeometryOptions,
  shift?: 'center' | readonly [number, number, number],
): BufferGeometry {
  const s = new Shape()
  build(s)
  s.closePath()
  const geo = new ExtrudeGeometry(s, opts)
  if (shift === 'center') {
    geo.center()
  } else if (shift) {
    geo.translate(shift[0], shift[1], shift[2])
  }
  return geo
}

/** Applies a per-vertex deformation and recomputes normals. */
export function deformGeo(
  geo: BufferGeometry,
  fn: (x: number, y: number, z: number) => readonly [number, number, number],
): BufferGeometry {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, ...fn(pos.getX(i), pos.getY(i), pos.getZ(i)))
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a sculpted organic teardrop flame silhouette with slight spiral twist. */
export function createSculptedFlameGeometry(radius = 0.16, height = 0.42): BufferGeometry {
  const pts = [
    0,
    0,
    radius * 0.72,
    height * 0.1,
    radius,
    height * 0.3,
    radius * 0.78,
    height * 0.56,
    radius * 0.38,
    height * 0.8,
    0,
    height,
  ]
  return deformGeo(createSculptedLathe(pts, { curveSteps: 6, radialSegments: 8 }), (x, y, z) => {
    const u = y / Math.max(0.01, height)
    return [
      x + Math.sin(u * Math.PI * 1.4) * radius * 0.25 * u,
      y,
      z + Math.cos(u * Math.PI) * radius * 0.12 * u,
    ]
  })
}

export const bevel = (
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  curveSegments = 6,
): ExtrudeGeometryOptions => ({
  depth,
  bevelEnabled: true,
  bevelThickness,
  bevelSize,
  bevelSegments: 1,
  curveSegments,
})

export const pleatLathe = (
  pts: readonly number[],
  curveSteps: number,
  radialSegments: number,
  [pleatCount, pleatAmp, pleatStartY, pleatEndY]: readonly [number, number, number, number],
) =>
  createSculptedLathe(pts, {
    curveSteps,
    radialSegments,
    pleatCount,
    pleatAmp,
    pleatStartY,
    pleatEndY,
  })

export function qCurves(s: Shape, pts: readonly number[]): void {
  for (let i = 0; i < pts.length; i += 4) {
    s.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3])
  }
}

const PUMPKIN_PTS = [
  0, -0.78, 0.42, -0.82, 0.86, -0.64, 1.08, -0.18, 1.06, 0.28, 0.8, 0.66, 0.34, 0.8, 0, 0.68,
]
/** Creates a 9-ribbed sculpted Victorian pumpkin body (~320 tris, replaces smooth spheres). */
export const createRibbedPumpkinGeometry = (): BufferGeometry =>
  pleatLathe(PUMPKIN_PTS, 8, 22, [9, 0.088, 0.06, 0.94])

const BAT_QUADS = [
  0.52, 0.44, 0.98, 0.14, 0.76, -0.02, 0.64, -0.16, 0.46, -0.02, 0.32, -0.22, 0.16, -0.1, 0, -0.28,
  -0.16, -0.1, -0.32, -0.22, -0.46, -0.02, -0.64, -0.16, -0.76, -0.02, -0.98, 0.14, -0.52, 0.44,
  -0.14, 0.2,
]

/** Creates a sculpted swept-wing night-bat silhouette (~160 tris, replaces 8-tri octahedra). */
export const createBatSilhouetteGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(0, 0.22)
      s.lineTo(0.08, 0.34)
      s.lineTo(0.14, 0.2)
      qCurves(s, BAT_QUADS)
      s.lineTo(-0.08, 0.34)
    },
    bevel(0.04, 0.014, 0.012, 5),
    'center',
  )

const MOTH_QUADS = [
  0.155, -0.015, 0.09, -0.028, 0.12, -0.075, 0.075, -0.105, 0.035, -0.08, 0, -0.042,
]
const QUILL_QUADS = [
  0.058, 0.14, 0.048, 0.22, 0.03, 0.28, 0, 0.31, -0.028, 0.27, -0.042, 0.2, -0.046, 0.13, -0.01,
  0.07,
]

/** Creates a single sculpted scalloped Luna-Moth wing (mirror on X for pair, ~96 tris per wing). */
export const createMothWingGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(0, 0.01)
      s.bezierCurveTo(0.05, 0.085, 0.13, 0.095, 0.17, 0.04)
      qCurves(s, MOTH_QUADS)
    },
    { depth: 0.004, bevelEnabled: false, curveSegments: 6 },
    [0, 0, -0.002],
  )

const LEAF_PTS = [
  0, -0.82, 0.16, -0.42, 0.68, -0.52, 0.42, -0.1, 0.92, 0.14, 0.44, 0.3, 0.56, 0.68, 0.18, 0.56, 0,
  0.96, -0.18, 0.56, -0.56, 0.68, -0.44, 0.3, -0.92, 0.14, -0.42, -0.1, -0.68, -0.52, -0.16, -0.42,
]

/** Creates a lobed autumn maple/oak leaf geometry (~120 tris, replaces 5-sided pentagons). */
export const createMapleLeafGeometry = (): BufferGeometry =>
  extrudeShape(
    (s) => {
      s.moveTo(LEAF_PTS[0], LEAF_PTS[1])
      for (let i = 2; i < LEAF_PTS.length; i += 2) {
        s.lineTo(LEAF_PTS[i], LEAF_PTS[i + 1])
      }
    },
    { depth: 0.04, bevelEnabled: false, curveSegments: 2 },
    'center',
  )

const ROSE_PTS = [
  0, 0, 0.024, 0.012, 0.046, 0.038, 0.052, 0.068, 0.038, 0.088, 0.018, 0.074, 0, 0.062,
]
const CANDLE_PTS = [0, 0, 0.064, 0, 0.062, 0.26, 0.069, 0.33, 0.056, 0.38, 0.032, 0.365, 0, 0.36]
const CAGE_PTS = [0, -0.11, 0.045, -0.09, 0.095, -0.02, 0.082, 0.06, 0.042, 0.095, 0, 0.115]

/** Creates a sculpted fluted Victorian rosebud blossom (~180 tris, replaces dodecahedron). */
export const createRosebudGeometry = (): BufferGeometry =>
  pleatLathe(ROSE_PTS, 6, 14, [5, 0.16, 0.2, 0.95])

/** Creates a curved feathered Victorian writing quill plume (~130 tris). */
export function createQuillFeatherGeometry(): BufferGeometry {
  const geo = extrudeShape(
    (s) => {
      s.moveTo(0, 0)
      s.lineTo(0.01, 0.07)
      qCurves(s, QUILL_QUADS)
    },
    { depth: 0.008, bevelEnabled: false, curveSegments: 6 },
  )
  return deformGeo(geo, (x, y, z) => [x, y, z - Math.max(0, y / 0.31) ** 2 * 0.065])
}

/** Creates a melted-wax drip taper candle pillar (~180 tris, replaces raw cylinders). */
export const createDripCandleGeometry = (): BufferGeometry =>
  pleatLathe(CANDLE_PTS, 6, 12, [5, 0.08, 0.52, 0.92])

/** Creates a sculpted fluted Victorian mini-lantern for the wall garland (~140 tris). */
export const createMiniLanternCageGeometry = (): BufferGeometry =>
  pleatLathe(CAGE_PTS, 5, 10, [5, 0.09, 0.15, 0.85])
