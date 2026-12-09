import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  BIOME_PALETTES,
  OUTER_DIORAMA_EXCLUSIONS,
  TILE_SIZE,
  getTerrainHeightAt,
  tileKey,
  type BiomePalette,
} from '../maps'
import type { HomeUpgradesState, HouseMapDef, MapTileLayout, OverpassDef } from '../types'
import { createSeededRandom } from '../utils'
import { EstateStorytellingDetails } from './EstateDetails'
import { getSharedModelAssets } from './ModelAssets'
import {
  createChimneySmokeShaderMaterial,
  createFountainJetShaderMaterial,
  createGroundMistShaderMaterial,
  createMoonlitWaterShaderMaterial,
  createSpectralPortalShaderMaterial,
  createVictorianFoliageShaderMaterial,
} from './VictorianShaders'

function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 512,
  repeatX = 6,
  repeatY = 6,
  isColor = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    generator(ctx, size, size)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Atmospheric Haze Wall cylinder that blends terrain edge seamlessly into the night sky. */
export const HazeWall = React.memo(function HazeWall({
  radius = 48,
  height = 22,
  color,
}: {
  radius?: number
  height?: number
  color: string
}) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      const col = new THREE.Color(color)
      const r = Math.round(col.r * 255)
      const g = Math.round(col.g * 255)
      const b = Math.round(col.b * 255)
      const gr = ctx.createLinearGradient(0, 128, 0, 0)
      gr.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`)
      gr.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.22)`)
      gr.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`)
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, 16, 128)
    }
    return new THREE.CanvasTexture(c)
  }, [color])

  return (
    <mesh position={[0, height * 0.32, 0]} raycast={() => null}>
      <cylinderGeometry args={[radius, radius, height, 40, 1, true]} />
      <meshBasicMaterial
        map={texture}
        transparent
        side={THREE.DoubleSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  )
})

const STAR_COUNT = 110
const _starDummy = new THREE.Object3D()

/** Luminous Biome-Matched Full Moon with craters, halo glow, and twinkling star dome. */
export const MoonlitSkyBackdrop = React.memo(function MoonlitSkyBackdrop({
  palette,
}: {
  palette: BiomePalette
}) {
  const starsRef = useRef<THREE.InstancedMesh>(null)
  const haloRef = useRef<THREE.Mesh>(null)
  const lastStarUpdateRef = useRef(-1)

  const moonTex = useMemo(() => {
    const rng = createSeededRandom(444)
    return createProceduralTexture(
      (ctx, w, h) => {
        // Hand-painted glowing illustrated moon with soft lunar maria & ringed craters
        const gr = ctx.createRadialGradient(w * 0.45, h * 0.42, 14, w * 0.5, h * 0.5, w * 0.55)
        gr.addColorStop(0, '#fffef5')
        gr.addColorStop(0.65, '#e8f1ff')
        gr.addColorStop(1, '#b8cae8')
        ctx.fillStyle = gr
        ctx.fillRect(0, 0, w, h)
        // Large painterly lunar sea blotches
        for (let i = 0; i < 10; i++) {
          const x = rng() * w
          const y = rng() * h
          const r = 18 + rng() * 34
          const mg = ctx.createRadialGradient(x, y, 2, x, y, r)
          mg.addColorStop(0, 'rgba(118, 145, 194, 0.34)')
          mg.addColorStop(1, 'rgba(118, 145, 194, 0)')
          ctx.fillStyle = mg
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
        }
        // Crisp illustrated craters with subtle lit rim
        for (let i = 0; i < 24; i++) {
          const x = rng() * w
          const y = rng() * h
          const r = Math.max(4, 5 + rng() * 14)
          ctx.fillStyle = `rgba(130, 154, 196, ${0.18 + rng() * 0.22})`
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.arc(x, y, r, Math.PI * 0.9, Math.PI * 1.85)
          ctx.stroke()
        }
      },
      256,
      1,
      1,
      true,
    )
  }, [])

  const stars = useMemo(() => {
    const rng = createSeededRandom(733)
    return Array.from({ length: STAR_COUNT }, () => {
      const theta = rng() * Math.PI * 2
      const phi = 0.2 + rng() * 0.85
      const rad = 52 + rng() * 14
      return {
        x: Math.cos(theta) * Math.cos(phi) * rad,
        y: 12 + Math.sin(phi) * rad * 0.6,
        z: Math.sin(theta) * Math.cos(phi) * rad - 8,
        size: 0.12 + rng() * 0.18,
        phase: rng() * Math.PI * 2,
      }
    })
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (haloRef.current) {
      const s = 1 + Math.sin(t * 0.9) * 0.04
      haloRef.current.scale.set(s, s, 1)
    }
    // Update distant star twinkles at ~15Hz instead of 60Hz (zero visual difference, saves CPU/GPU uploads!)
    if (lastStarUpdateRef.current >= 0 && t - lastStarUpdateRef.current < 0.065) return
    lastStarUpdateRef.current = t
    const mesh = starsRef.current
    if (!mesh) return
    for (let i = 0; i < STAR_COUNT; i++) {
      const st = stars[i]
      const twinkle = st.size * (0.65 + Math.sin(t * 2.2 + st.phase) * 0.35)
      _starDummy.position.set(st.x, st.y, st.z)
      _starDummy.scale.setScalar(twinkle)
      _starDummy.updateMatrix()
      mesh.setMatrixAt(i, _starDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  const skyDomeTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const ctx = c.getContext('2d')
    if (ctx) {
      const gr = ctx.createLinearGradient(0, 0, 0, 256)
      gr.addColorStop(0, palette.skyTop)
      gr.addColorStop(0.42, palette.skyMid)
      gr.addColorStop(0.76, palette.skyHorizon)
      gr.addColorStop(1, palette.fogColor)
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, 512, 256)

      // Hand-painted storybook wispy nocturnal clouds & faint aurora veil
      const cloudRng = createSeededRandom(812)
      for (let i = 0; i < 18; i++) {
        const cx = cloudRng() * 512
        const cy = 62 + cloudRng() * 112
        const rx = 38 + cloudRng() * 76
        const ry = 8 + cloudRng() * 16
        const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
        cg.addColorStop(0, `${palette.moonHalo}34`)
        cg.addColorStop(0.55, `${palette.skyHorizon}22`)
        cg.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, ry / rx)
        ctx.fillStyle = cg
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      // Subtle painted twinkling stardust flecks in upper sky
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(224, 242, 254, 0.45)'
        const sz = 0.8 + cloudRng() * 1.4
        ctx.fillRect(cloudRng() * 512, cloudRng() * 140, sz, sz)
      }
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [palette.skyTop, palette.skyMid, palette.skyHorizon, palette.fogColor, palette.moonHalo])

  return (
    <group>
      <mesh position={[0, 4, 0]} raycast={() => null}>
        <sphereGeometry args={[76, 24, 16]} />
        <meshBasicMaterial map={skyDomeTex} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      <group position={[-18, 22, -32]}>
        <mesh>
          <sphereGeometry args={[3.9, 24, 24]} />
          <meshBasicMaterial map={moonTex} color={palette.moonColor} fog={false} />
        </mesh>
        <mesh ref={haloRef}>
          <sphereGeometry args={[5.6, 20, 20]} />
          <meshBasicMaterial
            color={palette.moonHalo}
            transparent
            opacity={0.16}
            fog={false}
            depthWrite={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[8.4, 16, 16]} />
          <meshBasicMaterial
            color={palette.moonHalo}
            transparent
            opacity={0.06}
            fog={false}
            depthWrite={false}
          />
        </mesh>
      </group>

      <instancedMesh ref={starsRef} args={[undefined, undefined, STAR_COUNT]} raycast={() => null}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#e0f2fe" fog={false} />
      </instancedMesh>
    </group>
  )
})

/** Undulating biome-styled yard terrain with procedural diffuse + bump texture. */
export const MoonlitTerrain = React.memo(function MoonlitTerrain({
  seed,
  biome,
  onGroundClick,
  onGroundMove,
}: {
  seed: number
  biome: HouseMapDef['biome']
  onGroundClick?: (pt: { x: number; y: number; z: number }) => void
  onGroundMove?: (pt: { x: number; y: number; z: number }) => void
}) {
  const palette = BIOME_PALETTES[biome]

  const { geometry, grassTex, grassBump } = useMemo(() => {
    const size = 98
    const geom = new THREE.PlaneGeometry(size, size, 72, 72)
    const pos = geom.attributes.position
    // Macro organic vertex colors break up ANY distant repetition & softly vignette the outer moorland hills
    const colors = new Float32Array(pos.count * 3)

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = -pos.getY(i)
      const h = getTerrainHeightAt(seed, x, z)
      pos.setZ(i, h)

      const macroWave =
        Math.sin(x * 0.13 + seed) * Math.cos(z * 0.11 - seed * 0.7) * 0.065 +
        Math.sin((x + z) * 0.075 + seed * 1.4) * 0.045
      const edgeDist = Math.max(Math.abs(x) / 36, Math.abs(z) / 28)
      const hillShade = Math.max(0.74, 1.0 - Math.max(0, edgeDist - 0.68) * 0.32)
      const v = Math.min(1.08, Math.max(0.7, (0.97 + macroWave) * hillShade))
      colors[i * 3] = v
      colors[i * 3 + 1] = Math.min(1.08, v * 1.02)
      colors[i * 3 + 2] = Math.min(1.08, v * 0.99)
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geom.computeVertexNormals()

    // 100% MATHEMATICALLY SEAMLESS TOROIDAL-WRAPPED MEADOW / MOORLAND TEXTURE (Zero visible tile seams!)
    const drawToroidal = (
      w: number,
      h: number,
      px: number,
      py: number,
      margin: number,
      drawAt: (x: number, y: number) => void,
    ) => {
      const xs = [px]
      if (px < margin) xs.push(px + w)
      if (px > w - margin) xs.push(px - w)
      const ys = [py]
      if (py < margin) ys.push(py + h)
      if (py > h - margin) ys.push(py - h)
      for (let ix = 0; ix < xs.length; ix++) {
        for (let iy = 0; iy < ys.length; iy++) {
          drawAt(xs[ix], ys[iy])
        }
      }
    }

    const baseCol = new THREE.Color(palette.grassBase)
    const lightCol = new THREE.Color(palette.grassLight)
    const darkCol = new THREE.Color(palette.grassDark)
    const hiCol = new THREE.Color(palette.grassHighlight)

    const rng = createSeededRandom(seed + 13)
    const tex = createProceduralTexture(
      (ctx, w, h) => {
        // 1. Continuous periodic multi-harmonic organic lawn base (100% seamless across U=0/1 & V=0/1!)
        const img = ctx.createImageData(w, h)
        const data = img.data
        const p1 = (seed * 1.37) % (Math.PI * 2)
        const p2 = (seed * 2.91) % (Math.PI * 2)
        const p3 = (seed * 4.13) % (Math.PI * 2)
        const twoPi = Math.PI * 2
        for (let py = 0; py < h; py++) {
          const v = (py / h) * twoPi
          const sv1 = Math.sin(v + p1)
          const cv2 = Math.cos(v * 2 - p2)
          const sv3 = Math.sin(v * 3 + p3)
          for (let px = 0; px < w; px++) {
            const u = (px / w) * twoPi
            // Sum of integer-frequency periodic harmonics -> strictly identical at edges!
            const n =
              Math.sin(u + p1) * cv2 * 0.34 +
              Math.cos(u * 2 - v + p2) * 0.26 +
              Math.sin(u * 3 + v * 2 + p3) * 0.18 +
              sv1 * Math.cos(u * 2 + p3) * 0.14 +
              sv3 * Math.sin(u * 4 - v * 3 + p1) * 0.08
            const t = Math.max(0, Math.min(1, 0.5 + n * 0.52))
            // Blend dark -> base -> light smoothly
            let r: number
            let g: number
            let b: number
            if (t < 0.5) {
              const k = t * 2
              r = darkCol.r + (baseCol.r - darkCol.r) * k
              g = darkCol.g + (baseCol.g - darkCol.g) * k
              b = darkCol.b + (baseCol.b - darkCol.b) * k
            } else {
              const k = (t - 0.5) * 2
              r = baseCol.r + (lightCol.r - baseCol.r) * k
              g = baseCol.g + (lightCol.g - baseCol.g) * k
              b = baseCol.b + (lightCol.b - baseCol.b) * k
            }
            // Subtle high-frequency organic grass grain
            const grain = (Math.sin(px * 12.9898 + py * 78.233 + seed) * 43758.5453) % 1
            const gShift = (Math.abs(grain) - 0.5) * 0.055
            const idx = (py * w + px) * 4
            data[idx] = Math.min(255, Math.max(0, Math.round((r + gShift) * 255)))
            data[idx + 1] = Math.min(255, Math.max(0, Math.round((g + gShift) * 255)))
            data[idx + 2] = Math.min(255, Math.max(0, Math.round((b + gShift) * 255)))
            data[idx + 3] = 255
          }
        }
        ctx.putImageData(img, 0, 0)

        // 2. Soft Toroidally-Wrapped Mossy Soil & Dewy Meadow Patches
        for (let i = 0; i < 42; i++) {
          const px = rng() * w
          const py = rng() * h
          const rad = 16 + rng() * 38
          const tone = i % 3 === 0 ? palette.grassLight : palette.grassDark
          drawToroidal(w, h, px, py, rad + 2, (dx, dy) => {
            const grad = ctx.createRadialGradient(dx, dy, 2, dx, dy, rad)
            grad.addColorStop(0, `${tone}55`)
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
            ctx.fillStyle = grad
            ctx.beginPath()
            ctx.arc(dx, dy, rad, 0, Math.PI * 2)
            ctx.fill()
          })
        }

        // 3. Toroidally-Wrapped Micro Turf Blades & Painterly Grass Tufts
        for (let i = 0; i < 2800; i++) {
          const px = rng() * w
          const py = rng() * h
          const len = 2.5 + rng() * 4.5
          const tilt = (rng() - 0.5) * 2.4
          const pick = rng()
          ctx.strokeStyle =
            pick < 0.35
              ? `${palette.grassLight}99`
              : pick < 0.72
                ? `${palette.grassDark}aa`
                : `${palette.grassHighlight}88`
          ctx.lineWidth = 1.1
          drawToroidal(w, h, px, py, 8, (dx, dy) => {
            ctx.beginPath()
            ctx.moveTo(dx, dy)
            ctx.lineTo(dx + tilt, dy - len)
            ctx.stroke()
          })
        }

        // 4. Painterly 3-Blade Turf Clusters (Wrapped Across All Edges!)
        ctx.strokeStyle = `#${hiCol.getHexString()}`
        ctx.globalAlpha = 0.42
        ctx.lineWidth = 1.35
        ctx.lineCap = 'round'
        for (let i = 0; i < 190; i++) {
          const px = rng() * w
          const py = rng() * h
          const hLen = 4.5 + rng() * 6
          drawToroidal(w, h, px, py, 12, (dx, dy) => {
            ctx.beginPath()
            ctx.moveTo(dx, dy)
            ctx.lineTo(dx - 3.4, dy - hLen * 0.85)
            ctx.moveTo(dx, dy)
            ctx.lineTo(dx + 0.4, dy - hLen)
            ctx.moveTo(dx, dy)
            ctx.lineTo(dx + 3.6, dy - hLen * 0.8)
            ctx.stroke()
          })
        }

        // 5. Biome-Tailored Toroidally-Wrapped Ground Accents (Leaves, Frost Crystals, Wild Clover)
        ctx.globalAlpha = 0.62
        const accentColor =
          biome === 'autumn'
            ? '#fb923c'
            : biome === 'winter'
              ? '#e0f2fe'
              : biome === 'crimson'
                ? '#fb7185'
                : biome === 'marsh'
                  ? '#34d399'
                  : biome === 'crypt'
                    ? '#c4b5fd'
                    : '#fde047'
        for (let i = 0; i < 56; i++) {
          const px = rng() * w
          const py = rng() * h
          const rot = rng() * Math.PI * 2
          const col = i % 3 === 0 ? accentColor : palette.grassHighlight
          drawToroidal(w, h, px, py, 10, (dx, dy) => {
            ctx.fillStyle = col
            ctx.save()
            ctx.translate(dx, dy)
            ctx.rotate(rot)
            if (biome === 'autumn' || biome === 'crimson') {
              ctx.beginPath()
              ctx.ellipse(0, 0, 4.2, 2.0, 0, 0, Math.PI * 2)
              ctx.fill()
            } else if (biome === 'winter') {
              ctx.beginPath()
              ctx.moveTo(0, -3.2)
              ctx.lineTo(2.2, 0)
              ctx.lineTo(0, 3.2)
              ctx.lineTo(-2.2, 0)
              ctx.closePath()
              ctx.fill()
            } else {
              ctx.beginPath()
              ctx.arc(-1.5, 0, 1.6, 0, Math.PI * 2)
              ctx.arc(1.5, 0, 1.6, 0, Math.PI * 2)
              ctx.arc(0, -1.6, 1.6, 0, Math.PI * 2)
              ctx.fill()
            }
            ctx.restore()
          })
        }
        ctx.globalAlpha = 1
      },
      512,
      7,
      7,
      true,
    )

    // 100% Seamless Toroidal-Wrapped Bump Map matched to repeat = 7!
    const bumpRng = createSeededRandom(seed + 19)
    const bump = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#808080'
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 2400; i++) {
          const px = bumpRng() * w
          const py = bumpRng() * h
          const sz = 1.8 + bumpRng() * 2.8
          const v = 96 + Math.floor(bumpRng() * 72)
          ctx.fillStyle = `rgb(${v},${v},${v})`
          drawToroidal(w, h, px, py, 6, (dx, dy) => {
            ctx.fillRect(dx, dy, sz, sz)
          })
        }
      },
      256,
      7,
      7,
      false,
    )

    return { geometry: geom, grassTex: tex, grassBump: bump }
  }, [seed, biome, palette])

  return (
    <group>
      <RigidBody type="fixed" colliders={false} name="yard_ground">
        <CuboidCollider args={[45, 0.75, 45]} position={[0, -0.75, 0]} />
        <CuboidCollider args={[45, 4, 1]} position={[0, 3, -38]} />
        <CuboidCollider args={[45, 4, 1]} position={[0, 3, 38]} />
        <CuboidCollider args={[1, 4, 45]} position={[-38, 3, 0]} />
        <CuboidCollider args={[1, 4, 45]} position={[38, 3, 0]} />
      </RigidBody>
      <mesh
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 0]}
        receiveShadow
        onPointerMove={(e) => {
          if (onGroundMove) {
            onGroundMove({ x: e.point.x, y: 0, z: e.point.z })
          }
        }}
        onClick={(e) => {
          if (onGroundClick) {
            e.stopPropagation()
            onGroundClick({ x: e.point.x, y: 0, z: e.point.z })
          }
        }}
      >
        <meshStandardMaterial
          map={grassTex}
          bumpMap={grassBump}
          bumpScale={0.075}
          vertexColors
          roughness={0.95}
          metalness={0}
        />
      </mesh>
      <MoonlitSkyBackdrop palette={palette} />
      <HazeWall radius={48} height={22} color={palette.fogColor} />
    </group>
  )
})

const _gridDummy = new THREE.Object3D()

/**
 * Clean Architectural Buildable Tile Grid:
 * Uses crisp corner-frame reticle texture instead of murky solid squares,
 * staying whisper-subtle during combat and illuminating cleanly when placing a tower!
 */
