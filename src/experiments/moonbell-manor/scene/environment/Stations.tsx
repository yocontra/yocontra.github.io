import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  type CanvasTexture,
  type Group,
  type InstancedMesh,
  Object3D,
  type ShaderMaterial,
} from 'three'
import { TEA_META } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import type { TeaType } from '../../types.ts'
import { createSpectralFlameShaderMaterial } from '../shaders.ts'
import { createAltarSignTexture } from '../textures/signage.ts'
import {
  buildWorkstationGeos,
  RitualCounterBlock,
  RitualWorkstationVessel,
} from './StationWorkstations.tsx'

const _steamDummy = new Object3D()
const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const COPPER_COIL_RING_YS = [0.24, 0.42, 0.6]

function animateSingleStation(
  idx: number,
  st: Group | null,
  core: Group | null,
  state: { key: TeaType; activeTeaTarget: TeaType | null; pulse: number; t: number },
): void {
  const { key, activeTeaTarget, pulse, t } = state
  if (st) {
    const baseS = activeTeaTarget === key ? 1.07 : 1.0
    const squash = Math.sin(pulse * Math.PI * 2) * 0.1 * pulse
    st.scale.set(baseS + squash, baseS - squash * 1.2 + pulse * 0.12, baseS + squash)
  }
  if (!core) {
    return
  }
  if (idx === 0) {
    core.rotation.y = t * (1.4 + pulse * 5.0)
    core.scale.set(
      1 + Math.sin(t * 7) * 0.06 + pulse * 0.35,
      1 + Math.sin(t * 9.5) * 0.1 + pulse * 0.65,
      1 + Math.cos(t * 7) * 0.06 + pulse * 0.35,
    )
  } else if (idx === 2) {
    core.rotation.z = Math.sin(t * (2.2 + pulse * 6)) * (0.14 + pulse * 0.45)
    core.rotation.y = t * 0.6 + pulse * 2.2
  }
}

function animateSteamParticles(steam: InstancedMesh | null, layout: MapLayoutDef, t: number): void {
  if (!steam) {
    return
  }
  let idx = 0
  for (let c = 0; c < 3; c++) {
    const cPos = layout.cauldrons[TEA_TYPES[c]].pos
    for (let p = 0; p < 5; p++) {
      const phase = (t * 0.58 + p / 5 + c * 0.31) % 1
      _steamDummy.position.set(
        cPos[0] + Math.sin(t * 2.6 + p * 1.7 + c) * 0.16,
        1.96 + phase * 1.1,
        cPos[2] + Math.cos(t * 2.2 + p * 1.3) * 0.13,
      )
      const sc = Math.sin(phase * Math.PI) * 0.095
      _steamDummy.scale.setScalar(sc)
      _steamDummy.rotation.set(t + p, t * 1.3, 0)
      _steamDummy.updateMatrix()
      steam.setMatrixAt(idx++, _steamDummy.matrix)
    }
  }
  steam.instanceMatrix.needsUpdate = true
}

function TeaAltarStationItem({
  tea,
  idx,
  layout,
  copperKettle,
  sigilTex,
  signTex,
  geos,
  soulflameMat,
  activeTeaTarget,
  isNeeded,
  stationRefs,
  coreRefs,
}: {
  tea: TeaType
  idx: number
  layout: MapLayoutDef
  copperKettle: boolean
  sigilTex: CanvasTexture
  signTex: CanvasTexture
  geos: ReturnType<typeof buildWorkstationGeos>
  soulflameMat: ShaderMaterial
  activeTeaTarget: TeaType | null
  isNeeded: boolean
  stationRefs: RefObject<(Group | null)[]>
  coreRefs: RefObject<(Group | null)[]>
}) {
  const meta = TEA_META[tea]
  const slot = layout.cauldrons[tea]
  const isTargeted = activeTeaTarget === tea && isNeeded
  const baseMetalColor = copperKettle ? '#9a4f1d' : '#252136'
  const hostCounter = layout.counters.find(
    (c) =>
      Math.abs(c.pos[0] - slot.pos[0]) <= c.size[0] * 0.55 &&
      Math.abs(c.pos[2] - slot.pos[2]) <= c.size[2] * 0.65,
  )
  const plaqueOffsetZ = (hostCounter ? hostCounter.size[2] * 0.5 : 0.625) + 0.032

  let plaqueEmissive = 0.14
  let lightIntensity = 2.0
  if (isTargeted) {
    plaqueEmissive = 0.82
    lightIntensity = 5.2
  } else if (isNeeded) {
    plaqueEmissive = 0.36
    lightIntensity = 3.2
  }

  return (
    <group position={slot.pos}>
      {([plaqueOffsetZ, -plaqueOffsetZ] as const).map((pz) => (
        <group key={pz} position={[0, 0.6, pz]} rotation={[0, pz < 0 ? Math.PI : 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.74, 0.74, 0.055]} />
            <meshStandardMaterial color="#b45309" metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0, 0.032]}>
            <planeGeometry args={[0.66, 0.66]} />
            <meshStandardMaterial
              map={signTex}
              emissiveMap={signTex}
              emissive={meta.color}
              emissiveIntensity={plaqueEmissive}
              roughness={0.45}
            />
          </mesh>
        </group>
      ))}

      <RitualWorkstationVessel
        tea={tea}
        baseMetalColor={baseMetalColor}
        isTargeted={isTargeted}
        geos={geos}
        soulflameMat={soulflameMat}
        stationRef={(el) => {
          stationRefs.current[idx] = el
        }}
        coreRef={(el) => {
          coreRefs.current[idx] = el
        }}
      />

      {copperKettle ? (
        <group position={[-0.6, 1.12, -0.28]}>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.11, 0.13, 0.08, 10]} />
            <meshStandardMaterial color="#92400e" metalness={0.84} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.068, 0.64, 10]} />
            <meshStandardMaterial color="#c87d28" metalness={0.88} roughness={0.2} />
          </mesh>
          {COPPER_COIL_RING_YS.map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.08, 0.016, 6, 12]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={0.45}
                metalness={0.88}
                roughness={0.18}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.74, 0]}>
            <octahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1.45} />
          </mesh>
        </group>
      ) : null}

      <pointLight
        color={meta.color}
        intensity={lightIntensity}
        distance={4.2}
        decay={1.9}
        position={[0, 2.08, 0.15]}
        castShadow={false}
      />
      {isNeeded
        ? slot.ringOffsets.map(([ox, oz], ri) => (
            <mesh
              key={`sigil-${ox}-${oz}`}
              position={[ox, 0.032, oz]}
              rotation={[-Math.PI / 2, 0, ri * 0.4]}
              renderOrder={2}
            >
              <planeGeometry args={[isTargeted ? 1.48 : 1.3, isTargeted ? 1.48 : 1.3]} />
              <meshBasicMaterial
                map={sigilTex}
                color={meta.color}
                transparent
                opacity={isTargeted ? 0.92 : 0.4}
                depthWrite={false}
              />
            </mesh>
          ))
        : null}
    </group>
  )
}

