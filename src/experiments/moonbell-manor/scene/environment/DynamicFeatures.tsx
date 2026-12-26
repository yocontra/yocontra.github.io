import { useFrame } from '@react-three/fiber'
import { CuboidCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier'
import React, { useEffect, useMemo, useRef } from 'react'
import { type BufferGeometry, type CanvasTexture, DoubleSide, type Group } from 'three'
import type { MeshPartSpec } from '../../../shared/scene/meshParts.tsx'
import type { DividerBlockDef, FountainFeatureDef, MovingScreenDef } from '../../config/maps.ts'
import { isBodyAlive, toVec3 } from '../../platform/haptics.ts'
import { createRosebudGeometry } from '../geometries/primitives.ts'
import { createFountainWaterShaderMaterial, createMoonbeamShaderMaterial } from '../shaders.ts'
import { drawTex, fillBox, fillRad, paintLabel, strokeBox } from '../textures/canvasUtils.ts'
import {
  env as e,
  FixedGroup,
  GeoMeshes,
  GroupParts,
  OctaSwarm,
  useDispose,
} from './envMaterials.tsx'

const FROND_ANGLES = e.ringA(6)
const TEAL_GEM = e.glow('#5eead4', '#2dd4bf', 1.5)
const MAGENTA_GEM = e.glow('#d946ef', '#c026d3', 1.35)
const CRESCENT_MAT = e.glow('#d97706', '#b45309', 0.75, { metalness: 0.85, roughness: 0.22 })

/** Bespoke Textured & Sculpted Architectural Dividers: Moon-Fern Planters & Library Desk. */
export function RoomDividers(p: {
  shift: number
  dividers: readonly DividerBlockDef[]
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  bookSpinesTex: CanvasTexture
  fernGeo: BufferGeometry
}) {
  const wd = e.wd(p)
  const st = e.st(p.mossStoneTex, p.mossStoneBump)
  const shadeMat = e.glow('#0f766e', '#14b8a6', 1.2)
  const frondMats = ['#0f6a5e', '#145348'].map((c) =>
    e.glow(c, '#0d9488', 0.24, { roughness: 0.72, side: DoubleSide }),
  )
  const cBrass = e.met('#b45309', 0.82, 0.28)
  const postW = e.wood(p.woodTex, undefined, 0.56)
  const spW = e.wood(p.bookSpinesTex, undefined, 0.64)
  const planterRim = st([0.76, 0.04, '#b8c4d4'])
  const deskTop = wd([0.5, 0.025, '#c4a698'])
  const soilMat = e.mat('#1f1a19', 0.96)

  return (
    <group>
      {p.dividers.map((div) => {
        const [w, h, d] = div.size
        return (
          <FixedGroup
            key={`${p.shift}-div-${div.kind}-${div.pos[0]}-${div.pos[2]}`}
            pos={div.pos}
            col={[w / 2, h / 2, d / 2]}
            colPos={[0, h / 2, 0]}
          >
            {div.kind === 'planter' ? (
              <GroupParts
                parts={[
                  e.box([0, h * 0.42, 0], [w, h * 0.84, d], st(0.86), e.cr),
                  e.box([0, h * 0.86, 0], [w + 0.14, 0.12, d + 0.14], planterRim, true),
                  ...e.corners(w / 2, d / 2, (px, pz) =>
                    e.cyl([px, h * 0.44, pz], [0.045, 0.055, h * 0.86, 8], cBrass),
                  ),
                  e.box([0, h * 0.88, 0], [w - 0.18, 0.08, d - 0.18], soilMat),
                ]}
              >
                {[-0.48, 0.48].map((fx, fi) => (
                  <GroupParts
                    key={`cluster-${fx}`}
                    pos={[fx, h * 0.9, 0]}
                    parts={[
                      ...FROND_ANGLES.map((a, bi) =>
                        e.g(p.fernGeo, undefined, frondMats[bi % 2], [
                          [0.28, a + fi * 0.5, 0],
                          true,
                          [0.92, 0.85 + (bi % 2) * 0.18, 0.92],
                        ]),
                      ),
                      e.oct([0, 0.34, 0], [0.07, 0], TEAL_GEM),
                    ]}
                  />
                ))}
              </GroupParts>
            ) : (
              <GroupParts
                parts={[
                  e.box([0, h / 2, 0], [w, h, d], wd(), e.cr),
                  ...e.corners(w / 2, d / 2, (px, pz) =>
                    e.cyl([px, h / 2, pz], [0.055, 0.062, h, 8], postW, true),
                  ),
                  e.box([0, h + 0.04, 0], [w + 0.16, 0.1, d + 0.16], deskTop, true),
                  ...[0.42, 0.92].map((sy) => e.box([0, sy, 0], [w + 0.04, 0.34, d - 0.24], spW)),
                  ...e.s2.flatMap((s) => [
                    e.cyl([0, h + 0.23, s * d * 0.34], [0.036, 0.088, 0.28, 10], e.brass),
                    e.con([0, h + 0.39, s * d * 0.34], [0.19, 0.14, 10], shadeMat),
                  ]),
                ]}
              />
            )}
          </FixedGroup>
        )
      })}
    </group>
  )
}

/** Shift 4 Dynamic Map Feature: Tufted-Velvet & Carved-Mahogany Banquet Screen gliding on rails! */
export function MovingBanquetScreen(p: {
  def: MovingScreenDef
  paused: boolean
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  tuftedVelvetTex: CanvasTexture
}) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const phaseRef = useRef(0)
  const [w, h, d] = p.def.size

  useFrame((_, delta) => {
    if (p.paused) {
      return
    }
    phaseRef.current += Math.min(delta, 0.05) * p.def.speed
    const body = bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setNextKinematicTranslation(
        toVec3({ x: Math.sin(phaseRef.current) * p.def.amplitudeX, y: p.def.y, z: p.def.z }),
      )
    }
  })

  const screenBrass = e.met('#b45309', 0.84, 0.24)
  const railBrass = e.met('#92400e', 0.82, 0.28)
  const railSlot = e.met('#1e172b', 0.4, 0.6)
  return (
    <GroupParts
      parts={[
        e.box([0, 0.025, p.def.z], [p.def.railSpan, 0.04, 0.26], railBrass),
        e.box([0, 0.048, p.def.z], [p.def.railSpan - 0.16, 0.02, 0.08], railSlot),
      ]}
    >
      <RigidBody
        ref={bodyRef}
        type="kinematicPosition"
        colliders={false}
        position={[0, p.def.y, p.def.z]}
      >
        <CuboidCollider
          args={[w / 2, h / 2, d / 2]}
          position={[0, h / 2, 0]}
          friction={0}
          restitution={0}
        />
        <GroupParts
          parts={[
            e.box([0, 0.22, 0], [w, 0.44, d], e.wood(p.woodTex, p.woodBump, 0.6), e.cr),
            e.box([0, 0.88, 0], [w - 0.24, 0.96, d * 0.45], e.tex(p.tuftedVelvetTex, 0.82), true),
            ...[-w / 2 + 0.1, 0, w / 2 - 0.1].map((px) =>
              e.cyl([px, h / 2, 0], [0.075, 0.085, h, 10], screenBrass, true),
            ),
            e.box([0, h - 0.04, 0], [w, 0.1, d * 0.55], screenBrass),
            ...e.s2.map((s) => e.oct([s * (w / 2 - 0.4), h + 0.14, 0], [0.11, 0], MAGENTA_GEM)),
          ]}
        />
      </RigidBody>
    </GroupParts>
  )
}

