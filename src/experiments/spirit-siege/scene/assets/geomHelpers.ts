import {
  BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'

const PATH_CMD_RE = /[MLQCZ]|[-+]?(?:\d*\.\d+|\d+)/gu
const WS_RE = /\s+/u
const LINE_RE = /\r?\n/u
type V3 = [number, number, number]

const linesOf = (strings: TemplateStringsArray, vals: unknown[]) =>
  strings
    .reduce((acc, s, i) => acc + s + (i < vals.length ? String(vals[i]) : ''), '')
    .split(LINE_RE)
    .map((l) => l.trim())
    .filter(Boolean)

export const parseNums = (s: string) => s.trim().split(WS_RE).map(Number)

export function deformVerts<T extends BufferGeometry>(
  geom: T,
  fn: (x: number, y: number, z: number, i: number) => V3,
): T {
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = fn(pos.getX(i), pos.getY(i), pos.getZ(i), i)
    pos.setXYZ(i, nx, ny, nz)
  }
  geom.computeVertexNormals()
  return geom
}

export function buildIndexedGeom(
  positions: number[],
  indices: number[],
  uvs?: number[],
): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  if (uvs) {
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  }
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function vec3s(flatPts: number[]): Vector3[] {
  const pts: Vector3[] = []
  for (let i = 0; i < flatPts.length; i += 3) {
    pts.push(new Vector3(flatPts[i], flatPts[i + 1], flatPts[i + 2]))
  }
  return pts
}

export function latheFromFlat(
  flatPts: number[],
  segs: number,
  phi0 = 0,
  phiLen = Math.PI * 2,
): LatheGeometry {
  const pts: Vector2[] = []
  for (let i = 0; i < flatPts.length; i += 2) {
    pts.push(new Vector2(flatPts[i], flatPts[i + 1]))
  }
  return new LatheGeometry(pts, segs, phi0, phiLen)
}

export const deformLathe = (
  pts: number[] | string,
  segs: number,
  fn: (x: number, y: number, z: number, i: number) => V3,
) => deformVerts(latheFromFlat(typeof pts === 'string' ? parseNums(pts) : pts, segs), fn)

export const tubeFromFlat = (flatPts: number[], tSegs: number, r: number, rSegs: number) =>
  new TubeGeometry(new CatmullRomCurve3(vec3s(flatPts)), tSegs, r, rSegs, false)

export function parseShape(path: string, close = true): Shape {
  const s = new Shape()
  const tokens = path.match(PATH_CMD_RE) ?? []
  let [cmd, i] = ['M', 0]
  const n = () => Number(tokens[i++])
  while (i < tokens.length) {
    const tok = tokens[i]
    if (tok === 'M' || tok === 'L' || tok === 'Q' || tok === 'C' || tok === 'Z') {
      cmd = tok
      i++
      if (cmd === 'Z') {
        s.closePath()
      }
      continue
    }
    if (cmd === 'M') {
      s.moveTo(n(), n())
      cmd = 'L'
    } else if (cmd === 'L') {
      s.lineTo(n(), n())
    } else if (cmd === 'Q') {
      s.quadraticCurveTo(n(), n(), n(), n())
    } else if (cmd === 'C') {
      s.bezierCurveTo(n(), n(), n(), n(), n(), n())
    }
  }
  if (close) {
    s.closePath()
  }
  return s
}

interface ExtrudeOpts {
  center?: boolean
  translateZ?: number
  curveSegments?: number
  close?: boolean
}

export function extrudePath(
  path: string,
  depth: number,
  bevel: readonly [number, number, number] | null,
  opts?: ExtrudeOpts,
): ExtrudeGeometry {
  const geom = new ExtrudeGeometry(parseShape(path, opts?.close ?? true), {
    depth,
    bevelEnabled: bevel !== null,
    bevelThickness: bevel?.[0] ?? 0,
    bevelSize: bevel?.[1] ?? 0,
    bevelSegments: bevel?.[2] ?? 1,
    curveSegments: opts?.curveSegments ?? 10,
  })
  if (opts?.center) {
    geom.center()
  } else if (opts?.translateZ !== undefined) {
    geom.translate(0, 0, opts.translateZ)
  }
  return geom
}

export function lathes<K extends string>(
  strings: TemplateStringsArray,
  ...vals: unknown[]
): Record<K, LatheGeometry> {
  const out: Record<string, LatheGeometry> = {}
  for (const line of linesOf(strings, vals)) {
    const [key, spec, pts] = line.split('|').map((p) => p.trim())
    const [segs, phi0, phiLen] = spec.split(',').map(Number)
    out[key] = latheFromFlat(
      parseNums(pts),
      segs,
      Number.isNaN(phi0) ? undefined : phi0,
      Number.isNaN(phiLen) ? undefined : phiLen,
    )
  }
  return out as Record<K, LatheGeometry>
}

