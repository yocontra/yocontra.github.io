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
import { createChimneySmokeShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { FoundationAndWalls } from './HauntedHouseBase.tsx'
import { ChimneyAndIvy, MansionPorch, VictorianWindow } from './HauntedHouseDetails.tsx'
import { MansardAndGables, TurretsAssembly } from './HauntedHouseRoof.tsx'
import { HouseUpgradesDecor } from './HauntedHouseUpgrades.tsx'
import { buildHouseTextures } from './houseTextures.ts'

function HauntedHouseWindows({
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
  hasSecondTurret,
}: {
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
  hasSecondTurret: boolean
}) {
  return (
    <>
      <VictorianWindow
        position={[-1.26, 1.38, 1.74]}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[0]}
        flowerBox
      />
      <VictorianWindow
        position={[1.26, 1.38, 1.74]}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[1]}
        crookedRightShutter
        flowerBox
      />
      {[-1.26, 0, 1.26].map((wx, wi) => (
        <VictorianWindow
          key={`w2f-${wx}`}
          position={[wx, 3.16, 1.74]}
          width={wx === 0 ? 0.5 : 0.48}
          height={0.84}
          stainedGlassTex={stainedGlassTex}
          trimColor={trimColor}
          windowBoost={windowBoost}
          registerMat={registerMats[2 + wi]}
        />
      ))}
      <VictorianWindow
        position={[2.14, 1.38, 0.58]}
        rotationY={Math.PI / 2}
        width={0.48}
        height={0.8}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[8]}
      />
      <VictorianWindow
        position={[2.14, 3.16, 0.58]}
        rotationY={Math.PI / 2}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[9]}
      />
      <VictorianWindow
        position={[-2.14, 3.16, -0.78]}
        rotationY={-Math.PI / 2}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[10]}
      />
      <VictorianWindow
        position={[-0.95, 3.16, -1.74]}
        rotationY={Math.PI}
        width={0.48}
        height={0.84}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMat={registerMats[11]}
      />
      {hasSecondTurret ? null : (
        <VictorianWindow
          position={[0.72, 3.16, -1.74]}
          rotationY={Math.PI}
          width={0.48}
          height={0.84}
          stainedGlassTex={stainedGlassTex}
          trimColor={trimColor}
          windowBoost={windowBoost}
          registerMat={registerMats[12]}
        />
      )}
    </>
  )
}

function updateHouseWindowMats(
  mats: (MeshStandardMaterial | null)[],
  isDanger: boolean,
  windowBoost: number,
  t: number,
): void {
  const tint = isDanger ? '#fca5a5' : '#fef08a'
  const glow = isDanger ? '#ef4444' : '#f59e0b'
  for (let i = 0; i < mats.length; i++) {
    const mat = mats[i]
    if (!mat) {
      continue
    }
    mat.color.set(tint)
    mat.emissive.set(glow)
    const flicker =
      i === 5 || i === 6
        ? 0.85 + Math.sin(t * 7.5 + i * 2.1) * 0.18 + Math.sin(t * 19 + i) * 0.08
        : 0.96 + Math.sin(t * 3.1 + i) * 0.05
    mat.emissiveIntensity = 1.5 * windowBoost * flicker
  }
}

