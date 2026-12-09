import { useFrame } from '@react-three/fiber'
import {
  CuboidCollider,
  CylinderCollider,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TEA_META } from './constants'
import {
  createArcaneSigilShaderMaterial,
  createFloorMistShaderMaterial,
  createFountainWaterShaderMaterial,
  createSoftLightPoolMaterial,
  createSpectralFlameShaderMaterial,
} from './HauntedShaders'
import { ManorEnvironmentDetails, ParlorTableMicroProps } from './ManorDetails'
import { ManorRichDetails } from './ManorRichDetails'
import type {
  DividerBlockDef,
  FloorStyle,
  FountainFeatureDef,
  MapLayoutDef,
  MovingScreenDef,
} from './MapLayouts'
import {
  createAlcoveTapestryTexture,
  createAltarSignTexture,
  createArcaneFloorSigilTexture,
  createBookSpinesTexture,
  createCarvedMahoganyWoodTexture,
  createCarvedRuneStoneTexture,
  createCarvedStoneBumpTexture,
  createFullMoonTexture,
  createGothicRoseWindowTexture,
  createGothicWindowPaneTexture,
  createHauntedPortraitTexture,
  createLaceDoilyTexture,
  createMahoganyWoodBumpTexture,
  createMarquetryTabletopTexture,
  createOrnateManorRugTexture,
  createPaintedClockFaceTexture,
  createShrineSealPlaqueTexture,
  createVelvetDraperyTexture,
  createVictorianDamaskTexture,
  createWovenRunnerTexture,
} from './PaintedTextures'
import {
  createAlembicCoilGeometry,
  createClockPedimentGeometry,
  createDrapedCurtainGeometry,
  createDripCandleGeometry,
  createFernFrondGeometry,
  createGothicFireplaceArchGeometry,
  createMiniLanternCageGeometry,
  createMothWingGeometry,
  createScrollCorbelGeometry,
  createSculptedFlameGeometry,
  createSculptedLathe,
  createShrineChaliceGeometry,
  createShrinePedestalGeometry,
  createTaperedTube,
  createTuftedVelvetTexture,
  createTurnedNewelGeometry,
} from './SculptedGeometries'
import type { InnUpgrades, TeaType } from './types'
import { isBodyAlive, toVec3 } from './physics'