/** Three distinct Occult Ritual Workstations atop dark slate altars with reactive conjuring animations. */
export function TeaBarStations({
  layout,
  copperKettle,
  marbleTex,
  woodTex,
  woodBump,
  sigilTex,
  activeTeaTarget,
  neededTeas,
  altarPulseRef,
}: {
  layout: MapLayoutDef
  copperKettle: boolean
  marbleTex: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  sigilTex: CanvasTexture
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  altarPulseRef: RefObject<Record<TeaType, number>>
}) {
  const coreRefs = useRef<(Group | null)[]>([null, null, null])
  const stationRefs = useRef<(Group | null)[]>([null, null, null])
  const steamRef = useRef<InstancedMesh>(null)

  const signTextures = useMemo(
    () => ({
      amber: createAltarSignTexture('amber'),
      moonmint: createAltarSignTexture('moonmint'),
      starberry: createAltarSignTexture('starberry'),
    }),
    [],
  )

  useEffect(
    () => () => {
      signTextures.amber.dispose()
      signTextures.moonmint.dispose()
      signTextures.starberry.dispose()
    },
    [signTextures],
  )

  const soulflameMat = useMemo(() => createSpectralFlameShaderMaterial('#fffbeb', '#f59e0b'), [])
  useEffect(() => () => soulflameMat.dispose(), [soulflameMat])

  const geos = useMemo(() => buildWorkstationGeos(), [])
  useEffect(
    () => () => {
      geos.brazierGeo.dispose()
      geos.brazierLegGeo.dispose()
      geos.soulflameGeo.dispose()
      geos.alembicRetortGeo.dispose()
      geos.alembicCoilGeo.dispose()
      geos.censerArchGeo.dispose()
      geos.censerBodyGeo.dispose()
      geos.smokeRibbonGeo.dispose()
    },
    [geos],
  )

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    soulflameMat.uniforms.uTime.value = t * 1.15
    soulflameMat.uniforms.uBoost.value =
      1.0 + (activeTeaTarget === 'amber' ? 0.35 : 0) + altarPulseRef.current.amber * 0.7

    for (let i = 0; i < 3; i++) {
      const key = TEA_TYPES[i]
      if (altarPulseRef.current[key] > 0) {
        altarPulseRef.current[key] = Math.max(0, altarPulseRef.current[key] - dt * 2.4)
      }
      animateSingleStation(i, stationRefs.current[i], coreRefs.current[i], {
        key,
        activeTeaTarget,
        pulse: altarPulseRef.current[key],
        t,
      })
    }

    animateSteamParticles(steamRef.current, layout, t)
  })

  return (
    <group>
      {layout.counters.map((cnt) => (
        <RitualCounterBlock
          key={`${layout.shift}-cnt-${cnt.pos[0]}-${cnt.pos[2]}`}
          cnt={cnt}
          marbleTex={marbleTex}
          woodTex={woodTex}
          woodBump={woodBump}
        />
      ))}

      {TEA_TYPES.map((tea, idx) => (
        <TeaAltarStationItem
          key={tea}
          tea={tea}
          idx={idx}
          layout={layout}
          copperKettle={copperKettle}
          sigilTex={sigilTex}
          signTex={signTextures[tea]}
          geos={geos}
          soulflameMat={soulflameMat}
          activeTeaTarget={activeTeaTarget}
          isNeeded={Boolean(neededTeas[tea])}
          stationRefs={stationRefs}
          coreRefs={coreRefs}
        />
      ))}

      <instancedMesh ref={steamRef} args={[undefined, undefined, 15]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color="#a5b4fc"
          emissive="#6366f1"
          emissiveIntensity={0.42}
          transparent
          opacity={0.34}
          roughness={0.88}
        />
      </instancedMesh>
    </group>
  )
}
