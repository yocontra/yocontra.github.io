import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Group, MathUtils, type Mesh } from 'three'
import type { MatStdProps } from '../../../shared/scene/meshParts.tsx'
import type {
  BonusShardMote,
  EctoplasmSpill,
  ServedCupEffect,
  SpectralRiftEffect,
  TeaType,
} from '../../types.ts'
import { env as e, GroupParts, type PartSpec } from '../environment/envMaterials.tsx'
import { useMoonbellModel } from '../modelLoader.ts'
import {
  createEctoplasmShaderMaterial,
  createRiftVortexShaderMaterial,
  createSoftLightPoolMaterial,
} from '../shaders.ts'

const SHARD_PARTS: readonly PartSpec[] = [
  e.oct(undefined, 0.24, { ...e.glow('#fde047', '#f59e0b', 1.8, 0.2), metalness: 0.65 }),
  e.tor(undefined, [0.36, 0.022, 5, 16], e.glow('#5eead4', '#2dd4bf', 1.4, 0.24), e.rxp90),
]

export const SpiritOfferingModel = React.memo(
  ({ type, scale = 1, blessed = false }: { type: TeaType; scale?: number; blessed?: boolean }) => {
    const file = blessed ? `${type}-blessed.glb` : `${type}.glb`
    const model = useMoonbellModel(file)
    return (
      <group scale={scale}>
        <primitive object={model} />
      </group>
    )
  },
)

const MOTE_RING = e.fade('#fbbf24', 0.72, { side: DoubleSide, depthWrite: true })

export function BonusShardMoteMesh({ mote }: { mote: BonusShardMote; key?: React.Key }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const t = clock.getElapsedTime() + mote.id * 1.1
    ref.current.position.set(mote.x, 0.72 + Math.sin(t * 4.5) * 0.16, mote.z)
    ref.current.rotation.y = t * 2.4
    ref.current.scale.setScalar(Math.min(1, mote.age * 4))
  })
  return (
    <GroupParts
      parts={[e.b(['rng', [0.34, 0.5, 18]], MOTE_RING, [mote.x, 0.035, mote.z], e.rxp90)]}
    >
      <GroupParts gRef={ref} pos={[mote.x, 0.72, mote.z]} parts={SHARD_PARTS} />
    </GroupParts>
  )
}

export function ServedTeaTableProp({
  cup,
  tablePos,
}: {
  cup: ServedCupEffect
  tablePos: [number, number, number]
  key?: React.Key
}) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    const elapsed = Math.max(0, cup.maxLife - cup.life)
    const flyU = Math.min(1, elapsed / 0.28)
    const ease = 1 - (1 - flyU) ** 2.4
    const lt = Math.max(0, elapsed - 0.28)
    const squash = lt < 0.26 ? Math.sin((lt / 0.26) * Math.PI * 2) * 0.16 * (1 - lt / 0.26) : 0
    const fade = Math.min(1, cup.life * 2.2)
    ref.current.position.set(
      MathUtils.lerp(cup.fromPos[0], tablePos[0] - 0.34, ease),
      MathUtils.lerp(cup.fromPos[1], 0.94, ease) + Math.sin(flyU * Math.PI) * 0.62,
      MathUtils.lerp(cup.fromPos[2], tablePos[2] + 0.18, ease),
    )
    ref.current.scale.set((1 + squash) * fade, (1 - squash) * fade, (1 + squash) * fade)
    ref.current.rotation.y = clock.getElapsedTime() * 1.4
  })
  return (
    <group ref={ref} position={cup.fromPos}>
      <SpiritOfferingModel type={cup.tea} scale={0.95} blessed={Boolean(cup.blessed)} />
    </group>
  )
}

const BUBBLE_MAT = e.glow('#a7f3d0', '#34d399', 1.1, { transparent: true, opacity: 0.85 })

export function EctoplasmSpillMesh({
  spill,
  targeted = false,
}: {
  spill: EctoplasmSpill
  targeted?: boolean
  key?: React.Key
}) {
  const groupRef = useRef<Group>(null)
  const bubbleARef = useRef<Mesh>(null)
  const bubbleBRef = useRef<Mesh>(null)
  const ectoMat = useMemo(() => createEctoplasmShaderMaterial(spill.id * 1.73), [spill.id])
  useEffect(() => () => ectoMat.dispose(), [ectoMat])

  useFrame(({ clock }) => {
    const now = clock.getElapsedTime()
    const t = now + spill.id * 1.3
    ectoMat.uniforms.uTime.value = now
    ectoMat.uniforms.uTargeted.value = targeted ? 1.0 : 0.0
    if (groupRef.current) {
      const [grow, pulse] = [Math.min(1, spill.age * 3.8), 1 + Math.sin(t * 3.2) * 0.04]
      groupRef.current.scale.set(grow * pulse, 1, grow * (2 - pulse))
    }
    for (const [ref, speed, phase, maxR] of [
      [bubbleARef, 0.85, 0, 0.125],
      [bubbleBRef, 0.72, 0.5, 0.1],
    ] as const) {
      if (ref.current) {
        const p = (t * speed + phase) % 1
        ref.current.position.y = 0.05 + p * (speed === 0.85 ? 0.24 : 0.22)
        ref.current.scale.setScalar(Math.sin(p * Math.PI) * maxR)
      }
    }
  })

  const poolSize = spill.radius * 2.55
  return (
    <GroupParts
      gRef={groupRef}
      pos={[spill.x, 0.052, spill.z]}
      parts={[
        e.plane(undefined, [poolSize, poolSize], undefined, {
          rot: [-Math.PI / 2, 0, spill.id * 1.1],
          renderOrder: 4,
          material: ectoMat,
        }),
        e.sph([-0.22, 0.08, 0.14], [1, 10, 10], BUBBLE_MAT, { ref: bubbleARef }),
        e.sph([0.26, 0.08, -0.18], [1, 10, 10], BUBBLE_MAT, { ref: bubbleBRef }),
      ]}
    />
  )
}

