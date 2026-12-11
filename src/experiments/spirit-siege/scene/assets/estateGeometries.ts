import { type BufferGeometry, CatmullRomCurve3, TubeGeometry } from 'three'
import {
  buildIndexedGeom,
  deformLathe,
  deformVerts,
  extrudes,
  lathes,
  tubes,
  vec3s,
} from './geomHelpers.ts'

function buildMansardRoofGeom(): BufferGeometry {
  const [segsY, h, baseHX, baseHZ, topHX, topHZ] = [6, 1.38, 2.28, 1.88, 1.38, 1.02]
  const [positions, uvs, indices]: [number[], number[], number[]] = [[], [], []]
  const sides = [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ] as const
  for (const [sx0, sz0, sx1, sz1] of sides) {
    const baseVertex = positions.length / 3
    for (let iy = 0; iy <= segsY; iy++) {
      const u = iy / segsY
      const c = u ** 0.78
      const [hx, hz, y] = [baseHX + (topHX - baseHX) * c, baseHZ + (topHZ - baseHZ) * c, u * h]
      positions.push(sx0 * hx, y, sz0 * hz, sx1 * hx, y, sz1 * hz)
      uvs.push(0, u * 1.4, 1.8, u * 1.4)
    }
    for (let iy = 0; iy < segsY; iy++) {
      const a = baseVertex + iy * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const ts = positions.length / 3
  positions.push(-topHX, h, topHZ, topHX, h, topHZ, topHX, h, -topHZ, -topHX, h, -topHZ)
  uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
  indices.push(ts, ts + 1, ts + 2, ts, ts + 2, ts + 3)
  return buildIndexedGeom(positions, indices, uvs)
}

function buildSpanishMossGeom(): BufferGeometry {
  const [positions, uvs, indices]: [number[], number[], number[]] = [[], [], []]
  for (let p = 0; p < 3; p++) {
    const ang = (p / 3) * Math.PI + p * 0.14
    const [ca, sa, baseV] = [Math.cos(ang), Math.sin(ang), positions.length / 3]
    for (let iy = 0; iy <= 6; iy++) {
      const v = iy / 6
      const [y, billow, taper] = [
        -v * 1.18,
        Math.sin(v * Math.PI * 1.6 + p * 1.4) * 0.065 * v,
        1.0 - v * 0.18,
      ]
      for (let ix = 0; ix <= 2; ix++) {
        const u = ix / 2
        const [lx, lz] = [(u - 0.5) * 0.68 * taper, Math.sin(u * Math.PI) * 0.06 + billow]
        positions.push(lx * ca - lz * sa, y, lx * sa + lz * ca)
        uvs.push(u, 1 - v)
      }
    }
    for (let iy = 0; iy < 6; iy++) {
      for (let ix = 0; ix < 2; ix++) {
        const r = baseV + iy * 3 + ix
        indices.push(r, r + 3, r + 1, r + 1, r + 3, r + 4)
      }
    }
  }
  return buildIndexedGeom(positions, indices, uvs)
}

function makeTaperedBranch(
  flatPts: number[],
  startR: number,
  endR: number,
  segs = 14,
): BufferGeometry {
  const curve = new CatmullRomCurve3(vec3s(flatPts))
  return deformVerts(new TubeGeometry(curve, segs, startR, 8, false), (x, y, z, idx) => {
    const u = Math.floor(idx / 9) / segs
    const [spine, taper] = [curve.getPoint(u), 1 + (endR / startR - 1) * u]
    return [
      spine.x + (x - spine.x) * taper,
      spine.y + (y - spine.y) * taper,
      spine.z + (z - spine.z) * taper,
    ]
  })
}

export type EstateGeometries = ReturnType<typeof createEstateGeometries>

export function createEstateGeometries() {
  return {
    mansardRoofGeom: buildMansardRoofGeom(),
    spanishMossGeom: buildSpanishMossGeom(),
    ...lathes<'victorianSpireGeom' | 'fountainPedestalGeom' | 'wellWallGeom'>`
      victorianSpireGeom | 8 | 1.06 0 0.88 0.16 0.64 0.48 0.44 0.92 0.26 1.42 0.12 1.88 0.03 2.22 0 2.34
      fountainPedestalGeom | 18 | 0.38 0 0.34 0.09 0.25 0.16 0.2 0.36 0.24 0.56 0.17 0.78 0.26 0.92 0.22 0.98
      wellWallGeom | 20 | 1.04 0 1 0.16 0.94 0.5 0.92 0.84 1.02 0.88 1.02 0.96 0.72 0.96 0.7 0.86 0.68 0.34
    `,
    ...extrudes<
      | 'gothicWindowHoodGeom'
      | 'gablePedimentGeom'
      | 'bridgeArchRibGeom'
      | 'cryptPedimentGeom'
      | 'wellGableGeom'
    >`
      gothicWindowHoodGeom | 0.1 | 0.015,0.012,2 | z=-0.05 cs=8 | M-0.34 0 L-0.26 0 Q-0.22 0.16 0 0.25 Q0.22 0.16 0.26 0 L0.34 0 Q0.28 0.22 0 0.34 Q-0.28 0.22 -0.34 0
      gablePedimentGeom | 1.12 | - | z=-0.56 | M-0.76 0 L0.76 0 L0 0.88
      bridgeArchRibGeom | 0.14 | 0.018,0.014,2 | z=-0.07 cs=12 | M-1.32 0 L-1.32 0.34 Q0 0.56 1.32 0.34 L1.32 0 L1.04 0 Q0 0.38 -1.04 0
      cryptPedimentGeom | 1.64 | 0.025,0.02,2 | z=-0.82 | M-0.86 0 L0.86 0 L0 0.72
      wellGableGeom | 0.1 | - | z=-0.05 | M-0.94 0 L0.94 0 L0 0.72
    `,
    ...tubes<'ivyVineGeom' | 'coachSpringGeom'>`
      ivyVineGeom | 26,0.034,6 | 0 0.02 0.04 0.18 0.65 0.05 -0.14 1.38 0.04 0.16 2.18 0.05 -0.08 2.95 0.04 0.12 3.68 0.03
      coachSpringGeom | 18,0.036,7 | 0 0 0 0 0.18 0.28 0 0.46 0.34 0 0.64 0.18 0 0.56 0.02
    `,
    fountainBowlGeom: deformLathe(
      '0 0 0.18 0 0.24 0.06 0.44 0.14 0.58 0.24 0.64 0.29 0.59 0.32 0.52 0.26 0.34 0.17 0 0.15',
      24,
      (x, y, z) => {
        if (Math.hypot(x, z) <= 0.28) {
          return [x, y, z]
        }
        const sc = 1 + Math.sin(Math.atan2(z, x) * 12) * 0.045
        return [x * sc, y, z * sc]
      },
    ),
    treeTrunkGeom: deformLathe(
      '0.54 0 0.44 0.18 0.34 0.48 0.27 0.92 0.24 1.48 0.21 2.02 0.17 2.48 0.12 2.75',
      20,
      (x, y, z) => {
        const [ang, rw] = [Math.atan2(z, x), Math.max(0, 1 - y / 1.05) ** 1.75]
        const flare =
          1 + Math.sin(ang * 5 + y * 1.1) * 0.075 + Math.sin(ang * 4 + y * 0.55) * 0.38 * rw
        return [x * flare + Math.sin(y * 1.15) * 0.095, y, z * flare + Math.cos(y * 0.9) * 0.055]
      },
    ),
    pineCrownGeom: deformLathe(
      '0 0.14 0.78 0.08 1.18 -0.06 1.32 0.04 1.08 0.28 0.76 0.64 0.46 1 0.2 1.34 0 1.65',
      27,
      (x, y, z) => {
        const [ang, r] = [Math.atan2(z, x), Math.hypot(x, z)]
        const bough =
          1 + (Math.sin(ang * 9) * 0.16 + Math.cos(ang * 4) * 0.05) * Math.min(1, r * 0.9)
        return [x * bough, y - Math.abs(Math.sin(ang * 4.5)) * 0.16 * Math.min(1, r), z * bough]
      },
    ),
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
