import { useEffect, useMemo, useRef } from 'react'
import { type CanvasTexture, Color, type InstancedMesh, Object3D } from 'three'
import { createSculptedLathe } from '../geometries/primitives.ts'
import { enhanceCanvasTexture } from '../textures/canvasUtils.ts'

const _instDummy = new Object3D()
const _instColor = new Color()

/** Painted antique celestial star-chart tapestry / framed occult map texture. */
function createStarChartTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#141730'
    ctx.fillRect(0, 0, 256, 192)
    ctx.strokeStyle = '#b47824'
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, 240, 176)
    ctx.strokeStyle = 'rgba(217, 150, 48, 0.55)'
    ctx.lineWidth = 1.6
    for (const r of [32, 58, 78]) {
      ctx.beginPath()
      ctx.arc(128, 96, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    const pts = [
      [42, 46],
      [68, 62],
      [84, 38],
      [182, 48],
      [212, 64],
      [196, 128],
      [64, 144],
      [96, 132],
    ]
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)'
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    ctx.lineTo(pts[1][0], pts[1][1])
    ctx.lineTo(pts[2][0], pts[2][1])
    ctx.moveTo(pts[3][0], pts[3][1])
    ctx.lineTo(pts[4][0], pts[4][1])
    ctx.lineTo(pts[5][0], pts[5][1])
    ctx.stroke()
    ctx.fillStyle = '#fde68a'
    for (const [x, y] of pts) {
      ctx.beginPath()
      ctx.arc(x, y, 3.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(128, 96, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#141730'
    ctx.beginPath()
    ctx.arc(134, 92, 12, 0, Math.PI * 2)
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}

/** 1. Carved Victorian Turned Balusters (front balustrade), Recessed Wall Wainscoting Frames & Baseboard Trim. */
export function CarvedBalustersAndWainscoting({
  woodTex,
  woodBump,
}: {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const balusterRef = useRef<InstancedMesh>(null)
  const panelRef = useRef<InstancedMesh>(null)

  const balusterGeo = useMemo(
    () =>
      createSculptedLathe(
        [
          [0.055, 0.0],
          [0.055, 0.08],
          [0.032, 0.16],
          [0.052, 0.3],
          [0.028, 0.46],
          [0.045, 0.56],
          [0.052, 0.62],
        ],
        { curveSteps: 8, radialSegments: 8 },
      ),
    [],
  )

  useEffect(() => () => balusterGeo.dispose(), [balusterGeo])

  useEffect(() => {
    const mesh = balusterRef.current
    if (!mesh) {
      return
    }
    let idx = 0
    const spans: [number, number][] = [
      [-7.4, -1.85],
      [1.85, 7.4],
    ]
    for (const [x0, x1] of spans) {
      const count = 13
      for (let i = 0; i < count; i++) {
        const x = x0 + (i / (count - 1)) * (x1 - x0)
        _instDummy.position.set(x, 0.06, 7.6)
        _instDummy.rotation.set(0, 0, 0)
        _instDummy.scale.set(1, 1, 1)
        _instDummy.updateMatrix()
        mesh.setMatrixAt(idx++, _instDummy.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  useEffect(() => {
    const mesh = panelRef.current
    if (!mesh) {
      return
    }
    let idx = 0
    const zPositions = [-5.9, -2.4, 1.0, 4.1, 6.2]
    for (const z of zPositions) {
      _instDummy.position.set(-7.785, 0.72, z)
      _instDummy.rotation.set(0, Math.PI / 2, 0)
      _instDummy.scale.set(1.5, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)

      _instDummy.position.set(7.785, 0.72, z)
      _instDummy.rotation.set(0, -Math.PI / 2, 0)
      _instDummy.scale.set(1.5, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)
    }
    for (const x of [-6.5, -4.6, -2.7, 2.7, 4.6, 6.5]) {
      _instDummy.position.set(x, 0.72, -7.385)
      _instDummy.rotation.set(0, 0, 0)
      _instDummy.scale.set(1.35, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <group>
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
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.62} />
      </instancedMesh>
      <mesh position={[0, 0.06, -7.44]}>
        <boxGeometry args={[16.2, 0.12, 0.08]} />
        <meshStandardMaterial color="#24130f" roughness={0.72} />
      </mesh>
      <mesh position={[-7.84, 0.06, 0]}>
        <boxGeometry args={[0.08, 0.12, 15.2]} />
        <meshStandardMaterial color="#24130f" roughness={0.72} />
      </mesh>
      <mesh position={[7.84, 0.06, 0]}>
        <boxGeometry args={[0.08, 0.12, 15.2]} />
        <meshStandardMaterial color="#24130f" roughness={0.72} />
      </mesh>
    </group>
  )
}

const SHELF_YS = [2.25, 2.85]
const CAMEO_OFFSETS: readonly { pz: number; dy: number; rotZ: number }[] = [
  { pz: 0.28, dy: 0.14, rotZ: -0.05 },
  { pz: 2.38, dy: -0.12, rotZ: 0.06 },
]

/** 2. Dense Apothecary Wall Shelves stocked with 28 colorful corked potion vials, jars & books + Gallery Salon. */
export function WallApothecaryShelvesAndGallery() {
  const bottlesRef = useRef<InstancedMesh>(null)
  const starChartTex = useMemo(() => createStarChartTexture(), [])

  const bottleGeo = useMemo(
    () =>
      createSculptedLathe(
        [
          [0, 0],
          [0.065, 0.01],
          [0.072, 0.11],
          [0.042, 0.17],
          [0.032, 0.24],
          [0.042, 0.27],
        ],
        { curveSteps: 7, radialSegments: 9 },
      ),
    [],
  )

  useEffect(
    () => () => {
      starChartTex.dispose()
      bottleGeo.dispose()
    },
    [starChartTex, bottleGeo],
  )

  useEffect(() => {
    const mesh = bottlesRef.current
    if (!mesh) {
      return
    }
    const palette = ['#d97706', '#0d9488', '#be123c', '#7c3aed', '#2563eb', '#15803d']
    let idx = 0
    const rowYs = [2.29, 2.89]
    for (let si = 0; si < rowYs.length; si++) {
      const sy = rowYs[si]
      for (let i = 0; i < 7; i++) {
        _instDummy.position.set(-7.68, sy, -3.52 + i * 0.22)
        _instDummy.rotation.set(0, i * 0.7, 0)
        const h = 0.78 + ((i * 3 + si) % 4) * 0.14
        const r = 0.8 + ((i + si) % 3) * 0.12
        _instDummy.scale.set(r, h, r)
        _instDummy.updateMatrix()
        mesh.setMatrixAt(idx, _instDummy.matrix)
        _instColor.set(palette[(idx * 2 + si) % palette.length])
        mesh.setColorAt(idx, _instColor)
        idx++
      }
    }
    for (let si = 0; si < rowYs.length; si++) {
      const sy = rowYs[si]
      for (let i = 0; i < 7; i++) {
        _instDummy.position.set(7.68, sy, 2.24 + i * 0.22)
        _instDummy.rotation.set(0, i * 0.9, 0)
        const h = 0.82 + ((i * 5 + si) % 4) * 0.13
        const r = 0.82 + ((i + si) % 3) * 0.11
        _instDummy.scale.set(r, h, r)
        _instDummy.updateMatrix()
        mesh.setMatrixAt(idx, _instDummy.matrix)
        _instColor.set(palette[(idx + 3) % palette.length])
        mesh.setColorAt(idx, _instColor)
        idx++
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  }, [])

  return (
    <group>
      {SHELF_YS.map((sy) => (
        <group key={`ls-${sy}`} position={[-7.68, sy, -2.86]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.06, 1.75]} />
            <meshStandardMaterial color="#42241c" roughness={0.62} />
          </mesh>
          {[-0.68, 0.68].map((bz) => (
            <mesh key={bz} position={[-0.08, -0.1, bz]}>
              <boxGeometry args={[0.2, 0.16, 0.06]} />
              <meshStandardMaterial color="#2c1712" roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      {SHELF_YS.map((sy) => (
        <group key={`rs-${sy}`} position={[7.68, sy, 2.9]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.06, 1.75]} />
            <meshStandardMaterial color="#42241c" roughness={0.62} />
          </mesh>
          {[-0.68, 0.68].map((bz) => (
            <mesh key={bz} position={[0.08, -0.1, bz]}>
              <boxGeometry args={[0.2, 0.16, 0.06]} />
              <meshStandardMaterial color="#2c1712" roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}

      <instancedMesh
        ref={bottlesRef}
        args={[bottleGeo, undefined, 28]}
        frustumCulled={false}
        castShadow
      >
        <meshPhysicalMaterial
          color="#ffffff"
          emissive="#1e1b4b"
          emissiveIntensity={0.22}
          roughness={0.18}
          clearcoat={0.8}
        />
      </instancedMesh>

      <group position={[7.84, 2.72, -2.85]} rotation={[0, -Math.PI / 2, 0.03]}>
        <mesh castShadow>
          <boxGeometry args={[1.55, 1.18, 0.08]} />
          <meshStandardMaterial color="#78441a" metalness={0.72} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0, 0.048]}>
          <planeGeometry args={[1.38, 1.02]} />
          <meshStandardMaterial map={starChartTex} roughness={0.62} />
        </mesh>
      </group>

      {CAMEO_OFFSETS.map(({ pz, dy, rotZ }) => (
        <group
          key={`cameo-${pz}`}
          position={[-7.84, 2.76 + dy, pz]}
          rotation={[0, Math.PI / 2, rotZ]}
        >
          <mesh scale={[0.78, 1, 1]}>
            <torusGeometry args={[0.26, 0.04, 8, 20]} />
            <meshStandardMaterial color="#9a6420" metalness={0.82} roughness={0.28} />
          </mesh>
          <mesh scale={[0.78, 1, 1]} position={[0, 0, -0.01]}>
            <circleGeometry args={[0.25, 18]} />
            <meshStandardMaterial color="#1f1630" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.02, 0.005]}>
            <circleGeometry args={[0.09, 14]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
