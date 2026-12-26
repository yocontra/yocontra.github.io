import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import type { Group, MeshStandardMaterial, PointLight, ShaderMaterial } from 'three'
import type { HomeUpgradesState } from '../../types.ts'
import { cloneGlbScene, GlbModel, useGlbAsset } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { createChimneySmokeShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { GroundLightPool, VolumetricFlame } from './FlameEffects.tsx'
import { buildHouseTextures } from './houseTextures.ts'

function getWindowTint(isDanger: boolean, brightLevel: number): [string, string] {
  if (isDanger) {
    return ['#fca5a5', '#ef4444']
  }
  if (brightLevel >= 2) {
    return ['#ffedd5', '#f97316']
  }
  if (brightLevel >= 1) {
    return ['#fee4a2', '#f78810']
  }
  return ['#fef08a', '#f59e0b']
}

function HouseWindowsGlb({
  stem,
  matsOutRef,
}: {
  stem: string
  matsOutRef: RefObject<MeshStandardMaterial[]>
}) {
  const asset = useGlbAsset(stem)
  const cloned = useMemo(() => {
    if (!asset) {
      return null
    }
    return cloneGlbScene(asset, {
      castShadow: false,
      receiveShadow: false,
      clonePrimaryMat: true,
      disableRaycast: true,
    })
  }, [asset])

  useEffect(() => {
    matsOutRef.current = cloned?.primaryMats ?? []
    return () => {
      cloned?.dispose()
    }
  }, [cloned, matsOutRef])

  if (!cloned) {
    return null
  }
  return <primitive object={cloned.root} />
}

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
  healthRatioRef: RefObject<number>
  upgrades: HomeUpgradesState
  hitPulseRef: RefObject<number>
  centuryCrown?: boolean
}) {
  const groupRef = useRef<Group>(null)
  const porchLightRef = useRef<PointLight>(null)
  const weathervaneRef = useRef<Group>(null)
  const rockingChairRef = useRef<Group>(null)
  const catTailRef = useRef<Group>(null)
  const wardRingRef = useRef<Group>(null)
  const centuryHaloRef = useRef<Group>(null)
  const smokeMat = useMemo(() => createChimneySmokeShaderMaterial(), [])
  const windowMatsRef = useRef<MeshStandardMaterial[]>([])
  const { wardRuneTex } = useMemo(() => buildHouseTextures(), [])

  const windowBoost = 1 + upgrades.bright_windows * 0.22
  const hasSecondTurret = style === 'twin' || style === 'courtyard'
  const goldTrim = upgrades.sturdy_roof >= 1
  const houseStem = `haunted-house-${hasSecondTurret ? 'twin' : 'hill'}${goldTrim ? '-gold' : ''}`
  const winStem = `house-windows-${hasSecondTurret ? 'twin' : 'hill'}`
  const wardColor = centuryCrown ? '#fef08a' : (upgrades.sturdy_roof > 0 && '#fde047') || '#7dd3fc'

  useFrame(({ clock }, delta) => {
    const [t, isDanger] = [clock.getElapsedTime(), healthRatioRef.current <= 0.35]
    hitPulseRef.current = Math.max(0, hitPulseRef.current - delta * 3.5)
    const shake = hitPulseRef.current
    if (groupRef.current) {
      groupRef.current.position.x = position[0] + Math.sin(t * 58) * 0.2 * shake
      groupRef.current.position.z = position[2] + Math.cos(t * 52) * 0.15 * shake
    }
    if (porchLightRef.current) {
      porchLightRef.current.intensity =
        4.2 + upgrades.porch_lamps * 0.85 + Math.sin(t * 7) * 0.28 + Math.sin(t * 17) * 0.14
      porchLightRef.current.color.set(isDanger ? '#f87171' : '#ffb84d')
    }
    const [tint, glow] = getWindowTint(isDanger, upgrades.bright_windows)
    const winIntensity = 0.78 * windowBoost * (0.95 + Math.sin(t * 3.4) * 0.05)
    for (const mat of windowMatsRef.current) {
      mat.color.set(tint)
      mat.emissive.set(glow)
      mat.emissiveIntensity = winIntensity
    }
    if (wardRingRef.current) {
      wardRingRef.current.rotation.y = t * 0.45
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
    if (centuryHaloRef.current) {
      centuryHaloRef.current.rotation.y = t * 0.85
      centuryHaloRef.current.position.y = Math.sin(t * 2.2) * 0.14
    }
    ;(smokeMat as ShaderMaterial).uniforms.uTime.value = t
  })

  const wardSz = centuryCrown ? 7.9 : 7.2
  return (
    <group ref={groupRef} position={position} rotation={[0, rotY, 0]} scale={0.86}>
      <P.Sh r={3.4} y={0.03} op={0.46} segs={28} />
      <group ref={wardRingRef} position={[0, 0.075, 0.2]}>
        <mesh rotation={[-P.HPI, 0, 0]} raycast={() => null}>
          <planeGeometry args={[wardSz, wardSz]} />
          <meshBasicMaterial
            map={wardRuneTex}
            color={wardColor}
            transparent
            opacity={centuryCrown ? 0.72 : 0.34 + upgrades.sturdy_roof * 0.12}
            depthWrite={false}
          />
        </mesh>
      </group>
      <GlbModel stem={houseStem} castShadow receiveShadow disableRaycast />
      <HouseWindowsGlb stem={winStem} matsOutRef={windowMatsRef} />
      <group ref={weathervaneRef} position={[0, 6.36, 0]}>
        <GlbModel
          stem="house-weathervane"
          castShadow={false}
          receiveShadow={false}
          disableRaycast
        />
      </group>
      <group ref={rockingChairRef} position={[-1.12, 0.6, 2.18]}>
        <GlbModel stem="house-rocking-chair" castShadow receiveShadow disableRaycast />
      </group>
      <group ref={catTailRef} position={[1.16, 1.12, 2.52]}>
        <GlbModel stem="house-cat-tail" castShadow={false} receiveShadow={false} disableRaycast />
      </group>
      {/* Upgrade tracks */}
      {upgrades.porch_lamps >= 1 ? <GlbModel stem="house-porch-lamps" disableRaycast /> : null}
      {upgrades.porch_lamps >= 2 ? <GlbModel stem="house-porch-lamps-2" disableRaycast /> : null}
      {upgrades.porch_lamps >= 3 ? <GlbModel stem="house-porch-lamps-3" disableRaycast /> : null}
      {upgrades.sturdy_roof >= 1 ? (
        <GlbModel stem="house-roof-ward" position={[0, 6.62, 0]} disableRaycast />
      ) : null}
      {upgrades.sturdy_roof >= 2 ? <GlbModel stem="house-roof-ward-2" disableRaycast /> : null}
      {upgrades.sturdy_roof >= 3 ? <GlbModel stem="house-roof-ward-3" disableRaycast /> : null}
      {upgrades.bright_windows >= 1 ? <GlbModel stem="house-hearth-1" disableRaycast /> : null}
      {upgrades.bright_windows >= 2 ? <GlbModel stem="house-hearth-2" disableRaycast /> : null}
      {upgrades.bright_windows >= 3 ? <GlbModel stem="house-hearth-3" disableRaycast /> : null}
      {upgrades.lucky_bells >= 1 ? <GlbModel stem="house-gaslamps-1" disableRaycast /> : null}
      {upgrades.lucky_bells >= 2 ? <GlbModel stem="house-gaslamps-2" disableRaycast /> : null}
      {upgrades.lucky_bells >= 3 ? <GlbModel stem="house-gaslamps-3" disableRaycast /> : null}
      {centuryCrown ? (
        <group ref={centuryHaloRef}>
          <GlbModel
            stem="house-century-crown"
            castShadow={false}
            receiveShadow={false}
            disableRaycast
          />
        </group>
      ) : null}
      {/* Animated rising chimney smoke plume */}
      {([0, Math.PI / 3, (2 * Math.PI) / 3] as const).map((ang) => (
        <mesh
          key={`smk-${ang}`}
          position={[-1.32, 7.82, -1.28]}
          rotation={[0, ang, 0]}
          material={smokeMat}
          raycast={() => null}
        >
          <planeGeometry args={[0.92, 3.1, 1, 6]} />
        </mesh>
      ))}
      <pointLight
        ref={porchLightRef}
        position={[0, 2.18, 3.32]}
        color="#ffb84d"
        intensity={4.2}
        distance={10}
        decay={2.0}
        castShadow={false}
      />
      <GroundLightPool position={[0, 0, 3.55]} scale={1.15} />
      <VolumetricFlame
        position={[-1.32, 6.44, -1.28]}
        scale={0.34}
        palette="warm"
        phase={1.9}
        intensity={0.95}
      />
    </group>
  )
}