function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 512,
  repeatX = 4,
  repeatY = repeatX,
  srgb = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    generator(ctx, size, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const _noteDummy = new THREE.Object3D()
const _moteDummy = new THREE.Object3D()
const _emberDummy = new THREE.Object3D()
const _steamDummy = new THREE.Object3D()
const _starDummy = new THREE.Object3D()
const _dropDummy = new THREE.Object3D()

/** Spooky moonlit exterior with painted luminous harvest moon, twinkling stars & sculpted gnarled dead oaks. */
function HauntedExteriorBackdrop() {
  const starsRef = useRef<THREE.InstancedMesh>(null)
  const { moonTex, oakTrunkGeo, oakBoughGeo } = useMemo(() => {
    const mTex = createFullMoonTexture()
    const trunk = createTaperedTube(
      [
        [0, 0, 0],
        [0.14, 1.1, 0.08],
        [-0.1, 2.25, -0.06],
        [0.24, 3.2, 0.1],
        [0.52, 3.95, 0.04],
      ],
      0.32,
      0.06,
      10,
      9,
    )
    const bough = createTaperedTube(
      [
        [0, 2.0, 0],
        [-0.45, 2.55, 0.12],
        [-0.95, 2.85, 0.06],
        [-1.32, 3.32, -0.08],
      ],
      0.14,
      0.032,
      8,
      7,
    )
    return { moonTex: mTex, oakTrunkGeo: trunk, oakBoughGeo: bough }
  }, [])

  useEffect(() => {
    return () => {
      moonTex.dispose()
      oakTrunkGeo.dispose()
      oakBoughGeo.dispose()
    }
  }, [moonTex, oakTrunkGeo, oakBoughGeo])

  const seeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; phase: number; s: number }[] = []
    for (let i = 0; i < 48; i++) {
      arr.push({
        x: -18 + ((i * 53) % 36),
        y: 2.6 + ((i * 29) % 11),
        z: -13.8 - ((i * 17) % 5),
        phase: i * 1.13,
        s: 0.045 + (i % 3) * 0.02,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const mesh = starsRef.current
    if (mesh) {
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i]
        const twinkle = s.s * (0.65 + Math.sin(t * 2.1 + s.phase) * 0.35)
        _starDummy.position.set(s.x, s.y, s.z)
        _starDummy.scale.setScalar(twinkle)
        _starDummy.updateMatrix()
        mesh.setMatrixAt(i, _starDummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh
        ref={starsRef}
        args={[undefined, undefined, seeds.length]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#cbd5e1" />
      </instancedMesh>

      {/* Massive Hand-Painted Luminous Midnight Moon with Lunar Craters & Soft Atmospheric Halo */}
      <group position={[-4.9, 5.4, -14.2]}>
        <mesh>
          <planeGeometry args={[5.8, 5.8]} />
          <meshBasicMaterial map={moonTex} transparent depthWrite={false} />
        </mesh>
      </group>

      {[-5.2, 5.1].map((tx, idx) => (
        <group key={tx} position={[tx, 0.15, -10.8]} rotation={[0, idx === 0 ? 0.28 : -0.35, 0]}>
          <mesh geometry={oakTrunkGeo}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
          <mesh geometry={oakBoughGeo}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
          <mesh geometry={oakBoughGeo} scale={[-0.82, 0.88, 0.85]} position={[0.08, 0.48, 0]}>
            <meshStandardMaterial color="#171326" roughness={0.94} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Seamless GLSL low-lying spectral floor mist curling softly along the manor perimeter. */
function HauntedFloorMist() {
  const mistMat = useMemo(() => createFloorMistShaderMaterial(), [])

  useEffect(() => {
    return () => mistMat.dispose()
  }, [mistMat])

  useFrame(({ clock }) => {
    mistMat.uniforms.uTime.value = clock.getElapsedTime()
  })

  return (
    <mesh
      position={[0, 0.062, 0.2]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={5}
      material={mistMat}
    >
      <planeGeometry args={[15.8, 14.4]} />
    </mesh>
  )
}

/** Drifting muted spectral dust motes. */
function FloatingStardust({ count = 42 }: { count?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const seeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; phase: number; speed: number }[] = []
    for (let i = 0; i < count; i++) {
      const a = (i * 137.5 * Math.PI) / 180
      const r = 1.6 + ((i * 29) % 100) / 13.0
      arr.push({
        x: Math.cos(a) * r,
        y: 0.9 + ((i * 19) % 100) / 26,
        z: Math.sin(a) * r * 0.85,
        phase: i * 0.73,
        speed: 0.34 + (i % 5) * 0.12,
      })
    }
    return arr
  }, [count])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = clock.getElapsedTime()
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]
      _moteDummy.position.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.42,
        s.y + Math.cos(t * s.speed * 0.8 + s.phase) * 0.32,
        s.z + Math.cos(t * s.speed * 0.6 + s.phase) * 0.42,
      )
      const pulse = 0.032 + Math.sin(t * 2.2 + s.phase) * 0.015
      _moteDummy.scale.set(pulse, pulse, pulse)
      _moteDummy.updateMatrix()
      mesh.setMatrixAt(i, _moteDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#99e2d0" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  )
}

/** Floating haunted melted-wax taper candles with antique brass saucers & sculpted teardrop flames. */
function FloatingHauntedCandles() {
  const refs = useRef<(THREE.Group | null)[]>([])
  const positions = useMemo<[number, number, number][]>(
    () => [
      [-6.8, 2.75, -5.0],
      [-6.9, 2.55, 0.8],
      [6.9, 2.7, 0.8],
      [-6.6, 2.6, 4.8],
      [6.6, 2.6, 4.8],
    ],
    [],
  )

  const { candleGeo, flameGeo } = useMemo(
    () => ({
      candleGeo: createDripCandleGeometry(),
      flameGeo: createSculptedFlameGeometry(0.044, 0.14),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      candleGeo.dispose()
      flameGeo.dispose()
    }
  }, [candleGeo, flameGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < positions.length; i++) {
      const g = refs.current[i]
      if (!g) continue
      const p = positions[i]
      g.position.set(p[0], p[1] + Math.sin(t * 2.1 + i * 1.4) * 0.16, p[2])
      g.rotation.z = Math.sin(t * 1.3 + i) * 0.06
    }
  })

  return (
    <group>
      {positions.map((p, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={p}
        >
          {/* Brass bobèche drip saucer + ring handle */}
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.105, 0.065, 0.036, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.25} />
          </mesh>
          <mesh position={[0.105, -0.17, 0]}>
            <torusGeometry args={[0.034, 0.01, 6, 12]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Melted-wax drip candle pillar */}
          <mesh geometry={candleGeo} position={[0, -0.17, 0]}>
            <meshStandardMaterial color="#dfd4c1" roughness={0.6} />
          </mesh>
          {/* Curved sculpted teardrop flame */}
          <mesh geometry={flameGeo} position={[0, 0.19, 0]}>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
              roughness={0.26}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Moody gothic lantern garland with draped catenary wrought-iron cords & sculpted fluted lanterns. */
function HauntedLanternGarland() {
  const { bulbs, cordLeftGeo, cordRightGeo, lanternGeo } = useMemo(() => {
    const pts: { x: number; y: number; z: number; color: string }[] = []
    const palette = ['#d97706', '#0d9488', '#b45309', '#7c3aed']
    const segments: [number, number][] = [
      [-7.4, -1.75],
      [1.75, 7.4],
    ]
    const cordPts: [number, number, number][][] = [[], []]
    segments.forEach(([x0, x1], sIdx) => {
      const n = 8
      for (let i = 0; i <= n; i++) {
        const u = i / n
        const x = x0 + (x1 - x0) * u
        const sag = Math.sin(u * Math.PI) * 0.56
        const y = 3.9 - sag
        cordPts[sIdx].push([x, y + 0.1, -7.42])
        pts.push({
          x,
          y,
          z: -7.42,
          color: palette[(i + sIdx) % palette.length],
        })
      }
    })
    return {
      bulbs: pts,
      cordLeftGeo: createTaperedTube(cordPts[0], 0.018, 0.018, 16, 6),
      cordRightGeo: createTaperedTube(cordPts[1], 0.018, 0.018, 16, 6),
      lanternGeo: createMiniLanternCageGeometry(),
    }
  }, [])

  useEffect(() => {
    return () => {
      cordLeftGeo.dispose()
      cordRightGeo.dispose()
      lanternGeo.dispose()
    }
  }, [cordLeftGeo, cordRightGeo, lanternGeo])

  return (
    <group>
      <mesh geometry={cordLeftGeo}>
        <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh geometry={cordRightGeo}>
        <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.36} />
      </mesh>
      {bulbs.map((b, i) => (
        <group key={i} position={[b.x, b.y, b.z]}>
          <mesh geometry={lanternGeo}>
            <meshStandardMaterial
              color={b.color}
              emissive={b.color}
              emissiveIntensity={1.25}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.028, 0.036, 0.055, 8]} />
            <meshStandardMaterial color="#272034" metalness={0.78} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Ornate Gothic Stained-Glass Rose Medallion set into the chimney breast above the mantel. */
function StainedGlassRoseWindow({ witchingHour }: { witchingHour: boolean }) {
  const roseTex = useMemo(() => createGothicRoseWindowTexture(), [])

  useEffect(() => {
    return () => roseTex.dispose()
  }, [roseTex])

  return (
    <group position={[0, 3.55, 0.59]}>
      <mesh>
        <circleGeometry args={[0.74, 24]} />
        <meshStandardMaterial
          map={roseTex}
          emissiveMap={roseTex}
          emissive="#ffffff"
          emissiveIntensity={witchingHour ? 1.15 : 0.72}
          roughness={0.25}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[0.76, 0.06, 10, 28]} />
        <meshStandardMaterial color="#2c2238" metalness={0.78} roughness={0.35} />
      </mesh>
    </group>
  )
}

/** Graceful luminous Luna-Moths with sculpted swallowtail wings fluttering in figure-8 loops. */
function SpectralLanternMoths() {
  const mothsRef = useRef<(THREE.Group | null)[]>([])
  const wingGeo = useMemo(() => createMothWingGeometry(), [])
  useEffect(() => {
    return () => wingGeo.dispose()
  }, [wingGeo])

  const anchors = useMemo<[number, number, number][]>(
    () => [
      [-4.6, 2.3, -5.8],
      [4.6, 2.3, -5.8],
      [0, 2.6, -5.6],
      [-6.5, 2.8, 0.5],
      [6.5, 2.8, 0.5],
    ],
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < anchors.length; i++) {
      const g = mothsRef.current[i]
      if (!g) continue
      const a = anchors[i]
      const ph = t * (1.35 + i * 0.14) + i * 1.9
      const x = a[0] + Math.sin(ph) * 0.75
      const y = a[1] + Math.sin(ph * 2.0) * 0.24
      const z = a[2] + Math.cos(ph * 0.85) * 0.55
      g.position.set(x, y, z)
      g.rotation.y = Math.atan2(Math.cos(ph), -Math.sin(ph * 0.85)) + Math.PI
      const flap = Math.sin(t * 22 + i * 2) * 0.62
      if (g.children[0]) g.children[0].rotation.z = flap
      if (g.children[1]) g.children[1].rotation.z = -flap
    }
  })

  return (
    <group>
      {anchors.map((a, i) => (
        <group
          key={i}
          ref={(el) => {
            mothsRef.current[i] = el
          }}
          position={a}
        >
          {/* Sculpted Swallowtail Right & Left Luna-Moth Wings */}
          <mesh geometry={wingGeo} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial
              color="#7ef2df"
              emissive="#2dd4bf"
              emissiveIntensity={1.15}
              roughness={0.35}
              side={THREE.DoubleSide}
              transparent
              opacity={0.86}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={wingGeo} scale={[-1, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial
              color="#7ef2df"
              emissive="#2dd4bf"
              emissiveIntensity={1.15}
              roughness={0.35}
              side={THREE.DoubleSide}
              transparent
              opacity={0.86}
              depthWrite={false}
            />
          </mesh>
          {/* Tiny fuzzy golden moth thorax */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.016, 0.055, 4, 8]} />
            <meshStandardMaterial color="#f6da92" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Sculpted Gothic Pointed-Arch Stone Fireplace with carved firebox cutout, scrolled corbels & GLSL flames. */
function CozyFireplace({
  stoneTex,
  stoneBump,
  woodTex,
  woodBump,
  corbelGeo,
  clockFaceTex,
  witchingHour,
}: {
  stoneTex: THREE.CanvasTexture
  stoneBump: THREE.CanvasTexture
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  corbelGeo: THREE.BufferGeometry
  clockFaceTex: THREE.CanvasTexture
  witchingHour: boolean
}) {
  const flameRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const embersRef = useRef<THREE.InstancedMesh>(null)

  const { archGeo, mainFlameGeo, sideFlameGeo, mainFlameMat, sideFlameMat } = useMemo(() => {
    return {
      archGeo: createGothicFireplaceArchGeometry(),
      mainFlameGeo: createSculptedFlameGeometry(0.38, 1.02),
      sideFlameGeo: createSculptedFlameGeometry(0.23, 0.7),
      mainFlameMat: createSpectralFlameShaderMaterial('#fff6cc', '#ea580c'),
      sideFlameMat: createSpectralFlameShaderMaterial('#ccfbf1', '#0d9488'),
    }
  }, [])

  useEffect(() => {
    return () => {
      archGeo.dispose()
      mainFlameGeo.dispose()
      sideFlameGeo.dispose()
      mainFlameMat.dispose()
      sideFlameMat.dispose()
    }
  }, [archGeo, mainFlameGeo, sideFlameGeo, mainFlameMat, sideFlameMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mainFlameMat.uniforms.uTime.value = t
    sideFlameMat.uniforms.uTime.value = t * 1.15 + 1.4
    mainFlameMat.uniforms.uOuterColor.value.set(witchingHour ? '#9333ea' : '#ea580c')
    mainFlameMat.uniforms.uInnerColor.value.set(witchingHour ? '#f5d0fe' : '#fff6cc')
    if (flameRef.current) {
      flameRef.current.scale.set(
        1 + Math.sin(t * 10) * 0.06,
        1 + Math.sin(t * 14.5) * 0.12,
        1 + Math.cos(t * 12) * 0.06,
      )
      flameRef.current.rotation.y = Math.sin(t * 6.5) * 0.1
    }
    if (lightRef.current) {
      lightRef.current.intensity = 13.2 + Math.sin(t * 4.2) * 0.75 + Math.cos(t * 6.8) * 0.4
    }
    if (embersRef.current) {
      for (let i = 0; i < 12; i++) {
        const phase = (t * 0.6 + i / 12) % 1
        _emberDummy.position.set(
          Math.sin(t * 2.8 + i * 2.1) * 0.42,
          0.45 + phase * 1.25,
          0.44 + Math.cos(t * 2.2 + i) * 0.12,
        )
        const s = Math.sin(phase * Math.PI) * 0.04
        _emberDummy.scale.setScalar(s)
        _emberDummy.updateMatrix()
        embersRef.current.setMatrixAt(i, _emberDummy.matrix)
      }
      embersRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group position={[0, 0, -7.22]}>
      {/* Upper stone chimney breast above mantel */}
      <mesh position={[0, 3.42, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[3.22, 2.55, 1.1]} />
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.08}
          roughness={0.92}
        />
      </mesh>
      {/* Real Carved Gothic Pointed-Arch Stone Surround (hollow firebox cutout!) */}
      <mesh geometry={archGeo} position={[0, 0.14, 0.25]} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.08}
          color="#8a8494"
          roughness={0.88}
        />
      </mesh>
      {/* Recessed dark stone fireback inside the pointed arch */}
      <mesh position={[0, 1.05, -0.22]}>
        <boxGeometry args={[2.1, 1.85, 0.22]} />
        <meshStandardMaterial color="#120d18" roughness={0.98} />
      </mesh>
      {/* Stone hearth base plinth */}
      <mesh position={[0, 0.11, 0.45]} receiveShadow castShadow>
        <boxGeometry args={[3.78, 0.22, 1.08]} />
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.06}
          color="#6e6975"
          roughness={0.9}
        />
      </mesh>
      {/* Carved mahogany woodgrain mantel shelf & sculpted S-scroll corbel brackets */}
      <mesh position={[0, 2.26, 0.42]} castShadow receiveShadow>
        <boxGeometry args={[3.74, 0.22, 0.88]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      <mesh position={[0, 2.39, 0.44]} castShadow>
        <boxGeometry args={[3.88, 0.08, 0.96]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#b8988a"
          roughness={0.52}
        />
      </mesh>
      {[-1.35, 1.35].map((bx) => (
        <mesh
          key={bx}
          geometry={corbelGeo}
          position={[bx, 1.98, 0.56]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow
        >
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.64}
          />
        </mesh>
      ))}
      {/* Wrought-iron fireplace grate bars */}
      {[-0.55, -0.28, 0, 0.28, 0.55].map((gx) => (
        <mesh key={gx} position={[gx, 0.36, 0.56]}>
          <cylinderGeometry args={[0.016, 0.016, 0.36, 8]} />
          <meshStandardMaterial color="#241e2e" metalness={0.82} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.48, 0.56]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.24, 8]} />
        <meshStandardMaterial color="#241e2e" metalness={0.82} roughness={0.35} />
      </mesh>
      {/* Glowing ember bed & charred logs inside the arched firebox */}
      <mesh position={[0, 0.26, 0.26]}>
        <boxGeometry args={[1.38, 0.14, 0.42]} />
        <meshStandardMaterial
          color="#c2410c"
          emissive="#ea580c"
          emissiveIntensity={1.2}
          roughness={0.7}
        />
      </mesh>
      <mesh position={[-0.24, 0.4, 0.26]} rotation={[0, 0.22, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.12, 1.1, 8]} />
        <meshStandardMaterial color="#27120a" roughness={0.95} />
      </mesh>
      <mesh position={[0.22, 0.44, 0.3]} rotation={[0, -0.32, Math.PI / 2]}>
        <cylinderGeometry args={[0.095, 0.11, 1.0, 8]} />
        <meshStandardMaterial color="#2f160c" roughness={0.95} />
      </mesh>
      <StainedGlassRoseWindow witchingHour={witchingHour} />
      {/* Living Vertex-Displaced GLSL Spectral Hearthfire Flames */}
      <group ref={flameRef} position={[0, 0.34, 0.28]}>
        <mesh geometry={mainFlameGeo} material={mainFlameMat} position={[0, 0, 0]} />
        <mesh
          geometry={sideFlameGeo}
          material={sideFlameMat}
          position={[-0.26, 0.02, 0.05]}
          rotation={[0, 0.5, 0.18]}
        />
        <mesh
          geometry={sideFlameGeo}
          material={sideFlameMat}
          position={[0.26, 0.02, 0.05]}
          rotation={[0, -0.5, -0.18]}
        />
      </group>
      <instancedMesh ref={embersRef} args={[undefined, undefined, 12]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#5eead4" />
      </instancedMesh>
      {/* Arched Mantel Clock with Painted Midnight Roman-Numeral Dial */}
      <group position={[0, 2.66, 0.5]}>
        <mesh castShadow>
          <boxGeometry args={[0.66, 0.44, 0.28]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.02}
            roughness={0.54}
          />
        </mesh>
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.26, 20]} />
          <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.02} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.1, 0.148]}>
          <circleGeometry args={[0.175, 22]} />
          <meshStandardMaterial map={clockFaceTex} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.1, 0.154]}>
          <torusGeometry args={[0.18, 0.022, 8, 22]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
      {[-1.25, 1.25].map((cx) => (
        <group key={cx} position={[cx, 2.43, 0.5]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.08, 14]} />
            <meshStandardMaterial color="#92400e" metalness={0.82} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.065, 0.075, 0.34, 12]} />
            <meshStandardMaterial color="#bfb39f" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.45, 0]}>
            <sphereGeometry args={[0.052, 10, 10]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
      <pointLight
        ref={lightRef}
        color={witchingHour ? '#a855f7' : '#f59e42'}
        intensity={13.5}
        distance={13}
        decay={1.6}
        position={[0, 1.45, 1.45]}
        castShadow={false}
      />
    </group>
  )
}

/** Sculpted Antique Victorian Grandfather Clock with carved woodgrain, turned columns, swan-neck pediment & painted dial. */
function GrandfatherClock({
  clockFaceTex,
  woodTex,
  woodBump,
}: {
  clockFaceTex: THREE.CanvasTexture
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const pendRef = useRef<THREE.Group>(null)
  const pedimentGeo = useMemo(() => createClockPedimentGeometry(), [])

  useEffect(() => {
    return () => pedimentGeo.dispose()
  }, [pedimentGeo])

  useFrame(({ clock }) => {
    if (pendRef.current) {
      pendRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.8) * 0.22
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={[6.72, 0, -6.38]} rotation={[0, -0.52, 0]}>
      <CuboidCollider args={[0.48, 1.5, 0.34]} position={[0, 1.5, 0]} />
      {/* Stepped Carved Mahogany Plinth Base with Turned Feet */}
      {([-0.38, 0.38] as const).map((fx) =>
        ([-0.24, 0.24] as const).map((fz) => (
          <mesh key={`${fx}-${fz}`} position={[fx, 0.05, fz]} castShadow>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.64, 0.62]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      {/* Recessed Pendulum Trunk + Turned Corner Fluted Half-Columns */}
      <mesh position={[0, 1.44, -0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 1.56, 0.26]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#a89088"
          roughness={0.68}
        />
      </mesh>
      {[-0.36, 0.36].map((cx) => (
        <group key={cx} position={[cx, 1.44, 0.22]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.065, 0.072, 1.54, 10]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.02}
              roughness={0.55}
            />
          </mesh>
          {[-0.72, 0.72].map((cy) => (
            <mesh key={cy} position={[0, cy, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.072, 0.018, 6, 12]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.24} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Subtle tinted glass pendulum door */}
      <mesh position={[0, 1.44, 0.25]}>
        <planeGeometry args={[0.52, 1.42]} />
        <meshStandardMaterial
          color="#7c93b5"
          transparent
          opacity={0.14}
          roughness={0.12}
          metalness={0.2}
        />
      </mesh>
      {/* Upper Dial Hood + Swan-Neck Pediment Crown + Brass Finial */}
      <mesh position={[0, 2.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.8, 0.6]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.56} />
      </mesh>
      <mesh geometry={pedimentGeo} position={[0, 2.98, 0]} castShadow>
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#c2a495"
          roughness={0.52}
        />
      </mesh>
      <mesh position={[0, 3.36, 0]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Painted Midnight Roman-Numeral Clock Face */}
      <mesh position={[0, 2.58, 0.312]}>
        <circleGeometry args={[0.28, 24]} />
        <meshStandardMaterial map={clockFaceTex} roughness={0.45} />
      </mesh>
      <mesh position={[0, 2.58, 0.318]}>
        <torusGeometry args={[0.285, 0.028, 10, 26]} />
        <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
      </mesh>
      {/* Swinging Brass Pendulum Inside Glass Trunk */}
      <group ref={pendRef} position={[0, 2.08, 0.1]}>
        <mesh position={[0, -0.48, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.92, 8]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, -0.94, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.135, 0.135, 0.045, 18]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={0.25}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
      </group>
    </RigidBody>
  )
}

/** Carved Victorian haunted bookcase with woodgrain framing, fluted pillars & painted leather book rows. */
function CozyBookshelf({
  position,
  rotationY = 0,
  woodTex,
  woodBump,
  bookSpinesTex,
}: {
  position: [number, number, number]
  rotationY?: number
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  bookSpinesTex: THREE.CanvasTexture
}) {
  return (
    <RigidBody type="fixed" colliders={false} position={position} rotation={[0, rotationY, 0]}>
      <CuboidCollider args={[0.85, 1.15, 0.28]} position={[0, 1.15, 0]} />
      <mesh position={[0, 1.15, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 2.3, 0.36]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.66} />
      </mesh>
      {/* Fluted side half-columns & molded top cornice */}
      {[-0.78, 0.78].map((sx) => (
        <mesh key={sx} position={[sx, 1.15, 0.16]} castShadow>
          <cylinderGeometry args={[0.065, 0.075, 2.26, 10]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.02}
            roughness={0.58}
          />
        </mesh>
      ))}
      <mesh position={[0, 2.33, 0.04]} castShadow>
        <boxGeometry args={[1.8, 0.12, 0.5]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.025} roughness={0.54} />
      </mesh>
      {/* Shelves + Painted Multi-Volume Gold-Stamped Leather Book Rows */}
      {[0.68, 1.32, 1.94].map((sy, idx) => (
        <group key={sy}>
          <mesh position={[0, sy, 0.06]}>
            <boxGeometry args={[1.48, 0.07, 0.4]} />
            <meshStandardMaterial map={woodTex} roughness={0.62} />
          </mesh>
          {idx < 2 && (
            <mesh position={[0, sy + 0.24, 0.1]} castShadow>
              <boxGeometry args={[1.38, 0.4, 0.24]} />
              <meshStandardMaterial map={bookSpinesTex} roughness={0.62} />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0.48, 2.14, 0.06]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial
          color="#14b8a6"
          emissive="#0d9488"
          emissiveIntensity={1.25}
          roughness={0.22}
        />
      </mesh>
    </RigidBody>
  )
}

/** Ornate Victorian Haunted Oil-Painting Portrait with painted spectral aristocrat & gilded frame. */
function GhostPortrait({
  position,
  rotationY = 0,
  tilt = 0.06,
  variant = 'lord',
}: {
  position: [number, number, number]
  rotationY?: number
  tilt?: number
  variant?: 'lord' | 'lady'
}) {
  const portraitTex = useMemo(() => createHauntedPortraitTexture(variant), [variant])
  useEffect(() => {
    return () => portraitTex.dispose()
  }, [portraitTex])

  return (
    <group position={position} rotation={[0, rotationY, tilt]}>
      {/* Outer beveled gilded frame */}
      <mesh castShadow>
        <boxGeometry args={[1.18, 1.46, 0.1]} />
        <meshStandardMaterial color="#8f5d1e" metalness={0.78} roughness={0.32} />
      </mesh>
      {/* Inner recessed dark molding */}
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[1.02, 1.3, 0.06]} />
        <meshStandardMaterial color="#2b1912" roughness={0.7} />
      </mesh>
      {/* Painted Victorian Haunted Oil Painting Canvas */}
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[0.92, 1.18]} />
        <meshStandardMaterial
          map={portraitTex}
          emissiveMap={portraitTex}
          emissive="#a78bfa"
          emissiveIntensity={0.14}
          roughness={0.72}
        />
      </mesh>
    </group>
  )
}

/** Sculpted Victorian Spectral Gramophone with fluted woodgrain cabinet, turned feet, brass horn & crank. */
function SpectralGramophone({
  woodTex,
  woodBump,
}: {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const hornRef = useRef<THREE.Group>(null)
  const vinylRef = useRef<THREE.Mesh>(null)
  const notesRef = useRef<THREE.InstancedMesh>(null)

  const hornGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.05, 0),
      new THREE.Vector2(0.07, 0.22),
      new THREE.Vector2(0.14, 0.44),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.46, 0.76),
    ]
    return new THREE.LatheGeometry(pts, 12)
  }, [])

  useEffect(() => {
    return () => hornGeo.dispose()
  }, [hornGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (hornRef.current) {
      hornRef.current.rotation.z = Math.sin(t * 3.5) * 0.07
      hornRef.current.scale.setScalar(1 + Math.sin(t * 7) * 0.04)
    }
    if (vinylRef.current) {
      vinylRef.current.rotation.y = t * 3.2
    }
    if (notesRef.current) {
      for (let i = 0; i < 8; i++) {
        const phase = (t * 0.55 + i / 8) % 1
        _noteDummy.position.set(
          Math.sin(t * 2.2 + i * 1.4) * 0.42,
          1.45 + phase * 1.75,
          Math.cos(t * 2.2 + i * 1.1) * 0.42,
        )
        const sc = Math.sin(phase * Math.PI) * 0.11
        _noteDummy.scale.set(sc, sc, sc)
        _noteDummy.rotation.y = t * 2.4 + i
        _noteDummy.updateMatrix()
        notesRef.current.setMatrixAt(i, _noteDummy.matrix)
      }
      notesRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={[-6.55, 0, -6.25]} rotation={[0, 0.45, 0]}>
      <CylinderCollider args={[0.6, 0.56]} position={[0, 0.6, 0]} />
      {/* Turned bun feet with brass casters */}
      {([-0.34, 0.34] as const).map((fx) =>
        ([-0.34, 0.34] as const).map((fz) => (
          <mesh key={`${fx}-${fz}`} position={[fx, 0.07, fz]} castShadow>
            <cylinderGeometry args={[0.055, 0.035, 0.14, 8]} />
            <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
          </mesh>
        )),
      )}
      {/* Carved octagonal mahogany parlor cabinet (not a raw cube!) */}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.84, 8]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      {/* Brass cornice trim & beveled turntable plinth */}
      <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.028, 6, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
      </mesh>
      <mesh position={[0, 1.09, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.46, 0.22, 8]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#c8a89a"
          roughness={0.54}
        />
      </mesh>
      {/* Brass hand-crank handle on the side */}
      <mesh position={[0.48, 1.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 0.2, 6]} />
        <meshStandardMaterial color="#d97706" metalness={0.86} roughness={0.22} />
      </mesh>
      <mesh ref={vinylRef} position={[0, 1.21, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />
        <meshStandardMaterial color="#141422" roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.02, 16]} />
        <meshStandardMaterial color="#b45309" roughness={0.35} metalness={0.5} />
      </mesh>
      <group ref={hornRef} position={[0, 1.28, -0.14]} rotation={[0.72, 0, 0]}>
        <mesh geometry={hornGeo} castShadow>
          <meshStandardMaterial
            color="#b45309"
            emissive="#92400e"
            emissiveIntensity={0.25}
            metalness={0.82}
            roughness={0.26}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      <instancedMesh ref={notesRef} args={[undefined, undefined, 8]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#2dd4bf" emissive="#0d9488" emissiveIntensity={1.35} />
      </instancedMesh>
    </RigidBody>
  )
}

/** Gothic Wrought-Iron & Crystal Chandelier upgrade prop. */
function HearthChandelier() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.42) * 0.14
    }
  })
  return (
    <group ref={ref} position={[0, 5.1, 0.6]}>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 1.3, 10]} />
        <meshStandardMaterial color="#443c4c" metalness={0.82} roughness={0.32} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.075, 6, 18]} />
        <meshStandardMaterial
          color="#b45309"
          emissive="#78350f"
          emissiveIntensity={0.25}
          metalness={0.82}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.05, 5, 14]} />
        <meshStandardMaterial color="#92400e" metalness={0.84} roughness={0.26} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2
        const x = Math.cos(a) * 1.45
        const z = Math.sin(a) * 1.45
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.05, 0.06, 0.24, 8]} />
              <meshStandardMaterial color="#bfb39f" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.35, 0]}>
              <sphereGeometry args={[0.095, 10, 10]} />
              <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.65} />
            </mesh>
            <mesh position={[0, -0.22, 0]}>
              <octahedronGeometry args={[0.09, 0]} />
              <meshStandardMaterial
                color="#93c5fd"
                emissive="#3b82f6"
                emissiveIntensity={0.45}
                roughness={0.18}
              />
            </mesh>
          </group>
        )
      })}
      <pointLight
        color="#f5c678"
        intensity={11}
        distance={16}
        decay={1.5}
        position={[0, -0.4, 0]}
        castShadow={false}
      />
    </group>
  )
}

/** Bespoke Sculpted Mochi the Spirit-Cat Familiar with springy pounce animation when calming props. */
export function SpiritCatCompanion({
  catPosRef,
  catRotRef,
  catPounceRef,
  active,
}: {
  catPosRef: React.MutableRefObject<THREE.Vector3>
  catRotRef: React.MutableRefObject<number>
  catPounceRef: React.MutableRefObject<number>
  active: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const tailRef = useRef<THREE.Group>(null)
  const haloRef = useRef<THREE.Mesh>(null)

  // Optimized ~460-tri budget for Mochi the Familiar (tail pivoted cleanly at rump!)
  const { bodyGeo, tailGeo } = useMemo(() => {
    const body = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.19, 0.06],
        [0.24, 0.2],
        [0.2, 0.36],
        [0.14, 0.48],
        [0.0, 0.52],
      ],
      { curveSteps: 6, radialSegments: 12 },
    )
    const tail = createTaperedTube(
      [
        [0, 0.0, 0.0],
        [0, 0.12, 0.16],
        [0.04, 0.34, 0.22],
        [-0.02, 0.52, 0.12],
      ],
      0.046,
      0.018,
      8,
      6,
    )
    return { bodyGeo: body, tailGeo: tail }
  }, [])

  useEffect(() => {
    return () => {
      bodyGeo.dispose()
      tailGeo.dispose()
    }
  }, [bodyGeo, tailGeo])

  useFrame(({ clock }, delta) => {
    if (!active || !groupRef.current) return
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    if (catPounceRef.current > 0) {
      catPounceRef.current = Math.max(0, catPounceRef.current - dt * 2.2)
    }
    const pounceArc = Math.sin(catPounceRef.current * Math.PI) * 0.58
    const pouncePitch = Math.sin(catPounceRef.current * Math.PI * 2) * 0.35
    groupRef.current.position.set(
      catPosRef.current.x,
      Math.max(0.18, catPosRef.current.y) + Math.sin(t * 4.2) * 0.07 + pounceArc,
      catPosRef.current.z,
    )
    groupRef.current.rotation.set(
      pouncePitch,
      catRotRef.current + (catPounceRef.current > 0 ? catPounceRef.current * Math.PI * 2 : 0),
      0,
    )
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (catPounceRef.current > 0 ? 14 : 5.2)) * 0.28
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.8
    }
  })

  if (!active) return null
  return (
    <group ref={groupRef}>
      {/* Sculpted curved feline body facing -Z (opaque velvety fur + subtle spectral rim) */}
      <mesh geometry={bodyGeo} castShadow>
        <meshPhysicalMaterial
          color="#a78bfa"
          emissive="#6d28d9"
          emissiveIntensity={0.24}
          roughness={0.52}
          metalness={0.02}
          sheen={0.65}
          sheenRoughness={0.58}
          sheenColor="#ede9fe"
        />
      </mesh>
      {/* Rounded feline head */}
      <group position={[0, 0.58, -0.06]}>
        <mesh castShadow>
          <sphereGeometry args={[0.19, 12, 10]} />
          <meshPhysicalMaterial
            color="#b49ef7"
            emissive="#7c3aed"
            emissiveIntensity={0.22}
            roughness={0.5}
            metalness={0.02}
            sheen={0.6}
            sheenRoughness={0.58}
            sheenColor="#ede9fe"
          />
        </mesh>
        {/* Sculpted feline ears with soft inner rose ear-pads */}
        {([-0.12, 0.12] as const).map((ex) => (
          <group key={ex} position={[ex, 0.16, -0.02]} rotation={[0.1, 0, ex < 0 ? 0.28 : -0.28]}>
            <mesh castShadow>
              <coneGeometry args={[0.072, 0.165, 6]} />
              <meshPhysicalMaterial
                color="#9376de"
                emissive="#6d28d9"
                emissiveIntensity={0.18}
                roughness={0.52}
                sheen={0.5}
                sheenRoughness={0.6}
                sheenColor="#ddd6fe"
              />
            </mesh>
            <mesh position={[0, -0.01, -0.036]} scale={[0.58, 0.65, 0.5]}>
              <coneGeometry args={[0.068, 0.14, 5]} />
              <meshStandardMaterial color="#f5a8be" roughness={0.62} metalness={0.0} />
            </mesh>
          </group>
        ))}
        {/* Glowing teal cat eyes & properly lit pink nose facing -Z */}
        {[-0.07, 0.07].map((ex) => (
          <mesh key={ex} position={[ex, 0.02, -0.175]}>
            <sphereGeometry args={[0.032, 10, 10]} />
            <meshStandardMaterial
              color="#99f6e4"
              emissive="#2dd4bf"
              emissiveIntensity={1.65}
              roughness={0.22}
            />
          </mesh>
        ))}
        <mesh position={[0, -0.025, -0.19]}>
          <sphereGeometry args={[0.02, 8, 8]} />
          <meshStandardMaterial color="#f29db5" roughness={0.48} metalness={0.04} />
        </mesh>
      </group>
      {/* Velvet collar & antique brass bell */}
      <mesh position={[0, 0.44, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.145, 0.025, 5, 12]} />
        <meshPhysicalMaterial
          color="#881337"
          roughness={0.65}
          sheen={0.5}
          sheenRoughness={0.6}
          sheenColor="#fda4af"
        />
      </mesh>
      <mesh position={[0, 0.41, -0.19]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial
          color="#deb04c"
          emissive="#b45309"
          emissiveIntensity={0.45}
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      {/* Tiny tucked feline front paws */}
      {([-0.095, 0.095] as const).map((px) => (
        <mesh key={px} position={[px, 0.04, -0.155]} castShadow>
          <sphereGeometry args={[0.052, 8, 6]} />
          <meshPhysicalMaterial
            color="#c4b5fd"
            emissive="#6d28d9"
            emissiveIntensity={0.18}
            roughness={0.5}
            sheen={0.5}
            sheenRoughness={0.6}
            sheenColor="#ede9fe"
          />
        </mesh>
      ))}
      {/* Animated curved S-tail pivoted cleanly at Mochi's rump */}
      <group ref={tailRef} position={[0, 0.2, 0.19]}>
        <mesh geometry={tailGeo} castShadow>
          <meshPhysicalMaterial
            color="#a78bfa"
            emissive="#6d28d9"
            emissiveIntensity={0.26}
            roughness={0.5}
            sheen={0.55}
            sheenRoughness={0.6}
            sheenColor="#ede9fe"
          />
        </mesh>
      </group>
      {/* Soft floating spirit halo */}
      <mesh ref={haloRef} position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.52, 24]} />
        <meshBasicMaterial
          color="#2dd4bf"
          transparent
          opacity={0.48}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/** Bespoke Textured & Sculpted Architectural Dividers: Moon-Fern Planters & Arcane Library Reading Desk. */
