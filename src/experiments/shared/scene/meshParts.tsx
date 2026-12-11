import type { ThreeElements } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Wrapping } from 'three'

export type Vec3 = readonly [number, number, number]
export type MatStdProps = ThreeElements['meshStandardMaterial']
export type MatBasicProps = ThreeElements['meshBasicMaterial']

export interface MeshPartSpec {
  readonly key?: string | number | undefined
  readonly pos?: Vec3 | undefined
  readonly rot?: Vec3 | undefined
  readonly scale?: Vec3 | number | undefined
  readonly box?: readonly [number, number, number] | undefined
  readonly sphere?: readonly [number, number?, number?] | undefined
  readonly cyl?: readonly [number, number, number, number?] | undefined
  readonly cone?: readonly [number, number, number?] | undefined
  readonly capsule?: readonly [number, number, number?, number?] | undefined
  readonly torus?: readonly [number, number, number?, number?] | undefined
  readonly plane?: readonly [number, number] | undefined
  readonly ring?: readonly [number, number, number?] | undefined
  readonly mat?: MatStdProps | undefined
  readonly basic?: MatBasicProps | undefined
  readonly castShadow?: boolean | undefined
  readonly receiveShadow?: boolean | undefined
}

function PartGeo({ p }: { readonly p: MeshPartSpec }) {
  if (p.box) {
    return <boxGeometry args={p.box} />
  }
  if (p.sphere) {
    return <sphereGeometry args={p.sphere} />
  }
  if (p.cyl) {
    return <cylinderGeometry args={p.cyl} />
  }
  if (p.cone) {
    return <coneGeometry args={p.cone} />
  }
  if (p.capsule) {
    return <capsuleGeometry args={p.capsule} />
  }
  if (p.torus) {
    return <torusGeometry args={p.torus} />
  }
  if (p.plane) {
    return <planeGeometry args={p.plane} />
  }
  return p.ring ? <ringGeometry args={p.ring} /> : null
}

/** Renders compact data-driven R3F primitive meshes with identical Three.js output. */
export function MeshParts(props: {
  readonly parts: readonly MeshPartSpec[]
  readonly defaultMat?: MatStdProps | undefined
  readonly castShadow?: boolean | undefined
  readonly receiveShadow?: boolean | undefined
}) {
  const { parts, defaultMat, castShadow = false, receiveShadow = false } = props
  return (
    <>
      {parts.map((p, i) => (
        <mesh
          key={p.key ?? i}
          {...(p.pos ? { position: p.pos } : {})}
          {...(p.rot ? { rotation: p.rot } : {})}
          {...(p.scale === undefined ? {} : { scale: p.scale })}
          {...((p.castShadow ?? castShadow) ? { castShadow: true } : {})}
          {...((p.receiveShadow ?? receiveShadow) ? { receiveShadow: true } : {})}
        >
          <PartGeo p={p} />
          {p.basic ? (
            <meshBasicMaterial {...p.basic} />
          ) : (
            <meshStandardMaterial {...defaultMat} {...p.mat} />
          )}
        </mesh>
      ))}
    </>
  )
}

export function disposeResources(
  resources: Iterable<{ dispose: () => void } | null | undefined>,
): void {
  for (const item of resources) {
    item?.dispose()
  }
}

export interface CanvasTextureOptions {
  readonly repeat?: readonly [number, number] | undefined
  readonly wrap?: Wrapping | undefined
  readonly srgb?: boolean | undefined
}

export function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: CanvasTextureOptions,
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    draw(ctx, width, height)
  }
  const tex = new CanvasTexture(canvas)
  if (opts?.wrap !== undefined) {
    tex.wrapS = opts.wrap
    tex.wrapT = opts.wrap
  }
  if (opts?.repeat) {
    tex.repeat.set(opts.repeat[0], opts.repeat[1])
  }
  if (opts?.srgb) {
    tex.colorSpace = SRGBColorSpace
  }
  tex.needsUpdate = true
  return tex
}
