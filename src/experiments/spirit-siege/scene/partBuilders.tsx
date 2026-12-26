import type { ReactNode } from 'react'
import {
  type BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Material,
  type Side,
  type Texture,
} from 'three'
import {
  type MatBasicProps,
  type MatStdProps,
  type MeshPartSpec,
  MeshParts,
  type Vec3,
} from '../../shared/scene/meshParts.tsx'
import { getSharedModelAssets } from './assets/index.ts'

const HPI = Math.PI / 2
const SIGNS = [-1, 1] as const
const QUADRANTS: readonly [number, number][] = [
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
]
const LINE_RE = /\r?\n/u
const WS_RE = /\s+/u
const TOK_RE = /^@@OBJ:(?<idx>\d+)@@$/u
const ROW_GEO: Record<string, string> = {
  b: 'box',
  c: 'cyl',
  s: 'sphere',
  n: 'cone',
  t: 'torus',
  p: 'capsule',
  pl: 'plane',
  rg: 'ring',
}
const BASIC_GEO: Record<string, string> = { bs: 'sphere', bb: 'box', bp: 'plane', br: 'ring' }
const MAT_NUM_KEYS: Record<string, string> = {
  r: 'roughness',
  m: 'metalness',
  b: 'bumpScale',
  ei: 'emissiveIntensity',
  o: 'opacity',
}

type MatDef = (MatStdProps & { side?: Side }) | Material
type MatMap = Record<string, MatDef> | readonly MatDef[]

interface GmSpec {
  g: BufferGeometry
  pos?: Vec3
  rot?: Vec3
  scale?: Vec3 | number
  mat?: MatDef
  castShadow?: boolean
  receiveShadow?: boolean
}

const TOK_VAL: Record<string, ['depthWrite' | 'side' | 'flatShading', boolean | Side]> = {
  dw: ['depthWrite', false],
  ds: ['side', DoubleSide],
  f: ['flatShading', true],
}

function applyMatTokens(out: Record<string, unknown>, tokens: readonly string[]) {
  for (const raw of tokens) {
    const t = raw.trim()
    if (!t) {
      continue
    }
    if (TOK_VAL[t]) {
      out[TOK_VAL[t][0]] = TOK_VAL[t][1]
    } else if (t.startsWith('c=') || t.startsWith('e=')) {
      out[t[0] === 'c' ? 'color' : 'emissive'] = t.slice(2)
    } else if (t.startsWith('op=')) {
      out.transparent = true
      out.opacity = Number(t.slice(3))
    } else {
      const eq = t.indexOf('=')
      const k = eq > 0 ? MAT_NUM_KEYS[t.slice(0, eq)] : undefined
      if (k) {
        out[k] = Number(t.slice(eq + 1))
      }
    }
  }
}

function parseMatSpec(spec: string, basic = false): MatDef {
  const parts = spec.split(',')
  const head = parts[0].trim()
  const baseMats = getMats() as Record<string, MatStdProps>
  let out: Record<string, unknown>
  let rest = parts.slice(1)
  if (head.startsWith('#')) {
    out = basic ? { color: head } : { color: head, roughness: 0.78, metalness: 0 }
  } else {
    const col = head.indexOf(':')
    const baseKey = col >= 0 ? head.slice(0, col).trim() : head
    out = { ...(baseMats[baseKey] ?? {}) }
    if (col >= 0) {
      rest = [head.slice(col + 1), ...rest]
    }
  }
  applyMatTokens(out, rest)
  return out as MatStdProps
}

const baseMatMap = () => getMats() as Record<string, MatStdProps>

const mt = (spec: string): Record<string, MatDef> => {
  const out: Record<string, MatDef> = {}
  const baseMats = baseMatMap()
  for (const row of spec.split('|')) {
    const eq = row.indexOf('=')
    if (eq > 0) {
      const [k, v] = [row.slice(0, eq).trim(), row.slice(eq + 1).trim()]
      out[k] = baseMats[v] ?? parseMatSpec(v)
    }
  }
  return out
}

