import { useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  Color,
  DoubleSide,
  type InstancedMesh,
} from 'three'
import type { MapLayoutDef } from '../../config/maps.ts'
import { dotFill, drawTex, fillBox, pen, ring, strokeBox } from '../textures/canvasUtils.ts'
import {
  env as e,
  FixedGroup,
  GroupParts,
  setInstMatrix,
  useDispose,
  type WoodProps,
} from './envMaterials.tsx'

const _instColor = new Color()

const createStarChartTexture = (): CanvasTexture =>
  drawTex(256, 192, (ctx) => {
    fillBox(ctx, [0, 0, 256, 192], '#141730')
    strokeBox(ctx, [8, 8, 240, 176], '#b47824', 4)
    pen(ctx, 'rgba(217, 150, 48, 0.55)', 1.6)
    for (const r of [32, 58, 78]) {
      ring(ctx, 128, 96, r)
    }
    const pts = [42, 46, 68, 62, 84, 38, 182, 48, 212, 64, 196, 128, 64, 144, 96, 132]
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)'
    ctx.beginPath()
    for (let s = 0; s < 12; s += 6) {
      ctx.moveTo(pts[s], pts[s + 1])
      ctx.lineTo(pts[s + 2], pts[s + 3])
      ctx.lineTo(pts[s + 4], pts[s + 5])
    }
    ctx.stroke()
    for (let i = 0; i < pts.length; i += 2) {
      dotFill(ctx, [pts[i], pts[i + 1], 3.2], '#fde68a')
    }
    dotFill(ctx, [128, 96, 14], '#fbbf24')
    dotFill(ctx, [134, 92, 12], '#141730')
  })

const BASEBOARD_PARTS = [
  e.box([0, 0.06, -7.44], [16.2, 0.12, 0.08]),
  e.box([-7.84, 0.06, 0], [0.08, 0.12, 15.2]),
  e.box([7.84, 0.06, 0], [0.08, 0.12, 15.2]),
]
const BALUSTER_PTS = [
  0.055, 0, 0.055, 0.08, 0.032, 0.16, 0.052, 0.3, 0.028, 0.46, 0.045, 0.56, 0.052, 0.62,
]
const BALUSTER_RUNS = [
  [-7.4, -1.85],
  [1.85, 7.4],
] as const

/** 1. Carved Victorian Turned Balusters, Recessed Wall Wainscoting & Baseboard Trim. */
export function CarvedBalustersAndWainscoting({ woodTex, woodBump }: WoodProps) {
  const balusterRef = useRef<InstancedMesh>(null)
  const panelRef = useRef<InstancedMesh>(null)
  const balusterGeo = useMemo(() => e.lathe(BALUSTER_PTS, { curveSteps: 8, radialSegments: 8 }), [])
  useEffect(() => () => balusterGeo.dispose(), [balusterGeo])

  useEffect(() => {
    const bMesh = balusterRef.current
    if (bMesh) {
      let idx = 0
      for (const [x0, x1] of BALUSTER_RUNS) {
        for (let i = 0; i < 13; i++) {
          setInstMatrix(bMesh, idx++, [x0 + (i / 12) * (x1 - x0), 0.06, 7.6])
        }
      }
      bMesh.instanceMatrix.needsUpdate = true
    }
    const pMesh = panelRef.current
    if (pMesh) {
      let idx = 0
      for (const z of [-5.9, -2.4, 1.0, 4.1, 6.2]) {
        for (const side of e.s2) {
          setInstMatrix(pMesh, idx++, [side * 7.785, 0.72, z], {
            rot: [0, -side * (Math.PI / 2), 0],
            scale: [1.5, 0.88, 0.06],
          })
        }
      }
      for (const x of [-6.5, -4.6, -2.7, 2.7, 4.6, 6.5]) {
        setInstMatrix(pMesh, idx++, [x, 0.72, -7.385], { scale: [1.35, 0.88, 0.06] })
      }
      pMesh.instanceMatrix.needsUpdate = true
    }
  }, [])

  return (
    <GroupParts parts={BASEBOARD_PARTS} defaultMat={e.mat('#24130f', 0.72)}>
      <instancedMesh
        ref={balusterRef}
        args={[balusterGeo, undefined, 26]}
        frustumCulled={false}
        castShadow
      >
        <meshStandardMaterial map={woodTex} roughness={0.58} />
      </instancedMesh>
      <instancedMesh ref={panelRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...e.wood(woodTex, woodBump)} />
      </instancedMesh>
    </GroupParts>
  )
}

