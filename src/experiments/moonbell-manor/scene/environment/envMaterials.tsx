import type { ThreeElements } from '@react-three/fiber'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { createElement, type ReactNode, type Ref, type RefObject, useEffect, useRef } from 'react'
import {
  BufferGeometry,
  type CanvasTexture,
  type Group,
  type InstancedMesh,
  type Material,
  type Mesh,
  type MeshBasicMaterial,
  type Texture,
  Object3D as ThreeObject3D,
} from 'three'
import {
  disposeResources,
  type MatBasicProps,
  type MatStdProps,
  type Vec3,
} from '../../../shared/scene/meshParts.tsx'
import { createSculptedLathe, createTaperedTube, pleatLathe } from '../geometries/primitives.ts'

export interface WoodProps {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}

const GEO_TAG = {
  box: 'boxGeometry',
  cyl: 'cylinderGeometry',
  sph: 'sphereGeometry',
  tor: 'torusGeometry',
  arc: 'torusGeometry',
  con: 'coneGeometry',
  plane: 'planeGeometry',
  cap: 'capsuleGeometry',
  rng: 'ringGeometry',
  cir: 'circleGeometry',
  oct: 'octahedronGeometry',
  ico: 'icosahedronGeometry',
} as const
export type ShapeKind = keyof typeof GEO_TAG
type ShArgs = readonly (number | boolean | undefined)[]
export type Phys = ThreeElements['meshPhysicalMaterial']
export type MatOrPhys = MatStdProps | Phys
export type MOpt = MatOrPhys | number | readonly [number, number?, string?]
type Pts = readonly (Vec3 | readonly [number, number])[] | readonly number[]
export type PartExtra =
  | Omit<GeoMeshSpec, 'geo' | 'sh'>
  | Vec3
  | boolean
  | readonly [Vec3, boolean?, (Vec3 | number)?]

function buildPart(
  s: BufferGeometry | readonly [ShapeKind, ShArgs | number],
  matObj: Pick<GeoMeshSpec, 'mat' | 'basic'>,
  pos?: Vec3,
  extra?: PartExtra,
): GeoMeshSpec {
  let o: Partial<GeoMeshSpec> = {}
  if (typeof extra === 'boolean') {
    o = { castShadow: extra }
  } else if (Array.isArray(extra)) {
    o =
      typeof extra[0] === 'number'
        ? { rot: extra as Vec3 }
        : {
            rot: extra[0],
            ...(extra[1] ? { castShadow: true } : {}),
            ...(extra[2] === undefined ? {} : { scale: extra[2] }),
          }
  } else if (extra) {
    o = extra as Partial<GeoMeshSpec>
  }
  const p = pos ?? o.pos
  const geoPart =
    s instanceof BufferGeometry
      ? { geo: s }
      : { sh: [s[0], typeof s[1] === 'number' ? [s[1], 0] : s[1]] as const }
  return { ...geoPart, ...matObj, ...o, ...(p ? { pos: p } : {}) }
}

const mk =
  (kind: ShapeKind) =>
  (pos: Vec3 | undefined, args: ShArgs | number, mat?: MatOrPhys, ex?: PartExtra) =>
    buildPart([kind, args], mat ? { mat } : {}, pos, ex)

function mOpt(o: MOpt | undefined, d: number): Phys {
  if (typeof o === 'number') {
    return { roughness: o }
  }
  if (o && '0' in o) {
    return {
      roughness: o[0],
      ...(o[1] === undefined ? {} : { bumpScale: o[1] }),
      ...(o[2] ? { color: o[2] } : {}),
    }
  }
  return { roughness: d, ...o }
}

const met = (
  color: string,
  metalness = 0.85,
  roughness = 0.25,
  opts?: MatStdProps,
): MatStdProps => ({
  color,
  metalness,
  roughness,
  ...opts,
})
const bumpMat = (
  [defBump, defRough]: readonly [number, number],
  map: CanvasTexture,
  bumpMap?: CanvasTexture,
  opts?: MOpt,
): MatStdProps => ({
  map,
  ...(bumpMap ? { bumpMap, bumpScale: defBump } : {}),
  ...mOpt(opts, defRough),
})
const wood = (map: CanvasTexture, bump?: CanvasTexture, opts?: MOpt) =>
  bumpMat([0.03, 0.62], map, bump, opts)