function RoomDividers({
  shift,
  dividers,
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
  bookSpinesTex,
  fernGeo,
}: {
  shift: number
  dividers: readonly DividerBlockDef[]
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  mossStoneTex: THREE.CanvasTexture
  mossStoneBump: THREE.CanvasTexture
  bookSpinesTex: THREE.CanvasTexture
  fernGeo: THREE.BufferGeometry
}) {
  return (
    <group>
      {dividers.map((div, idx) => {
        const [w, h, d] = div.size
        return (
          <RigidBody key={`${shift}-div-${idx}`} type="fixed" colliders={false} position={div.pos}>
            <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[0, h / 2, 0]} />
            {div.kind === 'planter' ? (
              <group>
                {/* Carved mossy stone conservatory trough with brass corner clasps */}
                <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
                  <boxGeometry args={[w, h * 0.84, d]} />
                  <meshStandardMaterial
                    map={mossStoneTex}
                    bumpMap={mossStoneBump}
                    bumpScale={0.05}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[0, h * 0.86, 0]} castShadow>
                  <boxGeometry args={[w + 0.14, 0.12, d + 0.14]} />
                  <meshStandardMaterial
                    map={mossStoneTex}
                    bumpMap={mossStoneBump}
                    bumpScale={0.04}
                    color="#b8c4d4"
                    roughness={0.76}
                  />
                </mesh>
                {/* Turned brass corner pillars framing the planter */}
                {([-w / 2, w / 2] as const).map((px) =>
                  ([-d / 2, d / 2] as const).map((pz) => (
                    <mesh key={`${px}-${pz}`} position={[px, h * 0.44, pz]}>
                      <cylinderGeometry args={[0.045, 0.055, h * 0.86, 8]} />
                      <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
                    </mesh>
                  )),
                )}
                {/* Dark soil bed */}
                <mesh position={[0, h * 0.88, 0]}>
                  <boxGeometry args={[w - 0.18, 0.08, d - 0.18]} />
                  <meshStandardMaterial color="#1f1a19" roughness={0.96} />
                </mesh>
                {/* Lush arching botanical Moon-Fern frond rosettes + glowing spores */}
                {[-0.48, 0.48].map((fx, fi) => (
                  <group key={fi} position={[fx, h * 0.9, 0]}>
                    {[0, 1, 2, 3, 4, 5].map((bi) => (
                      <mesh
                        key={bi}
                        geometry={fernGeo}
                        rotation={[0.28, (bi / 6) * Math.PI * 2 + fi * 0.5, 0]}
                        scale={[0.92, 0.85 + (bi % 2) * 0.18, 0.92]}
                        castShadow
                      >
                        <meshStandardMaterial
                          color={bi % 2 === 0 ? '#0f6a5e' : '#145348'}
                          emissive="#0d9488"
                          emissiveIntensity={0.24}
                          roughness={0.72}
                          side={THREE.DoubleSide}
                        />
                      </mesh>
                    ))}
                    <mesh position={[0, 0.34, 0]}>
                      <octahedronGeometry args={[0.07, 0]} />
                      <meshStandardMaterial
                        color="#5eead4"
                        emissive="#2dd4bf"
                        emissiveIntensity={1.5}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            ) : (
              <group>
                {/* Carved Double-Sided Arcane Library Bookcase Partition */}
                <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[w, h, d]} />
                  <meshStandardMaterial
                    map={woodTex}
                    bumpMap={woodBump}
                    bumpScale={0.03}
                    roughness={0.62}
                  />
                </mesh>
                {/* Fluted Corner Columns + Top Molded Walnut Reading Ledge */}
                {([-w / 2, w / 2] as const).map((px) =>
                  ([-d / 2, d / 2] as const).map((pz) => (
                    <mesh key={`${px}-${pz}`} position={[px, h / 2, pz]} castShadow>
                      <cylinderGeometry args={[0.055, 0.062, h, 8]} />
                      <meshStandardMaterial map={woodTex} roughness={0.56} />
                    </mesh>
                  )),
                )}
                <mesh position={[0, h + 0.04, 0]} castShadow>
                  <boxGeometry args={[w + 0.16, 0.1, d + 0.16]} />
                  <meshStandardMaterial
                    map={woodTex}
                    bumpMap={woodBump}
                    bumpScale={0.025}
                    color="#c4a698"
                    roughness={0.5}
                  />
                </mesh>
                {/* Painted Multi-Volume Gold-Leaf Book Spines recessed into both long faces */}
                {([0.42, 0.92] as const).map((sy) => (
                  <mesh key={sy} position={[0, sy, 0]}>
                    <boxGeometry args={[w + 0.04, 0.34, d - 0.24]} />
                    <meshStandardMaterial map={bookSpinesTex} roughness={0.64} />
                  </mesh>
                ))}
                {/* Twin warm brass banker's reading lamps on top */}
                {[-d * 0.34, d * 0.34].map((lz) => (
                  <group key={lz} position={[0, h + 0.09, lz]}>
                    <mesh position={[0, 0.14, 0]}>
                      <cylinderGeometry args={[0.036, 0.088, 0.28, 10]} />
                      <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
                    </mesh>
                    <mesh position={[0, 0.3, 0]}>
                      <coneGeometry args={[0.19, 0.14, 10]} />
                      <meshStandardMaterial
                        color="#0f766e"
                        emissive="#14b8a6"
                        emissiveIntensity={1.2}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            )}
          </RigidBody>
        )
      })}
    </group>
  )
}

/** Shift 4 Dynamic Map Feature: Tufted-Velvet & Carved-Mahogany Banquet Screen gliding smoothly on brass rails! */
function MovingBanquetScreen({
  def,
  paused,
  woodTex,
  woodBump,
  tuftedVelvetTex,
}: {
  def: MovingScreenDef
  paused: boolean
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  tuftedVelvetTex: THREE.CanvasTexture
}) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const phaseRef = useRef(0)
  const [w, h, d] = def.size

  useFrame((_, delta) => {
    if (paused) return
    phaseRef.current += Math.min(delta, 0.05) * def.speed
    const x = Math.sin(phaseRef.current) * def.amplitudeX
    const body = bodyRef.current
    if (body && isBodyAlive(body)) {
      body.setNextKinematicTranslation(toVec3({ x, y: def.y, z: def.z }))
    }
  })

  return (
    <group>
      {/* Gleaming recessed brass track rail on the ballroom floor */}
      <mesh position={[0, 0.025, def.z]}>
        <boxGeometry args={[def.railSpan, 0.04, 0.26]} />
        <meshStandardMaterial color="#92400e" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.048, def.z]}>
        <boxGeometry args={[def.railSpan - 0.16, 0.02, 0.08]} />
        <meshStandardMaterial color="#1e172b" metalness={0.4} roughness={0.6} />
      </mesh>

      {/* Kinematic Gliding Haunted Velvet Partition */}
      <RigidBody
        ref={bodyRef}
        type="kinematicPosition"
        colliders={false}
        position={[0, def.y, def.z]}
      >
        <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[0, h / 2, 0]} />
        {/* Carved woodgrain mahogany plinth base */}
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.44, d]} />
          <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.6} />
        </mesh>
        {/* Diamond-tufted royal crimson velvet privacy screen */}
        <mesh position={[0, 0.88, 0]} castShadow>
          <boxGeometry args={[w - 0.24, 0.96, d * 0.45]} />
          <meshStandardMaterial map={tuftedVelvetTex} roughness={0.82} />
        </mesh>
        {/* Ornate brass border posts & top rail */}
        {[-w / 2 + 0.1, 0, w / 2 - 0.1].map((px, i) => (
          <mesh key={i} position={[px, h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.085, h, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.24} />
          </mesh>
        ))}
        <mesh position={[0, h - 0.04, 0]}>
          <boxGeometry args={[w, 0.1, d * 0.55]} />
          <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.24} />
        </mesh>
        {/* Twin subtle spectral lanterns mounted atop the moving screen */}
        {[-w / 2 + 0.4, w / 2 - 0.4].map((lx, i) => (
          <mesh key={i} position={[lx, h + 0.14, 0]}>
            <octahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color="#d946ef" emissive="#c026d3" emissiveIntensity={1.35} />
          </mesh>
        ))}
      </RigidBody>
    </group>
  )
}

