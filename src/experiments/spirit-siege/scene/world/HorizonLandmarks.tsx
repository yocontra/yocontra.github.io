import type { RefObject } from 'react'
import type { Group } from 'three'
import { GlbModel } from '../assets/glbModels.ts'

export function GothicCathedralLandmark({ y }: { y: number }) {
  return (
    <group position={[-25, y + 0.1, -34]} rotation={[0, 0.42, 0]} scale={1.55}>
      <GlbModel stem="landmark-cathedral" castShadow={false} receiveShadow={false} disableRaycast />
    </group>
  )
}

export function HilltopWindmillLandmark({
  y,
  farMillRef,
}: {
  y: number
  farMillRef: RefObject<Group | null>
}) {
  return (
    <group position={[26, y + 0.1, -32]} rotation={[0, -0.48, 0]} scale={1.38}>
      <GlbModel stem="landmark-windmill" castShadow={false} receiveShadow={false} disableRaycast />
      <group ref={farMillRef} position={[0, 4.15, 0.98]}>
        <GlbModel
          stem="landmark-windmill-sails"
          castShadow={false}
          receiveShadow={false}
          disableRaycast
        />
      </group>
    </group>
  )
}

export function ClocktowerKeepLandmark({ y }: { y: number }) {
  return (
    <group position={[-35, y + 0.1, -14]} rotation={[0, 1.1, 0]} scale={1.45}>
      <GlbModel
        stem="landmark-clocktower"
        castShadow={false}
        receiveShadow={false}
        disableRaycast
      />
    </group>
  )
}