const shadowFlags = (sh?: number) => ({
  ...(sh === 1 || sh === 3 ? { castShadow: true } : {}),
  ...(sh === 2 || sh === 3 ? { receiveShadow: true } : {}),
})
const lookupMapMat = (mat: string, map?: MatMap): MatDef | undefined => {
  if (Array.isArray(map) && mat.startsWith('#')) {
    const idx = Number(mat.slice(1))
    if (Number.isInteger(idx) && idx >= 0 && idx < map.length) {
      return map[idx]
    }
  }
  return (map as Record<string, MatDef> | undefined)?.[mat]
}
const resolveMat = (mat: MatDef | string | undefined, map?: MatMap): MatDef | undefined => {
  if (typeof mat !== 'string') {
    return mat
  }
  const found = lookupMapMat(mat, map) ?? baseMatMap()[mat]
  if (found) {
    return found
  }
  return mat.startsWith('#') || mat.includes(':') || mat.includes(',')
    ? parseMatSpec(mat)
    : undefined
}
const resolveBasicMat = (
  mat: MatDef | MatBasicProps | string | undefined,
  map?: MatMap,
): MatBasicProps | MatDef => {
  if (typeof mat !== 'string') {
    return mat ?? { color: '#ffffff' }
  }
  return lookupMapMat(mat, map) ?? (mat.startsWith('#') ? parseMatSpec(mat, true) : { color: mat })
}

function Gm({ g, pos, rot, scale, mat, castShadow, receiveShadow }: GmSpec) {
  const isMat = mat instanceof Material
  return (
    <mesh
      geometry={g}
      position={pos}
      rotation={rot}
      scale={scale}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      {...(isMat ? { material: mat } : {})}
    >
      {isMat ? null : <meshStandardMaterial {...mat} />}
    </mesh>
  )
}

const REBASE_RE = /@@OBJ:(?<idx>\d+)@@/gu

export interface PartFragment {
  readonly isPartFrag: true
  readonly src: string
  readonly objs: unknown[]
}

function appendTagVal(v: unknown, out: { src: string; objs: unknown[] }): void {
  if (v === false || v === null || v === undefined) {
    return
  }
  if (Array.isArray(v)) {
    if (v.length > 0 && typeof v[0] === 'number') {
      out.src += v.join(',')
      return
    }
    for (const item of v) {
      if (item !== false && item !== null && item !== undefined) {
        appendTagVal(item, out)
        out.src += '\n'
      }
    }
    return
  }
  if (typeof v === 'object' && 'isPartFrag' in v) {
    const frag = v as PartFragment
    const base = out.objs.length
    out.src += frag.src.replace(REBASE_RE, (_, idx: string) => `@@OBJ:${base + Number(idx)}@@`)
    out.objs.push(...frag.objs)
    return
  }
  if (typeof v === 'object') {
    out.src += `@@OBJ:${out.objs.length}@@`
    out.objs.push(v)
    return
  }
  out.src += String(v)
}

function joinPartTag(strings: TemplateStringsArray, vals: unknown[]) {
  const out = { src: '', objs: [] as unknown[] }
  for (let i = 0; i < strings.length; i++) {
    out.src += strings[i]
    if (i < vals.length) {
      appendTagVal(vals[i], out)
    }
  }
  return out
}

const fragTag = (strings: TemplateStringsArray, ...vals: unknown[]): PartFragment => ({
  isPartFrag: true,
  ...joinPartTag(strings, vals),
})

const tokOr = <T,>(
  raw: string | undefined,
  objs: unknown[],
  parse: (val: string) => T,
): T | undefined => {
  if (!raw || raw === '-') {
    return undefined
  }
  const match = TOK_RE.exec(raw)
  return match?.groups ? (objs[Number(match.groups.idx)] as T) : parse(raw)
}
const numList = (raw: string) => raw.split(',').map(Number)
const parseScale = (raw: string) =>
  raw.includes(',') ? (numList(raw) as unknown as Vec3) : Number(raw)

interface PartContext {
  objs: unknown[]
  mats?: MatMap
  out: ReactNode[]
  batch: MeshPartSpec[]
  k: number
  flush: () => void
}
interface ParsedRow {
  kind: string
  argStr: string
  pos?: Vec3
  mat?: MatDef | MatBasicProps | string
  rot?: Vec3
  sh?: number
  scale?: Vec3 | number
}

