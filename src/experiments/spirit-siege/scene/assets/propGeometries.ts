import {
  type BufferGeometry,
  CatmullRomCurve3,
  LatheGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import {
  buildIndexedGeom,
  createOrganicDisplacedSphere,
  deformLathe,
  deformVerts,
  extrudes,
  lathes,
  tubes,
} from './geomHelpers.ts'

function createGrassClumpGeom(): BufferGeometry {
  const [positions, indices]: [number[], number[]] = [[], []]
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2 + (b % 2) * 0.28
    const [ca, sa, h, arch, base] = [
      Math.cos(ang),
      Math.sin(ang),
      0.28 + (b % 3) * 0.08,
      0.14 + (b % 2) * 0.07,
      positions.length / 3,
    ]
    for (let s = 0; s <= 4; s++) {
      const u = s / 4
      const [w, r, y] = [(1 - u * 0.92) * 0.042, 0.045 + u * u * arch, u * h - u * u * u * 0.05]
      const [cx, cz] = [ca * r, sa * r]
      positions.push(cx + sa * w, y, cz - ca * w, cx - sa * w, y, cz + ca * w)
    }
    for (let s = 0; s < 4; s++) {
      const i0 = base + s * 2
      indices.push(
        i0,
        i0 + 1,
        i0 + 2,
        i0 + 1,
        i0 + 3,
        i0 + 2,
        i0,
        i0 + 2,
        i0 + 1,
        i0 + 1,
        i0 + 2,
        i0 + 3,
      )
    }
  }
  return buildIndexedGeom(positions, indices)
}

function createTowerProps() {
  const insPts: Vector2[] = [new Vector2(0, 0), new Vector2(0.24, 0)]
  for (let i = 0; i < 4; i++) {
    const y0 = 0.08 + i * 0.22
    insPts.push(
      new Vector2(0.16, y0),
      new Vector2(0.28, y0 + 0.07),
      new Vector2(0.28, y0 + 0.13),
      new Vector2(0.15, y0 + 0.19),
    )
  }
  insPts.push(new Vector2(0.18, 0.98), new Vector2(0, 1.0))
  const helixPts = Array.from({ length: 57 }, (_, i) => {
    const [u, rad] = [i / 56, 0.42 - (i / 56) * 0.12]
    const ang = u * Math.PI * 2 * 4.5
    return new Vector3(Math.cos(ang) * rad, 0.08 + u * 0.82, Math.sin(ang) * rad)
  })
  return {
    insulatorGeom: new LatheGeometry(insPts, 16),
    helixCoilGeom: new TubeGeometry(new CatmullRomCurve3(helixPts), 56, 0.042, 7, false),
  }
}

type PropLatheKey =
  | 'cannonBarrelGeom'
  | 'cauldronGeom'
  | 'churchBellGeom'
  | 'cupolaRoofGeom'
  | 'urnGeom'
  | 'victorianLanternGeom'
  | 'ravenBodyGeom'
  | 'catBodyGeom'
  | 'mushroomGeom'
  | 'oakBucketGeom'
  | 'lilyPadGeom'
type PropExtrudeKey =
  | 'carriageCheekGeom'
  | 'batWingGeom'
  | 'rockerRunnerGeom'
  | 'benchSideGeom'
  | 'carriageCabinGeom'
  | 'gothicArchGeom'
  | 'archGraveGeom'
  | 'celticCrossGeom'
  | 'mothGeom'

export type PropGeometries = ReturnType<typeof createPropGeometries>

