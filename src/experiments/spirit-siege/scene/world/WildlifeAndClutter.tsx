import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { MapTileLayout } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'

type BatDef = readonly [string, number, number, number, number, number, number, number, boolean]
const BATS: readonly BatDef[] = [
  ['center', 0.4, 5.2, 4.0, 8.6, 0.3, 8.8, 0.78, true],
  ['rim-a', 2.5, 18.5, 12.6, 7.4, -0.22, 8.2, 0.82, false],
  ['rim-b', 4.7, 20.5, 13.8, 8.2, -0.19, 9.2, 0.76, false],
]

export function CirclingNightBats({ center }: { center: [number, number, number] }) {
  const batRefs = useRef<(Group | null)[]>([])
  const wingLRefs = useRef<(Group | null)[]>([])
  const wingRRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < BATS.length; i++) {
      const [, phase, rx, rz, h, speed, flapRate, , useCenter] = BATS[i]
      const grp = batRefs.current[i]
      if (!grp) {
        continue
      }
      const a = t * speed + phase
      grp.position.set(
        (useCenter ? center[0] : 0) + Math.sin(a) * rx,
        h + Math.sin(t * 1.7 + phase) * 0.45,
        (useCenter ? center[2] : -2) + Math.cos(a) * rz,
      )
      grp.rotation.y = Math.atan2(Math.cos(a) * rx * speed, -Math.sin(a) * rz * speed) + Math.PI
      grp.rotation.z = Math.sin(a) * 0.22
      const flap = Math.sin(t * flapRate + phase) * 0.68
      const [wL, wR] = [wingLRefs.current[i], wingRRefs.current[i]]
      if (wL) {
        wL.rotation.z = flap
      }
      if (wR) {
        wR.rotation.z = -flap
      }
    }
  })

  return (
    <group>
      {BATS.map(([id, , , , , , , scale], i) => (
        <group
          key={id}
          scale={scale}
          ref={(el) => {
            batRefs.current[i] = el
          }}
        >
          <GlbModel stem="night-bat-body" castShadow={false} receiveShadow={false} disableRaycast />
          <group
            ref={(el) => {
              wingLRefs.current[i] = el
            }}
            position={[-0.05, 0.01, 0]}
          >
            <GlbModel
              stem="night-bat-wing-l"
              castShadow={false}
              receiveShadow={false}
              disableRaycast
            />
          </group>
          <group
            ref={(el) => {
              wingRRefs.current[i] = el
            }}
            position={[0.05, 0.01, 0]}
          >
            <GlbModel
              stem="night-bat-wing-r"
              castShadow={false}
              receiveShadow={false}
              disableRaycast
            />
          </group>
        </group>
      ))}
    </group>
  )
}

export function PerchedRavens({ seed }: { seed: number }) {
  const headRefs = useRef<(Group | null)[]>([])
  const spots = useMemo(
    () =>
      [
        ['r1', [-14, 1.51, -11.6], 0.35, 0.4],
        ['r2', [-6, 1.51, -11.6], 0.25, 1.5],
        ['r3', [2, 1.51, -11.6], -0.3, 2.3],
        ['r4', [10, 1.51, -11.6], -0.45, 4.1],
        ['r5', [14, 1.51, -11.6], -0.55, 3.1],
        ['sign', [-19.2, getTerrainHeightAt(seed, -19.2, 6.8) + 2.51, 6.8], 1.15, 5.0],
      ] as const,
    [seed],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < spots.length; i++) {
      const h = headRefs.current[i]
      if (!h) {
        continue
      }
      const turn = Math.sin(t * 0.8 + spots[i][3])
      if (turn > 0.52) {
        h.rotation.y = 0.55
      } else if (turn < -0.52) {
        h.rotation.y = -0.5
      } else {
        h.rotation.y = 0
      }
      h.rotation.z = turn > 0.72 ? 0.16 : 0
    }
  })

  return (
    <group>
      {spots.map(([id, pos, rotY], i) => (
        <group key={id} position={pos} rotation={[0, rotY, 0]}>
          <GlbModel stem="raven-body" castShadow={false} receiveShadow={false} disableRaycast />
          <group
            ref={(el) => {
              headRefs.current[i] = el
            }}
            position={[0, 0.34, 0.1]}
          >
            <GlbModel stem="raven-head" castShadow={false} receiveShadow={false} disableRaycast />
          </group>
        </group>
      ))}
    </group>
  )
}

export function EstateBenchesAndMoths({ tileLayout }: { tileLayout: MapTileLayout }) {
  const mothRefs = useRef<(Group | null)[]>([])
  const lampPositions = useMemo(
    () => tileLayout.props.filter((p) => p.kind === 'lamp').map((p) => ({ x: p.x, z: p.z })),
    [tileLayout.props],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let idx = 0; idx < lampPositions.length; idx++) {
      const lp = lampPositions[idx]
      for (let k = 0; k < 3; k++) {
        const grp = mothRefs.current[idx * 3 + k]
        if (!grp) {
          continue
        }
        const [ang, rad] = [
          t * (2.4 + k * 1.1) + idx * 1.9 + k * 2.1,
          0.42 + Math.sin(t * 3.5 + k) * 0.14,
        ]
        grp.position.set(
          lp.x + Math.cos(ang) * rad,
          2.45 + Math.sin(t * 4.2 + idx + k) * 0.2,
          lp.z + Math.sin(ang) * rad,
        )
        grp.rotation.set(Math.sin(t * 14 + k) * 0.4, -ang, 0)
      }
    }
  })

  return (
    <group>
      {[-7, 7].map((bx) => (
        <group key={`bn-${bx}`} position={[bx, 0, 12.35]} rotation={[0, Math.PI, 0]}>
          <GlbModel stem="estate-bench" castShadow receiveShadow disableRaycast />
        </group>
      ))}
      {lampPositions.map((lp, idx) =>
        [0, 1, 2].map((k) => (
          <group
            key={`mt-${lp.x}-${lp.z}-${k}`}
            ref={(el) => {
              mothRefs.current[idx * 3 + k] = el
            }}
            scale={0.85}
          >
            <GlbModel stem="lamp-moth" castShadow={false} receiveShadow={false} disableRaycast />
          </group>
        )),
      )}
    </group>
  )
}