export const BuildableGridOverlay = React.memo(function BuildableGridOverlay({
  tileLayout,
  occupiedTileIds,
  emphasize,
}: {
  tileLayout: MapTileLayout
  occupiedTileIds: Set<string>
  emphasize: boolean
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const count = tileLayout.openTiles.length

  const tileFrameTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128)
      // Soft faint interior tint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.fillRect(6, 6, 116, 116)
      // Crisp architectural corner ticks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.lineWidth = 4
      const b = 8
      const e = 120
      const len = 18
      ctx.beginPath()
      ctx.moveTo(b, b + len)
      ctx.lineTo(b, b)
      ctx.lineTo(b + len, b)
      ctx.moveTo(e - len, b)
      ctx.lineTo(e, b)
      ctx.lineTo(e, b + len)
      ctx.moveTo(e, e - len)
      ctx.lineTo(e, e)
      ctx.lineTo(e - len, e)
      ctx.moveTo(b + len, e)
      ctx.lineTo(b, e)
      ctx.lineTo(b, e - len)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  React.useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    for (let i = 0; i < count; i++) {
      const t = tileLayout.openTiles[i]
      if (occupiedTileIds.has(t.id)) {
        _gridDummy.position.set(0, -40, 0)
        _gridDummy.scale.setScalar(0.001)
      } else {
        _gridDummy.position.set(t.x, 0.014, t.z)
        _gridDummy.rotation.set(-Math.PI / 2, 0, 0)
        _gridDummy.scale.set(1, 1, 1)
      }
      _gridDummy.updateMatrix()
      mesh.setMatrixAt(i, _gridDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [tileLayout, occupiedTileIds, count])

  // Intentional craft: keep the haunted lawn completely natural & uncluttered until placing a tower!
  if (count === 0 || !emphasize) return null

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      frustumCulled={false}
      raycast={() => null}
    >
      <planeGeometry args={[1.9, 1.9]} />
      <meshBasicMaterial
        map={tileFrameTex}
        color="#fde68a"
        transparent
        opacity={0.42}
        depthWrite={false}
      />
    </instancedMesh>
  )
})

/**
 * True 3D Stone Arch Overpass Viaduct Bridge!
 * Renders a real elevated bridge deck with arched masonry tunnel underneath,
 * sloped stone-walled approach ramps, iron balustrades, and 4 glowing bridge lanterns!
 */
