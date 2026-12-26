import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, Color, type Group, PlaneGeometry, ShaderMaterial } from 'three'
import {
  createVolumetricFlameShaderMaterial,
  type FlamePalette,
} from '../shaders/ShaderMaterials.tsx'

const _flamePlaneCache = new Map<string, PlaneGeometry>()

function getFlamePlaneGeometry(width: number, height: number): PlaneGeometry {
  const key = `${width}:${height}`
  let g = _flamePlaneCache.get(key)
  if (!g) {
    g = new PlaneGeometry(width, height, 1, 5)
    // Anchor base at y=0 so flames grow upward cleanly from their brazier/candle seat
    g.translate(0, height * 0.5, 0)
    _flamePlaneCache.set(key, g)
  }
  return g
}

const FLAME_PLANES = [0, Math.PI / 3, (2 * Math.PI) / 3] as const

/** Lightweight 3-plane additive volumetric flame shader (~6 tris total, smooth on iPhone 13 mini). */
export function VolumetricFlame({
  position,
  scale = 1,
  width = 0.62,
  height = 1.05,
  palette = 'warm',
  phase = 0,
  intensity = 1.05,
}: {
  position: readonly [number, number, number]
  scale?: number
  width?: number
  height?: number
  palette?: FlamePalette
  phase?: number
  intensity?: number
}) {
  const groupRef = useRef<Group>(null)
  const geom = useMemo(() => getFlamePlaneGeometry(width, height), [width, height])
  const mat = useMemo(
    () => createVolumetricFlameShaderMaterial(palette, phase, intensity),
    [palette, phase, intensity],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mat.uniforms.uTime.value = t
    if (groupRef.current) {
      const pulse = 1 + Math.sin(t * 9.5 + phase) * 0.06 + Math.sin(t * 17.3 + phase) * 0.03
      groupRef.current.scale.set(scale, scale * pulse, scale)
    }
  })

  return (
    <group ref={groupRef} position={[position[0], position[1], position[2]]} scale={scale}>
      {FLAME_PLANES.map((ang) => (
        <mesh
          key={`fl-${ang}`}
          geometry={geom}
          material={mat}
          rotation={[0, ang, 0]}
          raycast={() => null}
        />
      ))}
    </group>
  )
}

const POOL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const POOL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length((vUv - 0.5) * 2.0);
    float core = exp(-d * d * 5.2);
    float halo = pow(max(0.0, 1.0 - d), 2.6);
    float alpha = clamp((core * 0.65 + halo * 0.55) * uOpacity, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor * (0.85 + core * 0.55), alpha);
  }
`

const _poolMatCache = new Map<string, ShaderMaterial>()
const _poolGeom = new PlaneGeometry(5.6, 5.6, 1, 1)

function getPoolMaterial(arcane: boolean): ShaderMaterial {
  const key = arcane ? 'arcane' : 'warm'
  let mat = _poolMatCache.get(key)
  if (!mat) {
    mat = new ShaderMaterial({
      vertexShader: POOL_VERT,
      fragmentShader: POOL_FRAG,
      uniforms: {
        uColor: { value: new Color(arcane ? '#9f6cff' : '#ffa73b') },
        uOpacity: { value: arcane ? 0.34 : 0.3 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: true,
    })
    _poolMatCache.set(key, mat)
  }
  return mat
}

/** Soft feathered radial ground light-pool decal anchored just above ground to prevent z-fighting. */
export function GroundLightPool({
  position,
  scale = 1,
  arcane = false,
}: {
  position: readonly [number, number, number]
  scale?: number
  arcane?: boolean
}) {
  const mat = useMemo(() => getPoolMaterial(arcane), [arcane])
  return (
    <mesh
      position={[position[0], position[1] + 0.045, position[2]]}
      rotation={[-Math.PI * 0.5, 0, 0]}
      geometry={_poolGeom}
      material={mat}
      scale={scale}
      renderOrder={1}
      raycast={() => null}
    />
  )
}
