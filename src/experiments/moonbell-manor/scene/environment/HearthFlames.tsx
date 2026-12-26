import { useFrame } from '@react-three/fiber'
import type React from 'react'
import { useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, type Group, PlaneGeometry, type PointLight } from 'three'
import type { TeaType } from '../../types.ts'
import { useMoonbellModel } from '../modelLoader.ts'
import {
  createEmberSparksShaderMaterial,
  createSoftLightPoolMaterial,
  createSpectralFlameShaderMaterial,
} from '../shaders.ts'
import { useDispose } from './envMaterials.tsx'

const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const FLAME_RIBBON_ANGLES = [0, Math.PI / 3, (2 * Math.PI) / 3] as const

function animateFlameNode(g: Group | null, i: number, t: number, pulse: number): void {
  if (!g) {
    return
  }
  const phase = t + i * 0.71
  const base = i < 3 ? 0.78 : 1.0
  const boostXZ = i === 3 ? pulse * 0.35 : 0
  const boostY = i === 3 ? pulse * 0.65 : 0
  g.scale.set(
    base * (1 + Math.sin(phase * 10) * 0.06 + boostXZ),
    base * (1 + Math.sin(phase * 14.5) * 0.12 + boostY),
    base * (1 + Math.cos(phase * 12) * 0.06 + boostXZ),
  )
  if (i === 0) {
    g.rotation.set(0, Math.sin(t * 6.5) * 0.1, 0)
  } else if (i === 3) {
    g.rotation.set(0, t * (1.4 + pulse * 5.0), 0)
  } else {
    const sign = i === 1 ? 1 : -1
    g.rotation.set(0, sign * 0.5, sign * 0.18)
  }
}

function makeEmberGeo(altarPos: readonly [number, number, number]): BufferGeometry {
  const hearthCount = 18
  const altarCount = 10
  const total = hearthCount + altarCount
  const pos = new Float32Array(total * 3)
  const phase = new Float32Array(total)
  const speed = new Float32Array(total)
  const drift = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const isHearth = i < hearthCount
    const seed = (i * 0.618_033_988_7) % 1
    const spread = ((i * 0.3719) % 1) - 0.5
    const spreadZ = ((i * 0.7913) % 1) - 0.5
    if (isHearth) {
      pos[i * 3] = spread * 0.92
      pos[i * 3 + 1] = 0.36 + seed * 0.25
      pos[i * 3 + 2] = -7.02 + spreadZ * 0.28
    } else {
      pos[i * 3] = altarPos[0] + spread * 0.48
      pos[i * 3 + 1] = 1.56 + seed * 0.14
      pos[i * 3 + 2] = altarPos[2] + spreadZ * 0.32
    }
    phase[i] = seed
    speed[i] = isHearth ? 0.34 + ((i * 0.23) % 0.28) : 0.42 + ((i * 0.19) % 0.26)
    drift[i] = 0.4 + ((i * 0.53) % 0.9)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(pos, 3))
  geo.setAttribute('aPhase', new BufferAttribute(phase, 1))
  geo.setAttribute('aSpeed', new BufferAttribute(speed, 1))
  geo.setAttribute('aDrift', new BufferAttribute(drift, 1))
  return geo
}

