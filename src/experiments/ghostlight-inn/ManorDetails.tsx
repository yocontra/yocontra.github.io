import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createMoonbeamShaderMaterial, createSoftLightPoolMaterial } from './HauntedShaders'
import {
  createSpellbookPageTexture,
  createSteamerTrunkTexture,
  createTavernSignboardTexture,
  enhanceCanvasTexture,
} from './PaintedTextures'
import {
  createMapleLeafGeometry,
  createOpenBookGeometry,
  createQuillFeatherGeometry,
  createRosebudGeometry,
  createScrollCorbelGeometry,
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
  createVictorianLampPostGeometry,
} from './SculptedGeometries'

const _rainDummy = new THREE.Object3D()
const _leafDummy = new THREE.Object3D()

/** Soft moonlit gothic window-mullion reflection cast onto the floorboards below each window. */
function createWindowReflectionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    const rad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122)
    rad.addColorStop(0, 'rgba(130, 172, 245, 0.28)')
    rad.addColorStop(0.7, 'rgba(110, 150, 225, 0.14)')
    rad.addColorStop(1, 'rgba(90, 130, 200, 0)')
    ctx.fillStyle = rad
    ctx.fillRect(28, 28, 200, 200)
    // Cut out window mullion cross shadow
    ctx.clearRect(120, 20, 16, 216)
    ctx.clearRect(20, 118, 216, 16)
  }
  return enhanceCanvasTexture(canvas, true)
}

const _tableNumberTexCache: Partial<Record<string, THREE.CanvasTexture>> = {}

/** Painted antique brass table-number placard texture ('I', 'II', 'III', 'IV'), cached across shifts. */
export function createTableNumberTexture(numeral: string): THREE.CanvasTexture {
  const cached = _tableNumberTexCache[numeral]
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#241826'
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 8
    ctx.strokeRect(8, 8, 112, 112)
    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 62px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(numeral, 64, 68)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  _tableNumberTexCache[numeral] = tex
  return tex
}

/** Tiny antique brass table-number stand ('I'..'IV') + bespoke micro-storytelling props on each parlor table! */
let _sharedRosebudGeo: THREE.BufferGeometry | null = null
function getSharedRosebudGeo() {
  if (!_sharedRosebudGeo) _sharedRosebudGeo = createRosebudGeometry()
  return _sharedRosebudGeo
}

