import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { PointLight, ShaderMaterial } from 'three'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'
import { GroundLightPool, VolumetricFlame } from './FlameEffects.tsx'
import { HauntedTree } from './TreesAndCrypts.tsx'
import { AnimatedFountain } from './WaterAndAtmosphere.tsx'

export type YardPropDef = MapTileLayout['props'][number]
export type YardBridgeDef = MapTileLayout['bridges'][number]

export function YardBridge({ br }: { br: YardBridgeDef }) {
  return (
    <group position={[br.x, 0, br.z]} rotation={[0, br.rotY, 0]}>
      <GlbModel stem="bridge-step" castShadow receiveShadow disableRaycast />
    </group>
  )
}

export function SculptedCrypt({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <P.Sh r={1.38} op={0.44} segs={20} />
      <GlbModel stem="crypt-prop" castShadow receiveShadow disableRaycast />
      <VolumetricFlame
        position={[-0.43, 0.56, 0.81]}
        scale={0.42}
        palette="arcane"
        phase={0.7}
        intensity={1.08}
      />
      <VolumetricFlame
        position={[0.43, 0.56, 0.81]}
        scale={0.42}
        palette="arcane"
        phase={2.4}
        intensity={1.08}
      />
      <GroundLightPool position={[0, 0, 0.72]} scale={0.75} arcane />
    </group>
  )
}

function StreetLampProp({
  x,
  z,
  rotY,
  luckyBellsLevel,
}: {
  x: number
  z: number
  rotY: number
  luckyBellsLevel: number
}) {
  const lightRef = useRef<PointLight>(null)
  const phase = (x * 1.7 + z * 2.3) % 6.28
  useFrame(({ clock }) => {
    if (lightRef.current) {
      const t = clock.getElapsedTime()
      const base = 4.8 + luckyBellsLevel * 1.0
      lightRef.current.intensity =
        base * (0.94 + Math.sin(t * 7.2 + phase) * 0.045 + Math.sin(t * 15.8 + phase) * 0.025)
    }
  })
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <GlbModel
        stem={luckyBellsLevel > 0 ? 'street-lamp-arcane' : 'street-lamp'}
        castShadow
        receiveShadow
        disableRaycast
      />
      <GroundLightPool position={[0, 0, 0]} scale={0.95} arcane={luckyBellsLevel > 0} />
      <pointLight
        ref={lightRef}
        position={[0, 2.58, 0]}
        color={luckyBellsLevel > 0 ? '#c084fc' : '#ffbe5c'}
        intensity={4.8 + luckyBellsLevel * 1.0}
        distance={7.5}
        decay={2.0}
        castShadow={false}
      />
    </group>
  )
}

const selectPropTreeKind = (idx: number, variant: number): 'pine' | 'gnarled' | 'willow' =>
  idx % 3 === 0 ? 'willow' : (variant === 0 && 'pine') || 'gnarled'

export function YardPropItem({
  prop,
  idx,
  biome = 'moonlit',
  luckyBellsLevel,
}: {
  prop: YardPropDef
  idx: number
  biome?: HouseMapDef['biome']
  pineMats?: ShaderMaterial[]
  leafMats?: ShaderMaterial[]
  luckyBellsLevel: number
}) {
  if (prop.kind === 'fountain') {
    return <AnimatedFountain x={prop.x} z={prop.z} />
  }
  if (prop.kind === 'crypt') {
    return <SculptedCrypt x={prop.x} z={prop.z} rotY={prop.rotY} />
  }
  if (prop.kind === 'hedge') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0]}>
        <GlbModel stem={`hedge-prop-${biome}`} castShadow receiveShadow disableRaycast />
      </group>
    )
  }
  if (prop.kind === 'tree') {
    return (
      <HauntedTree
        x={prop.x}
        z={prop.z}
        scale={0.82}
        rotY={prop.rotY}
        lean={0.04}
        kind={selectPropTreeKind(idx, prop.variant)}
        biome={biome}
        variant={prop.variant}
      />
    )
  }
  if (prop.kind === 'grave') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0.03]}>
        <GlbModel
          stem={prop.variant === 1 ? 'gravestone-cross' : 'gravestone'}
          castShadow
          receiveShadow
          disableRaycast
        />
      </group>
    )
  }
  if (prop.kind === 'rock') {
    return (
      <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY, 0]}>
        <GlbModel stem="rock-cluster" castShadow receiveShadow disableRaycast />
      </group>
    )
  }
  return <StreetLampProp x={prop.x} z={prop.z} rotY={prop.rotY} luckyBellsLevel={luckyBellsLevel} />
}
