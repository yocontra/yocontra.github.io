import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Shape,
  SphereGeometry,
} from 'three'
import { extrudeCentered, latheFromFlat, tubeFromFlat } from './geomHelpers.ts'

export interface DisplacedSphereOptions {
  radius: number
  detail: number
  freqA: number
  freqB: number
  amp: number
  squashY?: number
}

/** Creates an organic multi-lobed bush / canopy cluster (~320 tris, smooth normals). */
export function createOrganicDisplacedSphere({
  radius,
  detail,
  freqA,
  freqB,
  amp,
  squashY = 1.0,
}: DisplacedSphereOptions): BufferGeometry {
  const geom = new IcosahedronGeometry(radius, detail)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const len = Math.max(0.0001, Math.hypot(x, y, z))
    const nx = x / len
    const ny = y / len
    const nz = z / len
    const n1 = Math.sin(nx * freqA + ny * 2.1) * Math.cos(nz * freqA - nx * 1.7)
    const n2 = Math.sin(ny * freqB + nz * 3.1) * Math.cos(nx * freqB + ny * 2.3)
    const scale = 1 + (n1 * 0.65 + n2 * 0.35) * amp
    pos.setXYZ(i, x * scale, y * scale * squashY, z * scale)
  }
  geom.computeVertexNormals()
  return geom
}

function createPumpkinGeom(): BufferGeometry {
  const geom = new SphereGeometry(0.26, 20, 14)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const rib = 1 + Math.abs(Math.sin(Math.atan2(z, x) * 5)) * 0.14
    pos.setXYZ(i, x * rib * 1.12, y * 0.84, z * rib * 1.12)
  }
  geom.computeVertexNormals()
  return geom
}

function createGrassClumpGeom(): BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  const blades = 5
  const segs = 4
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + (b % 2) * 0.28
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const h = 0.28 + (b % 3) * 0.08
    const arch = 0.14 + (b % 2) * 0.07
    const baseOffset = positions.length / 3
    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const w = (1 - u * 0.92) * 0.042
      const r = 0.045 + u * u * arch
      const y = u * h - u * u * u * 0.05
      const cx = ca * r
      const cz = sa * r
      positions.push(cx + sa * w, y, cz - ca * w, cx - sa * w, y, cz + ca * w)
    }
    for (let s = 0; s < segs; s++) {
      const i0 = baseOffset + s * 2
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2)
      indices.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3)
    }
  }
  const geom = new BufferGeometry()
  geom.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

function buildLanternAndWildlifeProps() {
  const pumpkinGeom = createPumpkinGeom()
  const pumpkinStemGeom = tubeFromFlat(
    [0, 0.16, 0, 0.02, 0.26, 0.02, 0.07, 0.32, 0.06, 0.11, 0.29, 0.09],
    10,
    0.032,
    6,
  )
  const urnGeom = latheFromFlat(
    [0, 0, 0.14, 0, 0.08, 0.1, 0.18, 0.22, 0.16, 0.34, 0.1, 0.4, 0.15, 0.46, 0, 0.44],
    16,
  )
  const victorianLanternGeom = latheFromFlat(
    [
      0, -0.2, 0.08, -0.18, 0.14, -0.12, 0.11, -0.09, 0.17, 0.02, 0.18, 0.1, 0.13, 0.15, 0.22, 0.18,
      0.14, 0.25, 0.06, 0.31, 0.08, 0.35, 0, 0.39,
    ],
    16,
  )

  const flameGeom = latheFromFlat(
    [0, 0, 0.13, 0.04, 0.18, 0.13, 0.15, 0.24, 0.09, 0.35, 0.04, 0.46, 0, 0.54],
    14,
  )
  const fp = flameGeom.attributes.position
  for (let i = 0; i < fp.count; i++) {
    const y = fp.getY(i)
    fp.setXYZ(
      i,
      fp.getX(i) + Math.sin(y * 8) * 0.025,
      y,
      fp.getZ(i) + Math.cos(y * 7) * 0.02 + y * 0.014,
    )
  }
  flameGeom.computeVertexNormals()

  const batWingShape = new Shape()
  batWingShape.moveTo(0, 0.05)
  batWingShape.quadraticCurveTo(0.18, 0.14, 0.38, 0.1)
  batWingShape.quadraticCurveTo(0.46, 0.04, 0.44, -0.08)
  batWingShape.quadraticCurveTo(0.35, -0.02, 0.28, -0.11)
  batWingShape.quadraticCurveTo(0.2, -0.03, 0.13, -0.1)
  batWingShape.quadraticCurveTo(0.06, -0.04, 0, -0.07)
  batWingShape.closePath()
  const batWingGeom = new ExtrudeGeometry(batWingShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 6,
  })

  const ravenBodyGeom = latheFromFlat(
    [0, -0.22, 0.07, -0.17, 0.12, -0.06, 0.13, 0.06, 0.11, 0.16, 0.06, 0.22, 0, 0.25],
    14,
  )
  const catBodyGeom = latheFromFlat(
    [0, 0, 0.11, 0.01, 0.12, 0.08, 0.095, 0.17, 0.085, 0.24, 0.055, 0.28, 0, 0.29],
    14,
  )
  const catTailGeom = tubeFromFlat(
    [0, 0.05, -0.08, 0, 0.14, -0.17, 0.03, 0.26, -0.18, 0.05, 0.34, -0.12],
    14,
    0.022,
    8,
  )

  return {
    pumpkinGeom,
    pumpkinStemGeom,
    urnGeom,
    victorianLanternGeom,
    flameGeom,
    batWingGeom,
    ravenBodyGeom,
    catBodyGeom,
    catTailGeom,
  }
}