function pushCustomPart(row: ParsedRow, ctx: PartContext): boolean {
  const { kind, argStr, pos, mat, rot, sh, scale } = row
  const mStd = resolveMat(mat as MatDef | string | undefined, ctx.mats)
  if (kind === 'g') {
    ctx.flush()
    const geom = tokOr<BufferGeometry>(argStr, ctx.objs, () => {
      throw new Error('Missing geometry')
    })
    if (geom) {
      ctx.out.push(
        <Gm
          key={`gm-${ctx.k++}`}
          g={geom}
          pos={pos}
          rot={rot}
          scale={scale}
          mat={mStd}
          {...shadowFlags(sh)}
        />,
      )
    }
    return true
  }
  if (kind === 'ci' || kind === 'bi' || kind === 'o') {
    ctx.flush()
    const nums = numList(argStr)
    const isBasic = kind === 'bi'
    ctx.out.push(
      <mesh
        key={`${kind}-${ctx.k++}`}
        position={pos}
        rotation={kind === 'o' ? rot : (rot ?? [-HPI, 0, 0])}
      >
        {kind === 'o' ? (
          <octahedronGeometry args={nums as [number, number]} />
        ) : (
          <circleGeometry args={nums as [number, number?]} />
        )}
        {isBasic ? (
          <meshBasicMaterial color={typeof mat === 'string' ? mat : '#ffffff'} />
        ) : (
          <meshStandardMaterial {...(mStd as MatStdProps)} />
        )}
      </mesh>,
    )
    return true
  }
  return false
}

function parseLineInto(line: string, ctx: PartContext) {
  const cols = line.split('|').map((c) => c.trim())
  const sp = cols[0].search(WS_RE)
  const row: ParsedRow = {
    kind: sp < 0 ? cols[0] : cols[0].slice(0, sp),
    argStr: sp < 0 ? '' : cols[0].slice(sp).trim(),
    pos: tokOr(cols[1], ctx.objs, (raw) => numList(raw) as unknown as Vec3),
    mat: tokOr<MatDef | MatBasicProps | string>(cols[2], ctx.objs, (raw) => raw),
    rot: tokOr(cols[3], ctx.objs, (raw) => numList(raw) as unknown as Vec3),
    sh: cols[4] && cols[4] !== '-' ? Number(cols[4]) : undefined,
    scale: tokOr<Vec3 | number>(cols[5], ctx.objs, parseScale),
  }
  if (pushCustomPart(row, ctx)) {
    return
  }
  const spec: Record<string, unknown> = {
    ...(row.sh ? shadowFlags(row.sh) : {}),
    ...(row.pos ? { pos: row.pos } : {}),
    ...(row.rot ? { rot: row.rot } : {}),
    ...(row.scale === undefined ? {} : { scale: row.scale }),
  }
  const args = row.argStr ? numList(row.argStr) : []
  const basicKey = BASIC_GEO[row.kind]
  if (basicKey) {
    spec[basicKey] = args
    spec.basic = resolveBasicMat(row.mat, ctx.mats)
  } else {
    spec[ROW_GEO[row.kind] ?? 'box'] = args
    const resolved = resolveMat(row.mat as MatDef | string | undefined, ctx.mats)
    if (resolved) {
      spec.mat = resolved
    }
  }
  ctx.batch.push(spec as unknown as MeshPartSpec)
}

function parsePartTag(strings: TemplateStringsArray, vals: unknown[], mats?: MatMap): ReactNode {
  const { src, objs } = joinPartTag(strings, vals)
  const ctx: PartContext = {
    objs,
    mats,
    out: [],
    batch: [],
    k: 0,
    flush() {
      if (ctx.batch.length > 0) {
        ctx.out.push(<MeshParts key={`r-${ctx.k++}`} parts={ctx.batch} />)
        ctx.batch = []
      }
    },
  }
  for (const rawLine of src.split(LINE_RE)) {
    const line = rawLine.trim()
    if (line) {
      parseLineInto(line, ctx)
    }
  }
  ctx.flush()
  return <>{ctx.out}</>
}

const m =
  (mats?: MatMap) =>
  (strings: TemplateStringsArray, ...vals: unknown[]) =>
    parsePartTag(strings, vals, mats)
const x = (strings: TemplateStringsArray, ...vals: unknown[]) => parsePartTag(strings, vals)