export const ParlorTableMicroProps = React.memo(function ParlorTableMicroProps({
  tableId,
}: {
  tableId: number
}) {
  const numerals = ['I', 'II', 'III', 'IV']
  const tex = useMemo(() => createTableNumberTexture(numerals[tableId % 4]), [tableId])
  const roseGeo = getSharedRosebudGeo()

  return (
    <group>
      {/* Brass Roman-Numeral Table Placard */}
      <group position={[0.42, 0.925, -0.26]} rotation={[0, -0.55, 0]}>
        <mesh position={[0, 0.015, 0]}>
          <cylinderGeometry args={[0.06, 0.075, 0.03, 12]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <cylinderGeometry args={[0.012, 0.015, 0.1, 8]} />
          <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.155, 0]}>
          <boxGeometry args={[0.16, 0.14, 0.022]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.155, 0.013]}>
          <planeGeometry args={[0.135, 0.115]} />
          <meshStandardMaterial map={tex} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.155, -0.013]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.135, 0.115]} />
          <meshStandardMaterial map={tex} roughness={0.45} />
        </mesh>
      </group>

      {/* Bespoke Micro-Storytelling Props per Table */}
      {tableId === 0 && (
        <group position={[-0.4, 0.93, -0.28]}>
          {/* Folded ivory linen napkin with brass ring + antique menu card */}
          <mesh rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.2, 0.018, 0.14]} />
            <meshStandardMaterial color="#c4b8a6" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[0, 0.4, Math.PI / 2]}>
            <torusGeometry args={[0.026, 0.008, 6, 12]} />
            <meshStandardMaterial color="#d97706" metalness={0.86} />
          </mesh>
          <mesh position={[0.24, 0.004, 0.18]} rotation={[0, -0.2, 0]}>
            <boxGeometry args={[0.16, 0.008, 0.22]} />
            <meshStandardMaterial color="#3b1d2e" roughness={0.75} />
          </mesh>
        </group>
      )}

      {tableId === 1 && (
        <group position={[-0.38, 0.93, -0.26]}>
          {/* Fanned Tarot Spirit Cards + Miniature Bud Vase with Crimson Rose */}
          {[-0.25, 0.05, 0.35].map((rot, ci) => (
            <mesh key={ci} position={[ci * 0.05, ci * 0.004, ci * 0.03]} rotation={[0, rot, 0]}>
              <boxGeometry args={[0.09, 0.006, 0.14]} />
              <meshStandardMaterial color={ci === 1 ? '#581c87' : '#d4c7b0'} roughness={0.72} />
            </mesh>
          ))}
          <group position={[0.22, 0.09, -0.1]}>
            <mesh>
              <cylinderGeometry args={[0.032, 0.048, 0.16, 10]} />
              <meshPhysicalMaterial
                color="#93c5fd"
                transparent
                opacity={0.55}
                roughness={0.14}
                clearcoat={0.9}
              />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.12, 6]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
            <mesh geometry={roseGeo} position={[0, 0.145, 0]}>
              <meshPhysicalMaterial
                color="#be123c"
                roughness={0.52}
                sheen={0.55}
                sheenColor="#fda4af"
              />
            </mesh>
          </group>
        </group>
      )}

      {tableId === 2 && (
        <group position={[-0.38, 0.93, -0.26]}>
          {/* Rolled Sea-Chart Corner + Miniature Brass Spyglass + Coaster */}
          <mesh rotation={[0, 0.3, Math.PI / 2]} position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.24, 8]} />
            <meshStandardMaterial color="#cbbd9e" roughness={0.86} />
          </mesh>
          <mesh position={[0.14, 0.028, 0.12]} rotation={[0, -0.45, Math.PI / 2]}>
            <cylinderGeometry args={[0.024, 0.034, 0.22, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
        </group>
      )}

      {tableId === 3 && (
        <group position={[-0.38, 0.93, -0.26]}>
          {/* Miniature Stacked Leather Notebooks + Brass Magnifying Glass */}
          <mesh position={[0, 0.02, 0]} rotation={[0, 0.22, 0]}>
            <boxGeometry args={[0.2, 0.036, 0.15]} />
            <meshStandardMaterial color="#312e81" roughness={0.72} />
          </mesh>
          <mesh position={[0.01, 0.052, 0]} rotation={[0, -0.15, 0]}>
            <boxGeometry args={[0.17, 0.028, 0.13]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
          </mesh>
          <mesh position={[0.22, 0.012, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.05, 0.01, 6, 14]} />
            <meshStandardMaterial color="#d97706" metalness={0.88} />
          </mesh>
        </group>
      )}
    </group>
  )
})

/** Glistening midnight rain streaks sliding gently down both arched Gothic windows. */
function WindowRainStreaks() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const drops = useMemo(() => {
    const arr: {
      winX: number
      ox: number
      phase: number
      speed: number
      len: number
    }[] = []
    const windows = [-4.6, 4.6]
    windows.forEach((winX, wi) => {
      for (let i = 0; i < 16; i++) {
        arr.push({
          winX,
          ox: -0.92 + ((i * 37 + wi * 13) % 184) / 100,
          phase: (i * 0.27 + wi * 0.41) % 1,
          speed: 0.24 + (i % 5) * 0.06,
          len: 0.14 + (i % 3) * 0.06,
        })
      }
    })
    return arr
  }, [])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = clock.getElapsedTime()
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]
      const u = (t * d.speed + d.phase) % 1
      const y = 3.6 - u * 1.9
      _rainDummy.position.set(d.winX + d.ox, y, -7.4)
      _rainDummy.scale.set(0.014, d.len * Math.sin(u * Math.PI), 0.014)
      _rainDummy.updateMatrix()
      mesh.setMatrixAt(i, _rainDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, drops.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#bfdbfe" transparent opacity={0.42} depthWrite={false} />
    </instancedMesh>
  )
}

