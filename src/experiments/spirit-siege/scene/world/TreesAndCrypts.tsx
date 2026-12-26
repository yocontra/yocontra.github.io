import { useFrame } from '@react-three/fiber'
import { memo, useRef } from 'react'
import type { Group, ShaderMaterial } from 'three'
import type { HouseMapDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import { P } from '../partBuilders.tsx'

function HauntedTreeImpl({
  x,
  y = 0,
  z,
  scale,
  rotY,
  lean,
  kind,
  biome = 'moonlit',
  variant = 0,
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
  biome?: HouseMapDef['biome']
  variant?: number
  pineMat?: ShaderMaterial
  leafMat?: ShaderMaterial
  castTreeShadows?: boolean
  animateSway?: boolean
}) {
  const swayRef = useRef<Group>(null)
  const phase = (x * 0.37 + z * 0.51) % (Math.PI * 2)
  const glbKind = kind === 'gnarled' ? 'oak' : kind
  const vIdx = ((Math.floor(variant) % 4) + 4) % 4
  const stem = `tree-${glbKind}-${biome}-${vIdx}`

  useFrame(({ clock }) => {
    if (!(animateSway && swayRef.current)) {
      return
    }
    const t = clock.getElapsedTime()
    swayRef.current.rotation.z = Math.sin(t * 1.12 + phase) * 0.022
  })

  return (
    <group ref={swayRef} position={[x, y, z]} rotation={[lean, rotY, 0]} scale={scale}>
      <P.Sh r={1.38} />
      <GlbModel stem={stem} castShadow={castTreeShadows} receiveShadow disableRaycast />
    </group>
  )
}

export const HauntedTree = memo(HauntedTreeImpl)
