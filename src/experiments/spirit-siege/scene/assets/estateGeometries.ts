import {
  BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three'
import { latheFromFlat, tubeFromFlat } from './geomHelpers.ts'

function buildMansardRoofGeom(): BufferGeometry {
  const segsY = 6
  const h = 1.38
  const baseHX = 2.28
  const baseHZ = 1.88
  const topHX = 1.38
  const topHZ = 1.02
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const sides: [number, number, number, number][] = [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ]

  for (const [sx0, sz0, sx1, sz1] of sides) {
    const baseVertex = positions.length / 3
    for (let iy = 0; iy <= segsY; iy++) {
      const u = iy / segsY
      const curve = u ** 0.78
      const hx = baseHX + (topHX - baseHX) * curve
      const hz = baseHZ + (topHZ - baseHZ) * curve
      const y = u * h
      positions.push(sx0 * hx, y, sz0 * hz, sx1 * hx, y, sz1 * hz)
      uvs.push(0, u * 1.4, 1.8, u * 1.4)
    }
    for (let iy = 0; iy < segsY; iy++) {
      const a = baseVertex + iy * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }

  const topStart = positions.length / 3
  positions.push(-topHX, h, topHZ, topHX, h, topHZ, topHX, h, -topHZ, -topHX, h, -topHZ)
  uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
  indices.push(topStart, topStart + 1, topStart + 2, topStart, topStart + 2, topStart + 3)

  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function buildVictorianHouseParts() {
  const victorianSpireGeom = latheFromFlat(
    [1.06, 0, 0.88, 0.16, 0.64, 0.48, 0.44, 0.92, 0.26, 1.42, 0.12, 1.88, 0.03, 2.22, 0, 2.34],
    8,
  )

  const hoodShape = new Shape()
  hoodShape.moveTo(-0.34, 0)
  hoodShape.lineTo(-0.26, 0)
  hoodShape.quadraticCurveTo(-0.22, 0.16, 0, 0.25)
  hoodShape.quadraticCurveTo(0.22, 0.16, 0.26, 0)
  hoodShape.lineTo(0.34, 0)
  hoodShape.quadraticCurveTo(0.28, 0.22, 0, 0.34)
  hoodShape.quadraticCurveTo(-0.28, 0.22, -0.34, 0)
  hoodShape.closePath()
  const gothicWindowHoodGeom = new ExtrudeGeometry(hoodShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  })
  gothicWindowHoodGeom.translate(0, 0, -0.05)

  const gableShape = new Shape()
  gableShape.moveTo(-0.76, 0)
  gableShape.lineTo(0.76, 0)
  gableShape.lineTo(0, 0.88)
  gableShape.closePath()
  const gablePedimentGeom = new ExtrudeGeometry(gableShape, { depth: 1.12, bevelEnabled: false })
  gablePedimentGeom.translate(0, 0, -0.56)

  const ivyVineGeom = tubeFromFlat(
    [
      0, 0.02, 0.04, 0.18, 0.65, 0.05, -0.14, 1.38, 0.04, 0.16, 2.18, 0.05, -0.08, 2.95, 0.04, 0.12,
      3.68, 0.03,
    ],
    26,
    0.034,
    6,
  )

  return {
    mansardRoofGeom: buildMansardRoofGeom(),
    victorianSpireGeom,
    gothicWindowHoodGeom,
    gablePedimentGeom,
    ivyVineGeom,
  }
}

function buildSpanishMossGeom(): BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const planes = 3
  const segsY = 6
  const segsX = 2
  const width = 0.68
  const height = 1.18

  for (let p = 0; p < planes; p++) {
    const ang = (p / planes) * Math.PI + p * 0.14
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const baseV = positions.length / 3
    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY
      const y = -v * height
      const billow = Math.sin(v * Math.PI * 1.6 + p * 1.4) * 0.065 * v
      const taper = 1.0 - v * 0.18
      for (let ix = 0; ix <= segsX; ix++) {
        const u = ix / segsX
        const lx = (u - 0.5) * width * taper
        const lz = Math.sin(u * Math.PI) * 0.06 + billow
        positions.push(lx * ca - lz * sa, y, lx * sa + lz * ca)
        uvs.push(u, 1 - v)
      }
    }
    for (let iy = 0; iy < segsY; iy++) {
      for (let ix = 0; ix < segsX; ix++) {
        const row0 = baseV + iy * (segsX + 1) + ix
        const row1 = row0 + (segsX + 1)
        indices.push(row0, row1, row0 + 1, row0 + 1, row1, row1 + 1)
      }
    }
  }

  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function buildEstateArchitectureParts() {
  const fountainBowlGeom = latheFromFlat(
    [
      0, 0, 0.18, 0, 0.24, 0.06, 0.44, 0.14, 0.58, 0.24, 0.64, 0.29, 0.59, 0.32, 0.52, 0.26, 0.34,
      0.17, 0, 0.15,
    ],
    24,
  )
  const bp = fountainBowlGeom.attributes.position
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i)
    const z = bp.getZ(i)
    if (Math.hypot(x, z) > 0.28) {
      const scallop = 1 + Math.sin(Math.atan2(z, x) * 12) * 0.045
      bp.setXYZ(i, x * scallop, bp.getY(i), z * scallop)
    }
  }
  fountainBowlGeom.computeVertexNormals()

  const fountainPedestalGeom = latheFromFlat(
    [0.38, 0, 0.34, 0.09, 0.25, 0.16, 0.2, 0.36, 0.24, 0.56, 0.17, 0.78, 0.26, 0.92, 0.22, 0.98],
    18,
  )
  const coachSpringGeom = tubeFromFlat(
    [0, 0, 0, 0, 0.18, 0.28, 0, 0.46, 0.34, 0, 0.64, 0.18, 0, 0.56, 0.02],
    18,
    0.036,
    7,
  )

  const ribShape = new Shape()
  ribShape.moveTo(-1.32, 0)
  ribShape.lineTo(-1.32, 0.34)
  ribShape.quadraticCurveTo(0, 0.56, 1.32, 0.34)
  ribShape.lineTo(1.32, 0)
  ribShape.lineTo(1.04, 0)
  ribShape.quadraticCurveTo(0, 0.38, -1.04, 0)
  ribShape.closePath()
  const bridgeArchRibGeom = new ExtrudeGeometry(ribShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 12,
  })
  bridgeArchRibGeom.translate(0, 0, -0.07)

  const cryptPedShape = new Shape()
  cryptPedShape.moveTo(-0.86, 0)
  cryptPedShape.lineTo(0.86, 0)
  cryptPedShape.lineTo(0, 0.72)
  cryptPedShape.closePath()
  const cryptPedimentGeom = new ExtrudeGeometry(cryptPedShape, {
    depth: 1.64,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  cryptPedimentGeom.translate(0, 0, -0.82)

  const wellWallGeom = latheFromFlat(
    [
      1.04, 0, 1, 0.16, 0.94, 0.5, 0.92, 0.84, 1.02, 0.88, 1.02, 0.96, 0.72, 0.96, 0.7, 0.86, 0.68,
      0.34,
    ],
    20,
  )

  const wellGableShape = new Shape()
  wellGableShape.moveTo(-0.94, 0)
  wellGableShape.lineTo(0.94, 0)
  wellGableShape.lineTo(0, 0.72)
  wellGableShape.closePath()
  const wellGableGeom = new ExtrudeGeometry(wellGableShape, { depth: 0.1, bevelEnabled: false })
  wellGableGeom.translate(0, 0, -0.05)

  return {
    fountainBowlGeom,
    fountainPedestalGeom,
    coachSpringGeom,
    bridgeArchRibGeom,
    cryptPedimentGeom,
    spanishMossGeom: buildSpanishMossGeom(),
    wellWallGeom,
    wellGableGeom,
  }
}

function makeTaperedBranch(
  flatPts: number[],
  startRadius: number,
  endRadius: number,
  tubularSegs = 14,
): BufferGeometry {
  const pts: Vector3[] = []
  for (let i = 0; i < flatPts.length; i += 3) {
    pts.push(new Vector3(flatPts[i], flatPts[i + 1], flatPts[i + 2]))
  }
  const curve = new CatmullRomCurve3(pts)
  const geom = new TubeGeometry(curve, tubularSegs, startRadius, 8, false)
  const pos = geom.attributes.position
  const radialCount = 9
  for (let s = 0; s <= tubularSegs; s++) {
    const u = s / tubularSegs
    const spine = curve.getPoint(u)
    const taper = 1 + (endRadius / startRadius - 1) * u
    for (let r = 0; r < radialCount; r++) {
      const idx = s * radialCount + r
      if (idx >= pos.count) {
        continue
      }
      pos.setXYZ(
        idx,
        spine.x + (pos.getX(idx) - spine.x) * taper,
        spine.y + (pos.getY(idx) - spine.y) * taper,
        spine.z + (pos.getZ(idx) - spine.z) * taper,
      )
    }
  }
  geom.computeVertexNormals()
  return geom
}

function buildTreeGeometries() {
  const treeTrunkGeom = latheFromFlat(
    [0.54, 0, 0.44, 0.18, 0.34, 0.48, 0.27, 0.92, 0.24, 1.48, 0.21, 2.02, 0.17, 2.48, 0.12, 2.75],
    20,
  )
  const tp = treeTrunkGeom.attributes.position
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i)
    const y = tp.getY(i)
    const z = tp.getZ(i)
    const ang = Math.atan2(z, x)
    const rootWeight = Math.max(0, 1 - y / 1.05) ** 1.75
    const flare =
      1 + Math.sin(ang * 5 + y * 1.1) * 0.075 + Math.sin(ang * 4 + y * 0.55) * 0.38 * rootWeight
    tp.setXYZ(i, x * flare + Math.sin(y * 1.15) * 0.095, y, z * flare + Math.cos(y * 0.9) * 0.055)
  }
  treeTrunkGeom.computeVertexNormals()

  const pineCrownGeom = latheFromFlat(
    [
      0, 0.14, 0.78, 0.08, 1.18, -0.06, 1.32, 0.04, 1.08, 0.28, 0.76, 0.64, 0.46, 1, 0.2, 1.34, 0,
      1.65,
    ],
    27,
  )
  const pp = pineCrownGeom.attributes.position
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i)
    const y = pp.getY(i)
    const z = pp.getZ(i)
    const ang = Math.atan2(z, x)
    const r = Math.hypot(x, z)
    const wave = Math.sin(ang * 9) * 0.16 + Math.cos(ang * 4) * 0.05
    const bough = 1 + wave * Math.min(1, r * 0.9)
    const droop = -Math.abs(Math.sin(ang * 4.5)) * 0.16 * Math.min(1, r)
    pp.setXYZ(i, x * bough, y + droop, z * bough)
  }
  pineCrownGeom.computeVertexNormals()

  return {
    treeTrunkGeom,
    pineCrownGeom,
    treeBranchLGeom: makeTaperedBranch(
      [0, 0, 0, -0.36, 0.34, 0.14, -0.84, 0.64, 0.22, -1.26, 0.92, 0.08],
      0.15,
      0.042,
    ),
    treeBranchRGeom: makeTaperedBranch(
      [0, 0, 0, 0.4, 0.28, -0.1, 0.88, 0.54, 0.14, 1.28, 0.78, 0.26],
      0.155,
      0.044,
    ),
    treeBranchBackGeom: makeTaperedBranch(
      [0, 0, 0, 0.14, 0.42, -0.34, -0.1, 0.88, -0.78, -0.24, 1.24, -1.08],
      0.135,
      0.036,
    ),
    treeBranchTwigGeom: makeTaperedBranch(
      [0, 0, 0, 0.22, 0.2, 0.16, 0.54, 0.32, 0.38, 0.76, 0.56, 0.44],
      0.075,
      0.018,
      10,
    ),
  }
}

export interface EstateGeometries {
  mansardRoofGeom: BufferGeometry
  victorianSpireGeom: BufferGeometry
  gothicWindowHoodGeom: BufferGeometry
  gablePedimentGeom: BufferGeometry
  ivyVineGeom: BufferGeometry
  fountainBowlGeom: BufferGeometry
  fountainPedestalGeom: BufferGeometry
  coachSpringGeom: BufferGeometry
  bridgeArchRibGeom: BufferGeometry
  cryptPedimentGeom: BufferGeometry
  spanishMossGeom: BufferGeometry
  wellWallGeom: BufferGeometry
  wellGableGeom: BufferGeometry
  treeTrunkGeom: BufferGeometry
  pineCrownGeom: BufferGeometry
  treeBranchLGeom: BufferGeometry
  treeBranchRGeom: BufferGeometry
  treeBranchBackGeom: BufferGeometry
  treeBranchTwigGeom: BufferGeometry
}

export function createEstateGeometries(): EstateGeometries {
  return {
    ...buildVictorianHouseParts(),
    ...buildEstateArchitectureParts(),
    ...buildTreeGeometries(),
  }
}