/** Shift 5 Finale Centerpiece: Carved Rune-Stone Octagonal Spectral Moon-Fountain creating a 360° racetrack! */
function SpectralMoonFountain({
  def,
  runeStoneTex,
  stoneBump,
}: {
  def: FountainFeatureDef
  runeStoneTex: THREE.CanvasTexture
  stoneBump: THREE.CanvasTexture
}) {
  const dropletsRef = useRef<THREE.InstancedMesh>(null)
  const crescentRef = useRef<THREE.Group>(null)
  const waterMat = useMemo(() => createFountainWaterShaderMaterial(), [])

  useEffect(() => {
    return () => waterMat.dispose()
  }, [waterMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    waterMat.uniforms.uTime.value = t
    if (crescentRef.current) {
      crescentRef.current.rotation.y = t * 0.75
      crescentRef.current.position.y = 1.92 + Math.sin(t * 2.5) * 0.08
    }
    const mesh = dropletsRef.current
    if (mesh) {
      for (let i = 0; i < 16; i++) {
        const phase = (t * 0.95 + i / 16) % 1
        const angle = (i / 16) * Math.PI * 2 + t * 0.4
        const rad = 0.2 + phase * 0.82
        const y = 1.55 + Math.sin(phase * Math.PI) * 0.65 - phase * 0.8
        _dropDummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad)
        const s = Math.sin(phase * Math.PI) * 0.075
        _dropDummy.scale.setScalar(s)
        _dropDummy.updateMatrix()
        mesh.setMatrixAt(i, _dropDummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={def.pos}>
      <CylinderCollider args={[0.9, def.radius + 0.12]} position={[0, 0.9, 0]} />
      {/* Outer octagonal carved rune-stone basin rim with brass trim */}
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[def.radius, def.radius + 0.14, 0.68, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.055}
          roughness={0.74}
        />
      </mesh>
      <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[def.radius - 0.04, 0.08, 8, 8]} />
        <meshStandardMaterial map={runeStoneTex} color="#a8b4d8" roughness={0.58} />
      </mesh>
      {/* Animated GLSL Concentric Ripple Spectral Water Pool */}
      <mesh position={[0, 0.63, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
        <circleGeometry args={[def.radius - 0.1, 24]} />
      </mesh>
      {/* Central tiered carved rune-stone spire */}
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.42, 0.95, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.05}
          roughness={0.7}
        />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.24, 0.22, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.82} roughness={0.26} />
      </mesh>
      {/* Levitating Brass Astrolabe Crescent Finial */}
      <group ref={crescentRef} position={[0, 1.92, 0]}>
        <mesh>
          <torusGeometry args={[0.32, 0.055, 10, 24]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={0.75}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
        <mesh>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.4} />
        </mesh>
      </group>
      {/* Animated rising spectral water droplets */}
      <instancedMesh ref={dropletsRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.2} />
      </instancedMesh>
      <pointLight
        color="#2dd4bf"
        intensity={8.5}
        distance={8.5}
        decay={1.8}
        position={[0, 1.9, 0]}
        castShadow={false}
      />
    </RigidBody>
  )
}

/** Three distinct Occult Ritual Workstations atop dark slate altars with reactive conjuring animations. */
function TeaBarStations({
  layout,
  copperKettle,
  marbleTex,
  woodTex,
  woodBump,
  sigilTex,
  activeTeaTarget,
  neededTeas,
  altarPulseRef,
}: {
  layout: MapLayoutDef
  copperKettle: boolean
  marbleTex: THREE.CanvasTexture
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  sigilTex: THREE.CanvasTexture
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  altarPulseRef: React.MutableRefObject<Record<TeaType, number>>
}) {
  const teaTypes: TeaType[] = ['amber', 'moonmint', 'starberry']
  const coreRefs = useRef<(THREE.Group | null)[]>([null, null, null])
  const stationRefs = useRef<(THREE.Group | null)[]>([null, null, null])
  const steamRef = useRef<THREE.InstancedMesh>(null)

  const signTextures = useMemo(
    () => ({
      amber: createAltarSignTexture('amber'),
      moonmint: createAltarSignTexture('moonmint'),
      starberry: createAltarSignTexture('starberry'),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      signTextures.amber.dispose()
      signTextures.moonmint.dispose()
      signTextures.starberry.dispose()
    }
  }, [signTextures])

  const soulflameMat = useMemo(() => createSpectralFlameShaderMaterial('#fffbeb', '#f59e0b'), [])
  useEffect(() => {
    return () => soulflameMat.dispose()
  }, [soulflameMat])

  const {
    brazierGeo,
    brazierLegGeo,
    soulflameGeo,
    alembicRetortGeo,
    alembicCoilGeo,
    censerArchGeo,
    censerBodyGeo,
    smokeRibbonGeo,
  } = useMemo(() => {
    // Optimized 400-520 polygon budget per Ritual Workstation!
    const brazier = createSculptedLathe(
      [
        [0.0, 0.08],
        [0.24, 0.12],
        [0.44, 0.28],
        [0.52, 0.48],
        [0.44, 0.56],
      ],
      {
        curveSteps: 6,
        radialSegments: 12,
        pleatCount: 6,
        pleatAmp: 0.065,
        pleatStartY: 0.2,
        pleatEndY: 0.9,
      },
    )
    const bLeg = createTaperedTube(
      [
        [0.36, 0.0, 0],
        [0.42, 0.16, 0],
        [0.32, 0.34, 0],
        [0.44, 0.48, 0],
      ],
      0.042,
      0.028,
      5,
      5,
    )
    const flame = createSculptedFlameGeometry(0.18, 0.48)

    const retort = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.24, 0.04],
        [0.4, 0.26],
        [0.38, 0.52],
        [0.14, 0.72],
        [0.11, 0.86],
      ],
      { curveSteps: 7, radialSegments: 12 },
    )
    const coil = createAlembicCoilGeometry()

    const arch = createTaperedTube(
      [
        [-0.4, 0.0, 0],
        [-0.42, 0.58, 0],
        [-0.24, 1.02, 0],
        [0, 1.18, 0],
        [0.24, 1.02, 0],
        [0.42, 0.58, 0],
        [0.4, 0.0, 0],
      ],
      0.04,
      0.04,
      12,
      6,
    )
    const censer = createSculptedLathe(
      [
        [0.0, -0.24],
        [0.16, -0.18],
        [0.26, -0.02],
        [0.22, 0.14],
        [0.09, 0.24],
        [0.0, 0.32],
      ],
      {
        curveSteps: 7,
        radialSegments: 12,
        pleatCount: 6,
        pleatAmp: 0.08,
        pleatStartY: 0.2,
        pleatEndY: 0.8,
      },
    )
    const smoke = createTaperedTube(
      [
        [0, 0.18, 0],
        [0.08, 0.42, 0.06],
        [-0.08, 0.68, -0.04],
        [0.06, 0.92, 0.04],
      ],
      0.042,
      0.012,
      7,
      5,
    )

    return {
      brazierGeo: brazier,
      brazierLegGeo: bLeg,
      soulflameGeo: flame,
      alembicRetortGeo: retort,
      alembicCoilGeo: coil,
      censerArchGeo: arch,
      censerBodyGeo: censer,
      smokeRibbonGeo: smoke,
    }
  }, [])

  useEffect(() => {
    return () => {
      brazierGeo.dispose()
      brazierLegGeo.dispose()
      soulflameGeo.dispose()
      alembicRetortGeo.dispose()
      alembicCoilGeo.dispose()
      censerArchGeo.dispose()
      censerBodyGeo.dispose()
      smokeRibbonGeo.dispose()
    }
  }, [
    brazierGeo,
    brazierLegGeo,
    soulflameGeo,
    alembicRetortGeo,
    alembicCoilGeo,
    censerArchGeo,
    censerBodyGeo,
    smokeRibbonGeo,
  ])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    soulflameMat.uniforms.uTime.value = t * 1.15
    soulflameMat.uniforms.uBoost.value =
      1.0 + (activeTeaTarget === 'amber' ? 0.35 : 0) + altarPulseRef.current.amber * 0.7
    for (let i = 0; i < 3; i++) {
      const key = teaTypes[i]
      if (altarPulseRef.current[key] > 0) {
        altarPulseRef.current[key] = Math.max(0, altarPulseRef.current[key] - dt * 2.4)
      }
      const pulse = altarPulseRef.current[key]
      const st = stationRefs.current[i]
      if (st) {
        const baseS = activeTeaTarget === key ? 1.07 : 1.0
        const squash = Math.sin(pulse * Math.PI * 2) * 0.1 * pulse
        st.scale.set(baseS + squash, baseS - squash * 1.2 + pulse * 0.12, baseS + squash)
      }

      const g = coreRefs.current[i]
      if (g) {
        if (i === 0) {
          // Organic flickering soulflame twist + big surge on bottle!
          g.rotation.y = t * (1.4 + pulse * 5.0)
          g.scale.set(
            1 + Math.sin(t * 7) * 0.06 + pulse * 0.35,
            1 + Math.sin(t * 9.5) * 0.1 + pulse * 0.65,
            1 + Math.cos(t * 7) * 0.06 + pulse * 0.35,
          )
        } else if (i === 2) {
          // Gentle pendulum sway + dramatic censer swing when kindled!
          g.rotation.z = Math.sin(t * (2.2 + pulse * 6)) * (0.14 + pulse * 0.45)
          g.rotation.y = t * 0.6 + pulse * 2.2
        }
      }
    }
    const steam = steamRef.current
    if (steam) {
      let idx = 0
      for (let c = 0; c < 3; c++) {
        const cPos = layout.cauldrons[teaTypes[c]].pos
        for (let p = 0; p < 5; p++) {
          const phase = (t * 0.58 + p / 5 + c * 0.31) % 1
          _steamDummy.position.set(
            cPos[0] + Math.sin(t * 2.6 + p * 1.7 + c) * 0.16,
            1.96 + phase * 1.1,
            cPos[2] + Math.cos(t * 2.2 + p * 1.3) * 0.13,
          )
          const sc = Math.sin(phase * Math.PI) * 0.095
          _steamDummy.scale.setScalar(sc)
          _steamDummy.rotation.set(t + p, t * 1.3, 0)
          _steamDummy.updateMatrix()
          steam.setMatrixAt(idx, _steamDummy.matrix)
          idx++
        }
      }
      steam.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Modular Gothic Ritual Counters / Sideboards */}
      {layout.counters.map((cnt, ci) => {
        const [cw, ch, cd] = cnt.size
        return (
          <RigidBody
            key={`${layout.shift}-cnt-${ci}`}
            type="fixed"
            colliders={false}
            position={cnt.pos}
          >
            <CuboidCollider args={[cw / 2, ch / 2 + 0.08, cd / 2]} position={[0, ch / 2, 0]} />
            {/* Carved Mahogany Cabinet Body with Woodgrain & Panel Depth */}
            <mesh position={[0, ch / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[cw, ch, cd]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.035}
                roughness={0.62}
              />
            </mesh>
            {/* Turned Fluted Corner Pilasters + Brass Collar Rings (breaks up rectangular blockiness!) */}
            {([-cw / 2 + 0.04, cw / 2 - 0.04] as const).map((px) =>
              ([-cd / 2 + 0.04, cd / 2 - 0.04] as const).map((pz) => (
                <group key={`${px}-${pz}`} position={[px, ch / 2, pz]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.075, 0.088, ch, 10]} />
                    <meshStandardMaterial
                      map={woodTex}
                      bumpMap={woodBump}
                      bumpScale={0.02}
                      roughness={0.56}
                    />
                  </mesh>
                  <mesh position={[0, ch * 0.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.082, 0.018, 6, 12]} />
                    <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.25} />
                  </mesh>
                </group>
              )),
            )}
            {/* Antique Brass Waist Molding Band */}
            <mesh position={[0, ch * 0.88, 0]}>
              <boxGeometry args={[cw + 0.06, 0.045, cd + 0.06]} />
              <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
            </mesh>
            {cnt.hasFootrail && (
              <mesh position={[0, 0.18, cd / 2 + 0.13]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.04, 0.04, cw - 0.2, 12]} />
                <meshStandardMaterial color="#a16207" metalness={0.82} roughness={0.28} />
              </mesh>
            )}
            <mesh position={[0, ch + 0.04, 0]} castShadow receiveShadow>
              <boxGeometry args={[cw + 0.3, 0.14, cd + 0.22]} />
              <meshStandardMaterial map={marbleTex} roughness={0.44} metalness={0.14} />
            </mesh>
            {/* Lived-in Ritual Counter Edge Micro-Props (draped linen towel & mortar-and-pestle) */}
            {cw >= 3.0 && (
              <group>
                {/* Draped cream linen ritual cloth hanging over right counter rim */}
                <mesh position={[cw * 0.44, ch + 0.115, cd * 0.34]}>
                  <boxGeometry args={[0.32, 0.02, 0.34]} />
                  <meshStandardMaterial color="#bfb3a0" roughness={0.9} />
                </mesh>
                <mesh position={[cw * 0.44, ch - 0.02, cd * 0.52]}>
                  <boxGeometry args={[0.32, 0.26, 0.025]} />
                  <meshStandardMaterial color="#b3a692" roughness={0.92} />
                </mesh>
                {/* Carved Stone Apothecary Mortar & Brass Pestle near left counter corner */}
                <group position={[-cw * 0.43, ch + 0.12, cd * 0.22]}>
                  <mesh position={[0, 0.06, 0]} castShadow>
                    <cylinderGeometry args={[0.12, 0.08, 0.12, 12]} />
                    <meshStandardMaterial color="#4a4654" roughness={0.85} />
                  </mesh>
                  <mesh position={[0.04, 0.14, 0]} rotation={[0, 0, -0.45]}>
                    <cylinderGeometry args={[0.02, 0.026, 0.2, 8]} />
                    <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.26} />
                  </mesh>
                </group>
              </group>
            )}
          </RigidBody>
        )
      })}

      {/* Three Sculpted Paranormal Ritual Workstations */}
      {teaTypes.map((tea, idx) => {
        const meta = TEA_META[tea]
        const slot = layout.cauldrons[tea]
        const isNeeded = Boolean(neededTeas[tea])
        const isTargeted = activeTeaTarget === tea && isNeeded
        const baseMetalColor = copperKettle ? '#9a4f1d' : '#252136'
        // Match crest plaque Z flush to the exact parent counter depth (zero air gap!)
        const hostCounter = layout.counters.find(
          (c) =>
            Math.abs(c.pos[0] - slot.pos[0]) <= c.size[0] * 0.55 &&
            Math.abs(c.pos[2] - slot.pos[2]) <= c.size[2] * 0.65,
        )
        const plaqueOffsetZ = (hostCounter ? hostCounter.size[2] * 0.5 : 0.625) + 0.032

        return (
          <group key={tea} position={slot.pos}>
            {/* Hand-painted illustrated Victorian Apothecary Crest Plaques flush on front & back cabinet faces */}
            {([plaqueOffsetZ, -plaqueOffsetZ] as const).map((pz) => (
              <group key={pz} position={[0, 0.6, pz]} rotation={[0, pz < 0 ? Math.PI : 0, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.74, 0.74, 0.055]} />
                  <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.26} />
                </mesh>
                <mesh position={[0, 0, 0.032]}>
                  <planeGeometry args={[0.66, 0.66]} />
                  <meshStandardMaterial
                    map={signTextures[tea]}
                    emissiveMap={signTextures[tea]}
                    emissive={meta.color}
                    emissiveIntensity={isTargeted ? 0.82 : isNeeded ? 0.36 : 0.14}
                    roughness={0.45}
                  />
                </mesh>
              </group>
            ))}

            {/* 1. AMBER: Fluted Cast-Iron Tripod Wisp Brazier + Sculpted Organic Soulflame */}
            {tea === 'amber' && (
              <group
                ref={(el) => {
                  stationRefs.current[idx] = el
                }}
              >
                <mesh geometry={brazierGeo} position={[0, 1.14, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={baseMetalColor} metalness={0.78} roughness={0.32} />
                </mesh>
                {/* 3 curved wrought-iron scroll tripod legs */}
                {[0, 1, 2].map((li) => (
                  <mesh
                    key={li}
                    geometry={brazierLegGeo}
                    position={[0, 1.14, 0]}
                    rotation={[0, (li / 3) * Math.PI * 2, 0]}
                    castShadow
                  >
                    <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.28} />
                  </mesh>
                ))}
                {/* Glowing coal ember bed */}
                <mesh position={[0, 1.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.42, 20]} />
                  <meshStandardMaterial
                    color="#c2410c"
                    emissive="#ea580c"
                    emissiveIntensity={isTargeted ? 1.55 : 1.1}
                  />
                </mesh>
                {/* Living GLSL Shader-Animated Soulflame */}
                <group
                  ref={(el) => {
                    coreRefs.current[idx] = el
                  }}
                  position={[0, 1.63, 0]}
                >
                  <mesh geometry={soulflameGeo} material={soulflameMat} />
                </group>
              </group>
            )}

            {/* 2. MOONMINT: Blown-Glass Spectral Alembic + Helical Brass Condenser Coil */}
            {tea === 'moonmint' && (
              <group
                ref={(el) => {
                  stationRefs.current[idx] = el
                }}
              >
                {/* Brass burner ring stand */}
                <mesh position={[0, 1.2, 0]} castShadow>
                  <cylinderGeometry args={[0.34, 0.4, 0.14, 16]} />
                  <meshStandardMaterial color={baseMetalColor} metalness={0.82} roughness={0.3} />
                </mesh>
                {/* Sculpted blown-glass distillation retort filled with luminous ectoplasm */}
                <mesh geometry={alembicRetortGeo} position={[-0.08, 1.24, 0]} castShadow>
                  <meshStandardMaterial
                    color="#0f766e"
                    emissive="#14b8a6"
                    emissiveIntensity={isTargeted ? 1.45 : 0.98}
                    roughness={0.16}
                    metalness={0.18}
                    transparent
                    opacity={0.86}
                  />
                </mesh>
                {/* Helical brass distillation condenser coil pouring into collection vial */}
                <mesh geometry={alembicCoilGeo} position={[-0.08, 2.04, 0]} castShadow>
                  <meshStandardMaterial color="#b45309" metalness={0.88} roughness={0.22} />
                </mesh>
                {/* Small collection flask beneath condenser tip */}
                <mesh position={[0.28, 1.32, 0.02]}>
                  <sphereGeometry args={[0.14, 14, 12]} />
                  <meshStandardMaterial
                    color="#2dd4bf"
                    emissive="#14b8a6"
                    emissiveIntensity={1.3}
                    roughness={0.18}
                  />
                </mesh>
              </group>
            )}

            {/* 3. STARBERRY: Gothic Archway Hanging Thurible Censer + Swirling Smoke Ribbons */}
            {tea === 'starberry' && (
              <group
                ref={(el) => {
                  stationRefs.current[idx] = el
                }}
              >
                {/* Carved dark plinth */}
                <mesh position={[0, 1.18, 0]} castShadow>
                  <cylinderGeometry args={[0.42, 0.48, 0.12, 16]} />
                  <meshStandardMaterial color={baseMetalColor} metalness={0.74} roughness={0.34} />
                </mesh>
                {/* Sculpted Curved Gothic Brass Hanging Arch */}
                <mesh geometry={censerArchGeo} position={[0, 1.22, 0]} castShadow>
                  <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.26} />
                </mesh>
                {/* Hanging Pendulum Fluted Gothic Thurible Censer */}
                <group
                  ref={(el) => {
                    coreRefs.current[idx] = el
                  }}
                  position={[0, 2.36, 0]}
                >
                  {/* Suspension chain rod */}
                  <mesh position={[0, -0.22, 0]}>
                    <cylinderGeometry args={[0.015, 0.015, 0.42, 8]} />
                    <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
                  </mesh>
                  {/* Fluted scalloped crimson-and-brass censer vessel */}
                  <mesh geometry={censerBodyGeo} position={[0, -0.58, 0]} castShadow>
                    <meshStandardMaterial
                      color="#881337"
                      emissive="#e11d48"
                      emissiveIntensity={isTargeted ? 1.5 : 1.05}
                      roughness={0.3}
                      metalness={0.42}
                    />
                  </mesh>
                  <mesh position={[0, -0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.26, 0.024, 8, 22]} />
                    <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
                  </mesh>
                  {/* Sculpted curling incense smoke ribbon */}
                  <mesh geometry={smokeRibbonGeo} position={[0, -0.52, 0]}>
                    <meshStandardMaterial
                      color="#f472b6"
                      emissive="#e879f9"
                      emissiveIntensity={0.85}
                      transparent
                      opacity={0.55}
                    />
                  </mesh>
                </group>
              </group>
            )}

            {/* Alchemical Coils upgrade: grounded copper condenser spire anchored cleanly on marble tabletop */}
            {copperKettle && (
              <group position={[-0.6, 1.12, -0.28]}>
                <mesh position={[0, 0.04, 0]}>
                  <cylinderGeometry args={[0.11, 0.13, 0.08, 10]} />
                  <meshStandardMaterial color="#92400e" metalness={0.84} roughness={0.28} />
                </mesh>
                <mesh position={[0, 0.38, 0]} castShadow>
                  <cylinderGeometry args={[0.042, 0.068, 0.64, 10]} />
                  <meshStandardMaterial color="#c87d28" metalness={0.88} roughness={0.2} />
                </mesh>
                {[0.24, 0.42, 0.6].map((ry) => (
                  <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.08, 0.016, 6, 12]} />
                    <meshStandardMaterial
                      color="#f59e0b"
                      emissive="#d97706"
                      emissiveIntensity={0.45}
                      metalness={0.88}
                      roughness={0.18}
                    />
                  </mesh>
                ))}
                <mesh position={[0, 0.74, 0]}>
                  <octahedronGeometry args={[0.055, 0]} />
                  <meshStandardMaterial
                    color="#5eead4"
                    emissive="#2dd4bf"
                    emissiveIntensity={1.45}
                  />
                </mesh>
              </group>
            )}

            <pointLight
              color={meta.color}
              intensity={isTargeted ? 5.2 : isNeeded ? 3.2 : 2.0}
              distance={4.2}
              decay={1.9}
              position={[0, 2.08, 0.15]}
              castShadow={false}
            />
            {/* Arcane Floor Sigil — highlights ONLY when an active patron needs this offering */}
            {isNeeded &&
              slot.ringOffsets.map(([ox, oz], ri) => (
                <mesh
                  key={ri}
                  position={[ox, 0.032, oz]}
                  rotation={[-Math.PI / 2, 0, ri * 0.4]}
                  renderOrder={2}
                >
                  <planeGeometry args={[isTargeted ? 1.48 : 1.3, isTargeted ? 1.48 : 1.3]} />
                  <meshBasicMaterial
                    map={sigilTex}
                    color={meta.color}
                    transparent
                    opacity={isTargeted ? 0.92 : 0.4}
                    depthWrite={false}
                  />
                </mesh>
              ))}
          </group>
        )
      })}

      <instancedMesh ref={steamRef} args={[undefined, undefined, 15]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color="#a5b4fc"
          emissive="#6366f1"
          emissiveIntensity={0.42}
          transparent
          opacity={0.34}
          roughness={0.88}
        />
      </instancedMesh>
    </group>
  )
}

