import {
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  type ExtrudeGeometryOptions,
  LatheGeometry,
  type Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'

export function latheFromFlat(
  flatPts: number[],
  segs: number,
  phiStart = 0,
  phiLength = Math.PI * 2,
): LatheGeometry {
  const pts: Vector2[] = []
  for (let i = 0; i < flatPts.length; i += 2) {
    pts.push(new Vector2(flatPts[i], flatPts[i + 1]))
  }
  return new LatheGeometry(pts, segs, phiStart, phiLength)
}

export function tubeFromFlat(
  flatPts: number[],
  tubularSegs: number,
  radius: number,
  radialSegs: number,
): TubeGeometry {
  const pts: Vector3[] = []
  for (let i = 0; i < flatPts.length; i += 3) {
    pts.push(new Vector3(flatPts[i], flatPts[i + 1], flatPts[i + 2]))
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), tubularSegs, radius, radialSegs, false)
}

export function extrudeCentered(shape: Shape, opts: ExtrudeGeometryOptions): ExtrudeGeometry {
  const geom = new ExtrudeGeometry(shape, opts)
  geom.center()
  return geom
}

export interface TaperTubeOptions {
  flatPts: number[]
  tubularSegs: number
  radius: number
  radialSegs: number
  taperFn: (u: number, offset: [number, number, number]) => [number, number, number]
  zRange: [number, number]
}

export function taperTubeAlongZ({
  flatPts,
  tubularSegs,
  radius,
  radialSegs,
  taperFn,
  zRange,
}: TaperTubeOptions): BufferGeometry {
  const pts: Vector3[] = []
  for (let i = 0; i < flatPts.length; i += 3) {
    pts.push(new Vector3(flatPts[i], flatPts[i + 1], flatPts[i + 2]))
  }
  const curve = new CatmullRomCurve3(pts)
  const geom = new TubeGeometry(curve, tubularSegs, radius, radialSegs, false)
  const pos = geom.attributes.position
  const [z0, zSpan] = zRange
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const u = Math.max(0, Math.min(1, (z - z0) / zSpan))
    const spine = curve.getPoint(u)
    const [ox, oy, oz] = taperFn(u, [x - spine.x, y - spine.y, z - spine.z])
    pos.setXYZ(i, spine.x + ox, spine.y + oy, spine.z + oz)
  }
  geom.computeVertexNormals()
  return geom
}

function sculptSkullFrontVertex(v: {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
}): [number, number, number] {
  let ox = v.x
  let oz = v.z
  const { nx, ny, nz } = v
  const frontWeight = Math.min(1, (-nz - 0.15) / 0.65)

  const browDist = Math.abs(ny - (0.22 - Math.abs(nx) * 0.14))
  if (browDist < 0.18) {
    oz -= Math.cos((browDist / 0.18) * Math.PI * 0.5) * 0.085 * frontWeight
  }
  const eyeDist = Math.min(Math.hypot(nx + 0.34, ny - 0.03), Math.hypot(nx - 0.34, ny - 0.03))
  if (eyeDist < 0.25) {
    oz += Math.cos((eyeDist / 0.25) * Math.PI * 0.5) * 0.12 * frontWeight
  }
  const cheekDist = Math.min(Math.hypot(nx + 0.56, ny + 0.16), Math.hypot(nx - 0.56, ny + 0.16))
  if (cheekDist < 0.26) {
    const cheekFlare = Math.cos((cheekDist / 0.26) * Math.PI * 0.5) * 0.075 * frontWeight
    ox += Math.sign(nx) * cheekFlare
    oz -= cheekFlare * 0.55
  }
  const noseDist = Math.hypot(nx * 1.4, ny + 0.22)
  if (noseDist < 0.16) {
    oz += Math.cos((noseDist / 0.16) * Math.PI * 0.5) * 0.095 * frontWeight
  }
  const templeDist = Math.hypot(Math.abs(nx) - 0.72, ny - 0.1)
  if (templeDist < 0.26) {
    ox -= Math.sign(nx) * Math.cos((templeDist / 0.26) * Math.PI * 0.5) * 0.055
  }
  if (ny < -0.34 && Math.abs(nx) < 0.42) {
    oz -= 0.035 * frontWeight + Math.sin(nx * 28) * 0.014
  }
  return [ox, v.y, oz]
}

export function buildBossSkullGeom(): BufferGeometry {
  const bossSkullGeom = new SphereGeometry(0.36, 24, 18)
  const sp = bossSkullGeom.attributes.position
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i)
    let y = sp.getY(i) * 1.12
    let z = sp.getZ(i)
    const len = Math.max(0.0001, Math.hypot(sp.getX(i), sp.getY(i), z))
    const nx = sp.getX(i) / len
    const ny = sp.getY(i) / len
    const nz = z / len
    if (ny < 0) {
      x *= 1 - Math.abs(ny) * 0.34
      z *= 1 - Math.abs(ny) * 0.18
    } else {
      z += ny * 0.04
    }
    if (nz < -0.15) {
      ;[x, y, z] = sculptSkullFrontVertex({ x, y, z, nx, ny, nz })
    }
    sp.setXYZ(i, x, y, z)
  }
  bossSkullGeom.computeVertexNormals()
  return bossSkullGeom
}
