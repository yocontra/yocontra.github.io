import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

type BatDef = readonly [string, number, number, number, number, number, number, number, boolean]
const BATS: readonly BatDef[] = [
  ['center', 0.4, 5.2, 4.0, 8.6, 0.3, 8.8, 0.78, true],
  ['rim-a', 2.5, 18.5, 12.6, 7.4, -0.22, 8.2, 0.82, false],
  ['rim-b', 4.7, 20.5, 13.8, 8.2, -0.19, 9.2, 0.76, false],
]

export function CirclingNightBats({ center }: { center: [number, number, number] }) {
  const assets = getSharedModelAssets()
  const batRefs = useRef<(Group | null)[]>([])
  const wingLRefs = useRef<(Group | null)[]>([])
  const wingRRefs = useRef<(Group | null)[]>([])
  const m = P.mt('bd=velvet:c=#242938,r=.85,m=0 | wg=velvet:c=#30364a,r=.8,m=0')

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
          {P.m(m)`
            p 0.075,0.14,6,10 | - | bd | ${P.HPI},0,0
            ${P.s((s) => `n 0.028,0.09,8 | ${s * 0.045},0.085,-0.06 | bd | 0.15,0,${-s * 0.2}`)}
          `}
          {P.SIGNS.map((s) => (
            <group
              key={s}
              ref={(el) => {
                ;(s < 0 ? wingLRefs : wingRRefs).current[i] = el
              }}
              position={[s * 0.05, 0.01, 0]}
            >
              <P.Gm g={assets.batWingGeom} rot={[P.HPI, s < 0 ? Math.PI : 0, 0]} mat={m.wg} />
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

export function PerchedRavens({ seed }: { seed: number }) {
  const assets = getSharedModelAssets()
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
  const m = P.mt(
    'body=velvet:c=#1d2236,r=.74,m=.12 | wing=velvet:c=#262d45,r=.76,m=.12 | tail=velvet:c=#1d2236,r=.78 | head=velvet:c=#20253b,r=.72 | beak=bn:c=#475569,r=.5',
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
      } else {
        h.rotation.y = turn < -0.52 ? -0.5 : 0
      }
      h.rotation.z = turn > 0.72 ? 0.16 : 0
    }
  })

  return (
    <group>
      {spots.map(([id, pos, rotY], i) => (
        <group key={id} position={pos} rotation={[0, rotY, 0]}>
          {P.m(m)`
            g ${assets.ravenBodyGeom} | 0,0.18,0 | body | 0.42,0,0 | 1
            ${P.s((s) => `p 0.045,0.16,6,8 | ${s * 0.1},0.18,-0.02 | wing | 0.45,${s * 0.15},${-s * 0.2} | 1`)}
            c 0.09,0.03,0.24,8 | 0,0.08,-0.22 | tail | 1.05,0,0
          `}
          <group
            ref={(el) => {
              headRefs.current[i] = el
            }}
            position={[0, 0.34, 0.1]}
          >
            {P.m(m)`
              s 0.08,12,10 | - | head | - | 1
              n 0.032,0.14,8 | 0,-0.012,0.11 | beak | ${P.HPI + 0.12},0,0
              ${P.s((s) => `bs 0.015,8,8 | ${s * 0.058},0.015,0.038 | #fef08a`)}
            `}
          </group>
        </group>
      ))}
    </group>
  )
}

export function EstateBenchesAndMoths({ tileLayout }: { tileLayout: MapTileLayout }) {
  const assets = getSharedModelAssets()
  const mothRefs = useRef<(Mesh | null)[]>([])
  const lampPositions = useMemo(
    () => tileLayout.props.filter((p) => p.kind === 'lamp').map((p) => ({ x: p.x, z: p.z })),
    [tileLayout.props],
  )
  const m = P.mt('ir=ir:c=#283145,m=.6,r=.44 | wd=wd:r=.86')

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let idx = 0; idx < lampPositions.length; idx++) {
      const lp = lampPositions[idx]
      for (let k = 0; k < 3; k++) {
        const mesh = mothRefs.current[idx * 3 + k]
        if (!mesh) {
          continue
        }
        const [ang, rad] = [
          t * (2.4 + k * 1.1) + idx * 1.9 + k * 2.1,
          0.42 + Math.sin(t * 3.5 + k) * 0.14,
        ]
        mesh.position.set(
          lp.x + Math.cos(ang) * rad,
          2.45 + Math.sin(t * 4.2 + idx + k) * 0.2,
          lp.z + Math.sin(ang) * rad,
        )
        mesh.rotation.set(Math.sin(t * 14 + k) * 0.4, -ang, 0)
      }
    }
  })

  return (
    <group>
      {[-7, 7].map((bx) => (
        <group key={`bn-${bx}`} position={[bx, 0, 12.35]} rotation={[0, Math.PI, 0]}>
          {P.m(m)`
            ${[-0.72, 0.72].map((lx) => P.t`g ${assets.benchSideGeom} | ${lx},0.44,0 | ir | 0,${-P.HPI},0 | 1`)}
            ${[-0.14, 0.02, 0.18].map((sz) => `b 1.56,0.045,0.12 | 0,0.42,${sz} | wd | - | 3`)}
            ${[0.64, 0.8].map((by, bi) => `b 1.56,0.11,0.045 | 0,${by},${-0.22 - bi * 0.02} | wd | 0.16,0,0 | 1`)}
          `}
        </group>
      ))}
      {lampPositions.map((lp, idx) =>
        [0, 1, 2].map((k) => (
          <mesh
            key={`mt-${lp.x}-${lp.z}-${k}`}
            geometry={assets.mothGeom}
            ref={(el) => {
              mothRefs.current[idx * 3 + k] = el
            }}
            scale={0.85}
            raycast={() => null}
          >
            <meshBasicMaterial color="#fef9c3" transparent opacity={0.85} />
          </mesh>
        )),
      )}
    </group>
  )
}