function riftOpen(u: number): number {
  if (u < 0.22) {
    return 1 - (1 - u / 0.22) ** 3
  }
  return u > 0.72 ? Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2) : 1
}

function portalParts(
  rift: SpectralRiftEffect,
  ringARef: React.RefObject<Mesh | null>,
  ringBRef: React.RefObject<Mesh | null>,
  vortexMat: ReturnType<typeof createRiftVortexShaderMaterial>,
): PartSpec[] {
  const mkB = (opacity: number) => e.fade(rift.color, opacity, { side: DoubleSide })
  if (rift.kind === 'rift') {
    return [
      e.cir(undefined, [0.92, 28], undefined, { scale: [0.62, 1.26, 1], material: vortexMat }),
      e.tor(undefined, [0.92, 0.055, 10, 32], e.glow(rift.color, rift.color, 1.7, 0.2), {
        ref: ringARef,
        scale: [0.62, 1.26, 1],
      }),
      e.b(['rng', [0.88, 0.96, 28]], mkB(0.55), undefined, {
        ref: ringBRef,
        scale: [0.78, 1.38, 1],
      }),
    ]
  }
  if (rift.kind === 'ascend') {
    return [
      e.b(['cyl', [0.42, 0.72, 2.8, 20, 1, true]], mkB(0.22), [0, 1.4, 0]),
      e.b(['rng', [0.55, 0.78, 28]], mkB(0.8), [0, 0.05, 0], { rot: e.rx90, ref: ringARef }),
      e.tor([0, 0.35, 0], [0.56, 0.035, 8, 24], e.glow('#fbbf24', '#f59e0b', 1.65), {
        rot: e.rx90,
        ref: ringBRef,
      }),
    ]
  }
  return [
    e.cir(undefined, [0.96, 28], undefined, { rot: e.rx90, renderOrder: 6, material: vortexMat }),
    e.b(['rng', [0.68, 0.94, 28]], mkB(0.8), [0, 0.015, 0], { rot: e.rx90, ref: ringARef }),
    e.b(['rng', [0.32, 0.48, 24]], mkB(0.65), [0, 0.025, 0], { rot: e.rx90, ref: ringBRef }),
  ]
}

export function SpectralRiftPortalMesh({ rift }: { rift: SpectralRiftEffect; key?: React.Key }) {
  const rootRef = useRef<Group>(null)
  const ringARef = useRef<Mesh>(null)
  const ringBRef = useRef<Mesh>(null)
  const shardsRef = useRef<Group>(null)
  const vortexMat = useMemo(() => createRiftVortexShaderMaterial(rift.color), [rift.color])
  const groundPoolMat = useMemo(() => createSoftLightPoolMaterial(rift.color, 0.34), [rift.color])
  useEffect(
    () => () => {
      vortexMat.dispose()
      groundPoolMat.dispose()
    },
    [vortexMat, groundPoolMat],
  )

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) {
      return
    }
    const t = clock.getElapsedTime()
    vortexMat.uniforms.uTime.value = t
    const u = Math.min(1, Math.max(0, rift.age / Math.max(0.1, rift.duration)))
    const open = riftOpen(u)
    if (rift.kind === 'rift') {
      g.scale.set(
        open * (0.68 + Math.sin(t * 9) * 0.04),
        Math.min(1, open * 1.35),
        open * (0.68 + Math.sin(t * 9) * 0.04),
      )
    } else if (rift.kind === 'ascend') {
      g.position.set(rift.x, rift.y + u * 1.6 * 0.4, rift.z)
      g.scale.set(open, 0.4 + open * 1.2, open)
    } else {
      g.scale.set(open, 1, open)
    }
    if (ringARef.current) {
      ringARef.current.rotation.z = t * 3.2
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 2.4
      if (rift.kind === 'ascend') {
        ringBRef.current.position.y = 0.25 + u * 2.1
      }
    }
    if (shardsRef.current) {
      shardsRef.current.rotation.z = t * 2.1
    }
  })

  const shardMat: MatStdProps = { color: rift.color, emissive: rift.color, emissiveIntensity: 1.8 }
  const isRift = rift.kind === 'rift'
  const rootPos: readonly [number, number, number] =
    isRift || rift.kind === 'ascend' ? [rift.x, rift.y, rift.z] : [rift.x, rift.y + 0.072, rift.z]

  return (
    <group>
      <mesh
        position={[rift.x, 0.025, rift.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={groundPoolMat}
        renderOrder={1}
      >
        <planeGeometry args={[2.8, 2.8]} />
      </mesh>
      <GroupParts
        gRef={rootRef}
        pos={rootPos}
        rot={isRift ? [0, rift.yaw, 0] : undefined}
        parts={portalParts(rift, ringARef, ringBRef, vortexMat)}
      >
        {isRift ? (
          <GroupParts
            gRef={shardsRef}
            parts={e
              .ringA(6)
              .map((a) =>
                e.oct([Math.cos(a) * 0.66, Math.sin(a) * 1.2, 0.04], 0.075, shardMat, [0, 0, a]),
              )}
          />
        ) : null}
      </GroupParts>
    </group>
  )
}
