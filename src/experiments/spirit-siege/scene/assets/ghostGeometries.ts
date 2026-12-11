import {
  type BufferGeometry,
  CatmullRomCurve3,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import {
  buildBossSkullGeom,
  createOrganicDisplacedSphere,
  deformLathe,
  deformVerts,
  extrudePath,
  extrudes,
  latheFromFlat,
  lathes,
  parseNums,
  taperTubeAlongZ,
  tubes,
} from './geomHelpers.ts'

function createDrapedCloakGeom(
  flat: string,
  radialSegs: number,
  hemWaveAmp: number,
  hemWaveFreq: number,
): BufferGeometry {
  const flatProfile = parseNums(flat)
  const pairs: number[] = []
  const lastY = flatProfile.at(-1)
  if (flatProfile.length >= 4 && lastY !== undefined && flatProfile[1] > lastY) {
    for (let i = flatProfile.length - 2; i >= 0; i -= 2) {
      pairs.push(flatProfile[i], flatProfile[i + 1])
    }
  } else {
    pairs.push(...flatProfile)
  }
  const geom = latheFromFlat(pairs, radialSegs)
  const pos = geom.attributes.position
  let [minY, maxY] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  const span = Math.max(0.01, maxY - minY)
  return deformVerts(geom, (x, y, z) => {
    const bw = Math.max(0, 1 - (y - minY) / (span * 0.55)) ** 1.7
    if (bw <= 0.001) {
      return [x, y, z]
    }
    const ang = Math.atan2(z, x)
    const flare = 1 + Math.cos(ang * hemWaveFreq) * 0.12 * bw
    return [x * flare, y + Math.sin(ang * hemWaveFreq) * hemWaveAmp * bw, z * flare]
  })
}

export type GhostGeometries = ReturnType<typeof createGhostGeometries>

export function createGhostGeometries() {
  const tetherPts = Array.from({ length: 21 }, (_, i) => {
    const [u, a, env] = [i / 20, (i / 20) * Math.PI * 3.0, Math.sin((i / 20) * Math.PI)]
    return new Vector3(-0.38 + u * 0.76, Math.sin(a) * 0.1 * env, Math.cos(a) * 0.1 * env)
  })
  const shipHullRaw = extrudePath(
    'M0 -1.55 Q0.74 -0.95 0.78 -0.1 Q0.76 0.85 0.56 1.38 L-0.56 1.38 Q-0.76 0.85 -0.78 -0.1 Q-0.74 -0.95 0 -1.55',
    0.62,
    [0.12, 0.09, 2],
  )
  shipHullRaw.rotateX(Math.PI / 2)
  return {
    ghostSheetGeom: createDrapedCloakGeom(
      '0 1.58 0.2 1.54 0.34 1.39 0.36 1.18 0.33 0.98 0.44 0.7 0.52 0.44 0.45 0.34',
      22,
      0.09,
      6,
    ),
    fastWispGeom: createDrapedCloakGeom(
      '0 1.44 0.22 1.4 0.35 1.24 0.34 1.02 0.28 0.78 0.2 0.5 0.06 0.28',
      18,
      0.07,
      5,
    ),
    sneakyCloakGeom: createDrapedCloakGeom(
      '0 1.72 0.16 1.56 0.3 1.32 0.28 1.04 0.37 0.72 0.48 0.36',
      20,
      0.11,
      5,
    ),
    bossMantleGeom: createDrapedCloakGeom(
      '0 2.12 0.3 2.04 0.46 1.82 0.5 1.52 0.58 1.08 0.76 0.54 0.82 0.36',
      24,
      0.12,
      7,
    ),
    ...tubes<
      | 'knightHornLGeom'
      | 'knightHornRGeom'
      | 'lanternCrookGeom'
      | 'shackleChainGeom'
      | 'bossScepterGeom'
    >`
      knightHornLGeom | 12,0.055,6 | -0.24 1.58 0 -0.44 1.7 -0.06 -0.48 1.96 -0.14 -0.34 2.1 -0.18
      knightHornRGeom | 12,0.055,6 | 0.24 1.58 0 0.44 1.7 -0.06 0.48 1.96 -0.14 0.34 2.1 -0.18
      lanternCrookGeom | 18,0.028,7 | 0 -0.45 0 0 0.22 -0.02 0 0.56 -0.08 0 0.68 -0.24 0 0.54 -0.34
      shackleChainGeom | 16,0.032,7 | 0 0 0 0.08 -0.22 -0.08 -0.04 -0.46 -0.14 0.02 -0.68 -0.1
      bossScepterGeom | 20,0.042,8 | 0 -0.75 0 0 0.15 0 0.04 0.78 -0.05 0.14 1.04 -0.18 0.02 1.12 -0.32
    `,
    ...lathes<'knightArmorCuirassGeom' | 'ironHelmGeom'>`
      knightArmorCuirassGeom | 16 | 0.26 0 0.36 0.14 0.31 0.28 0.44 0.52 0.46 0.68 0.34 0.78 0.22 0.8
      ironHelmGeom | 18 | 0 0.28 0.52 0.28 0.46 0.56 0.42 0.96 0.44 1.22 0.36 1.48 0.2 1.62 0 1.66
    `,
    ...extrudes<'bossCollarGeom' | 'bossJawGeom' | 'heartCoreGeom'>`
      bossCollarGeom | 0.06 | 0.02,0.018,2 | z=-0.03 | M-0.52 0 Q-0.68 0.36 -0.46 0.62 Q0 0.78 0.46 0.62 Q0.68 0.36 0.52 0 Q0 0.18 -0.52 0
      bossJawGeom | 0.2 | 0.024,0.018,2 | c | M-0.23 0.12 L-0.19 -0.14 Q0 -0.24 0.19 -0.14 L0.23 0.12 L0.15 0.06 L0.1 -0.04 L0.04 0.04 L0 -0.04 L-0.04 0.04 L-0.1 -0.04 L-0.15 0.06
      heartCoreGeom | 0.14 | 0.06,0.045,3 | c o | M0 -0.22 C0.24 -0.08 0.28 0.16 0.12 0.22 C0.04 0.25 0 0.17 0 0.13 C0 0.17 -0.04 0.25 -0.12 0.22 C-0.28 0.16 -0.24 -0.08 0 -0.22
    `,
    ghostTailCurveGeom: taperTubeAlongZ({
      flatPts: [0, 0.72, 0.14, 0.06, 0.6, 0.42, -0.07, 0.56, 0.76, 0.02, 0.68, 1.06],
      tubularSegs: 16,
      radius: 0.12,
      radialSegs: 8,
      taperFn: (u, [ox, oy, oz]) => [ox * (1 - u * 0.88), oy * (1 - u * 0.88), oz * (1 - u * 0.88)],
      zRange: [0.14, 0.94],
    }),
    ghostTopHatGeom: deformLathe(
      '0.34 0.02 0.29 0 0.2 0.03 0.19 0.16 0.23 0.42 0.21 0.45 0 0.44',
      18,
      (x, y, z) => [
        x + y * 0.08,
        y + (Math.abs(x) > 0.22 ? (Math.abs(x) - 0.22) ** 1.4 * 0.45 : 0),
        z,
      ],
    ),
    porcelainMaskGeom: deformVerts(
      new SphereGeometry(
        0.24,
        16,
        14,
        -Math.PI * 0.42,
        Math.PI * 0.84,
        Math.PI * 0.16,
        Math.PI * 0.68,
      ),
      (x, y, z) => [x * Math.max(0.42, y < 0 ? 1 + y * 1.15 : 1.0) * 0.92, y * 1.24, z * 0.85],
    ),
    shawlRibbonGeom: taperTubeAlongZ({
      flatPts: [0, 0, 0, 0.08, -0.16, 0.24, -0.06, -0.32, 0.56, 0.05, -0.42, 0.9],
      tubularSegs: 16,
      radius: 0.065,
      radialSegs: 6,
      taperFn: (u, [ox, oy, oz]) => [ox * (1.4 - u * 0.9), oy * 0.28, oz * (1 - u * 0.5)],
      zRange: [0, 0.92],
    }),
    twinTetherGeom: new TubeGeometry(new CatmullRomCurve3(tetherPts), 22, 0.04, 7, false),
    bossCrownGeom: deformLathe(
      '0.32 0 0.37 0.05 0.36 0.14 0.39 0.18 0.48 0.56 0.42 0.56 0.33 0.16 0.3 0',
      36,
      (x, y, z) => {
        if (y <= 0.19) {
          return [x, y, z]
        }
        const ang = Math.atan2(z, x)
        const spire = Math.max(
          Math.max(0, Math.cos(ang * 3)) ** 3.2,
          Math.max(0, Math.cos(ang * 6 + Math.PI)) ** 2.4 * 0.52,
        )
        const flare = 1 + spire * 0.12
        return [
          x * flare,
          0.17 + (spire + Math.max(0, -Math.sin(ang)) ** 4 * 0.14) * 0.44,
          z * flare,
        ]
      },
    ),
    bossSkullGeom: buildBossSkullGeom(),
    bossCapeGeom: deformVerts(new PlaneGeometry(1.56, 1.85, 14, 12), (lx, ly) => {
      const [u, v] = [lx / 0.78, (0.925 - ly) / 1.85]
      return [
        lx * (0.56 + v * 0.72),
        -v * 1.54 + Math.sin(u * Math.PI * 3.5) * 0.08 * v * v,
        v * v * 0.86 + Math.cos(u * Math.PI * 3.0) * 0.085 * v - u * u * 0.18 * (1 - v * 0.45),
      ]
    }),
    bossPauldronGeom: deformVerts(
      new SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      (x, y, z) => {
        const rim = y < 0.06 ? 1.18 : 1.0
        return [x * 1.16 * rim, y * 0.92, z * 1.06 * rim]
      },
    ),
    iceCrystalClusterGeom: createOrganicDisplacedSphere(0.76, 2, [5.2, 8.1, 0.24], 1.25),
    shipHullGeom: deformVerts(shipHullRaw, (x, y, z) => [
      x * (y < -0.25 ? 0.58 + ((y + 0.74) / 0.49) * 0.42 : 1.0),
      y + 0.78 + (Math.abs(z) / 1.55) ** 2 * 0.22,
      z,
    ]),
    shipSailGeom: deformVerts(new PlaneGeometry(1.55, 1.45, 10, 8), (x, y) => {
      const [u, v] = [x / 0.775, y / 0.725]
      return [
        x * (1 - v * 0.1),
        y + (v < -0.75 ? Math.sin(u * 9) * 0.08 : 0),
        -Math.cos(u * Math.PI * 0.48) * Math.cos(v * Math.PI * 0.46) * 0.42,
      ]
    }),
  }
}