function buildBotanicalAndYardProps() {
  const rockerShape = new Shape()
  rockerShape.moveTo(-0.34, 0.1)
  rockerShape.quadraticCurveTo(0, -0.04, 0.34, 0.1)
  rockerShape.lineTo(0.32, 0.15)
  rockerShape.quadraticCurveTo(0, 0.02, -0.32, 0.15)
  rockerShape.closePath()
  const rockerRunnerGeom = extrudeCentered(rockerShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 10,
  })

  const mushroomGeom = latheFromFlat(
    [
      0, 0, 0.055, 0.01, 0.042, 0.09, 0.034, 0.17, 0.045, 0.21, 0.135, 0.2, 0.145, 0.22, 0.125,
      0.27, 0.085, 0.31, 0.038, 0.33, 0, 0.335,
    ],
    14,
  )
  const flowerBloomGeom = latheFromFlat(
    [0, 0, 0.03, 0.01, 0.075, 0.045, 0.105, 0.085, 0.085, 0.095, 0.04, 0.05, 0, 0.035],
    18,
  )
  const flp = flowerBloomGeom.attributes.position
  for (let i = 0; i < flp.count; i++) {
    const x = flp.getX(i)
    const z = flp.getZ(i)
    const ang = Math.atan2(z, x)
    const petal = 1 + Math.abs(Math.sin(ang * 3)) * 0.38
    flp.setXYZ(
      i,
      x * petal,
      flp.getY(i) + Math.hypot(x, z) * Math.abs(Math.sin(ang * 3)) * 0.28,
      z * petal,
    )
  }
  flowerBloomGeom.computeVertexNormals()

  return {
    rockerRunnerGeom,
    mushroomGeom,
    grassClumpGeom: createGrassClumpGeom(),
    flowerBloomGeom,
    foliageClusterGeom: createOrganicDisplacedSphere({
      radius: 0.74,
      detail: 2,
      freqA: 4.2,
      freqB: 7.1,
      amp: 0.16,
      squashY: 0.86,
    }),
    boulderGeom: createOrganicDisplacedSphere({
      radius: 0.84,
      detail: 2,
      freqA: 3.1,
      freqB: 5.4,
      amp: 0.22,
      squashY: 0.72,
    }),
  }
}

function buildBenchCoachAndArchProps() {
  const benchShape = new Shape()
  benchShape.moveTo(-0.24, 0)
  benchShape.lineTo(-0.16, 0)
  benchShape.quadraticCurveTo(-0.18, 0.26, -0.14, 0.42)
  benchShape.lineTo(0.18, 0.42)
  benchShape.quadraticCurveTo(0.24, 0.26, 0.2, 0)
  benchShape.lineTo(0.28, 0)
  benchShape.quadraticCurveTo(0.32, 0.34, 0.26, 0.56)
  benchShape.quadraticCurveTo(0.22, 0.64, 0.12, 0.62)
  benchShape.lineTo(-0.14, 0.56)
  benchShape.lineTo(-0.2, 0.88)
  benchShape.lineTo(-0.28, 0.86)
  benchShape.lineTo(-0.22, 0.44)
  benchShape.closePath()
  const benchSideGeom = extrudeCentered(benchShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8,
  })

  const coachShape = new Shape()
  coachShape.moveTo(-0.92, 0)
  coachShape.lineTo(0.92, 0)
  coachShape.quadraticCurveTo(1.12, 0.45, 1.08, 1.28)
  coachShape.quadraticCurveTo(0.55, 1.56, 0, 1.58)
  coachShape.quadraticCurveTo(-0.55, 1.56, -1.08, 1.28)
  coachShape.quadraticCurveTo(-1.12, 0.45, -0.92, 0)
  coachShape.closePath()
  const carriageCabinGeom = extrudeCentered(coachShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  })

  const archShape = new Shape()
  archShape.moveTo(-1.75, 0)
  archShape.lineTo(-1.15, 0)
  archShape.lineTo(-1.15, 1.75)
  archShape.quadraticCurveTo(-1.05, 2.65, 0, 3.05)
  archShape.quadraticCurveTo(1.05, 2.65, 1.15, 1.75)
  archShape.lineTo(1.15, 0)
  archShape.lineTo(1.75, 0)
  archShape.lineTo(1.75, 2.1)
  archShape.quadraticCurveTo(1.3, 3.25, 0, 3.65)
  archShape.quadraticCurveTo(-1.3, 3.25, -1.75, 2.1)
  archShape.closePath()
  const gothicArchGeom = new ExtrudeGeometry(archShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 10,
  })
  gothicArchGeom.translate(0, 0, -0.28)

  const oakBucketGeom = latheFromFlat(
    [
      0, 0, 0.14, 0, 0.155, 0.06, 0.17, 0.08, 0.165, 0.1, 0.185, 0.22, 0.2, 0.24, 0.195, 0.27, 0.2,
      0.3, 0.17, 0.3, 0.14, 0.05, 0, 0.04,
    ],
    16,
  )

  return { benchSideGeom, carriageCabinGeom, gothicArchGeom, oakBucketGeom }
}