/** Sculpted Gothic Curio Pedestal Cabinets with turned legs, velvet pillow & blown-glass bell-jar cloche. */
function CurioAlcoves({
  shift,
  alcoves,
  woodTex,
  woodBump,
}: {
  shift: number
  alcoves: readonly [number, number, number][]
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const { clocheGeo, tapestryTex } = useMemo(
    () => ({
      clocheGeo: createSculptedLathe(
        [
          [0.34, 0.0],
          [0.34, 0.42],
          [0.26, 0.64],
          [0.08, 0.74],
          [0.0, 0.77],
        ],
        { curveSteps: 6, radialSegments: 12 },
      ),
      tapestryTex: createAlcoveTapestryTexture(),
    }),
    [],
  )
  useEffect(() => {
    return () => {
      clocheGeo.dispose()
      tapestryTex.dispose()
    }
  }, [clocheGeo, tapestryTex])

  return (
    <group>
      {alcoves.map((pos, idx) => (
        <RigidBody
          key={`${shift}-alc-${idx}`}
          type="fixed"
          colliders={false}
          position={[pos[0], 0, pos[2]]}
        >
          <CuboidCollider args={[0.52, 0.65, 0.68]} position={[0, 0.65, 0]} />
          {/* Turned cabinet feet */}
          {(
            [
              [-0.42, -0.52],
              [0.42, -0.52],
              [-0.42, 0.52],
              [0.42, 0.52],
            ] as const
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.1, lz]} castShadow>
              <cylinderGeometry args={[0.06, 0.04, 0.2, 10]} />
              <meshStandardMaterial color="#2a1612" roughness={0.68} />
            </mesh>
          ))}
          {/* Molded carved mahogany cabinet chest, corner pillars & brass escutcheon */}
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.98, 0.72, 1.24]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.032}
              roughness={0.6}
            />
          </mesh>
          {([-0.48, 0.48] as const).map((cx) =>
            ([-0.6, 0.6] as const).map((cz) => (
              <mesh key={`${cx}-${cz}`} position={[cx, 0.54, cz]} castShadow>
                <cylinderGeometry args={[0.048, 0.056, 0.74, 8]} />
                <meshStandardMaterial map={woodTex} roughness={0.56} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[1.12, 0.09, 1.4]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.025}
              color="#c4a696"
              roughness={0.5}
            />
          </mesh>
          <mesh position={[0, 0.54, 0]}>
            <boxGeometry args={[1.02, 0.045, 1.28]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          {/* Brass keyhole escutcheon knob facing inward toward the parlor */}
          <mesh position={[pos[0] < 0 ? 0.51 : -0.51, 0.66, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#e6b04c" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Plush royal-violet display pillow */}
          <mesh position={[0, 0.98, 0]} receiveShadow>
            <cylinderGeometry args={[0.38, 0.42, 0.07, 18]} />
            <meshStandardMaterial color="#581c87" roughness={0.9} />
          </mesh>
          {/* Subtle translucent antique glass bell-jar cloche */}
          <mesh geometry={clocheGeo} position={[0, 1.0, 0]}>
            <meshPhysicalMaterial
              color="#c7d2fe"
              transparent
              opacity={0.16}
              roughness={0.12}
              metalness={0.1}
              clearcoat={0.9}
              depthWrite={false}
            />
          </mesh>
          {/* Hand-painted Celestial Velvet Backing Banner mounted flush against wainscoting below wall shelves */}
          <group
            position={[pos[0] < 0 ? -0.56 : 0.56, 1.4, 0]}
            rotation={[0, pos[0] < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.92, 0.8, 0.05]} />
              <meshStandardMaterial map={woodTex} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[0.8, 0.68]} />
              <meshStandardMaterial
                map={tapestryTex}
                emissiveMap={tapestryTex}
                emissive="#fbbf24"
                emissiveIntensity={0.22}
                roughness={0.82}
              />
            </mesh>
          </group>
        </RigidBody>
      ))}
    </group>
  )
}

/** Generates a tailored floor albedo + bump map pair for each of the 5 room styles. */
function buildFloorTextures(style: FloorStyle) {
  const albedo = createProceduralTexture(
    (ctx, w, h) => {
      if (style === 'slate') {
        // Moonlit Conservatory: cool dark slate flagstones with mossy grout
        ctx.fillStyle = '#182628'
        ctx.fillRect(0, 0, w, h)
        const rows = 4
        const cols = 4
        const cw = w / cols
        const rh = h / rows
        const shades = ['#283a3e', '#233338', '#2e4347', '#1f2e33']
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw * 0.5)
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length]
            ctx.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, rh - 8)
            ctx.fillStyle = 'rgba(45,212,191,0.06)'
            ctx.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, 5)
          }
        }
        return
      }

      if (style === 'parquet') {
        // Arcane Library: warm basketweave walnut parquet
        ctx.fillStyle = '#241514'
        ctx.fillRect(0, 0, w, h)
        const cells = 4
        const s = w / cells
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            const horiz = (r + c) % 2 === 0
            const x = c * s
            const y = r * s
            for (let k = 0; k < 4; k++) {
              ctx.fillStyle = k % 2 === 0 ? '#472c26' : '#3a221f'
              if (horiz) {
                ctx.fillRect(x + 2, y + k * (s / 4) + 2, s - 4, s / 4 - 3)
              } else {
                ctx.fillRect(x + k * (s / 4) + 2, y + 2, s / 4 - 3, s - 4)
              }
            }
          }
        }
        return
      }

      if (style === 'checker') {
        // Phantom Banquet Hall: classic gothic onyx & smoky marble checkerboard
        const n = 4
        const s = w / n
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#231d32' : '#3e354f'
            ctx.fillRect(c * s, r * s, s, s)
            ctx.strokeStyle = 'rgba(180, 130, 60, 0.16)'
            ctx.lineWidth = 3
            ctx.strokeRect(c * s + 2, r * s + 2, s - 4, s - 4)
          }
        }
        return
      }

      if (style === 'starlight') {
        // Grand Starlight Atrium: midnight cobalt observatory mosaic with brass inlay
        ctx.fillStyle = '#181c3a'
        ctx.fillRect(0, 0, w, h)
        const n = 4
        const s = w / n
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#1d2247' : '#252b54'
            ctx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6)
            ctx.strokeStyle = 'rgba(217, 150, 50, 0.25)'
            ctx.lineWidth = 2
            ctx.strokeRect(c * s + 8, r * s + 8, s - 16, s - 16)
          }
        }
        return
      }

      // Default 'mahogany': Candlelight Parlor weathered plum-mahogany planks
      ctx.fillStyle = '#332127'
      ctx.fillRect(0, 0, w, h)
      const planks = 8
      const ph = h / planks
      const tones = ['#452d32', '#3a252b', '#4d3336', '#332026']
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = tones[i % tones.length]
        ctx.fillRect(0, i * ph + 2, w, ph - 4)
        const grad = ctx.createLinearGradient(0, i * ph, 0, (i + 1) * ph)
        grad.addColorStop(0, 'rgba(190,175,215,0.06)')
        grad.addColorStop(0.5, 'rgba(0,0,0,0)')
        grad.addColorStop(1, 'rgba(10,5,15,0.28)')
        ctx.fillStyle = grad
        ctx.fillRect(0, i * ph + 2, w, ph - 4)
        ctx.fillStyle = 'rgba(18, 9, 14, 0.28)'
        for (let g = 0; g < 14; g++) {
          const gy = i * ph + 4 + ((g * 9 + i * 5) % Math.max(8, ph - 8))
          ctx.fillRect(0, gy, w, 1.5)
        }
        ctx.fillStyle = '#180d14'
        ctx.fillRect(0, i * ph, w, 3)
        const jointX = ((i * 179 + 64) % (w - 80)) + 40
        ctx.fillRect(jointX, i * ph, 3, ph)
      }
    },
    512,
    4,
  )

  const bump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#b4b4b4'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#1c1c1c'
      if (style === 'mahogany') {
        const planks = 8
        const ph = h / planks
        for (let i = 0; i < planks; i++) {
          ctx.fillRect(0, i * ph, w, 4)
          const jointX = ((i * 179 + 64) % (w - 80)) + 40
          ctx.fillRect(jointX, i * ph, 4, ph)
        }
      } else {
        const n = 4
        const s = w / n
        for (let i = 0; i < n; i++) {
          ctx.fillRect(0, i * s, w, 5)
          ctx.fillRect(i * s, 0, 5, h)
        }
      }
    },
    512,
    4,
    4,
    false,
  )

  return { albedo, bump }
}