/** Shift 5 Finale Centerpiece: Carved Rune-Stone Octagonal Spectral Moon-Fountain! */
export function SpectralMoonFountain(p: {
  def: FountainFeatureDef
  runeStoneTex: CanvasTexture
  stoneBump: CanvasTexture
}) {
  const crescentRef = useRef<Group>(null)
  const waterMat = useMemo(() => createFountainWaterShaderMaterial(), [])
  useEffect(() => () => waterMat.dispose(), [waterMat])

  const st = e.st(p.runeStoneTex, p.stoneBump)
  const ringMat = e.stone(p.runeStoneTex, undefined, { color: '#a8b4d8', roughness: 0.58 })
  const rad = p.def.radius
  const bowlBrass = e.met('#c89643', 0.82, 0.26)
  return (
    <FixedGroup
      pos={p.def.pos}
      cylCol={[0.9, rad + 0.12]}
      colPos={[0, 0.9, 0]}
      parts={[
        e.cyl([0, 0.34, 0], [rad, rad + 0.14, 0.68, 8], st([0.74, 0.055]), e.cr),
        e.tor([0, 0.68, 0], [rad - 0.04, 0.08, 8, 8], ringMat, e.rxp90),
        e.cyl([0, 0.95, 0], [0.26, 0.42, 0.95, 8], st(0.7), true),
        e.cyl([0, 1.48, 0], [0.58, 0.24, 0.22, 8], bowlBrass, true),
        e.cir([0, 0.63, 0], [rad - 0.1, 24], undefined, { rot: e.rx90, material: waterMat }),
      ]}
    >
      <GroupParts
        gRef={crescentRef}
        pos={[0, 1.92, 0]}
        parts={[
          e.tor(undefined, [0.32, 0.055, 10, 24], CRESCENT_MAT),
          e.oct(undefined, [0.16, 0], e.glow('#5eead4', '#2dd4bf', 1.4)),
        ]}
      />
      <OctaSwarm
        count={16}
        color="#5eead4"
        emissive="#2dd4bf"
        emissiveIntensity={1.2}
        update={(d, i, t) => {
          waterMat.uniforms.uTime.value = t
          if (i === 0 && crescentRef.current) {
            crescentRef.current.rotation.y = t * 0.75
            crescentRef.current.position.y = 1.92 + Math.sin(t * 2.5) * 0.08
          }
          const phase = (t * 0.95 + i / 16) % 1
          const angle = (i / 16) * Math.PI * 2 + t * 0.4
          const dist = 0.2 + phase * 0.82
          d.position.set(
            Math.cos(angle) * dist,
            1.55 + Math.sin(phase * Math.PI) * 0.65 - phase * 0.8,
            Math.sin(angle) * dist,
          )
          d.scale.setScalar(Math.sin(phase * Math.PI) * 0.075)
        }}
      />
      <pointLight {...e.pt('#2dd4bf', 8.5, 8.5, [0, 1.9, 0])} />
    </FixedGroup>
  )
}

