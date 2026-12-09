import {
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import {
  buildBossSkullGeom,
  extrudeCentered,
  latheFromFlat,
  taperTubeAlongZ,
  tubeFromFlat,
} from './geomHelpers.ts'
import { createOrganicDisplacedSphere } from './propGeometries.ts'

function createDrapedCloakGeom(
  flatProfile: number[],
  radialSegs: number,
  hemWaveAmp: number,
  hemWaveFreq: number,
): BufferGeometry {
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
  const span = Math.max(0.01, maxY - minY)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const bottomWeight = Math.max(0, 1 - (y - minY) / (span * 0.55)) ** 1.7
    if (bottomWeight > 0.001) {
      const wave = Math.sin(ang * hemWaveFreq) * hemWaveAmp * bottomWeight
      const radialFlare = 1 + Math.cos(ang * hemWaveFreq) * 0.12 * bottomWeight
      pos.setXYZ(i, x * radialFlare, y + wave, z * radialFlare)
    }
  }
  geom.computeVertexNormals()
  return geom
}

function buildGhostCloaksAndHorns() {
  const ghostSheetGeom = createDrapedCloakGeom(
    [0, 1.58, 0.2, 1.54, 0.34, 1.39, 0.36, 1.18, 0.33, 0.98, 0.44, 0.7, 0.52, 0.44, 0.45, 0.34],
    22,
    0.09,
    6,
  )
  const fastWispGeom = createDrapedCloakGeom(
    [0, 1.44, 0.22, 1.4, 0.35, 1.24, 0.34, 1.02, 0.28, 0.78, 0.2, 0.5, 0.06, 0.28],
    18,
    0.07,
    5,
  )
  const sneakyCloakGeom = createDrapedCloakGeom(
    [0, 1.72, 0.16, 1.56, 0.3, 1.32, 0.28, 1.04, 0.37, 0.72, 0.48, 0.36],
    20,
    0.11,
    5,
  )
  const bossMantleGeom = createDrapedCloakGeom(
    [0, 2.12, 0.3, 2.04, 0.46, 1.82, 0.5, 1.52, 0.58, 1.08, 0.76, 0.54, 0.82, 0.36],
    24,
    0.12,
    7,
  )
  const knightHornLGeom = tubeFromFlat(
    [-0.24, 1.58, 0, -0.44, 1.7, -0.06, -0.48, 1.96, -0.14, -0.34, 2.1, -0.18],
    12,
    0.055,
    6,
  )
  const knightHornRGeom = tubeFromFlat(
    [0.24, 1.58, 0, 0.44, 1.7, -0.06, 0.48, 1.96, -0.14, 0.34, 2.1, -0.18],
    12,
    0.055,
    6,
  )
  return {
    ghostSheetGeom,
    fastWispGeom,
    sneakyCloakGeom,
    bossMantleGeom,
    knightHornLGeom,
    knightHornRGeom,
  }
}

function buildGhostAccessories() {
  const ghostTailCurveGeom = taperTubeAlongZ({
    flatPts: [0, 0.72, 0.14, 0.06, 0.6, 0.42, -0.07, 0.56, 0.76, 0.02, 0.68, 1.06],
    tubularSegs: 16,
    radius: 0.12,
    radialSegs: 8,
    taperFn: (u, [ox, oy, oz]) => {
      const taper = 1 - u * 0.88
      return [ox * taper, oy * taper, oz * taper]
    },
    zRange: [0.14, 0.94],
  })

  const ghostTopHatGeom = latheFromFlat(
    [0.34, 0.02, 0.29, 0, 0.2, 0.03, 0.19, 0.16, 0.23, 0.42, 0.21, 0.45, 0, 0.44],
    18,
  )
  const hp = ghostTopHatGeom.attributes.position
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i)
    const y = hp.getY(i)
    const curl = Math.abs(x) > 0.22 ? (Math.abs(x) - 0.22) ** 1.4 * 0.45 : 0
    hp.setXYZ(i, x + y * 0.08, y + curl, hp.getZ(i))
  }
  ghostTopHatGeom.computeVertexNormals()

  const lanternCrookGeom = tubeFromFlat(
    [0, -0.45, 0, 0, 0.22, -0.02, 0, 0.56, -0.08, 0, 0.68, -0.24, 0, 0.54, -0.34],
    18,
    0.028,
    7,
  )
  const knightArmorCuirassGeom = latheFromFlat(
    [0.26, 0, 0.36, 0.14, 0.31, 0.28, 0.44, 0.52, 0.46, 0.68, 0.34, 0.78, 0.22, 0.8],
    16,
  )
  const shackleChainGeom = tubeFromFlat(
    [0, 0, 0, 0.08, -0.22, -0.08, -0.04, -0.46, -0.14, 0.02, -0.68, -0.1],
    16,
    0.032,
    7,
  )

  return {
    ghostTailCurveGeom,
    ghostTopHatGeom,
    lanternCrookGeom,
    knightArmorCuirassGeom,
    shackleChainGeom,
  }
}