const stone = (map: CanvasTexture, bump?: CanvasTexture, opts?: MOpt) =>
  bumpMat([0.05, 0.82], map, bump, opts)

export const env = {
  rx90: [-Math.PI / 2, 0, 0] as Vec3,
  rxp90: [Math.PI / 2, 0, 0] as Vec3,
  ry90: [0, Math.PI / 2, 0] as Vec3,
  ryn90: [0, -Math.PI / 2, 0] as Vec3,
  ry180: [0, Math.PI, 0] as Vec3,
  rz90: [0, 0, Math.PI / 2] as Vec3,
  s2: [-1, 1] as const,
  cr: { castShadow: true, receiveShadow: true } as const,
  brass: met('#c89643', 0.86, 0.24),
  amberBrass: met('#b45309', 0.86, 0.22),
  goldBrass: met('#d97706', 0.88, 0.22),
  brightBrass: met('#deb04c', 0.88, 0.2),
  gold: met('#deb04c', 0.86, 0.22, { envMapIntensity: 1.3 }),
  gold84: met('#deb04c', 0.84, 0.24, { envMapIntensity: 1.25 }),
  silver: met('#cbd5e1', 0.86, 0.2, { envMapIntensity: 1.35 }),
  iron: met('#211c2b', 0.82, 0.35),
  darkIron: met('#272034', 0.82, 0.34),
  flame: { color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.6, roughness: 0.26 },
  mat: (color: string, roughness = 0.7, opts?: MatStdProps): MatStdProps => ({
    color,
    roughness,
    ...opts,
  }),
  met,
  std: (color: string, m: number, r: number, envMapIntensity = 1.3) =>
    met(color, m, r, { envMapIntensity }),
  glow: (color: string, emissive: string, emissiveIntensity: number, opts?: MOpt): Phys => ({
    color,
    emissive,
    emissiveIntensity,
    ...mOpt(opts, 0.28),
  }),
  texGlow: (
    map: Texture,
    emissive: string,
    emissiveIntensity: number,
    roughness = 0.44,
  ): MatStdProps => ({ map, emissiveMap: map, emissive, emissiveIntensity, roughness }),
  tex: (map: CanvasTexture, opts?: MOpt): MatStdProps => ({ map, ...mOpt(opts, 0.7) }),
  wood,
  stone,
  wd: (p: WoodProps) => (opts?: MOpt) => wood(p.woodTex, p.woodBump, opts),
  st: (map: CanvasTexture, bump?: CanvasTexture) => (opts?: MOpt) => stone(map, bump, opts),
  glass: (color: string, opacity: number, opts?: Phys): Phys => ({
    color,
    transparent: true,
    opacity,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 0.9,
    depthWrite: false,
    ...opts,
  }),
  velvet: (
    color: string,
    roughness: number,
    sheenColor: string,
    opts: number | Phys = 0.58,
  ): Phys => ({
    color,
    roughness,
    sheen: typeof opts === 'number' ? opts : 0.58,
    sheenRoughness: 0.58,
    sheenColor,
    ...(typeof opts === 'number' ? {} : opts),
  }),
  sheen: (map: Texture, sheenColor: string, ex: Phys = {}): Phys => ({
    map,
    roughness: 0.62,
    metalness: 0.04,
    sheen: 0.58,
    sheenRoughness: 0.6,
    sheenColor,
    ...ex,
  }),
  fade: (color: string, opacity: number, ex?: MatBasicProps): MatBasicProps => ({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    ...ex,
  }),
  pt: (color: string, intensity: number, distance: number, position: Vec3) => ({
    color,
    intensity,
    distance,
    decay: 1.8,
    position,
    castShadow: false,
  }),
  corners: <T,>(x: number, z: number, fn: (px: number, pz: number) => T | T[]): T[] =>
    [-x, x].flatMap((px) => [-z, z].flatMap((pz) => fn(px, pz))),
  symX: (x: number, part: GeoMeshSpec): GeoMeshSpec[] =>
    [-x, x].map((sx) => ({ ...part, pos: [sx, part.pos?.[1] ?? 0, part.pos?.[2] ?? 0] })),
  ringA: (n: number, offset = 0) =>
    Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + offset),
  tube: (
    pts: Pts,
    radiusStart: number,
    radiusEnd: number,
    [tubularSegments, radialSegments]: readonly [number, number],
  ) =>
    createTaperedTube({
      points: pts as readonly [number, number, number][] | readonly number[],
      radiusStart,
      radiusEnd,
      tubularSegments,
      radialSegments,
    }),
  lathe: (pts: Pts, opts?: Parameters<typeof createSculptedLathe>[1]) =>
    createSculptedLathe(pts as readonly [number, number][] | readonly number[], opts),
  pleat: pleatLathe,
  g: (geo: BufferGeometry, pos?: Vec3, mat?: MatOrPhys, ex?: PartExtra) =>
    buildPart(geo, mat ? { mat } : {}, pos, ex),
  sh: (k: ShapeKind, args: ShArgs | number, pos?: Vec3, ex?: PartExtra) =>
    buildPart([k, args], {}, pos, ex),
  b: (s: readonly [ShapeKind, ShArgs], basic: MatBasicProps, pos?: Vec3, ex?: PartExtra) =>
    buildPart(s, { basic }, pos, ex),
  box: mk('box'),
  cyl: mk('cyl'),
  sph: mk('sph'),
  tor: mk('tor'),
  con: mk('con'),
  plane: mk('plane'),
  cap: mk('cap'),
  rng: mk('rng'),
  oct: mk('oct'),
  cir: mk('cir'),
  arc: mk('arc'),
  ico: mk('ico'),
} as const