let cachedSoftShadowTex: CanvasTexture | null = null
export function getSoftShadowTex(): CanvasTexture | null {
  if (cachedSoftShadowTex) {
    return cachedSoftShadowTex
  }
  if (typeof document === 'undefined') {
    return null
  }
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (!ctx) {
    return null
  }
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
  grad.addColorStop(0, 'rgba(2, 6, 18, 0.88)')
  grad.addColorStop(0.52, 'rgba(2, 6, 18, 0.42)')
  grad.addColorStop(0.84, 'rgba(2, 6, 18, 0.10)')
  grad.addColorStop(1, 'rgba(2, 6, 18, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  cachedSoftShadowTex = new CanvasTexture(c)
  cachedSoftShadowTex.needsUpdate = true
  return cachedSoftShadowTex
}

const Sh = ({
  r,
  y = 0.025,
  op = 0.4,
  segs = 18,
}: {
  r: number
  y?: number
  op?: number
  segs?: number
}) => {
  const map = getSoftShadowTex()
  return (
    <mesh position={[0, y, 0]} rotation={[-HPI, 0, 0]} raycast={() => null}>
      <circleGeometry args={[r * 1.12, segs]} />
      <meshBasicMaterial
        color={map ? '#ffffff' : '#020617'}
        map={map ?? undefined}
        transparent
        opacity={op}
        depthWrite={false}
      />
    </mesh>
  )
}

const brassMat = (map: Texture, roughness = 0.24, metalness = 0.84): MatStdProps => ({
  map,
  metalness,
  roughness,
})
const metalMat = (
  map: Texture,
  color: string,
  metalness = 0.76,
  roughness = 0.34,
): MatStdProps => ({ map, color, metalness, roughness })
const em = (
  color: string,
  emissive: string,
  emissiveIntensity = 1.6,
  extra?: MatStdProps,
): MatStdProps => ({ color, emissive, emissiveIntensity, ...extra })
const std = (color: string, roughness = 0.78, metalness = 0, extra?: MatStdProps): MatStdProps => ({
  color,
  roughness,
  metalness,
  ...extra,
})

function buildMats() {
  const a = getSharedModelAssets()
  const t = (map: Texture, roughness?: number, extra?: MatStdProps): MatStdProps => ({
    map,
    ...(roughness === undefined ? {} : { roughness }),
    ...extra,
  })
  const b = (map: Texture, r: number, bumpMap?: Texture, bs = 0.05) =>
    t(map, r, { metalness: 0, ...(bumpMap ? { bumpMap, bumpScale: bs } : {}) })
  return {
    st: b(a.stoneTex, 0.88),
    stB: b(a.stoneTex, 0.88, a.stoneBump),
    st82: t(a.stoneTex, 0.82),
    moss: b(a.mossStoneTex, 0.9, a.stoneBump),
    wd: b(a.woodTex, 0.82),
    wdB: b(a.woodTex, 0.82, a.woodBump),
    pl: t(a.plasterTrimTex, 0.74, { color: '#cbd5e1' }),
    plM: t(a.plasterTrimTex, 0.76, { color: '#a4b0c2' }),
    slate: t(a.slateRoofTex, 0.76, { bumpMap: a.slateRoofBump, bumpScale: 0.04 }),
    ir: metalMat(a.wroughtIronTex, '#242736', 0.78, 0.34),
    br: brassMat(a.brassTex),
    bn: t(a.boneTex, 0.68),
    mt: metalMat(a.metalTex, '#94a3b8', 0.78, 0.32),
    bk: t(a.barkTex, 0.9, { bumpMap: a.barkBump, bumpScale: 0.06 }),
    porc: t(a.porcelainTex, 0.32, { metalness: 0.06 }),
    clock: t(a.clockFaceTex),
    cloth: t(a.ghostClothTex),
    velvet: t(a.velvetTex),
    mantle: t(a.bossMantleTex),
    furnace: t(a.ironFurnaceTex),
    sail: { map: a.shipSailTex, emissiveMap: a.shipSailTex } as MatStdProps,
  }
}

let cachedMats: ReturnType<typeof buildMats> | null = null
const getMats = () => {
  cachedMats ??= buildMats()
  return cachedMats
}

const s = <T,>(fn: (s: -1 | 1) => T): T[] => [fn(-1), fn(1)]
const sF = <T,>(fn: (s: -1 | 1) => T[]): T[] => [...fn(-1), ...fn(1)]
const q = <T,>(fn: (sx: number, sz: number) => T): T[] => QUADRANTS.map(([sx, sz]) => fn(sx, sz))
const qF = <T,>(fn: (sx: number, sz: number) => T[]): T[] =>
  QUADRANTS.flatMap(([sx, sz]) => fn(sx, sz))
const rN = <T,>(n: number, fn: (i: number, a: number, c: number, s: number) => T, off = 0): T[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n + off
    return fn(i, a, Math.cos(a), Math.sin(a))
  })
const rF = <T,>(n: number, fn: (i: number, a: number, c: number, s: number) => T[], off = 0): T[] =>
  rN(n, fn, off).flat()

export const P = {
  HPI,
  SIGNS,
  QUADRANTS,
  em,
  std,
  Gm,
  m,
  mt,
  t: fragTag,
  x,
  Sh,
  s,
  sF,
  q,
  qF,
  rN,
  rF,
  brassMat,
  metalMat,
  getMats,
} as const
