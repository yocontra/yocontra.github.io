import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createManorBannerTexture, enhanceCanvasTexture } from './PaintedTextures'
import {
  createBatSilhouetteGeometry,
  createFernFrondGeometry,
  createRibbedPumpkinGeometry,
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from './SculptedGeometries'

// Pre-allocated scratch objects (zero allocations inside useFrame)
const _batDummy = new THREE.Object3D()
const _fireflyDummy = new THREE.Object3D()
const _instDummy = new THREE.Object3D()
const _instColor = new THREE.Color()

/** Procedural wet moonlit cobblestone texture for the exterior manor courtyard terrace. */
function createCourtyardCobbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#0e0c18'
    ctx.fillRect(0, 0, 512, 512)
    const rows = 10
    const rh = 512 / rows
    const tones = ['#232034', '#1d1b2c', '#2a263d', '#191726', '#262336']
    for (let r = 0; r < rows; r++) {
      const cols = 8
      const cw = 512 / cols
      const offset = (r % 2) * (cw * 0.5)
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + 3
        const y = r * rh + 3
        const w = cw - 6
        const h = rh - 6
        ctx.fillStyle = tones[(r * 5 + c * 3 + 12) % tones.length]
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 8)
        ctx.fill()
        // Subtle moonlit wet bevel along top edge of each cobblestone
        ctx.fillStyle = 'rgba(130, 160, 220, 0.08)'
        ctx.fillRect(x + 4, y + 2, w - 8, 4)
      }
    }
    // Occasional mossy crevices
    ctx.fillStyle = 'rgba(20, 95, 82, 0.14)'
    for (let i = 0; i < 40; i++) {
      ctx.beginPath()
      ctx.arc((i * 89) % 512, (i * 137) % 512, 10 + (i % 12), 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}

/** Painted antique celestial star-chart tapestry / framed occult map texture. */
function createStarChartTexture(): THREE.CanvasTexture {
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
    // Concentric zodiac orbital rings
    ctx.strokeStyle = 'rgba(217, 150, 48, 0.55)'
    ctx.lineWidth = 1.6
    ;[32, 58, 78].forEach((r) => {
      ctx.beginPath()
      ctx.arc(128, 96, r, 0, Math.PI * 2)
      ctx.stroke()
    })
    // Constellation lines & gold stars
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
    pts.forEach(([x, y]) => {
      ctx.beginPath()
      ctx.arc(x, y, 3.2, 0, Math.PI * 2)
      ctx.fill()
    })
    // Center crescent moon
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
function CarvedBalustersAndWainscoting({
  woodTex,
  woodBump,
}: {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const balusterRef = useRef<THREE.InstancedMesh>(null)
  const panelRef = useRef<THREE.InstancedMesh>(null)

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

  useEffect(() => {
    return () => balusterGeo.dispose()
  }, [balusterGeo])

  // Populate static turned balusters along left & right front balustrade railings
  useEffect(() => {
    const mesh = balusterRef.current
    if (!mesh) return
    let idx = 0
    const spans: [number, number][] = [
      [-7.4, -1.85],
      [1.85, 7.4],
    ]
    spans.forEach(([x0, x1]) => {
      const count = 13
      for (let i = 0; i < count; i++) {
        const x = x0 + (i / (count - 1)) * (x1 - x0)
        _instDummy.position.set(x, 0.06, 7.6)
        _instDummy.rotation.set(0, 0, 0)
        _instDummy.scale.set(1, 1, 1)
        _instDummy.updateMatrix()
        mesh.setMatrixAt(idx++, _instDummy.matrix)
      }
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  // Populate recessed mahogany wainscoting decorative panels along side & back walls
  useEffect(() => {
    const mesh = panelRef.current
    if (!mesh) return
    let idx = 0
    const zPositions = [-5.9, -2.4, 1.0, 4.1, 6.2]
    zPositions.forEach((z) => {
      // Left wall (-X) — cleanly proud of -7.82 wainscoting face (zero coplanar Z-fighting!)
      _instDummy.position.set(-7.785, 0.72, z)
      _instDummy.rotation.set(0, Math.PI / 2, 0)
      _instDummy.scale.set(1.5, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)
      // Right wall (+X)
      _instDummy.position.set(7.785, 0.72, z)
      _instDummy.rotation.set(0, -Math.PI / 2, 0)
      _instDummy.scale.set(1.5, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)
    })
    // Back wall panels flanking hearth — cleanly proud of -7.42 wainscoting face
    ;[-6.5, -4.6, -2.7, 2.7, 4.6, 6.5].forEach((x) => {
      _instDummy.position.set(x, 0.72, -7.385)
      _instDummy.rotation.set(0, 0, 0)
      _instDummy.scale.set(1.35, 0.88, 0.06)
      _instDummy.updateMatrix()
      mesh.setMatrixAt(idx++, _instDummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <group>
      {/* 26 Lathe-Turned Victorian Balustrade Spindles */}
      <instancedMesh
        ref={balusterRef}
        args={[balusterGeo, undefined, 26]}
        frustumCulled={false}
        castShadow
      >
        <meshStandardMaterial map={woodTex} roughness={0.58} />
      </instancedMesh>
      {/* 16 Recessed Carved-Wood Wainscoting Panels */}
      <instancedMesh ref={panelRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.62} />
      </instancedMesh>
      {/* Antique Brass Baseboard Quarter-Round Accent Strip along Back & Side Walls */}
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

/** 2. Dense Apothecary Wall Shelves stocked with 28 colorful corked potion vials, jars & books + Gallery Salon. */
function WallApothecaryShelvesAndGallery() {
  const bottlesRef = useRef<THREE.InstancedMesh>(null)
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

  useEffect(() => {
    return () => {
      starChartTex.dispose()
      bottleGeo.dispose()
    }
  }, [starChartTex, bottleGeo])

  useEffect(() => {
    const mesh = bottlesRef.current
    if (!mesh) return
    const palette = ['#d97706', '#0d9488', '#be123c', '#7c3aed', '#2563eb', '#15803d']
    let idx = 0
    // Left-wall double apothecary shelves centered cleanly in Bay B (z = -3.55..-2.15, y = 2.26 & 2.86 — well above alcove banners!)
    ;[2.29, 2.89].forEach((sy, si) => {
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
    })
    // Right-wall double apothecary shelves centered cleanly in Bay C south (z = 2.2..3.6, clear of Lady Portrait & pilaster!)
    ;[2.29, 2.89].forEach((sy, si) => {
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
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  return (
    <group>
      {/* Left-wall Twin Apothecary Shelves (Bay B) */}
      {[2.25, 2.85].map((sy, i) => (
        <group key={`ls-${i}`} position={[-7.68, sy, -2.86]}>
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
      {/* Right-wall Twin Apothecary Shelves (Bay C south) */}
      {[2.25, 2.85].map((sy, i) => (
        <group key={`rs-${i}`} position={[7.68, sy, 2.9]}>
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

      {/* 28 Instanced Colorful Corked Alchemical Bottles & Elixir Vials */}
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

      {/* Framed Celestial Star-Chart Map centered cleanly in Right-Wall Bay B */}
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

      {/* Oval Gilded Cameo Mini-Portraits flanking the Left Portrait inside Bay C (zero pilaster overlap!) */}
      {[0.28, 2.38].map((pz, i) => (
        <group
          key={i}
          position={[-7.84, 2.76 + (i === 0 ? 0.14 : -0.12), pz]}
          rotation={[0, Math.PI / 2, i === 0 ? -0.05 : 0.06]}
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

/** 3. Rich Mantelpiece Curios, Botanical Succulents, Brass Orrery, Sculpted Birdcage & Spider. */
function CuriosOrreryAndBirdcage() {
  const orreryARef = useRef<THREE.Mesh>(null)
  const orreryBRef = useRef<THREE.Mesh>(null)
  const cageRef = useRef<THREE.Group>(null)
  const spiderRef = useRef<THREE.Group>(null)
  const threadRef = useRef<THREE.Mesh>(null)

  const { fernGeo, umbrellaGeo, umbrellaHandleGeo, broomHeadGeo, spiderLegGeo, flameGeo } =
    useMemo(() => {
      const fern = createFernFrondGeometry()
      const umb = createSculptedLathe(
        [
          [0.0, 0.0],
          [0.068, 0.16],
          [0.056, 0.44],
          [0.032, 0.72],
          [0.014, 0.86],
        ],
        {
          curveSteps: 6,
          radialSegments: 14,
          pleatCount: 7,
          pleatAmp: 0.11,
          pleatStartY: 0.1,
          pleatEndY: 0.88,
        },
      )
      const handle = createTaperedTube(
        [
          [0, 0.82, 0],
          [0, 0.98, 0],
          [0.04, 1.05, 0],
          [0.095, 1.02, 0],
          [0.1, 0.95, 0],
        ],
        0.015,
        0.014,
        8,
        6,
      )
      const broom = createSculptedLathe(
        [
          [0.028, 0.0],
          [0.045, 0.08],
          [0.125, 0.24],
          [0.15, 0.38],
          [0.0, 0.39],
        ],
        {
          curveSteps: 6,
          radialSegments: 16,
          pleatCount: 10,
          pleatAmp: 0.1,
          pleatStartY: 0.2,
          pleatEndY: 0.95,
        },
      )
      const sLeg = createTaperedTube(
        [
          [0, 0, 0],
          [0.06, 0.045, 0.01],
          [0.115, -0.025, 0.02],
          [0.13, -0.07, 0.02],
        ],
        0.009,
        0.004,
        6,
        5,
      )
      const flame = createSculptedFlameGeometry(0.03, 0.085)
      return {
        fernGeo: fern,
        umbrellaGeo: umb,
        umbrellaHandleGeo: handle,
        broomHeadGeo: broom,
        spiderLegGeo: sLeg,
        flameGeo: flame,
      }
    }, [])

  useEffect(() => {
    return () => {
      fernGeo.dispose()
      umbrellaGeo.dispose()
      umbrellaHandleGeo.dispose()
      broomHeadGeo.dispose()
      spiderLegGeo.dispose()
      flameGeo.dispose()
    }
  }, [fernGeo, umbrellaGeo, umbrellaHandleGeo, broomHeadGeo, spiderLegGeo, flameGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orreryARef.current) {
      orreryARef.current.rotation.y = t * 0.85
      orreryARef.current.rotation.x = 0.45 + Math.sin(t * 0.5) * 0.15
    }
    if (orreryBRef.current) {
      orreryBRef.current.rotation.y = -t * 1.15
      orreryBRef.current.rotation.z = 0.65
    }
    if (cageRef.current) {
      cageRef.current.rotation.z = Math.sin(t * 1.35) * 0.065
      cageRef.current.rotation.y = Math.sin(t * 0.55) * 0.35
    }
    // Cute little velvet attic spider rappelling gently from the upper-right beam
    if (spiderRef.current && threadRef.current) {
      const cycle = (t * 0.22) % 1
      const drop =
        cycle < 0.3
          ? cycle / 0.3
          : cycle < 0.65
            ? 1 + Math.sin(t * 4) * 0.04
            : Math.max(0, 1 - (cycle - 0.65) / 0.35)
      const len = 0.12 + drop * 1.15
      spiderRef.current.position.y = 4.18 - len
      spiderRef.current.rotation.y = Math.sin(t * 2.5) * 0.6
      threadRef.current.scale.set(1, len, 1)
      threadRef.current.position.y = 4.18 - len * 0.5
    }
  })

  return (
    <group>
      {/* MANTELPIECE MICRO-CLUTTER: Crystal Ball, Stacked Grimoires & Trailing Ivy */}
      <group position={[0, 2.44, -6.78]}>
        {/* Miniature Crystal Ball on Brass Tripod Claw */}
        <group position={[-0.78, 0.14, 0.05]}>
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.07, 0.11, 0.08, 12]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.13, 16, 14]} />
            <meshPhysicalMaterial
              color="#a78bfa"
              emissive="#7c3aed"
              emissiveIntensity={0.65}
              roughness={0.08}
              clearcoat={1}
              transparent
              opacity={0.84}
            />
          </mesh>
        </group>
        {/* Tiny Stacked Leather Grimoires + Crimson Scroll */}
        <group position={[0.78, 0.04, 0.02]}>
          <mesh position={[0, 0, 0]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.34, 0.08, 0.24]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.68} />
          </mesh>
          <mesh position={[0.02, 0.075, 0]} rotation={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.28, 0.07, 0.21]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.68} />
          </mesh>
          <mesh position={[-0.04, 0.13, 0.02]} rotation={[0, 0.35, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.26, 8]} />
            <meshStandardMaterial color="#d4c7b0" roughness={0.82} />
          </mesh>
        </group>
        {/* Trailing Sculpted Botanical Mantel Ivy Fronds Draping Over Right Edge */}
        {[0, 1, 2, 3, 4].map((vi) => (
          <mesh
            key={vi}
            geometry={fernGeo}
            position={[1.56 + vi * 0.04, 0.03 - vi * 0.12, 0.16 + Math.sin(vi * 1.4) * 0.03]}
            rotation={[1.95 + vi * 0.12, 0.4 + vi * 0.5, -0.35]}
            scale={[0.38, 0.36, 0.38]}
          >
            <meshStandardMaterial
              color={vi % 2 === 0 ? '#16654e' : '#0f5140'}
              roughness={0.78}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* WINDOW SILL POTTED SCULPTED MOON-SUCCULENT ROSETTES & WAX BOTTLES */}
      {[-4.6, 4.6].map((wx, wi) => (
        <group key={wx} position={[wx, 1.62, -7.32]}>
          {/* Terracotta pot with multi-frond glowing moon-succulent rosette */}
          <group position={[-0.72, 0, 0]}>
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.145, 0.1, 0.2, 14]} />
              <meshStandardMaterial color="#8c4228" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.14, 0.018, 6, 14]} />
              <meshStandardMaterial color="#a14f32" roughness={0.76} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((bi) => (
              <mesh
                key={bi}
                geometry={fernGeo}
                position={[0, 0.19, 0]}
                rotation={[0.38, (bi / 6) * Math.PI * 2 + wi, 0]}
                scale={[0.38, 0.35, 0.38]}
              >
                <meshStandardMaterial
                  color={bi % 2 === 0 ? '#0f766e' : '#115e59'}
                  emissive="#14b8a6"
                  emissiveIntensity={0.32}
                  roughness={0.72}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
          {/* Tiny stack of 2 dusty books on the right sill */}
          <mesh position={[0.68, 0.04, 0]} rotation={[0, wi === 0 ? 0.2 : -0.25, 0]}>
            <boxGeometry args={[0.32, 0.08, 0.22]} />
            <meshStandardMaterial color="#581c87" roughness={0.7} />
          </mesh>
          <mesh position={[0.66, 0.11, 0]} rotation={[0, wi === 0 ? -0.12 : 0.15, 0]}>
            <boxGeometry args={[0.26, 0.06, 0.19]} />
            <meshStandardMaterial color="#065f46" roughness={0.7} />
          </mesh>
          {/* Velvet Curtain Gold Tie-Back Cords */}
          {[-1.12, 1.12].map((cx) => (
            <mesh key={cx} position={[cx, 0.72, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.025, 6, 14]} />
              <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.32} />
            </mesh>
          ))}
        </group>
      ))}

      {/* BACK-RIGHT: Spinning Antique Brass Celestial Armillary Orrery on Pedestal */}
      <group position={[5.65, 0, -6.95]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.34, 1.12, 12]} />
          <meshStandardMaterial color="#321b16" roughness={0.64} />
        </mesh>
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.36, 0.32, 0.08, 16]} />
          <meshStandardMaterial color="#4a2820" roughness={0.55} />
        </mesh>
        <group position={[0, 1.56, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.04, 0.12, 0.14, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh ref={orreryARef}>
            <torusGeometry args={[0.28, 0.02, 8, 28]} />
            <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh ref={orreryBRef}>
            <torusGeometry args={[0.21, 0.018, 8, 24]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.095, 14, 14]} />
            <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={1.25} />
          </mesh>
        </group>
      </group>

      {/* BACK-LEFT OVERHEAD: Sculpted Victorian Brass Birdcage (arched dome ribs, zero ugly wireframe!) */}
      <group ref={cageRef} position={[-6.85, 4.02, -5.8]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
          <meshStandardMaterial color="#382d42" metalness={0.82} roughness={0.32} />
        </mesh>
        <group position={[0, -0.78, 0]}>
          {/* Molded base pan & upper rim ring */}
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.25, 0.2, 0.065, 16]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.016, 6, 18]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* 4 sculpted semicircular arched brass dome ribs + crown hanging loop */}
          {[0, 1, 2, 3].map((ai) => (
            <mesh key={ai} position={[0, 0.24, 0]} rotation={[0, (ai / 4) * Math.PI, 0]}>
              <torusGeometry args={[0.24, 0.011, 5, 16, Math.PI]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, 0.51, 0]}>
            <torusGeometry args={[0.045, 0.012, 6, 12]} />
            <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* 8 vertical brass cage bars + wooden perch */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((bi) => {
            const a = (bi / 8) * Math.PI * 2
            return (
              <mesh key={bi} position={[Math.cos(a) * 0.238, 0, Math.sin(a) * 0.238]}>
                <cylinderGeometry args={[0.008, 0.008, 0.48, 6]} />
                <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.25} />
              </mesh>
            )
          })}
          <mesh position={[0, -0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
            <meshStandardMaterial color="#5c3620" roughness={0.78} />
          </mesh>
          {/* Glowing spirit firefly flame cozy inside */}
          <mesh geometry={flameGeo} position={[0, -0.02, 0]}>
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.8}
              roughness={0.26}
            />
          </mesh>
        </group>
      </group>

      {/* FRONT-LEFT ENTRY: Sculpted Umbrella (pleated silk + curved J-hook) & Fluted Witch-Broom Stand */}
      <group position={[-7.25, 0, 5.25]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.18, 0.68, 16]} />
          <meshStandardMaterial color="#3d241c" metalness={0.25} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.022, 8, 18]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
        {/* Pleated Folded Plum Silk Umbrella with Curved J-Hook Handle */}
        <group position={[-0.06, 0.26, 0.04]} rotation={[0.12, 0, 0.14]}>
          <mesh geometry={umbrellaGeo} castShadow>
            <meshPhysicalMaterial
              color="#581c87"
              roughness={0.72}
              sheen={0.55}
              sheenColor="#c4b5fd"
            />
          </mesh>
          <mesh geometry={umbrellaHandleGeo}>
            <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.24} />
          </mesh>
        </group>
        {/* Sculpted Witch's Fluted Straw Broomstick with Brass Binding Bands */}
        <group position={[0.07, 0.82, -0.04]} rotation={[-0.1, 0, -0.15]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.022, 0.024, 1.48, 10]} />
            <meshStandardMaterial color="#5c3620" roughness={0.78} />
          </mesh>
          <mesh geometry={broomHeadGeo} position={[0, 0.44, 0]} castShadow>
            <meshStandardMaterial color="#966a35" roughness={0.92} />
          </mesh>
          {[0.48, 0.56].map((by) => (
            <mesh key={by} position={[0, by, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.052, 0.012, 6, 12]} />
              <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.25} />
            </mesh>
          ))}
        </group>
      </group>

      {/* FRONT-RIGHT: Stacked Vintage Valise (with brass handle & clasps) & Ribboned Hatbox atop Steamer Trunk */}
      <group position={[6.15, 0.92, 6.42]} rotation={[0, -0.45, 0]}>
        <group position={[0.24, 0.14, 0.02]} rotation={[0, 0.25, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.28, 0.36]} />
            <meshStandardMaterial color="#6b1f35" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.02, 0.185]}>
            <torusGeometry args={[0.065, 0.012, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          {[-0.18, 0.18].map((sx) => (
            <mesh key={sx} position={[sx, 0, 0]}>
              <boxGeometry args={[0.04, 0.29, 0.37]} />
              <meshStandardMaterial color="#2b1712" roughness={0.72} />
            </mesh>
          ))}
        </group>
        <group position={[0.24, 0.34, 0.02]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.18, 0.18, 0.16, 18]} />
            <meshStandardMaterial color="#1f4954" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.045, 18]} />
            <meshStandardMaterial color="#2a5e6b" roughness={0.66} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.182, 0.012, 6, 18]} />
            <meshStandardMaterial color="#c89643" metalness={0.82} roughness={0.26} />
          </mesh>
        </group>
      </group>

      {/* UPPER-RIGHT BEAM: Sculpted 8-Legged Velvet Manor Spider on Silky Thread */}
      <mesh ref={threadRef} position={[6.65, 3.6, -7.26]}>
        <cylinderGeometry args={[0.005, 0.005, 1, 6]} />
        <meshBasicMaterial color="#cbd5e1" transparent opacity={0.45} />
      </mesh>
      <group ref={spiderRef} position={[6.65, 3.1, -7.26]}>
        <mesh>
          <sphereGeometry args={[0.06, 12, 10]} />
          <meshPhysicalMaterial color="#3b1675" roughness={0.55} sheen={0.6} sheenColor="#c4b5fd" />
        </mesh>
        <mesh position={[0, -0.055, 0.035]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#241547" roughness={0.52} />
        </mesh>
        {[-0.018, 0.018, -0.008, 0.008].map((ex, ei) => (
          <mesh key={ei} position={[ex, -0.05 + (ei >= 2 ? 0.014 : 0), 0.072]}>
            <sphereGeometry args={[ei >= 2 ? 0.007 : 0.01, 6, 6]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.6} />
          </mesh>
        ))}
        {/* 8 curved jointed spider legs */}
        {[-1, 1].map((side) =>
          [-0.48, -0.16, 0.16, 0.48].map((yaw, li) => (
            <mesh
              key={`${side}-${li}`}
              geometry={spiderLegGeo}
              position={[side * 0.03, -0.025, 0.01]}
              rotation={[0, yaw, 0]}
              scale={[side, 1, 1]}
            >
              <meshStandardMaterial color="#1e1338" roughness={0.6} />
            </mesh>
          )),
        )}
      </group>
    </group>
  )
}

/** 4. Expansive Exterior Haunted Manor Diorama: Cobblestone Courtyard, Twisted Autumn Trees, Pumpkins, Bats & Distant Horizon Hills. */
function ExpansiveExteriorDiorama({
  mossStoneTex,
  mossStoneBump,
}: {
  mossStoneTex: THREE.CanvasTexture
  mossStoneBump: THREE.CanvasTexture
}) {
  const cobbleTex = useMemo(() => createCourtyardCobbleTexture(), [])
  const batsRef = useRef<THREE.InstancedMesh>(null)
  const firefliesRef = useRef<THREE.InstancedMesh>(null)

  // Sculpted exterior autumn trees, ribbed Victorian pumpkins & swept-wing night-bats
  const { branchGeo, pumpkinGeo, pumpkinStemGeo, batGeo } = useMemo(() => {
    const branch = createTaperedTube(
      [
        [0, 0, 0],
        [0.12, 1.2, 0.1],
        [-0.08, 2.5, -0.08],
        [0.35, 3.5, 0.25],
        [0.75, 4.1, 0.45],
      ],
      0.34,
      0.05,
      10,
      9,
    )
    const pumpkin = createRibbedPumpkinGeometry()
    const stem = createTaperedTube(
      [
        [0, 0.62, 0],
        [0.06, 0.92, 0.04],
        [0.18, 1.12, -0.04],
        [0.24, 1.18, -0.1],
      ],
      0.16,
      0.06,
      6,
      6,
    )
    const bat = createBatSilhouetteGeometry()
    return {
      branchGeo: branch,
      pumpkinGeo: pumpkin,
      pumpkinStemGeo: stem,
      batGeo: bat,
    }
  }, [])

  useEffect(() => {
    return () => {
      cobbleTex.dispose()
      branchGeo.dispose()
      pumpkinGeo.dispose()
      pumpkinStemGeo.dispose()
      batGeo.dispose()
    }
  }, [cobbleTex, branchGeo, pumpkinGeo, pumpkinStemGeo, batGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    // Distant silhouetted night-bats circling peacefully across the moonlit sky
    if (batsRef.current) {
      for (let i = 0; i < 6; i++) {
        const a = t * (0.45 + i * 0.06) + i * 1.1
        _batDummy.position.set(
          Math.sin(a) * (6.5 + (i % 3) * 2.2),
          4.4 + Math.cos(a * 1.6 + i) * 0.75,
          -11.2 - (i % 3) * 1.2,
        )
        _batDummy.rotation.set(
          -0.35,
          Math.cos(a) > 0 ? 0.25 : -0.25,
          Math.sin(t * 14 + i * 2) * 0.32,
        )
        _batDummy.scale.set(0.36, 0.26, 0.36)
        _batDummy.updateMatrix()
        batsRef.current.setMatrixAt(i, _batDummy.matrix)
      }
      batsRef.current.instanceMatrix.needsUpdate = true
    }

    // Warm golden courtyard fireflies dancing around the exterior streetlamps & trees
    if (firefliesRef.current) {
      for (let i = 0; i < 18; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const baseX = i < 10 ? side * 2.85 : side * 10.2
        const baseZ = i < 10 ? 8.45 : -1.5 + (i % 5) * 1.8
        const ph = t * (1.2 + (i % 4) * 0.25) + i * 1.3
        _fireflyDummy.position.set(
          baseX + Math.sin(ph) * 0.95,
          1.4 + Math.cos(ph * 1.3) * 0.65,
          baseZ + Math.cos(ph * 0.8) * 0.95,
        )
        const s = 0.036 + Math.sin(t * 4 + i) * 0.018
        _fireflyDummy.scale.setScalar(s)
        _fireflyDummy.updateMatrix()
        firefliesRef.current.setMatrixAt(i, _fireflyDummy.matrix)
      }
      firefliesRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Textured Wet Moonlit Cobblestone Courtyard Apron cleanly above outer terrace (-0.42) — zero Z-fighting! */}
      <mesh position={[0, -0.404, 0.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 26]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.62} metalness={0.14} />
      </mesh>

      {/* Textured Mossy Cut-Stone Garden Retaining Walls with Sculpted Stone Finial Piers */}
      {([-10.4, 10.4] as const).map((wx) => (
        <group key={wx} position={[wx, -0.1, 0.8]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.55, 0.68, 18.5]} />
            <meshStandardMaterial
              map={mossStoneTex}
              bumpMap={mossStoneBump}
              bumpScale={0.05}
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[0.68, 0.1, 18.7]} />
            <meshStandardMaterial map={mossStoneTex} color="#b4b2c8" roughness={0.82} />
          </mesh>
          {[-8.8, 0, 8.8].map((pz) => (
            <group key={pz} position={[0, 0.42, pz]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.32, 0.38, 0.36, 8]} />
                <meshStandardMaterial map={mossStoneTex} roughness={0.84} />
              </mesh>
              <mesh position={[0, 0.46, 0]}>
                <sphereGeometry args={[0.18, 10, 8]} />
                <meshStandardMaterial map={mossStoneTex} color="#c4c2d8" roughness={0.76} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Sculpted Gnarled Autumn Manor Trees (3 branching limbs, flared roots & high-detail layered foliage) */}
      {[
        [-11.55, -3.5, 0.4],
        [11.55, -3.5, -2.5],
        [-11.45, 4.8, 1.2],
        [11.45, 4.8, -1.4],
      ].map(([tx, tz, yaw], i) => (
        <group key={i} position={[tx, -0.45, tz]} rotation={[0, yaw, 0]}>
          <mesh geometry={branchGeo} castShadow>
            <meshStandardMaterial color="#2e1d1a" roughness={0.9} />
          </mesh>
          <mesh
            geometry={branchGeo}
            scale={[0.74, 0.82, 0.74]}
            rotation={[0, 2.15, 0.12]}
            castShadow
          >
            <meshStandardMaterial color="#2e1d1a" roughness={0.9} />
          </mesh>
          <mesh
            geometry={branchGeo}
            scale={[0.62, 0.7, 0.62]}
            rotation={[0.08, 4.25, -0.1]}
            castShadow
          >
            <meshStandardMaterial color="#2b1b18" roughness={0.9} />
          </mesh>
          {/* Smooth high-detail layered russet-plum autumn foliage clusters */}
          {[
            [0.62, 4.2, 0.42, 1.12, '#7c2d12'],
            [-0.45, 3.85, -0.32, 0.96, '#6b1d36'],
            [0.12, 4.72, -0.1, 0.9, '#9a3412'],
            [-0.1, 3.45, 0.55, 0.72, '#5e1a36'],
          ].map(([cx, cy, cz, r, col], ci) => (
            <mesh
              key={ci}
              position={[cx as number, cy as number, cz as number]}
              scale={[1.08, 0.86, 1.05]}
              castShadow
            >
              <icosahedronGeometry args={[r as number, 2]} />
              <meshStandardMaterial color={col as string} roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Sculpted 9-Ribbed Glowing Jack-o'-Lantern Pumpkins with Curved Vine Stems */}
      {[
        [-2.28, -0.22, 8.2, 0.24, 0.25],
        [-2.52, -0.29, 8.82, 0.16, -0.4],
        [2.28, -0.22, 8.2, 0.22, -0.3],
        [2.54, -0.3, 8.78, 0.15, 0.35],
      ].map(([px, py, pz, r, rotY], i) => (
        <group key={i} position={[px, py, pz]} rotation={[0, rotY, 0]} scale={r}>
          <mesh geometry={pumpkinGeo} castShadow>
            <meshStandardMaterial
              color="#c2410c"
              emissive="#ea580c"
              emissiveIntensity={0.34}
              roughness={0.56}
            />
          </mesh>
          <mesh geometry={pumpkinStemGeo}>
            <meshStandardMaterial color="#3f6212" roughness={0.86} />
          </mesh>
          {/* Warm carved glowing jack-o'-lantern eyes facing forward (+Z) */}
          {[-0.36, 0.36].map((ex) => (
            <mesh key={ex} position={[ex, 0.16, 0.94]} rotation={[0, 0, ex < 0 ? 0.2 : -0.2]}>
              <coneGeometry args={[0.14, 0.22, 3]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.75} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Distant Rolling Misty Moor Hills & Silhouette Gothic Manor Turrets on the Horizon */}
      <group position={[0, -0.4, -19.5]}>
        {[-12, -3, 7, 15].map((hx, hi) => (
          <mesh key={hi} position={[hx, 0.4, (hi % 2) * -2]} scale={[1.8, 0.65, 1]}>
            <sphereGeometry args={[4.8, 16, 12]} />
            <meshStandardMaterial color="#100d20" roughness={0.98} />
          </mesh>
        ))}
        {/* Distant Gothic Spire Silhouette behind Right Window */}
        <group position={[8.2, 2.2, -2.5]}>
          <mesh>
            <cylinderGeometry args={[0.9, 1.1, 4.5, 8]} />
            <meshStandardMaterial color="#0e0b1c" roughness={0.98} />
          </mesh>
          <mesh position={[0, 3.6, 0]}>
            <coneGeometry args={[1.15, 2.8, 8]} />
            <meshStandardMaterial color="#0e0b1c" roughness={0.98} />
          </mesh>
          <mesh position={[0, 1.2, 0.92]}>
            <planeGeometry args={[0.24, 0.44]} />
            <meshBasicMaterial color="#d97706" />
          </mesh>
        </group>
      </group>

      {/* Distant Sculpted Swept-Wing Night-Bats & Courtyard Firefly Swarms */}
      <instancedMesh ref={batsRef} args={[batGeo, undefined, 6]} frustumCulled={false}>
        <meshStandardMaterial color="#18122b" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={firefliesRef} args={[undefined, undefined, 18]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fde68a" />
      </instancedMesh>
    </group>
  )
}

/** 5. Room-Specific Signature Architectural & Props Dressing tailored to each of the 5 Manor Wings! */
function WingSignatureDressing({
  shift,
  woodTex,
}: {
  shift: number
  woodTex: THREE.CanvasTexture
}) {
  const { flameGeo, bannerTex, fernGeo } = useMemo(
    () => ({
      flameGeo: createSculptedFlameGeometry(0.036, 0.11),
      bannerTex: createManorBannerTexture(),
      fernGeo: createFernFrondGeometry(),
    }),
    [],
  )
  useEffect(() => {
    return () => {
      flameGeo.dispose()
      bannerTex.dispose()
      fernGeo.dispose()
    }
  }, [flameGeo, bannerTex, fernGeo])

  if (shift === 2) {
    // MOONLIT CONSERVATORY: Hanging Wrought-Iron Fern Baskets with Lush Radiating Fronds & Climbing Ivy
    return (
      <group>
        {[-5.6, 5.6].map((x) =>
          [-4.2, 2.4].map((z) => (
            <group key={`${x}-${z}`} position={[x, 3.85, z]}>
              <mesh position={[0, -0.25, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.5, 6]} />
                <meshStandardMaterial color="#2c2438" metalness={0.8} />
              </mesh>
              <mesh position={[0, -0.55, 0]}>
                <cylinderGeometry args={[0.3, 0.16, 0.22, 12]} />
                <meshStandardMaterial color="#b45309" metalness={0.78} roughness={0.32} />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((bi) => (
                <mesh
                  key={bi}
                  geometry={fernGeo}
                  position={[0, -0.46, 0]}
                  rotation={[0.45, (bi / 6) * Math.PI * 2, 0]}
                  scale={[0.85, 0.78, 0.85]}
                >
                  <meshStandardMaterial
                    color={bi % 2 === 0 ? '#0f6a5e' : '#145348'}
                    emissive="#0d9488"
                    emissiveIntensity={0.26}
                    roughness={0.74}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              ))}
            </group>
          )),
        )}
        {/* Sculpted botanical climbing ivy clusters along back-left & back-right corner pillars */}
        {[-7.4, 7.4].map((px) =>
          [0.7, 1.4, 2.1, 2.8, 3.45].map((py, i) => (
            <group key={`${px}-${i}`} position={[px, py, -6.92 + Math.sin(i * 1.4) * 0.1]}>
              {[0, 1, 2].map((bi) => (
                <mesh
                  key={bi}
                  geometry={fernGeo}
                  rotation={[0.45, (bi / 3) * Math.PI * 2 + i * 0.8, 0.2]}
                  scale={[0.45, 0.42, 0.45]}
                >
                  <meshStandardMaterial
                    color={bi % 2 === 0 ? '#146450' : '#0f4f40'}
                    roughness={0.78}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              ))}
            </group>
          )),
        )}
      </group>
    )
  }

  if (shift === 3) {
    // ARCANE LIBRARY: Rolling Mahogany Library Ladder resting flush on Back Wall + Back-Wall Grimoire Stacks
    return (
      <group>
        {/* Rolling Library Ladder resting cleanly against the back wall (never stabs through wall!) */}
        <group position={[2.72, 0, -6.78]} rotation={[-0.17, 0, 0]}>
          {[-0.26, 0.26].map((lx) => (
            <mesh key={lx} position={[lx, 1.75, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 3.5, 8]} />
              <meshStandardMaterial color="#4e2b1d" roughness={0.62} />
            </mesh>
          ))}
          {[0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.3].map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 0.52, 8]} />
              <meshStandardMaterial color="#633826" roughness={0.62} />
            </mesh>
          ))}
        </group>
        {/* Floor Stacks of Ancient Grimoires tucked cleanly beneath the back windows (clear of all aisles!) */}
        {[-3.35, 3.75].map((bx, bi) => (
          <group key={bi} position={[bx, 0, -6.85]}>
            {[0, 1, 2, 3].map((k) => (
              <mesh
                key={k}
                position={[0, 0.045 + k * 0.085, 0]}
                rotation={[0, k * 0.35 + bi, 0]}
                castShadow
              >
                <boxGeometry args={[0.4 - k * 0.03, 0.08, 0.3 - k * 0.02]} />
                <meshStandardMaterial
                  color={k % 2 === 0 ? '#581c87' : '#7f1d1d'}
                  roughness={0.72}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    )
  }

  if (shift === 4) {
    // PHANTOM BANQUET HALL: Painted Heraldic Tapestry Wall Banners flanking the Hearth (clear of both windows!)
    return (
      <group>
        {[-2.58, 2.58].map((bx, i) => (
          <group key={i} position={[bx, 2.55, -7.42]}>
            <mesh position={[0, 0.72, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.032, 0.032, 0.92, 8]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.05, 0.02]}>
              <boxGeometry args={[0.74, 1.32, 0.03]} />
              <meshStandardMaterial
                map={bannerTex}
                emissiveMap={bannerTex}
                emissive="#fbbf24"
                emissiveIntensity={0.14}
                roughness={0.82}
              />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  if (shift === 5) {
    // GRAND STARLIGHT ATRIUM: Detailed Brass Observatory Telescopes with stepped drawtube, lens hood & focus dials
    return (
      <group>
        {([-4.35, 4.35] as const).map((tx, i) => (
          <group key={i} position={[tx, 0, -6.75]} rotation={[0, i === 0 ? 0.2 : -0.2, 0]}>
            {[0, 1, 2].map((li) => {
              const a = (li / 3) * Math.PI * 2
              return (
                <mesh
                  key={li}
                  position={[Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22]}
                  rotation={[Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24]}
                  castShadow
                >
                  <cylinderGeometry args={[0.024, 0.032, 1.15, 10]} />
                  <meshStandardMaterial color="#3b2218" roughness={0.6} />
                </mesh>
              )
            })}
            {/* Brass Tripod Yoke Collar */}
            <mesh position={[0, 1.1, 0]}>
              <cylinderGeometry args={[0.095, 0.11, 0.12, 14]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
            </mesh>
            {/* Stepped Optical Tube Assembly with Lens Hood, Glass Objective & Eyepiece */}
            <group position={[0, 1.28, -0.05]} rotation={[0.55, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.082, 0.11, 0.98, 18]} />
                <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.56, 0]}>
                <cylinderGeometry args={[0.045, 0.068, 0.28, 14]} />
                <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.52, 0]}>
                <cylinderGeometry args={[0.125, 0.115, 0.16, 18]} />
                <meshStandardMaterial color="#92400e" metalness={0.86} roughness={0.24} />
              </mesh>
              <mesh position={[0, -0.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.11, 16]} />
                <meshPhysicalMaterial
                  color="#93c5fd"
                  emissive="#3b82f6"
                  emissiveIntensity={0.45}
                  roughness={0.1}
                  clearcoat={1}
                />
              </mesh>
              {[-0.095, 0.095].map((kx) => (
                <mesh key={kx} position={[kx, 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.028, 0.028, 0.04, 10]} />
                  <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
                </mesh>
              ))}
            </group>
          </group>
        ))}
      </group>
    )
  }

  // ROOM 1 (CANDLELIGHT PARLOR): Detailed 4-Wheel Antique Brass & Carved-Wood Parlor Tea-Cart
  return (
    <group position={[5.85, 0, -5.2]} rotation={[0, -0.55, 0]}>
      {[0.24, 0.78].map((ty) => (
        <mesh key={ty} position={[0, ty, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.06, 0.52]} />
          <meshStandardMaterial map={woodTex} roughness={0.54} />
        </mesh>
      ))}
      {(
        [
          [-0.34, -0.22],
          [0.34, -0.22],
          [-0.34, 0.22],
          [0.34, 0.22],
        ] as const
      ).map(([lx, lz], i) => (
        <group key={i} position={[lx, 0, lz]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.82, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.095, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.085, 0.016, 6, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.095, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 0.03, 8]} />
            <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      ))}
      {/* Brass Push-Handle Rail on left end */}
      <mesh position={[-0.38, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.46, 8]} />
        <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
      </mesh>
      {/* Sculpted Spectral Crystal Decanter, Porcelain Teacups & Brass Candlestick atop cart */}
      <group position={[-0.16, 0.81, 0]}>
        <mesh position={[0, 0.11, 0]}>
          <sphereGeometry args={[0.1, 14, 12]} />
          <meshPhysicalMaterial
            color="#2dd4bf"
            emissive="#0d9488"
            emissiveIntensity={0.62}
            roughness={0.14}
            clearcoat={0.9}
          />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.032, 0.05, 0.1, 10]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
      </group>
      {[-0.08, 0.1].map((tz, ti) => (
        <group key={ti} position={[0.06, 0.82, tz]}>
          <mesh>
            <cylinderGeometry args={[0.065, 0.045, 0.015, 12]} />
            <meshStandardMaterial color="#e6dcc9" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.038, 0]}>
            <cylinderGeometry args={[0.042, 0.028, 0.06, 12]} />
            <meshStandardMaterial color="#f5efe4" roughness={0.35} />
          </mesh>
        </group>
      ))}
      <group position={[0.24, 0.81, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.032, 0.055, 0.1, 10]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.022, 0.025, 0.1, 10]} />
          <meshStandardMaterial color="#e6dcc9" roughness={0.55} />
        </mesh>
        <mesh geometry={flameGeo} position={[0, 0.19, 0]}>
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.55} />
        </mesh>
      </group>
    </group>
  )
}

/** Master Environmental Craft Layer reusing shared parent textures (zero redundant canvas uploads!). */
export const ManorRichDetails = React.memo(function ManorRichDetails({
  shift,
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
}: {
  shift: number
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  mossStoneTex: THREE.CanvasTexture
  mossStoneBump: THREE.CanvasTexture
}) {
  return (
    <group>
      <CarvedBalustersAndWainscoting woodTex={woodTex} woodBump={woodBump} />
      <WallApothecaryShelvesAndGallery />
      <CuriosOrreryAndBirdcage />
      <ExpansiveExteriorDiorama mossStoneTex={mossStoneTex} mossStoneBump={mossStoneBump} />
      <WingSignatureDressing shift={shift} woodTex={woodTex} />
    </group>
  )
})