function buildMaskRibbonAndTether() {
  const porcelainMaskGeom = new SphereGeometry(
    0.24,
    16,
    14,
    -Math.PI * 0.42,
    Math.PI * 0.84,
    Math.PI * 0.16,
    Math.PI * 0.68,
  )
  const mp = porcelainMaskGeom.attributes.position
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i)
    const y = mp.getY(i)
    const chinTaper = y < 0 ? 1 + y * 1.15 : 1.0
    mp.setXYZ(i, x * Math.max(0.42, chinTaper) * 0.92, y * 1.24, mp.getZ(i) * 0.85)
  }
  porcelainMaskGeom.computeVertexNormals()

  const shawlRibbonGeom = taperTubeAlongZ({
    flatPts: [0, 0, 0, 0.08, -0.16, 0.24, -0.06, -0.32, 0.56, 0.05, -0.42, 0.9],
    tubularSegs: 16,
    radius: 0.065,
    radialSegs: 6,
    taperFn: (u, [ox, oy, oz]) => [ox * (1.4 - u * 0.9), oy * 0.28, oz * (1 - u * 0.5)],
    zRange: [0, 0.92],
  })

  const tetherPts: Vector3[] = []
  for (let i = 0; i <= 20; i++) {
    const u = i / 20
    const a = u * Math.PI * 3.0
    const env = Math.sin(u * Math.PI)
    tetherPts.push(new Vector3(-0.38 + u * 0.76, Math.sin(a) * 0.1 * env, Math.cos(a) * 0.1 * env))
  }
  const twinTetherGeom = new TubeGeometry(new CatmullRomCurve3(tetherPts), 22, 0.04, 7, false)

  return { porcelainMaskGeom, shawlRibbonGeom, twinTetherGeom }
}

function buildBossRegaliaGeometries() {
  const collarShape = new Shape()
  collarShape.moveTo(-0.52, 0)
  collarShape.quadraticCurveTo(-0.68, 0.36, -0.46, 0.62)
  collarShape.quadraticCurveTo(0, 0.78, 0.46, 0.62)
  collarShape.quadraticCurveTo(0.68, 0.36, 0.52, 0)
  collarShape.quadraticCurveTo(0, 0.18, -0.52, 0)
  const bossCollarGeom = new ExtrudeGeometry(collarShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 10,
  })
  bossCollarGeom.translate(0, 0, -0.03)

  const bossScepterGeom = tubeFromFlat(
    [0, -0.75, 0, 0, 0.15, 0, 0.04, 0.78, -0.05, 0.14, 1.04, -0.18, 0.02, 1.12, -0.32],
    20,
    0.042,
    8,
  )

  const bossCrownGeom = latheFromFlat(
    [0.32, 0, 0.37, 0.05, 0.36, 0.14, 0.39, 0.18, 0.48, 0.56, 0.42, 0.56, 0.33, 0.16, 0.3, 0],
    36,
  )
  const crPos = bossCrownGeom.attributes.position
  for (let i = 0; i < crPos.count; i++) {
    const x = crPos.getX(i)
    const y = crPos.getY(i)
    const z = crPos.getZ(i)
    if (y > 0.19) {
      const ang = Math.atan2(z, x)
      const spire = Math.max(
        Math.max(0, Math.cos(ang * 3)) ** 3.2,
        Math.max(0, Math.cos(ang * 6 + Math.PI)) ** 2.4 * 0.52,
      )
      const frontBoost = Math.max(0, -Math.sin(ang)) ** 4 * 0.14
      const flare = 1 + spire * 0.12
      crPos.setXYZ(i, x * flare, 0.17 + (spire + frontBoost) * 0.44, z * flare)
    }
  }
  bossCrownGeom.computeVertexNormals()

  const jawShape = new Shape()
  jawShape.moveTo(-0.23, 0.12)
  jawShape.lineTo(-0.19, -0.14)
  jawShape.quadraticCurveTo(0, -0.24, 0.19, -0.14)
  const jawPts = [
    0.23, 0.12, 0.15, 0.06, 0.1, -0.04, 0.04, 0.04, 0, -0.04, -0.04, 0.04, -0.1, -0.04, -0.15, 0.06,
  ]
  for (let i = 0; i < jawPts.length; i += 2) {
    jawShape.lineTo(jawPts[i], jawPts[i + 1])
  }
  jawShape.closePath()
  const bossJawGeom = extrudeCentered(jawShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  })

  const bossCapeGeom = new PlaneGeometry(1.56, 1.85, 14, 12)
  const cp = bossCapeGeom.attributes.position
  for (let i = 0; i < cp.count; i++) {
    const lx = cp.getX(i)
    const u = lx / 0.78
    const v = (0.925 - cp.getY(i)) / 1.85
    const y = -v * 1.54 + Math.sin(u * Math.PI * 3.5) * 0.08 * v * v
    const sweepZ =
      v * v * 0.86 + Math.cos(u * Math.PI * 3.0) * 0.085 * v - u * u * 0.18 * (1 - v * 0.45)
    cp.setXYZ(i, lx * (0.56 + v * 0.72), y, sweepZ)
  }
  bossCapeGeom.computeVertexNormals()

  const bossPauldronGeom = new SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)
  const pp = bossPauldronGeom.attributes.position
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i)
    const rim = y < 0.06 ? 1.18 : 1.0
    pp.setXYZ(i, pp.getX(i) * 1.16 * rim, y * 0.92, pp.getZ(i) * 1.06 * rim)
  }
  bossPauldronGeom.computeVertexNormals()

  return {
    bossCollarGeom,
    bossScepterGeom,
    bossCrownGeom,
    bossSkullGeom: buildBossSkullGeom(),
    bossJawGeom,
    bossCapeGeom,
    bossPauldronGeom,
  }
}