const createWindowReflectionTexture = (): CanvasTexture =>
  drawTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256)
    fillRad(
      ctx,
      [128, 128, 12, 122],
      [
        [0, 'rgba(130, 172, 245, 0.28)'],
        [0.7, 'rgba(110, 150, 225, 0.14)'],
        [1, 'rgba(90, 130, 200, 0)'],
      ],
      [28, 28, 200, 200],
    )
    ctx.clearRect(120, 20, 16, 216)
    ctx.clearRect(20, 118, 216, 16)
  })

const _numTexCache: Partial<Record<string, CanvasTexture>> = {}
function createTableNumberTexture(numeral: string): CanvasTexture {
  const cached = _numTexCache[numeral]
  if (cached) {
    return cached
  }
  const tex = drawTex(128, 128, (ctx) => {
    fillBox(ctx, [0, 0, 128, 128], '#241826')
    strokeBox(ctx, [8, 8, 112, 112], '#d97706', 8)
    paintLabel(ctx, numeral, [64, 68], { font: 'bold 62px Georgia, serif', color: '#fde68a' })
  })
  _numTexCache[numeral] = tex
  return tex
}

let _roseGeo: BufferGeometry | null = null
const NUMERALS = ['I', 'II', 'III', 'IV'] as const
const STAND_BRASS = { ...e.brass, color: '#b45309' }
const PLATE_BRASS = e.met('#b45309', 0.85, 0.25)
const VASE_MAT = e.glass('#93c5fd', 0.55, { roughness: 0.14, metalness: 0 })
const ROSE_MAT = e.velvet('#be123c', 0.52, '#fda4af', 0.55)
const B_G = e.met('#d97706', 0.86, 0.25)
const TAROT_PARTS: readonly MeshPartSpec[] = [
  e.box([0, 0, 0], [0.09, 0.006, 0.14], e.mat('#d4c7b0', 0.72), [0, -0.25, 0]),
  e.box([0.05, 0.004, 0.03], [0.09, 0.006, 0.14], e.mat('#581c87', 0.72), [0, 0.05, 0]),
  e.box([0.1, 0.008, 0.06], [0.09, 0.006, 0.14], e.mat('#d4c7b0', 0.72), [0, 0.35, 0]),
]
const STATIC_PROPS: Record<
  number,
  { pos: [number, number, number]; parts: readonly MeshPartSpec[] }
