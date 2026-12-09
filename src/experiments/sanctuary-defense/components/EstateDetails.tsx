import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  BIOME_PALETTES,
  OUTER_DIORAMA_EXCLUSIONS,
  TILE_SIZE,
  getTerrainHeightAt,
  tileKey,
  type BiomePalette,
} from '../maps'
import type { HouseMapDef, MapTileLayout } from '../types'
import { createSeededRandom } from '../random'
import { getSharedModelAssets } from './ModelAssets'
import {
  createMoonbeamShaderMaterial,
  createMoonlitWaterShaderMaterial,
  createVictorianFoliageShaderMaterial,
} from './VictorianShaders'

const _detailDummy = new THREE.Object3D()

/**
 * 1. Subtle Trio of Articulated Night Bats (~460 tris each)
 * Gliding lazily around the high Sanctuary roofline & outer woodland rim (never crowding the playable yard!).
 */
function CirclingNightBats({ center }: { center: [number, number, number] }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const bats = useMemo(
    () => [
      {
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

  const batRefs = useRef<(THREE.Group | null)[]>([])
  const wingLRefs = useRef<(THREE.Group | null)[]>([])
  const wingRRefs = useRef<(THREE.Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < bats.length; i++) {
      const b = bats[i]
      const grp = batRefs.current[i]
      if (!grp) continue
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
      if (wL) wL.rotation.z = flap
      if (wR) wR.rotation.z = -flap
    }
  })

  return (
    <group>
      {bats.map((b, i) => (
        <group
          key={`bat-${i}`}
          scale={b.scale}
          ref={(el) => {
            batRefs.current[i] = el
          }}
        >
          {/* Smooth sculpted torso & snout */}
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
          {/* Left scalloped extruded bat wing */}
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
          {/* Right scalloped extruded bat wing */}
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

/**
 * 2. Six Mid-Poly Perched Manor Ravens (~480 tris each!)
 * Sculpted Lathe plumed body, folded wings, curved beak, and animated head turns.
 */
function PerchedRavens({ seed }: { seed: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const headRefs = useRef<(THREE.Group | null)[]>([])
  // Every raven perches cleanly on an exact solid stone pillar cap or wooden signpost top (facing the yard!)
  const spots: { pos: [number, number, number]; rotY: number; phase: number }[] = useMemo(
    () => [
      { pos: [-14, 1.51, -11.6], rotY: 0.35, phase: 0.4 },
      { pos: [-6, 1.51, -11.6], rotY: 0.25, phase: 1.5 },
      { pos: [2, 1.51, -11.6], rotY: -0.3, phase: 2.3 },
      { pos: [10, 1.51, -11.6], rotY: -0.45, phase: 4.1 },
      { pos: [14, 1.51, -11.6], rotY: -0.55, phase: 3.1 },
      { pos: [-19.2, getTerrainHeightAt(seed, -19.2, 6.8) + 2.51, 6.8], rotY: 1.15, phase: 5.0 },
    ],
    [seed],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    spots.forEach((sp, i) => {
      const h = headRefs.current[i]
      if (!h) return
      const turn = Math.sin(t * 0.8 + sp.phase)
      h.rotation.y = turn > 0.52 ? 0.55 : turn < -0.52 ? -0.5 : 0
      h.rotation.z = turn > 0.72 ? 0.16 : 0
    })
  })

  return (
    <group>
      {spots.map((sp, i) => (
        <group key={`rv-${i}`} position={sp.pos} rotation={[0, sp.rotY, 0]}>
          {/* Smooth Lathe-turned plumed raven torso */}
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
          {/* Folded layered left & right wings */}
          <mesh position={[-0.1, 0.18, -0.02]} rotation={[0.45, -0.15, 0.2]} castShadow>
            <capsuleGeometry args={[0.045, 0.16, 6, 8]} />
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#262d45"
              roughness={0.76}
              metalness={0.12}
            />
          </mesh>
          <mesh position={[0.1, 0.18, -0.02]} rotation={[0.45, 0.15, -0.2]} castShadow>
            <capsuleGeometry args={[0.045, 0.16, 6, 8]} />
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#262d45"
              roughness={0.76}
              metalness={0.12}
            />
          </mesh>
          {/* Fan tail */}
          <mesh position={[0, 0.08, -0.22]} rotation={[1.05, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.03, 0.24, 8]} />
            <meshStandardMaterial map={assets.velvetTex} color="#1d2236" roughness={0.78} />
          </mesh>
          {/* Articulated head, sculpted beak & glinting eyes */}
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
            <mesh position={[-0.058, 0.015, 0.038]}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[0.058, 0.015, 0.038]}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/**
 * 3. Subtle Draped Wrought-Iron Decorative Chain Swags spanning the North Fence Pillars
 * (Classic unlit gothic estate ironwork — ZERO fence lightbulb clutter!)
 */
function FenceWroughtIronSwags() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cables = useMemo(() => {
    const pillars = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18]
    const cableGeoms: THREE.BufferGeometry[] = []
    for (let i = 0; i < pillars.length - 1; i++) {
      const x1 = pillars[i]
      const x2 = pillars[i + 1]
      const mid = (x1 + x2) * 0.5
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1, 1.24, -11.6),
        new THREE.Vector3(x1 + 1.0, 1.06, -11.6),
        new THREE.Vector3(mid, 0.99, -11.6),
        new THREE.Vector3(x2 - 1.0, 1.06, -11.6),
        new THREE.Vector3(x2, 1.24, -11.6),
      ])
      cableGeoms.push(new THREE.TubeGeometry(curve, 14, 0.024, 6, false))
    }
    return cableGeoms
  }, [])

  return (
    <group>
      {cables.map((g, i) => (
        <mesh key={`fc-${i}`} geometry={g}>
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#25283a"
            roughness={0.44}
            metalness={0.72}
          />
        </mesh>
      ))}
    </group>
  )
}

/**
 * 4. Mid-Poly Outer-Estate Storybook Architecture (Every Landmark 350–950 tris!):
 * - Curved Victorian Horse-Drawn Coach (Extruded curved cabin, spoked wheels, Victorian brass lamps)
 * - Ashlar Stone Wishing Well (24-seg stone rim, coopered oak bucket, Victorian lantern)
 * - Gardener's Tool Shed, Woodpile, Wheelbarrow & Ladder
 * - Sculpted Pointed Gothic Lancet Ruin Archway (ExtrudeGeometry + teardrop brazier flame)
 * - Octagonal Conservatory Gazebo (Cupola dome + Victorian chandelier + organic bush)
 * - Harvest Pumpkin Patch with Ribbed Pumpkins, Curled Vine Stems, Bent-Hat Scarecrow & Signpost
 */
function GrandOuterDioramaLandmarks({
  seed,
  biome,
  palette,
}: {
  seed: number
  biome: HouseMapDef['biome']
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const signpostLanternRef = useRef<THREE.Group>(null)
  const wellBucketRef = useRef<THREE.Group>(null)
  const wellWaterMat = useMemo(
    () => createMoonlitWaterShaderMaterial('#082333', '#154e68', palette.moonHalo, 0.92),
    [palette.moonHalo],
  )
  const gazeboLeafMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial(
        palette.treePalette[0],
        palette.moonHalo,
        palette.fogColor,
        44,
        96,
        assets.leafClusterTex,
      ),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.leafClusterTex],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    wellWaterMat.uniforms.uTime.value = t
    gazeboLeafMat.uniforms.uTime.value = t
    if (signpostLanternRef.current) {
      signpostLanternRef.current.rotation.z = Math.sin(t * 2.1) * 0.14
    }
    if (wellBucketRef.current) {
      wellBucketRef.current.rotation.z = Math.sin(t * 1.4 + 0.8) * 0.08
    }
  })

  const roofTint = biome === 'winter' ? '#587899' : biome === 'autumn' ? '#7a4528' : '#7b82a8'
  const yCoach = getTerrainHeightAt(seed, 14.8, 14.2)
  const yWell = getTerrainHeightAt(seed, -14.6, -14.2)
  const yShed = getTerrainHeightAt(seed, 14.8, -14.8)
  const yArch = getTerrainHeightAt(seed, -20.2, -2.5)
  const yGazebo = getTerrainHeightAt(seed, 20.8, 1.5)
  const yScarecrow = getTerrainHeightAt(seed, -15.2, 13.4)
  const ySign = getTerrainHeightAt(seed, -19.2, 6.8)

  return (
    <group>
      {/* ================================================================= */}
      {/* A. VICTORIAN GOTHIC MOURNING COACH (Parked along SE Promenade!)    */}
      {/* ================================================================= */}
      <group position={[14.8, yCoach, 14.2]} rotation={[0, -Math.PI * 0.56, 0]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.55, 24]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
        </mesh>
        {/* Wrought-iron undercarriage axles, longitudinal reach beam & horizontal forward harness shafts */}
        <mesh position={[0, 0.606, -0.96]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 1.98, 10]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#262538"
            metalness={0.76}
            roughness={0.36}
          />
        </mesh>
        <mesh position={[0, 0.476, 0.98]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 1.96, 10]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#262538"
            metalness={0.76}
            roughness={0.36}
          />
        </mesh>
        <mesh position={[0, 0.6, 0.02]} castShadow>
          <boxGeometry args={[1.48, 0.14, 2.75]} />
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.04}
            color="#543825"
            roughness={0.86}
            metalness={0}
          />
        </mesh>
        {/* 4 Authentic Curved C-Scroll Wrought-Iron Suspension Leaf Springs */}
        {[
          [-0.68, 0.58, -1.2, 0],
          [0.68, 0.58, -1.2, 0],
          [-0.68, 0.48, 1.12, Math.PI],
          [0.68, 0.48, 1.12, Math.PI],
        ].map(([sx, sy, sz, sRot], si) => (
          <mesh
            key={`cspr-${si}`}
            geometry={assets.coachSpringGeom}
            position={[sx, sy, sz]}
            rotation={[0, sRot, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262538"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
        ))}
        {/* Forward-Extending Twin Wooden Harness Shafts + Iron Singletree Crossbar */}
        {[-0.52, 0.52].map((sx, i) => (
          <mesh
            key={`sh-${i}`}
            position={[sx, 0.44, 2.28]}
            rotation={[Math.PI / 2 + 0.14, 0, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.04, 0.055, 1.9, 10]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
          </mesh>
        ))}
        <mesh position={[0, 0.54, 1.56]}>
          <boxGeometry args={[1.26, 0.06, 0.08]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#262538"
            metalness={0.74}
            roughness={0.36}
          />
        </mesh>
        {/* 4 Detailed 8-Spoke Iron-Rimmed Carriage Wheels resting strictly tangent to Y = 0! */}
        {[
          [-0.98, 0.606, -0.96, 0.56],
          [0.98, 0.606, -0.96, 0.56],
          [-0.98, 0.476, 0.98, 0.43],
          [0.98, 0.476, 0.98, 0.43],
        ].map(([wx, wy, wz, wr], idx) => (
          <group key={`cw-${idx}`} position={[wx, wy, wz]} rotation={[0, Math.PI / 2, 0]}>
            <mesh castShadow>
              <torusGeometry args={[wr, 0.046, 10, 22]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.74}
                roughness={0.36}
              />
            </mesh>
            <mesh>
              <torusGeometry args={[wr - 0.04, 0.028, 8, 20]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
            </mesh>
            {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang, si) => (
              <mesh key={`cs-${si}`} rotation={[0, 0, ang]}>
                <boxGeometry args={[wr * 1.88, 0.032, 0.032]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.84} metalness={0} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 0.16, 12]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
            </mesh>
          </group>
        ))}

        {/* Elevated Coachman's Box Seat, Curved Leather Dashboard, Footboard & Brass Rail */}
        <group position={[0, 0.92, 1.18]}>
          <mesh position={[0, 0.14, -0.05]} castShadow>
            <boxGeometry args={[1.38, 0.34, 0.52]} />
            <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.76} />
          </mesh>
          {/* Tufted Burgundy Velvet Coachman Cushion */}
          <mesh position={[0, 0.35, -0.05]} castShadow>
            <boxGeometry args={[1.34, 0.12, 0.46]} />
            <meshStandardMaterial map={assets.velvetTex} color="#7c283d" roughness={0.84} />
          </mesh>
          {/* Curved Leather Footboard & Brass Handrail */}
          <mesh position={[0, 0.16, 0.32]} rotation={[-0.38, 0, 0]} castShadow>
            <boxGeometry args={[1.34, 0.36, 0.06]} />
            <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.5, -0.26]}>
            <boxGeometry args={[1.38, 0.04, 0.04]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Coachman's Whip angled upright in socket */}
          <mesh position={[0.62, 0.65, 0.2]} rotation={[0.18, 0, -0.14]}>
            <cylinderGeometry args={[0.012, 0.022, 1.05, 6]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.85} />
          </mesh>
        </group>

        {/* Sculpted Curved ExtrudeGeometry Victorian Mourning Coach Cabin + Gold Pin-Stripe Moulding */}
        <mesh
          geometry={assets.carriageCabinGeom}
          position={[0, 1.56, -0.24]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.7} metalness={0.18} />
        </mesh>
        {/* Brass Waist Belt Trim + Carved Hanging Boarding Steps + Brass Side Door Handles */}
        <mesh position={[0, 1.32, -0.24]}>
          <boxGeometry args={[1.64, 0.055, 2.16]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
        </mesh>
        {[-0.86, 0.86].map((sx, si) => (
          <group key={`cstep-${si}`} position={[sx, 0.68, -0.24]}>
            <mesh castShadow>
              <boxGeometry args={[0.24, 0.05, 0.42]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.76}
                roughness={0.36}
              />
            </mesh>
            {/* Twin vertical wrought-iron hanger straps anchoring boarding step to cabin sill */}
            {[-0.16, 0.16].map((hz, hi) => (
              <mesh key={`chs-${hi}`} position={[sx > 0 ? -0.08 : 0.08, 0.12, hz]}>
                <boxGeometry args={[0.03, 0.24, 0.035]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.76}
                  roughness={0.36}
                />
              </mesh>
            ))}
            {/* Brass Coach Door Handle */}
            <mesh position={[sx > 0 ? -0.02 : 0.02, 0.62, 0.22]}>
              <boxGeometry args={[0.04, 0.04, 0.16]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
            </mesh>
          </group>
        ))}

        {/* Warm Glowing Gothic Arched Coach Windows with Velvet Curtains & Brass Mullions */}
        {[-0.8, 0.8].map((sideX, si) => (
          <group key={`cgw-${si}`} position={[sideX, 1.72, -0.24]}>
            <mesh>
              <boxGeometry args={[0.04, 0.64, 1.24]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.35} />
            </mesh>
            <mesh position={[sideX > 0 ? 0.025 : -0.025, 0, 0]}>
              <boxGeometry args={[0.025, 0.68, 0.07]} />
              <meshStandardMaterial map={assets.wroughtIronTex} color="#262538" roughness={0.62} />
            </mesh>
            {[-0.5, 0.5].map((cz, ci) => (
              <mesh key={`ccurt-${ci}`} position={[sideX > 0 ? 0.015 : -0.015, 0.04, cz]}>
                <boxGeometry args={[0.03, 0.56, 0.18]} />
                <meshStandardMaterial map={assets.velvetTex} color="#7c283d" roughness={0.84} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Ornate Wrought-Iron Roof Luggage Gallery Rail with Grounded Stanchion Posts + 4 Brass Mourning Urn Finials */}
        <group position={[0, 2.38, -0.24]}>
          {[-0.68, 0.68].map((gx, gi) => (
            <React.Fragment key={`rgl-${gi}`}>
              <mesh position={[gx, 0.14, 0]}>
                <boxGeometry args={[0.035, 0.035, 1.88]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
              {[-0.92, -0.32, 0.32, 0.92].map((pz, pi) => (
                <mesh key={`rgp-${gi}-${pi}`} position={[gx, 0.06, pz]}>
                  <cylinderGeometry args={[0.016, 0.018, 0.16, 6]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#262538"
                    metalness={0.78}
                    roughness={0.34}
                  />
                </mesh>
              ))}
            </React.Fragment>
          ))}
          {[-0.94, 0.94].map((gz, gi) => (
            <mesh key={`rgz-${gi}`} position={[0, 0.14, gz]}>
              <boxGeometry args={[1.38, 0.035, 0.035]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.78}
                roughness={0.34}
              />
            </mesh>
          ))}
        </group>
        {[
          [-0.72, 2.38, 0.72],
          [0.72, 2.38, 0.72],
          [-0.72, 2.38, -1.2],
          [0.72, 2.38, -1.2],
        ].map((fp, fi) => (
          <mesh
            key={`cf-${fi}`}
            geometry={assets.urnGeom}
            position={fp as [number, number, number]}
            scale={0.58}
          >
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
          </mesh>
        ))}
        {/* Twin Authentic 1890s Tapered Black-Iron & Brass Square Carriage Headlamps */}
        {[-0.86, 0.86].map((lx, li) => (
          <group key={`cl-${li}`} position={[lx, 1.82, 0.96]}>
            <mesh
              position={[lx > 0 ? -0.1 : 0.1, -0.06, -0.06]}
              rotation={[0, 0, lx > 0 ? -0.35 : 0.35]}
            >
              <boxGeometry args={[0.22, 0.035, 0.035]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#1d2030"
                metalness={0.8}
                roughness={0.32}
              />
            </mesh>
            {/* Classic tapered black-iron candle-socket tail cone beneath coach lamp */}
            <mesh position={[0, -0.24, 0]}>
              <coneGeometry args={[0.042, 0.24, 8]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#1a1d2b"
                metalness={0.8}
                roughness={0.32}
              />
            </mesh>
            {/* Black-iron square lamp housing + forward brass bezel & warm beveled glass lens */}
            <mesh position={[0, -0.02, 0]} castShadow>
              <boxGeometry args={[0.17, 0.24, 0.17]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#1a1d2b"
                metalness={0.78}
                roughness={0.34}
              />
            </mesh>
            <mesh position={[0, -0.02, 0.088]}>
              <boxGeometry args={[0.12, 0.17, 0.02]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={1.75}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[lx > 0 ? 0.088 : -0.088, -0.02, 0]}>
              <boxGeometry args={[0.02, 0.17, 0.12]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={1.5}
                roughness={0.22}
              />
            </mesh>
            {/* Brass trim collar & two-tier coach ventilator chimney */}
            <mesh position={[0, 0.12, 0]}>
              <boxGeometry args={[0.2, 0.03, 0.2]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.19, 0]}>
              <cylinderGeometry args={[0.055, 0.095, 0.12, 8]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#1a1d2b"
                metalness={0.8}
                roughness={0.3}
              />
            </mesh>
            <mesh position={[0, 0.27, 0]}>
              <coneGeometry args={[0.08, 0.08, 8]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================================================================= */}
      {/* B. HANDCRAFTED VICTORIAN ASHLAR STONE WISHING WELL (NW Promenade) */}
      {/*    - True hollow stone shaft with deep water (zero bucket clip!)  */}
      {/*    - Solid timber-framed gable ends, knee braces & pitched roof!  */}
      {/* ================================================================= */}
      <group position={[-14.6, yWell, -14.2]} rotation={[0, 0.42, 0]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.68, 22]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.42} depthWrite={false} />
        </mesh>
        {/* Stepped circular flagstone apron resting cleanly on Y = 0 */}
        <mesh position={[0, 0.07, 0]} receiveShadow>
          <cylinderGeometry args={[1.44, 1.54, 0.14, 20]} />
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            roughness={0.9}
            metalness={0}
          />
        </mesh>
        {/* True Hollow Thick-Walled Ashlar Stone Well Shaft (Y = 0.08 .. 1.04) */}
        <mesh geometry={assets.wellWallGeom} position={[0, 0.08, 0]} castShadow receiveShadow>
          <meshStandardMaterial
            map={assets.stoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.07}
            roughness={0.88}
            metalness={0}
          />
        </mesh>
        {/* 12 Carved Beveled Ashlar Rim Capstones ringing the well lip */}
        {Array.from({ length: 12 }, (_, ci) => {
          const a = (ci / 12) * Math.PI * 2
          return (
            <mesh
              key={`wc-${ci}`}
              position={[Math.cos(a) * 0.87, 1.055, Math.sin(a) * 0.87]}
              rotation={[0, -a, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.32, 0.085, 0.42]} />
              <meshStandardMaterial
                map={ci % 3 === 0 ? assets.mossStoneTex : assets.stoneTex}
                color={ci % 2 === 0 ? '#9aa6ba' : '#8592a6'}
                roughness={0.85}
              />
            </mesh>
          )
        })}
        {/* Dark Recessed Shaft Interior & Deep Moonlit Well Water far below rim (zero clipping!) */}
        <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.69, 18]} />
          <meshStandardMaterial color="#05131f" roughness={0.96} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={wellWaterMat}>
          <circleGeometry args={[0.68, 20]} />
        </mesh>

        {/* Heavy Framed Oak Posts + 4 Angled 45° Timber Knee Braces + Top Tie Beam */}
        {[-0.86, 0.86].map((wx, wi) => (
          <group key={`wp-${wi}`} position={[wx, 0, 0]}>
            {/* Iron base shoe bolting timber post cleanly to stone coping */}
            <mesh position={[0, 1.11, 0]}>
              <boxGeometry args={[0.21, 0.08, 0.21]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#242736"
                metalness={0.76}
                roughness={0.36}
              />
            </mesh>
            {/* Main vertical oak roof post (Y = 1.11 .. 2.26) */}
            <mesh position={[0, 1.68, 0]} castShadow>
              <boxGeometry args={[0.15, 1.18, 0.15]} />
              <meshStandardMaterial
                map={assets.woodTex}
                bumpMap={assets.woodBump}
                bumpScale={0.04}
                roughness={0.86}
              />
            </mesh>
            {/* Twin front/back angled timber knee braces supporting roof eaves */}
            {[-0.24, 0.24].map((bz, bi) => (
              <mesh
                key={`kb-${bi}`}
                position={[0, 2.04, bz]}
                rotation={[bz > 0 ? 0.72 : -0.72, 0, 0]}
                castShadow
              >
                <boxGeometry args={[0.09, 0.44, 0.09]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
              </mesh>
            ))}
            {/* Iron windlass axle bearing strap */}
            <mesh position={[wi === 0 ? 0.09 : -0.09, 1.66, 0]}>
              <boxGeometry args={[0.04, 0.18, 0.14]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#242736"
                metalness={0.78}
                roughness={0.34}
              />
            </mesh>
          </group>
        ))}

        {/* Horizontal Oak Tie-Beam & Side Eave Purlins connecting both posts solidly */}
        <mesh position={[0, 2.24, 0]} castShadow>
          <boxGeometry args={[1.94, 0.14, 0.16]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        {[-0.78, 0.78].map((ez, ei) => (
          <mesh key={`ep-${ei}`} position={[0, 2.22, ez]} castShadow>
            <boxGeometry args={[2.06, 0.1, 0.1]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
          </mesh>
        ))}

        {/* Authentic Wooden Windlass Roller Drum, Coiled Rope & Bent Wrought-Iron S-Crank Handle */}
        <mesh position={[0, 1.66, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.085, 0.085, 1.66, 12]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
        </mesh>
        {/* Coiled hemp rope wrapped around center of windlass drum */}
        <mesh position={[0, 1.66, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.115, 0.115, 0.36, 12]} />
          <meshStandardMaterial map={assets.boneTex} color="#b89868" roughness={0.94} />
        </mesh>
        {/* Bent Wrought-Iron Hand Crank protruding outside right oak post */}
        <group position={[0.95, 1.66, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.22, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#242736"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0.1, -0.14, 0]}>
            <boxGeometry args={[0.04, 0.3, 0.04]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#242736"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0.2, -0.26, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.22, 8]} />
            <meshStandardMaterial map={assets.woodTex} color="#784a2a" roughness={0.84} />
          </mesh>
        </group>

        {/* Coopered Oak Wishing-Well Bucket with Iron Bail Handle hanging cleanly ABOVE rim! */}
        <group ref={wellBucketRef} position={[0, 1.66, 0]}>
          <mesh position={[0, -0.16, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.32, 8]} />
            <meshStandardMaterial map={assets.boneTex} color="#c2a270" roughness={0.94} />
          </mesh>
          {/* Curved iron bucket bail handle */}
          <mesh position={[0, -0.34, 0]}>
            <torusGeometry args={[0.17, 0.016, 6, 14, Math.PI]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#242736"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh geometry={assets.oakBucketGeom} position={[0, -0.62, 0]} castShadow>
            <meshStandardMaterial map={assets.woodTex} roughness={0.84} metalness={0} />
          </mesh>
        </group>

        {/* Solid Timber-Framed Triangular Gable End Walls closing BOTH ends of roof cleanly (ZERO gaps!) */}
        {[-0.86, 0.86].map((gx, gi) => (
          <mesh
            key={`wgbl-${gi}`}
            geometry={assets.wellGableGeom}
            position={[gx, 2.24, 0]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.woodTex}
              bumpMap={assets.woodBump}
              bumpScale={0.04}
              color="#7c563a"
              roughness={0.86}
            />
          </mesh>
        ))}

        {/* Properly Pitched Shingled Slate Roof Slopes (+0.654 on +Z, -0.654 on -Z -> TRUE A-Frame Gable!) */}
        <mesh position={[0, 2.58, 0.53]} rotation={[0.654, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.18, 0.1, 1.38]} />
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            bumpScale={0.04}
            color={roofTint}
            roughness={0.78}
          />
        </mesh>
        <mesh position={[0, 2.58, -0.53]} rotation={[-0.654, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.18, 0.1, 1.38]} />
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            bumpScale={0.04}
            color={roofTint}
            roughness={0.78}
          />
        </mesh>
        {/* Timber Roof Ridge Cap Beam + Wrought-Iron Spire Finial */}
        <mesh position={[0, 2.99, 0]} castShadow>
          <boxGeometry args={[2.24, 0.11, 0.14]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.84} />
        </mesh>
        <mesh position={[0, 3.22, 0]}>
          <cylinderGeometry args={[0.015, 0.03, 0.36, 6]} />
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#242736"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
        {/* Spare coopered oak bucket resting naturally on stone apron beside the well */}
        <mesh
          geometry={assets.oakBucketGeom}
          position={[-1.08, 0.14, 0.56]}
          rotation={[0, 0.7, 0]}
          scale={0.9}
          castShadow
        >
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* C. GARDENER'S TIMBER TOOL SHED, WOODPILE & WHEELBARROW (NE)        */}
      {/* ================================================================= */}
      <group position={[14.8, yShed, -14.8]} rotation={[0, -0.4, 0]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.3, 22]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.4} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 2.1, 2.05]} />
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.05}
            roughness={0.88}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, 2.24, 0]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[2.95, 0.16, 2.55]} />
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            bumpScale={0.04}
            color={roofTint}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[-0.56, 1.15, 1.04]}>
          <boxGeometry args={[0.62, 0.62, 0.06]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[0.52, 0.85, 1.04]}>
          <boxGeometry args={[0.76, 1.55, 0.08]} />
          <meshStandardMaterial
            map={assets.woodTex}
            bumpMap={assets.woodBump}
            bumpScale={0.04}
            color="#6b4022"
            roughness={0.86}
          />
        </mesh>
        {/* Stacked firewood log pile */}
        <group position={[1.55, 0, 0.2]}>
          {[
            [0, 0.12, 0],
            [0, 0.12, 0.26],
            [0, 0.12, -0.26],
            [0, 0.34, 0.13],
            [0, 0.34, -0.13],
            [0, 0.54, 0],
          ].map((lp, li) => (
            <mesh
              key={`lg-${li}`}
              position={lp as [number, number, number]}
              rotation={[0, 0, Math.PI / 2]}
              castShadow
            >
              <cylinderGeometry args={[0.11, 0.11, 0.85, 12]} />
              <meshStandardMaterial map={assets.barkTex} roughness={0.92} metalness={0} />
            </mesh>
          ))}
        </group>
        {/* Leaning wooden orchard ladder (grounded cleanly at Y=0 with horizontal rungs along Z!) */}
        <group position={[-1.52, 1.04, 0.1]} rotation={[0, 0, -0.26]}>
          <mesh position={[0, 0, -0.22]} castShadow>
            <boxGeometry args={[0.07, 2.15, 0.07]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
          <mesh position={[0, 0, 0.22]} castShadow>
            <boxGeometry args={[0.07, 2.15, 0.07]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
          </mesh>
          {[-0.75, -0.38, 0, 0.38, 0.75].map((ry, ri) => (
            <mesh key={`lr-${ri}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.44, 8]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
            </mesh>
          ))}
        </group>
        {/* Grounded Wooden Wheelbarrow with Rear Legs, Handles & Ribbed Pumpkin */}
        <group position={[-0.75, 0, 1.75]} rotation={[0, 0.52, 0]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.72, 0.34, 0.98]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
          </mesh>
          {/* Twin wooden handles extending cleanly to front wheel axle + grounded rear support legs */}
          {[-0.26, 0.26].map((hx, hi) => (
            <React.Fragment key={`wbh-${hi}`}>
              <mesh position={[hx, 0.3, -0.16]} castShadow>
                <boxGeometry args={[0.055, 0.055, 1.66]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
              </mesh>
              <mesh position={[hx, 0.15, -0.36]} castShadow>
                <boxGeometry args={[0.055, 0.3, 0.055]} />
                <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[0, 0.22, 0.64]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.56, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#343f52"
              metalness={0.68}
              roughness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.22, 0.64]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.18, 0.042, 10, 16]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#343f52"
              metalness={0.6}
              roughness={0.44}
            />
          </mesh>
          <group position={[0, 0.65, 0]} scale={0.9}>
            <mesh geometry={assets.pumpkinGeom} castShadow>
              <meshStandardMaterial
                map={assets.pumpkinTex}
                bumpMap={assets.pumpkinBump}
                bumpScale={0.05}
                roughness={0.66}
              />
            </mesh>
            <mesh geometry={assets.pumpkinStemGeom}>
              <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ================================================================= */}
      {/* D. SCULPTED POINTED GOTHIC LANCET RUIN ARCHWAY (West, facing yard!)*/}
      {/* ================================================================= */}
      <group position={[-20.2, yArch, -2.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={assets.gothicArchGeom} castShadow receiveShadow>
          <meshStandardMaterial
            map={assets.stoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.06}
            roughness={0.9}
            metalness={0}
          />
        </mesh>
        {/* Fallen fluted stone column drum resting in grass */}
        <mesh position={[1.95, 0.26, 0.95]} rotation={[Math.PI / 2, 0.4, 0.2]} castShadow>
          <cylinderGeometry args={[0.26, 0.28, 1.15, 16]} />
          <meshStandardMaterial map={assets.stoneTex} roughness={0.9} metalness={0} />
        </mesh>
        {/* Sculpted forged cauldron fire brazier + twisted teardrop flame */}
        <mesh geometry={assets.cauldronGeom} position={[0, 0.05, 0]} scale={0.85} castShadow>
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#323b4d"
            metalness={0.62}
            roughness={0.44}
          />
        </mesh>
        <mesh geometry={assets.flameGeom} position={[0, 0.62, 0]} scale={1.15}>
          <meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={2.1} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* E. VICTORIAN WROUGHT-IRON CONSERVATORY GAZEBO (East, level apron!) */}
      {/* ================================================================= */}
      <group position={[20.8, yGazebo, 1.5]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.45, 24]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.38} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.18, 0.36, 16]} />
          <meshStandardMaterial map={assets.stoneTex} roughness={0.88} metalness={0} />
        </mesh>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
          const a = (k * Math.PI) / 4
          return (
            <mesh
              key={`gzc-${k}`}
              position={[Math.cos(a) * 1.78, 1.48, Math.sin(a) * 1.78]}
              castShadow
            >
              <cylinderGeometry args={[0.055, 0.068, 2.25, 10]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#283145"
                metalness={0.62}
                roughness={0.42}
              />
            </mesh>
          )
        })}
        <mesh
          geometry={assets.cupolaRoofGeom}
          position={[0, 2.58, 0]}
          scale={[3.35, 2.2, 3.35]}
          castShadow
        >
          <meshStandardMaterial
            map={assets.slateRoofTex}
            bumpMap={assets.slateRoofBump}
            bumpScale={0.04}
            color={roofTint}
            roughness={0.72}
            metalness={0.22}
          />
        </mesh>
        {/* Refined Multi-Arm Wrought-Iron Gazebo Ring Chandelier with 4 Subtle Wax Tapers */}
        <group position={[0, 2.15, 0]}>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.64, 6]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#202436"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.42, 0.026, 8, 20]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#202436"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[0.82, 0.022, 0.022]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#202436"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.82, 0.022, 0.022]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#202436"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          {[0, 1, 2, 3].map((ci) => {
            const a = (ci * Math.PI) / 2
            return (
              <group key={`gzc-c-${ci}`} position={[Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.42]}>
                <mesh position={[0, 0.06, 0]}>
                  <cylinderGeometry args={[0.024, 0.028, 0.12, 8]} />
                  <meshStandardMaterial map={assets.boneTex} roughness={0.68} />
                </mesh>
                <mesh geometry={assets.flameGeom} position={[0, 0.13, 0]} scale={0.22}>
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              </group>
            )
          })}
        </group>
        {/* Sculpted organic potted topiary inside gazebo using GLSL painted-leaf shader */}
        <mesh
          geometry={assets.foliageClusterGeom}
          position={[0, 0.82, 0]}
          scale={0.74}
          material={gazeboLeafMat}
          castShadow
        />
      </group>

      {/* ================================================================= */}
      {/* F. HARVEST SCARECROW & RIBBED PUMPKIN PATCH (SW, facing yard!)     */}
      {/* ================================================================= */}
      <group position={[-15.2, yScarecrow, 13.4]} rotation={[0, Math.PI * 0.42, 0]}>
        <mesh position={[-0.75, 0.32, -0.45]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.64, 0.7]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
        </mesh>
        {[
          { p: [-0.08, 0.22, -0.22] as [number, number, number], s: 1.1 },
          { p: [0.46, 0.18, -0.52] as [number, number, number], s: 0.84 },
          { p: [-0.66, 0.84, -0.42] as [number, number, number], s: 0.94 },
        ].map((pk, idx) => (
          <group key={`pp-${idx}`} position={pk.p} scale={pk.s}>
            <mesh geometry={assets.pumpkinGeom} castShadow>
              <meshStandardMaterial
                map={assets.pumpkinTex}
                bumpMap={assets.pumpkinBump}
                bumpScale={0.05}
                color={biome === 'winter' ? '#dbeafe' : '#ffffff'}
                emissive={idx === 2 ? '#f59e0b' : '#000000'}
                emissiveIntensity={idx === 2 ? 0.55 : 0}
                roughness={0.66}
                metalness={0}
              />
            </mesh>
            <mesh geometry={assets.pumpkinStemGeom}>
              <meshStandardMaterial map={assets.barkTex} color="#2e6b3f" roughness={0.85} />
            </mesh>
          </group>
        ))}

        {/* Spooky Orchard Scarecrow with Woven Burlap Cloak, Textured Pumpkin Head & Bent Hat */}
        <group position={[0.78, 0, 0.28]}>
          <mesh position={[0, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.085, 2.1, 10]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.56, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.05, 0.055, 1.55, 10]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.9} />
          </mesh>
          {/* Twin Golden Straw Sleeve Cuffs at Crossbar Ends */}
          {[-0.76, 0.76].map((sx, si) => (
            <mesh
              key={`scuff-${si}`}
              position={[sx, 1.56, 0]}
              rotation={[0, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2]}
            >
              <coneGeometry args={[0.11, 0.26, 7]} />
              <meshStandardMaterial map={assets.foliageBladeTex} color="#d9a441" roughness={0.92} />
            </mesh>
          ))}
          <mesh
            geometry={assets.ghostSheetGeom}
            position={[0, 0.56, 0]}
            scale={[0.92, 0.8, 0.92]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#6b3416"
              roughness={0.92}
              metalness={0}
            />
          </mesh>
          <mesh geometry={assets.pumpkinGeom} position={[0, 1.98, 0]} scale={0.95} castShadow>
            <meshStandardMaterial
              map={assets.pumpkinTex}
              bumpMap={assets.pumpkinBump}
              bumpScale={0.05}
              emissive="#ea580c"
              emissiveIntensity={0.8}
              roughness={0.62}
            />
          </mesh>
          <mesh
            geometry={assets.witchHatGeom}
            position={[0, 2.16, 0]}
            rotation={[0.1, 0, -0.08]}
            castShadow
          >
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#4d321c"
              roughness={0.9}
              metalness={0}
            />
          </mesh>
        </group>
      </group>

      {/* Swinging Wooden Manor Signpost with Victorian Brass Lantern (pointing toward estate!) */}
      <group position={[-19.2, ySign, 6.8]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.1, 2.5, 12]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
        </mesh>
        <mesh position={[0.38, 2.08, 0]} rotation={[0, 0, 0.06]} castShadow>
          <boxGeometry args={[0.96, 0.24, 0.07]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        <mesh position={[-0.32, 1.72, 0]} rotation={[0, 0.35, -0.05]} castShadow>
          <boxGeometry args={[0.82, 0.22, 0.07]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} />
        </mesh>
        {/* Classic Rustic Wire-Guard Hurricane Oil Lantern hanging from Crossroads Signpost */}
        <group ref={signpostLanternRef} position={[0.78, 1.96, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.2, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.74} />
          </mesh>
          {/* Domed dark iron top ventilator cap */}
          <mesh position={[0, -0.22, 0]}>
            <coneGeometry args={[0.13, 0.1, 10]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          {/* Cylindrical glass globe + warm soft oil wick */}
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.085, 0.095, 0.19, 10]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={1.65}
              roughness={0.25}
            />
          </mesh>
          {/* Wire guard hoops & oil font base */}
          <mesh position={[0, -0.35, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.115, 0.01, 6, 14]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 0.07, 10]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262938"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/**
 * 5. Mid-Poly Instanced Botanical Clutter & Woodland Underbrush (160–320 tris per model!):
 * - 5-blade arching grass clumps (~160 tris each)
 * - 6-petal sculpted open blossoms (~192 tris each)
 * - Single-mesh sculpted woodland mushrooms with gills (~308 tris each)
 * - Smoothly displaced organic bushes (~320 tris each)
 * - Smoothly crag-displaced mossy stones (~320 tris each)
 */
function BotanicalMicroClutter({
  mapDef,
  tileLayout,
  palette,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const tuftRef = useRef<THREE.InstancedMesh>(null)
  const bloomRef = useRef<THREE.InstancedMesh>(null)
  const mushRef = useRef<THREE.InstancedMesh>(null)
  const bushRef = useRef<THREE.InstancedMesh>(null)
  const pebbleRef = useRef<THREE.InstancedMesh>(null)
  const bushMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial(
        palette.treePalette[1],
        palette.moonHalo,
        palette.fogColor,
        44,
        96,
        assets.leafClusterTex,
      ),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.leafClusterTex],
  )
  useFrame(({ clock }) => {
    bushMat.uniforms.uTime.value = clock.getElapsedTime()
  })

  const { tufts, blooms, mushrooms, bushes, pebbles } = useMemo(() => {
    const rng = createSeededRandom(mapDef.seed * 71 + 29)
    const tuftList: { x: number; z: number; s: number; rotY: number }[] = []
    const bloomList: { x: number; z: number; s: number; rotY: number }[] = []
    const mushList: { x: number; z: number; s: number; tilt: number }[] = []
    const bushList: { x: number; z: number; s: number; rotY: number }[] = []
    const pebbleList: { x: number; z: number; s: number; rotY: number }[] = []

    // Strict spatial filter: rejects any clutter spot landing on roads, water, gates, house, or outer landmarks!
    const isClutterSpotClear = (wx: number, wz: number, extraPad = 0.28): boolean => {
      const col = Math.round(wx / TILE_SIZE)
      const row = Math.round(wz / TILE_SIZE)
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const cell = tileLayout.tiles.get(tileKey(col + dc, row + dr))
          if (!cell) continue
          if (
            cell.kind === 'path' ||
            cell.kind === 'water' ||
            cell.kind === 'gate' ||
            cell.kind === 'house'
          ) {
            const half = (cell.kind === 'water' ? 1.2 : 1.04) + extraPad
            if (Math.abs(wx - cell.x) < half && Math.abs(wz - cell.z) < half) {
              return false
            }
          }
        }
      }
      if (
        OUTER_DIORAMA_EXCLUSIONS.some((ex) => Math.hypot(wx - ex.x, wz - ex.z) < ex.r + extraPad)
      ) {
        return false
      }
      return true
    }

    for (const p of tileLayout.props) {
      const tuftN = p.kind === 'tree' || p.kind === 'rock' ? 5 : 3
      for (let i = 0; i < tuftN; i++) {
        const ang = rng() * Math.PI * 2
        const rad = 0.56 + rng() * 0.34
        const tx = p.x + Math.cos(ang) * rad
        const tz = p.z + Math.sin(ang) * rad
        if (!isClutterSpotClear(tx, tz, 0.18)) continue
        tuftList.push({
          x: tx,
          z: tz,
          s: 0.8 + rng() * 0.55,
          rotY: rng() * Math.PI * 2,
        })
        if (rng() > 0.48) {
          bloomList.push({
            x: tx + Math.cos(ang) * 0.08,
            z: tz + Math.sin(ang) * 0.08,
            s: 0.85 + rng() * 0.5,
            rotY: rng() * Math.PI * 2,
          })
        }
      }
      if (p.kind === 'tree' || p.kind === 'crypt' || p.kind === 'rock' || p.kind === 'grave') {
        const mCount = 2 + Math.floor(rng() * 3)
        const baseAng = rng() * Math.PI * 2
        for (let m = 0; m < mCount; m++) {
          const a = baseAng + (m - 1) * 0.38
          const r = 0.56 + rng() * 0.24
          const mx = p.x + Math.cos(a) * r
          const mz = p.z + Math.sin(a) * r
          if (!isClutterSpotClear(mx, mz, 0.16)) continue
          mushList.push({
            x: mx,
            z: mz,
            s: 0.72 + rng() * 0.55,
            tilt: (rng() - 0.5) * 0.22,
          })
        }
        const px = p.x + (rng() - 0.5) * 0.9
        const pz = p.z + (rng() - 0.5) * 0.9
        if (isClutterSpotClear(px, pz, 0.24)) {
          pebbleList.push({
            x: px,
            z: pz,
            s: 0.24 + rng() * 0.2,
            rotY: rng() * Math.PI,
          })
        }
      }
    }

    for (let i = 0; i < 84; i++) {
      const side = i % 4
      let x = 0
      let z = 0
      if (side === 0) {
        x = (rng() - 0.5) * 35
        z = -12.1 - rng() * 0.8
      } else if (side === 1) {
        x = (rng() - 0.5) * 35
        z = 11.9 + rng() * 0.9
      } else if (side === 2) {
        x = -18.5 - rng() * 0.9
        z = (rng() - 0.5) * 22
      } else {
        x = 18.5 + rng() * 0.9
        z = (rng() - 0.5) * 22
      }
      if (!isClutterSpotClear(x, z, 0.25)) continue
      tuftList.push({ x, z, s: 0.9 + rng() * 0.65, rotY: rng() * Math.PI * 2 })
      if (rng() > 0.52) {
        bloomList.push({
          x: x + (rng() - 0.5) * 0.22,
          z: z + (rng() - 0.5) * 0.22,
          s: 0.9 + rng() * 0.5,
          rotY: rng() * Math.PI * 2,
        })
      }
      if (rng() > 0.74) {
        pebbleList.push({
          x: x + (rng() - 0.5) * 0.35,
          z: z + (rng() - 0.5) * 0.35,
          s: 0.22 + rng() * 0.26,
          rotY: rng() * Math.PI,
        })
      }
    }

    let tries = 0
    while (bushList.length < 40 && tries < 520) {
      tries++
      const ang = rng() * Math.PI * 2
      const rad = 15.2 + rng() * 11.5
      const x = Math.cos(ang) * rad * 1.4
      const z = Math.sin(ang) * rad * 0.94
      if (Math.abs(x) < 19.6 && Math.abs(z) < 13.4) continue
      if (!isClutterSpotClear(x, z, 1.15)) continue
      bushList.push({ x, z, s: 0.72 + rng() * 0.7, rotY: rng() * Math.PI })
      if (rng() > 0.62) {
        const px = x + (rng() - 0.5) * 1.8
        const pz = z + (rng() - 0.5) * 1.8
        if (isClutterSpotClear(px, pz, 0.45)) {
          pebbleList.push({
            x: px,
            z: pz,
            s: 0.3 + rng() * 0.32,
            rotY: rng() * Math.PI,
          })
        }
      }
    }

    return {
      tufts: tuftList,
      blooms: bloomList,
      mushrooms: mushList,
      bushes: bushList,
      pebbles: pebbleList,
    }
  }, [mapDef.seed, tileLayout])

  useEffect(() => {
    const s = mapDef.seed
    if (tuftRef.current) {
      tufts.forEach((tf, i) => {
        const gy = getTerrainHeightAt(s, tf.x, tf.z)
        _detailDummy.position.set(tf.x, gy, tf.z)
        _detailDummy.rotation.set(0, tf.rotY, 0)
        _detailDummy.scale.setScalar(tf.s)
        _detailDummy.updateMatrix()
        tuftRef.current!.setMatrixAt(i, _detailDummy.matrix)
      })
      tuftRef.current.instanceMatrix.needsUpdate = true
    }
    if (bloomRef.current) {
      blooms.forEach((bl, i) => {
        const gy = getTerrainHeightAt(s, bl.x, bl.z)
        _detailDummy.position.set(bl.x, gy + 0.18 * bl.s, bl.z)
        _detailDummy.rotation.set(0, bl.rotY, 0)
        _detailDummy.scale.setScalar(bl.s)
        _detailDummy.updateMatrix()
        bloomRef.current!.setMatrixAt(i, _detailDummy.matrix)
      })
      bloomRef.current.instanceMatrix.needsUpdate = true
    }
    if (mushRef.current) {
      mushrooms.forEach((m, i) => {
        const gy = getTerrainHeightAt(s, m.x, m.z)
        _detailDummy.position.set(m.x, gy, m.z)
        _detailDummy.rotation.set(m.tilt, i * 1.1, m.tilt * 0.6)
        _detailDummy.scale.setScalar(m.s)
        _detailDummy.updateMatrix()
        mushRef.current!.setMatrixAt(i, _detailDummy.matrix)
      })
      mushRef.current.instanceMatrix.needsUpdate = true
    }
    if (bushRef.current) {
      bushes.forEach((b, i) => {
        const gy = getTerrainHeightAt(s, b.x, b.z)
        _detailDummy.position.set(b.x, gy + 0.42 * b.s, b.z)
        _detailDummy.rotation.set(0.06, b.rotY, 0.05)
        _detailDummy.scale.set(b.s * 1.25, b.s * 0.85, b.s * 1.18)
        _detailDummy.updateMatrix()
        bushRef.current!.setMatrixAt(i, _detailDummy.matrix)
      })
      bushRef.current.instanceMatrix.needsUpdate = true
    }
    if (pebbleRef.current) {
      pebbles.forEach((pb, i) => {
        const gy = getTerrainHeightAt(s, pb.x, pb.z)
        _detailDummy.position.set(pb.x, gy + 0.2 * pb.s, pb.z)
        _detailDummy.rotation.set(0.15, pb.rotY, 0.12)
        _detailDummy.scale.setScalar(pb.s)
        _detailDummy.updateMatrix()
        pebbleRef.current!.setMatrixAt(i, _detailDummy.matrix)
      })
      pebbleRef.current.instanceMatrix.needsUpdate = true
    }
  }, [mapDef.seed, tufts, blooms, mushrooms, bushes, pebbles])

  const bloomColor =
    mapDef.biome === 'autumn'
      ? '#fb923c'
      : mapDef.biome === 'winter'
        ? '#e0f2fe'
        : mapDef.biome === 'crimson'
          ? '#fda4af'
          : mapDef.biome === 'crypt'
            ? '#ddd6fe'
            : '#fef08a'

  const mushColor =
    mapDef.biome === 'marsh'
      ? '#34d399'
      : mapDef.biome === 'autumn'
        ? '#f97316'
        : mapDef.biome === 'crimson'
          ? '#f43f5e'
          : mapDef.biome === 'crypt'
            ? '#a855f7'
            : '#38bdf8'

  return (
    <group>
      {tufts.length > 0 && (
        <instancedMesh
          ref={tuftRef}
          args={[assets.grassClumpGeom, undefined, tufts.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={palette.grassHighlight}
            roughness={0.92}
            metalness={0}
          />
        </instancedMesh>
      )}
      {blooms.length > 0 && (
        <instancedMesh
          ref={bloomRef}
          args={[assets.flowerBloomGeom, undefined, blooms.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={bloomColor}
            emissive={bloomColor}
            emissiveIntensity={0.35}
            roughness={0.62}
            metalness={0}
          />
        </instancedMesh>
      )}
      {mushrooms.length > 0 && (
        <instancedMesh
          ref={mushRef}
          args={[assets.mushroomGeom, undefined, mushrooms.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.foliageBladeTex}
            color={mushColor}
            emissive={mushColor}
            emissiveIntensity={0.55}
            roughness={0.58}
            metalness={0}
          />
        </instancedMesh>
      )}
      {bushes.length > 0 && (
        <instancedMesh
          ref={bushRef}
          args={[assets.foliageClusterGeom, bushMat, bushes.length]}
          frustumCulled={false}
          receiveShadow
          raycast={() => null}
        />
      )}
      {pebbles.length > 0 && (
        <instancedMesh
          ref={pebbleRef}
          args={[assets.boulderGeom, undefined, pebbles.length]}
          frustumCulled={false}
          receiveShadow
          raycast={() => null}
        >
          <meshStandardMaterial
            map={assets.mossStoneTex}
            bumpMap={assets.stoneBump}
            bumpScale={0.05}
            color={palette.curbColor}
            roughness={0.92}
            metalness={0}
          />
        </instancedMesh>
      )}
    </group>
  )
}

/**
 * 6. Mid-Poly Water-Edge Storytelling (Curled-Rim Lily Pads ~192 tris, 6-Petal Lotus ~192 tris & Smooth Cattails)
 */
function WaterEdgeStorytelling({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const lilyRefs = useRef<(THREE.Group | null)[]>([])

  const { lilies, reeds } = useMemo(() => {
    if (!mapDef.waterRects || mapDef.waterRects.length === 0) {
      return { lilies: [], reeds: [] }
    }
    const rng = createSeededRandom(mapDef.seed * 53 + 7)
    const bridgeSet = new Set(
      tileLayout.bridges.map((b) => `${Math.round(b.x)}_${Math.round(b.z)}`),
    )
    const lilyList: {
      x: number
      z: number
      s: number
      rotY: number
      hasFlower: boolean
      phase: number
    }[] = []
    const reedList: { x: number; z: number; h: number; lean: number }[] = []

    for (const wt of tileLayout.waterTiles) {
      if (bridgeSet.has(`${Math.round(wt.x)}_${Math.round(wt.z)}`)) continue
      // Keep lilies & reeds well clear of bridge abutments & arches
      const nearBridge = tileLayout.bridges.some((b) => Math.hypot(b.x - wt.x, b.z - wt.z) < 2.2)
      if (nearBridge) continue
      if (mapDef.biome !== 'winter' && rng() > 0.36) {
        lilyList.push({
          x: wt.x + (rng() - 0.5) * 1.0,
          z: wt.z + (rng() - 0.5) * 1.0,
          s: 0.78 + rng() * 0.52,
          rotY: rng() * Math.PI * 2,
          hasFlower: rng() > 0.45,
          phase: rng() * Math.PI * 2,
        })
      }
      if (rng() > 0.48) {
        const edgeSide = rng() > 0.5 ? 1 : -1
        reedList.push({
          x: wt.x + edgeSide * 0.88,
          z: wt.z + (rng() - 0.5) * 1.1,
          h: 0.65 + rng() * 0.48,
          lean: (rng() - 0.5) * 0.16,
        })
      }
    }

    return { lilies: lilyList, reeds: reedList }
  }, [mapDef.seed, mapDef.biome, mapDef.waterRects, tileLayout.waterTiles, tileLayout.bridges])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    lilies.forEach((l, i) => {
      const grp = lilyRefs.current[i]
      if (!grp) return
      grp.position.y = 0.068 + Math.sin(t * 2.0 + l.phase) * 0.012
      grp.rotation.y = l.rotY + Math.sin(t * 0.8 + l.phase) * 0.1
    })
  })

  if (lilies.length === 0 && reeds.length === 0) {
    return null
  }

  return (
    <group>
      {lilies.map((l, i) => (
        <group
          key={`ly-${i}`}
          ref={(el) => {
            lilyRefs.current[i] = el
          }}
          position={[l.x, 0.068, l.z]}
          scale={l.s}
        >
          <mesh geometry={assets.lilyPadGeom} raycast={() => null}>
            <meshStandardMaterial
              map={assets.foliageBladeTex}
              color="#267d54"
              roughness={0.78}
              metalness={0}
              side={THREE.DoubleSide}
            />
          </mesh>
          {l.hasFlower && (
            <mesh
              geometry={assets.flowerBloomGeom}
              position={[0, 0.02, 0]}
              scale={1.1}
              raycast={() => null}
            >
              <meshStandardMaterial
                map={assets.foliageBladeTex}
                color="#fbcfe8"
                emissive="#f472b6"
                emissiveIntensity={0.4}
                roughness={0.55}
              />
            </mesh>
          )}
        </group>
      ))}
      {reeds.map((rd, i) => (
        <group
          key={`rd-${i}`}
          position={[rd.x, 0, rd.z]}
          rotation={[rd.lean, i * 0.8, rd.lean * 0.6]}
        >
          <mesh position={[0, rd.h * 0.5, 0]}>
            <cylinderGeometry args={[0.022, 0.034, rd.h, 8]} />
            <meshStandardMaterial
              map={assets.foliageBladeTex}
              color="#34724a"
              roughness={0.88}
              metalness={0}
            />
          </mesh>
          <mesh position={[0, rd.h * 0.88, 0]}>
            <capsuleGeometry args={[0.045, 0.14, 6, 10]} />
            <meshStandardMaterial
              map={assets.velvetTex}
              color="#784b2c"
              roughness={0.9}
              metalness={0}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/**
 * 7. Ornate Curved S-Scroll Cast-Iron Manor Park Benches (~640 tris each)
 * + Twin-Wing Sculpted Luna Moths (~144 tris each) orbiting every streetlamp!
 */
function EstateBenchesAndMoths({ tileLayout }: { tileLayout: MapTileLayout }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const mothRefs = useRef<(THREE.Mesh | null)[]>([])

  const lampPositions = useMemo(
    () => tileLayout.props.filter((p) => p.kind === 'lamp').map((p) => ({ x: p.x, z: p.z })),
    [tileLayout.props],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    lampPositions.forEach((lp, idx) => {
      for (let m = 0; m < 3; m++) {
        const mesh = mothRefs.current[idx * 3 + m]
        if (!mesh) continue
        const ang = t * (2.4 + m * 1.1) + idx * 1.9 + m * 2.1
        const rad = 0.42 + Math.sin(t * 3.5 + m) * 0.14
        mesh.position.set(
          lp.x + Math.cos(ang) * rad,
          2.45 + Math.sin(t * 4.2 + idx + m) * 0.2,
          lp.z + Math.sin(ang) * rad,
        )
        mesh.rotation.set(Math.sin(t * 14 + m) * 0.4, -ang, 0)
      }
    })
  })

  return (
    <group>
      {/* Placed cleanly along the southern manor promenade overlooking the yard (zero road, canal, or build-tile overlap!) */}
      {[-7, 7].map((bx, i) => (
        <group key={`bn-${i}`} position={[bx, 0, 12.35]} rotation={[0, Math.PI, 0]}>
          {/* Curved S-Scroll Cast-Iron Side Frames */}
          {[-0.72, 0.72].map((lx, li) => (
            <mesh
              key={`bl-${li}`}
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
          {/* 3 Separate Curved-Edge Seat Planks + 2 Backrest Planks */}
          {[-0.14, 0.02, 0.18].map((sz, si) => (
            <mesh key={`sp-${si}`} position={[0, 0.42, sz]} castShadow receiveShadow>
              <boxGeometry args={[1.56, 0.045, 0.12]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
            </mesh>
          ))}
          {[0.64, 0.8].map((by, bi) => (
            <mesh
              key={`bp-${bi}`}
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

      {/* Sculpted Twin-Wing Luna Moths orbiting every streetlamp */}
      {lampPositions.map((_, idx) =>
        [0, 1, 2].map((m) => (
          <mesh
            key={`mt-${idx}-${m}`}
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

/**
 * 8. Detailed Victorian Gothic 360° Horizon Panorama:
 * - Sculpted Gothic Abbey Cathedral (flying buttresses, rose window, twin belfry spires & needle finials)
 * - Sculpted Victorian Hilltop Windmill (stone tower, gallery deck, 4 framed lattice canvas sails)
 * - Sculpted Gothic Clocktower Keep (crenellated battlements, Witch's-Cap watch bartizan, Roman clock dial)
 * - Distant Misty Woodland Silhouette Ring (26 shader-lit gothic cypresses ringing the outer hills)
 * - Live GLSL Volumetric Fresnel-Faded Moonbeams, Drifting Nocturnal Clouds & Shooting Stars!
 */
function DistantSkyAndMoonbeams({
  seed,
  housePos,
  palette,
}: {
  seed: number
  housePos: [number, number, number]
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const cloudGroupRef = useRef<THREE.Group>(null)
  const farMillRef = useRef<THREE.Group>(null)
  const shootingStarRef = useRef<THREE.Mesh>(null)
  const horizonTier1Ref = useRef<THREE.InstancedMesh>(null)
  const horizonTier2Ref = useRef<THREE.InstancedMesh>(null)
  const horizonTier3Ref = useRef<THREE.InstancedMesh>(null)
  const horizonTrunksRef = useRef<THREE.InstancedMesh>(null)

  const moonbeamMat = useMemo(
    () => createMoonbeamShaderMaterial(palette.moonColor),
    [palette.moonColor],
  )
  const horizonFoliageMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial(
        palette.treePalette[0],
        palette.moonHalo,
        palette.fogColor,
        42,
        92,
        assets.pineNeedleTex,
      ),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.pineNeedleTex],
  )

  // 26 distant gothic silhouette cypresses ringing the outer misty ridges
  const horizonTrees = useMemo(() => {
    const rng = createSeededRandom(3141)
    return Array.from({ length: 26 }, (_, i) => {
      const ang = (i / 26) * Math.PI * 2 + (rng() - 0.5) * 0.14
      const rad = 31 + rng() * 6
      return {
        x: Math.cos(ang) * rad * 1.15,
        z: Math.sin(ang) * rad * 0.92,
        sx: 1.55 + rng() * 0.9,
        sy: 2.3 + rng() * 1.6,
        rotY: rng() * Math.PI * 2,
      }
    })
  }, [])

  useEffect(() => {
    const t1 = horizonTier1Ref.current
    const t2 = horizonTier2Ref.current
    const t3 = horizonTier3Ref.current
    const trunks = horizonTrunksRef.current
    horizonTrees.forEach((ht, i) => {
      const gy = getTerrainHeightAt(seed, ht.x, ht.z)
      if (trunks) {
        _detailDummy.position.set(ht.x, gy - 0.15, ht.z)
        _detailDummy.rotation.set(0, ht.rotY, 0)
        _detailDummy.scale.set(ht.sx * 0.85, ht.sy * 0.62, ht.sx * 0.85)
        _detailDummy.updateMatrix()
        trunks.setMatrixAt(i, _detailDummy.matrix)
      }
      if (t1) {
        _detailDummy.position.set(ht.x, gy + ht.sy * 0.65, ht.z)
        _detailDummy.rotation.set(0, ht.rotY, 0)
        _detailDummy.scale.set(ht.sx * 1.12, ht.sy * 0.66, ht.sx * 1.12)
        _detailDummy.updateMatrix()
        t1.setMatrixAt(i, _detailDummy.matrix)
      }
      if (t2) {
        _detailDummy.position.set(ht.x, gy + ht.sy * 1.28, ht.z)
        _detailDummy.rotation.set(0, ht.rotY + 0.72, 0)
        _detailDummy.scale.set(ht.sx * 0.86, ht.sy * 0.62, ht.sx * 0.86)
        _detailDummy.updateMatrix()
        t2.setMatrixAt(i, _detailDummy.matrix)
      }
      if (t3) {
        _detailDummy.position.set(ht.x, gy + ht.sy * 1.85, ht.z)
        _detailDummy.rotation.set(0, ht.rotY + 1.44, 0)
        _detailDummy.scale.set(ht.sx * 0.56, ht.sy * 0.55, ht.sx * 0.56)
        _detailDummy.updateMatrix()
        t3.setMatrixAt(i, _detailDummy.matrix)
      }
    })
    if (trunks) trunks.instanceMatrix.needsUpdate = true
    if (t1) t1.instanceMatrix.needsUpdate = true
    if (t2) t2.instanceMatrix.needsUpdate = true
    if (t3) t3.instanceMatrix.needsUpdate = true
  }, [seed, horizonTrees])

  const yCath = getTerrainHeightAt(seed, -25, -34)
  const yMill = getTerrainHeightAt(seed, 26, -32)
  const yKeep = getTerrainHeightAt(seed, -35, -14)

  const cloudTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, 256, 128)
      const puffs = [
        [70, 68, 50],
        [118, 56, 62],
        [170, 66, 52],
        [135, 76, 44],
      ]
      for (const [px, py, r] of puffs) {
        const g = ctx.createRadialGradient(px, py, 6, px, py, r)
        g.addColorStop(0, 'rgba(220, 236, 255, 0.36)')
        g.addColorStop(0.55, 'rgba(180, 208, 248, 0.16)')
        g.addColorStop(1, 'rgba(180, 208, 248, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return new THREE.CanvasTexture(c)
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    moonbeamMat.uniforms.uTime.value = t
    horizonFoliageMat.uniforms.uTime.value = t
    if (cloudGroupRef.current) {
      cloudGroupRef.current.rotation.y += delta * 0.012
    }
    if (farMillRef.current) {
      farMillRef.current.rotation.z = -t * 0.45
    }
    if (shootingStarRef.current) {
      const cycle = t % 11
      if (cycle < 1.05) {
        shootingStarRef.current.visible = true
        const u = cycle / 1.05
        shootingStarRef.current.position.set(-28 + u * 44, 34 - u * 11, -48)
        const mat = shootingStarRef.current.material as THREE.MeshBasicMaterial
        mat.opacity = Math.sin(u * Math.PI) * 0.9
      } else {
        shootingStarRef.current.visible = false
      }
    }
  })

  return (
    <group>
      <mesh
        ref={shootingStarRef}
        position={[0, 30, -48]}
        rotation={[0, 0, -0.25]}
        visible={false}
        raycast={() => null}
      >
        <boxGeometry args={[4.2, 0.14, 0.14]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} fog={false} />
      </mesh>

      <group ref={cloudGroupRef} position={[0, 20, 0]}>
        {[
          {
            pos: [-26, 2, -30] as [number, number, number],
            rotY: 0.4,
            scale: [18, 8, 1] as [number, number, number],
          },
          {
            pos: [14, 4, -36] as [number, number, number],
            rotY: -0.25,
            scale: [22, 9, 1] as [number, number, number],
          },
          {
            pos: [34, 1, -14] as [number, number, number],
            rotY: -1.1,
            scale: [16, 7, 1] as [number, number, number],
          },
          {
            pos: [-34, 3, -6] as [number, number, number],
            rotY: 1.2,
            scale: [18, 8, 1] as [number, number, number],
          },
          {
            pos: [2, 3, -40] as [number, number, number],
            rotY: 0.1,
            scale: [20, 8, 1] as [number, number, number],
          },
        ].map((cl, i) => (
          <mesh
            key={`cl-${i}`}
            position={cl.pos}
            rotation={[0, cl.rotY, 0]}
            scale={cl.scale}
            raycast={() => null}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={cloudTex}
              color={palette.moonHalo}
              transparent
              opacity={0.46}
              fog={false}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* Distant Misty 3-Tier Gothic Cypress Forest Ring (Textured Trunks + 3 Solid GLSL Tiers!) */}
      <instancedMesh
        ref={horizonTrunksRef}
        args={[assets.treeTrunkGeom, undefined, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial map={assets.barkTex} roughness={0.94} />
      </instancedMesh>
      <instancedMesh
        ref={horizonTier1Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={horizonTier2Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={horizonTier3Ref}
        args={[assets.pineCrownGeom, horizonFoliageMat, horizonTrees.length]}
        frustumCulled={false}
        raycast={() => null}
      />

      {/* ================================================================= */}
      {/* A. DETAILED DISTANT GOTHIC ABBEY CATHEDRAL (North-West Ridge)      */}
      {/* ================================================================= */}
      <group position={[-25, yCath + 0.1, -34]} rotation={[0, 0.42, 0]} scale={1.55}>
        {/* Deep hillside retaining plinth so cathedral never floats or clips on slopes */}
        <mesh position={[0, -0.8, 0]}>
          <boxGeometry args={[3.7, 1.6, 2.9]} />
          <meshStandardMaterial map={assets.stoneTex} color="#242033" roughness={0.94} />
        </mesh>
        {/* Stepped stone terrace & central vaulted nave */}
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[3.4, 0.5, 2.6]} />
          <meshStandardMaterial map={assets.stoneTex} color="#302b42" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <boxGeometry args={[2.5, 2.4, 1.9]} />
          <meshStandardMaterial map={assets.stoneTex} color="#3a344f" roughness={0.88} />
        </mesh>
        {/* Pitched Gothic Nave Roof + Central Crossing Fleche Spire */}
        <mesh geometry={assets.cryptPedimentGeom} position={[0, 2.82, 0]} scale={[1.45, 1.5, 1.15]}>
          <meshStandardMaterial map={assets.slateRoofTex} roughness={0.82} />
        </mesh>
        <mesh position={[0, 4.35, -0.15]}>
          <cylinderGeometry args={[0.08, 0.2, 1.5, 8]} />
          <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
        </mesh>
        <mesh position={[0, 5.2, -0.15]}>
          <coneGeometry args={[0.14, 0.9, 6]} />
          <meshStandardMaterial map={assets.wroughtIronTex} metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Flying Buttress Ribs flanking rear nave cleanly behind the twin west belfry towers */}
        {[-1.42, 1.42].map((bx, bi) => (
          <group key={`fb-${bi}`} position={[bx, 1.4, -0.62]}>
            <mesh position={[0, -0.2, 0]}>
              <boxGeometry args={[0.32, 2.1, 0.36]} />
              <meshStandardMaterial map={assets.stoneTex} color="#332e47" roughness={0.9} />
            </mesh>
            <mesh
              position={[bx > 0 ? -0.24 : 0.24, 0.72, 0]}
              rotation={[0, 0, bx > 0 ? 0.55 : -0.55]}
            >
              <boxGeometry args={[0.62, 0.16, 0.2]} />
              <meshStandardMaterial color="#453e5c" roughness={0.88} />
            </mesh>
          </group>
        ))}
        {/* Glowing Stained-Glass West Rose Window & Pointed Entrance Arch */}
        <mesh position={[0, 2.25, 0.96]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.06, 16]} />
          <meshBasicMaterial color="#fde047" />
        </mesh>
        <mesh position={[0, 2.25, 1.0]}>
          <torusGeometry args={[0.42, 0.055, 6, 16]} />
          <meshStandardMaterial color="#181624" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.05, 0.96]}>
          <boxGeometry args={[0.56, 1.1, 0.06]} />
          <meshBasicMaterial color="#f59e0b" />
        </mesh>
        {/* Twin Tall Gothic Belfry Towers with Concave Witch's-Cap Spires & Needle Crosses */}
        {[-1.08, 1.08].map((tx, ti) => (
          <group key={`cs-${ti}`} position={[tx, 0, 0.12]}>
            <mesh position={[0, 2.3, 0]}>
              <boxGeometry args={[0.92, 4.6, 0.92]} />
              <meshStandardMaterial map={assets.stoneTex} color="#38324d" roughness={0.88} />
            </mesh>
            <mesh position={[0, 4.65, 0]}>
              <boxGeometry args={[1.04, 0.18, 1.04]} />
              <meshStandardMaterial map={assets.plasterTrimTex} color="#6b6385" roughness={0.82} />
            </mesh>
            <mesh
              geometry={assets.victorianSpireGeom}
              position={[0, 4.72, 0]}
              scale={[0.62, 1.05, 0.62]}
            >
              <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
            </mesh>
            <mesh position={[0, 7.38, 0]}>
              <cylinderGeometry args={[0.02, 0.035, 0.56, 6]} />
              <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Glowing tall Gothic belfry lancet window */}
            <mesh position={[0, 3.85, 0.48]}>
              <boxGeometry args={[0.24, 0.68, 0.05]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================================================================= */}
      {/* B. DETAILED VICTORIAN HILLTOP WINDMILL (North-East Ridge)          */}
      {/* ================================================================= */}
      <group position={[26, yMill + 0.1, -32]} rotation={[0, -0.48, 0]} scale={1.38}>
        <mesh position={[0, -0.75, 0]}>
          <cylinderGeometry args={[1.52, 1.75, 1.5, 12]} />
          <meshStandardMaterial map={assets.stoneTex} color="#2a2538" roughness={0.94} />
        </mesh>
        {/* Ashlar Stone Tapered Mill Tower + Overhanging Timber Gallery Walk */}
        <mesh position={[0, 2.3, 0]}>
          <cylinderGeometry args={[0.82, 1.38, 4.6, 12]} />
          <meshStandardMaterial map={assets.stoneTex} color="#413b52" roughness={0.88} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <cylinderGeometry args={[1.42, 1.32, 0.18, 12]} />
          <meshStandardMaterial map={assets.woodTex} color="#4a3121" roughness={0.86} />
        </mesh>
        <mesh position={[0, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.38, 0.04, 6, 16]} />
          <meshStandardMaterial color="#181624" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Curved Onion-Cupola Rotating Mill Cap + Rear Tailpole */}
        <mesh geometry={assets.cupolaRoofGeom} position={[0, 4.58, 0]} scale={[1.72, 1.72, 1.72]}>
          <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
        </mesh>
        <mesh position={[0, 2.35, -1.78]} rotation={[0.56, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.075, 4.95, 6]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.88} />
        </mesh>
        {/* 4 Detailed Wooden Lattice-Framed Canvas Windmill Sails! */}
        <group ref={farMillRef} position={[0, 4.15, 0.98]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 0.36, 10]} />
            <meshStandardMaterial color="#2c2538" metalness={0.5} roughness={0.45} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, bi) => (
            <group key={`wms-${bi}`} rotation={[0, 0, ang]}>
              {/* Main heavy timber sail spar */}
              <mesh position={[0, 1.45, 0]}>
                <boxGeometry args={[0.1, 2.75, 0.08]} />
                <meshStandardMaterial map={assets.woodTex} color="#452b1a" roughness={0.86} />
              </mesh>
              {/* Weathered woven canvas sailcloth panel offset along spar */}
              <mesh position={[0.28, 1.62, -0.02]}>
                <boxGeometry args={[0.46, 2.15, 0.025]} />
                <meshStandardMaterial
                  map={assets.velvetTex}
                  color="#b8c4d4"
                  roughness={0.92}
                  transparent
                  opacity={0.88}
                />
              </mesh>
              {/* Wooden lattice crossbars across sail */}
              {[0.72, 1.28, 1.84, 2.4].map((ry, ri) => (
                <mesh key={`wmr-${ri}`} position={[0.24, ry, 0.01]}>
                  <boxGeometry args={[0.56, 0.045, 0.04]} />
                  <meshStandardMaterial map={assets.woodTex} color="#54321c" roughness={0.86} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
        {/* Glowing Miller's Cottage Windows & Door */}
        <mesh position={[0, 1.7, 1.18]}>
          <boxGeometry args={[0.34, 0.5, 0.06]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
        <mesh position={[0, 0.72, 1.32]}>
          <boxGeometry args={[0.42, 0.78, 0.08]} />
          <meshStandardMaterial map={assets.woodTex} color="#3b2214" roughness={0.88} />
        </mesh>
      </group>

      {/* ================================================================= */}
      {/* C. DETAILED GOTHIC CLOCKTOWER KEEP (West Ridge)                   */}
      {/* ================================================================= */}
      <group position={[-35, yKeep + 0.1, -14]} rotation={[0, 1.1, 0]} scale={1.45}>
        <mesh position={[0, -0.85, 0]}>
          <boxGeometry args={[2.35, 1.7, 2.35]} />
          <meshStandardMaterial map={assets.stoneTex} color="#262336" roughness={0.94} />
        </mesh>
        {/* Tapered Stone Watchtower Shaft + Stepped Buttresses */}
        <mesh position={[0, 2.7, 0]}>
          <boxGeometry args={[1.95, 5.4, 1.95]} />
          <meshStandardMaterial map={assets.stoneTex} color="#38344b" roughness={0.88} />
        </mesh>
        {/* Corbeled Machicolation Parapet + Individual Crenellated Battlement Merlons */}
        <mesh position={[0, 5.42, 0]}>
          <boxGeometry args={[2.28, 0.36, 2.28]} />
          <meshStandardMaterial map={assets.stoneTex} color="#4e4966" roughness={0.84} />
        </mesh>
        {[
          [-0.95, 0.95],
          [0, 0.95],
          [0.95, 0.95],
          [-0.95, -0.95],
          [0, -0.95],
          [0.95, -0.95],
          [-0.95, 0],
          [0.95, 0],
        ].map(([mx, mz], mi) => (
          <mesh key={`mer-${mi}`} position={[mx, 5.76, mz]}>
            <boxGeometry args={[0.36, 0.36, 0.36]} />
            <meshStandardMaterial map={assets.stoneTex} color="#585273" roughness={0.84} />
          </mesh>
        ))}
        {/* Cantilevered Corner Gothic Bartizan Watch-Turret with Witch's-Cap Spire */}
        <group position={[0.98, 4.6, 0.98]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.48, 0.42, 1.5, 8]} />
            <meshStandardMaterial map={assets.stoneTex} color="#45405c" roughness={0.86} />
          </mesh>
          <mesh
            geometry={assets.victorianSpireGeom}
            position={[0, 1.4, 0]}
            scale={[0.58, 0.72, 0.58]}
          >
            <meshStandardMaterial map={assets.slateRoofTex} roughness={0.78} />
          </mesh>
        </group>
        {/* Glowing Roman-Numeral Victorian Tower Clock Face */}
        <mesh position={[0, 4.18, 1.0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 0.08, 20]} />
          <meshStandardMaterial
            map={assets.clockFaceTex}
            emissive="#fef08a"
            emissiveMap={assets.clockFaceTex}
            emissiveIntensity={1.1}
          />
        </mesh>
        <mesh position={[0, 4.18, 1.04]}>
          <torusGeometry args={[0.58, 0.06, 8, 20]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.3} />
        </mesh>
      </group>

      {/* Volumetric GLSL Fresnel-Faded Moonbeam God Rays (zero hard cylinder edges!) */}
      {[
        [housePos[0] - 2, 7.5, housePos[2] - 1.5],
        [-3.5, 7.0, -2.5],
      ].map((bp, i) => (
        <mesh
          key={`mb-${i}`}
          position={bp as [number, number, number]}
          rotation={[0.25, 0.35, -0.32]}
          material={moonbeamMat}
          raycast={() => null}
        >
          <cylinderGeometry args={[1.1, 4.1, 18, 20, 1, true]} />
        </mesh>
      ))}
    </group>
  )
}

/** Master Mid-Poly Environmental Storytelling Layer (every single model 120–1000 polygons!). */
export const EstateStorytellingDetails = React.memo(function EstateStorytellingDetails({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
}) {
  const palette = BIOME_PALETTES[mapDef.biome]
  return (
    <group>
      <CirclingNightBats center={mapDef.housePos} />
      <PerchedRavens seed={mapDef.seed} />
      <FenceWroughtIronSwags />
      <GrandOuterDioramaLandmarks seed={mapDef.seed} biome={mapDef.biome} palette={palette} />
      <BotanicalMicroClutter mapDef={mapDef} tileLayout={tileLayout} palette={palette} />
      <WaterEdgeStorytelling mapDef={mapDef} tileLayout={tileLayout} />
      <EstateBenchesAndMoths tileLayout={tileLayout} />
      <DistantSkyAndMoonbeams seed={mapDef.seed} housePos={mapDef.housePos} palette={palette} />
    </group>
  )
})