export type { GeoMeshSpec as PartSpec }

export const useDispose = (bag: Record<string, { dispose: () => void }>) =>
  useEffect(() => () => disposeResources(Object.values(bag)), [bag])

const _dummy = new ThreeObject3D()

export function setInstMatrix(
  mesh: InstancedMesh,
  idx: number,
  pos: Vec3,
  opts?: { rot?: Vec3; scale?: Vec3 },
) {
  _dummy.position.set(...pos)
  _dummy.rotation.set(...(opts?.rot ?? [0, 0, 0]))
  _dummy.scale.set(...(opts?.scale ?? [1, 1, 1]))
  _dummy.updateMatrix()
  mesh.setMatrixAt(idx, _dummy.matrix)
}

export function useInstancedFrame(
  count: number,
  update: (dummy: ThreeObject3D, i: number, t: number) => void,
) {
  const ref = useRef<InstancedMesh>(null)
  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const t = clock.getElapsedTime()
    for (let i = 0; i < count; i++) {
      update(_dummy, i, t)
      _dummy.updateMatrix()
      mesh.setMatrixAt(i, _dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return ref
}

const SWARM_GEO = {
  octa: <octahedronGeometry args={[1, 0]} />,
  box: <boxGeometry args={[1, 1, 1]} />,
  sphere: <sphereGeometry args={[1, 8, 8]} />,
}

/** Instanced particle swarm driven by a per-frame matrix callback. */
export function OctaSwarm(p: {
  count: number
  color: string
  kind?: 'octa' | 'box' | 'sphere'
  opacity?: number
  roughness?: number
  emissive?: string
  emissiveIntensity?: number
  update: (dummy: ThreeObject3D, i: number, t: number) => void
}) {
  const ref = useInstancedFrame(p.count, p.update)
  const tr =
    p.opacity === undefined ? {} : { transparent: true, opacity: p.opacity, depthWrite: false }
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, p.count]} frustumCulled={false}>
      {SWARM_GEO[p.kind ?? 'octa']}
      {p.emissive ? (
        <meshStandardMaterial
          color={p.color}
          emissive={p.emissive}
          emissiveIntensity={p.emissiveIntensity ?? 1}
          {...(p.roughness === undefined ? tr : { ...tr, roughness: p.roughness })}
        />
      ) : (
        <meshBasicMaterial color={p.color} {...tr} />
      )}
    </instancedMesh>
  )
}