> = {
  0: {
    pos: [-0.4, 0.93, -0.28],
    parts: [
      e.box(undefined, [0.2, 0.018, 0.14], e.mat('#c4b8a6', 0.88), [0, 0.4, 0]),
      e.tor([0, 0.016, 0], [0.026, 0.008, 6, 12], B_G, [0, 0.4, Math.PI / 2]),
      e.box([0.24, 0.004, 0.18], [0.16, 0.008, 0.22], e.mat('#3b1d2e', 0.75), [0, -0.2, 0]),
    ],
  },
  2: {
    pos: [-0.38, 0.93, -0.26],
    parts: [
      e.cyl([0, 0.025, 0], [0.024, 0.024, 0.24, 8], e.mat('#cbbd9e', 0.86), [0, 0.3, Math.PI / 2]),
      e.cyl([0.14, 0.028, 0.12], [0.024, 0.034, 0.22, 10], e.amberBrass, [0, -0.45, Math.PI / 2]),
    ],
  },
  3: {
    pos: [-0.38, 0.93, -0.26],
    parts: [
      e.box([0, 0.02, 0], [0.2, 0.036, 0.15], e.mat('#312e81', 0.72), [0, 0.22, 0]),
      e.box([0.01, 0.052, 0], [0.17, 0.028, 0.13], e.mat('#7f1d1d', 0.72), [0, -0.15, 0]),
      e.tor([0.22, 0.012, 0.12], [0.05, 0.01, 6, 14], e.met('#d97706', 0.88, 0.25), e.rxp90),
    ],
  },
}

/** Tiny antique brass table-number stand ('I'..'IV') + bespoke micro-storytelling props on each parlor table! */
export const ParlorTableMicroProps = React.memo(({ tableId }: { tableId: number }) => {
  const tex = useMemo(() => createTableNumberTexture(NUMERALS[tableId % 4]), [tableId])
  _roseGeo ??= createRosebudGeometry()
  const extra = STATIC_PROPS[tableId]
  const faceMat = e.tex(tex, 0.45)
  return (
    <group>
      <GroupParts
        pos={[0.42, 0.925, -0.26]}
        rot={[0, -0.55, 0]}
        parts={[
          e.cyl([0, 0.015, 0], [0.06, 0.075, 0.03, 12], STAND_BRASS),
          e.cyl([0, 0.075, 0], [0.012, 0.015, 0.1, 8], STAND_BRASS),
          e.box([0, 0.155, 0], [0.16, 0.14, 0.022], PLATE_BRASS, true),
          e.plane([0, 0.155, 0.016], [0.135, 0.115], faceMat),
          e.plane([0, 0.155, -0.016], [0.135, 0.115], faceMat, e.ry180),
        ]}
      />
      {extra ? <GroupParts pos={extra.pos} parts={extra.parts} /> : null}
      {tableId === 1 ? (
        <GroupParts pos={[-0.38, 0.93, -0.26]} parts={TAROT_PARTS}>
          <GroupParts
            pos={[0.22, 0.09, -0.1]}
            parts={[
              e.cyl([0, 0.12, 0], [0.006, 0.006, 0.12, 6], e.mat('#15803d', 0.8)),
              e.cyl(undefined, [0.032, 0.048, 0.16, 10], VASE_MAT),
              e.g(_roseGeo, [0, 0.145, 0], ROSE_MAT),
            ]}
          />
        </GroupParts>
      ) : null}
    </group>
  )
})

export function WindowRainStreaks() {
  return (
    <OctaSwarm
      kind="box"
      count={32}
      color="#bfdbfe"
      opacity={0.42}
      update={(d, i, t) => {
        const [wi, k] = [i < 16 ? 0 : 1, i % 16]
        const ox = -0.92 + ((k * 37 + wi * 13) % 184) / 100
        const u = (t * (0.24 + (k % 5) * 0.06) + ((k * 0.27 + wi * 0.41) % 1)) % 1
        d.position.set((wi === 0 ? -4.6 : 4.6) + ox, 3.6 - u * 1.9, -7.4)
        d.scale.set(0.014, (0.14 + (k % 3) * 0.06) * Math.sin(u * Math.PI), 0.014)
      }}
    />
  )
}

