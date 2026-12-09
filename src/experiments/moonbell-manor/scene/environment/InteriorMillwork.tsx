import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { CanvasTexture, Group } from 'three'
import { createScrollCorbelGeometry } from '../geometries/architecture.ts'
import { createOpenBookGeometry } from '../geometries/furniture.ts'
import {
  createQuillFeatherGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { createSpellbookPageTexture, createSteamerTrunkTexture } from '../textures/decor.ts'

const OAK_LOG_STACK: readonly { pos: [number, number, number]; idx: number }[] = [
  { pos: [0, 0.16, 0], idx: 0 },
  { pos: [0, 0.16, 0.16], idx: 1 },
  { pos: [0, 0.16, -0.16], idx: 2 },
  { pos: [0, 0.3, 0.08], idx: 3 },
  { pos: [0, 0.3, -0.08], idx: 4 },
  { pos: [0, 0.42, 0], idx: 5 },
]

const FIRESIDE_TOOLS: readonly { x: number; hasBlade: boolean }[] = [
  { x: -0.08, hasBlade: false },
  { x: 0.08, hasBlade: true },
]

/** Wrought-iron Fireplace Tools Stand, Split Firewood Log Cradle & Textured Braided Hearth Rug. */
export function FireplaceFiresideAccessories({ runnerTex }: { runnerTex: CanvasTexture }) {
  return (
    <group>
      <mesh position={[0, 0.018, -6.24]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.92, 28, 0, Math.PI]} />
        <meshStandardMaterial map={runnerTex} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.022, -6.24]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.88, 28, 1, 0, Math.PI]} />
        <meshStandardMaterial color="#92400e" roughness={0.95} />
      </mesh>

      <group position={[2.22, 0, -7.12]}>
        <mesh position={[0, 0.03, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.21, 0.06, 14]} />
          <meshStandardMaterial color="#211c2b" metalness={0.82} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 1.06, 8]} />
          <meshStandardMaterial color="#211c2b" metalness={0.82} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.1, 0]}>
          <torusGeometry args={[0.065, 0.016, 8, 16]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
        </mesh>
        {FIRESIDE_TOOLS.map((tool) => (
          <group key={`tool-${tool.x}`} position={[tool.x, 0.5, 0.05]}>
            <mesh>
              <cylinderGeometry args={[0.012, 0.012, 0.84, 6]} />
              <meshStandardMaterial color="#252030" metalness={0.82} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.022, 0.018, 0.12, 8]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
            </mesh>
            {tool.hasBlade ? (
              <mesh position={[0, -0.44, 0]}>
                <boxGeometry args={[0.12, 0.14, 0.02]} />
                <meshStandardMaterial color="#252030" metalness={0.8} roughness={0.38} />
              </mesh>
            ) : null}
          </group>
        ))}
      </group>

      <group position={[-2.28, 0, -7.12]} rotation={[0, 0.25, 0]}>
        {[-0.22, 0.22].map((lx) => (
          <mesh key={lx} position={[lx, 0.24, 0]} rotation={[0, Math.PI / 2, Math.PI]}>
            <torusGeometry args={[0.26, 0.024, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#211c2b" metalness={0.82} roughness={0.35} />
          </mesh>
        ))}
        {OAK_LOG_STACK.map(({ pos, idx }) => (
          <mesh
            key={`log-${idx}-${pos[1]}-${pos[2]}`}
            position={pos}
            rotation={[0, 0.08 * (idx - 2), Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.075, 0.082, 0.68, 8]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#4d2b18' : '#3d2113'} roughness={0.92} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const PILASTER_ZS = [-5.35, -0.35, 4.15]
const SCONCE_ZS = [-5.35, 4.15]
const HERB_XS: readonly { hx: number; idx: number }[] = [
  { hx: -2.8, idx: 0 },
  { hx: 3.28, idx: 1 },
  { hx: -6.15, idx: 2 },
]
const HERB_SPRIG_ANGLES = [0, 1, 2, 3, 4].map((si) => ({ si, a: (si / 5) * Math.PI * 2 }))

/** Overhead Hand-Hewn Wall Timber Beams, Sculpted S-Scroll Corbels, Fluted Pilasters & Hanging Herb Bundles. */
export function VictorianMillworkAndBeams({
  woodTex,
  woodBump,
}: {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const herbRefs = useRef<(Group | null)[]>([])
  const { sconceBracketGeo, corbelGeo } = useMemo(
    () => ({
      sconceBracketGeo: createTaperedTube({
        points: [
          [0, -0.16, 0],
          [0, -0.05, 0.18],
          [0, 0.08, 0.24],
        ],
        radiusStart: 0.026,
        radiusEnd: 0.018,
        tubularSegments: 12,
        radialSegments: 8,
      }),
      corbelGeo: createScrollCorbelGeometry(),
    }),
    [],
  )

  useEffect(
    () => () => {
      sconceBracketGeo.dispose()
      corbelGeo.dispose()
    },
    [sconceBracketGeo, corbelGeo],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const list = herbRefs.current
    for (let i = 0; i < list.length; i++) {
      const g = list[i]
      if (!g) {
        continue
      }
      g.rotation.z = Math.sin(t * 1.4 + i * 1.7) * 0.05
    }
  })

  return (
    <group>
      <mesh position={[0, 4.35, -7.36]} castShadow>
        <boxGeometry args={[16.2, 0.3, 0.36]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.72} />
      </mesh>
      <mesh position={[-7.74, 4.02, 0]} castShadow>
        <boxGeometry args={[0.34, 0.28, 15.2]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.72} />
      </mesh>
      <mesh position={[7.74, 4.02, 0]} castShadow>
        <boxGeometry args={[0.34, 0.28, 15.2]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.72} />
      </mesh>

      {PILASTER_ZS.map((pz) =>
        ([-7.85, 7.85] as const).map((wx) => (
          <group key={`pilaster-${wx}-${pz}`} position={[wx, 0, pz]}>
            <mesh position={[0, 2.02, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.12, 4.02, 8]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.64}
              />
            </mesh>
            <mesh
              geometry={corbelGeo}
              position={[wx < 0 ? 0.04 : -0.04, 3.7, 0]}
              rotation={[0, wx < 0 ? 0 : Math.PI, 0]}
              castShadow
            >
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.62}
              />
            </mesh>
          </group>
        )),
      )}

      {SCONCE_ZS.map((sz) =>
        ([-7.76, 7.76] as const).map((wx) => (
          <group
            key={`sconce-${wx}-${sz}`}
            position={[wx, 2.58, sz]}
            rotation={[0, wx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          >
            <mesh>
              <cylinderGeometry args={[0.09, 0.11, 0.22, 10]} />
              <meshStandardMaterial color="#3b2b3d" metalness={0.82} roughness={0.32} />
            </mesh>
            <mesh geometry={sconceBracketGeo} position={[0, 0.02, 0]}>
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.2, 0.24]}>
              <sphereGeometry args={[0.11, 12, 12]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={1.45}
                roughness={0.22}
              />
            </mesh>
          </group>
        )),
      )}

      {HERB_XS.map(({ hx, idx }) => (
        <group
          key={`herb-${hx}`}
          ref={(el) => {
            herbRefs.current[idx] = el
          }}
          position={[hx, 4.18, -7.25]}
        >
          <mesh position={[0, -0.13, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.22, 8]} />
            <meshStandardMaterial color="#854d27" roughness={0.9} />
          </mesh>
          {HERB_SPRIG_ANGLES.map(({ si, a }) => {
            let col: string
            if (idx % 2 === 0) {
              col = si % 2 === 0 ? '#6b428a' : '#4f3269'
            } else {
              col = si % 2 === 0 ? '#2f6656' : '#234f42'
            }
            return (
              <mesh
                key={`sprig-${si}`}
                position={[Math.cos(a) * 0.042, -0.35 - (si % 2) * 0.03, Math.sin(a) * 0.042]}
                rotation={[Math.sin(a) * 0.16, a, -Math.cos(a) * 0.16]}
                castShadow
              >
                <capsuleGeometry args={[0.034, 0.24, 5, 8]} />
                <meshStandardMaterial color={col} roughness={0.88} />
              </mesh>
            )
          })}
          <mesh position={[0, -0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.062, 0.016, 6, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.78} roughness={0.34} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const KEY_XS = [-0.36, -0.22, -0.07, 0.07, 0.22, 0.36]

/** Cozy Entryway Storytelling Vignettes: Guest Ledger Lectern, Hanging Brass Key Rack & Riveted Leather Steamer Trunk. */
export function EntrywayStoryVignettes({
  woodTex,
  woodBump,
}: {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
}) {
  const keysRef = useRef<Group>(null)
  const { bookGeo, pageTex, trunkTex, jarGeo, quillGeo } = useMemo(
    () => ({
      bookGeo: createOpenBookGeometry(),
      pageTex: createSpellbookPageTexture(),
      trunkTex: createSteamerTrunkTexture(),
      jarGeo: createSculptedLathe(
        [
          [0, 0],
          [0.12, 0.01],
          [0.15, 0.1],
          [0.14, 0.22],
          [0.09, 0.29],
          [0.1, 0.33],
        ],
        { curveSteps: 14, radialSegments: 16 },
      ),
      quillGeo: createQuillFeatherGeometry(),
    }),
    [],
  )

  useEffect(
    () => () => {
      bookGeo.dispose()
      pageTex.dispose()
      trunkTex.dispose()
      jarGeo.dispose()
      quillGeo.dispose()
    },
    [bookGeo, pageTex, trunkTex, jarGeo, quillGeo],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (keysRef.current) {
      for (let i = 0; i < keysRef.current.children.length; i++) {
        keysRef.current.children[i].rotation.z = Math.sin(t * 1.8 + i * 0.9) * 0.07
      }
    }
  })

  return (
    <group>
      <group position={[-6.45, 0, 6.25]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.12, 16]} />
          <meshStandardMaterial color="#321b16" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.11, 0.92, 14]} />
          <meshStandardMaterial color="#42241c" roughness={0.6} />
        </mesh>
        <group position={[0, 1.05, 0]} rotation={[0.32, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.82, 0.06, 0.54]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.02}
              roughness={0.52}
            />
          </mesh>
          <mesh position={[0, 0.055, 0]} scale={[0.92, 0.92, 0.92]} castShadow>
            <primitive object={bookGeo} attach="geometry" />
            <meshStandardMaterial map={pageTex} roughness={0.72} />
          </mesh>
          <mesh position={[0.3, 0.06, -0.14]}>
            <cylinderGeometry args={[0.04, 0.05, 0.07, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh geometry={quillGeo} position={[0.31, 0.09, -0.14]} rotation={[0.18, 0.2, -0.26]}>
            <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
          </mesh>
        </group>
      </group>

      <group position={[-7.84, 2.28, 5.38]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.1, 0.58, 0.08]} />
          <meshStandardMaterial color="#3a2019" roughness={0.64} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <boxGeometry args={[0.98, 0.46, 0.02]} />
          <meshStandardMaterial color="#581c36" roughness={0.88} />
        </mesh>
        <group ref={keysRef} position={[0, 0.06, 0.075]}>
          {KEY_XS.map((kx) => (
            <group key={`key-${kx}`} position={[kx, 0, 0]}>
              <mesh position={[0, 0, 0]}>
                <torusGeometry args={[0.032, 0.01, 6, 12]} />
                <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.08, 0]}>
                <cylinderGeometry args={[0.009, 0.009, 0.12, 6]} />
                <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0.02, -0.12, 0]}>
                <boxGeometry args={[0.035, 0.024, 0.01]} />
                <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      <group position={[6.15, 0, 6.42]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.6, 0.66]} />
          <meshStandardMaterial map={trunkTex} roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.33, 0.33, 1.18, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial map={trunkTex} roughness={0.58} />
        </mesh>
        {[-0.36, 0.36].map((sx) => (
          <mesh key={sx} position={[sx, 0.32, 0]}>
            <boxGeometry args={[0.09, 0.64, 0.69]} />
            <meshStandardMaterial color="#24130f" roughness={0.72} />
          </mesh>
        ))}
        <mesh position={[0, 0.56, 0.34]}>
          <boxGeometry args={[0.14, 0.12, 0.04]} />
          <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
        </mesh>
        <group position={[-0.24, 0.88, 0.04]}>
          <mesh geometry={jarGeo}>
            <meshPhysicalMaterial
              color="#fef3c7"
              transparent
              opacity={0.32}
              roughness={0.12}
              clearcoat={0.8}
            />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <sphereGeometry args={[0.042, 8, 8]} />
            <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.8} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
