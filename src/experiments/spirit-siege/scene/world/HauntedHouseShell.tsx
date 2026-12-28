import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useMemo, useRef } from 'react'
import {
  Color,
  type Group,
  type MeshStandardMaterial,
  type PointLight,
  type ShaderMaterial,
} from 'three'
import type { SimulationState } from '../../simulation/types.ts'
import type { HomeUpgradesState, HouseMapDef } from '../../types.ts'
import { GlbModel } from '../assets/glbModels.ts'
import type { FlashGate } from '../flash.ts'
import { P } from '../partBuilders.tsx'
import { createChimneySmokeShaderMaterial } from '../shaders/ShaderMaterials.tsx'
import { GroundLightPool } from './FlameEffects.tsx'
import { ManorDoor, TintedGlb } from './HauntedHouseDoor.tsx'
import { buildHouseTextures } from './houseTextures.ts'
import { createDoorState, doorFlare } from './manorDoor.ts'

/** How far a crowned roof lifts what stands on its mast. */
const CROWN_LIFT = 0.98
const PORCH_GLOW = new Color('#ffb84d')
const DOOR_GLOW = new Color('#ffd9a0')
/** As a ghost gets in, every window flashes pale. */
const WINDOW_FLASH = new Color('#ffe9b8')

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

/** The rooms of the Hearth upgrade keep their own colours until the manor is in danger. */
const getRoomTint = (isDanger: boolean): [string, string] =>
  isDanger ? ['#ffb4a0', '#ff5a46'] : ['#ffffff', '#fff0d8']

