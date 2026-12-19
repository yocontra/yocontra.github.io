import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useMemo, useRef } from 'react'
import type {
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  ShaderMaterial,
} from 'three'
import type { HomeUpgradesState } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { createChimneySmokeShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { ChimneyAndIvy, IRON_COLOR, MansionPorch, VictorianWindow } from './HauntedHouseDetails.tsx'
import { MansardAndGables, TurretsAssembly } from './HauntedHouseRoof.tsx'
import { HouseUpgradesDecor } from './HauntedHouseUpgrades.tsx'
import { buildHouseTextures } from './houseTextures.ts'

function FoundationAndWalls({
  sidingTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
}: {
  sidingTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
}) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt(
      `tr=pl:c=${trimColor},r=.7 | tr72=pl:c=${trimColor},r=.72 | ir=${IRON_COLOR},r=.35,m=.75 | bk=#09070f,r=.95`,
    ),
    sd: { map: sidingTex, roughness: 0.84 },
  }
  return (
    <>
      {P.m(m)`
        b 4.48,0.56,3.68 | 0,0.28,0 | stB:b=.06 | - | 3
        b 4.58,0.1,3.78 | 0,0.58,0 | pl:c=#788296,r=.82 | - | 3
        ${P.sF((s) => [`b 0.04,0.3,0.64 | ${s * 2.25},0.28,-0.35 | bk`, ...[-0.18, 0, 0.18].map((bz) => `c 0.015,0.015,0.28,6 | ${s * 2.27},0.28,${-0.35 + bz} | ir`)])}
        b 4.24,3.32,3.44 | 0,2.26,0 | sd | - | 3
        ${P.q((sx, sz) => `b 0.18,3.34,0.18 | ${sx * 2.1},2.26,${sz * 1.7} | tr72 | - | 1`)}
        b 4.42,0.14,3.62 | 0,2.32,0 | tr | - | 1
        b 4.64,0.16,3.84 | 0,3.98,0 | pl:c=${trimColor},r=.68 | - | 3
        ${[-1.7, -0.85, 0, 0.85, 1.7].flatMap((bx) => P.s((s) => `b 0.12,0.16,0.18 | ${bx},3.84,${s * 1.82} | tr | - | 1`))}
        b 1.08,1.44,0.1 | 0,1.32,1.71 | #181426,r=.82 | - | 1
        b 0.92,1.34,0.08 | 0,1.28,1.76 | wdB:b=.04,c=#5c3a28,r=.8
        b 0.03,1.32,0.02 | 0,1.28,1.805 | ir
        ${[0.96, 1.56].flatMap((hy) => P.s((s) => `b 0.2,0.045,0.02 | ${s * 0.36},${hy},1.806 | ${IRON_COLOR},r=.32,m=.78`))}
        ${P.s((s) => `t 0.048,0.014,8,14 | ${s * 0.14},1.28,1.825 | br:r=.28,m=.8`)}
        g ${a.gothicWindowHoodGeom} | 0,2.04,1.79 | ${trimColor},r=.62 | - | 1 | 1.45,0.65,1.1
      `}
      <mesh position={[0, 1.98, 1.765]}>
        <boxGeometry args={[0.78, 0.16, 0.04]} />
        <meshStandardMaterial
          ref={registerMats[14]}
          map={stainedGlassTex}
          emissiveMap={stainedGlassTex}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.45 * windowBoost}
        />
      </mesh>
    </>
  )
}

const HOUSE_WINDOWS: readonly [string, number, number, number, number, boolean?, boolean?][] = [
  ['-1.26,1.38,1.74', 0, 0.48, 0.8, 0, false, true],
  ['1.26,1.38,1.74', 0, 0.48, 0.8, 1, true, true],
  ['-1.26,3.16,1.74', 0, 0.48, 0.84, 2],
  ['0,3.16,1.74', 0, 0.5, 0.84, 3],
  ['1.26,3.16,1.74', 0, 0.48, 0.84, 4],
  ['2.14,1.38,0.58', P.HPI, 0.48, 0.8, 8],
  ['2.14,3.16,0.58', P.HPI, 0.48, 0.84, 9],
  ['-2.14,3.16,-0.78', -P.HPI, 0.48, 0.84, 10],
  ['-0.95,3.16,-1.74', Math.PI, 0.48, 0.84, 11],
]

