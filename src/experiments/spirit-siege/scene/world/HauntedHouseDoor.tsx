import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, type Group, type MeshStandardMaterial } from 'three'
import type { SimulationState } from '../../simulation/types.ts'
import type { HouseMapDef } from '../../types.ts'
import { cloneGlbScene, GlbModel, useGlbAsset } from '../assets/glbModels.ts'
import type { FlashGate } from '../flash.ts'
import {
  createDoorState,
  type DoorState,
  doorAngle,
  doorFlare,
  ghostAtDoor,
  guideWispRun,
  pathLength,
  stepDoor,
} from './manorDoor.ts'

/** The hinges of the two door leaves, in house units. */
const HINGES = [-0.46, 0.46] as const
const DOOR_SILL = 0.755
/** Sparks fly out over the steps and up past the porch roof; more go up the chimney, which shows from every side. */
const SPARKS = [
  { id: 'door', foot: [0, 0.9, 1.8], rise: 2.6, tilt: 0, from: 0.3, grow: 2.1 },
  { id: 'chimney', foot: [-1.32, 6.4, -1.28], rise: 1.2, tilt: -Math.PI / 2, from: 0.2, grow: 1.5 },
] as const

/** A model whose main materials the caller tints on each frame. */
export function TintedGlb({
  stem,
  matsOutRef,
  glow,
}: {
  stem: string
  matsOutRef: RefObject<MeshStandardMaterial[]>
  /** The colour of light in the air, see-through and added to what is behind it. */
  glow?: string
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
      mat.emissive.set(glow ?? '')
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
  flashGateRef,
  doorRef,
  inUse,
}: {
  mapDef: HouseMapDef
  simRef: RefObject<SimulationState>
  hitPulseRef: RefObject<number>
  flashGateRef: RefObject<FlashGate>
  /** Written here, read by the manor for its windows and porch light. */
  doorRef: RefObject<DoorState>
  /** False on the title and in the upgrade view, where the door stays shut. */
  inUse: boolean
}) {
  const leafRefs = useRef<(Group | null)[]>([])
  const sparkRefs = useRef<(Group | null)[]>([])
  const lightMatsRef = useRef<MeshStandardMaterial[]>([])
  const flareMatsRef = useRef<MeshStandardMaterial[]>([])
  const doorSparkMats = useRef<MeshStandardMaterial[]>([])
  const chimneySparkMats = useRef<MeshStandardMaterial[]>([])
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
      stepDoor(door, Math.min(delta, 0.08), {
        near,
        breached,
        mayFlare: flashGateRef.current.breachFlares,
        ajar,
      })
    } else {
      Object.assign(door, createDoorState())
    }
    const turn = isStill ? 0 : doorAngle(door.open)
    leafRefs.current.forEach((leaf, i) => {
      leaf?.rotation.set(0, i === 0 ? -turn : Math.PI + turn, 0)
    })
    const flare = doorFlare(door)
    for (const mat of lightMatsRef.current) {
      mat.visible = door.glow > 0.01
      mat.opacity = door.glow
      mat.emissiveIntensity = 1.5 + flare * 2.2
    }
    for (const mat of flareMatsRef.current) {
      mat.visible = flare > 0.01
      mat.opacity = flare
      mat.emissiveIntensity = 2.2
    }
    const spread = 1 - door.burst ** 2
    SPARKS.forEach(({ foot, rise, from, grow }, i) => {
      const sparks = sparkRefs.current[i]
      if (!sparks) {
        return
      }
      sparks.visible = door.burst > 0.01 && !isStill
      sparks.position.y = foot[1] + rise * spread
      sparks.scale.setScalar(from + grow * spread)
    })
    for (const mat of [...doorSparkMats.current, ...chimneySparkMats.current]) {
      mat.opacity = Math.min(1, door.burst * 1.6)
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
      <TintedGlb stem="house-door-light" matsOutRef={lightMatsRef} glow="#ffbe5c" />
      <TintedGlb stem="house-door-flare" matsOutRef={flareMatsRef} glow="#ffa63d" />
      {SPARKS.map(({ id, foot, tilt }, i) => (
        <group
          key={id}
          ref={(el) => {
            sparkRefs.current[i] = el
          }}
          position={foot}
          rotation={[tilt, 0, 0]}
          visible={false}
        >
          <TintedGlb
            stem="house-door-motes"
            matsOutRef={i === 0 ? doorSparkMats : chimneySparkMats}
            glow="#ffbe5c"
          />
        </group>
      ))}
    </>
  )
}