export function HauntedHouse({
  position,
  rotY,
  style,
  healthRatioRef,
  upgrades,
  hitPulseRef,
  flashGateRef,
  centuryCrown = false,
  mapDef,
  simRef,
  doorInUse,
}: {
  position: [number, number, number]
  rotY: number
  style: 'hill' | 'twin' | 'courtyard'
  healthRatioRef: RefObject<number>
  upgrades: HomeUpgradesState
  hitPulseRef: RefObject<number>
  flashGateRef: RefObject<FlashGate>
  centuryCrown?: boolean
  mapDef: HouseMapDef
  simRef: RefObject<SimulationState>
  /** False on the title and in the upgrade view, where the door stays shut. */
  doorInUse: boolean
}) {
  const groupRef = useRef<Group>(null)
  const porchLightRef = useRef<PointLight>(null)
  const weathervaneRef = useRef<Group>(null)
  const rockingChairRef = useRef<Group>(null)
  const catTailRef = useRef<Group>(null)
  const wardRingRef = useRef<Group>(null)
  const door = useRef(createDoorState())
  const smokeMat = useMemo(() => createChimneySmokeShaderMaterial(), [])
  const windowMatsRef = useRef<MeshStandardMaterial[]>([])
  const fireRoomMatsRef = useRef<MeshStandardMaterial[]>([])
  const lampRoomMatsRef = useRef<MeshStandardMaterial[]>([])

  const { wardRuneTex } = useMemo(() => buildHouseTextures(), [])

  const windowBoost = 1 + upgrades.bright_windows * 0.22
  const hasSecondTurret = style === 'twin' || style === 'courtyard'
  const goldTrim = upgrades.sturdy_roof >= 1
  const houseStem = `haunted-house-${hasSecondTurret ? 'twin' : 'hill'}${goldTrim ? '-gold' : ''}`
  const winStem = `house-windows-${hasSecondTurret ? 'twin' : 'hill'}`
  const wardColor = centuryCrown ? '#fef08a' : (upgrades.sturdy_roof > 0 && '#fde047') || '#7dd3fc'

  useFrame(({ clock }, delta) => {
    const [t, isDanger] = [clock.getElapsedTime(), healthRatioRef.current <= 0.35]
    const d = door.current
    hitPulseRef.current = Math.max(0, hitPulseRef.current - delta * 3.5)
    const shake = hitPulseRef.current
    if (groupRef.current) {
      groupRef.current.position.x = position[0] + Math.sin(t * 58) * 0.2 * shake
      groupRef.current.position.z = position[2] + Math.cos(t * 52) * 0.15 * shake
    }
    const flare = doorFlare(d)
    if (porchLightRef.current) {
      // The flare throws the porch light out over the steps, clear of the porch roof, and a little
      // aside, as in the app.
      porchLightRef.current.position.set(flare, 2.18 - flare * 0.18, 3.32 + flare * 1.6)
      porchLightRef.current.intensity =
        13 +
        upgrades.porch_lamps * 1.5 +
        Math.sin(t * 7) * 0.42 +
        Math.sin(t * 17) * 0.2 +
        d.glow * 5 +
        flare * 48
      if (isDanger) {
        porchLightRef.current.color.set('#f87171')
      } else {
        porchLightRef.current.color.lerpColors(PORCH_GLOW, DOOR_GLOW, d.glow)
      }
    }
    const [tint, glow] = getWindowTint(isDanger, upgrades.bright_windows)
    const flash = 1 + d.glow * 0.4 + flare * 2.6
    const winIntensity = 0.78 * windowBoost * (0.95 + Math.sin(t * 3.4) * 0.05) * flash
    for (const mat of windowMatsRef.current) {
      mat.color.set(tint)
      mat.emissive.set(glow).lerp(WINDOW_FLASH, flare * 0.8)
      mat.emissiveIntensity = winIntensity
    }
    const [roomTint, roomGlow] = getRoomTint(isDanger)
    // A fire flickers; a lamp does not.
    const fire = 0.98 + Math.sin(t * 9.3) * 0.07 + Math.sin(t * 15.1 + 1.3) * 0.05
    for (const [mats, level] of [
      [fireRoomMatsRef.current, fire],
      [lampRoomMatsRef.current, 0.9],
    ] as const) {
      for (const mat of mats) {
        mat.color.set(roomTint)
        mat.emissive.set(roomGlow)
        mat.emissiveIntensity = level * flash
      }
    }
    if (wardRingRef.current) {
      wardRingRef.current.rotation.y = t * 0.45
    }
    if (weathervaneRef.current) {
      weathervaneRef.current.rotation.y = Math.sin(t * 0.7) * 0.45 + Math.cos(t * 0.31) * 0.3
    }
    if (rockingChairRef.current) {
      rockingChairRef.current.rotation.x = Math.sin(t * 1.9) * 0.14
    }
    if (catTailRef.current) {
      catTailRef.current.rotation.z = Math.sin(t * 2.6) * 0.42
    }
    ;(smokeMat as ShaderMaterial).uniforms.uTime.value = t
  })

  const wardSz = centuryCrown ? 7.9 : 7.2
  const mastLift = centuryCrown ? CROWN_LIFT : 0
  return (
    <group ref={groupRef} position={position} rotation={[0, rotY, 0]} scale={0.86}>
      <P.Sh r={3.4} y={0.03} op={0.46} segs={28} />
      <group ref={wardRingRef} position={[0, 0.075, 0.2]}>
        <mesh rotation={[-P.HPI, 0, 0]} raycast={() => null}>
          <planeGeometry args={[wardSz, wardSz]} />
          <meshBasicMaterial
            map={wardRuneTex}
            color={wardColor}
            transparent
            opacity={centuryCrown ? 0.72 : 0.34 + upgrades.sturdy_roof * 0.12}
            depthWrite={false}
          />
        </mesh>
      </group>
      <GlbModel stem={houseStem} castShadow receiveShadow disableRaycast />
      <TintedGlb stem={winStem} matsOutRef={windowMatsRef} />
      <group ref={weathervaneRef} position={[0, 6.36 + mastLift, 0]}>
        <GlbModel
          stem="house-weathervane"
          castShadow={false}
          receiveShadow={false}
          disableRaycast
        />
      </group>
      <group ref={rockingChairRef} position={[-1.12, 0.6, 2.18]}>
        <GlbModel stem="house-rocking-chair" castShadow receiveShadow disableRaycast />
      </group>
      <group ref={catTailRef} position={[1.16, 1.12, 2.52]}>
        <GlbModel stem="house-cat-tail" castShadow={false} receiveShadow={false} disableRaycast />
      </group>
      <ManorDoor
        mapDef={mapDef}
        simRef={simRef}
        hitPulseRef={hitPulseRef}
        flashGateRef={flashGateRef}
        doorRef={door}
        inUse={doorInUse}
      />
      {/* Upgrade tracks */}
      {upgrades.porch_lamps >= 1 ? <GlbModel stem="house-porch-lamps" disableRaycast /> : null}
      {upgrades.porch_lamps >= 2 ? <GlbModel stem="house-porch-lamps-2" disableRaycast /> : null}
      {upgrades.porch_lamps >= 3 ? <GlbModel stem="house-porch-lamps-3" disableRaycast /> : null}
      {upgrades.sturdy_roof >= 1 ? (
        <GlbModel
          stem="house-roof-ward"
          position={[0, 6.62 + mastLift, 0]}
          scale={0.94 + upgrades.sturdy_roof * 0.06}
          disableRaycast
        />
      ) : null}
      {upgrades.sturdy_roof >= 2 ? <GlbModel stem="house-roof-ward-2" disableRaycast /> : null}
      {upgrades.sturdy_roof >= 3 ? <GlbModel stem="house-roof-ward-3" disableRaycast /> : null}
      {upgrades.bright_windows >= 1 ? (
        <TintedGlb stem="house-hearth-1" matsOutRef={fireRoomMatsRef} />
      ) : null}
      {upgrades.bright_windows >= 2 ? (
        <TintedGlb stem="house-hearth-2" matsOutRef={lampRoomMatsRef} />
      ) : null}
      {upgrades.bright_windows >= 3 ? <GlbModel stem="house-hearth-3" disableRaycast /> : null}
      {upgrades.lucky_bells >= 1 ? <GlbModel stem="house-gaslamps-1" disableRaycast /> : null}
      {upgrades.lucky_bells >= 2 ? <GlbModel stem="house-gaslamps-2" disableRaycast /> : null}
      {upgrades.lucky_bells >= 3 ? <GlbModel stem="house-gaslamps-3" disableRaycast /> : null}
      {centuryCrown ? <GlbModel stem="house-century-crown" disableRaycast /> : null}
      {/* Animated rising chimney smoke plume */}
      {([0, Math.PI / 3, (2 * Math.PI) / 3] as const).map((ang) => (
        <mesh
          key={`smk-${ang}`}
          position={[-1.32, 7.82, -1.28]}
          rotation={[0, ang, 0]}
          material={smokeMat}
          raycast={() => null}
        >
          <planeGeometry args={[0.92, 3.1, 1, 6]} />
        </mesh>
      ))}
      <pointLight
        ref={porchLightRef}
        position={[0, 2.18, 3.32]}
        color="#ffb84d"
        intensity={13}
        distance={15}
        decay={1.7}
        castShadow={false}
      />
      <GroundLightPool position={[0, 0, 3.55]} scale={1.15} />
    </group>
  )
}