/** Animated GLSL volumetric moonbeam shafts, stained-glass rose god-ray & mullion reflections. */
function FeatheredWindowMoonlight() {
  const { moonMat, roseMat, reflTex } = useMemo(
    () => ({
      moonMat: createMoonbeamShaderMaterial('#8eb8ff', 0.26),
      roseMat: createMoonbeamShaderMaterial('#c490ff', 0.2),
      reflTex: createWindowReflectionTexture(),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      moonMat.dispose()
      roseMat.dispose()
      reflTex.dispose()
    }
  }, [moonMat, roseMat, reflTex])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    moonMat.uniforms.uTime.value = t
    roseMat.uniforms.uTime.value = t * 0.85 + 2.1
  })

  return (
    <group>
      {[-4.6, 4.6].map((wx) => (
        <group key={wx}>
          {/* Animated GLSL volumetric moonlight shaft with drifting dust haze */}
          <mesh position={[wx, 1.78, -5.55]} rotation={[0.56, 0, 0]} material={moonMat}>
            <planeGeometry args={[2.65, 4.55]} />
          </mesh>
          {/* Soft moonlit windowpane projection on floorboards */}
          <mesh position={[wx, 0.024, -5.85]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[2.35, 2.5]} />
            <meshBasicMaterial map={reflTex} transparent opacity={0.75} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {/* Subtle Cathedral Stained-Glass Rose Window God-Ray streaming over the Hearth */}
      <mesh position={[0, 2.38, -5.15]} rotation={[0.64, 0, 0]} material={roseMat}>
        <planeGeometry args={[2.0, 4.2]} />
      </mesh>
    </group>
  )
}

/** Cozy Perched Manor Owl resting atop the left window cornice, blinking & tilting its head! */
function PerchedManorOwl() {
  const headRef = useRef<THREE.Group>(null)
  const eyesRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.65) * 0.42
      headRef.current.rotation.z = Math.sin(t * 1.1) * 0.12
    }
    if (eyesRef.current) {
      // Natural occasional blink every ~4.5 seconds
      const blinkCycle = t % 4.6
      const closed = blinkCycle > 4.42
      eyesRef.current.scale.y = closed ? 0.12 : 1.0
    }
  })

  return (
    <group position={[-5.45, 3.84, -7.28]} rotation={[0, 0.35, 0]}>
      {/* Plump feathered owl body */}
      <mesh position={[0, 0.18, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.16, 8, 16]} />
        <meshStandardMaterial color="#574a42" roughness={0.86} />
      </mesh>
      {/* Lighter speckled chest plumage */}
      <mesh position={[0, 0.16, 0.08]} scale={[0.92, 1.08, 0.85]}>
        <sphereGeometry args={[0.115, 14, 12]} />
        <meshStandardMaterial color="#968779" roughness={0.88} />
      </mesh>
      {/* Sculpted folded feather wings flanking body + tapered tail feathers */}
      {([-0.125, 0.125] as const).map((wx) => (
        <mesh
          key={wx}
          position={[wx, 0.17, -0.01]}
          rotation={[0.18, 0, wx < 0 ? 0.18 : -0.18]}
          scale={[0.48, 1.18, 0.78]}
          castShadow
        >
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color="#423731" roughness={0.86} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, -0.14]} rotation={[-0.45, 0, 0]}>
        <coneGeometry args={[0.08, 0.2, 8]} />
        <meshStandardMaterial color="#3c322d" roughness={0.88} />
      </mesh>
      {/* Tiny amber-clawed talons gripping cornice */}
      {[-0.055, 0.055].map((tx) => (
        <mesh key={tx} position={[tx, 0.015, 0.065]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.016, 0.04, 4, 6]} />
          <meshStandardMaterial color="#a16207" roughness={0.58} />
        </mesh>
      ))}
      {/* Articulated blinking head with facial feather discs */}
      <group ref={headRef} position={[0, 0.38, 0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.135, 16, 14]} />
          <meshStandardMaterial color="#4a3f38" roughness={0.86} />
        </mesh>
        {/* Horned owl ear tufts */}
        {([-0.085, 0.085] as const).map((ex) => (
          <mesh key={ex} position={[ex, 0.12, 0]} rotation={[0, 0, ex < 0 ? 0.35 : -0.35]}>
            <coneGeometry args={[0.04, 0.105, 8]} />
            <meshStandardMaterial color="#3c322d" roughness={0.88} />
          </mesh>
        ))}
        {/* Soft facial plumage rings & amber blinking eyes facing +Z into the parlor */}
        <group ref={eyesRef}>
          {[-0.052, 0.052].map((ex) => (
            <group key={ex} position={[ex, 0.015, 0.118]}>
              <mesh>
                <torusGeometry args={[0.034, 0.01, 6, 14]} />
                <meshStandardMaterial color="#8f8174" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0, 0.008]}>
                <sphereGeometry args={[0.026, 10, 10]} />
                <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Tiny hooked beak */}
        <mesh position={[0, -0.025, 0.14]} rotation={[Math.PI / 2 + 0.15, 0, 0]}>
          <coneGeometry args={[0.025, 0.062, 8]} />
          <meshStandardMaterial color="#b45309" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}