function buildGravePondAndHatProps() {
  const graveShape = new Shape()
  graveShape.moveTo(-0.38, 0)
  graveShape.lineTo(0.38, 0)
  graveShape.lineTo(0.38, 0.72)
  graveShape.quadraticCurveTo(0.34, 1.04, 0, 1.2)
  graveShape.quadraticCurveTo(-0.34, 1.04, -0.38, 0.72)
  graveShape.closePath()
  const archGraveGeom = new ExtrudeGeometry(graveShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 10,
  })
  archGraveGeom.translate(0, 0, -0.09)

  const crossShape = new Shape()
  crossShape.moveTo(-0.14, 0)
  crossShape.lineTo(0.14, 0)
  crossShape.lineTo(0.12, 0.72)
  crossShape.lineTo(0.38, 0.72)
  crossShape.lineTo(0.38, 0.94)
  crossShape.lineTo(0.12, 0.94)
  crossShape.lineTo(0.11, 1.24)
  crossShape.lineTo(-0.11, 1.24)
  crossShape.lineTo(-0.12, 0.94)
  crossShape.lineTo(-0.38, 0.94)
  crossShape.lineTo(-0.38, 0.72)
  crossShape.lineTo(-0.12, 0.72)
  crossShape.closePath()
  const celticCrossGeom = new ExtrudeGeometry(crossShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  celticCrossGeom.translate(0, 0, -0.075)

  const lilyPadGeom = latheFromFlat(
    [0, 0, 0.09, 0.004, 0.18, 0.008, 0.24, 0.018, 0.27, 0.032, 0.25, 0.034],
    20,
    0.22,
    Math.PI * 1.88,
  )

  const mothShape = new Shape()
  mothShape.moveTo(0, 0.03)
  mothShape.quadraticCurveTo(0.05, 0.07, 0.09, 0.04)
  mothShape.quadraticCurveTo(0.08, -0.01, 0.04, -0.02)
  mothShape.quadraticCurveTo(0.06, -0.06, 0.02, -0.07)
  mothShape.lineTo(0, -0.03)
  mothShape.lineTo(-0.02, -0.07)
  mothShape.quadraticCurveTo(-0.06, -0.06, -0.04, -0.02)
  mothShape.quadraticCurveTo(-0.08, -0.01, -0.09, 0.04)
  mothShape.quadraticCurveTo(-0.05, 0.07, 0, 0.03)
  const mothGeom = extrudeCentered(mothShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
    curveSegments: 5,
  })

  const witchHatGeom = latheFromFlat(
    [0.46, 0.02, 0.36, 0, 0.25, 0.05, 0.22, 0.22, 0.14, 0.42, 0.06, 0.56, 0, 0.64],
    16,
  )
  const hp = witchHatGeom.attributes.position
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i)
    const y = hp.getY(i)
    const z = hp.getZ(i)
    hp.setXYZ(
      i,
      x + y * y * 0.38,
      y + Math.sin(Math.atan2(z, x) * 2) * 0.035 * Math.max(0, 1 - y * 3),
      z,
    )
  }
  witchHatGeom.computeVertexNormals()

  return { archGraveGeom, celticCrossGeom, lilyPadGeom, mothGeom, witchHatGeom }
}

export interface PropGeometries {
  pumpkinGeom: BufferGeometry
  pumpkinStemGeom: BufferGeometry
  urnGeom: BufferGeometry
  victorianLanternGeom: BufferGeometry
  flameGeom: BufferGeometry
  batWingGeom: BufferGeometry
  ravenBodyGeom: BufferGeometry
  catBodyGeom: BufferGeometry
  catTailGeom: BufferGeometry
  rockerRunnerGeom: BufferGeometry
  mushroomGeom: BufferGeometry
  grassClumpGeom: BufferGeometry
  flowerBloomGeom: BufferGeometry
  foliageClusterGeom: BufferGeometry
  boulderGeom: BufferGeometry
  benchSideGeom: BufferGeometry
  carriageCabinGeom: BufferGeometry
  gothicArchGeom: BufferGeometry
  oakBucketGeom: BufferGeometry
  archGraveGeom: BufferGeometry
  celticCrossGeom: BufferGeometry
  lilyPadGeom: BufferGeometry
  mothGeom: BufferGeometry
  witchHatGeom: BufferGeometry
}

export function createPropGeometries(): PropGeometries {
  return {
    ...buildLanternAndWildlifeProps(),
    ...buildBotanicalAndYardProps(),
    ...buildBenchCoachAndArchProps(),
    ...buildGravePondAndHatProps(),
  }
}
