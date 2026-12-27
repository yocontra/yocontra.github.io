import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, type Group, type MeshStandardMaterial } from 'three'
import type { SimulationState } from '../../simulation/types.ts'
import type { HouseMapDef } from '../../types.ts'
import { cloneGlbScene, GlbModel, useGlbAsset } from '../assets/glbModels.ts'
import {
  createDoorState,
  type DoorState,
  doorAngle,
  ghostAtDoor,
  guideWispRun,
  pathLength,
  stepDoor,
} from './manorDoor.ts'

/** The hinges of the two door leaves, in house units. */
const HINGES = [-0.46, 0.46] as const
const DOOR_SILL = 0.755

/** A model whose main materials the caller tints on each frame. */
export function TintedGlb({
  stem,
  matsOutRef,
  glow = false,
}: {
  stem: string
  matsOutRef: RefObject<MeshStandardMaterial[]>
  /** Light in the air: warm, see-through and added to what is behind it. */
  glow?: boolean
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
    for (const mat of glow ? matsOutRef.current : []) {
      mat.color.set('#000000')
      mat.emissive.set('#ffbe5c')
      mat.transparent = true
      mat.opacity = 0
      mat.depthWrite = false
      mat.blending = AdditiveBlending
    }
    return () => {
      cloned?.dispose()
    }
  }, [cloned, matsOutRef, glow])

  if (!cloned) {
    return null
  }
  return <primitive object={cloned.root} />
}

/** The front door: two leaves on their hinges, the light that falls out between them, and sparks. */
export function ManorDoor({
  mapDef,
  simRef,
  hitPulseRef,
  doorRef,
  inUse,
}: {
  mapDef: HouseMapDef
  simRef: RefObject<SimulationState>
  hitPulseRef: RefObject<number>
  /** Written here, read by the manor for its windows and porch light. */
  doorRef: RefObject<DoorState>
  /** False on the title and in the upgrade view, where the door stays shut. */
  inUse: boolean
}) {
  const leafRefs = useRef<(Group | null)[]>([])
  const motesRef = useRef<Group>(null)
  const lightMatsRef = useRef<MeshStandardMaterial[]>([])
  const moteMatsRef = useRef<MeshStandardMaterial[]>([])
  const lastPulse = useRef(0)
  const pathLengths = useMemo(() => mapDef.paths.map(pathLength), [mapDef])
  // With reduced motion the light does all the work and the leaves stay shut.
  const isStill = useMemo(
    () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    [],
  )

  useFrame((state, delta) => {
    const door = doorRef.current
    const breached = hitPulseRef.current > lastPulse.current
    lastPulse.current = hitPulseRef.current
    if (inUse) {
      const sim = simRef.current
      const t = state.clock.elapsedTime
      const ajar = sim.waveActive
        ? 0
        : Math.max(0, ...pathLengths.map((len, i) => guideWispRun(len, i, t).ajar))
      const near = ghostAtDoor(mapDef, sim.ghosts, sim.speedMult)
      stepDoor(door, Math.min(delta, 0.08), { near, breached, ajar })
    } else {
      Object.assign(door, createDoorState())
    }
    const turn = isStill ? 0 : doorAngle(door.open)
    leafRefs.current.forEach((leaf, i) => {
      leaf?.rotation.set(0, i === 0 ? -turn : Math.PI + turn, 0)
    })
    for (const mat of lightMatsRef.current) {
      mat.visible = door.glow > 0.01
      mat.opacity = door.glow
      mat.emissiveIntensity = 1.5 + door.burst * 2.2
    }
    if (motesRef.current) {
      const spent = 1 - door.burst
      motesRef.current.visible = door.burst > 0.01 && !isStill
      motesRef.current.position.y = 0.9 + spent * 0.9
      motesRef.current.scale.setScalar(0.3 + 2.1 * (1 - (1 - spent) ** 2))
      for (const mat of moteMatsRef.current) {
        mat.opacity = Math.min(1, door.burst * 1.6)
      }
    }
  })

  return (
    <>
      {HINGES.map((x, i) => (
        <group
          key={x}
          ref={(el) => {
            leafRefs.current[i] = el
          }}
          position={[x, DOOR_SILL, 1.78]}
          rotation={[0, i === 0 ? 0 : Math.PI, 0]}
        >
          <GlbModel stem="house-door-leaf" castShadow={false} disableRaycast />
        </group>
      ))}
      <TintedGlb stem="house-door-light" matsOutRef={lightMatsRef} glow />
      <group ref={motesRef} position={[0, 0.9, 1.8]} visible={false}>
        <TintedGlb stem="house-door-motes" matsOutRef={moteMatsRef} glow />
      </group>
    </>
  )
}