const SHELF_WOOD = e.mat('#42241c', 0.62)
const BRACKET_WOOD = e.mat('#2c1712', 0.7)
const SHELF_PARTS = [
  [-7.68, -2.86, -0.08],
  [7.68, 2.9, 0.08],
].flatMap(([x, z, bx]) =>
  [2.25, 2.85].flatMap((sy) => [
    e.box([x, sy, z], [0.38, 0.06, 1.75], SHELF_WOOD, true),
    ...e.s2.map((s) => e.box([x + bx, sy - 0.1, z + s * 0.68], [0.2, 0.16, 0.06], BRACKET_WOOD)),
  ]),
)
const BOTTLE_PHYS = e.glow('#ffffff', '#1e1b4b', 0.22, { roughness: 0.18, clearcoat: 0.8 })
const BOTTLE_PTS = [0, 0, 0.065, 0.01, 0.072, 0.11, 0.042, 0.17, 0.032, 0.24, 0.042, 0.27]
const BOTTLE_ROWS = [
  [-7.68, -3.52, 0.7, 0.78, 0.14, 0.8, 0.12, 3, 0],
  [7.68, 2.24, 0.9, 0.82, 0.13, 0.82, 0.11, 5, 1],
] as const
const BOTTLE_PAL = ['#d97706', '#0d9488', '#be123c', '#7c3aed', '#2563eb', '#15803d']
const CAMEO_FRAME = e.met('#9a6420', 0.82, 0.28)
const CAMEO_BG = e.mat('#1f1630', 0.85)
const CAMEO_FACE = e.mat('#94a3b8', 0.8)
const CAMEOS = [
  [0.28, 0.14, -0.05],
  [2.38, -0.12, 0.06],
] as const