/** Sculpted hearth & brazier flames enhanced with FBM tongues, rising embers, and flickering light pools. */
export function HearthAndAltarFlames({
  altarPos,
  ectoPos,
  incensePos,
  altarPulseRef,
  witchingHour,
}: {
  altarPos: readonly [number, number, number]
  ectoPos: readonly [number, number, number]
  incensePos: readonly [number, number, number]
  altarPulseRef: React.MutableRefObject<Record<TeaType, number>>
  witchingHour: boolean
}) {
  const hearthRef = useRef<Group>(null)
  const wispLRef = useRef<Group>(null)
  const wispRRef = useRef<Group>(null)
  const altarRef = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  const hearthFire = useMoonbellModel(witchingHour ? 'fire-witching.glb' : 'fire-hearth.glb', {
    castShadow: false,
    receiveShadow: false,
  })
  const wispL = useMoonbellModel('fire-wisp.glb', { castShadow: false, receiveShadow: false })
  const wispR = useMoonbellModel('fire-wisp.glb', { castShadow: false, receiveShadow: false })
  const altarFire = useMoonbellModel('fire-altar.glb', { castShadow: false, receiveShadow: false })

  const fx = useMemo(() => {
    const ribbonGeo = new PlaneGeometry(0.76, 1.18, 4, 8)
    ribbonGeo.translate(0, 0.56, 0)
    return {
      ribbonGeo,
      hearthShader: createSpectralFlameShaderMaterial(
        witchingHour ? '#f5d0fe' : '#fff0a8',
        witchingHour ? '#581c87' : '#b91c1c',
        witchingHour ? '#a855f7' : '#ff7315',
      ),
      altarShader: createSpectralFlameShaderMaterial('#fff4b8', '#c92a14', '#ff8c1a'),
      emberMat: createEmberSparksShaderMaterial(witchingHour ? '#c084fc' : '#ff9a2e', 26),
      emberGeo: makeEmberGeo(altarPos),
      hearthPoolMat: createSoftLightPoolMaterial(witchingHour ? '#9333ea' : '#ff6b1a', 0.34),
      altarPoolMat: createSoftLightPoolMaterial('#ff7a18', 0.52),
      ectoPoolMat: createSoftLightPoolMaterial('#14b8a6', 0.28),
      incensePoolMat: createSoftLightPoolMaterial('#e11d48', 0.28),
    }
  }, [altarPos, witchingHour])
  useDispose(fx)

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    for (const tea of TEA_TYPES) {
      if (altarPulseRef.current[tea] > 0) {
        altarPulseRef.current[tea] = Math.max(0, altarPulseRef.current[tea] - dt * 2.4)
      }
    }
    const pulse = altarPulseRef.current.amber
    animateFlameNode(hearthRef.current, 0, t, pulse)
    animateFlameNode(wispLRef.current, 1, t, pulse)
    animateFlameNode(wispRRef.current, 2, t, pulse)
    animateFlameNode(altarRef.current, 3, t, pulse)
    fx.hearthShader.uniforms.uTime.value = t
    fx.hearthShader.uniforms.uBoost.value = 1.0 + Math.sin(t * 5.2) * 0.08
    fx.altarShader.uniforms.uTime.value = t * 1.18 + 2.4
    fx.altarShader.uniforms.uBoost.value = 1.0 + pulse * 0.32
    fx.emberMat.uniforms.uTime.value = t
    const flicker = Math.sin(t * 7.3) * 1.05 + Math.cos(t * 11.7) * 0.62 + Math.sin(t * 3.1) * 0.52
    fx.hearthPoolMat.uniforms.uOpacity.value = 0.32 + flicker * 0.025
    fx.altarPoolMat.uniforms.uOpacity.value = 0.52 + flicker * 0.05
    fx.ectoPoolMat.uniforms.uOpacity.value = 0.26 + Math.sin(t * 2.8) * 0.08
    fx.incensePoolMat.uniforms.uOpacity.value = 0.26 + Math.sin(t * 2.4 + 1.2) * 0.08
    if (lightRef.current) {
      lightRef.current.intensity = 15.2 + flicker
      lightRef.current.position.set(
        Math.sin(t * 6.4) * 0.08,
        1.42 + Math.cos(t * 8.1) * 0.05,
        -5.82 + Math.sin(t * 5.3) * 0.05,
      )
    }
  })

  return (
    <group>
      <group ref={hearthRef} position={[0, 0.2, -7.06]}>
        <primitive object={hearthFire} />
      </group>
      <group position={[0, 0.22, -7.02]}>
        {FLAME_RIBBON_ANGLES.map((ang) => (
          <mesh
            key={`hr-${ang}`}
            geometry={fx.ribbonGeo}
            material={fx.hearthShader}
            rotation={[0, ang, 0]}
            scale={[1.28, 1.24, 1.28]}
            renderOrder={4}
          />
        ))}
      </group>
      <group ref={wispLRef} position={[-0.28, 0.22, -6.98]}>
        <primitive object={wispL} />
      </group>
      <group ref={wispRRef} position={[0.28, 0.22, -6.98]}>
        <primitive object={wispR} />
      </group>
      <group ref={altarRef} position={[altarPos[0], 1.48, altarPos[2]]}>
        <primitive object={altarFire} />
      </group>
      <group position={[altarPos[0], 1.46, altarPos[2]]}>
        {FLAME_RIBBON_ANGLES.map((ang) => (
          <mesh
            key={`ar-${ang}`}
            geometry={fx.ribbonGeo}
            material={fx.altarShader}
            rotation={[0, ang + 0.35, 0]}
            scale={[0.68, 0.62, 0.68]}
            renderOrder={4}
          />
        ))}
      </group>
      <points geometry={fx.emberGeo} material={fx.emberMat} renderOrder={5} />
      <mesh
        position={[0, 0.028, -6.15]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fx.hearthPoolMat}
        renderOrder={1}
      >
        <planeGeometry args={[4.6, 3.0]} />
      </mesh>
      <mesh
        position={[altarPos[0], 1.115, altarPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fx.altarPoolMat}
        renderOrder={2}
      >
        <planeGeometry args={[2.6, 1.9]} />
      </mesh>
      <mesh
        position={[ectoPos[0], 1.115, ectoPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fx.ectoPoolMat}
        renderOrder={2}
      >
        <planeGeometry args={[1.6, 1.4]} />
      </mesh>
      <mesh
        position={[incensePos[0], 1.115, incensePos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fx.incensePoolMat}
        renderOrder={2}
      >
        <planeGeometry args={[1.6, 1.4]} />
      </mesh>
      <pointLight
        ref={lightRef}
        color={witchingHour ? '#a855f7' : '#ff8c2e'}
        intensity={15.2}
        distance={14}
        decay={1.55}
        position={[0, 1.42, -5.82]}
      />
    </group>
  )
}