/** Positioned/rotated group wrapper around GeoMeshes/children. */
export const GroupParts = (p: {
  gRef?: Ref<Group>
  pos?: Vec3
  rot?: Vec3
  scale?: Vec3 | number
  visible?: boolean
  parts?: readonly GeoMeshSpec[]
  defaultMat?: MatOrPhys
  castShadow?: boolean
  children?: ReactNode
}) => (
  <group ref={p.gRef} position={p.pos} rotation={p.rot} scale={p.scale} visible={p.visible}>
    {p.parts ? (
      <GeoMeshes items={p.parts} defaultMat={p.defaultMat} castShadow={p.castShadow} />
    ) : null}
    {p.children}
  </group>
)

export const FixedGroup = (p: {
  pos?: Vec3
  rot?: Vec3
  col?: Vec3
  cylCol?: readonly [number, number]
  colPos?: Vec3
  parts?: readonly GeoMeshSpec[]
  defaultMat?: MatOrPhys
  children?: ReactNode
}) => (
  <RigidBody type="fixed" colliders={false} position={p.pos} rotation={p.rot}>
    {p.col ? (
      <CuboidCollider args={[...p.col]} position={p.colPos} friction={0} restitution={0} />
    ) : null}
    {p.cylCol ? (
      <CylinderCollider args={[...p.cylCol]} position={p.colPos} friction={0} restitution={0} />
    ) : null}
    <GroupParts parts={p.parts} defaultMat={p.defaultMat}>
      {p.children}
    </GroupParts>
  </RigidBody>
)

export type GeoMeshSpec = Readonly<
  Partial<{
    key: string | number
    ref: RefObject<Mesh | null>
    matRef: RefObject<MeshBasicMaterial | null>
    geo: BufferGeometry
    sh: readonly [ShapeKind, ShArgs]
    pos: Vec3
    rot: Vec3
    scale: Vec3 | number
    mat: MatOrPhys
    basic: MatBasicProps
    material: Material
    castShadow: boolean
    receiveShadow: boolean
    renderOrder: number
    visible: boolean
  }>
>

function renderMatNode(m: GeoMeshSpec, defaultMat?: MatOrPhys) {
  if (m.material) {
    return null
  }
  if (m.basic) {
    return <meshBasicMaterial ref={m.matRef} {...m.basic} />
  }
  const merged = m.mat ?? defaultMat
  return merged && ('sheen' in merged || 'clearcoat' in merged) ? (
    <meshPhysicalMaterial {...(merged as Phys)} />
  ) : (
    <meshStandardMaterial {...(merged as MatStdProps)} />
  )
}

/** Renders custom BufferGeometry or primitive meshes from compact specs. */
export const GeoMeshes = (p: {
  items?: readonly GeoMeshSpec[]
  parts?: readonly GeoMeshSpec[]
  defaultMat?: MatOrPhys
  castShadow?: boolean
}) => (
  <>
    {(p.items ?? p.parts ?? []).map((m, i) => (
      <mesh
        key={m.key ?? i}
        ref={m.ref}
        geometry={m.geo}
        material={m.material}
        position={m.pos}
        rotation={m.rot}
        scale={m.scale}
        castShadow={m.castShadow ?? p.castShadow}
        receiveShadow={m.receiveShadow}
        renderOrder={m.renderOrder}
        visible={m.visible}
      >
        {!m.geo && m.sh ? createElement(GEO_TAG[m.sh[0]], { args: m.sh[1] }) : null}
        {renderMatNode(m, p.defaultMat)}
      </mesh>
    ))}
  </>
)
