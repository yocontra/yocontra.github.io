import { useFrame, useLoader } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  type Sprite,
  SRGBColorSpace,
  type Texture,
} from 'three'
import { createCanvasTexture } from '../../../shared/scene/meshParts.tsx'
import { mulberry32 } from '../../../shared/utils/random.ts'
import { BIOME_PALETTES, type BiomePalette } from '../../config/biomes.ts'
import { getHouseDoorRotY } from '../../simulation/paths.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { SkyTextureLoader } from '../assets/skyTextureLoader.ts'
import { linGrad, makeCanvasTex, radGrad } from '../assets/textures.ts'
import { moonPose, SKY_CENTRE_Y, SKY_RADIUS } from '../cameraPose.ts'
import { P } from '../partBuilders.tsx'

/** The sky picture runs from the zenith to 12 degrees under the horizon. */
const SKY_ARC = (102 / 180) * Math.PI
/** Low, so the ridges in the sky picture stand above it. */
const HAZE_HEIGHT = 9

function useSkyTexture(name: BiomePalette['id'] | 'moon'): Texture {
  const source = useLoader(SkyTextureLoader, `/experiments/spirit-siege/sky/${name}.webp`)
  return useMemo(() => {
    source.colorSpace = SRGBColorSpace
    source.wrapS = RepeatWrapping
    source.anisotropy = 4
    source.needsUpdate = true
    return source
  }, [source])
}

const HazeWall = memo(function HazeWallImpl({
  radius = 48,
  height = 22,
  color,
}: {
  radius?: number
  height?: number
  color: string
}) {
  const texture = useMemo(
    () =>
      createCanvasTexture(
        16,
        128,
        (ctx) => {
          const col = new Color(color)
          const rgb = `${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}`
          linGrad(
            ctx,
            [0, 128, 0, 0],
            `0:rgba(${rgb}, 1)|0.5:rgba(${rgb}, 0.22)|1:rgba(${rgb}, 0)`,
            [0, 0, 16, 128],
          )
        },
        { srgb: false },
      ),
    [color],
  )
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

/** A glow that falls off to nothing, so the moon has no visible disc around it. */
const buildMoonHaloTexture = () =>
  makeCanvasTex((ctx) => {
    radGrad(
      ctx,
      [128, 128, 0, 128, 128],
      '0:rgba(255,255,255,0.9)|0.26:rgba(255,255,255,0.42)|0.45:rgba(255,255,255,0.15)|0.7:rgba(255,255,255,0.04)|1:rgba(255,255,255,0)',
    )
  })

const MoonlitSkyBackdrop = memo(function MoonlitSkyBackdropImpl({
  palette,
  mapDef,
}: {
  palette: BiomePalette
  mapDef: HouseMapDef
}) {
  const { moon, domeYaw } = useMemo(
    () => moonPose({ ...mapDef, doorYaw: getHouseDoorRotY(mapDef) }),
    [mapDef],
  )
  const starsRef = useRef<InstancedMesh>(null)
  const haloRef = useRef<Sprite>(null)
  const lastStarUpdateRef = useRef(-1)
  const moonTex = useSkyTexture('moon')
  const haloTex = useMemo(buildMoonHaloTexture, [])
  const skyDomeTex = useSkyTexture(palette.id)
  const stars = useMemo(() => {
    const rng = mulberry32(733)
    return Array.from({ length: STAR_COUNT }, () => {
      const [theta, phi, rad] = [rng() * Math.PI * 2, 0.2 + rng() * 0.85, 52 + rng() * 14]
      return {
        x: Math.cos(theta) * Math.cos(phi) * rad,
        y: 26 + Math.sin(phi) * rad * 0.6,
        z: Math.sin(theta) * Math.cos(phi) * rad - 8,
        size: 0.055 + rng() * 0.065,
        phase: rng() * Math.PI * 2,
      }
    })
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (haloRef.current) {
      haloRef.current.scale.setScalar(30 * (1 + Math.sin(t * 0.9) * 0.04))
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
      _starDummy.position.set(st.x, st.y, st.z)
      _starDummy.scale.setScalar(st.size * (0.65 + Math.sin(t * 2.2 + st.phase) * 0.35))
      _starDummy.updateMatrix()
      mesh.setMatrixAt(i, _starDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <mesh position={[0, SKY_CENTRE_Y, 0]} rotation={[0, domeYaw, 0]} raycast={() => null}>
        <sphereGeometry args={[SKY_RADIUS, 48, 20, 0, Math.PI * 2, 0, SKY_ARC]} />
        <meshBasicMaterial map={skyDomeTex} side={BackSide} fog={false} depthWrite={false} />
      </mesh>
      <group position={moon}>
        {P.x`
          bs 3.9,24,24 | - | ${{ map: moonTex, color: palette.moonColor, fog: false }}
        `}
        <sprite ref={haloRef} scale={30} raycast={() => null}>
          <spriteMaterial
            map={haloTex}
            color={palette.moonHalo}
            transparent
            opacity={0.62}
            blending={AdditiveBlending}
            fog={false}
            depthWrite={false}
          />
        </sprite>
      </group>
      <instancedMesh ref={starsRef} args={[undefined, undefined, STAR_COUNT]} raycast={() => null}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#e0f2fe" fog={false} />
      </instancedMesh>
    </group>
  )
})

function buildHitPlane(seed: number): PlaneGeometry {
  const geom = new PlaneGeometry(98, 98, 32, 32)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, getTerrainHeightAt(seed, pos.getX(i), -pos.getY(i)))
  }
  geom.computeVertexNormals()
  return geom
}

function MoonlitTerrainImpl({
  mapDef,
  onGroundClick,
  onGroundMove,
}: {
  mapDef: HouseMapDef
  onGroundClick?: (pt: { x: number; y: number; z: number }) => void
  onGroundMove?: (pt: { x: number; y: number; z: number }) => void
}) {
  const { seed, biome } = mapDef
  const palette = BIOME_PALETTES[biome]
  const hitGeom = useMemo(() => buildHitPlane(seed), [seed])
  useEffect(() => () => hitGeom.dispose(), [hitGeom])
  return (
    <group>
      <GlbModel
        stem={`terrain-${biome}`}
        position={[0, -0.02, 0]}
        castShadow={false}
        receiveShadow
        disableRaycast
      />
      <mesh
        geometry={hitGeom}
        rotation={[-P.HPI, 0, 0]}
        position={[0, -0.015, 0]}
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
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <MoonlitSkyBackdrop palette={palette} mapDef={mapDef} />
      <HazeWall radius={48} height={HAZE_HEIGHT} color={palette.fogColor} />
    </group>
  )
}

export const MoonlitTerrain = memo(MoonlitTerrainImpl)

const _gridDummy = new Object3D()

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
  const tileFrameTex = useMemo(
    () =>
      createCanvasTexture(128, 128, (ctx) => {
        ctx.clearRect(0, 0, 128, 128)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
        ctx.fillRect(6, 6, 116, 116)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
        ctx.lineWidth = 4
        ctx.beginPath()
        for (const [cx, cy, dx, dy] of [
          [8, 8, 1, 1],
          [120, 8, -1, 1],
          [120, 120, -1, -1],
          [8, 120, 1, -1],
        ]) {
          ctx.moveTo(cx, cy + dy * 18)
          ctx.lineTo(cx, cy)
          ctx.lineTo(cx + dx * 18, cy)
        }
        ctx.stroke()
      }),
    [],
  )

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
        _gridDummy.rotation.set(-P.HPI, 0, 0)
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