export function createPropGeometries() {
  return {
    ...createTowerProps(),
    ...lathes<PropLatheKey>`
      cannonBarrelGeom | 18 | 0 -0.58 0.11 -0.56 0.06 -0.46 0.24 -0.42 0.27 -0.35 0.24 -0.1 0.26 -0.05 0.22 0 0.18 0.42 0.22 0.48 0.25 0.56 0.18 0.58 0.12 0.52 0 0.45
      cauldronGeom | 18 | 0 0 0.3 0.02 0.46 0.16 0.52 0.36 0.46 0.54 0.36 0.64 0.44 0.7 0.38 0.72 0.32 0.62
      churchBellGeom | 18 | 0 0.54 0.16 0.46 0.26 0.12 0.36 0 0.42 0 0.32 0.1 0.22 0.28 0.2 0.5 0.14 0.62 0 0.64
      cupolaRoofGeom | 16 | 0.56 0 0.58 0.1 0.5 0.28 0.32 0.48 0.12 0.64 0.03 0.78 0 0.84
      urnGeom | 16 | 0 0 0.14 0 0.08 0.1 0.18 0.22 0.16 0.34 0.1 0.4 0.15 0.46 0 0.44
      victorianLanternGeom | 16 | 0 -0.2 0.08 -0.18 0.14 -0.12 0.11 -0.09 0.17 0.02 0.18 0.1 0.13 0.15 0.22 0.18 0.14 0.25 0.06 0.31 0.08 0.35 0 0.39
      ravenBodyGeom | 14 | 0 -0.22 0.07 -0.17 0.12 -0.06 0.13 0.06 0.11 0.16 0.06 0.22 0 0.25
      catBodyGeom | 14 | 0 0 0.11 0.01 0.12 0.08 0.095 0.17 0.085 0.24 0.055 0.28 0 0.29
      mushroomGeom | 14 | 0 0 0.055 0.01 0.042 0.09 0.034 0.17 0.045 0.21 0.135 0.2 0.145 0.22 0.125 0.27 0.085 0.31 0.038 0.33 0 0.335
      oakBucketGeom | 16 | 0 0 0.14 0 0.155 0.06 0.17 0.08 0.165 0.1 0.185 0.22 0.2 0.24 0.195 0.27 0.2 0.3 0.17 0.3 0.14 0.05 0 0.04
      lilyPadGeom | 20,0.22,${Math.PI * 1.88} | 0 0 0.09 0.004 0.18 0.008 0.24 0.018 0.27 0.032 0.25 0.034
    `,
    ...tubes<'pumpkinStemGeom' | 'catTailGeom'>`
      pumpkinStemGeom | 10,0.032,6 | 0 0.16 0 0.02 0.26 0.02 0.07 0.32 0.06 0.11 0.29 0.09
      catTailGeom | 14,0.022,8 | 0 0.05 -0.08 0 0.14 -0.17 0.03 0.26 -0.18 0.05 0.34 -0.12
    `,
    ...extrudes<PropExtrudeKey>`
      carriageCheekGeom | 0.11 | 0.025,0.02,2 | c | M-0.56 0 L0.46 0 L0.46 0.52 L0.14 0.52 L0.06 0.42 L-0.18 0.42 L-0.26 0.31 L-0.56 0.25
      batWingGeom | 0.014 | 0.008,0.007,2 | cs=6 | M0 0.05 Q0.18 0.14 0.38 0.1 Q0.46 0.04 0.44 -0.08 Q0.35 -0.02 0.28 -0.11 Q0.2 -0.03 0.13 -0.1 Q0.06 -0.04 0 -0.07
      rockerRunnerGeom | 0.038 | 0.008,0.008,2 | c | M-0.34 0.1 Q0 -0.04 0.34 0.1 L0.32 0.15 Q0 0.02 -0.32 0.15
      benchSideGeom | 0.055 | 0.012,0.01,2 | c cs=8 | M-0.24 0 L-0.16 0 Q-0.18 0.26 -0.14 0.42 L0.18 0.42 Q0.24 0.26 0.2 0 L0.28 0 Q0.32 0.34 0.26 0.56 Q0.22 0.64 0.12 0.62 L-0.14 0.56 L-0.2 0.88 L-0.28 0.86 L-0.22 0.44
      carriageCabinGeom | 1.48 | 0.05,0.04,2 | c | M-0.92 0 L0.92 0 Q1.12 0.45 1.08 1.28 Q0.55 1.56 0 1.58 Q-0.55 1.56 -1.08 1.28 Q-1.12 0.45 -0.92 0
      gothicArchGeom | 0.56 | 0.04,0.035,2 | z=-0.28 | M-1.75 0 L-1.15 0 L-1.15 1.75 Q-1.05 2.65 0 3.05 Q1.05 2.65 1.15 1.75 L1.15 0 L1.75 0 L1.75 2.1 Q1.3 3.25 0 3.65 Q-1.3 3.25 -1.75 2.1
      archGraveGeom | 0.18 | 0.03,0.025,2 | z=-0.09 | M-0.38 0 L0.38 0 L0.38 0.72 Q0.34 1.04 0 1.2 Q-0.34 1.04 -0.38 0.72
      celticCrossGeom | 0.15 | 0.025,0.02,2 | z=-0.075 | M-0.14 0 L0.14 0 L0.12 0.72 L0.38 0.72 L0.38 0.94 L0.12 0.94 L0.11 1.24 L-0.11 1.24 L-0.12 0.94 L-0.38 0.94 L-0.38 0.72 L-0.12 0.72
      mothGeom | 0.008 | 0.003,0.003,1 | c cs=5 o | M0 0.03 Q0.05 0.07 0.09 0.04 Q0.08 -0.01 0.04 -0.02 Q0.06 -0.06 0.02 -0.07 L0 -0.03 L-0.02 -0.07 Q-0.06 -0.06 -0.04 -0.02 Q-0.08 -0.01 -0.09 0.04 Q-0.05 0.07 0 0.03
    `,
    pumpkinGeom: deformVerts(new SphereGeometry(0.26, 20, 14), (x, y, z) => {
      const rib = 1 + Math.abs(Math.sin(Math.atan2(z, x) * 5)) * 0.14
      return [x * rib * 1.12, y * 0.84, z * rib * 1.12]
    }),
    flameGeom: deformLathe(
      '0 0 0.13 0.04 0.18 0.13 0.15 0.24 0.09 0.35 0.04 0.46 0 0.54',
      14,
      (x, y, z) => [x + Math.sin(y * 8) * 0.025, y, z + Math.cos(y * 7) * 0.02 + y * 0.014],
    ),
    grassClumpGeom: createGrassClumpGeom(),
    flowerBloomGeom: deformLathe(
      '0 0 0.03 0.01 0.075 0.045 0.105 0.085 0.085 0.095 0.04 0.05 0 0.035',
      18,
      (x, y, z) => {
        const s3 = Math.abs(Math.sin(Math.atan2(z, x) * 3))
        const petal = 1 + s3 * 0.38
        return [x * petal, y + Math.hypot(x, z) * s3 * 0.28, z * petal]
      },
    ),
    foliageClusterGeom: createOrganicDisplacedSphere(0.74, 2, [4.2, 7.1, 0.16], 0.86),
    boulderGeom: createOrganicDisplacedSphere(0.84, 2, [3.1, 5.4, 0.22], 0.72),
    witchHatGeom: deformLathe(
      '0.46 0.02 0.36 0 0.25 0.05 0.22 0.22 0.14 0.42 0.06 0.56 0 0.64',
      16,
      (x, y, z) => [
        x + y * y * 0.38,
        y + Math.sin(Math.atan2(z, x) * 2) * 0.035 * Math.max(0, 1 - y * 3),
        z,
      ],
    ),
  }
}