/** Wrought-iron Fireplace Tools Stand, Split Firewood Log Cradle & Textured Braided Hearth Rug. */
function FireplaceFiresideAccessories({ runnerTex }: { runnerTex: THREE.CanvasTexture }) {
  return (
    <group>
      {/* Woven Semi-Circular Patterned Hearth Rug nestled cleanly against hearthstone (never clips north bar) */}
      <mesh position={[0, 0.018, -6.24]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.92, 28, 0, Math.PI]} />
        <meshStandardMaterial map={runnerTex} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.022, -6.24]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.88, 28, 1, 0, Math.PI]} />
        <meshStandardMaterial color="#92400e" roughness={0.95} />
      </mesh>

      {/* Right Fireside: Wrought-Iron Hearth Tool Stand (Poker, Shovel, Tongs with Brass Grips) */}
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
        {/* Hanging Fireplace Poker & Ash Shovel */}
        {[-0.08, 0.08].map((tx, ti) => (
          <group key={ti} position={[tx, 0.5, 0.05]}>
            <mesh>
              <cylinderGeometry args={[0.012, 0.012, 0.84, 6]} />
              <meshStandardMaterial color="#252030" metalness={0.82} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.022, 0.018, 0.12, 8]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
            </mesh>
            {ti === 1 && (
              <mesh position={[0, -0.44, 0]}>
                <boxGeometry args={[0.12, 0.14, 0.02]} />
                <meshStandardMaterial color="#252030" metalness={0.8} roughness={0.38} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Left Fireside: Wrought-Iron Log Cradle Stacked with Split Oak Firewood */}
      <group position={[-2.28, 0, -7.12]} rotation={[0, 0.25, 0]}>
        {/* Curved wrought-iron cradle hoops */}
        {[-0.22, 0.22].map((lx) => (
          <mesh key={lx} position={[lx, 0.24, 0]} rotation={[0, Math.PI / 2, Math.PI]}>
            <torusGeometry args={[0.26, 0.024, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#211c2b" metalness={0.82} roughness={0.35} />
          </mesh>
        ))}
        {/* Stacked split oak logs */}
        {[
          [0, 0.16, 0],
          [0, 0.16, 0.16],
          [0, 0.16, -0.16],
          [0, 0.3, 0.08],
          [0, 0.3, -0.08],
          [0, 0.42, 0],
        ].map(([lx, ly, lz], i) => (
          <mesh
            key={i}
            position={[lx, ly, lz]}
            rotation={[0, 0.08 * (i - 2), Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.075, 0.082, 0.68, 8]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#4d2b18' : '#3d2113'} roughness={0.92} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Overhead Hand-Hewn Wall Timber Beams, Sculpted S-Scroll Corbels, Fluted Pilasters & Hanging Herb Bundles. */
function VictorianMillworkAndBeams({
  woodTex,
  woodBump,
}: {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const herbRefs = useRef<(THREE.Group | null)[]>([])
  const { sconceBracketGeo, corbelGeo } = useMemo(
    () => ({
      sconceBracketGeo: createTaperedTube(
        [
          [0, -0.16, 0],
          [0, -0.05, 0.18],
          [0, 0.08, 0.24],
        ],
        0.026,
        0.018,
        12,
        8,
      ),
      corbelGeo: createScrollCorbelGeometry(),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      sconceBracketGeo.dispose()
      corbelGeo.dispose()
    }
  }, [sconceBracketGeo, corbelGeo])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const list = herbRefs.current
    for (let i = 0; i < list.length; i++) {
      const g = list[i]
      if (!g) continue
      g.rotation.z = Math.sin(t * 1.4 + i * 1.7) * 0.05
    }
  })

  return (
    <group>
      {/* Heavy woodgrain upper wall timber beams (hugging perimeter walls so camera is 100% clear) */}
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

      {/* Fluted timber wall half-columns & sculpted S-scroll corbel brackets framing 3 clean side-wall bays */}
      {[-5.35, -0.35, 4.15].map((pz, i) => (
        <React.Fragment key={i}>
          {([-7.85, 7.85] as const).map((wx) => (
            <group key={`${wx}-${i}`} position={[wx, 0, pz]}>
              {/* Fluted vertical timber column */}
              <mesh position={[0, 2.02, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.12, 4.02, 8]} />
                <meshStandardMaterial
                  map={woodTex}
                  bumpMap={woodBump}
                  bumpScale={0.025}
                  roughness={0.64}
                />
              </mesh>
              {/* Sculpted S-scroll curved wooden corbel bracket under upper beam */}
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
          ))}
        </React.Fragment>
      ))}

      {/* Sculpted Curved-Iron Brass Wall Sconces mounted authentically onto the outer pilasters (zero art overlap!) */}
      {[-5.35, 4.15].map((sz, i) => (
        <React.Fragment key={i}>
          {([-7.76, 7.76] as const).map((wx) => (
            <group
              key={`${wx}-${i}`}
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
          ))}
        </React.Fragment>
      ))}

      {/* Swaying Multi-Sprig Hanging Dried Lavender & Sage Bundles under the back hearth beam */}
      {[-2.8, 3.28, -6.15].map((hx, i) => (
        <group
          key={i}
          ref={(el) => {
            herbRefs.current[i] = el
          }}
          position={[hx, 4.18, -7.25]}
        >
          <mesh position={[0, -0.13, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.22, 8]} />
            <meshStandardMaterial color="#854d27" roughness={0.9} />
          </mesh>
          {[0, 1, 2, 3, 4].map((si) => {
            const a = (si / 5) * Math.PI * 2
            const col =
              i % 2 === 0
                ? si % 2 === 0
                  ? '#6b428a'
                  : '#4f3269'
                : si % 2 === 0
                  ? '#2f6656'
                  : '#234f42'
            return (
              <mesh
                key={si}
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

/** Cozy Entryway Storytelling Vignettes: Guest Ledger Lectern, Hanging Brass Key Rack & Riveted Leather Steamer Trunk. */
function EntrywayStoryVignettes({
  woodTex,
  woodBump,
}: {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
}) {
  const keysRef = useRef<THREE.Group>(null)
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

  useEffect(() => {
    return () => {
      bookGeo.dispose()
      pageTex.dispose()
      trunkTex.dispose()
      jarGeo.dispose()
      quillGeo.dispose()
    }
  }, [bookGeo, pageTex, trunkTex, jarGeo, quillGeo])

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
      {/* FRONT-LEFT: Innkeeper's Carved Mahogany Guest Ledger Lectern */}
      <group position={[-6.45, 0, 6.25]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.12, 16]} />
          <meshStandardMaterial color="#321b16" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.11, 0.92, 14]} />
          <meshStandardMaterial color="#42241c" roughness={0.6} />
        </mesh>
        {/* Slanted woodgrain reading desk + open Guest Ledger book + brass feather quill */}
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
          {/* Brass Inkwell & Quill */}
          <mesh position={[0.3, 0.06, -0.14]}>
            <cylinderGeometry args={[0.04, 0.05, 0.07, 10]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh geometry={quillGeo} position={[0.31, 0.09, -0.14]} rotation={[0.18, 0.2, -0.26]}>
            <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
          </mesh>
        </group>
      </group>

      {/* LEFT WALL BY ENTRY: Hanging Mahogany Room-Key Rack centered cleanly in front-left bay */}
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
          {[-0.36, -0.22, -0.07, 0.07, 0.22, 0.36].map((kx, ki) => (
            <group key={ki} position={[kx, 0, 0]}>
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

      {/* FRONT-RIGHT: Brass-Riveted & Stickered Victorian Ghost-Guest Steamer Trunk + Firefly Jar */}
      <group position={[6.15, 0, 6.42]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.6, 0.66]} />
          <meshStandardMaterial map={trunkTex} roughness={0.62} />
        </mesh>
        {/* Rounded arched riveted trunk lid */}
        <mesh position={[0, 0.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.33, 0.33, 1.18, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial map={trunkTex} roughness={0.58} />
        </mesh>
        {/* Twin leather straps & brass clasps */}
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
        {/* Glowing Bottled Firefly Jar resting on the trunk */}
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

/** Exterior Diorama Framing: Textured Mossy Stone Steps, Streetlamps, Back Garden Fence & Autumn Leaves. */
function ExteriorDioramaFraming({
  mossStoneTex,
  mossStoneBump,
}: {
  mossStoneTex: THREE.CanvasTexture
  mossStoneBump: THREE.CanvasTexture
}) {
  const leavesRef = useRef<THREE.InstancedMesh>(null)
  const signPivotRef = useRef<THREE.Group>(null)
  const { signTex, lampPoolMat, lampPostGeo, flameGeo, leafGeo } = useMemo(
    () => ({
      signTex: createTavernSignboardTexture(),
      lampPoolMat: createSoftLightPoolMaterial('#f59e0b', 0.2),
      lampPostGeo: createVictorianLampPostGeometry(),
      flameGeo: createSculptedFlameGeometry(0.06, 0.17),
      leafGeo: createMapleLeafGeometry(),
    }),
    [],
  )
  useEffect(() => {
    return () => {
      signTex.dispose()
      lampPoolMat.dispose()
      lampPostGeo.dispose()
      flameGeo.dispose()
      leafGeo.dispose()
    }
  }, [signTex, lampPoolMat, lampPostGeo, flameGeo, leafGeo])

  const leaves = useMemo(() => {
    const arr: { x: number; z: number; rot: number; scale: number; phase: number }[] = []
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1
      arr.push({
        x: side * (1.8 + ((i * 23) % 62) / 10),
        z: 8.15 + ((i * 19) % 24) / 10,
        rot: i * 1.1,
        scale: 0.11 + (i % 3) * 0.04,
        phase: i * 0.7,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (signPivotRef.current) {
      signPivotRef.current.rotation.x = Math.sin(t * 1.45) * 0.07
    }
    const mesh = leavesRef.current
    if (!mesh) return
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i]
      _leafDummy.position.set(l.x + Math.sin(t * 0.4 + l.phase) * 0.04, -0.386, l.z)
      _leafDummy.rotation.set(-Math.PI / 2, 0, l.rot + Math.sin(t * 0.6 + l.phase) * 0.08)
      _leafDummy.scale.set(l.scale, l.scale * 0.65, 1)
      _leafDummy.updateMatrix()
      mesh.setMatrixAt(i, _leafDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      {/* Textured Mossy Cut-Stone Manor Entryway Steps descending to the Courtyard Terrace */}
      {[0, 1, 2].map((step) => (
        <mesh
          key={step}
          position={[0, -0.08 - step * 0.14, 8.05 + step * 0.46]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[3.2 + step * 0.36, 0.14, 0.5]} />
          <meshStandardMaterial
            map={mossStoneTex}
            bumpMap={mossStoneBump}
            bumpScale={0.04}
            color={step % 2 === 0 ? '#b8b4c8' : '#9c98ad'}
            roughness={0.86}
          />
        </mesh>
      ))}

      {/* Twin Sculpted Fluted Victorian Cast-Iron Streetlamps with 4-Ribbed Glass Lantern Cages */}
      {([-2.85, 2.85] as const).map((lx) => (
        <group key={lx} position={[lx, -0.42, 8.45]}>
          <mesh geometry={lampPostGeo} castShadow>
            <meshStandardMaterial color="#211c2e" metalness={0.8} roughness={0.36} />
          </mesh>
          {/* Decorative wrought-iron ladder rest crossbar */}
          <mesh position={[0, 2.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.56, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          {/* 4-ribbed lantern glass cage + glowing sculpted inner flame + gothic finial */}
          <mesh position={[0, 2.84, 0]}>
            <cylinderGeometry args={[0.2, 0.14, 0.38, 6]} />
            <meshPhysicalMaterial
              color="#f59e0b"
              emissive="#d97706"
              emissiveIntensity={0.85}
              transparent
              opacity={0.45}
              roughness={0.14}
              clearcoat={0.85}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={flameGeo} position={[0, 2.74, 0]}>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.85}
              roughness={0.26}
            />
          </mesh>
          {[0, 1, 2, 3].map((ri) => {
            const a = (ri / 4) * Math.PI * 2 + Math.PI / 4
            return (
              <mesh
                key={ri}
                position={[Math.cos(a) * 0.175, 2.84, Math.sin(a) * 0.175]}
                rotation={[Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]}
              >
                <cylinderGeometry args={[0.012, 0.012, 0.4, 6]} />
                <meshStandardMaterial color="#211c2e" metalness={0.82} roughness={0.34} />
              </mesh>
            )
          })}
          <mesh position={[0, 3.12, 0]}>
            <coneGeometry args={[0.26, 0.22, 6]} />
            <meshStandardMaterial color="#211c2e" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[0, 3.26, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Soft radially feathered puddle of lamplight on the front stone courtyard */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={lampPoolMat}>
            <planeGeometry args={[3.0, 3.0]} />
          </mesh>
        </group>
      ))}

      {/* Gothic Wrought-Iron Spear-Tipped Garden Fence visible through the back windows */}
      <group position={[0, -0.4, -9.55]}>
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[16.8, 0.07, 0.07]} />
          <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[16.8, 0.07, 0.07]} />
          <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
        </mesh>
        {Array.from({ length: 19 }).map((_, i) => {
          const fx = -8.1 + i * 0.9
          return (
            <group key={i} position={[fx, 0, 0]}>
              <mesh position={[0, 0.85, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 1.7, 6]} />
                <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
              </mesh>
              <mesh position={[0, 1.78, 0]}>
                <coneGeometry args={[0.05, 0.16, 4]} />
                <meshStandardMaterial color="#2a2438" metalness={0.82} roughness={0.35} />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* Swinging Wrought-Iron "GHOSTLIGHT INN" Painted Tavern Signboard cleanly clear of Left Streetlamp */}
      <group position={[-5.25, -0.4, 8.78]} rotation={[0, 0.24, 0]}>
        <mesh position={[0, 1.42, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.095, 2.84, 8]} />
          <meshStandardMaterial color="#1f1b2b" metalness={0.82} roughness={0.36} />
        </mesh>
        <mesh position={[0.72, 2.66, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.56, 8]} />
          <meshStandardMaterial color="#1f1b2b" metalness={0.82} roughness={0.36} />
        </mesh>
        {/* Gently swaying double-sided painted Inn Signboard */}
        <group ref={signPivotRef} position={[0.78, 2.62, 0]}>
          {[-0.42, 0.42].map((cx) => (
            <mesh key={cx} position={[cx, -0.14, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.28, 6]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, -0.62, 0]} castShadow>
            <boxGeometry args={[1.48, 0.78, 0.07]} />
            <meshStandardMaterial color="#2a192b" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.62, 0.038]}>
            <planeGeometry args={[1.42, 0.72]} />
            <meshStandardMaterial
              map={signTex}
              emissiveMap={signTex}
              emissive="#fbbf24"
              emissiveIntensity={0.42}
              roughness={0.48}
            />
          </mesh>
          <mesh position={[0, -0.62, -0.038]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.42, 0.72]} />
            <meshStandardMaterial
              map={signTex}
              emissiveMap={signTex}
              emissive="#fbbf24"
              emissiveIntensity={0.42}
              roughness={0.48}
            />
          </mesh>
        </group>
      </group>

      {/* Scattered Lobed Autumn Maple Leaves across the Exterior Stone Courtyard */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, undefined, leaves.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#9a3412" roughness={0.86} />
      </instancedMesh>
    </group>
  )
}

/** Complete detail-oriented environmental craft layer reusing shared parent textures (zero redundant canvas uploads!). */
export const ManorEnvironmentDetails = React.memo(function ManorEnvironmentDetails({
  woodTex,
  woodBump,
  mossStoneTex,
  mossStoneBump,
  runnerTex,
}: {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  mossStoneTex: THREE.CanvasTexture
  mossStoneBump: THREE.CanvasTexture
  runnerTex: THREE.CanvasTexture
}) {
  return (
    <group>
      <WindowRainStreaks />
      <FeatheredWindowMoonlight />
      <PerchedManorOwl />
      <FireplaceFiresideAccessories runnerTex={runnerTex} />
      <VictorianMillworkAndBeams woodTex={woodTex} woodBump={woodBump} />
      <EntrywayStoryVignettes woodTex={woodTex} woodBump={woodBump} />
      <ExteriorDioramaFraming mossStoneTex={mossStoneTex} mossStoneBump={mossStoneBump} />
    </group>
  )
})