/** Animated GLSL volumetric moonbeam shafts, stained-glass rose god-ray & mullion reflections. */
export function FeatheredWindowMoonlight() {
  const res = useMemo(
    () => ({
      moonMat: createMoonbeamShaderMaterial('#8eb8ff', 0.11),
      roseMat: createMoonbeamShaderMaterial('#c490ff', 0.09),
      reflTex: createWindowReflectionTexture(),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    res.moonMat.uniforms.uTime.value = t
    res.roseMat.uniforms.uTime.value = t * 0.85 + 2.1
  })

  const refl = { map: res.reflTex, transparent: true, opacity: 0.45, depthWrite: false }
  return (
    <GeoMeshes
      items={[
        ...e.s2.flatMap((s) => [
          e.plane([s * 4.6, 1.78, -5.55], [2.65, 4.55], undefined, {
            rot: [0.56, 0, 0],
            material: res.moonMat,
          }),
          e.plane([s * 4.6, 0.024, -5.85], [2.35, 2.5], undefined, { rot: e.rx90, basic: refl }),
        ]),
        e.plane([0, 2.38, -5.15], [2.0, 4.2], undefined, {
          rot: [0.64, 0, 0],
          material: res.roseMat,
        }),
      ]}
    />
  )
}

const WING_MAT = e.mat('#423731', 0.86)
const FOOT_MAT = e.mat('#a16207', 0.58)
const TUFT_MAT = e.mat('#3c322d', 0.88)
const OWL_BODY = [
  e.cap([0, 0.18, 0], [0.14, 0.16, 8, 16], e.mat('#574a42', 0.86), true),
  e.sph([0, 0.16, 0.08], [0.115, 14, 12], e.mat('#968779', 0.88), { scale: [0.92, 1.08, 0.85] }),
  ...e.s2.map((s) =>
    e.sph([s * 0.125, 0.17, -0.01], [0.12, 12, 10], WING_MAT, [
      [0.18, 0, -s * 0.18],
      true,
      [0.48, 1.18, 0.78],
    ]),
  ),
  e.con([0, 0.05, -0.14], [0.08, 0.2, 8], TUFT_MAT, [-0.45, 0, 0]),
  ...e.s2.map((s) => e.cap([s * 0.055, 0.015, 0.065], [0.016, 0.04, 4, 6], FOOT_MAT, e.rxp90)),
]
const OWL_HEAD = [
  e.sph(undefined, [0.135, 16, 14], e.mat('#4a3f38', 0.86), true),
  ...e.s2.map((s) => e.con([s * 0.085, 0.12, 0], [0.04, 0.105, 8], TUFT_MAT, [0, 0, -s * 0.35])),
  e.con([0, -0.025, 0.14], [0.025, 0.062, 8], e.mat('#b45309', 0.5), [Math.PI / 2 + 0.15, 0, 0]),
]
const OWL_EYES = e.s2.flatMap((s) => [
  e.tor([s * 0.052, 0.015, 0.118], [0.034, 0.01, 6, 14], e.mat('#8f8174', 0.88)),
  e.sph([s * 0.052, 0.015, 0.126], [0.026, 10, 10], e.glow('#fbbf24', '#f59e0b', 1.6)),
])

/** Cozy Perched Manor Owl resting atop the left window cornice, blinking & tilting its head! */
export function PerchedManorOwl() {
  const headRef = React.useRef<Group>(null)
  const eyesRef = React.useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.65) * 0.42
      headRef.current.rotation.z = Math.sin(t * 1.1) * 0.12
    }
    if (eyesRef.current) {
      eyesRef.current.scale.y = t % 4.6 > 4.42 ? 0.12 : 1.0
    }
  })

  return (
    <GroupParts pos={[-5.45, 3.84, -7.28]} rot={[0, 0.35, 0]} parts={OWL_BODY}>
      <GroupParts gRef={headRef} pos={[0, 0.38, 0.02]} parts={OWL_HEAD}>
        <GroupParts gRef={eyesRef} parts={OWL_EYES} />
      </GroupParts>
    </GroupParts>
  )
}