export interface InnEnvironmentProps {
  layout: MapLayoutDef
  upgrades: InnUpgrades
  catPosRef: React.MutableRefObject<THREE.Vector3>
  catRotRef: React.MutableRefObject<number>
  catPounceRef: React.MutableRefObject<number>
  altarPulseRef: React.MutableRefObject<Record<TeaType, number>>
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  hearthTargetActive: boolean
  hearthBlessHint: boolean
  paused: boolean
  witchingHour: boolean
}

/**
 * Sculpted Victorian Celestial Blessing Shrine:
 * Stepped rune-carved octagonal stone plinth, lathe-turned fluted altar column,
 * 4 sweeping antique-brass Gothic flying-buttress ribs, scalloped celestial chalice,
 * painted Starlight Seal medallions, 3 floating sanctuary votive candles,
 * twin counter-rotating gimbal astrolabe rings, and an animated GLSL arcane floor sigil.
 */
function SacredBlessingPedestal({
  position,
  targetActive,
  blessHint,
  runeStoneTex,
  stoneBump,
}: {
  position: [number, number, number]
  targetActive: boolean
  blessHint: boolean
  runeStoneTex: THREE.CanvasTexture
  stoneBump: THREE.CanvasTexture
}) {
  const starRef = useRef<THREE.Group>(null)
  const ringARef = useRef<THREE.Mesh>(null)
  const ringBRef = useRef<THREE.Mesh>(null)
  const votivesRef = useRef<THREE.Group>(null)
  const beamRef = useRef<THREE.Mesh>(null)

  const { pedestalGeo, chaliceGeo, ribGeo, flameGeo, sealTex, sigilMat } = useMemo(() => {
    const ped = createShrinePedestalGeometry()
    const chal = createShrineChaliceGeometry()
    const rib = createTaperedTube(
      [
        [0.44, 0.14, 0],
        [0.46, 0.42, 0],
        [0.27, 0.68, 0],
        [0.44, 1.02, 0],
        [0.39, 1.18, 0],
      ],
      0.036,
      0.018,
      9,
      6,
    )
    const fl = createSculptedFlameGeometry(0.034, 0.11)
    const sTex = createShrineSealPlaqueTexture()
    const sMat = createArcaneSigilShaderMaterial('#fef08a')
    return {
      pedestalGeo: ped,
      chaliceGeo: chal,
      ribGeo: rib,
      flameGeo: fl,
      sealTex: sTex,
      sigilMat: sMat,
    }
  }, [])

  useEffect(() => {
    return () => {
      pedestalGeo.dispose()
      chaliceGeo.dispose()
      ribGeo.dispose()
      flameGeo.dispose()
      sealTex.dispose()
      sigilMat.dispose()
    }
  }, [pedestalGeo, chaliceGeo, ribGeo, flameGeo, sealTex, sigilMat])

  const isHelpfulHighlight = targetActive || blessHint

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (isHelpfulHighlight) {
      sigilMat.uniforms.uTime.value = t * (targetActive ? 1.9 : 1.35)
      sigilMat.uniforms.uColor.value.set(targetActive ? '#fef9c3' : '#fde047')
      sigilMat.uniforms.uIntensity.value = targetActive ? 1.0 : 0.82
    } else {
      sigilMat.uniforms.uIntensity.value = 0.0
    }

    if (starRef.current) {
      starRef.current.position.y = 1.48 + Math.sin(t * 3.1) * 0.055
      starRef.current.rotation.y = t * (isHelpfulHighlight ? 1.35 : 0.65)
    }
    if (ringARef.current) {
      ringARef.current.rotation.x = Math.PI / 2 + Math.sin(t * 1.5) * 0.35
      ringARef.current.rotation.z = t * (isHelpfulHighlight ? 1.35 : 0.55)
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y = -t * (isHelpfulHighlight ? 1.75 : 0.7)
      ringBRef.current.rotation.x = 0.62 + Math.cos(t * 1.2) * 0.25
    }
    if (votivesRef.current) {
      votivesRef.current.rotation.y = -t * 0.45
      votivesRef.current.position.y = 1.26 + Math.sin(t * 2.4) * 0.03
    }
    if (beamRef.current) {
      beamRef.current.visible = isHelpfulHighlight
      if (isHelpfulHighlight) {
        const pulse = 0.92 + Math.sin(t * 4.5) * 0.1
        beamRef.current.scale.set(pulse, 1, pulse)
      }
    }
  })

  return (
    <RigidBody type="fixed" colliders={false} position={position}>
      <CylinderCollider args={[0.65, 0.56]} position={[0, 0.65, 0]} />

      {/* Stepped Octagonal Carved Rune-Stone Sanctuary Plinth */}
      <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.15, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.05}
          roughness={0.78}
        />
      </mesh>
      {/* Brass plinth collar band */}
      <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.48, 0.025, 6, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
      </mesh>

      {/* Sculpted Fluted Gothic Rune-Stone Altar Column */}
      <mesh geometry={pedestalGeo} position={[0, 0.12, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.055}
          roughness={0.72}
        />
      </mesh>

      {/* 4 Sweeping Curved Antique-Brass Gothic Flying-Buttress Ribs */}
      {[0, 1, 2, 3].map((ri) => (
        <mesh
          key={ri}
          geometry={ribGeo}
          rotation={[0, (ri / 4) * Math.PI * 2 + Math.PI / 4, 0]}
          castShadow
        >
          <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
        </mesh>
      ))}

      {/* Painted Celestial Starlight Blessing Seal Medallions (front & back of shrine!) */}
      {([0.33, -0.33] as const).map((sz) => (
        <group key={sz} position={[0, 0.62, sz]} rotation={[0, sz < 0 ? Math.PI : 0, 0]}>
          <mesh>
            <torusGeometry args={[0.175, 0.022, 8, 22]} />
            <meshStandardMaterial color="#d4a24c" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <circleGeometry args={[0.165, 22]} />
            <meshStandardMaterial
              map={sealTex}
              emissiveMap={sealTex}
              emissive="#fef08a"
              emissiveIntensity={targetActive ? 0.95 : blessHint ? 0.65 : 0.1}
              roughness={0.38}
            />
          </mesh>
        </group>
      ))}

      {/* Sculpted Scalloped Antique-Brass Celestial Chalice Basin */}
      <mesh geometry={chaliceGeo} position={[0, 1.02, 0]} castShadow>
        <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Glowing Starlight Well Pool inside Chalice */}
      <mesh position={[0, 1.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.31, 18]} />
        <meshStandardMaterial
          color={isHelpfulHighlight ? '#fef9c3' : '#a38954'}
          emissive="#fde047"
          emissiveIntensity={targetActive ? 1.8 : blessHint ? 1.25 : 0.32}
        />
      </mesh>

      {/* 3 Floating Miniature Votive Sanctuary Candles orbiting the Shrine Chalice */}
      <group ref={votivesRef} position={[0, 1.26, 0]}>
        {[0, 1, 2].map((vi) => {
          const a = (vi / 3) * Math.PI * 2
          return (
            <group key={vi} position={[Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48]}>
              <mesh position={[0, -0.06, 0]}>
                <cylinderGeometry args={[0.055, 0.035, 0.04, 8]} />
                <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.028, 0.032, 0.14, 8]} />
                <meshStandardMaterial color="#e8decb" roughness={0.55} />
              </mesh>
              <mesh geometry={flameGeo} position={[0, 0.085, 0]}>
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.65} />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* Luminous Pearlescent Celestial 8-Point Starlight Core + Counter-Spinning Astrolabe Rings */}
      <group
        ref={starRef}
        position={[0, 1.48, 0]}
        scale={targetActive ? 1.2 : blessHint ? 1.08 : 0.88}
      >
        {/* Twin intersecting octahedra forming an unmistakable celestial starburst */}
        <mesh>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#ffffff' : '#d4c39c'}
            emissive="#fef08a"
            emissiveIntensity={targetActive ? 2.1 : blessHint ? 1.55 : 0.45}
          />
        </mesh>
        <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]} scale={[0.78, 0.78, 0.78]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#e0f2fe' : '#94a3b8'}
            emissive="#93c5fd"
            emissiveIntensity={targetActive ? 1.85 : blessHint ? 1.2 : 0.35}
          />
        </mesh>
        <mesh ref={ringARef}>
          <torusGeometry args={[0.36, 0.02, 6, 22]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#fef9c3' : '#b89452'}
            emissive="#fde047"
            emissiveIntensity={targetActive ? 1.55 : blessHint ? 0.95 : 0.15}
            metalness={0.8}
          />
        </mesh>
        <mesh ref={ringBRef}>
          <torusGeometry args={[0.28, 0.016, 6, 20]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#bae6fd' : '#7c8ea8'}
            emissive="#93c5fd"
            emissiveIntensity={targetActive ? 1.45 : blessHint ? 0.85 : 0.12}
            metalness={0.65}
          />
        </mesh>
      </group>

      {/* Soft Rising Celestial Light-Beam Beacon — visible ONLY when holding a matching blessed request */}
      <mesh ref={beamRef} position={[0, 1.95, 0]} visible={false}>
        <cylinderGeometry args={[0.26, 0.42, 1.9, 14, 1, true]} />
        <meshBasicMaterial
          color="#fef08a"
          transparent
          opacity={targetActive ? 0.18 : 0.1}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <pointLight
        color="#fef08a"
        intensity={targetActive ? 6.5 : blessHint ? 4.4 : 1.2}
        distance={5.5}
        decay={1.8}
        position={[0, 1.65, 0]}
        castShadow={false}
      />

      {/* Animated Procedural GLSL Floor Blessing Sigil — hidden unless holding an item for an active blessed request */}
      <mesh
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={3}
        visible={isHelpfulHighlight}
        material={sigilMat}
      >
        <planeGeometry args={[targetActive ? 2.02 : 1.8, targetActive ? 2.02 : 1.8]} />
      </mesh>
    </RigidBody>
  )
}

/** Handcrafted multi-room Haunted Manor diorama adapting dynamically to each Shift's MapLayoutDef. */
export const InnEnvironment = React.memo(function InnEnvironment({
  layout,
  upgrades,
  catPosRef,
  catRotRef,
  catPounceRef,
  altarPulseRef,
  activeTeaTarget,
  neededTeas,
  hearthTargetActive,
  hearthBlessHint,
  paused,
  witchingHour,
}: InnEnvironmentProps) {
  const {
    floorTex,
    floorBump,
    wallpaperTex,
    stoneTex,
    stoneBump,
    rugTex,
    marbleTex,
    cobwebTex,
    windowPaneTex,
    sigilTex,
  } = useMemo(() => {
    const { albedo: fTex, bump: fBump } = buildFloorTextures(layout.floorStyle)
    const wpTex = createVictorianDamaskTexture(layout.wallColor)

    const sTex = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#1f1d26'
        ctx.fillRect(0, 0, w, h)
        const rows = 8
        const rh = h / rows
        const shades = ['#413e4a', '#35323d', '#4b4754', '#2e2b36']
        for (let r = 0; r < rows; r++) {
          const cols = 4
          const cw = w / cols
          const offset = (r % 2) * (cw * 0.5)
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length]
            ctx.fillRect(c * cw + offset + 4, r * rh + 4, cw - 8, rh - 8)
          }
        }
      },
      512,
      2,
      3,
    )

    const sBump = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#141414'
        ctx.fillRect(0, 0, w, h)
        const rows = 8
        const rh = h / rows
        for (let r = 0; r < rows; r++) {
          const cols = 4
          const cw = w / cols
          const offset = (r % 2) * (cw * 0.5)
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = '#d0d0d0'
            ctx.fillRect(c * cw + offset + 5, r * rh + 5, cw - 10, rh - 10)
          }
        }
      },
      512,
      2,
      3,
      false,
    )

    const rTex = createOrnateManorRugTexture(layout.rugColor, layout.rugBorderColor)
    const winTex = createGothicWindowPaneTexture()
    const sglTex = createArcaneFloorSigilTexture('#ffffff')

    const mTex = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#3c3748'
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = 'rgba(165, 160, 185, 0.16)'
        ctx.lineWidth = 3
        for (let i = 0; i < 16; i++) {
          ctx.beginPath()
          ctx.moveTo((i * 71) % w, 0)
          ctx.bezierCurveTo(
            ((i * 113) % w) + 40,
            h * 0.33,
            ((i * 59) % w) - 40,
            h * 0.66,
            (i * 97) % w,
            h,
          )
          ctx.stroke()
        }
      },
      256,
      2,
      1,
    )

    const cwTex = createProceduralTexture(
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h)
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.52)'
        ctx.lineWidth = 2.4
        const rays = 7
        for (let i = 0; i <= rays; i++) {
          const a = (i / rays) * (Math.PI / 2)
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(a) * w, Math.sin(a) * h)
          ctx.stroke()
        }
        for (let ring = 1; ring <= 6; ring++) {
          const rad = (ring / 6) * (w * 0.92)
          ctx.beginPath()
          for (let i = 0; i <= rays; i++) {
            const a = (i / rays) * (Math.PI / 2)
            const x = Math.cos(a) * rad
            const y = Math.sin(a) * rad
            if (i === 0) ctx.moveTo(x, y)
            else {
              const prevA = ((i - 0.5) / rays) * (Math.PI / 2)
              ctx.quadraticCurveTo(Math.cos(prevA) * rad * 0.88, Math.sin(prevA) * rad * 0.88, x, y)
            }
          }
          ctx.stroke()
        }
      },
      256,
      1,
      1,
    )

    return {
      floorTex: fTex,
      floorBump: fBump,
      wallpaperTex: wpTex,
      stoneTex: sTex,
      stoneBump: sBump,
      rugTex: rTex,
      marbleTex: mTex,
      cobwebTex: cwTex,
      windowPaneTex: winTex,
      sigilTex: sglTex,
    }
  }, [layout.floorStyle, layout.rugBorderColor, layout.rugColor, layout.wallColor])

  const {
    tablePedestalGeo,
    tableClawLegGeo,
    candelabraArmGeo,
    candleFlameGeo,
    corbelGeo,
    curtainGeo,
    newelGeo,
    fernGeo,
    laceDoilyTex,
    clockFaceTex,
    woodTex,
    woodBump,
    runeStoneTex,
    mossStoneTex,
    mossStoneBump,
    curtainTex,
    tuftedVelvetTex,
    bookSpinesTex,
    marquetryTex,
    runnerTex,
    tableLightPoolMat,
  } = useMemo(() => {
    // Optimized ~560-tri budget per Parlor Table!
    const ped = createSculptedLathe(
      [
        [0.0, 0.08],
        [0.18, 0.12],
        [0.14, 0.26],
        [0.22, 0.44],
        [0.12, 0.66],
        [0.28, 0.84],
      ],
      { curveSteps: 6, radialSegments: 10 },
    )
    const clawLeg = createTaperedTube(
      [
        [0.12, 0.24, 0],
        [0.34, 0.18, 0],
        [0.52, 0.08, 0],
        [0.58, 0.02, 0],
      ],
      0.06,
      0.028,
      5,
      5,
    )
    const cArm = createTaperedTube(
      [
        [-0.2, 0.16, 0],
        [-0.14, 0.08, 0],
        [0, 0.11, 0],
        [0.14, 0.08, 0],
        [0.2, 0.16, 0],
      ],
      0.018,
      0.018,
      8,
      5,
    )
    const cFlame = createSculptedFlameGeometry(0.036, 0.11)
    const corbel = createScrollCorbelGeometry()
    const curtain = createDrapedCurtainGeometry()
    const newel = createTurnedNewelGeometry()
    const fern = createFernFrondGeometry()
    const doily = createLaceDoilyTexture()
    const clockTex = createPaintedClockFaceTexture()
    const wTex = createCarvedMahoganyWoodTexture()
    const wBump = createMahoganyWoodBumpTexture()
    const rStone = createCarvedRuneStoneTexture(true)
    const mStone = createCarvedRuneStoneTexture(false)
    const mStoneBump = createCarvedStoneBumpTexture()
    const cTex = createVelvetDraperyTexture('#57122d')
    const tvTex = createTuftedVelvetTexture('#6b1636', '#33081a')
    const bkTex = createBookSpinesTexture()
    const mqTex = createMarquetryTabletopTexture()
    const rnTex = createWovenRunnerTexture()
    const lightPool = createSoftLightPoolMaterial('#f59e0b', 0.16)
    return {
      tablePedestalGeo: ped,
      tableClawLegGeo: clawLeg,
      candelabraArmGeo: cArm,
      candleFlameGeo: cFlame,
      corbelGeo: corbel,
      curtainGeo: curtain,
      newelGeo: newel,
      fernGeo: fern,
      laceDoilyTex: doily,
      clockFaceTex: clockTex,
      woodTex: wTex,
      woodBump: wBump,
      runeStoneTex: rStone,
      mossStoneTex: mStone,
      mossStoneBump: mStoneBump,
      curtainTex: cTex,
      tuftedVelvetTex: tvTex,
      bookSpinesTex: bkTex,
      marquetryTex: mqTex,
      runnerTex: rnTex,
      tableLightPoolMat: lightPool,
    }
  }, [])

  useEffect(() => {
    return () => {
      floorTex.dispose()
      floorBump.dispose()
      wallpaperTex.dispose()
      stoneTex.dispose()
      stoneBump.dispose()
      rugTex.dispose()
      marbleTex.dispose()
      cobwebTex.dispose()
      windowPaneTex.dispose()
      sigilTex.dispose()
      tablePedestalGeo.dispose()
      tableClawLegGeo.dispose()
      candelabraArmGeo.dispose()
      candleFlameGeo.dispose()
      corbelGeo.dispose()
      curtainGeo.dispose()
      newelGeo.dispose()
      fernGeo.dispose()
      laceDoilyTex.dispose()
      clockFaceTex.dispose()
      woodTex.dispose()
      woodBump.dispose()
      runeStoneTex.dispose()
      mossStoneTex.dispose()
      mossStoneBump.dispose()
      curtainTex.dispose()
      tuftedVelvetTex.dispose()
      bookSpinesTex.dispose()
      marquetryTex.dispose()
      runnerTex.dispose()
      tableLightPoolMat.dispose()
    }
  }, [
    floorTex,
    floorBump,
    wallpaperTex,
    stoneTex,
    stoneBump,
    rugTex,
    marbleTex,
    cobwebTex,
    windowPaneTex,
    sigilTex,
    tablePedestalGeo,
    tableClawLegGeo,
    candelabraArmGeo,
    candleFlameGeo,
    corbelGeo,
    curtainGeo,
    newelGeo,
    fernGeo,
    laceDoilyTex,
    clockFaceTex,
    woodTex,
    woodBump,
    runeStoneTex,
    mossStoneTex,
    mossStoneBump,
    curtainTex,
    tuftedVelvetTex,
    bookSpinesTex,
    marquetryTex,
    runnerTex,
    tableLightPoolMat,
  ])

  return (
    <group>
      <HauntedExteriorBackdrop />
      <HauntedFloorMist />

      {/* Solid thick floor with map-specific procedural texture & bump depth */}
      <RigidBody type="fixed" friction={1} colliders={false}>
        <CuboidCollider args={[12, 0.5, 12]} position={[0, -0.5, 0]} />
        <mesh position={[0, -0.25, 0]} receiveShadow>
          <boxGeometry args={[16.8, 0.5, 15.6]} />
          <meshStandardMaterial
            map={floorTex}
            bumpMap={floorBump}
            bumpScale={0.045}
            roughness={0.68}
            metalness={0.05}
          />
        </mesh>
      </RigidBody>

      {/* Outer gloomy stone ground terrace */}
      <mesh position={[0, -0.62, 0]} receiveShadow>
        <boxGeometry args={[52, 0.4, 52]} />
        <meshStandardMaterial color="#100d1c" roughness={0.95} />
      </mesh>

      {/* Parlor Carpet (omitted on checkerboard/starlight mosaic maps so architectural tiles shine!) */}
      {layout.floorStyle !== 'checker' && layout.floorStyle !== 'starlight' && (
        <group position={[0, 0.014, layout.shift === 2 ? -0.1 : 1.1]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[10.4, 7.2]} />
            <meshStandardMaterial map={rugTex} roughness={0.94} />
          </mesh>
          {[-5.3, 5.3].map((fx) => (
            <mesh key={fx} position={[fx, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.22, 7.0]} />
              <meshStandardMaterial color="#8f7858" roughness={0.95} />
            </mesh>
          ))}
        </group>
      )}

      {/* Starlight Atrium Brass Floor Compass Ring around central fountain */}
      {layout.fountain && (
        <mesh
          position={[layout.fountain.pos[0], 0.018, layout.fountain.pos[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[2.1, 2.32, 36]} />
          <meshStandardMaterial color="#b45309" metalness={0.8} roughness={0.3} />
        </mesh>
      )}

      {/* Back Wall (-Z) */}
      <RigidBody type="fixed" colliders={false} position={[0, 0, -7.8]}>
        <CuboidCollider args={[8.6, 2.4, 0.45]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.35, 0]} receiveShadow castShadow>
          <boxGeometry args={[17.2, 4.7, 0.6]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.72, 0.32]} receiveShadow>
          <boxGeometry args={[16.8, 1.44, 0.12]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 1.46, 0.36]}>
          <boxGeometry args={[16.9, 0.1, 0.18]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
        <mesh position={[0, 4.6, 0.36]}>
          <boxGeometry args={[17.1, 0.22, 0.24]} />
          <meshStandardMaterial map={woodTex} roughness={0.66} />
        </mesh>

        {[-4.6, 4.6].map((wx) => (
          <group key={wx} position={[wx, 2.65, 0.34]}>
            <mesh>
              <boxGeometry args={[2.2, 2.15, 0.08]} />
              <meshStandardMaterial
                map={windowPaneTex}
                emissiveMap={windowPaneTex}
                emissive="#6d92cf"
                emissiveIntensity={0.78}
                roughness={0.22}
                metalness={0.14}
              />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <boxGeometry args={[0.1, 2.2, 0.08]} />
              <meshStandardMaterial map={woodTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.15, 0.06]}>
              <boxGeometry args={[2.25, 0.1, 0.08]} />
              <meshStandardMaterial map={woodTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, -1.12, 0.12]}>
              <boxGeometry args={[2.45, 0.14, 0.24]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.58}
              />
            </mesh>
            {/* Sculpted Pleated Velvet Brocade Curtains (replaces raw solid cylinders!) */}
            {[-1.12, 1.12].map((cx) => (
              <mesh key={cx} geometry={curtainGeo} position={[cx, -1.2, 0.14]} castShadow>
                <meshPhysicalMaterial
                  map={curtainTex}
                  roughness={0.82}
                  sheen={0.55}
                  sheenColor="#fda4af"
                />
              </mesh>
            ))}
            {/* Carved Gothic Window Cornice Valance with brass accent bar */}
            <mesh position={[0, 1.14, 0.16]} castShadow>
              <boxGeometry args={[2.62, 0.16, 0.28]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.56}
              />
            </mesh>
            <mesh position={[0, 1.04, 0.3]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 2.52, 8]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
            </mesh>
          </group>
        ))}
      </RigidBody>

      {/* Left Wall (-X) */}
      <RigidBody type="fixed" colliders={false} position={[-8.2, 0, 0]}>
        <CuboidCollider args={[0.45, 2.4, 8.0]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.15, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.6, 4.3, 16.0]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[0.32, 0.68, 0]}>
          <boxGeometry args={[0.12, 1.36, 15.6]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0.36, 1.38, 0]}>
          <boxGeometry args={[0.16, 0.1, 15.6]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
      </RigidBody>

      {/* Right Wall (+X) */}
      <RigidBody type="fixed" colliders={false} position={[8.2, 0, 0]}>
        <CuboidCollider args={[0.45, 2.4, 8.0]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.15, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.6, 4.3, 16.0]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[-0.32, 0.68, 0]}>
          <boxGeometry args={[0.12, 1.36, 15.6]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[-0.36, 1.38, 0]}>
          <boxGeometry args={[0.16, 0.1, 15.6]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
      </RigidBody>

      {/* Front cutaway open-spindle Victorian Balustrade & Sculpted Manor Entryway Threshold (+Z) */}
      <RigidBody type="fixed" colliders={false} position={[0, 0, 7.6]}>
        <CuboidCollider args={[8.6, 2.0, 0.45]} position={[0, 1.5, 0]} />
        <mesh position={[-4.75, 0.08, 0]} receiveShadow castShadow>
          <boxGeometry args={[6.6, 0.16, 0.36]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.025}
            roughness={0.66}
          />
        </mesh>
        <mesh position={[4.75, 0.08, 0]} receiveShadow castShadow>
          <boxGeometry args={[6.6, 0.16, 0.36]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.025}
            roughness={0.66}
          />
        </mesh>
        <mesh position={[-4.75, 0.72, 0]} castShadow>
          <boxGeometry args={[6.75, 0.09, 0.44]} />
          <meshStandardMaterial map={woodTex} color="#c4a696" roughness={0.52} />
        </mesh>
        <mesh position={[4.75, 0.72, 0]} castShadow>
          <boxGeometry args={[6.75, 0.09, 0.44]} />
          <meshStandardMaterial map={woodTex} color="#c4a696" roughness={0.52} />
        </mesh>
        {/* Lathe-Turned Victorian Entryway Newel Posts + Hexagonal Brass Lantern Finials */}
        {[-1.55, 1.55].map((dx) => (
          <group key={dx} position={[dx, 0, 0]}>
            <mesh geometry={newelGeo} castShadow receiveShadow>
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.03}
                roughness={0.56}
              />
            </mesh>
            <mesh position={[0, 1.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.025, 6, 14]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh position={[0, 1.44, 0]}>
              <cylinderGeometry args={[0.13, 0.1, 0.24, 6]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={1.25}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, 1.62, 0]}>
              <coneGeometry args={[0.17, 0.14, 6]} />
              <meshStandardMaterial color="#272034" metalness={0.82} roughness={0.34} />
            </mesh>
          </group>
        ))}
        {/* Hand-painted woven crimson-and-gold entryway runner mat */}
        <mesh position={[0, 0.025, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.75, 1.25]} />
          <meshStandardMaterial map={runnerTex} roughness={0.9} />
        </mesh>
      </RigidBody>

      {/* Sculpted Octagonal Fluted Corner Timber Columns (replaces giant bare corner cubes!) */}
      {[
        [-7.6, -7.2],
        [7.6, -7.2],
        [-7.6, 7.0],
        [7.6, 7.0],
      ].map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          {/* Stepped octagonal carved stone base plinth */}
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.36, 0.42, 0.48, 8]} />
            <meshStandardMaterial
              map={mossStoneTex}
              bumpMap={mossStoneBump}
              bumpScale={0.04}
              roughness={0.82}
            />
          </mesh>
          {/* Fluted carved mahogany column shaft */}
          <mesh position={[0, 2.38, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.3, 3.85, 8]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.03}
              roughness={0.64}
            />
          </mesh>
          {/* Brass collar band & capital crown */}
          <mesh position={[0, 4.28, 0]}>
            <cylinderGeometry args={[0.38, 0.28, 0.24, 8]} />
            <meshStandardMaterial map={woodTex} color="#c2a496" roughness={0.56} />
          </mesh>
          <mesh position={[0, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.29, 0.028, 6, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 3.12, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.34, 6]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#d97706"
              emissiveIntensity={1.25}
              roughness={0.26}
            />
          </mesh>
          <mesh position={[0, 3.35, 0]}>
            <coneGeometry args={[0.22, 0.16, 6]} />
            <meshStandardMaterial color="#2c2338" metalness={0.82} roughness={0.34} />
          </mesh>
        </group>
      ))}

      {/* Cobwebs in upper corners */}
      <mesh position={[-6.7, 3.85, -7.35]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={cobwebTex}
          transparent
          opacity={0.48}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[6.7, 3.85, -7.35]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={cobwebTex}
          transparent
          opacity={0.48}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Haunted Storytelling Decor (aligned inside clean architectural wall bays — zero pilaster/shelf clipping) */}
      <HauntedLanternGarland />
      <FloatingHauntedCandles />
      <GhostPortrait
        position={[-7.82, 2.68, 1.3]}
        rotationY={Math.PI / 2}
        tilt={0.05}
        variant="lord"
      />
      <GhostPortrait
        position={[7.82, 2.68, 0.95]}
        rotationY={-Math.PI / 2}
        tilt={-0.04}
        variant="lady"
      />
      <CozyBookshelf
        position={[7.58, 0, 5.42]}
        rotationY={-Math.PI / 2}
        woodTex={woodTex}
        woodBump={woodBump}
        bookSpinesTex={bookSpinesTex}
      />
      <GrandfatherClock clockFaceTex={clockFaceTex} woodTex={woodTex} woodBump={woodBump} />
      <SpectralLanternMoths />
      <CozyFireplace
        stoneTex={stoneTex}
        stoneBump={stoneBump}
        woodTex={woodTex}
        woodBump={woodBump}
        corbelGeo={corbelGeo}
        clockFaceTex={clockFaceTex}
        witchingHour={witchingHour}
      />

      {/* Sculpted Celestial Starlight Blessing Shrine (Step 2 station for Multi-Step Blessed Offerings!) */}
      <SacredBlessingPedestal
        key={`shrine-${layout.shift}`}
        position={layout.blessPos}
        targetActive={hearthTargetActive}
        blessHint={hearthBlessHint}
        runeStoneTex={runeStoneTex}
        stoneBump={mossStoneBump}
      />

      {/* Handcrafted Architectural Millwork, Window Rain, Fireside Tools, Key Rack, Owl & Courtyard Framing */}
      <ManorEnvironmentDetails
        woodTex={woodTex}
        woodBump={woodBump}
        mossStoneTex={mossStoneTex}
        mossStoneBump={mossStoneBump}
        runnerTex={runnerTex}
      />

      {/* Deep Environmental Craft: Turned Balusters, Apothecary Shelves, Orrery, Birdcage, Courtyard Trees & Wing Props */}
      <ManorRichDetails
        shift={layout.shift}
        woodTex={woodTex}
        woodBump={woodBump}
        mossStoneTex={mossStoneTex}
        mossStoneBump={mossStoneBump}
      />

      {/* Map-Specific Counters & Three Cauldrons */}
      <TeaBarStations
        layout={layout}
        copperKettle={upgrades.copperKettle > 0}
        marbleTex={marbleTex}
        woodTex={woodTex}
        woodBump={woodBump}
        sigilTex={sigilTex}
        activeTeaTarget={activeTeaTarget}
        neededTeas={neededTeas}
        altarPulseRef={altarPulseRef}
      />

      {/* Map-Specific Architectural Dividers (Planters / Bookcase Partitions) */}
      <RoomDividers
        shift={layout.shift}
        dividers={layout.dividers}
        woodTex={woodTex}
        woodBump={woodBump}
        mossStoneTex={mossStoneTex}
        mossStoneBump={mossStoneBump}
        bookSpinesTex={bookSpinesTex}
        fernGeo={fernGeo}
      />

      {/* Shift 4 Gliding Haunted Banquet Screen */}
      {layout.movingScreen && (
        <MovingBanquetScreen
          def={layout.movingScreen}
          paused={paused}
          woodTex={woodTex}
          woodBump={woodBump}
          tuftedVelvetTex={tuftedVelvetTex}
        />
      )}

      {/* Shift 5 Central Spectral Moon-Fountain */}
      {layout.fountain && (
        <SpectralMoonFountain
          def={layout.fountain}
          runeStoneTex={runeStoneTex}
          stoneBump={mossStoneBump}
        />
      )}

      {/* Four Turned-Wood Gothic Parlor Tables (exact round CylinderCollider for silky-smooth cornering!) */}
      {layout.tables.map((tbl) => (
        <RigidBody
          key={`${layout.shift}-tbl-${tbl.id}`}
          type="fixed"
          colliders={false}
          position={[tbl.pos[0], 0, tbl.pos[2]]}
        >
          <CylinderCollider args={[0.5, 0.88]} position={[0, 0.5, 0]} />
          {/* Soft radially feathered warm candle floor light pool beneath each parlor table */}
          <mesh
            position={[0, 0.024, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={1}
            material={tableLightPoolMat}
          >
            <planeGeometry args={[2.7, 2.7]} />
          </mesh>
          {/* Turned woodgrain pedestal + 3 curved Victorian claw-foot tripod legs */}
          <mesh geometry={tablePedestalGeo} castShadow receiveShadow>
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.025}
              roughness={0.56}
            />
          </mesh>
          {[0, 1, 2].map((li) => (
            <mesh
              key={li}
              geometry={tableClawLegGeo}
              rotation={[0, (li / 3) * Math.PI * 2, 0]}
              castShadow
            >
              <meshStandardMaterial map={woodTex} roughness={0.58} />
            </mesh>
          ))}
          {/* Lacquered inlaid marquetry walnut tabletop + brass trim rim */}
          <mesh position={[0, 0.87, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.86, 0.82, 0.1, 16]} />
            <meshPhysicalMaterial map={marquetryTex} roughness={0.42} clearcoat={0.38} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.86, 0.03, 5, 16]} />
            <meshStandardMaterial color="#92400e" metalness={0.78} roughness={0.28} />
          </mesh>
          {/* Painted radial scalloped antique lace doily */}
          <mesh position={[0, 0.924, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.62, 24]} />
            <meshStandardMaterial map={laceDoilyTex} transparent roughness={0.92} />
          </mesh>
          {/* Sculpted 3-Branch Antique Brass Candelabra */}
          <group position={[0, 0.93, 0]}>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.035, 0.11, 0.16, 14]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh geometry={candelabraArmGeo} position={[0, 0.06, 0]}>
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
            {[
              [-0.2, 0.22],
              [0, 0.28],
              [0.2, 0.22],
            ].map(([cx, cy], ci) => (
              <group key={ci} position={[cx, cy, 0]}>
                <mesh position={[0, 0.07, 0]}>
                  <cylinderGeometry args={[0.03, 0.034, 0.14, 10]} />
                  <meshStandardMaterial color="#c4b8a6" roughness={0.58} />
                </mesh>
                {/* Melted wax drip collar around brass candle cup */}
                <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.036, 0.014, 6, 12]} />
                  <meshStandardMaterial color="#d4c7b4" roughness={0.5} />
                </mesh>
                <mesh geometry={candleFlameGeo} position={[0, 0.135, 0]}>
                  <meshStandardMaterial
                    color="#f59e0b"
                    emissive="#d97706"
                    emissiveIntensity={1.6}
                  />
                </mesh>
              </group>
            ))}
          </group>
          {/* Antique Brass Roman-Numeral Table Placard ('I'..'IV') */}
          <ParlorTableMicroProps tableId={tbl.id} />
        </RigidBody>
      ))}

      {/* Map-Specific Curio Alcoves */}
      <CurioAlcoves
        shift={layout.shift}
        alcoves={layout.alcoves}
        woodTex={woodTex}
        woodBump={woodBump}
      />

      {/* Physical 3D Inn Upgrades (unlock visually at Lv. 1 and grow stronger up to Lv. 5!) */}
      {upgrades.gramophone > 0 && <SpectralGramophone woodTex={woodTex} woodBump={woodBump} />}
      {upgrades.chandelier > 0 && <HearthChandelier />}
      <SpiritCatCompanion
        catPosRef={catPosRef}
        catRotRef={catRotRef}
        catPounceRef={catPounceRef}
        active={upgrades.spiritCat > 0}
      />

      <FloatingStardust count={26} />
    </group>
  )
})