export function tubes<K extends string>(
  strings: TemplateStringsArray,
  ...vals: unknown[]
): Record<K, TubeGeometry> {
  const out: Record<string, TubeGeometry> = {}
  for (const line of linesOf(strings, vals)) {
    const [key, spec, pts] = line.split('|').map((p) => p.trim())
    const [tSeg, r, rSeg] = spec.split(',').map(Number)
    out[key] = tubeFromFlat(parseNums(pts), tSeg, r, rSeg)
  }
  return out as Record<K, TubeGeometry>
}

function parseExtrudeOpts(raw: string): ExtrudeOpts {
  const opts: ExtrudeOpts = {}
  for (const tok of raw.split(WS_RE).filter(Boolean)) {
    if (tok === 'c') {
      opts.center = true
    } else if (tok === 'o') {
      opts.close = false
    } else if (tok.startsWith('z=')) {
      opts.translateZ = Number(tok.slice(2))
    } else if (tok.startsWith('cs=')) {
      opts.curveSegments = Number(tok.slice(3))
    }
  }
  return opts
}

export function extrudes<K extends string>(
  strings: TemplateStringsArray,
  ...vals: unknown[]
): Record<K, ExtrudeGeometry> {
  const out: Record<string, ExtrudeGeometry> = {}
  for (const line of linesOf(strings, vals)) {
    const [key, depth, bev, flags, path] = line.split('|').map((p) => p.trim())
    const bevel = bev === '-' ? null : (bev.split(',').map(Number) as [number, number, number])
    out[key] = extrudePath(
      path,
      Number(depth),
      bevel,
      flags === '-' ? undefined : parseExtrudeOpts(flags),
    )
  }
  return out as Record<K, ExtrudeGeometry>
}

export function taperTubeAlongZ(opts: {
  flatPts: number[]
  tubularSegs: number
  radius: number
  radialSegs: number
  taperFn: (u: number, offset: V3) => V3
  zRange: [number, number]
}): BufferGeometry {
  const curve = new CatmullRomCurve3(vec3s(opts.flatPts))
  const geom = new TubeGeometry(curve, opts.tubularSegs, opts.radius, opts.radialSegs, false)
  const pos = geom.attributes.position
  const [z0, zSpan] = opts.zRange
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const u = Math.max(0, Math.min(1, (z - z0) / zSpan))
    const spine = curve.getPoint(u)
    const [ox, oy, oz] = opts.taperFn(u, [x - spine.x, y - spine.y, z - spine.z])
    pos.setXYZ(i, spine.x + ox, spine.y + oy, spine.z + oz)
  }
  geom.computeVertexNormals()
  return geom
}

export function createOrganicDisplacedSphere(
  radius: number,
  detail: number,
  [freqA, freqB, amp]: readonly [number, number, number],
  squashY = 1.0,
): BufferGeometry {
  return deformVerts(new IcosahedronGeometry(radius, detail), (x, y, z) => {
    const len = Math.max(0.0001, Math.hypot(x, y, z))
    const [nx, ny, nz] = [x / len, y / len, z / len]
    const n1 = Math.sin(nx * freqA + ny * 2.1) * Math.cos(nz * freqA - nx * 1.7)
    const n2 = Math.sin(ny * freqB + nz * 3.1) * Math.cos(nx * freqB + ny * 2.3)
    const scale = 1 + (n1 * 0.65 + n2 * 0.35) * amp
    return [x * scale, y * scale * squashY, z * scale]
  })
}

const cosFalloff = (d: number, lim: number) => (d < lim ? Math.cos((d / lim) * Math.PI * 0.5) : 0)

export function buildBossSkullGeom(): BufferGeometry {
  return deformVerts(new SphereGeometry(0.36, 24, 18), (px, py, pz) => {
    let [x, y, z] = [px, py * 1.12, pz]
    const len = Math.max(0.0001, Math.hypot(px, py, pz))
    const [nx, ny, nz] = [px / len, py / len, pz / len]
    if (ny < 0) {
      x *= 1 - Math.abs(ny) * 0.34
      z *= 1 - Math.abs(ny) * 0.18
    } else {
      z += ny * 0.04
    }
    if (nz < -0.15) {
      const fw = Math.min(1, (-nz - 0.15) / 0.65)
      z -= cosFalloff(Math.abs(ny - (0.22 - Math.abs(nx) * 0.14)), 0.18) * 0.085 * fw
      const eye = Math.min(Math.hypot(nx + 0.34, ny - 0.03), Math.hypot(nx - 0.34, ny - 0.03))
      z += cosFalloff(eye, 0.25) * 0.12 * fw
      const cheek = Math.min(Math.hypot(nx + 0.56, ny + 0.16), Math.hypot(nx - 0.56, ny + 0.16))
      const flare = cosFalloff(cheek, 0.26) * 0.075 * fw
      x += Math.sign(nx) * flare
      z -= flare * 0.55
      z += cosFalloff(Math.hypot(nx * 1.4, ny + 0.22), 0.16) * 0.095 * fw
      x -= Math.sign(nx) * cosFalloff(Math.hypot(Math.abs(nx) - 0.72, ny - 0.1), 0.26) * 0.055
      if (ny < -0.34 && Math.abs(nx) < 0.42) {
        z -= 0.035 * fw + Math.sin(nx * 28) * 0.014
      }
    }
    return [x, y, z]
  })
}