/** 2. Dense Apothecary Wall Shelves stocked with 28 colorful potion vials & Gallery Salon. */
export function WallApothecaryShelvesAndGallery() {
  const bottlesRef = useRef<InstancedMesh>(null)
  const res = useMemo(
    () => ({
      starChartTex: createStarChartTexture(),
      bottleGeo: e.lathe(BOTTLE_PTS, { curveSteps: 7, radialSegments: 9 }),
    }),
    [],
  )
  useDispose(res)

  useEffect(() => {
    const mesh = bottlesRef.current
    if (!mesh) {
      return
    }
    let idx = 0
    for (const [x, z0, yaw, h0, dh, r0, dr, mul, right] of BOTTLE_ROWS) {
      for (const [si, sy] of [2.29, 2.89].entries()) {
        for (let i = 0; i < 7; i++) {
          const [h, r] = [h0 + ((i * mul + si) % 4) * dh, r0 + ((i + si) % 3) * dr]
          setInstMatrix(mesh, idx, [x, sy, z0 + i * 0.22], {
            rot: [0, i * yaw, 0],
            scale: [r, h, r],
          })
          _instColor.set(BOTTLE_PAL[(right ? idx + 3 : idx * 2 + si) % BOTTLE_PAL.length])
          mesh.setColorAt(idx++, _instColor)
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  }, [])

  const frameMat = e.met('#78441a', 0.72, 0.34)
  return (
    <GroupParts parts={SHELF_PARTS}>
      <instancedMesh
        ref={bottlesRef}
        args={[res.bottleGeo, undefined, 28]}
        frustumCulled={false}
        castShadow
      >
        <meshPhysicalMaterial {...BOTTLE_PHYS} />
      </instancedMesh>
      <GroupParts
        pos={[7.84, 2.72, -2.85]}
        rot={[0, -Math.PI / 2, 0.03]}
        parts={[
          e.box(undefined, [1.55, 1.18, 0.08], frameMat, true),
          e.plane([0, 0, 0.048], [1.38, 1.02], e.tex(res.starChartTex, 0.62)),
        ]}
      />
      {CAMEOS.map(([pz, dy, rotZ]) => (
        <GroupParts
          key={`cameo-${pz}`}
          pos={[-7.84, 2.76 + dy, pz]}
          rot={[0, Math.PI / 2, rotZ]}
          parts={[
            e.tor(undefined, [0.26, 0.04, 8, 20], CAMEO_FRAME, { scale: [0.78, 1, 1] }),
            e.cir([0, 0, -0.01], [0.25, 18], CAMEO_BG, { scale: [0.78, 1, 1] }),
            e.cir([0, 0.02, 0.005], [0.09, 14], CAMEO_FACE),
          ]}
        />
      ))}
    </GroupParts>
  )
}

interface ManorStructureProps extends WoodProps {
  layout: MapLayoutDef
  floorTex: CanvasTexture
  floorBump: CanvasTexture
  rugTex: CanvasTexture
  wallpaperTex: CanvasTexture
  windowPaneTex: CanvasTexture
  curtainTex: CanvasTexture
  curtainGeo: BufferGeometry
  newelGeo: BufferGeometry
  runnerTex: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  cobwebTex: CanvasTexture
}

function ManorPerimeterWalls(p: ManorStructureProps) {
  const { woodTex, windowPaneTex, curtainTex, curtainGeo, newelGeo, runnerTex } = p
  const wd = e.wd(p)
  const trimWood = { map: woodTex, color: '#c2a495', roughness: 0.56 }
  const railWood = { map: woodTex, color: '#c4a696', roughness: 0.52 }
  const plainWood = e.tex(woodTex, 0.68)
  const wallMat = e.tex(p.wallpaperTex, 0.86)
  const curtainPhys = { map: curtainTex, roughness: 0.82, sheen: 0.55, sheenColor: '#fda4af' }
  const paneMat = { ...e.texGlow(windowPaneTex, '#6d92cf', 0.78, 0.22), metalness: 0.14 }
  const newelMat = wd(0.56)
  const winParts = [
    e.box(undefined, [2.2, 2.15, 0.08], paneMat),
    e.box([0, 0, 0.06], [0.1, 2.2, 0.08], plainWood),
    e.box([0, 0.15, 0.06], [2.25, 0.1, 0.08], plainWood),
    e.box([0, -1.12, 0.12], [2.45, 0.14, 0.24], wd([0.58, 0.025])),
    e.box([0, 1.14, 0.16], [2.62, 0.16, 0.28], newelMat, true),
    e.cyl([0, 1.04, 0.3], [0.02, 0.02, 2.52, 8], e.brass, e.rz90),
  ]
  const newelTop = [
    e.tor([0, 1.28, 0], [0.2, 0.025, 6, 14], e.brass, e.rxp90),
    e.cyl([0, 1.44, 0], [0.13, 0.1, 0.24, 6], e.glow('#f59e0b', '#d97706', 1.25, 0.22)),
    e.con([0, 1.62, 0], [0.17, 0.14, 6], e.darkIron),
    e.g(newelGeo, undefined, newelMat, e.cr),
  ]

  return (
    <>
      <FixedGroup
        pos={[0, 0, -7.8]}
        col={[8.6, 2.4, 0.45]}
        colPos={[0, 2.4, 0]}
        parts={[
          e.box([0, 2.35, 0], [17.2, 4.7, 0.6], wallMat, e.cr),
          e.box([0, 0.72, 0.32], [16.8, 1.44, 0.12], wd(0.68), { receiveShadow: true }),
          e.box([0, 1.46, 0.36], [16.9, 0.1, 0.18], trimWood),
          e.box([0, 4.6, 0.36], [17.1, 0.22, 0.24], e.tex(woodTex, 0.66)),
        ]}
      >
        {[-4.6, 4.6].map((wx) => (
          <GroupParts
            key={wx}
            pos={[wx, 2.65, 0.34]}
            parts={[
              ...winParts,
              ...[-1.12, 1.12].map((cx) => e.g(curtainGeo, [cx, -1.2, 0.14], curtainPhys, true)),
            ]}
          />
        ))}
      </FixedGroup>
      {e.s2.map((side) => (
        <FixedGroup
          key={side}
          pos={[side * 8.2, 0, 0]}
          col={[0.45, 2.4, 8.0]}
          colPos={[0, 2.4, 0]}
          parts={[
            e.box([0, 2.15, 0], [0.6, 4.3, 16.0], wallMat, e.cr),
            e.box([-side * 0.32, 0.68, 0], [0.12, 1.36, 15.6], wd(0.68)),
            e.box([-side * 0.36, 1.38, 0], [0.16, 0.1, 15.6], trimWood),
          ]}
        />
      ))}
      <FixedGroup
        pos={[0, 0, 7.6]}
        col={[8.6, 2.0, 0.45]}
        colPos={[0, 1.5, 0]}
        parts={[
          ...[-4.75, 4.75].flatMap((bx) => [
            e.box([bx, 0.08, 0], [6.6, 0.16, 0.36], wd([0.66, 0.025]), e.cr),
            e.box([bx, 0.72, 0], [6.75, 0.09, 0.44], railWood, true),
          ]),
          e.plane([0, 0.025, -0.38], [2.75, 1.25], e.tex(runnerTex, 0.9), e.rx90),
        ]}
      >
        {e.s2.map((s) => (
          <GroupParts key={s} pos={[s * 1.55, 0, 0]} parts={newelTop} />
        ))}
      </FixedGroup>
    </>
  )
}

/** Structural manor floor, carpets, perimeter walls, corner columns, and cobwebs. */
export function ManorStructure(props: ManorStructureProps) {
  const { layout, woodTex } = props
  const wd = e.wd(props)
  const capMat = { map: woodTex, color: '#c2a496', roughness: 0.56 }
  const sconceGlow = e.glow('#f59e0b', '#d97706', 1.25, 0.26)
  const pillarParts = [
    e.cyl(
      [0, 0.24, 0],
      [0.36, 0.42, 0.48, 8],
      e.stone(props.mossStoneTex, props.mossStoneBump, [0.82, 0.04]),
      e.cr,
    ),
    e.cyl([0, 2.38, 0], [0.26, 0.3, 3.85, 8], wd(0.64), e.cr),
    e.cyl([0, 4.28, 0], [0.38, 0.28, 0.24, 8], capMat),
    e.tor([0, 2.9, 0], [0.29, 0.028, 6, 8], e.brass, e.rxp90),
    e.cyl([0, 3.12, 0], [0.14, 0.18, 0.34, 6], sconceGlow),
    e.con([0, 3.35, 0], [0.22, 0.16, 6], { ...e.darkIron, color: '#2c2338' }),
  ]
  const webBasic = e.fade('#ffffff', 0.48, { map: props.cobwebTex, side: DoubleSide })
  const floorMat = {
    map: props.floorTex,
    bumpMap: props.floorBump,
    bumpScale: 0.045,
    roughness: 0.68,
    metalness: 0.05,
  }
  const fPos = layout.fountain?.pos
  const ringPart = fPos
    ? [e.rng([fPos[0], 0.018, fPos[2]], [2.1, 2.32, 36], e.met('#b45309', 0.8, 0.3), e.rx90)]
    : []

  return (
    <group>
      <FixedGroup
        col={[12, 0.5, 12]}
        colPos={[0, -0.5, 0]}
        parts={[e.box([0, -0.25, 0], [16.8, 0.5, 15.6], floorMat, { receiveShadow: true })]}
      />
      <GroupParts
        parts={[
          e.box([0, -0.62, 0], [52, 0.4, 52], e.mat('#100d1c', 0.95), { receiveShadow: true }),
          ...ringPart,
          ...e.s2.map((side) =>
            e.plane([side * 6.7, 3.85, -7.35], [1.65, 1.65], undefined, {
              ...(side > 0 ? { rot: e.ry180 } : {}),
              basic: webBasic,
            }),
          ),
        ]}
      />
      {layout.floorStyle !== 'checker' && layout.floorStyle !== 'starlight' ? (
        <GroupParts
          pos={[0, 0.014, layout.shift === 2 ? -0.1 : 1.1]}
          parts={[
            e.plane(undefined, [10.4, 7.2], e.tex(props.rugTex, 0.94), {
              rot: e.rx90,
              receiveShadow: true,
            }),
            ...e.s2.map((s) =>
              e.plane([s * 5.3, 0.004, 0], [0.22, 7.0], e.mat('#8f7858', 0.95), e.rx90),
            ),
          ]}
        />
      ) : null}
      <ManorPerimeterWalls {...props} />
      {e.corners(7.6, 7.1, (px, pz) => (
        <GroupParts key={`c-${px}-${pz}`} pos={[px, 0, pz - 0.1]} parts={pillarParts} />
      ))}
    </group>
  )
}