function animateHouseFrame(ctx: {
  t: number
  delta: number
  position: [number, number, number]
  healthRatioRef: RefObject<number>
  hitPulseRef: RefObject<number>
  upgrades: HomeUpgradesState
  windowBoost: number
  smokeMat: ShaderMaterial
  refs: {
    groupRef: RefObject<Group | null>
    porchLightRef: RefObject<PointLight | null>
    wardRingRef: RefObject<Mesh | null>
    centuryHaloRef: RefObject<Group | null>
    weathervaneRef: RefObject<Group | null>
    rockingChairRef: RefObject<Group | null>
    catTailRef: RefObject<Mesh | null>
    windowMatsRef: RefObject<(MeshStandardMaterial | null)[]>
  }
}): void {
  const { t, delta, position, healthRatioRef, hitPulseRef, upgrades, windowBoost, smokeMat, refs } =
    ctx
  const isDanger = healthRatioRef.current <= 0.35
  if (hitPulseRef.current > 0) {
    hitPulseRef.current = Math.max(0, hitPulseRef.current - delta * 3.5)
  }
  if (refs.groupRef.current) {
    const shake = hitPulseRef.current
    refs.groupRef.current.position.x =
      position[0] + (shake > 0 ? Math.sin(t * 58) * 0.2 * shake : 0)
    refs.groupRef.current.position.z =
      position[2] + (shake > 0 ? Math.cos(t * 52) * 0.15 * shake : 0)
  }
  if (refs.porchLightRef.current) {
    const baseIntensity = 16 + upgrades.porch_lamps * 3.5
    refs.porchLightRef.current.intensity =
      baseIntensity + Math.sin(t * 7) * 1.4 + Math.sin(t * 17) * 0.7
    refs.porchLightRef.current.color.set(isDanger ? '#f87171' : '#ffb84d')
  }
  updateHouseWindowMats(refs.windowMatsRef.current, isDanger, windowBoost, t)
  if (refs.wardRingRef.current) {
    refs.wardRingRef.current.rotation.z = t * 0.45
  }
  if (refs.centuryHaloRef.current) {
    refs.centuryHaloRef.current.rotation.y = t * 0.85
    refs.centuryHaloRef.current.position.y = 7.42 + Math.sin(t * 2.2) * 0.14
  }
  if (refs.weathervaneRef.current) {
    refs.weathervaneRef.current.rotation.y = Math.sin(t * 0.7) * 0.45 + Math.cos(t * 0.31) * 0.3
  }
  if (refs.rockingChairRef.current) {
    refs.rockingChairRef.current.rotation.x = Math.sin(t * 1.9) * 0.14
  }
  if (refs.catTailRef.current) {
    refs.catTailRef.current.rotation.z = Math.sin(t * 2.6) * 0.42
  }
  smokeMat.uniforms.uTime.value = t
}

function getWardColor(centuryCrown: boolean, sturdyRoof: number): string {
  if (centuryCrown) {
    return '#fef08a'
  }
  return sturdyRoof > 0 ? '#fde047' : '#7dd3fc'
}

/** Showstopper Second-Empire / Queen Anne Victorian Haunted Mansion. */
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
  const smokeMat = useMemo(() => createChimneySmokeShaderMaterial(), [])
  const weathervaneRef = useRef<Group>(null)
  const rockingChairRef = useRef<Group>(null)
  const catTailRef = useRef<Mesh>(null)
  const wardRingRef = useRef<Mesh>(null)
  const centuryHaloRef = useRef<Group>(null)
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

  useFrame(({ clock }, delta) => {
    animateHouseFrame({
      t: clock.getElapsedTime(),
      delta,
      position,
      healthRatioRef,
      hitPulseRef,
      upgrades,
      windowBoost,
      smokeMat,
      refs: {
        groupRef,
        porchLightRef,
        wardRingRef,
        centuryHaloRef,
        weathervaneRef,
        rockingChairRef,
        catTailRef,
        windowMatsRef,
      },
    })
  })

  return (
    <group ref={groupRef} position={position} rotation={[0, rotY, 0]} scale={0.86}>
      <mesh position={[0, 0.03, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.4, 28]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.46} depthWrite={false} />
      </mesh>
      <mesh
        ref={wardRingRef}
        position={[0, 0.075, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[centuryCrown ? 7.9 : 7.2, centuryCrown ? 7.9 : 7.2]} />
        <meshBasicMaterial
          map={wardRuneTex}
          color={getWardColor(centuryCrown, upgrades.sturdy_roof)}
          transparent
          opacity={centuryCrown ? 0.72 : 0.34 + upgrades.sturdy_roof * 0.12}
          depthWrite={false}
        />
      </mesh>
      <FoundationAndWalls
        sidingTex={sidingTex}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMats={registerMats}
      />
      <MansionPorch
        trimColor={trimColor}
        roofTex={roofTex}
        rockingChairRef={rockingChairRef}
        catTailRef={catTailRef}
      />
      <HauntedHouseWindows
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMats={registerMats}
        hasSecondTurret={hasSecondTurret}
      />
      <MansardAndGables
        sidingTex={sidingTex}
        roofTex={roofTex}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
        registerMats={registerMats}
        weathervaneRef={weathervaneRef}
      />
      <TurretsAssembly
        hasSecondTurret={hasSecondTurret}
        sidingTex={sidingTex}
        roofTex={roofTex}
        stainedGlassTex={stainedGlassTex}
        trimColor={trimColor}
        windowBoost={windowBoost}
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
