import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { memo, useEffect, useMemo, useRef } from 'react'
import {
  BackSide,
  BufferAttribute,
  CanvasTexture,
  Color,
  DoubleSide,
  type InstancedMesh,
  type Mesh,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { BIOME_PALETTES, type BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { buildMoonTexture, buildSkyDomeTexture, buildTerrainTextures } from './terrainTextures.ts'

/** Atmospheric Haze Wall cylinder that blends terrain edge seamlessly into the night sky. */
const HazeWall = memo(function HazeWallImpl({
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
      const col = new Color(color)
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
    return new CanvasTexture(c)
  }, [color])

  return (
    <mesh position={[0, height * 0.32, 0]} raycast={() => null}>
      <cylinderGeometry args={[radius, radius, height, 40, 1, true]} />
      <meshBasicMaterial
        map={texture}
        transparent
        side={DoubleSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  )
})

const STAR_COUNT = 110
const _starDummy = new Object3D()

/** Luminous Biome-Matched Full Moon with craters, halo glow, and twinkling star dome. */
const MoonlitSkyBackdrop = memo(function MoonlitSkyBackdropImpl({
  palette,
}: {
  palette: BiomePalette
}) {
  const starsRef = useRef<InstancedMesh>(null)
  const haloRef = useRef<Mesh>(null)
  const lastStarUpdateRef = useRef(-1)

  const moonTex = useMemo(() => buildMoonTexture(), [])
  const skyDomeTex = useMemo(() => buildSkyDomeTexture(palette), [palette])

  const stars = useMemo(() => {
    const rng = mulberry32(733)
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
    if (lastStarUpdateRef.current >= 0 && t - lastStarUpdateRef.current < 0.065) {
      return
    }
    lastStarUpdateRef.current = t
    const mesh = starsRef.current
    if (!mesh) {
      return
    }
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

  return (
    <group>
      <mesh position={[0, 4, 0]} raycast={() => null}>
        <sphereGeometry args={[76, 24, 16]} />
        <meshBasicMaterial map={skyDomeTex} side={BackSide} fog={false} depthWrite={false} />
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

function buildTerrainGeometry(seed: number): PlaneGeometry {
  const geom = new PlaneGeometry(98, 98, 72, 72)
  const pos = geom.attributes.position
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = -pos.getY(i)
    pos.setZ(i, getTerrainHeightAt(seed, x, z))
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
  geom.setAttribute('color', new BufferAttribute(colors, 3))
  geom.computeVertexNormals()
  return geom
}

/** Undulating biome-styled yard terrain with procedural diffuse + bump texture. */
function MoonlitTerrainImpl({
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
    const geom = buildTerrainGeometry(seed)
    const textures = buildTerrainTextures(seed, biome, palette)
    return { geometry: geom, ...textures }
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
        onPointerUp={(e) => {
          if (e.delta <= 8 && onGroundClick) {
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
}

export const MoonlitTerrain = memo(MoonlitTerrainImpl)

const _gridDummy = new Object3D()

/**
 * Clean Architectural Buildable Tile Grid:
 * Uses crisp corner-frame reticle texture instead of murky solid squares.
 */
function BuildableGridOverlayImpl({
  tileLayout,
  occupiedTileIds,
  emphasize,
}: {
  tileLayout: MapTileLayout
  occupiedTileIds: Set<string>
  emphasize: boolean
}) {
  const meshRef = useRef<InstancedMesh>(null)
  const count = tileLayout.openTiles.length

  const tileFrameTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.fillRect(6, 6, 116, 116)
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
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) {
      return
    }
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

  if (count === 0 || !emphasize) {
    return null
  }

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
}

export const BuildableGridOverlay = memo(BuildableGridOverlayImpl)
