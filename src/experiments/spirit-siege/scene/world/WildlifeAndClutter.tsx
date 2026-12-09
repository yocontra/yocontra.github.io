import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'

/** Subtle Trio of Articulated Night Bats gliding lazily around the high roofline & outer rim. */
export function CirclingNightBats({ center }: { center: [number, number, number] }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const bats = useMemo(
    () => [
      {
        id: 'center',
        phase: 0.4,
        radiusX: 5.2,
        radiusZ: 4.0,
        height: 8.6,
        speed: 0.3,
        flapSpeed: 8.8,
        scale: 0.78,
        useCenter: true,
      },
      {
        id: 'rim-a',
        phase: 2.5,
        radiusX: 18.5,
        radiusZ: 12.6,
        height: 7.4,
        speed: -0.22,
        flapSpeed: 8.2,
        scale: 0.82,
        useCenter: false,
      },
      {
        id: 'rim-b',
        phase: 4.7,
        radiusX: 20.5,
        radiusZ: 13.8,
        height: 8.2,
        speed: -0.19,
        flapSpeed: 9.2,
        scale: 0.76,
        useCenter: false,
      },
    ],
    [],
  )

  const batRefs = useRef<(Group | null)[]>([])
  const wingLRefs = useRef<(Group | null)[]>([])
  const wingRRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < bats.length; i++) {
      const b = bats[i]
      const grp = batRefs.current[i]
      if (!grp) {
        continue
      }
      const a = t * b.speed + b.phase
      const cx = b.useCenter ? center[0] : 0
      const cz = b.useCenter ? center[2] : -2
      const x = cx + Math.sin(a) * b.radiusX
      const z = cz + Math.cos(a) * b.radiusZ
      const y = b.height + Math.sin(t * 1.7 + b.phase) * 0.45
      const dx = Math.cos(a) * b.radiusX * b.speed
      const dz = -Math.sin(a) * b.radiusZ * b.speed

      grp.position.set(x, y, z)
      grp.rotation.y = Math.atan2(dx, dz) + Math.PI
      grp.rotation.z = Math.sin(a) * 0.22

      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.68
      const wL = wingLRefs.current[i]
      const wR = wingRRefs.current[i]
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
      {bats.map((b, i) => (
        <group
          key={b.id}
          scale={b.scale}
          ref={(el) => {
            batRefs.current[i] = el
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <capsuleGeometry args={[0.075, 0.14, 6, 10]} />
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#242938"
              roughness={0.85}
              metalness={0}
            />
          </mesh>
          <mesh position={[-0.045, 0.085, -0.06]} rotation={[0.15, 0, 0.2]} raycast={() => null}>
            <coneGeometry args={[0.028, 0.09, 8]} />
            <meshStandardMaterial map={assets.velvetTex} color="#242938" roughness={0.85} />
          </mesh>
          <mesh position={[0.045, 0.085, -0.06]} rotation={[0.15, 0, -0.2]} raycast={() => null}>
            <coneGeometry args={[0.028, 0.09, 8]} />
            <meshStandardMaterial map={assets.velvetTex} color="#242938" roughness={0.85} />
          </mesh>
          <group
            ref={(el) => {
              wingLRefs.current[i] = el
            }}
            position={[-0.05, 0.01, 0]}
          >
            <mesh
              geometry={assets.batWingGeom}
              rotation={[Math.PI / 2, Math.PI, 0]}
              raycast={() => null}
            >
              <meshStandardMaterial
                map={assets.velvetTex}
                color="#30364a"
                roughness={0.8}
                metalness={0}
              />
            </mesh>
          </group>
          <group
            ref={(el) => {
              wingRRefs.current[i] = el
            }}
            position={[0.05, 0.01, 0]}
          >
            <mesh geometry={assets.batWingGeom} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <meshStandardMaterial
                map={assets.velvetTex}
                color="#30364a"
                roughness={0.8}
                metalness={0}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/** Six Mid-Poly Perched Manor Ravens with articulated head turns. */
export function PerchedRavens({ seed }: { seed: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const headRefs = useRef<(Group | null)[]>([])
  const spots: { id: string; pos: [number, number, number]; rotY: number; phase: number }[] =
    useMemo(
      () => [
        { id: 'r1', pos: [-14, 1.51, -11.6], rotY: 0.35, phase: 0.4 },
        { id: 'r2', pos: [-6, 1.51, -11.6], rotY: 0.25, phase: 1.5 },
        { id: 'r3', pos: [2, 1.51, -11.6], rotY: -0.3, phase: 2.3 },
        { id: 'r4', pos: [10, 1.51, -11.6], rotY: -0.45, phase: 4.1 },
        { id: 'r5', pos: [14, 1.51, -11.6], rotY: -0.55, phase: 3.1 },
        {
          id: 'sign',
          pos: [-19.2, getTerrainHeightAt(seed, -19.2, 6.8) + 2.51, 6.8],
          rotY: 1.15,
          phase: 5.0,
        },
      ],
      [seed],
    )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < spots.length; i++) {
      const h = headRefs.current[i]
      if (!h) {
        continue
      }
      const turn = Math.sin(t * 0.8 + spots[i].phase)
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
      {spots.map((sp, i) => (
        <group key={sp.id} position={sp.pos} rotation={[0, sp.rotY, 0]}>
          <mesh
            geometry={assets.ravenBodyGeom}
            position={[0, 0.18, 0]}
            rotation={[0.42, 0, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#1d2236"
              roughness={0.74}
              metalness={0.12}
            />
          </mesh>
          {[-0.1, 0.1].map((wx) => (
            <mesh
              key={`rw-${wx}`}
              position={[wx, 0.18, -0.02]}
              rotation={[0.45, wx < 0 ? -0.15 : 0.15, wx < 0 ? 0.2 : -0.2]}
              castShadow
            >
              <capsuleGeometry args={[0.045, 0.16, 6, 8]} />
              <meshStandardMaterial
                map={assets.velvetTex}
                color="#262d45"
                roughness={0.76}
                metalness={0.12}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.08, -0.22]} rotation={[1.05, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.03, 0.24, 8]} />
            <meshStandardMaterial map={assets.velvetTex} color="#1d2236" roughness={0.78} />
          </mesh>
          <group
            ref={(el) => {
              headRefs.current[i] = el
            }}
            position={[0, 0.34, 0.1]}
          >
            <mesh castShadow>
              <sphereGeometry args={[0.08, 12, 10]} />
              <meshStandardMaterial map={assets.velvetTex} color="#20253b" roughness={0.72} />
            </mesh>
            <mesh position={[0, -0.012, 0.11]} rotation={[Math.PI / 2 + 0.12, 0, 0]}>
              <coneGeometry args={[0.032, 0.14, 8]} />
              <meshStandardMaterial map={assets.boneTex} color="#475569" roughness={0.5} />
            </mesh>
            {[-0.058, 0.058].map((ex) => (
              <mesh key={`re-${ex}`} position={[ex, 0.015, 0.038]}>
                <sphereGeometry args={[0.015, 8, 8]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  )
}

/** Curved Cast-Iron Manor Park Benches + Orbiting Luna Moths around streetlamps. */
export function EstateBenchesAndMoths({ tileLayout }: { tileLayout: MapTileLayout }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mothRefs = useRef<(Mesh | null)[]>([])

  const lampPositions = useMemo(
    () => tileLayout.props.filter((p) => p.kind === 'lamp').map((p) => ({ x: p.x, z: p.z })),
    [tileLayout.props],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let idx = 0; idx < lampPositions.length; idx++) {
      const lp = lampPositions[idx]
      for (let m = 0; m < 3; m++) {
        const mesh = mothRefs.current[idx * 3 + m]
        if (!mesh) {
          continue
        }
        const ang = t * (2.4 + m * 1.1) + idx * 1.9 + m * 2.1
        const rad = 0.42 + Math.sin(t * 3.5 + m) * 0.14
        mesh.position.set(
          lp.x + Math.cos(ang) * rad,
          2.45 + Math.sin(t * 4.2 + idx + m) * 0.2,
          lp.z + Math.sin(ang) * rad,
        )
        mesh.rotation.set(Math.sin(t * 14 + m) * 0.4, -ang, 0)
      }
    }
  })

  return (
    <group>
      {[-7, 7].map((bx) => (
        <group key={`bn-${bx}`} position={[bx, 0, 12.35]} rotation={[0, Math.PI, 0]}>
          {[-0.72, 0.72].map((lx) => (
            <mesh
              key={`bl-${lx}`}
              geometry={assets.benchSideGeom}
              position={[lx, 0.44, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              castShadow
            >
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#283145"
                metalness={0.6}
                roughness={0.44}
              />
            </mesh>
          ))}
          {[-0.14, 0.02, 0.18].map((sz) => (
            <mesh key={`sp-${sz}`} position={[0, 0.42, sz]} castShadow receiveShadow>
              <boxGeometry args={[1.56, 0.045, 0.12]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
            </mesh>
          ))}
          {[0.64, 0.8].map((by, bi) => (
            <mesh
              key={`bp-${by}`}
              position={[0, by, -0.22 - bi * 0.02]}
              rotation={[0.16, 0, 0]}
              castShadow
            >
              <boxGeometry args={[1.56, 0.11, 0.045]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
            </mesh>
          ))}
        </group>
      ))}

      {lampPositions.map((lp, idx) =>
        [0, 1, 2].map((m) => (
          <mesh
            key={`mt-${lp.x}-${lp.z}-${m}`}
            geometry={assets.mothGeom}
            ref={(el) => {
              mothRefs.current[idx * 3 + m] = el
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