function buildSpecialEnemyGeometries() {
  const iceCrystalClusterGeom = createOrganicDisplacedSphere({
    radius: 0.76,
    detail: 2,
    freqA: 5.2,
    freqB: 8.1,
    amp: 0.24,
    squashY: 1.25,
  })
  const ironHelmGeom = latheFromFlat(
    [0, 0.28, 0.52, 0.28, 0.46, 0.56, 0.42, 0.96, 0.44, 1.22, 0.36, 1.48, 0.2, 1.62, 0, 1.66],
    18,
  )

  const heartShape = new Shape()
  heartShape.moveTo(0, -0.22)
  heartShape.bezierCurveTo(0.24, -0.08, 0.28, 0.16, 0.12, 0.22)
  heartShape.bezierCurveTo(0.04, 0.25, 0, 0.17, 0, 0.13)
  heartShape.bezierCurveTo(0, 0.17, -0.04, 0.25, -0.12, 0.22)
  heartShape.bezierCurveTo(-0.28, 0.16, -0.24, -0.08, 0, -0.22)
  const heartCoreGeom = extrudeCentered(heartShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 10,
  })

  const hullShape = new Shape()
  hullShape.moveTo(0, -1.55)
  hullShape.quadraticCurveTo(0.74, -0.95, 0.78, -0.1)
  hullShape.quadraticCurveTo(0.76, 0.85, 0.56, 1.38)
  hullShape.lineTo(-0.56, 1.38)
  hullShape.quadraticCurveTo(-0.76, 0.85, -0.78, -0.1)
  hullShape.quadraticCurveTo(-0.74, -0.95, 0, -1.55)
  const shipHullGeom = new ExtrudeGeometry(hullShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 2,
    curveSegments: 10,
  })
  shipHullGeom.rotateX(Math.PI / 2)
  const hp = shipHullGeom.attributes.position
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i)
    const y = hp.getY(i)
    const z = hp.getZ(i)
    const keelFactor = y < -0.25 ? 0.58 + ((y + 0.74) / 0.49) * 0.42 : 1.0
    hp.setXYZ(i, x * keelFactor, y + 0.78 + (Math.abs(z) / 1.55) ** 2 * 0.22, z)
  }
  shipHullGeom.computeVertexNormals()

  const shipSailGeom = new PlaneGeometry(1.55, 1.45, 10, 8)
  const sp = shipSailGeom.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const y = sp.getY(i)
    const u = x / 0.775
    const v = y / 0.725
    const belly = -Math.cos(u * Math.PI * 0.48) * Math.cos(v * Math.PI * 0.46) * 0.42
    const tatter = v < -0.75 ? Math.sin(u * 9) * 0.08 : 0
    sp.setXYZ(i, x * (1 - v * 0.1), y + tatter, belly)
  }
  shipSailGeom.computeVertexNormals()

  return { iceCrystalClusterGeom, ironHelmGeom, heartCoreGeom, shipHullGeom, shipSailGeom }
}

export interface GhostGeometries {
  ghostSheetGeom: BufferGeometry
  fastWispGeom: BufferGeometry
  sneakyCloakGeom: BufferGeometry
  bossMantleGeom: BufferGeometry
  knightHornLGeom: BufferGeometry
  knightHornRGeom: BufferGeometry
  ghostTailCurveGeom: BufferGeometry
  ghostTopHatGeom: BufferGeometry
  lanternCrookGeom: BufferGeometry
  knightArmorCuirassGeom: BufferGeometry
  shackleChainGeom: BufferGeometry
  porcelainMaskGeom: BufferGeometry
  shawlRibbonGeom: BufferGeometry
  twinTetherGeom: BufferGeometry
  bossCollarGeom: BufferGeometry
  bossScepterGeom: BufferGeometry
  bossCrownGeom: BufferGeometry
  bossSkullGeom: BufferGeometry
  bossJawGeom: BufferGeometry
  bossCapeGeom: BufferGeometry
  bossPauldronGeom: BufferGeometry
  iceCrystalClusterGeom: BufferGeometry
  ironHelmGeom: BufferGeometry
  heartCoreGeom: BufferGeometry
  shipHullGeom: BufferGeometry
  shipSailGeom: BufferGeometry
}

export function createGhostGeometries(): GhostGeometries {
  return {
    ...buildGhostCloaksAndHorns(),
    ...buildGhostAccessories(),
    ...buildMaskRibbonAndTether(),
    ...buildBossRegaliaGeometries(),
    ...buildSpecialEnemyGeometries(),
  }
}