const OverpassViaductBridge = React.memo(function OverpassViaductBridge({
  ov,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  ov: OverpassDef
  cobbleTex: THREE.CanvasTexture
  cobbleBump: THREE.CanvasTexture
  palette: BiomePalette
}) {
  // Default built along Z ('ns'): lower road runs along X under arch; rotate 90deg for 'ew'
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rotY = ov.axis === 'ns' ? 0 : Math.PI / 2
  const h = ov.height // 2.15
  const rampRun = 2.4 // from z = 1.35 to z = 3.75
  const rampLen = Math.hypot(rampRun, h)
  const rampPitch = Math.atan2(h, rampRun)

  return (
    <group position={[ov.x, 0, ov.z]} rotation={[0, rotY, 0]}>
      {/* 4 Heavy Ashlar Cut-Stone Arch Piers flanking the lower road (tightened inside ±1.06 so adjacent towers stay clean!) */}
      {[
        [-0.86, 1.32],
        [0.86, 1.32],
        [-0.86, -1.32],
        [0.86, -1.32],
      ].map(([px, pz], i) => (
        <group key={`pier-${i}`} position={[px, 0, pz]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.4, 0.56]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#94a3b8"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, h, 0.48]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color={palette.curbColor}
              roughness={0.82}
            />
          </mesh>
          {/* Ornamental stone capital + alternating Square Iron Newel Lamp (2 piers) & Carved Stone Ball Finial (2 piers) */}
          <mesh position={[0, h + 0.32, 0]} castShadow>
            <boxGeometry args={[0.48, 0.58, 0.48]} />
            <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.82} />
          </mesh>
          <mesh position={[0, h + 0.64, 0]}>
            <boxGeometry args={[0.54, 0.08, 0.54]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#94a3b8" roughness={0.78} />
          </mesh>
          {i === 0 || i === 3 ? (
            <group position={[0, h + 0.68, 0]}>
              {/* Dark cast-iron plinth + 4 corner mullions framing warm frosted glass */}
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[0.32, 0.08, 0.32]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#232638"
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[0, 0.24, 0]}>
                <boxGeometry args={[0.21, 0.32, 0.21]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#f59e0b"
                  emissiveIntensity={1.65}
                  roughness={0.3}
                />
              </mesh>
              {[
                [-0.12, 0.24, -0.12],
                [0.12, 0.24, -0.12],
                [-0.12, 0.24, 0.12],
                [0.12, 0.24, 0.12],
              ].map((cp, ci) => (
                <mesh key={`opm-${ci}`} position={cp as [number, number, number]}>
                  <boxGeometry args={[0.032, 0.34, 0.032]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#1e2233"
                    metalness={0.8}
                    roughness={0.32}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0.48, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.24, 0.18, 4]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#1e2233"
                  metalness={0.8}
                  roughness={0.32}
                />
              </mesh>
            </group>
          ) : (
            <group position={[0, h + 0.68, 0]}>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.14, 0.18, 0.12, 10]} />
                <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.26, 0]} castShadow>
                <sphereGeometry args={[0.17, 12, 10]} />
                <meshStandardMaterial map={assets.stoneTex} color="#9aa6ba" roughness={0.8} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Sculpted Stone Arch Span, Carved Voussoir Blocks & Keystone nestled cleanly UNDER the Elevated Bridge Deck! */}
      {[-0.92, 0.92].map((fx, i) => (
        <group key={`arch-${i}`} position={[fx, h - 1.38, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh castShadow>
            <torusGeometry args={[1.14, 0.14, 8, 20, Math.PI]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color={palette.curbColor}
              roughness={0.84}
            />
          </mesh>
          {/* Individual Carved Radial Voussoir Arch Stones framing the under-arch cleanly */}
          {[0.28, 0.56, 0.84, 1.14, 2.0, 2.3, 2.58, 2.86].map((ang, vi) => (
            <mesh
              key={`vs-${vi}`}
              position={[Math.cos(ang) * 1.14, Math.sin(ang) * 1.14, 0]}
              rotation={[0, 0, ang - Math.PI / 2]}
              castShadow
            >
              <boxGeometry args={[0.22, 0.24, 0.24]} />
              <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.8} />
            </mesh>
          ))}
          {/* Prominent Carved Keystone Block flush underneath the deck cornice */}
          <mesh position={[0, 1.16, 0]} castShadow>
            <boxGeometry args={[0.3, 0.32, 0.28]} />
            <meshStandardMaterial map={assets.stoneTex} color="#cbd5e1" roughness={0.76} />
          </mesh>
        </group>
      ))}

      {/* Elevated Flat Cobblestone Bridge Deck at Y = h + Molded Stone Cornice Lip */}
      <mesh position={[0, h - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.18, 2.75]} />
        <meshStandardMaterial
          map={cobbleTex}
          bumpMap={cobbleBump}
          bumpScale={0.07}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, h - 0.2, 0]} castShadow>
        <boxGeometry args={[2.18, 0.1, 2.82]} />
        <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.82} />
      </mesh>
      {/* Elevated Bridge Stone Coping + Open Wrought-Iron Victorian Spearhead Balustrades */}
      {[-0.96, 0.96].map((rx, i) => (
        <group key={`bpar-${i}`} position={[rx, h, 0]}>
          {/* Low carved stone kerb */}
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.16, 0.22, 2.68]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              color={palette.curbColor}
              roughness={0.84}
            />
          </mesh>
          {/* Upper & mid wrought-iron handrail */}
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.1, 0.06, 2.7]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262438"
              metalness={0.72}
              roughness={0.38}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.06, 0.04, 2.66]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262438"
              metalness={0.72}
              roughness={0.38}
            />
          </mesh>
          {/* Vertical wrought-iron pickets */}
          {[-0.95, -0.64, -0.32, 0, 0.32, 0.64, 0.95].map((pz, pi) => (
            <mesh key={`vpk-${pi}`} position={[0, 0.38, pz]}>
              <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262438"
                metalness={0.74}
                roughness={0.36}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* South & North Multi-Step Carved Victorian Stone Bridge Stairways (8 Distinct Ashlar Treads!) */}
      {[1, -1].map((dir) => {
        const STEP_COUNT = 8
        const stepDepth = rampRun / STEP_COUNT // 0.30 each
        return (
          <group key={`ramp-${dir}`}>
            {Array.from({ length: STEP_COUNT }, (_, si) => {
              const topY = h * ((STEP_COUNT - si) / (STEP_COUNT + 0.4))
              const stepZ = dir * (1.35 + (si + 0.5) * stepDepth)
              // Start risers & cheek walls strictly ABOVE ground cobble Y=0.09 with ZERO Z-overlap -> 0 Z-fighting!
              const baseY = 0.092
              const riserH = Math.max(0.08, topY - baseY)
              const cheekH = riserH + 0.2
              return (
                <group key={`st-${si}`} position={[0, 0, stepZ]}>
                  {/* Solid ashlar stone riser fitting cleanly between cheek walls & above road slab */}
                  <mesh position={[0, baseY + riserH * 0.5, 0]} castShadow receiveShadow>
                    <boxGeometry args={[1.72, riserH, stepDepth - 0.004]} />
                    <meshStandardMaterial
                      map={assets.stoneTex}
                      bumpMap={assets.stoneBump}
                      bumpScale={0.05}
                      color={palette.curbColor}
                      roughness={0.86}
                    />
                  </mesh>
                  {/* Carved cobblestone stair tread nosing cap (strictly proud of riser -> zero coplanar flicker!) */}
                  <mesh position={[0, topY + 0.028, dir * 0.015]} castShadow receiveShadow>
                    <boxGeometry args={[1.76, 0.056, stepDepth + 0.03]} />
                    <meshStandardMaterial
                      map={cobbleTex}
                      bumpMap={cobbleBump}
                      bumpScale={0.06}
                      roughness={0.82}
                    />
                  </mesh>
                  {/* Stepped stone side cheek wall cleanly abutting neighbors with zero Z-overlap! */}
                  {[-0.95, 0.95].map((rx, ri) => (
                    <group key={`sb-${ri}`} position={[rx, 0, 0]}>
                      <mesh position={[0, baseY + cheekH * 0.5, 0]} castShadow>
                        <boxGeometry args={[0.16, cheekH, stepDepth - 0.004]} />
                        <meshStandardMaterial
                          map={assets.stoneTex}
                          color="#7c8799"
                          roughness={0.84}
                        />
                      </mesh>
                      {si % 2 === 0 && (
                        <mesh position={[0, topY + 0.34, 0]}>
                          <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
                          <meshStandardMaterial
                            map={assets.wroughtIronTex}
                            color="#262438"
                            metalness={0.74}
                            roughness={0.36}
                          />
                        </mesh>
                      )}
                    </group>
                  ))}
                </group>
              )
            })}

            {/* Continuous Sloped Wrought-Iron Victorian Handrail meeting flat bridge rail & bottom newels seamlessly */}
            {[-0.95, 0.95].map((rx, ri) => (
              <group key={`hr-${ri}`}>
                <mesh
                  position={[rx, h * 0.5 + 0.52, dir * 2.55]}
                  rotation={[dir * rampPitch, 0, 0]}
                  castShadow
                >
                  <boxGeometry args={[0.08, 0.055, rampLen + 0.06]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#262438"
                    metalness={0.74}
                    roughness={0.36}
                  />
                </mesh>
                <mesh position={[rx, 0.3, dir * 3.74]} castShadow>
                  <boxGeometry args={[0.3, 0.6, 0.3]} />
                  <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
                </mesh>
                <mesh position={[rx, 0.63, dir * 3.74]}>
                  <boxGeometry args={[0.34, 0.07, 0.34]} />
                  <meshStandardMaterial
                    map={assets.plasterTrimTex}
                    color="#cbd5e1"
                    roughness={0.74}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}

      {/* Subtle warm lantern light illuminating the arched bridge deck */}
      <pointLight
        position={[0, h + 1.4, 0]}
        color="#ffd28a"
        intensity={12}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
})

/**
 * Auto-Tiled Seamless Architectural Cobblestone Paths!
 * - Zero overlapping planes, zero z-fighting, zero ugly corner rings, zero crossing curbs!
 * - Curbs are ONLY generated on open exterior road edges, creating crisp junctions & corners.
 * - Any intentional crossing uses a real 3D Stone Arch Overpass Viaduct Bridge.
 */
export const CobblePaths = React.memo(function CobblePaths({
  paths,
  overpasses = [],
  seed,
  biome,
  waveActive = false,
}: {
  paths: [number, number][][]
  overpasses?: OverpassDef[]
  seed: number
  biome: HouseMapDef['biome']
  waveActive?: boolean
}) {
  const palette = BIOME_PALETTES[biome]
  const assets = useMemo(() => getSharedModelAssets(), [])
  const guideWispsRef = useRef<(THREE.Group | null)[]>([])

  const { cobbleTex, cobbleBump } = useMemo(() => {
    const baseCol = new THREE.Color(palette.cobbleBase)
    // Generate deterministic 512x512 Victorian Granite-Sett course layout shared by BOTH diffuse AND bump maps!
    const layoutRng = createSeededRandom(seed + 505)
    const W = 512
    const rows = 10
    const rh = W / rows
    interface CobbleStone {
      x: number
      y: number
      w: number
      h: number
      rad: number
      jitter: number
      warm: number
      archY: number
      hasCrack: boolean
      hasMoss: boolean
      mossT: number
    }
    const stones: CobbleStone[] = []
    for (let r = 0; r < rows; r++) {
      // Alternate classic Victorian granite-sett widths & subtle European fan-bow arch per course
      const cols = r % 2 === 0 ? 8 : 7
      const rw = W / cols
      const offset = (r % 2) * (rw * 0.45)
      for (let c = -1; c <= cols; c++) {
        const pad = 4.2 + layoutRng() * 1.4
        const rawX = c * rw + offset
        const u = Math.max(0, Math.min(1, (rawX + rw * 0.5) / W))
        // Gentle crowned European cobblestone camber across each course
        const archY = Math.sin(u * Math.PI) * 5.5
        const jitter = 0.78 + layoutRng() * 0.4
        const warm = (layoutRng() - 0.5) * 18
        stones.push({
          x: rawX + pad,
          y: r * rh + pad - archY * 0.35,
          w: rw - pad * 2,
          h: rh - pad * 1.85,
          rad: 7 + layoutRng() * 3.5,
          jitter,
          warm,
          archY,
          hasCrack: layoutRng() > 0.78,
          hasMoss: layoutRng() > 0.72 && (u < 0.22 || u > 0.78),
          mossT: 0.2 + layoutRng() * 0.6,
        })
      }
    }

    const drawRoundedStone = (
      ctx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      rad: number,
    ) => {
      const rr = Math.min(rad, sw * 0.42, sh * 0.42)
      ctx.beginPath()
      ctx.moveTo(sx + rr, sy)
      ctx.lineTo(sx + sw - rr, sy)
      ctx.quadraticCurveTo(sx + sw, sy, sx + sw, sy + rr)
      ctx.lineTo(sx + sw, sy + sh - rr)
      ctx.quadraticCurveTo(sx + sw, sy + sh, sx + sw - rr, sy + sh)
      ctx.lineTo(sx + rr, sy + sh)
      ctx.quadraticCurveTo(sx, sy + sh, sx, sy + sh - rr)
      ctx.lineTo(sx, sy + rr)
      ctx.quadraticCurveTo(sx, sy, sx + rr, sy)
      ctx.closePath()
    }

    const tex = createProceduralTexture(
      (ctx, w, h) => {
        // Deep damp dark-earth & slate mortar bed
        ctx.fillStyle = palette.cobbleMortar
        ctx.fillRect(0, 0, w, h)

        const texRng = createSeededRandom(seed + 511)
        // Subtle gritty sand/moss mortar speckles
        for (let i = 0; i < 900; i++) {
          ctx.fillStyle = i % 4 === 0 ? `${palette.grassDark}66` : 'rgba(255, 255, 255, 0.04)'
          ctx.fillRect(texRng() * w, texRng() * h, 2.5, 2.5)
        }

        for (const st of stones) {
          // Slightly paler foot-worn crown down the center of the Victorian promenade
          const centerDist = Math.abs((st.x + st.w * 0.5) / w - 0.5) * 2
          const wearLift = (1 - Math.min(1, centerDist)) * 0.14
          const cr = Math.min(
            255,
            Math.max(0, Math.round(baseCol.r * 255 * (st.jitter + wearLift) + st.warm)),
          )
          const cg = Math.min(
            255,
            Math.max(0, Math.round(baseCol.g * 255 * (st.jitter + wearLift))),
          )
          const cb = Math.min(
            255,
            Math.max(0, Math.round(baseCol.b * 255 * (st.jitter + wearLift) - st.warm * 0.4)),
          )

          drawRoundedStone(ctx, st.x, st.y, st.w, st.h, st.rad)
          const sg = ctx.createLinearGradient(st.x, st.y, st.x + st.w * 0.35, st.y + st.h)
          sg.addColorStop(
            0,
            `rgb(${Math.min(255, cr + 28)}, ${Math.min(255, cg + 28)}, ${Math.min(255, cb + 28)})`,
          )
          sg.addColorStop(0.52, `rgb(${cr}, ${cg}, ${cb})`)
          sg.addColorStop(
            1,
            `rgb(${Math.max(0, cr - 32)}, ${Math.max(0, cg - 32)}, ${Math.max(0, cb - 32)})`,
          )
          ctx.fillStyle = sg
          ctx.fill()

          // Subtle granite quartz grain flecks inside each stone
          ctx.save()
          ctx.clip()
          for (let g = 0; g < 6; g++) {
            ctx.fillStyle = g % 2 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(10,14,24,0.16)'
            ctx.fillRect(st.x + texRng() * st.w, st.y + texRng() * st.h, 3, 2.5)
          }
          // Occasional hairline weathered stone crack
          if (st.hasCrack) {
            ctx.strokeStyle = 'rgba(15, 20, 32, 0.36)'
            ctx.lineWidth = 1.2
            ctx.beginPath()
            ctx.moveTo(st.x + st.w * 0.25, st.y + st.h * 0.15)
            ctx.lineTo(st.x + st.w * 0.52, st.y + st.h * 0.55)
            ctx.lineTo(st.x + st.w * 0.72, st.y + st.h * 0.85)
            ctx.stroke()
          }
          ctx.restore()

          // Crisp chiseled stone top-left moonlit bevel
          drawRoundedStone(ctx, st.x + 1, st.y + 1, st.w - 2, st.h - 2, Math.max(2, st.rad - 1))
          ctx.strokeStyle = 'rgba(226, 238, 255, 0.18)'
          ctx.lineWidth = 1.4
          ctx.stroke()

          // Tasteful moss tuft tucked strictly into outer gutter mortar edges
          if (st.hasMoss) {
            ctx.fillStyle = `${palette.grassLight}78`
            ctx.beginPath()
            ctx.ellipse(st.x + st.w * st.mossT, st.y + st.h + 1, 6.5, 3.2, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      },
      512,
      1,
      1,
      true,
    )

    const bump = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#181818'
        ctx.fillRect(0, 0, w, h)
        for (const st of stones) {
          drawRoundedStone(ctx, st.x, st.y, st.w, st.h, st.rad)
          const bg = ctx.createRadialGradient(
            st.x + st.w * 0.45,
            st.y + st.h * 0.42,
            4,
            st.x + st.w * 0.5,
            st.y + st.h * 0.5,
            Math.max(st.w, st.h) * 0.68,
          )
          bg.addColorStop(0, '#f0f0f0')
          bg.addColorStop(0.75, '#c4c4c4')
          bg.addColorStop(1, '#585858')
          ctx.fillStyle = bg
          ctx.fill()
        }
      },
      512,
      1,
      1,
      false,
    )
    return { cobbleTex: tex, cobbleBump: bump }
  }, [seed, palette.cobbleBase, palette.cobbleMortar, palette.grassDark, palette.grassLight])

  // Build exact ground-level tile adjacency graph + smooth path length data for prep Spirit Guide Wisps
  const { roadTiles, guideCurves } = useMemo(() => {
    const tileMap = new Map<
      string,
      {
        col: number
        row: number
        x: number
        z: number
        n: boolean
        s: boolean
        e: boolean
        w: boolean
      }
    >()

    const isElevatedCell = (pIdx: number, segIdx: number, wx: number, wz: number): boolean => {
      for (const ov of overpasses) {
        if (ov.upperPathIndex === pIdx && ov.upperSegmentIndex === segIdx) {
          const d = ov.axis === 'ns' ? Math.abs(wz - ov.z) : Math.abs(wx - ov.x)
          if (d <= 2.2) return true
        }
      }
      return false
    }

    const ensureTile = (c: number, r: number) => {
      const k = tileKey(c, r)
      let entry = tileMap.get(k)
      if (!entry) {
        entry = {
          col: c,
          row: r,
          x: c * TILE_SIZE,
          z: r * TILE_SIZE,
          n: false,
          s: false,
          e: false,
          w: false,
        }
        tileMap.set(k, entry)
      }
      return entry
    }

    const curves: {
      pathIndex: number
      pts: [number, number][]
      cumLens: number[]
      totalLen: number
    }[] = []

    paths.forEach((pts, pIdx) => {
      const cumLens = [0]
      let totalLen = 0
      for (let segIdx = 0; segIdx < pts.length - 1; segIdx++) {
        const dx = pts[segIdx + 1][0] - pts[segIdx][0]
        const dz = pts[segIdx + 1][1] - pts[segIdx][1]
        totalLen += Math.hypot(dx, dz)
        cumLens.push(totalLen)

        const c1 = Math.round(pts[segIdx][0] / TILE_SIZE)
        const r1 = Math.round(pts[segIdx][1] / TILE_SIZE)
        const c2 = Math.round(pts[segIdx + 1][0] / TILE_SIZE)
        const r2 = Math.round(pts[segIdx + 1][1] / TILE_SIZE)
        const dc = Math.sign(c2 - c1)
        const dr = Math.sign(r2 - r1)
        const steps = Math.max(Math.abs(c2 - c1), Math.abs(r2 - r1))

        let c = c1
        let r = r1
        for (let step = 0; step < steps; step++) {
          const nc = c + dc
          const nr = r + dr
          const currElev = isElevatedCell(pIdx, segIdx, c * TILE_SIZE, r * TILE_SIZE)
          const nextElev = isElevatedCell(pIdx, segIdx, nc * TILE_SIZE, nr * TILE_SIZE)

          if (!currElev) {
            const tA = ensureTile(c, r)
            if (dc > 0) tA.e = true
            if (dc < 0) tA.w = true
            if (dr > 0) tA.s = true
            if (dr < 0) tA.n = true
          }
          if (!nextElev) {
            const tB = ensureTile(nc, nr)
            if (dc > 0) tB.w = true
            if (dc < 0) tB.e = true
            if (dr > 0) tB.n = true
            if (dr < 0) tB.s = true
          }

          c = nc
          r = nr
        }
      }
      curves.push({ pathIndex: pIdx, pts, cumLens, totalLen: Math.max(1, totalLen) })
    })

    return { roadTiles: Array.from(tileMap.values()), guideCurves: curves }
  }, [paths, overpasses])

  // Animate graceful translucent Spirit Guide Wisps gliding along the path ONLY during pre-wave prep!
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    guideCurves.forEach((curve, cIdx) => {
      const grp = guideWispsRef.current[cIdx]
      if (!grp) return
      if (waveActive) {
        grp.visible = false
        return
      }
      grp.visible = true
      const dist = (t * 7.5 + cIdx * 9) % curve.totalLen
      let seg = 0
      while (seg < curve.cumLens.length - 2 && curve.cumLens[seg + 1] < dist) {
        seg++
      }
      const segStart = curve.cumLens[seg]
      const segLen = Math.max(0.001, curve.cumLens[seg + 1] - segStart)
      const u = (dist - segStart) / segLen
      const x = curve.pts[seg][0] + (curve.pts[seg + 1][0] - curve.pts[seg][0]) * u
      const z = curve.pts[seg][1] + (curve.pts[seg + 1][1] - curve.pts[seg][1]) * u
      let y = 0.42
      for (const ov of overpasses) {
        if (ov.upperPathIndex === curve.pathIndex && ov.upperSegmentIndex === seg) {
          const d = ov.axis === 'ns' ? Math.abs(z - ov.z) : Math.abs(x - ov.x)
          if (d <= 1.35) y += ov.height
          else if (d < 3.75) y += ov.height * (1 - (d - 1.35) / 2.4)
        }
      }
      grp.position.set(x, y + Math.sin(t * 6 + cIdx) * 0.1, z)
    })
  })

  const half = TILE_SIZE * 0.5

  return (
    <group>
      {/* Detailed Victorian Granite-Sett Cobblestone Pathway with Tasteful Architectural Flair */}
      {roadTiles.map((rt) => {
        const connections = (rt.n ? 1 : 0) + (rt.s ? 1 : 0) + (rt.e ? 1 : 0) + (rt.w ? 1 : 0)
        const isStraightNS = rt.n && rt.s && !rt.e && !rt.w
        const isStraightEW = rt.e && rt.w && !rt.n && !rt.s
        const isCornerOrJunction =
          connections >= 3 || (connections === 2 && !isStraightNS && !isStraightEW)
        const tileHash = Math.abs(rt.col * 31 + rt.row * 17 + seed)
        const showStormGrate = (isStraightNS || isStraightEW) && tileHash % 7 === 0
        const grateSide = tileHash % 2 === 0 ? -1 : 1

        return (
          <group key={`rt-${rt.col}-${rt.row}`} position={[rt.x, 0, rt.z]}>
            {/* Continuous dressed granite-sett 2x2 roadbed oriented cleanly along travel axis */}
            <mesh
              position={[0, 0.045, 0]}
              rotation={[0, isStraightEW ? Math.PI / 2 : 0, 0]}
              receiveShadow
            >
              <boxGeometry args={[TILE_SIZE, 0.09, TILE_SIZE]} />
              <meshStandardMaterial
                map={cobbleTex}
                bumpMap={cobbleBump}
                bumpScale={0.11}
                roughness={0.88}
                metalness={0}
              />
            </mesh>

            {/* Tasteful Victorian Granite & Tarnished-Bronze Medallion Flagstone at Corners & Junctions */}
            {isCornerOrJunction && (
              <mesh position={[0, 0.093, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[1.38, 1.38]} />
                <meshStandardMaterial
                  map={assets.cobbleCornerMedallionTex}
                  transparent
                  alphaTest={0.25}
                  roughness={0.84}
                  metalness={0.12}
                />
              </mesh>
            )}

            {/* Sparse Cast-Iron Victorian Street Gutter Drain Grate tucked beside outer curb */}
            {showStormGrate && (
              <mesh
                position={
                  isStraightNS
                    ? [grateSide * (half - 0.34), 0.093, 0]
                    : [0, 0.093, grateSide * (half - 0.34)]
                }
                rotation={[-Math.PI / 2, 0, isStraightEW ? Math.PI / 2 : 0]}
                receiveShadow
              >
                <planeGeometry args={[0.34, 0.56]} />
                <meshStandardMaterial
                  map={assets.stormGrateTex}
                  transparent
                  alphaTest={0.35}
                  metalness={0.62}
                  roughness={0.44}
                />
              </mesh>
            )}

            {/* Two-Tier Carved Victorian Granite Curbs + Recessed Stone Gutter Lip along Open Edges */}
            {!rt.n && (
              <group position={[0, 0, -half + 0.08]}>
                <mesh position={[0, 0.135, 0]} castShadow receiveShadow>
                  <boxGeometry args={[TILE_SIZE - 0.01, 0.09, 0.155]} />
                  <meshStandardMaterial
                    map={assets.mossStoneTex}
                    bumpMap={assets.stoneBump}
                    bumpScale={0.04}
                    color={palette.curbColor}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[0, 0.19, -0.008]} castShadow receiveShadow>
                  <boxGeometry args={[TILE_SIZE - 0.015, 0.032, 0.115]} />
                  <meshStandardMaterial
                    map={assets.stoneTex}
                    color={palette.curbColor}
                    roughness={0.82}
                  />
                </mesh>
              </group>
            )}
            {!rt.s && (
              <group position={[0, 0, half - 0.08]}>
                <mesh position={[0, 0.135, 0]} castShadow receiveShadow>
                  <boxGeometry args={[TILE_SIZE - 0.01, 0.09, 0.155]} />
                  <meshStandardMaterial
                    map={assets.mossStoneTex}
                    bumpMap={assets.stoneBump}
                    bumpScale={0.04}
                    color={palette.curbColor}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[0, 0.19, 0.008]} castShadow receiveShadow>
                  <boxGeometry args={[TILE_SIZE - 0.015, 0.032, 0.115]} />
                  <meshStandardMaterial
                    map={assets.stoneTex}
                    color={palette.curbColor}
                    roughness={0.82}
                  />
                </mesh>
              </group>
            )}
            {!rt.w && (
              <group position={[-half + 0.08, 0, 0]}>
                <mesh position={[0, 0.135, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.155, 0.09, TILE_SIZE - 0.01]} />
                  <meshStandardMaterial
                    map={assets.mossStoneTex}
                    bumpMap={assets.stoneBump}
                    bumpScale={0.04}
                    color={palette.curbColor}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[-0.008, 0.19, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.115, 0.032, TILE_SIZE - 0.015]} />
                  <meshStandardMaterial
                    map={assets.stoneTex}
                    color={palette.curbColor}
                    roughness={0.82}
                  />
                </mesh>
              </group>
            )}
            {!rt.e && (
              <group position={[half - 0.08, 0, 0]}>
                <mesh position={[0, 0.135, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.155, 0.09, TILE_SIZE - 0.01]} />
                  <meshStandardMaterial
                    map={assets.mossStoneTex}
                    bumpMap={assets.stoneBump}
                    bumpScale={0.04}
                    color={palette.curbColor}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[0.008, 0.19, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.115, 0.032, TILE_SIZE - 0.015]} />
                  <meshStandardMaterial
                    map={assets.stoneTex}
                    color={palette.curbColor}
                    roughness={0.82}
                  />
                </mesh>
              </group>
            )}

            {/* Sculpted Victorian Granite & Iron Corner Bollards on Convex Outer Turns (zero boxy cubes!) */}
            {[
              { show: !rt.n && !rt.w, x: -half + 0.1, z: -half + 0.1 },
              { show: !rt.n && !rt.e, x: half - 0.1, z: -half + 0.1 },
              { show: !rt.s && !rt.w, x: -half + 0.1, z: half - 0.1 },
              { show: !rt.s && !rt.e, x: half - 0.1, z: half - 0.1 },
            ].map(
              (cb, ci) =>
                cb.show && (
                  <group key={`cb-${ci}`} position={[cb.x, 0.09, cb.z]}>
                    <mesh position={[0, 0.07, 0]} castShadow>
                      <boxGeometry args={[0.26, 0.14, 0.26]} />
                      <meshStandardMaterial
                        map={assets.stoneTex}
                        color={palette.curbColor}
                        roughness={0.84}
                      />
                    </mesh>
                    <mesh position={[0, 0.22, 0]} castShadow>
                      <cylinderGeometry args={[0.075, 0.1, 0.2, 8]} />
                      <meshStandardMaterial
                        map={assets.wroughtIronTex}
                        color="#282d3d"
                        metalness={0.68}
                        roughness={0.38}
                      />
                    </mesh>
                    <mesh position={[0, 0.34, 0]}>
                      <sphereGeometry args={[0.072, 8, 8]} />
                      <meshStandardMaterial
                        map={assets.wroughtIronTex}
                        color="#33394d"
                        metalness={0.74}
                        roughness={0.34}
                      />
                    </mesh>
                  </group>
                ),
            )}
          </group>
        )
      })}

      {/* True 3D Elevated Stone Arch Overpass Viaduct Bridges */}
      {overpasses.map((ov, idx) => (
        <OverpassViaductBridge
          key={`ov-${idx}`}
          ov={ov}
          cobbleTex={cobbleTex}
          cobbleBump={cobbleBump}
          palette={palette}
        />
      ))}

      {/* Graceful Pre-Wave Spirit Guide Wisps (shows route cleanly before launching wave!) */}
      {guideCurves.map((curve, idx) => (
        <group
          key={`gw-${curve.pathIndex}`}
          ref={(el) => {
            guideWispsRef.current[idx] = el
          }}
          visible={!waveActive}
        >
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.88} />
          </mesh>
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.42, 10, 10]} />
            <meshBasicMaterial
              color={palette.laneTrim}
              transparent
              opacity={0.28}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
})

/** Grand Gothic Cemetery Gatehouse Portal with swung-open wrought-iron gates & lanterns. */
export function GhostGate({
  position,
  rotY,
  waveActive,
}: {
  position: [number, number, number]
  rotY: number
  waveActive: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const portalRef = useRef<THREE.Mesh>(null)
  const outerRingRef = useRef<THREE.Mesh>(null)
  const innerRingRef = useRef<THREE.Mesh>(null)
  const portalMat = useMemo(() => createSpectralPortalShaderMaterial(), [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    portalMat.uniforms.uTime.value = t
    portalMat.uniforms.uActive.value = THREE.MathUtils.lerp(
      portalMat.uniforms.uActive.value,
      waveActive ? 1.0 : 0.0,
      0.08,
    )
    if (portalRef.current) {
      const s = (waveActive ? 1.06 : 0.94) + Math.sin(t * 4.2) * 0.04
      portalRef.current.scale.set(s, s, 1)
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * (waveActive ? 2.4 : 0.9)
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -t * (waveActive ? 3.4 : 1.4)
    }
  })

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Twin Stone Gatehouse Pillars with Fluted Bands & Finial Braziers */}
      {[-1.48, 1.48].map((px, i) => (
        <group key={`gp-${i}`} position={[px, 0, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.5, 0.96]} />
            <meshStandardMaterial
              map={assets.mossStoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#7c8799"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 2.6, 0.7]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#94a3b8"
              roughness={0.84}
            />
          </mesh>
          {/* Decorative stone cornice */}
          <mesh position={[0, 3.12, 0]} castShadow>
            <boxGeometry args={[0.88, 0.22, 0.88]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#94a3b8" roughness={0.8} />
          </mesh>
          {/* Sculpted cast-iron brazier cauldron & twisting spectral flame */}
          <mesh geometry={assets.cauldronGeom} position={[0, 3.22, 0]} scale={0.55} castShadow>
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#2d3345"
              metalness={0.64}
              roughness={0.4}
            />
          </mesh>
          <mesh geometry={getSharedModelAssets().flameGeom} position={[0, 3.55, 0]} scale={0.95}>
            <meshStandardMaterial
              color={waveActive ? '#67e8f9' : '#a5b4fc'}
              emissive={waveActive ? '#06b6d4' : '#6366f1'}
              emissiveIntensity={2.2}
            />
          </mesh>
        </group>
      ))}

      {/* Swung-Open Wrought-Iron Spearhead Gate Doors */}
      {[-1, 1].map((side) => (
        <group key={`gd-${side}`} position={[side * 1.12, 0, 0.22]} rotation={[0, side * -0.58, 0]}>
          <mesh position={[-side * 0.45, 0.55, 0]}>
            <boxGeometry args={[0.9, 0.08, 0.06]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232838"
              metalness={0.75}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[-side * 0.45, 1.75, 0]}>
            <boxGeometry args={[0.9, 0.08, 0.06]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232838"
              metalness={0.75}
              roughness={0.35}
            />
          </mesh>
          {[0.15, 0.42, 0.68].map((bar, bi) => (
            <mesh key={`gb-${bi}`} position={[-side * bar, 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.036, 1.85, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#2b3144"
                metalness={0.78}
                roughness={0.32}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Masonry Archway & Wrought-Iron Cresting */}
      <mesh position={[0, 2.95, 0]} castShadow>
        <boxGeometry args={[3.2, 0.28, 0.34]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#2b3144"
          metalness={0.7}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 2.68, 0]}>
        <torusGeometry args={[1.38, 0.12, 8, 22, Math.PI]} />
        <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.8} />
      </mesh>
      {[-0.9, -0.45, 0, 0.45, 0.9].map((sx, i) => (
        <mesh key={`sp-${i}`} position={[sx, 3.3 + (1 - Math.abs(sx)) * 0.24, 0]} castShadow>
          <coneGeometry args={[0.075, 0.46, 4]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#232838"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Live GLSL Swirling Arcane Spectral Portal Vortex */}
      <mesh ref={portalRef} position={[0, 1.55, 0]} material={portalMat}>
        <planeGeometry args={[2.5, 2.5]} />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 1.55, 0.05]}>
        <torusGeometry args={[1.18, 0.08, 8, 28]} />
        <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={2.0} />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 1.55, 0.08]}>
        <torusGeometry args={[0.78, 0.055, 6, 6]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={1.9} />
      </mesh>

      <pointLight
        position={[0, 1.8, 0.6]}
        color={waveActive ? '#38bdf8' : '#818cf8'}
        intensity={waveActive ? 16 : 8}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
}

/**
 * Reusable Proportional Victorian Gothic Window Assembly:
 * Recessed stained-glass pane, moulded sill, sculpted pointed Gothic hood arch,
 * and optional dark louvered shutters (with optional subtle haunted crooked tilt).
 */
function VictorianWindow({
  position,
  rotationY = 0,
  width = 0.48,
  height = 0.84,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMat,
  shutters = true,
  crookedRightShutter = false,
  flowerBox = false,
}: {
  position: [number, number, number]
  rotationY?: number
  width?: number
  height?: number
  stainedGlassTex: THREE.CanvasTexture
  trimColor: string
  windowBoost: number
  registerMat: (mat: THREE.MeshStandardMaterial | null) => void
  shutters?: boolean
  crookedRightShutter?: boolean
  flowerBox?: boolean
}) {
  const assets = getSharedModelAssets()
  const halfH = height * 0.5
  const halfW = width * 0.5
  const shutterW = width * 0.3

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark recessed timber casing frame */}
      <mesh position={[0, 0, -0.015]} castShadow>
        <boxGeometry args={[width + 0.1, height + 0.08, 0.06]} />
        <meshStandardMaterial map={assets.woodTex} color="#342d4a" roughness={0.84} />
      </mesh>
      {/* Glowing Gothic leaded stained-glass pane */}
      <mesh position={[0, 0, 0.025]}>
        <boxGeometry args={[width, height, 0.03]} />
        <meshStandardMaterial
          ref={registerMat}
          map={stainedGlassTex}
          emissiveMap={stainedGlassTex}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.5 * windowBoost}
        />
      </mesh>
      {/* Sculpted Pointed Gothic Arch Hood Moulding atop window */}
      <mesh
        geometry={assets.gothicWindowHoodGeom}
        position={[0, halfH + 0.01, 0.04]}
        scale={[width / 0.52, 0.82, 0.9]}
        castShadow
      >
        <meshStandardMaterial
          map={assets.plasterTrimTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.03}
          color={trimColor}
          roughness={0.68}
        />
      </mesh>
      {/* Corbeled projecting stone sill */}
      <mesh position={[0, -halfH - 0.045, 0.055]} castShadow>
        <boxGeometry args={[width + 0.18, 0.075, 0.14]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
      </mesh>
      {/* Dark Victorian Louvered Shutters (one optionally crooked for eerie haunted age) */}
      {shutters && (
        <>
          <mesh position={[-halfW - shutterW * 0.5 - 0.035, 0, 0.03]} castShadow>
            <boxGeometry args={[shutterW, height + 0.02, 0.045]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color="#3a3357"
              roughness={0.82}
            />
          </mesh>
          <mesh
            position={[halfW + shutterW * 0.5 + 0.035, crookedRightShutter ? -0.02 : 0, 0.03]}
            rotation={[0, 0, crookedRightShutter ? -0.085 : 0]}
            castShadow
          >
            <boxGeometry args={[shutterW, height + 0.02, 0.045]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color="#3a3357"
              roughness={0.82}
            />
          </mesh>
        </>
      )}
      {/* Downstairs Wooden Window Flower Boxes with midnight blossoms */}
      {flowerBox && (
        <group position={[0, -halfH - 0.12, 0.11]}>
          <mesh castShadow>
            <boxGeometry args={[width + 0.12, 0.13, 0.16]} />
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
          {[-0.17, 0, 0.17].map((fx, fi) => (
            <mesh
              key={`wfb-${fi}`}
              geometry={assets.flowerBloomGeom}
              position={[fx, 0.065, 0]}
              scale={0.88}
            >
              <meshStandardMaterial
                map={assets.foliageBladeTex}
                color={fi === 1 ? '#fb923c' : '#a855f7'}
                roughness={0.72}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

/**
 * Showstopper Second-Empire / Queen Anne Victorian Haunted Mansion:
 * - Architecturally verified proportions so ZERO windows clip into any roof, gable, or turret!
 * - Concave Second-Empire mansard slate roof + wrought-iron Widow's Walk filigree cresting
 * - Projecting central Gothic front gable + rear attic dormer + 360° side & rear windows
 * - Asymmetric corner octagonal Witch's-Cap turret(s) with curved bell spires & belfry windows
 * - Gingerbread Victorian veranda porch with turned columns, brackets, iron balusters, rocking chair & black cat
 * - Tall corbeled soot-stained brick chimney with clay pots, curling smoke, and creeping gnarled ivy vines
 */
export function HauntedHouse({
  position,
  rotY,
  style,
  healthRatioRef,
  upgrades,
  hitPulseRef,
  centuryCrown = false,
}: {
  position: [number, number, number]
  rotY: number
  style: 'hill' | 'twin' | 'courtyard'
  healthRatioRef: React.MutableRefObject<number>
  upgrades: HomeUpgradesState
  hitPulseRef: React.MutableRefObject<number>
  centuryCrown?: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const groupRef = useRef<THREE.Group>(null)
  const porchLightRef = useRef<THREE.PointLight>(null)
  const smokeMat = useMemo(() => createChimneySmokeShaderMaterial(), [])
  const weathervaneRef = useRef<THREE.Group>(null)
  const rockingChairRef = useRef<THREE.Group>(null)
  const catTailRef = useRef<THREE.Mesh>(null)
  const wardRingRef = useRef<THREE.Mesh>(null)
  const centuryHaloRef = useRef<THREE.Group>(null)
  const windowMatsRef = useRef<THREE.MeshStandardMaterial[]>([])

  const { sidingTex, roofTex, brickTex, stainedGlassTex, wardRuneTex } = useMemo(() => {
    // Weathered Haunted Victorian Plum-Slate Clapboard Siding with subtle wood grain & damp shadow seams
    const siding = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#252336'
        ctx.fillRect(0, 0, w, h)
        const planks = 16
        const ph = h / planks
        for (let i = 0; i < planks; i++) {
          ctx.fillStyle = i % 3 === 0 ? '#302c44' : i % 2 === 0 ? '#29263c' : '#242134'
          ctx.fillRect(0, i * ph, w, ph - 2)
          ctx.fillStyle = 'rgba(216, 208, 232, 0.08)'
          ctx.fillRect(0, i * ph + 1, w, 2)
          ctx.fillStyle = '#12101d'
          ctx.fillRect(0, (i + 1) * ph - 3, w, 3)
        }
        // Subtle vertical weathering rain-streaks
        for (let x = 18; x < w; x += 36) {
          ctx.fillStyle = 'rgba(10, 8, 18, 0.14)'
          ctx.fillRect(x, 0, 5, h)
        }
      },
      256,
      2,
      2,
      true,
    )

    // Custom Scalloped Fish-Scale Victorian Slate Roof Shingles
    const roof = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#16142c'
        ctx.fillRect(0, 0, w, h)
        const rows = 10
        const cols = 8
        const rh = h / rows
        const rw = w / cols
        for (let r = 0; r < rows + 1; r++) {
          const off = (r % 2) * (rw * 0.5)
          for (let c = -1; c <= cols + 1; c++) {
            const cx = c * rw + off
            const cy = r * rh
            ctx.fillStyle =
              (r + c) % 3 === 0 ? '#2b2654' : (r + c) % 2 === 0 ? '#211d42' : '#1a1736'
            ctx.beginPath()
            ctx.arc(cx, cy, rw * 0.54, 0, Math.PI)
            ctx.lineTo(cx - rw * 0.54, cy - rh * 0.5)
            ctx.lineTo(cx + rw * 0.54, cy - rh * 0.5)
            ctx.closePath()
            ctx.fill()
            ctx.strokeStyle = 'rgba(165, 180, 252, 0.24)'
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.arc(cx, cy, rw * 0.52, 0.15, Math.PI - 0.15)
            ctx.stroke()
          }
        }
      },
      256,
      3,
      3,
      true,
    )

    // Soot-Weathered Victorian Chimney Brickwork
    const brick = createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#1f191d'
        ctx.fillRect(0, 0, w, h)
        const rows = 12
        const cols = 4
        const rh = h / rows
        const rw = w / cols
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (rw * 0.5)
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle =
              (r + c) % 3 === 0 ? '#5c3335' : (r + c) % 2 === 0 ? '#4d2b2e' : '#3d2226'
            ctx.fillRect(c * rw + off + 2, r * rh + 2, rw - 4, rh - 4)
          }
        }
      },
      128,
      1,
      3,
      true,
    )

    // Custom Painted Gothic Stained-Glass / Candlelit Leaded Window Texture!
    const stainedGlass = createProceduralTexture(
      (ctx, w, h) => {
        const gr = ctx.createRadialGradient(w * 0.5, h * 0.58, 8, w * 0.5, h * 0.5, w * 0.65)
        gr.addColorStop(0, '#fffbeb')
        gr.addColorStop(0.38, '#fde047')
        gr.addColorStop(0.76, '#f59e0b')
        gr.addColorStop(1, '#78350f')
        ctx.fillStyle = gr
        ctx.fillRect(0, 0, w, h)

        // Soft interior velvet curtain silhouettes framing the left & right edges
        ctx.fillStyle = 'rgba(38, 16, 36, 0.5)'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(w * 0.28, h * 0.35, w * 0.1, h)
        ctx.lineTo(0, h)
        ctx.closePath()
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(w, 0)
        ctx.quadraticCurveTo(w * 0.72, h * 0.35, w * 0.9, h)
        ctx.lineTo(w, h)
        ctx.closePath()
        ctx.fill()

        // Gothic pointed lancet leaded tracery + diamond mullions
        ctx.strokeStyle = '#18142b'
        ctx.lineWidth = 6
        ctx.strokeRect(4, 4, w - 8, h - 8)
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(w * 0.5, 0)
        ctx.lineTo(w * 0.5, h)
        ctx.moveTo(0, h * 0.44)
        ctx.lineTo(w, h * 0.44)
        ctx.moveTo(8, h * 0.44)
        ctx.quadraticCurveTo(w * 0.14, h * 0.1, w * 0.5, 10)
        ctx.quadraticCurveTo(w * 0.86, h * 0.1, w - 8, h * 0.44)
        ctx.stroke()
        // Top stained-glass ruby rosette jewel
        ctx.fillStyle = '#e11d48'
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.24, 13, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      },
      128,
      1,
      1,
      true,
    )

    // Custom Ornate Rotating Arcane Ward Circle Texture around the Haunted House
    const wardRune = createProceduralTexture(
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h)
        const cx = w / 2
        const cy = h / 2
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(cx, cy, w * 0.45, 0, Math.PI * 2)
        ctx.stroke()

        ctx.lineWidth = 2.5
        ctx.setLineDash([12, 8])
        ctx.beginPath()
        ctx.arc(cx, cy, w * 0.39, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])

        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2
          const r1 = w * (i % 4 === 0 ? 0.34 : 0.41)
          const r2 = w * 0.46
          ctx.beginPath()
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
          ctx.stroke()
        }
      },
      256,
      1,
      1,
      true,
    )

    return {
      sidingTex: siding,
      roofTex: roof,
      brickTex: brick,
      stainedGlassTex: stainedGlass,
      wardRuneTex: wardRune,
    }
  }, [])

  const windowBoost = 1 + upgrades.bright_windows * 0.45
  const trimColor = upgrades.sturdy_roof >= 1 ? '#d4af37' : '#8e849a'
  const ironColor = '#181624'
  const hasSecondTurret = style === 'twin' || style === 'courtyard'

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const isDanger = healthRatioRef.current <= 0.35

    if (hitPulseRef.current > 0) {
      hitPulseRef.current = Math.max(0, hitPulseRef.current - delta * 3.5)
    }
    if (groupRef.current) {
      const shake = hitPulseRef.current
      groupRef.current.position.x = position[0] + (shake > 0 ? Math.sin(t * 58) * 0.2 * shake : 0)
      groupRef.current.position.z = position[2] + (shake > 0 ? Math.cos(t * 52) * 0.15 * shake : 0)
    }
    if (porchLightRef.current) {
      const baseIntensity = 16 + upgrades.porch_lamps * 3.5
      porchLightRef.current.intensity =
        baseIntensity + Math.sin(t * 7) * 1.4 + Math.sin(t * 17) * 0.7
      porchLightRef.current.color.set(isDanger ? '#f87171' : '#ffb84d')
    }
    for (let i = 0; i < windowMatsRef.current.length; i++) {
      const mat = windowMatsRef.current[i]
      if (!mat) continue
      mat.color.set(isDanger ? '#fca5a5' : '#fef08a')
      mat.emissive.set(isDanger ? '#ef4444' : '#f59e0b')
      // Subtle eerie candle flicker in the attic gable & belfry windows
      const flicker =
        i === 5 || i === 6
          ? 0.85 + Math.sin(t * 7.5 + i * 2.1) * 0.18 + Math.sin(t * 19 + i) * 0.08
          : 0.96 + Math.sin(t * 3.1 + i) * 0.05
      mat.emissiveIntensity = 1.5 * windowBoost * flicker
    }
    if (wardRingRef.current) {
      wardRingRef.current.rotation.z = t * 0.45
    }
    if (centuryHaloRef.current) {
      centuryHaloRef.current.rotation.y = t * 0.85
      centuryHaloRef.current.position.y = 7.42 + Math.sin(t * 2.2) * 0.14
    }
    if (weathervaneRef.current) {
      weathervaneRef.current.rotation.y = Math.sin(t * 0.7) * 0.45 + Math.cos(t * 0.31) * 0.3
    }
    if (rockingChairRef.current) {
      rockingChairRef.current.rotation.x = Math.sin(t * 1.9) * 0.14
    }
    if (catTailRef.current) {
      catTailRef.current.rotation.z = Math.sin(t * 2.6) * 0.42
    }
    smokeMat.uniforms.uTime.value = t
  })

  const registerWindowMat = (idx: number) => (mat: THREE.MeshStandardMaterial | null) => {
    if (mat) windowMatsRef.current[idx] = mat
  }

  return (
    <group ref={groupRef} position={position} rotation={[0, rotY, 0]} scale={0.86}>
      {/* Grounding ambient contact shadow under mansion (sized cleanly inside 3x3 yard courtyard) */}
      <mesh position={[0, 0.03, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.4, 28]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.46} depthWrite={false} />
      </mesh>

      {/* Custom Painted Rotating Arcane Sanctuary Ward Rune Circle */}
      <mesh
        ref={wardRingRef}
        position={[0, 0.075, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[centuryCrown ? 7.9 : 7.2, centuryCrown ? 7.9 : 7.2]} />
        <meshBasicMaterial
          map={wardRuneTex}
          color={centuryCrown ? '#fef08a' : upgrades.sturdy_roof > 0 ? '#fde047' : '#7dd3fc'}
          transparent
          opacity={centuryCrown ? 0.72 : 0.34 + upgrades.sturdy_roof * 0.12}
          depthWrite={false}
        />
      </mesh>

      {/* ==================================================================== */}
      {/* 1. RUSTICATED ASHLAR STONE FOUNDATION PLINTH (Y = 0.00 .. 0.62)       */}
      {/* ==================================================================== */}
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.48, 0.56, 3.68]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.58, 0.1, 3.78]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color="#788296" roughness={0.82} />
      </mesh>
      {/* Barred iron cellar vents on left & right stone foundation walls */}
      {[-2.25, 2.25].map((vx, vi) => (
        <group
          key={`cv-${vi}`}
          position={[vx, 0.28, -0.35]}
          rotation={[0, vi === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
        >
          <mesh>
            <boxGeometry args={[0.64, 0.3, 0.04]} />
            <meshStandardMaterial color="#09070f" roughness={0.95} />
          </mesh>
          {[-0.18, 0, 0.18].map((bx, bi) => (
            <mesh key={`cb-${bi}`} position={[bx, 0, 0.02]}>
              <cylinderGeometry args={[0.015, 0.015, 0.28, 6]} />
              <meshStandardMaterial color={ironColor} metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
        </group>
      ))}

      {/* ==================================================================== */}
      {/* 2. FIRST & SECOND STORY VICTORIAN CLAPBOARD MANOR (Y = 0.60 .. 3.92)  */}
      {/* ==================================================================== */}
      <mesh position={[0, 2.26, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.24, 3.32, 3.44]} />
        <meshStandardMaterial map={sidingTex} roughness={0.84} />
      </mesh>

      {/* Quoined Victorian Corner Pilasters spanning full height cleanly */}
      {[
        [-2.1, 2.26, 1.7],
        [2.1, 2.26, 1.7],
        [-2.1, 2.26, -1.7],
        [2.1, 2.26, -1.7],
      ].map((p, i) => (
        <mesh key={`cp-${i}`} position={p as [number, number, number]} castShadow>
          <boxGeometry args={[0.18, 3.34, 0.18]} />
          <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
        </mesh>
      ))}

      {/* Projected Mid-Story Belt-Course Cornice (Y = 2.32 — cleanly between 1st & 2nd floors!) */}
      <mesh position={[0, 2.32, 0]} castShadow>
        <boxGeometry args={[4.42, 0.14, 3.62]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
      </mesh>

      {/* Heavy Overhanging Victorian Eaves Cornice + Carved Dentil Corbel Brackets (Y = 3.98) */}
      <mesh position={[0, 3.98, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.64, 0.16, 3.84]} />
        <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.68} />
      </mesh>
      {[-1.7, -0.85, 0, 0.85, 1.7].map((bx, bi) => (
        <React.Fragment key={`eb-${bi}`}>
          <mesh position={[bx, 3.84, 1.82]} castShadow>
            <boxGeometry args={[0.12, 0.16, 0.18]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
          </mesh>
          <mesh position={[bx, 3.84, -1.82]} castShadow>
            <boxGeometry args={[0.12, 0.16, 0.18]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
          </mesh>
        </React.Fragment>
      ))}

      {/* ==================================================================== */}
      {/* 3. GOTHIC DOUBLE FRONT DOOR & FANLIGHT TRANSOM (Y = 0.61 .. 2.22)    */}
      {/* ==================================================================== */}
      <group position={[0, 0, 1.73]}>
        {/* Carved dark timber surround frame */}
        <mesh position={[0, 1.32, -0.02]} castShadow>
          <boxGeometry args={[1.08, 1.44, 0.1]} />
          <meshStandardMaterial color="#181426" roughness={0.82} />
        </mesh>
        {/* Recessed panelled double oak doors */}
        <mesh position={[0, 1.28, 0.03]}>
          <boxGeometry args={[0.92, 1.34, 0.08]} />
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.04}
            color="#5c3a28"
            roughness={0.8}
          />
        </mesh>
        {/* Center double-door seam + wrought-iron strap hinges */}
        <mesh position={[0, 1.28, 0.075]}>
          <boxGeometry args={[0.03, 1.32, 0.02]} />
          <meshStandardMaterial color={ironColor} metalness={0.75} roughness={0.35} />
        </mesh>
        {[0.96, 1.56].map((hy, hi) => (
          <React.Fragment key={`dh-${hi}`}>
            <mesh position={[-0.36, hy, 0.076]}>
              <boxGeometry args={[0.2, 0.045, 0.02]} />
              <meshStandardMaterial color={ironColor} metalness={0.78} roughness={0.32} />
            </mesh>
            <mesh position={[0.36, hy, 0.076]}>
              <boxGeometry args={[0.2, 0.045, 0.02]} />
              <meshStandardMaterial color={ironColor} metalness={0.78} roughness={0.32} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Twin Brass Door Knockers */}
        {[-0.14, 0.14].map((kx, ki) => (
          <mesh key={`dk-${ki}`} position={[kx, 1.28, 0.095]}>
            <torusGeometry args={[0.048, 0.014, 8, 14]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
          </mesh>
        ))}
        {/* Glowing Stained-Glass Fanlight Transom + Pointed Gothic Door Hood */}
        <mesh position={[0, 1.98, 0.035]}>
          <boxGeometry args={[0.78, 0.16, 0.04]} />
          <meshStandardMaterial
            ref={registerWindowMat(14)}
            map={stainedGlassTex}
            emissiveMap={stainedGlassTex}
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.45 * windowBoost}
          />
        </mesh>
        <mesh
          geometry={assets.gothicWindowHoodGeom}
          position={[0, 2.04, 0.06]}
          scale={[1.45, 0.65, 1.1]}
          castShadow
        >
          <meshStandardMaterial color={trimColor} roughness={0.62} />
        </mesh>
      </group>

      {/* ==================================================================== */}
      {/* 4. VICTORIAN GINGERBREAD VERANDA PORCH (Cleanly BELOW 2nd-floor!)    */}
      {/* ==================================================================== */}
      {/* Porch stone plinth & timber deck */}
      <mesh position={[0, 0.28, 2.24]} castShadow receiveShadow>
        <boxGeometry args={[3.48, 0.56, 1.04]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.57, 2.24]} receiveShadow>
        <boxGeometry args={[3.54, 0.06, 1.08]} />
        <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
      </mesh>
      {/* 4 Carved Victorian Stone Porch Steps descending cleanly from Y=0.56 to walkway (strictly above Y=0.09 road & inside cheek walls -> ZERO Z-fighting!) */}
      {[
        { z: 2.85, topY: 0.47 },
        { z: 3.01, topY: 0.37 },
        { z: 3.17, topY: 0.27 },
        { z: 3.33, topY: 0.18 },
      ].map((st, si) => {
        const yBase = 0.108 // 0.108 * 0.86 = 0.093 world -> strictly clears Y=0.09 cobblestone walkway!
        const h = st.topY - yBase
        return (
          <group key={`pst-${si}`} position={[0, 0, st.z]}>
            {/* Solid stone riser tucked strictly inside cheek walls (w=1.58 < 1.62 inner span) */}
            <mesh position={[0, yBase + h * 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.58, h, 0.156]} />
              <meshStandardMaterial
                map={assets.stoneTex}
                bumpMap={assets.stoneBump}
                bumpScale={0.04}
                roughness={0.86}
              />
            </mesh>
            {/* Beveled projecting stone tread nosing cap */}
            <mesh position={[0, st.topY + 0.015, 0.012]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.032, 0.172]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color="#9aa6ba" roughness={0.8} />
            </mesh>
          </group>
        )
      })}
      {[-0.94, 0.94].map((sx, si) => (
        <mesh key={`scw-${si}`} position={[sx, 0.32, 3.09]} castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.42, 0.68]} />
          <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
        </mesh>
      ))}

      {/* 4 Turned Victorian Porch Columns + Pedestals + Ornate Gingerbread Corner Brackets */}
      {[-1.58, -0.74, 0.74, 1.58].map((cx, i) => (
        <group key={`pc-${i}`} position={[cx, 0.6, 2.66]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.2, 0.36, 0.2]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.84, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.085, 1.12, 10]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#e5dfed" roughness={0.68} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[0.2, 0.08, 0.2]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.68} />
          </mesh>
          {/* Decorative Victorian Gingerbread Diagonal Scroll Brackets */}
          {i !== 3 && (
            <mesh position={[0.14, 1.24, 0]} rotation={[0, 0, -Math.PI / 4]}>
              <boxGeometry args={[0.26, 0.045, 0.05]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
            </mesh>
          )}
          {i !== 0 && (
            <mesh position={[-0.14, 1.24, 0]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.26, 0.045, 0.05]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color={trimColor} roughness={0.7} />
            </mesh>
          )}
        </group>
      ))}

      {/* Wrought-Iron & Turned-Spindle Porch Balustrades */}
      {[-1.16, 1.16].map((rx, ri) => (
        <group key={`pbal-${ri}`} position={[rx, 0.6, 2.66]}>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.84, 0.075, 0.09]} />
            <meshStandardMaterial color={ironColor} metalness={0.62} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.84, 0.05, 0.06]} />
            <meshStandardMaterial color={ironColor} metalness={0.62} roughness={0.4} />
          </mesh>
          {[-0.3, -0.15, 0, 0.15, 0.3].map((px, pi) => (
            <mesh key={`ps-${pi}`} position={[px, 0.26, 0]}>
              <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
              <meshStandardMaterial color={ironColor} metalness={0.68} roughness={0.36} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Gingerbread Lace Porch Frieze Beam & Cleanly Sloped Porch Slate Roof (Highest point Y=2.34 < 2nd-floor sill Y=2.69!) */}
      <mesh position={[0, 2.04, 2.66]} castShadow>
        <boxGeometry args={[3.56, 0.12, 0.12]} />
        <meshStandardMaterial color={trimColor} roughness={0.66} />
      </mesh>
      <mesh position={[0, 2.19, 2.26]} rotation={[0.201, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.72, 0.09, 1.14]} />
        <meshStandardMaterial map={roofTex} roughness={0.76} />
      </mesh>
      {/* Delicate Wrought-Iron Cresting along the porch roof front eave */}
      <mesh position={[0, 2.18, 2.78]}>
        <boxGeometry args={[3.64, 0.04, 0.04]} />
        <meshStandardMaterial color={ironColor} metalness={0.75} roughness={0.34} />
      </mesh>

      {/* Mid-Poly Perched Black Manor Cat on Right Porch Rail */}
      <group position={[1.16, 1.07, 2.66]} rotation={[0, -0.35, 0]}>
        <mesh geometry={assets.catBodyGeom} castShadow>
          <meshStandardMaterial
            map={assets.velvetTex}
            color="#1a1e2e"
            roughness={0.84}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, 0.31, 0.04]} castShadow>
          <sphereGeometry args={[0.078, 12, 10]} />
          <meshStandardMaterial
            map={assets.velvetTex}
            color="#1a1e2e"
            roughness={0.84}
            metalness={0}
          />
        </mesh>
        <mesh position={[-0.046, 0.38, 0.04]}>
          <coneGeometry args={[0.03, 0.078, 8]} />
          <meshStandardMaterial map={assets.velvetTex} color="#1a1e2e" roughness={0.84} />
        </mesh>
        <mesh position={[0.046, 0.38, 0.04]}>
          <coneGeometry args={[0.03, 0.078, 8]} />
          <meshStandardMaterial map={assets.velvetTex} color="#1a1e2e" roughness={0.84} />
        </mesh>
        <mesh position={[-0.028, 0.32, 0.112]}>
          <sphereGeometry args={[0.015, 8, 8]} />
          <meshBasicMaterial color="#fde047" />
        </mesh>
        <mesh position={[0.028, 0.32, 0.112]}>
          <sphereGeometry args={[0.015, 8, 8]} />
          <meshBasicMaterial color="#fde047" />
        </mesh>
        <mesh ref={catTailRef} geometry={assets.catTailGeom}>
          <meshStandardMaterial map={assets.velvetTex} color="#1a1e2e" roughness={0.84} />
        </mesh>
      </group>

      {/* Mid-Poly Self-Rocking Wooden Chair on Left Porch Deck */}
      <group ref={rockingChairRef} position={[-1.16, 0.62, 2.2]} rotation={[0, 0.28, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <boxGeometry args={[0.42, 0.05, 0.42]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
        </mesh>
        {[-0.16, -0.05, 0.05, 0.16].map((sx, si) => (
          <mesh key={`rs-${si}`} position={[sx, 0.54, -0.18]} rotation={[-0.12, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.02, 0.56, 8]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
          </mesh>
        ))}
        <mesh position={[0, 0.82, -0.22]} rotation={[-0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.44, 0.09, 0.05]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        {[-0.18, 0.18].map((rx, ri) => (
          <mesh
            key={`rc-${ri}`}
            geometry={assets.rockerRunnerGeom}
            position={[rx, 0.06, 0]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* ==================================================================== */}
      {/* 5. PROPORTIONALLY ALIGNED FRONT, SIDE & REAR GOTHIC WINDOWS          */}
      {/*    (Verified 100% clear of Porch Roof, Eaves Cornice & Turrets!)     */}
      {/* ==================================================================== */}
      {/* 1st-Floor Front Windows (Y = 1.38: clean between Y=0.60 plinth & Y=2.26 porch roof) */}
      <VictorianWindow
        position={[-1.26, 1.38, 1.74]}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(0)}
        flowerBox
      />
      <VictorianWindow
        position={[1.26, 1.38, 1.74]}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(1)}
        crookedRightShutter
        flowerBox
      />

      {/* 2nd-Floor Front Windows (Y = 3.16: clean between Y=2.39 belt-course & Y=3.90 eaves!) */}
      <VictorianWindow
        position={[-1.26, 3.16, 1.74]}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(2)}
      />
      <VictorianWindow
        position={[0, 3.16, 1.74]}
        width={0.5}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(3)}
      />
      <VictorianWindow
        position={[1.26, 3.16, 1.74]}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(4)}
      />

      {/* Side & Rear Facade Windows (360° Realism!) */}
      <VictorianWindow
        position={[2.14, 1.38, 0.58]}
        rotationY={Math.PI / 2}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(8)}
      />
      <VictorianWindow
        position={[2.14, 3.16, 0.58]}
        rotationY={Math.PI / 2}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(9)}
      />
      <VictorianWindow
        position={[-2.14, 3.16, -0.78]}
        rotationY={-Math.PI / 2}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(10)}
      />
      <VictorianWindow
        position={[-0.95, 3.16, -1.74]}
        rotationY={Math.PI}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerWindowMat(11)}
      />
      {!hasSecondTurret && (
        <VictorianWindow
          position={[0.72, 3.16, -1.74]}
          rotationY={Math.PI}
          width={0.48}
          height={0.84}
          stainedGlassTex={stainedGlassTex}
          trimColor={trimColor}
          windowBoost={windowBoost}
          registerMat={registerWindowMat(12)}
        />
      )}

      {/* ==================================================================== */}
      {/* 6. SECOND-EMPIRE CONCAVE MANSARD SLATE ROOF & WIDOW'S WALK (4.06+)   */}
      {/* ==================================================================== */}
      <mesh geometry={assets.mansardRoofGeom} position={[0, 4.06, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={roofTex} roughness={0.74} />
      </mesh>
      {/* Moulded upper cornice framing the Widow's Walk deck */}
      <mesh position={[0, 5.44, 0]} castShadow>
        <boxGeometry args={[2.86, 0.1, 2.14]} />
        <meshStandardMaterial color={trimColor} roughness={0.64} />
      </mesh>

      {/* Ornate Wrought-Iron Widow's Walk Balcony Cresting (Y = 5.49 .. 5.96) */}
      <group position={[0, 5.49, 0]}>
        {/* 4 Corner Iron Spear Finial Posts */}
        {[
          [-1.34, 0.98],
          [1.34, 0.98],
          [-1.34, -0.98],
          [1.34, -0.98],
        ].map(([wx, wz], i) => (
          <group key={`wwp-${i}`} position={[wx, 0, wz]}>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.03, 0.036, 0.48, 6]} />
              <meshStandardMaterial color={ironColor} metalness={0.78} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.54, 0]}>
              <coneGeometry args={[0.06, 0.18, 4]} />
              <meshStandardMaterial color={trimColor} metalness={0.82} roughness={0.26} />
            </mesh>
          </group>
        ))}
        {/* Horizontal Top & Bottom Iron Rails on all 4 sides */}
        {[0.12, 0.42].map((ry, ri) => (
          <React.Fragment key={`wwr-${ri}`}>
            <mesh position={[0, ry, 0.98]}>
              <boxGeometry args={[2.68, 0.035, 0.035]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[0, ry, -0.98]}>
              <boxGeometry args={[2.68, 0.035, 0.035]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[-1.34, ry, 0]}>
              <boxGeometry args={[0.035, 0.035, 1.96]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[1.34, ry, 0]}>
              <boxGeometry args={[0.035, 0.035, 1.96]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Delicate vertical iron balustrade pickets */}
        {[-0.9, -0.45, 0, 0.45, 0.9].map((px, pi) => (
          <React.Fragment key={`wwk-${pi}`}>
            <mesh position={[px, 0.27, 0.98]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[px, 0.27, -0.98]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
          </React.Fragment>
        ))}
        {[-0.5, 0, 0.5].map((pz, pi) => (
          <React.Fragment key={`wwks-${pi}`}>
            <mesh position={[-1.34, 0.27, pz]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
            <mesh position={[1.34, 0.27, pz]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 5]} />
              <meshStandardMaterial color={ironColor} metalness={0.76} roughness={0.34} />
            </mesh>
          </React.Fragment>
        ))}
      </group>

      {/* Central Pivoting Brass Manor Weathervane atop Widow's Walk */}
      <group position={[0, 5.5, 0]}>
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[0.024, 0.04, 0.88, 8]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#232236"
            metalness={0.76}
            roughness={0.36}
          />
        </mesh>
        <group ref={weathervaneRef} position={[0, 0.86, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.9, 6]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0.48, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.075, 0.22, 4]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[-0.4, 0.03, 0]}>
            <boxGeometry args={[0.22, 0.16, 0.022]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* ==================================================================== */}
      {/* 7. PROJECTING GOTHIC FRONT & REAR ATTIC GABLES (ZERO RAIL CLIPPING!) */}
      {/* ==================================================================== */}
      {[
        { zSign: 1, rotY: 0, matIdx: 5 },
        { zSign: -1, rotY: Math.PI, matIdx: 13 },
      ].map((gb, gi) => (
        <group key={`gbl-${gi}`} position={[0, 4.04, gb.zSign * 1.44]} rotation={[0, gb.rotY, 0]}>
          {/* Solid lower attic gable wall projecting cleanly out to Z = 1.90 while clearing Widow's Walk rail at Z = 0.98! */}
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.44, 0.84, 0.92]} />
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          {/* Extruded Triangular Victorian Gable Pediment scaled neatly below Widow's Walk cornice */}
          <mesh
            geometry={assets.gablePedimentGeom}
            position={[0, 0.84, 0.02]}
            scale={[0.96, 0.72, 0.82]}
            castShadow
          >
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          {/* Twin Precision-Mitered Pitched Gable Slate Roof Planes + Ridge Beam */}
          <mesh position={[-0.41, 1.19, 0.04]} rotation={[0, 0, 0.705]} castShadow>
            <boxGeometry args={[1.18, 0.085, 1.06]} />
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0.41, 1.19, 0.04]} rotation={[0, 0, -0.705]} castShadow>
            <boxGeometry args={[1.18, 0.085, 1.06]} />
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0, 1.54, 0.04]}>
            <boxGeometry args={[0.09, 0.09, 1.08]} />
            <meshStandardMaterial color={ironColor} metalness={0.7} roughness={0.38} />
          </mesh>
          {/* Carved Victorian Gable Vergeboard Bargeboards & Ridge Spear Finial */}
          <mesh position={[-0.4, 1.14, 0.56]} rotation={[0, 0, 0.705]}>
            <boxGeometry args={[1.14, 0.075, 0.055]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0.4, 1.14, 0.56]} rotation={[0, 0, -0.705]}>
            <boxGeometry args={[1.14, 0.075, 0.055]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.78, 0.54]}>
            <cylinderGeometry args={[0.02, 0.036, 0.46, 6]} />
            <meshStandardMaterial color={ironColor} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 2.04, 0.54]}>
            <octahedronGeometry args={[0.072, 0]} />
            <meshStandardMaterial color={trimColor} metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Glowing Gothic Attic Window cleanly centered on the projecting gable face */}
          <VictorianWindow
            position={[0, 0.52, 0.48]}
            width={0.46}
            height={0.64}
            stainedGlassTex={stainedGlassTex}
            trimColor={trimColor}
            windowBoost={windowBoost}
            registerMat={registerWindowMat(gb.matIdx)}
            shutters={false}
          />
        </group>
      ))}

      {/* ==================================================================== */}
      {/* 8. CORNER OCTAGONAL VICTORIAN WITCH'S-CAP TURRET(S) (ZERO CLIPPING!) */}
      {/* ==================================================================== */}
      {/* Primary Front-Left 3-Story Queen Anne Octagonal Turret (100% clear of porch roof & front shutters!) */}
      <group position={[-2.42, 0, 0.96]}>
        {/* Ashlar Stone Octagonal Foundation */}
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.84, 0.9, 0.6, 8]} />
          <meshStandardMaterial
            map={assets.stoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            roughness={0.88}
          />
        </mesh>
        {/* 3-Story Octagonal Clapboard Turret Shaft (Y = 0.60 .. 5.20) */}
        <mesh position={[0, 2.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.76, 0.78, 4.6, 8]} />
          <meshStandardMaterial map={sidingTex} roughness={0.84} />
        </mesh>
        {/* Horizontal Story Cornice Rings + Corbeled Belfry Eave Crown */}
        <mesh position={[0, 2.32, 0]} castShadow>
          <cylinderGeometry args={[0.83, 0.83, 0.12, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.66} />
        </mesh>
        <mesh position={[0, 3.98, 0]} castShadow>
          <cylinderGeometry args={[0.83, 0.83, 0.12, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.66} />
        </mesh>
        <mesh position={[0, 5.18, 0]} castShadow>
          <cylinderGeometry args={[0.9, 0.8, 0.2, 8]} />
          <meshStandardMaterial color={trimColor} roughness={0.64} />
        </mesh>
        {/* Outward-Facing Belfry & 2nd-Floor Turret Gothic Lancet Windows (facing +Z, SW-45°, & -X) */}
        {[0, -Math.PI / 4, -Math.PI / 2].map((ang, wi) => (
          <VictorianWindow
            key={`tw3-${wi}`}
            position={[Math.sin(ang) * 0.74, 4.56, Math.cos(ang) * 0.74]}
            rotationY={ang}
            width={0.34}
            height={0.62}
            stainedGlassTex={stainedGlassTex}
            trimColor={trimColor}
            windowBoost={windowBoost}
            registerMat={registerWindowMat(wi === 0 ? 6 : 15 + wi)}
            shutters={false}
          />
        ))}
        <VictorianWindow
          position={[Math.sin(-Math.PI / 4) * 0.74, 3.16, Math.cos(-Math.PI / 4) * 0.74]}
          rotationY={-Math.PI / 4}
          width={0.36}
          height={0.72}
          stainedGlassTex={stainedGlassTex}
          trimColor={trimColor}
          windowBoost={windowBoost}
          registerMat={registerWindowMat(18)}
          shutters={false}
        />
        {/* Sculpted Concave Queen Anne Witch's-Cap Bell Spire + Wrought-Iron Lightning Finial */}
        <mesh geometry={assets.victorianSpireGeom} position={[0, 5.24, 0]} castShadow>
          <meshStandardMaterial map={roofTex} roughness={0.74} />
        </mesh>
        <mesh position={[0, 7.82, 0]}>
          <cylinderGeometry args={[0.022, 0.045, 0.68, 6]} />
          <meshStandardMaterial color={ironColor} metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, 7.72, 0]}>
          <torusGeometry args={[0.12, 0.022, 6, 12]} />
          <meshStandardMaterial color={trimColor} metalness={0.84} roughness={0.24} />
        </mesh>
      </group>

      {/* Companion Rear-Right Gothic Bell Turret on Twin / Courtyard Estates (100% clear of main roof!) */}
      {hasSecondTurret && (
        <group position={[2.36, 0, -1.05]}>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.78, 0.84, 0.6, 8]} />
            <meshStandardMaterial map={assets.stoneTex} roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.7, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 0.72, 4.2, 8]} />
            <meshStandardMaterial map={sidingTex} roughness={0.84} />
          </mesh>
          <mesh position={[0, 2.32, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.12, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.66} />
          </mesh>
          <mesh position={[0, 3.98, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.12, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.66} />
          </mesh>
          <mesh position={[0, 4.78, 0]} castShadow>
            <cylinderGeometry args={[0.82, 0.74, 0.18, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.64} />
          </mesh>
          {[Math.PI / 2, Math.PI * 0.75].map((ang, wi) => (
            <VictorianWindow
              key={`twr-${wi}`}
              position={[Math.sin(ang) * 0.68, 4.35, Math.cos(ang) * 0.68]}
              rotationY={ang}
              width={0.32}
              height={0.54}
              stainedGlassTex={stainedGlassTex}
              trimColor={trimColor}
              windowBoost={windowBoost}
              registerMat={registerWindowMat(wi === 0 ? 7 : 19)}
              shutters={false}
            />
          ))}
          <mesh
            geometry={assets.victorianSpireGeom}
            position={[0, 4.84, 0]}
            scale={[0.9, 0.88, 0.9]}
            castShadow
          >
            <meshStandardMaterial map={roofTex} roughness={0.74} />
          </mesh>
          <mesh position={[0, 7.12, 0]}>
            <cylinderGeometry args={[0.02, 0.04, 0.56, 6]} />
            <meshStandardMaterial color={ironColor} metalness={0.82} roughness={0.28} />
          </mesh>
        </group>
      )}

      {/* ==================================================================== */}
      {/* 9. CORBELED VICTORIAN BRICK CHIMNEY, CLAY POTS & CREEPING IVY VINES  */}
      {/* ==================================================================== */}
      <group position={[-1.32, 0, -1.28]}>
        {/* Full brick chimney stack rising cleanly through mansard (clear of BOTH turrets & gables!) */}
        <mesh position={[0, 3.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 6.12, 0.64]} />
          <meshStandardMaterial map={brickTex} roughness={0.9} />
        </mesh>
        {/* Stepped Victorian brick corbelled crown */}
        <mesh position={[0, 5.96, 0]} castShadow>
          <boxGeometry args={[0.74, 0.14, 0.74]} />
          <meshStandardMaterial map={brickTex} roughness={0.88} />
        </mesh>
        <mesh position={[0, 6.12, 0]} castShadow>
          <boxGeometry args={[0.84, 0.16, 0.84]} />
          <meshStandardMaterial color="#4b353c" roughness={0.86} />
        </mesh>
        {/* Twin Victorian Terracotta Clay Chimney Pots */}
        {[-0.16, 0.16].map((cx, ci) => (
          <mesh key={`cpot-${ci}`} position={[cx, 6.32, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.105, 0.28, 8]} />
            <meshStandardMaterial color="#7c3e2e" roughness={0.84} />
          </mesh>
        ))}
      </group>

      {/* Authentic Volumetric-Style GLSL FBM Chimney Smoke Plume (3 crossed curling ribbons rising from clay pots!) */}
      <group position={[-1.32, 6.4, -1.28]} raycast={() => null}>
        {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ang, si) => (
          <mesh
            key={`smk-plume-${si}`}
            position={[si === 1 ? 0.14 : -0.1, 1.55, 0]}
            rotation={[0, ang, 0]}
            material={smokeMat}
            raycast={() => null}
          >
            <planeGeometry args={[0.92, 3.1, 1, 18]} />
          </mesh>
        ))}
      </group>

      {/* Gnarled Dead Creeping Ivy Vines clinging to the right-front & rear-left corners */}
      <group position={[2.02, 0.05, 1.72]}>
        <mesh geometry={assets.ivyVineGeom} castShadow>
          <meshStandardMaterial map={assets.foliageBladeTex} color="#2e4a38" roughness={0.9} />
        </mesh>
        <mesh
          geometry={assets.ivyVineGeom}
          position={[-0.14, 0.25, 0.01]}
          scale={[0.75, 0.8, 0.75]}
        >
          <meshStandardMaterial map={assets.foliageBladeTex} color="#22382a" roughness={0.9} />
        </mesh>
      </group>

      {/* Sturdy Roof Home Upgrade Arcane Crown Finial */}
      {upgrades.sturdy_roof >= 1 && (
        <group position={[0, 6.62, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.32 + upgrades.sturdy_roof * 0.06, 0]} />
            <meshStandardMaterial
              map={assets.brassTex}
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={2.1}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52, 0.05, 6, 16]} />
            <meshStandardMaterial
              map={assets.brassTex}
              emissive="#f59e0b"
              emissiveIntensity={1.5}
            />
          </mesh>
        </group>
      )}

      {/* ROUND 100 LEGENDARY RELIC: THE ASTRAL CENTURY CROWN (Permanent 3D Sanctuary Halo & Starlight Beam!) */}
      {centuryCrown && (
        <group ref={centuryHaloRef} position={[0, 7.42, 0]} raycast={() => null}>
          {/* Radiant Central Starlight Sovereign Gem */}
          <mesh>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fbbf24"
              emissiveIntensity={2.5}
              metalness={0.4}
              roughness={0.18}
            />
          </mesh>
          {/* Twin Tilted Gilded Astrolabe Rings */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.18, 0.055, 8, 28]} />
            <meshStandardMaterial
              map={assets.brassTex}
              color="#fef08a"
              emissive="#d97706"
              emissiveIntensity={1.45}
              metalness={0.88}
              roughness={0.2}
            />
          </mesh>
          <mesh rotation={[0.62, 0.4, 0]}>
            <torusGeometry args={[0.88, 0.04, 8, 24]} />
            <meshStandardMaterial
              color="#a7f3d0"
              emissive="#34d399"
              emissiveIntensity={1.85}
              metalness={0.6}
              roughness={0.22}
            />
          </mesh>
          {/* 8 Crown Spire Rays Ringing the Outer Astral Halo */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((ci) => {
            const a = (ci * Math.PI) / 4
            return (
              <mesh
                key={`cr-${ci}`}
                position={[Math.cos(a) * 1.38, 0, Math.sin(a) * 1.38]}
                rotation={[0, -a, -Math.PI / 2]}
              >
                <coneGeometry args={[0.075, 0.34, 4]} />
                <meshStandardMaterial color="#fef9c3" emissive="#f59e0b" emissiveIntensity={2.1} />
              </mesh>
            )
          })}
          {/* Soft Celestial Pillar of Golden Starlight ascending from the Crown */}
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.45, 0.14, 4.2, 12, 1, true]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.13}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Ribbed Glowing Textured Jack-o'-Lanterns perched cleanly atop the stone stair cheek-walls */}
      {[-0.94, 0.94].map((px, i) => (
        <group key={`pmk-${i}`} position={[px, 0.64, 3.04]} scale={0.86}>
          <mesh geometry={assets.pumpkinGeom} castShadow>
            <meshStandardMaterial
              map={assets.pumpkinTex}
              bumpMap={assets.pumpkinBump}
              bumpScale={0.05}
              emissive="#ea580c"
              emissiveIntensity={0.85}
              roughness={0.6}
            />
          </mesh>
          <mesh geometry={assets.pumpkinStemGeom}>
            <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
          </mesh>
          <mesh position={[-0.08, 0.04, 0.26]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0.08, 0.04, 0.26]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0, -0.06, 0.26]}>
            <boxGeometry args={[0.16, 0.05, 0.04]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      ))}

      {/* Wall-Mounted Rectangular Victorian Iron & Amber-Glass Porch Sconces flanking veranda columns */}
      {[-0.74, 0.74].map((lx, idx) => (
        <group key={`lan-${idx}`} position={[lx, 1.72, 2.78]}>
          {/* Forged iron mounting bracket arm */}
          <mesh position={[0, 0.06, -0.07]}>
            <boxGeometry args={[0.05, 0.05, 0.14]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={ironColor}
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          {/* Rectangular iron sconce frame + warm glass pane + stepped cap */}
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.16, 0.24, 0.16]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.65 + upgrades.porch_lamps * 0.4}
              roughness={0.28}
            />
          </mesh>
          {[
            [-0.085, 0, -0.065],
            [0.085, 0, -0.065],
            [-0.085, 0, 0.105],
            [0.085, 0, 0.105],
          ].map((cp, ci) => (
            <mesh key={`psb-${ci}`} position={cp as [number, number, number]}>
              <boxGeometry args={[0.024, 0.26, 0.024]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color={ironColor}
                metalness={0.82}
                roughness={0.3}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.17, 0.02]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.16, 0.12, 4]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={ironColor}
              metalness={0.82}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, -0.15, 0.02]}>
            <boxGeometry args={[0.18, 0.04, 0.18]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color={ironColor}
              metalness={0.82}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}
      {upgrades.porch_lamps >= 1 && (
        <group position={[0, 0, 3.16]}>
          {[-1.65, 1.65].map((lx, idx) => (
            <group key={`pl-${idx}`} position={[lx, 0, 0]}>
              <mesh position={[0, 0.16, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.18, 0.32, 8]} />
                <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
              </mesh>
              <mesh position={[0, 1.05, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.08, 1.72, 10]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color={ironColor}
                  metalness={0.76}
                  roughness={0.34}
                />
              </mesh>
              {/* Frosted Spherical Victorian Globe Gaslight inside Brass Ring */}
              <mesh position={[0, 2.02, 0]}>
                <sphereGeometry args={[0.18, 14, 12]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#fb923c"
                  emissiveIntensity={1.9}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.19, 0.02, 6, 16]} />
                <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
              </mesh>
              <mesh position={[0, 2.21, 0]}>
                <coneGeometry args={[0.09, 0.14, 8]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color={ironColor}
                  metalness={0.8}
                  roughness={0.3}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      <pointLight
        ref={porchLightRef}
        position={[0, 2.5, 3.25]}
        color="#ffb84d"
        intensity={18}
        distance={16}
        decay={1.8}
        castShadow={false}
      />
    </group>
  )
}

/**
 * High-Detail Sculpted Victorian Haunted Trees (3 Distinct Archetypes, ~1,400–1,900 tris each!):
 * - Deeply buttressed mossy bark trunks with bump-mapped fissures (`barkTex` + `barkBump`)
 * - Custom GLSL painted-texture moonlit Fresnel rim-lit foliage (`pineNeedleTex` & `leafClusterTex`)
 * - 1. 'pine': 4 staggered asymmetrical 9-bough Gothic Spruce tiers + lower deadwood snag stubs + root fungus
 * - 2. 'gnarled': Curved tapered TubeGeometry oak limbs & twigs + 6 layered canopy boughs + hollow knot + hanging moss
 * - 3. 'willow': Sweeping arched Weeping Graveyard Willow boughs + draped mossy curtains + crown canopy + brass lantern
 */
const HauntedTree = React.memo(function HauntedTree({
  x,
  y = 0,
  z,
  scale,
  rotY,
  lean,
  kind,
  pineMat,
  leafMat,
  castTreeShadows = true,
  animateSway = true,
}: {
  x: number
  y?: number
  z: number
  scale: number
  rotY: number
  lean: number
  kind: 'pine' | 'gnarled' | 'willow'
  pineMat: THREE.ShaderMaterial
  leafMat: THREE.ShaderMaterial
  castTreeShadows?: boolean
  animateSway?: boolean
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const swayRef = useRef<THREE.Group>(null)
  const mossSwayRef = useRef<THREE.Group>(null)
  const phase = (x * 0.37 + z * 0.51) % (Math.PI * 2)

  useFrame(({ clock }) => {
    if (!animateSway) return
    const t = clock.getElapsedTime()
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(t * 1.12 + phase) * 0.022
    }
    if (mossSwayRef.current) {
      mossSwayRef.current.rotation.z = Math.sin(t * 1.65 + phase) * 0.065
      mossSwayRef.current.rotation.x = Math.cos(t * 1.25 + phase * 1.3) * 0.04
    }
  })

  return (
    <group ref={swayRef} position={[x, y, z]} rotation={[lean, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 18]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      {/* Deeply Flared Mossy Buttress Bark Trunk (seated -0.05 into hillside so roots never hover on slopes!) */}
      <mesh
        geometry={assets.treeTrunkGeom}
        position={[0, -0.05, 0]}
        castShadow={castTreeShadows}
        receiveShadow
      >
        <meshStandardMaterial
          map={assets.barkTex}
          bumpMap={assets.barkBump}
          bumpScale={0.08}
          roughness={0.92}
          metalness={0}
        />
      </mesh>
      {/* Mossy Root-Base Boulders & Woodland Bracket Fungus */}
      <mesh geometry={assets.boulderGeom} position={[0.42, 0.1, 0.28]} scale={0.28} receiveShadow>
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          roughness={0.92}
        />
      </mesh>
      <mesh
        geometry={assets.mushroomGeom}
        position={[-0.36, 0.02, 0.24]}
        rotation={[0.15, 0.5, -0.2]}
        scale={0.78}
      >
        <meshStandardMaterial map={assets.foliageBladeTex} color="#d97706" roughness={0.76} />
      </mesh>

      {kind === 'pine' ? (
        /* 1. ANCIENT GOTHIC SPRUCE: 4 Staggered 9-Bough Tiers + Deadwood Lower Snag Stubs */
        <group>
          {/* Crooked deadwood lower limb stubs emerging beneath the boughs */}
          <mesh
            geometry={assets.treeBranchTwigGeom}
            position={[0.14, 0.88, 0.04]}
            rotation={[0.2, 0.4, -0.35]}
            scale={0.72}
            castShadow
          >
            <meshStandardMaterial
              map={assets.barkTex}
              bumpMap={assets.barkBump}
              bumpScale={0.07}
              roughness={0.92}
            />
          </mesh>
          <mesh
            geometry={assets.treeBranchTwigGeom}
            position={[-0.14, 1.12, -0.06]}
            rotation={[-0.2, 2.7, 0.25]}
            scale={0.62}
            castShadow
          >
            <meshStandardMaterial
              map={assets.barkTex}
              bumpMap={assets.barkBump}
              bumpScale={0.07}
              roughness={0.92}
            />
          </mesh>
          {/* 4 Richly Layered & Asymmetrically Rotated Painted-Needle Spruce Tiers */}
          <group position={[0, 1.02, 0]}>
            <mesh
              geometry={assets.pineCrownGeom}
              position={[0, 0, 0]}
              scale={[1.26, 1.08, 1.26]}
              material={pineMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.pineCrownGeom}
              position={[0.04, 0.94, -0.03]}
              rotation={[0.04, 0.68, -0.03]}
              scale={[1.02, 0.98, 1.02]}
              material={pineMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.pineCrownGeom}
              position={[-0.03, 1.82, 0.02]}
              rotation={[-0.03, 1.42, 0.04]}
              scale={[0.76, 0.92, 0.76]}
              material={pineMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.pineCrownGeom}
              position={[0.02, 2.58, 0]}
              rotation={[0.02, 2.18, -0.02]}
              scale={[0.48, 0.85, 0.48]}
              material={pineMat}
              castShadow={castTreeShadows}
            />
          </group>
        </group>
      ) : kind === 'willow' ? (
        /* 2. SOUTHERN GOTHIC WEEPING WILLOW: Sweeping Arched Boughs + Soft Cascading Spanish Moss Curtains! */
        <group position={[0, 2.18, 0]}>
          {/* 5 Sweeping Curved Willow Limbs Radiating Outward */}
          {[0, 1, 2, 3, 4].map((wi) => {
            const ang = (wi * Math.PI * 2) / 5 + 0.25
            return (
              <group key={`wb-${wi}`} rotation={[0, ang, 0]}>
                <mesh
                  geometry={assets.treeBranchTwigGeom}
                  position={[0, 0.02, 0]}
                  rotation={[0.1, 0, -0.18]}
                  scale={[1.15, 0.85, 1.15]}
                  castShadow={castTreeShadows}
                >
                  <meshStandardMaterial
                    map={assets.barkTex}
                    bumpMap={assets.barkBump}
                    bumpScale={0.07}
                    roughness={0.92}
                  />
                </mesh>
                {/* Layered painted leaf boughs crowning each limb */}
                <mesh
                  geometry={assets.foliageClusterGeom}
                  position={[0.74, 0.32, 0.06]}
                  scale={[0.88, 0.66, 0.82]}
                  material={leafMat}
                  castShadow={castTreeShadows}
                />
              </group>
            )
          })}
          {/* Lush Central Willow Crown Canopy */}
          <mesh
            geometry={assets.foliageClusterGeom}
            position={[0, 0.66, 0]}
            scale={[1.42, 0.98, 1.42]}
            material={leafMat}
            castShadow={castTreeShadows}
          />
          <mesh
            geometry={assets.foliageClusterGeom}
            position={[0.2, 1.12, -0.12]}
            scale={[0.92, 0.72, 0.92]}
            material={leafMat}
            castShadow={castTreeShadows}
          />

          {/* Soft Feathery Silvery-Sage Spanish Moss Drapes swaying gently from the weeping canopy! */}
          <group ref={mossSwayRef}>
            {[0, 1, 2, 3, 4].map((wi) => {
              const ang = (wi * Math.PI * 2) / 5 + 0.25
              const ca = Math.cos(ang)
              const sa = Math.sin(ang)
              return (
                <React.Fragment key={`wsm-${wi}`}>
                  <mesh
                    geometry={assets.spanishMossGeom}
                    position={[ca * 0.96, 0.22, sa * 0.96]}
                    rotation={[0, ang + 0.4, 0]}
                    scale={[1.05, 1.25 + (wi % 2) * 0.22, 1.05]}
                  >
                    <meshStandardMaterial
                      map={assets.spanishMossTex}
                      color="#c8dbd0"
                      alphaTest={0.34}
                      side={THREE.DoubleSide}
                      roughness={0.95}
                      metalness={0}
                    />
                  </mesh>
                  <mesh
                    geometry={assets.spanishMossGeom}
                    position={[ca * 0.62 - sa * 0.28, 0.32, sa * 0.62 + ca * 0.28]}
                    rotation={[0, ang + 1.6, 0]}
                    scale={[0.86, 1.02 + ((wi + 1) % 2) * 0.2, 0.86]}
                  >
                    <meshStandardMaterial
                      map={assets.spanishMossTex}
                      color="#aebfb5"
                      alphaTest={0.34}
                      side={THREE.DoubleSide}
                      roughness={0.95}
                      metalness={0}
                    />
                  </mesh>
                </React.Fragment>
              )
            })}
          </group>
        </group>
      ) : (
        /* 3. GNARLED VICTORIAN HAUNTED OAK: Curved Tapered Boughs, 6-Cluster Crown & Feathery Spanish Moss! */
        <group>
          {/* Dark hollowed-out owl knothole in upper trunk */}
          <mesh position={[0, 1.56, 0.21]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.08, 10]} />
            <meshStandardMaterial color="#0b080c" roughness={0.96} />
          </mesh>
          <mesh position={[0, 1.56, 0.22]}>
            <torusGeometry args={[0.11, 0.032, 6, 12]} />
            <meshStandardMaterial map={assets.barkTex} roughness={0.92} />
          </mesh>

          <group position={[0, 2.12, 0]}>
            {/* 4 Sweeping Tapered Curved TubeGeometry Main Limbs + Crooked Secondary Twigs */}
            <mesh geometry={assets.treeBranchLGeom} castShadow={castTreeShadows}>
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>
            <mesh geometry={assets.treeBranchRGeom} castShadow={castTreeShadows}>
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>
            <mesh geometry={assets.treeBranchBackGeom} castShadow={castTreeShadows}>
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>
            <mesh
              geometry={assets.treeBranchTwigGeom}
              position={[-0.68, 0.5, 0.18]}
              rotation={[0.1, 2.2, 0.1]}
              castShadow={castTreeShadows}
            >
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>
            <mesh
              geometry={assets.treeBranchTwigGeom}
              position={[0.65, 0.42, 0.08]}
              rotation={[-0.1, -0.35, -0.15]}
              castShadow={castTreeShadows}
            >
              <meshStandardMaterial
                map={assets.barkTex}
                bumpMap={assets.barkBump}
                bumpScale={0.07}
                roughness={0.92}
              />
            </mesh>

            {/* 6 Overlapping Multi-Tiered Painted-Leaf Oak Canopy Clusters (Rich Organic Silhouette!) */}
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[0.04, 1.18, -0.08]}
              scale={[1.38, 1.1, 1.32]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[-1.12, 0.96, 0.14]}
              scale={[1.08, 0.88, 1.02]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[1.14, 0.82, 0.22]}
              scale={[1.02, 0.84, 0.98]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[-0.24, 1.24, -0.96]}
              scale={[0.98, 0.86, 0.94]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[0.42, 1.04, 0.62]}
              scale={[0.88, 0.78, 0.88]}
              material={leafMat}
              castShadow={castTreeShadows}
            />
            <mesh
              geometry={assets.foliageClusterGeom}
              position={[-0.36, 1.56, -0.18]}
              scale={[0.82, 0.76, 0.82]}
              material={leafMat}
              castShadow={castTreeShadows}
            />

            {/* Feathery Silvery-Sage Spanish Moss Festoons hanging naturally from oak boughs (zero rigid vines!) */}
            <group ref={mossSwayRef}>
              {[
                {
                  pos: [-1.06, 0.66, 0.18] as [number, number, number],
                  s: [0.95, 1.05, 0.95] as [number, number, number],
                  r: 0.4,
                },
                {
                  pos: [1.04, 0.56, 0.22] as [number, number, number],
                  s: [0.9, 1.12, 0.9] as [number, number, number],
                  r: 1.9,
                },
                {
                  pos: [-0.24, 0.86, -0.88] as [number, number, number],
                  s: [0.88, 0.96, 0.88] as [number, number, number],
                  r: 3.1,
                },
                {
                  pos: [0.46, 0.68, 0.56] as [number, number, number],
                  s: [0.8, 0.88, 0.8] as [number, number, number],
                  r: 4.5,
                },
                {
                  pos: [-0.62, 0.54, 0.28] as [number, number, number],
                  s: [0.74, 0.84, 0.74] as [number, number, number],
                  r: 2.3,
                },
              ].map((mp, mi) => (
                <mesh
                  key={`sm-${mi}`}
                  geometry={assets.spanishMossGeom}
                  position={mp.pos}
                  rotation={[0, mp.r, 0]}
                  scale={mp.s}
                >
                  <meshStandardMaterial
                    map={assets.spanishMossTex}
                    color={mi % 2 === 0 ? '#c4d8cc' : '#a9bdb2'}
                    alphaTest={0.34}
                    side={THREE.DoubleSide}
                    roughness={0.95}
                    metalness={0}
                  />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      )}
    </group>
  )
})

/**
 * Detailed Victorian Gothic Family Mausoleum (~1,050 tris):
 * - Stepped ashlar foundation & front stone steps
 * - Fluted classical columns with plinths & capitals + carved stone frieze
 * - Extruded pitched Gothic pediment roof with slate eaves, ridge iron cresting, corner pinnacles & mourning urn
 * - Glowing rose tympanum window, pointed lancet doorway arch, spearhead barred iron gate, twin torch sconces & ivy!
 */
function SculptedCrypt({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]} scale={0.86}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 20]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      {/* Stepped Rusticated Stone Plinth & Front Entrance Steps */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.92, 0.2, 2.02]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 0.26, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.14, 1.76]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.18, 0.94]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.14, 0.34]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.86} />
      </mesh>

      {/* Main Carved Ashlar Crypt Chamber + Corner Quoined Buttresses */}
      <mesh position={[0, 1.0, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.46, 1.36, 1.44]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.82}
        />
      </mesh>
      {/* 4 Fluted Gothic Portico Columns with Pedestal Bases & Molded Capitals (cleanly clear of doorway hood!) */}
      {[-0.68, -0.43, 0.43, 0.68].map((cx, i) => (
        <group key={`cc-${i}`} position={[cx, 0.32, 0.76]}>
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.2, 0.2, 0.2]} />
            <meshStandardMaterial map={assets.stoneTex} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.088, 1.12, 12]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.76} />
          </mesh>
          <mesh position={[0, 1.32, 0]}>
            <boxGeometry args={[0.22, 0.1, 0.22]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.72} />
          </mesh>
        </group>
      ))}

      {/* Heavy Overhanging Carved Stone Architrave & Cornice */}
      <mesh position={[0, 1.72, 0.02]} castShadow>
        <boxGeometry args={[1.82, 0.16, 1.84]} />
        <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.78} />
      </mesh>

      {/* Sculpted Pitched Gothic Pediment Gable + Slate Roof Slopes + Iron Ridge Cresting */}
      <mesh geometry={assets.cryptPedimentGeom} position={[0, 1.79, 0.02]} castShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.82}
        />
      </mesh>
      <mesh position={[-0.47, 2.16, 0.02]} rotation={[0, 0, 0.69]} castShadow>
        <boxGeometry args={[1.22, 0.09, 1.92]} />
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          roughness={0.76}
        />
      </mesh>
      <mesh position={[0.47, 2.16, 0.02]} rotation={[0, 0, -0.69]} castShadow>
        <boxGeometry args={[1.22, 0.09, 1.92]} />
        <meshStandardMaterial
          map={assets.slateRoofTex}
          bumpMap={assets.slateRoofBump}
          bumpScale={0.04}
          roughness={0.76}
        />
      </mesh>
      {/* Wrought-Iron Roof Ridge Cresting + 4 Corner Stone Gothic Pinnacles */}
      <mesh position={[0, 2.54, 0.02]}>
        <boxGeometry args={[0.06, 0.08, 1.88]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.76}
          roughness={0.35}
        />
      </mesh>
      {[
        [-0.84, 1.82, 0.86],
        [0.84, 1.82, 0.86],
        [-0.84, 1.82, -0.82],
        [0.84, 1.82, -0.82],
      ].map((pp, pi) => (
        <group key={`cpin-${pi}`} position={pp as [number, number, number]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.16, 0.28, 0.16]} />
            <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <coneGeometry args={[0.1, 0.24, 4]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.76} />
          </mesh>
        </group>
      ))}
      {/* Glowing Stained-Glass Rose Tympanum Medallion facing cleanly forward inside iron frame! */}
      <mesh position={[0, 2.08, 0.86]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 12]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#7c3aed" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 2.08, 0.89]}>
        <torusGeometry args={[0.16, 0.025, 6, 12]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.78}
          roughness={0.34}
        />
      </mesh>
      {/* Lathe-turned classical stone mourning urn crowning front apex */}
      <mesh geometry={assets.urnGeom} position={[0, 2.52, 0.72]} scale={0.82} castShadow>
        <meshStandardMaterial map={assets.plasterTrimTex} color="#aeb8c7" roughness={0.68} />
      </mesh>

      {/* Recessed Pointed-Arch Crypt Entry + Wrought-Iron Spearhead Gate + Eerie Inner Glow */}
      <mesh position={[0, 0.84, 0.64]}>
        <boxGeometry args={[0.56, 1.0, 0.06]} />
        <meshStandardMaterial color="#1e1b4b" emissive="#6d28d9" emissiveIntensity={1.35} />
      </mesh>
      <mesh
        geometry={assets.gothicWindowHoodGeom}
        position={[0, 1.32, 0.68]}
        scale={[1.1, 0.78, 1.1]}
        castShadow
      >
        <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.72} />
      </mesh>
      {/* Wrought-iron barred crypt gate with cross-bar & spearhead tips */}
      <mesh position={[0, 0.82, 0.69]}>
        <boxGeometry args={[0.56, 0.045, 0.035]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#232438"
          metalness={0.8}
          roughness={0.32}
        />
      </mesh>
      {[-0.18, -0.06, 0.06, 0.18].map((bx, i) => (
        <group key={`cb-${i}`} position={[bx, 0.84, 0.69]}>
          <mesh>
            <cylinderGeometry args={[0.017, 0.017, 0.96, 6]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <coneGeometry args={[0.034, 0.09, 4]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
        </group>
      ))}

      {/* Twin Forged-Iron Standing Vigil Braziers with Sculpted Violet Flames */}
      {[-0.5, 0.5].map((vx, i) => (
        <group key={`vb-${i}`} position={[vx, 0.22, 0.94]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.055, 0.36, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh geometry={assets.cauldronGeom} position={[0, 0.32, 0]} scale={0.24}>
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#232438"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh geometry={assets.flameGeom} position={[0, 0.44, 0]} scale={0.52}>
            <meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      {/* Creeping gnarled ivy climbing the left stone crypt wall */}
      <mesh
        geometry={assets.ivyVineGeom}
        position={[-0.74, 0.24, 0.38]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={[0.6, 0.42, 0.6]}
      >
        <meshStandardMaterial map={assets.foliageBladeTex} color="#2c4a38" roughness={0.9} />
      </mesh>
    </group>
  )
}

/** Curated Tile-Synced Estate Scenery + Biome Woodland Border + Multi-Shape Water Moats & Bridges! */
export const YardScenery = React.memo(function YardScenery({
  mapDef,
  tileLayout,
  luckyBellsLevel,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  luckyBellsLevel: number
}) {
  const palette = BIOME_PALETTES[mapDef.biome]
  const assets = useMemo(() => getSharedModelAssets(), [])

  // Shared Textured GLSL Moonlit Rim-Lit Foliage Shader Materials (Pine Needle + Broadleaf Oak/Hedge!)
  const { pineMats, leafMats } = useMemo(
    () => ({
      pineMats: palette.treePalette.map((hex) =>
        createVictorianFoliageShaderMaterial(
          hex,
          palette.moonHalo,
          palette.fogColor,
          44,
          96,
          assets.pineNeedleTex,
        ),
      ),
      leafMats: palette.treePalette.map((hex) =>
        createVictorianFoliageShaderMaterial(
          hex,
          palette.moonHalo,
          palette.fogColor,
          44,
          96,
          assets.leafClusterTex,
        ),
      ),
    }),
    [
      palette.treePalette,
      palette.moonHalo,
      palette.fogColor,
      assets.pineNeedleTex,
      assets.leafClusterTex,
    ],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < pineMats.length; i++) {
      pineMats[i].uniforms.uTime.value = t
      leafMats[i].uniforms.uTime.value = t
    }
  })

  const outerTrees = useMemo(() => {
    const rng = createSeededRandom(mapDef.seed * 31 + 17)
    const list: {
      x: number
      z: number
      scale: number
      rotY: number
      lean: number
      kind: 'pine' | 'gnarled' | 'willow'
      tintIdx: number
    }[] = []

    let tries = 0
    while (list.length < 48 && tries < 900) {
      tries++
      const angle = rng() * Math.PI * 2
      const rad = 15.6 + rng() * 14.0
      const x = Math.cos(angle) * rad * 1.42
      const z = Math.sin(angle) * rad * 0.96
      // Full canopy margin outside estate fences so zero outer branches clip through fences or curbs!
      if (Math.abs(x) < 20.4 && Math.abs(z) < 14.2) continue
      // Strict exclusion against every outer storybook landmark (Coach, Well, Shed, Arch, Gazebo, Scarecrow, Signpost, Benches)
      if (OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(x - ex.x, z - ex.z) < ex.r + 1.85)) {
        continue
      }
      if (list.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)) continue
      const kRoll = rng()
      list.push({
        x,
        z,
        scale: 0.92 + rng() * 0.62,
        rotY: rng() * Math.PI * 2,
        lean: (rng() - 0.5) * 0.1,
        kind: kRoll < 0.48 ? 'pine' : kRoll < 0.8 ? 'gnarled' : 'willow',
        tintIdx: Math.floor(rng() * palette.treePalette.length),
      })
    }
    return list
  }, [mapDef.seed, palette.treePalette.length])

  return (
    <group>
      {/* Animated GLSL Moonlit Water Moats, Canals & Swamp Pools */}
      {mapDef.waterRects && mapDef.waterRects.length > 0 && (
        <AnimatedWaterZones waterRects={mapDef.waterRects} palette={palette} />
      )}

      {/* Detailed Arched Victorian Timber-and-Stone Water Bridges with Multi-Step Stone Approaches! */}
      {tileLayout.bridges.map((br, idx) => (
        <group key={`brg-${idx}`} position={[br.x, 0, br.z]} rotation={[0, br.rotY, 0]}>
          {/* Twin Cut-Stone Riverbank Abutments + Strictly Non-Overlapping Stepped Stone Approach Treads (zero Z-fighting!) */}
          {[-1, 1].map((side, ai) => (
            <group key={`ba-${ai}`}>
              <mesh position={[side * 1.18, 0.19, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.24, 0.19, 2.04]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.05}
                  roughness={0.86}
                />
              </mesh>
              <mesh position={[side * 1.39, 0.155, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.175, 0.125, 1.98]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.04}
                  roughness={0.86}
                />
              </mesh>
              <mesh position={[side * 1.56, 0.125, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.16, 0.065, 1.92]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.04}
                  roughness={0.86}
                />
              </mesh>
            </group>
          ))}
          {/* Twin Sculpted Arched Timber Bridge Truss Ribs supporting cambered planks cleanly from underneath! */}
          {[-0.82, 0.82].map((rz, ri) => (
            <mesh
              key={`bar-${ri}`}
              geometry={assets.bridgeArchRibGeom}
              position={[0, 0.02, rz]}
              scale={[1, 0.64, 1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial map={assets.woodTex} color="#5b3a22" roughness={0.84} />
            </mesh>
          ))}
          {/* Gently Cambered Heavy Planked Bridge Deck + Forged Iron Strap Bands */}
          {[-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96].map((px, pi) => {
            const camber = (1 - (px / 1.15) * (px / 1.15)) * 0.14
            return (
              <mesh
                key={`plk-${pi}`}
                position={[px, 0.24 + camber, 0]}
                rotation={[0, 0, -px * 0.16]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[0.28, 0.08, 1.92]} />
                <meshStandardMaterial
                  map={assets.woodTex}
                  bumpMap={assets.woodBump}
                  bumpScale={0.05}
                  roughness={0.82}
                />
              </mesh>
            )
          })}
          {/* Ornate Victorian Wrought-Iron Lattice Balustrades, Stone Newel Posts & Brass Bridge Lanterns */}
          {[-0.94, 0.94].map((rz, ri) => (
            <group key={`brl-${ri}`} position={[0, 0, rz]}>
              {/* Molded Top & Lower Timber/Iron Handrails */}
              <mesh position={[0, 0.78, 0]} castShadow>
                <boxGeometry args={[2.56, 0.08, 0.1]} />
                <meshStandardMaterial map={assets.woodTex} color="#5c3923" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.42, 0]}>
                <boxGeometry args={[2.46, 0.045, 0.05]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              {/* Wrought-iron vertical balusters & diagonal X-lattice braces */}
              {[-0.78, -0.4, 0, 0.4, 0.78].map((bx, bi) => (
                <mesh key={`bpk-${bi}`} position={[bx, 0.56, 0]}>
                  <cylinderGeometry args={[0.018, 0.02, 0.44, 6]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#262538"
                    metalness={0.76}
                    roughness={0.34}
                  />
                </mesh>
              ))}
              {[-0.58, 0.58].map((dx, di) => (
                <React.Fragment key={`bx-${di}`}>
                  <mesh position={[dx, 0.58, 0]} rotation={[0, 0, 0.65]}>
                    <boxGeometry args={[0.42, 0.026, 0.026]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#262538"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                  <mesh position={[dx, 0.58, 0]} rotation={[0, 0, -0.65]}>
                    <boxGeometry args={[0.42, 0.026, 0.026]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#262538"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                </React.Fragment>
              ))}
              {/* Carved Stone & Timber End Newel Posts crowned with Victorian Brass Lanterns */}
              {[-1.18, 0, 1.18].map((px, pi) => (
                <group key={`bp-${pi}`} position={[px, 0.5, 0]}>
                  <mesh castShadow>
                    <boxGeometry
                      args={[
                        pi === 1 ? 0.15 : 0.22,
                        pi === 1 ? 0.66 : 0.78,
                        pi === 1 ? 0.15 : 0.22,
                      ]}
                    />
                    <meshStandardMaterial
                      map={pi === 1 ? assets.woodTex : assets.stoneTex}
                      color={pi === 1 ? '#5e3920' : '#94a3b8'}
                      roughness={0.84}
                    />
                  </mesh>
                  {pi !== 1 && (
                    <>
                      {/* Carved Classical Stone Sphere Finial capping bridge newels cleanly (zero light spam!) */}
                      <mesh position={[0, 0.42, 0]}>
                        <boxGeometry args={[0.26, 0.06, 0.26]} />
                        <meshStandardMaterial
                          map={assets.plasterTrimTex}
                          color="#cbd5e1"
                          roughness={0.74}
                        />
                      </mesh>
                      <mesh position={[0, 0.54, 0]} castShadow>
                        <sphereGeometry args={[0.11, 10, 8]} />
                        <meshStandardMaterial
                          map={assets.stoneTex}
                          color="#9aa6ba"
                          roughness={0.82}
                        />
                      </mesh>
                    </>
                  )}
                </group>
              ))}
            </group>
          ))}
        </group>
      ))}

      {/* Curated Interior Landmarks & Sculpted Estate Props */}
      {tileLayout.props.map((p, idx) => {
        if (p.kind === 'fountain') {
          return <AnimatedFountain key={`prop-${idx}`} x={p.x} z={p.z} />
        }

        if (p.kind === 'crypt') {
          return <SculptedCrypt key={`prop-${idx}`} x={p.x} z={p.z} rotY={p.rotY} />
        }

        if (p.kind === 'hedge') {
          return (
            <group
              key={`prop-${idx}`}
              position={[p.x, 0, p.z]}
              rotation={[0, p.rotY, 0]}
              scale={0.86}
            >
              <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.76, 0.24, 1.44]} />
                <meshStandardMaterial
                  map={assets.stoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.05}
                  roughness={0.88}
                  metalness={0}
                />
              </mesh>
              {/* Sculpted organic manicured estate hedge foliage using painted-leaf GLSL shader! */}
              <mesh
                geometry={assets.foliageClusterGeom}
                position={[-0.36, 0.64, 0]}
                scale={[0.94, 0.86, 0.88]}
                material={leafMats[0]}
                castShadow
                receiveShadow
              />
              <mesh
                geometry={assets.foliageClusterGeom}
                position={[0.36, 0.64, 0]}
                scale={[0.94, 0.86, 0.88]}
                material={leafMats[1 % leafMats.length]}
                castShadow
                receiveShadow
              />
              {[-0.42, 0, 0.42].map((fx, fi) => (
                <mesh
                  key={`fl-${fi}`}
                  geometry={assets.flowerBloomGeom}
                  position={[fx, 1.12, 0.1]}
                  scale={1.15}
                >
                  <meshStandardMaterial
                    map={assets.foliageBladeTex}
                    color="#e9d5ff"
                    emissive="#a855f7"
                    emissiveIntensity={1.2}
                    roughness={0.55}
                  />
                </mesh>
              ))}
            </group>
          )
        }

        if (p.kind === 'tree') {
          const tIdx = p.variant % pineMats.length
          return (
            <HauntedTree
              key={`prop-${idx}`}
              x={p.x}
              z={p.z}
              scale={0.8}
              rotY={p.rotY}
              lean={0.04}
              kind={idx % 3 === 0 ? 'willow' : p.variant === 0 ? 'pine' : 'gnarled'}
              pineMat={pineMats[tIdx]}
              leafMat={leafMats[tIdx]}
            />
          )
        }

        if (p.kind === 'grave') {
          return (
            <group key={`prop-${idx}`} position={[p.x, 0, p.z]} rotation={[0, p.rotY, 0.03]}>
              <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.15, 0.2, 0.62]} />
                <meshStandardMaterial
                  map={assets.mossStoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.04}
                  color="#768499"
                  roughness={0.9}
                />
              </mesh>
              <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.92, 0.14, 0.44]} />
                <meshStandardMaterial map={assets.stoneTex} color="#8c99ad" roughness={0.86} />
              </mesh>
              {p.variant === 1 ? (
                /* Mid-Poly Beveled Celtic Cross Monument (~440 tris) */
                <group position={[0, 0.32, 0]}>
                  <mesh geometry={assets.celticCrossGeom} castShadow receiveShadow>
                    <meshStandardMaterial
                      map={assets.mossStoneTex}
                      bumpMap={assets.stoneBump}
                      bumpScale={0.05}
                      roughness={0.86}
                      metalness={0}
                    />
                  </mesh>
                  <mesh position={[0, 0.82, 0]}>
                    <torusGeometry args={[0.25, 0.052, 10, 20]} />
                    <meshStandardMaterial
                      map={assets.stoneTex}
                      color="#94a3b8"
                      roughness={0.82}
                      metalness={0}
                    />
                  </mesh>
                </group>
              ) : (
                /* Mid-Poly Beveled Gothic Pointed Headstone (~310 tris) */
                <group position={[0, 0.32, 0]}>
                  <mesh geometry={assets.archGraveGeom} castShadow receiveShadow>
                    <meshStandardMaterial
                      map={assets.mossStoneTex}
                      bumpMap={assets.stoneBump}
                      bumpScale={0.05}
                      roughness={0.86}
                      metalness={0}
                    />
                  </mesh>
                </group>
              )}
              {/* Flickering vigil candle with aged wax texture & sculpted teardrop flame */}
              <mesh position={[0.32, 0.38, 0.22]}>
                <cylinderGeometry args={[0.045, 0.052, 0.16, 10]} />
                <meshStandardMaterial map={assets.boneTex} roughness={0.65} />
              </mesh>
              <mesh geometry={assets.flameGeom} position={[0.32, 0.46, 0.22]} scale={0.28}>
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            </group>
          )
        }

        if (p.kind === 'rock') {
          return (
            <group key={`prop-${idx}`} position={[p.x, 0, p.z]}>
              <mesh
                geometry={assets.boulderGeom}
                position={[0, 0.4, 0]}
                rotation={[0.2, p.rotY, 0.1]}
                scale={0.86}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  map={assets.mossStoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.06}
                  roughness={0.92}
                  metalness={0}
                />
              </mesh>
              <mesh
                geometry={assets.boulderGeom}
                position={[0.52, 0.2, 0.28]}
                rotation={[0.4, p.rotY + 1.1, 0.3]}
                scale={0.46}
                castShadow
              >
                <meshStandardMaterial
                  map={assets.mossStoneTex}
                  bumpMap={assets.stoneBump}
                  bumpScale={0.06}
                  roughness={0.92}
                  metalness={0}
                />
              </mesh>
            </group>
          )
        }

        // Authentic Multi-Part London Victorian Hexagonal Gaslight Streetlamp (distinct cage + dark iron cupola + warm mantle!)
        const lampAssets = assets
        const glowColor = luckyBellsLevel > 0 ? '#f3e8ff' : '#fef3c7'
        const emissiveCol = luckyBellsLevel > 0 ? '#a855f7' : '#f59e0b'
        return (
          <group key={`prop-${idx}`} position={[p.x, 0, p.z]} rotation={[0, p.rotY, 0]}>
            {/* Octagonal stepped granite plinth & cast-iron collar */}
            <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.2, 0.3, 0.36, 8]} />
              <meshStandardMaterial
                map={lampAssets.stoneTex}
                bumpMap={lampAssets.stoneBump}
                bumpScale={0.04}
                roughness={0.86}
                metalness={0}
              />
            </mesh>
            <mesh position={[0, 0.44, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.16, 0.2, 10]} />
              <meshStandardMaterial
                map={lampAssets.wroughtIronTex}
                color="#232738"
                metalness={0.72}
                roughness={0.36}
              />
            </mesh>
            {/* Tapered fluted cast-iron column + lamplighter ladder-rest crossbar */}
            <mesh position={[0, 1.38, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.088, 1.88, 12]} />
              <meshStandardMaterial
                map={lampAssets.wroughtIronTex}
                color="#232738"
                metalness={0.72}
                roughness={0.36}
              />
            </mesh>
            <mesh position={[0, 2.12, 0]}>
              <boxGeometry args={[0.5, 0.045, 0.045]} />
              <meshStandardMaterial
                map={lampAssets.wroughtIronTex}
                color="#232738"
                metalness={0.74}
                roughness={0.34}
              />
            </mesh>
            {[-0.25, 0.25].map((kx, ki) => (
              <mesh key={`lkb-${ki}`} position={[kx, 2.12, 0]}>
                <sphereGeometry args={[0.04, 8, 8]} />
                <meshStandardMaterial map={lampAssets.brassTex} metalness={0.82} roughness={0.28} />
              </mesh>
            ))}
            {/* Iron Cradle Base + 6-Ribbed Hexagonal Wrought-Iron Lantern Cage + Recessed Warm Gas Mantle */}
            <group position={[0, 2.34, 0]}>
              <mesh position={[0, 0, 0]}>
                <cylinderGeometry args={[0.17, 0.08, 0.1, 6]} />
                <meshStandardMaterial
                  map={lampAssets.wroughtIronTex}
                  color="#1e2230"
                  metalness={0.78}
                  roughness={0.32}
                />
              </mesh>
              {/* Recessed glowing gas mantle core inside translucent amber glass */}
              <mesh position={[0, 0.24, 0]}>
                <cylinderGeometry args={[0.16, 0.12, 0.38, 6]} />
                <meshStandardMaterial
                  color={glowColor}
                  emissive={emissiveCol}
                  emissiveIntensity={1.75 + luckyBellsLevel * 0.35}
                  roughness={0.25}
                />
              </mesh>
              {/* 6 dark wrought-iron tapered hexagonal cage corner mullions */}
              {[0, 1, 2, 3, 4, 5].map((ri) => {
                const a = (ri * Math.PI) / 3
                return (
                  <mesh
                    key={`srib-${ri}`}
                    position={[Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16]}
                    rotation={[Math.sin(a) * -0.1, 0, Math.cos(a) * 0.1]}
                  >
                    <cylinderGeometry args={[0.014, 0.014, 0.42, 6]} />
                    <meshStandardMaterial
                      map={lampAssets.wroughtIronTex}
                      color="#181b26"
                      metalness={0.82}
                      roughness={0.3}
                    />
                  </mesh>
                )
              })}
              {/* Dark tiered cast-iron hexagonal pagoda hood + needle spire finial */}
              <mesh position={[0, 0.45, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.22, 0.05, 6]} />
                <meshStandardMaterial
                  map={lampAssets.wroughtIronTex}
                  color="#1c202e"
                  metalness={0.8}
                  roughness={0.3}
                />
              </mesh>
              <mesh position={[0, 0.59, 0]} castShadow>
                <coneGeometry args={[0.23, 0.24, 6]} />
                <meshStandardMaterial
                  map={lampAssets.wroughtIronTex}
                  color="#1c202e"
                  metalness={0.8}
                  roughness={0.3}
                />
              </mesh>
              <mesh position={[0, 0.77, 0]}>
                <cylinderGeometry args={[0.012, 0.025, 0.16, 6]} />
                <meshStandardMaterial map={lampAssets.brassTex} metalness={0.84} roughness={0.26} />
              </mesh>
            </group>
            {/* Real physically attenuated lantern light casting warm natural illumination on surrounding terrain & props */}
            <pointLight
              position={[0, 2.58, 0]}
              color={luckyBellsLevel > 0 ? '#c084fc' : '#ffbe5c'}
              intensity={14 + luckyBellsLevel * 3}
              distance={9.5}
              decay={1.8}
              castShadow={false}
            />
          </group>
        )
      })}

      {/* Dense Outer Woodland Border (Seated on hills, shadow-cast & per-tree useFrame disabled for silky 60fps; foliage shader still sways!) */}
      {outerTrees.map((t, i) => {
        const tIdx = t.tintIdx % pineMats.length
        const groundY = getTerrainHeightAt(mapDef.seed, t.x, t.z)
        return (
          <HauntedTree
            key={`otr-${i}`}
            x={t.x}
            y={groundY}
            z={t.z}
            scale={t.scale}
            rotY={t.rotY}
            lean={t.lean}
            kind={t.kind}
            pineMat={pineMats[tIdx]}
            leafMat={leafMats[tIdx]}
            castTreeShadows={false}
            animateSway={false}
          />
        )
      })}

      {/* Full 4-Sided Sculpted Estate Yard Perimeter (Textured Ashlar Borders + Wrought-Iron Spearhead Fence) */}
      {[-18, -14, -10, -6, -2, 2, 6, 10, 14, 18].map((fx) => (
        <group key={`fn-${fx}`} position={[fx, 0, -11.6]}>
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.44, 1.3, 0.44]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.04}
              color="#8c98ab"
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow>
            <coneGeometry args={[0.32, 0.26, 4]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#9aa6ba" roughness={0.82} />
          </mesh>
          {fx < 18 && (
            <group position={[2.0, 0, 0]}>
              <mesh position={[0, 0.94, 0]}>
                <boxGeometry args={[3.6, 0.07, 0.07]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#282b3d"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[0, 0.3, 0]}>
                <boxGeometry args={[3.6, 0.07, 0.07]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#282b3d"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              {[-1.2, -0.6, 0, 0.6, 1.2].map((px, pi) => (
                <group key={`pk-${pi}`} position={[px, 0.66, 0]}>
                  <mesh>
                    <cylinderGeometry args={[0.03, 0.035, 1.08, 6]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#25273a"
                      metalness={0.76}
                      roughness={0.34}
                    />
                  </mesh>
                  {/* Victorian wrought-iron fleur-de-lis spearhead tip */}
                  <mesh position={[0, 0.6, 0]}>
                    <coneGeometry args={[0.06, 0.18, 4]} />
                    <meshStandardMaterial
                      map={assets.wroughtIronTex}
                      color="#25273a"
                      metalness={0.8}
                      roughness={0.3}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          )}
        </group>
      ))}

      {/* South, West & East Low Carved Mossy Stone Estate Retaining Curbs */}
      <mesh position={[0, 0.14, 11.4]} castShadow receiveShadow>
        <boxGeometry args={[36.4, 0.28, 0.36]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          color="#7e8ca0"
          roughness={0.88}
        />
      </mesh>
      <mesh position={[-18.0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.28, 23.2]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          color="#7e8ca0"
          roughness={0.88}
        />
      </mesh>
      <mesh position={[18.0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.28, 23.2]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.04}
          color="#7e8ca0"
          roughness={0.88}
        />
      </mesh>
      {/* Four Iconic Corner Ashlar Stone Estate Gate Piers crowned with Carved Stone Mourning Urns (zero redundant bulbs!) */}
      {[
        [-18.0, -11.6],
        [18.0, -11.6],
        [-18.0, 11.4],
        [18.0, 11.4],
      ].map(([cx, cz], i) => (
        <group key={`cpil-${i}`} position={[cx, 0, cz]}>
          <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 1.7, 0.72]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#8c98ab"
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 1.76, 0]} castShadow>
            <boxGeometry args={[0.88, 0.16, 0.88]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#a4b0c2" roughness={0.8} />
          </mesh>
          <mesh geometry={assets.urnGeom} position={[0, 1.84, 0]} scale={1.25} castShadow>
            <meshStandardMaterial map={assets.stoneTex} color="#9aa6ba" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Rich Handcrafted Environmental Storytelling Layer (Bats, Ravens, Flora, Water Details, Vignettes, Moonbeams) */}
      <EstateStorytellingDetails mapDef={mapDef} tileLayout={tileLayout} />

      <DriftingAtmosphere biome={mapDef.biome} />
    </group>
  )
})

/**
 * Live GLSL Moonlit Water Shader Zones (Rivers, Moats, Canals & Swamp Pools):
 * Dual-layer flowing FBM wave normals, moonlit Fresnel glints, subtle caustics & shoreline foam!
 */
function AnimatedWaterZones({
  waterRects,
  palette,
}: {
  waterRects: { c1: number; r1: number; c2: number; r2: number }[]
  palette: BiomePalette
}) {
  const waterMat = useMemo(
    () =>
      createMoonlitWaterShaderMaterial(
        palette.waterEmissive,
        palette.waterColor,
        palette.moonHalo,
        0.86,
      ),
    [palette.waterEmissive, palette.waterColor, palette.moonHalo],
  )

  useFrame(({ clock }) => {
    waterMat.uniforms.uTime.value = clock.getElapsedTime()
  })

  return (
    <group>
      {waterRects.map((rect, idx) => {
        const minC = Math.min(rect.c1, rect.c2)
        const maxC = Math.max(rect.c1, rect.c2)
        const minR = Math.min(rect.r1, rect.r2)
        const maxR = Math.max(rect.r1, rect.r2)
        const cx = (minC + maxC) * 0.5 * 2.0
        const cz = (minR + maxR) * 0.5 * 2.0
        const w = (maxC - minC + 1) * 2.0 + 0.15
        const d = (maxR - minR + 1) * 2.0 + 0.15
        return (
          <group key={`wz-${idx}`} position={[cx, 0, cz]}>
            {/* Textured mossy cut-stone riverbank apron seated cleanly below riverbed */}
            <mesh position={[0, 0.014, 0]} receiveShadow>
              <boxGeometry args={[w + 0.34, 0.028, d + 0.34]} />
              <meshStandardMaterial
                map={getSharedModelAssets().mossStoneTex}
                color={palette.curbColor}
                roughness={0.92}
                metalness={0}
              />
            </mesh>
            {/* Dark submerged stone riverbed visible through translucent GLSL water */}
            <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[w, d]} />
              <meshStandardMaterial
                map={getSharedModelAssets().mossStoneTex}
                color={palette.waterEmissive}
                roughness={0.95}
                metalness={0}
              />
            </mesh>
            {/* Subdivided live GLSL Moonlit Water surface safely clearing riverbed at all wave troughs! */}
            <mesh position={[0, 0.068, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
              <planeGeometry
                args={[w, d, Math.max(4, Math.round(w)), Math.max(4, Math.round(d))]}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/**
 * Showstopper Victorian Sculpted Two-Tier Gothic Stone Fountain (~1,150 tris + GLSL Water & Jet Shaders):
 * - Octagonal carved stone basin with 8 molded corner buttress piers & coping stones
 * - Scalloped Lathe-sculpted fluted stone bowls & fluted pedestal column
 * - 4 oxidized bronze lion/gargoyle water spouts pouring live GLSL frothy water streams
 * - Live GLSL Moonlit Water Shader in both basins + animated splashdown foam ripples!
 */
function AnimatedFountain({ x, z }: { x: number; z: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rippleARef = useRef<THREE.Mesh>(null)
  const rippleBRef = useRef<THREE.Mesh>(null)

  const { jetGeoms, basinWaterMat, jetMat } = useMemo(() => {
    const geoms: THREE.BufferGeometry[] = []
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      // Starts directly inside each bronze gargoyle spout mouth and arcs cleanly into the basin!
      const pts = [
        new THREE.Vector3(ca * 0.24, 1.66, sa * 0.24),
        new THREE.Vector3(ca * 0.44, 1.82, sa * 0.44),
        new THREE.Vector3(ca * 0.62, 1.28, sa * 0.62),
        new THREE.Vector3(ca * 0.7, 0.42, sa * 0.7),
      ]
      const curve = new THREE.CatmullRomCurve3(pts)
      geoms.push(new THREE.TubeGeometry(curve, 18, 0.028, 7, false))
    }
    return {
      jetGeoms: geoms,
      basinWaterMat: createMoonlitWaterShaderMaterial('#0b2a3b', '#1b5f7a', '#e0f2fe', 0.88),
      jetMat: createFountainJetShaderMaterial(),
    }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    basinWaterMat.uniforms.uTime.value = t
    jetMat.uniforms.uTime.value = t

    if (rippleARef.current) {
      const rp = (t * 0.72) % 1
      rippleARef.current.scale.setScalar(0.32 + rp * 0.66)
      const mat = rippleARef.current.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - rp) * 0.36
    }
    if (rippleBRef.current) {
      const rp = (t * 0.72 + 0.5) % 1
      rippleBRef.current.scale.setScalar(0.32 + rp * 0.66)
      const mat = rippleBRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - rp) * 0.36
    }
  })

  return (
    <group position={[x, 0, z]} scale={0.88}>
      {/* Ground shadow */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.38, 22]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      {/* Stepped octagonal stone apron & basin wall */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.24, 1.32, 0.12, 8]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.9} metalness={0} />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.08, 1.16, 0.26, 8]} />
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.06}
          roughness={0.86}
          metalness={0}
        />
      </mesh>
      {/* 8 Molded Stone Corner Pilaster Buttresses + Brass Rivet Bosses around Octagon Rim */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((ci) => {
        const a = (ci * Math.PI) / 4 + Math.PI / 8
        return (
          <group
            key={`fpil-${ci}`}
            position={[Math.cos(a) * 1.07, 0.26, Math.sin(a) * 1.07]}
            rotation={[0, -a, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.16, 0.36, 0.2]} />
              <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.21, 0]}>
              <boxGeometry args={[0.2, 0.06, 0.24]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color="#cbd5e1" roughness={0.74} />
            </mesh>
          </group>
        )
      })}
      {/* Molded octagonal coping rim */}
      <mesh
        position={[0, 0.4, 0]}
        rotation={[Math.PI / 2, 0, Math.PI / 8]}
        castShadow
        receiveShadow
      >
        <torusGeometry args={[0.98, 0.11, 8, 8]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.82} metalness={0} />
      </mesh>
      {/* Dark mossy stone basin floor + Live GLSL Moonlit Water Shader */}
      <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.92, 16]} />
        <meshStandardMaterial
          map={assets.mossStoneTex}
          color="#163542"
          roughness={0.94}
          metalness={0}
        />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={basinWaterMat}>
        <circleGeometry args={[0.92, 24]} />
      </mesh>
      {/* Dual staggered surface splashdown ripples safely above water wave crests */}
      <mesh ref={rippleARef} position={[0, 0.446, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.68, 0.76, 24]} />
        <meshBasicMaterial
          color="#e0f2fe"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={rippleBRef} position={[0, 0.454, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.68, 0.76, 24]} />
        <meshBasicMaterial
          color="#e0f2fe"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Turned Fluted Classical Pedestal + Scalloped Middle & Upper Stone Bowls */}
      <mesh geometry={assets.fountainPedestalGeom} position={[0, 0.34, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={assets.stoneTex}
          bumpMap={assets.stoneBump}
          bumpScale={0.05}
          roughness={0.82}
        />
      </mesh>
      <mesh
        geometry={assets.fountainBowlGeom}
        position={[0, 1.18, 0]}
        scale={[1.05, 1.0, 1.05]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={assets.stoneTex} color="#cbd5e1" roughness={0.78} />
      </mesh>
      {/* Upper bowl live GLSL water strictly fitted inside fluted bowl lip */}
      <mesh position={[0, 1.44, 0]} rotation={[-Math.PI / 2, 0, 0]} material={basinWaterMat}>
        <circleGeometry args={[0.52, 20]} />
      </mesh>
      {/* Upper stem + 4 Oxidized Verdigris-Bronze Gargoyle Water Spouts */}
      <mesh position={[0, 1.56, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 0.4, 12]} />
        <meshStandardMaterial map={assets.stoneTex} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3].map((si) => {
        const a = (si * Math.PI) / 2 + Math.PI / 4
        return (
          <group
            key={`fsp-${si}`}
            position={[Math.cos(a) * 0.16, 1.66, Math.sin(a) * 0.16]}
            rotation={[0, -a, 0]}
          >
            <mesh position={[0.06, 0, 0]} rotation={[0, 0, -Math.PI / 2 + 0.2]} castShadow>
              <coneGeometry args={[0.06, 0.18, 8]} />
              <meshStandardMaterial
                map={assets.brassTex}
                color="#4f9486"
                metalness={0.62}
                roughness={0.38}
              />
            </mesh>
            <mesh position={[0.12, -0.01, 0]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.78} roughness={0.28} />
            </mesh>
          </group>
        )
      })}
      {/* Verdigris Bronze Classical Finial Urn & Gothic Spire Crowning Top */}
      <mesh geometry={assets.urnGeom} position={[0, 1.74, 0]} scale={0.74} castShadow>
        <meshStandardMaterial
          map={assets.brassTex}
          color="#4f9486"
          metalness={0.62}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 2.15, 0]}>
        <coneGeometry args={[0.045, 0.26, 6]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.82} roughness={0.26} />
      </mesh>

      {/* 4 Live GLSL Flowing Frothy Parabolic Water Jet Streams */}
      {jetGeoms.map((geom, i) => (
        <mesh key={`jet-${i}`} geometry={geom} material={jetMat} raycast={() => null} />
      ))}
    </group>
  )
}