function getWindowTint(isDanger: boolean, brightLevel: number): [string, string] {
  if (isDanger) {
    return ['#fca5a5', '#ef4444']
  }
  if (brightLevel >= 2) {
    return ['#ffedd5', '#f97316']
  }
  if (brightLevel >= 1) {
    return ['#fee4a2', '#f78810']
  }
  return ['#fef08a', '#f59e0b']
}

function updateHouseWindowMats(
  mats: (MeshStandardMaterial | null)[],
  isDanger: boolean,
  windowBoost: number,
  state: { t: number; brightLevel: number },
): void {
  const [tint, glow] = getWindowTint(isDanger, state.brightLevel)
  for (let i = 0; i < mats.length; i++) {
    const mat = mats[i]
    if (!mat) {
      continue
    }
    mat.color.set(tint)
    mat.emissive.set(glow)
    const flicker =
      i === 5 || i === 6
        ? 0.85 + Math.sin(state.t * 7.5 + i * 2.1) * 0.18 + Math.sin(state.t * 19 + i) * 0.08
        : 0.96 + Math.sin(state.t * 3.1 + i) * 0.05
    mat.emissiveIntensity = 1.5 * windowBoost * flicker
  }
}

export function HauntedHouse({
  position,
  rotY,
  style,
  healthRatioRef,
  upgrades,
  hitPulseRef,
  centuryCrown = false,
}: {
  position: [number, number, number]
  rotY: number
  style: 'hill' | 'twin' | 'courtyard'
  healthRatioRef: RefObject<number>
  upgrades: HomeUpgradesState
  hitPulseRef: RefObject<number>
  centuryCrown?: boolean
}) {
  const groupRef = useRef<Group>(null)
  const porchLightRef = useRef<PointLight>(null)
  const weathervaneRef = useRef<Group>(null)
  const rockingChairRef = useRef<Group>(null)
  const catTailRef = useRef<Mesh>(null)
  const wardRingRef = useRef<Mesh>(null)
  const centuryHaloRef = useRef<Group>(null)
  const smokeMat = useMemo(() => createChimneySmokeShaderMaterial(), [])
  const windowMatsRef = useRef<(MeshStandardMaterial | null)[]>([])
  const registerMats = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => (mat: MeshStandardMaterial | null) => {
        windowMatsRef.current[i] = mat
      }),
    [],
  )
  const { sidingTex, roofTex, brickTex, stainedGlassTex, wardRuneTex } = useMemo(
    () => buildHouseTextures(),
    [],
  )

  const windowBoost = 1 + upgrades.bright_windows * 0.45
  const trimColor = upgrades.sturdy_roof >= 1 ? '#d4af37' : '#8e849a'
  const hasSecondTurret = style === 'twin' || style === 'courtyard'
  const wardColor = centuryCrown ? '#fef08a' : (upgrades.sturdy_roof > 0 && '#fde047') || '#7dd3fc'

  useFrame(({ clock }, delta) => {
    const [t, isDanger] = [clock.getElapsedTime(), healthRatioRef.current <= 0.35]
    if (hitPulseRef.current > 0) {
      hitPulseRef.current = Math.max(0, hitPulseRef.current - delta * 3.5)
    }
    if (groupRef.current) {
      const shake = hitPulseRef.current
      groupRef.current.position.x = position[0] + (shake > 0 ? Math.sin(t * 58) * 0.2 * shake : 0)
      groupRef.current.position.z = position[2] + (shake > 0 ? Math.cos(t * 52) * 0.15 * shake : 0)
    }
    if (porchLightRef.current) {
      porchLightRef.current.intensity =
        16 + upgrades.porch_lamps * 3.5 + Math.sin(t * 7) * 1.4 + Math.sin(t * 17) * 0.7
      porchLightRef.current.color.set(isDanger ? '#f87171' : '#ffb84d')
    }
    updateHouseWindowMats(windowMatsRef.current, isDanger, windowBoost, {
      t,
      brightLevel: upgrades.bright_windows,
    })
    const rotTargets: [RefObject<Group | Mesh | null>, 'z' | 'y' | 'x', number][] = [
      [wardRingRef, 'z', t * 0.45],
      [weathervaneRef, 'y', Math.sin(t * 0.7) * 0.45 + Math.cos(t * 0.31) * 0.3],
      [rockingChairRef, 'x', Math.sin(t * 1.9) * 0.14],
      [catTailRef, 'z', Math.sin(t * 2.6) * 0.42],
    ]
    for (const [r, axis, val] of rotTargets) {
      if (r.current) {
        r.current.rotation[axis] = val
      }
    }
    if (centuryHaloRef.current) {
      centuryHaloRef.current.rotation.y = t * 0.85
      centuryHaloRef.current.position.y = 7.42 + Math.sin(t * 2.2) * 0.14
    }
    ;(smokeMat as ShaderMaterial).uniforms.uTime.value = t
  })

  const winCommon = { stainedGlassTex, trimColor, windowBoost }
  const wardSz = centuryCrown ? 7.9 : 7.2
  return (
    <group ref={groupRef} position={position} rotation={[0, rotY, 0]} scale={0.86}>
      <P.Sh r={3.4} y={0.03} op={0.46} segs={28} />
      <mesh
        ref={wardRingRef}
        position={[0, 0.075, 0.2]}
        rotation={[-P.HPI, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[wardSz, wardSz]} />
        <meshBasicMaterial
          map={wardRuneTex}
          color={wardColor}
          transparent
          opacity={centuryCrown ? 0.72 : 0.34 + upgrades.sturdy_roof * 0.12}
          depthWrite={false}
        />
      </mesh>
      <FoundationAndWalls sidingTex={sidingTex} {...winCommon} registerMats={registerMats} />
      <MansionPorch
        trimColor={trimColor}
        roofTex={roofTex}
        rockingChairRef={rockingChairRef}
        catTailRef={catTailRef}
      />
      {HOUSE_WINDOWS.map(([pos, rY, w, h, idx, crooked, flower]) => (
        <VictorianWindow
          key={`hw-${idx}`}
          position={pos.split(',').map(Number) as [number, number, number]}
          rotationY={rY}
          width={w}
          height={h}
          {...winCommon}
          registerMat={registerMats[idx]}
          crookedRightShutter={crooked}
          flowerBox={flower}
        />
      ))}
      {hasSecondTurret ? null : (
        <VictorianWindow
          position={[0.72, 3.16, -1.74]}
          rotationY={Math.PI}
          width={0.48}
          height={0.84}
          {...winCommon}
          registerMat={registerMats[12]}
        />
      )}
      <MansardAndGables
        sidingTex={sidingTex}
        roofTex={roofTex}
        {...winCommon}
        registerMats={registerMats}
        weathervaneRef={weathervaneRef}
      />
      <TurretsAssembly
        hasSecondTurret={hasSecondTurret}
        sidingTex={sidingTex}
        roofTex={roofTex}
        {...winCommon}
        registerMats={registerMats}
      />
      <ChimneyAndIvy brickTex={brickTex} smokeMat={smokeMat} />
      <HouseUpgradesDecor
        upgrades={upgrades}
        centuryCrown={centuryCrown}
        centuryHaloRef={centuryHaloRef}
      />
      <pointLight
        ref={porchLightRef}
        position={[0, 2.5, 3.25]}
        color="#ffb84d"
        intensity={18}
        distance={16}
        decay={1.8}
        castShadow={false}
      />
    </group>
  )
}