const WEATHER_COUNT = 58
const MIST_COUNT = 12
const _atmoDummy = new THREE.Object3D()

/**
 * Biome-Reactive Living Weather System + Soft Gaussian-Feathered Outer Perimeter Mist
 * (NO harsh solid-edge ovals over the playable yard!).
 */
function DriftingAtmosphere({ biome }: { biome: HouseMapDef['biome'] }) {
  const weatherRef = useRef<THREE.InstancedMesh>(null)
  const mistRef = useRef<THREE.InstancedMesh>(null)

  const particleColor =
    biome === 'winter'
      ? '#f0f9ff'
      : biome === 'autumn'
        ? '#fb923c'
        : biome === 'crimson'
          ? '#fb7185'
          : biome === 'marsh'
            ? '#6ee7b7'
            : biome === 'crypt'
              ? '#d8b4fe'
              : '#bae6fd'

  const mistColor =
    biome === 'crimson'
      ? '#fda4af'
      : biome === 'marsh'
        ? '#34d399'
        : biome === 'autumn'
          ? '#fdba74'
          : biome === 'crypt'
            ? '#a78bfa'
            : '#93c5fd'

  const mistMat = useMemo(() => createGroundMistShaderMaterial(mistColor), [mistColor])

  const { seeds, mists } = useMemo(() => {
    const rng = createSeededRandom(909)
    const s = Array.from({ length: WEATHER_COUNT }, () => ({
      x: (rng() - 0.5) * 36,
      y: 0.4 + rng() * 9.0,
      z: (rng() - 0.5) * 26,
      speed: 0.45 + rng() * 0.95,
      phase: rng() * Math.PI * 2,
      size: 0.72 + rng() * 0.58,
    }))
    // Keep soft feathered mist puffs strictly around the outer woodland rim!
    const m = Array.from({ length: MIST_COUNT }, (_, idx) => {
      const ang = (idx / MIST_COUNT) * Math.PI * 2
      const rad = 18.5 + rng() * 6.5
      return {
        x: Math.cos(ang) * rad * 1.25,
        z: Math.sin(ang) * rad * 0.88,
        scale: 5.5 + rng() * 4.5,
        speed: 0.14 + rng() * 0.18,
        phase: rng() * Math.PI * 2,
      }
    })
    return { seeds: s, mists: m }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mistMat.uniforms.uTime.value = t
    const wMesh = weatherRef.current
    if (wMesh) {
      const isFalling = biome === 'winter' || biome === 'autumn'
      const isRising = biome === 'crimson' || biome === 'marsh' || biome === 'crypt'
      for (let i = 0; i < WEATHER_COUNT; i++) {
        const s = seeds[i]
        let x = s.x + Math.sin(t * s.speed + s.phase) * 1.1
        let y = s.y
        let z = s.z + Math.cos(t * s.speed * 0.85 + s.phase) * 1.0

        if (isFalling) {
          const fallSpeed = biome === 'winter' ? 1.45 : 1.75
          y = 9.5 - ((s.y + t * fallSpeed * s.speed) % 9.2)
          x += Math.sin(t * 1.8 + s.phase) * (biome === 'autumn' ? 1.6 : 0.7)
          _atmoDummy.rotation.set(t * 1.6 + s.phase, t * 1.1 + s.phase, t * 2.0)
        } else if (isRising) {
          const riseSpeed = biome === 'crimson' ? 1.4 : 0.95
          y = 0.2 + ((s.y + t * riseSpeed * s.speed) % 7.5)
          _atmoDummy.rotation.set(t + s.phase, t * 0.8, 0)
        } else {
          y = 0.7 + (s.y % 4.4) + Math.sin(t * s.speed * 1.4 + s.phase) * 0.45
          _atmoDummy.rotation.set(0, 0, 0)
        }

        _atmoDummy.position.set(x, y, z)
        const pulse = s.size * (0.72 + Math.sin(t * 2.8 + s.phase) * 0.28)
        if (biome === 'autumn') {
          _atmoDummy.scale.set(pulse * 1.6, pulse * 0.35, pulse * 1.1)
        } else {
          _atmoDummy.scale.setScalar(pulse)
        }
        _atmoDummy.updateMatrix()
        wMesh.setMatrixAt(i, _atmoDummy.matrix)
      }
      wMesh.instanceMatrix.needsUpdate = true
    }

    const mMesh = mistRef.current
    if (mMesh) {
      for (let i = 0; i < MIST_COUNT; i++) {
        const m = mists[i]
        _atmoDummy.position.set(
          m.x + Math.sin(t * m.speed + m.phase) * 2.0,
          0.26 + i * 0.02,
          m.z + Math.cos(t * m.speed * 0.7 + m.phase) * 1.4,
        )
        _atmoDummy.rotation.set(-Math.PI / 2, 0, m.phase + t * 0.04)
        _atmoDummy.scale.set(m.scale, m.scale, 1)
        _atmoDummy.updateMatrix()
        mMesh.setMatrixAt(i, _atmoDummy.matrix)
      }
      mMesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh
        ref={weatherRef}
        args={[undefined, undefined, WEATHER_COUNT]}
        frustumCulled={false}
        raycast={() => null}
      >
        <octahedronGeometry args={[0.095, 0]} />
        <meshBasicMaterial color={particleColor} transparent opacity={0.84} />
      </instancedMesh>
      <instancedMesh
        ref={mistRef}
        args={[undefined, undefined, MIST_COUNT]}
        material={mistMat}
        frustumCulled={false}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
    </group>
  )
}
