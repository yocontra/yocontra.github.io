import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import React, { useMemo, useRef } from 'react'
import type { Group, Vector3 } from 'three'
import { TEA_META } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import type { InnUpgrades, TeaType } from '../../types.ts'
import { useMoonbellModel } from '../modelLoader.ts'
import {
  createArcaneSigilShaderMaterial,
  createMoonbeamShaderMaterial,
  createSoftLightPoolMaterial,
} from '../shaders.ts'
import { createArcaneFloorSigilTexture } from '../textures/signage.ts'
import { FeatheredWindowMoonlight, WindowRainStreaks } from './DynamicFeatures.tsx'
import { env as e, GeoMeshes, GroupParts, useDispose } from './envMaterials.tsx'
import { HearthAndAltarFlames } from './HearthFlames.tsx'
import { FloatingStardust, HauntedFloorMist } from './LightingAndAtmosphere.tsx'
import {
  ChandelierGlb,
  ClockPendulumGlb,
  FloatingTaperInstance,
  GramophoneGlb,
  KettleCoilGlb,
  LunaMothInstance,
  MochiFamiliarGlb,
  MoonFountainGlb,
  MovingScreenGlb,
  PerchedOwlGlb,
} from './ManorGlbFixtures.tsx'

const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']

const TAPERS: readonly [number, number, number][] = [
  [-6.8, 2.75, -5.0],
  [-6.9, 2.55, 0.8],
  [6.9, 2.7, 0.8],
  [-6.6, 2.6, 4.8],
  [6.6, 2.6, 4.8],
]
const MOTHS: readonly [number, number, number][] = [
  [-4.6, 2.3, -5.8],
  [4.6, 2.3, -5.8],
  [-6.2, 2.65, -3.6],
  [-6.5, 2.8, 0.5],
  [6.5, 2.8, 0.5],
]

function ManorRoomColliders({ layout, gramophone }: { layout: MapLayoutDef; gramophone: boolean }) {
  return (
    <group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[12, 0.5, 12]} position={[0, -0.5, 0]} friction={0} restitution={0} />
      </RigidBody>
      <RigidBody type="fixed" colliders={false} position={[0, 0, -7.8]}>
        <CuboidCollider
          args={[8.6, 2.4, 0.45]}
          position={[0, 2.4, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      {([-1, 1] as const).map((side) => (
        <RigidBody
          key={`wall-${side}`}
          type="fixed"
          colliders={false}
          position={[side * 8.2, 0, 0]}
        >
          <CuboidCollider
            args={[0.45, 2.4, 8.0]}
            position={[0, 2.4, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ))}
      <RigidBody type="fixed" colliders={false} position={[0, 0, 7.6]}>
        <CuboidCollider
          args={[8.6, 2.0, 0.45]}
          position={[0, 1.5, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      <RigidBody
        type="fixed"
        colliders={false}
        position={[6.72, 0, -6.38]}
        rotation={[0, -0.52, 0]}
      >
        <CuboidCollider
          args={[0.48, 1.5, 0.34]}
          position={[0, 1.5, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      <RigidBody
        type="fixed"
        colliders={false}
        position={[7.58, 0, 5.42]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <CuboidCollider
          args={[0.85, 1.15, 0.28]}
          position={[0, 1.15, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      {/* The mantel, its fender and the fire irons. */}
      <RigidBody type="fixed" colliders={false} position={[0, 0, -6.95]}>
        <CuboidCollider
          args={[1.78, 1.15, 0.5]}
          position={[0, 1.15, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      {layout.counters.map((cnt) => (
        <RigidBody
          key={`col-cnt-${cnt.pos[0]}-${cnt.pos[2]}`}
          type="fixed"
          colliders={false}
          position={cnt.pos}
        >
          <CuboidCollider
            args={[cnt.size[0] * 0.5, 0.55, cnt.size[2] * 0.5]}
            position={[0, 0.55, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ))}
      {layout.dividers.map((div) => (
        <RigidBody
          key={`col-div-${div.pos[0]}-${div.pos[2]}`}
          type="fixed"
          colliders={false}
          position={div.pos}
        >
          <CuboidCollider
            args={[div.size[0] / 2, div.size[1] / 2, div.size[2] / 2]}
            position={[0, div.size[1] / 2, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ))}
      {layout.tables.map((tbl) => (
        <RigidBody
          key={`col-tbl-${tbl.id}`}
          type="fixed"
          colliders={false}
          position={[tbl.pos[0], 0, tbl.pos[2]]}
        >
          <CylinderCollider
            args={[0.5, 0.88]}
            position={[0, 0.5, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ))}
      <RigidBody type="fixed" colliders={false} position={layout.blessPos}>
        <CylinderCollider
          args={[0.65, 0.56]}
          position={[0, 0.65, 0]}
          friction={0}
          restitution={0}
        />
      </RigidBody>
      {layout.fountain ? (
        <RigidBody type="fixed" colliders={false} position={layout.fountain.pos}>
          <CylinderCollider
            args={[0.9, layout.fountain.radius + 0.12]}
            position={[0, 0.9, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ) : null}
      {layout.alcoves.map((pos) => (
        <RigidBody
          key={`col-alc-${pos[0]}-${pos[2]}`}
          type="fixed"
          colliders={false}
          position={[pos[0], 0, pos[2]]}
        >
          <CuboidCollider
            args={[0.52, 0.65, 0.68]}
            position={[0, 0.65, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ))}
      {gramophone ? (
        <RigidBody
          type="fixed"
          colliders={false}
          position={[-6.55, 0, -6.25]}
          rotation={[0, 0.45, 0]}
        >
          <CylinderCollider
            args={[0.6, 0.56]}
            position={[0, 0.6, 0]}
            friction={0}
            restitution={0}
          />
        </RigidBody>
      ) : null}
    </group>
  )
}

function ManorRoomMesh({ shift }: { shift: number }) {
  const room = useMoonbellModel(`room-${shift}.glb`)
  const trees = useMoonbellModel('garden-trees.glb')
  const moon = useMoonbellModel('moon-panes.glb', { castShadow: false, receiveShadow: false })
  return (
    <>
      <primitive object={room} />
      <primitive object={trees} />
      <primitive object={moon} />
    </>
  )
}

function InteractiveSigilsAndLights({
  layout,
  activeTeaTarget,
  neededTeas,
  hearthTargetActive,
  hearthBlessHint,
}: {
  layout: MapLayoutDef
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  hearthTargetActive: boolean
  hearthBlessHint: boolean
}) {
  const beamRef = useRef<Group>(null)
  const res = useMemo(
    () => ({
      sigilTex: createArcaneFloorSigilTexture('#ffffff'),
      sigilMat: createArcaneSigilShaderMaterial('#fef08a'),
      beamMat: createMoonbeamShaderMaterial('#fde68a', 0.34),
      tablePoolMat: createSoftLightPoolMaterial('#f59e0b', 0.26),
      stepLampPoolMat: createSoftLightPoolMaterial('#ff9a3c', 0.12),
    }),
    [],
  )
  useDispose(res)

  const shrineActive = hearthTargetActive || hearthBlessHint
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    res.beamMat.uniforms.uTime.value = t
    if (shrineActive) {
      res.sigilMat.uniforms.uTime.value = t * (hearthTargetActive ? 1.9 : 1.35)
      res.sigilMat.uniforms.uColor.value.set(hearthTargetActive ? '#fef9c3' : '#fde047')
      res.sigilMat.uniforms.uIntensity.value = hearthTargetActive ? 1.0 : 0.82
    } else {
      res.sigilMat.uniforms.uIntensity.value = 0
    }
    if (beamRef.current) {
      beamRef.current.visible = hearthTargetActive
      if (hearthTargetActive) {
        const s = 0.94 + Math.sin(t * 4.5) * 0.08
        beamRef.current.scale.set(s, 1, s)
      }
    }
  })

  let shrineLight = 1.2
  if (hearthTargetActive) {
    shrineLight = 6.5
  } else if (hearthBlessHint) {
    shrineLight = 4.4
  }
  const [sx, , sz] = layout.blessPos

  return (
    <group>
      <pointLight
        color="#ffae5c"
        intensity={3.4}
        distance={9.0}
        decay={1.7}
        position={[-6.3, 2.35, 0.3]}
      />
      <pointLight
        color="#ffae5c"
        intensity={3.4}
        distance={9.0}
        decay={1.7}
        position={[6.3, 2.35, 0.3]}
      />
      {([-2.85, 2.85] as const).map((lx) => (
        <group key={`slp-${lx}`}>
          <pointLight
            color="#ffaa48"
            intensity={4.8}
            distance={9.5}
            decay={1.65}
            position={[lx, 2.35, 8.45]}
          />
          <GeoMeshes
            items={[
              e.plane([lx * 1.03, -0.34, 9.55], [3.2, 3.2], undefined, {
                rot: e.rx90,
                renderOrder: 1,
                material: res.stepLampPoolMat,
              }),
            ]}
          />
        </group>
      ))}
      {layout.tables.map((tbl) => (
        <GeoMeshes
          key={`tp-${tbl.id}`}
          items={[
            e.plane([tbl.pos[0], 0.024, tbl.pos[2]], [2.7, 2.7], undefined, {
              rot: e.rx90,
              renderOrder: 1,
              material: res.tablePoolMat,
            }),
          ]}
        />
      ))}
      {TEA_TYPES.map((tea) => {
        const meta = TEA_META[tea]
        const slot = layout.cauldrons[tea]
        const isNeeded = Boolean(neededTeas[tea])
        const isTargeted = activeTeaTarget === tea && isNeeded
        let lightIntensity = 2.0
        if (isTargeted) {
          lightIntensity = 5.2
        } else if (isNeeded) {
          lightIntensity = 3.2
        }
        const sigilSize = isTargeted ? 1.48 : 1.3
        const sigilBasic = { ...e.fade(meta.color, isTargeted ? 0.92 : 0.4), map: res.sigilTex }
        return (
          <group key={`sig-${tea}`} position={slot.pos}>
            {isNeeded
              ? slot.ringOffsets.map(([ox, oz], ri) => (
                  <GeoMeshes
                    key={`r-${ox}-${oz}`}
                    items={[
                      e.plane([ox, 0.032, oz], [sigilSize, sigilSize], undefined, {
                        rot: [-Math.PI / 2, 0, ri * 0.4],
                        renderOrder: 2,
                        basic: sigilBasic,
                      }),
                    ]}
                  />
                ))
              : null}
            <pointLight
              color={meta.color}
              intensity={lightIntensity}
              distance={4.8}
              decay={1.85}
              position={[0, 2.08, 0.15]}
            />
          </group>
        )
      })}
      <group position={[sx, 0, sz]}>
        <GeoMeshes
          items={[
            e.plane([0, 0.04, 0], hearthTargetActive ? [2.02, 2.02] : [1.8, 1.8], undefined, {
              rot: e.rx90,
              renderOrder: 3,
              visible: shrineActive,
              material: res.sigilMat,
            }),
          ]}
        />
        <GroupParts gRef={beamRef} visible={false}>
          <GeoMeshes
            items={[
              e.plane([0, 2.25, 0], [1.45, 2.8], undefined, {
                renderOrder: 3,
                material: res.beamMat,
              }),
              e.plane([0, 2.25, 0], [1.45, 2.8], undefined, {
                rot: [0, Math.PI * 0.5, 0],
                renderOrder: 3,
                material: res.beamMat,
              }),
            ]}
          />
        </GroupParts>
        <pointLight
          color="#fef08a"
          intensity={shrineLight}
          distance={5.5}
          decay={2}
          position={[0, 1.65, 0]}
        />
      </group>
    </group>
  )
}

export interface InnEnvironmentProps {
  layout: MapLayoutDef
  upgrades: InnUpgrades
  playerPosRef: React.MutableRefObject<Vector3>
  catPosRef: React.MutableRefObject<Vector3>
  catRotRef: React.MutableRefObject<number>
  catPounceRef: React.MutableRefObject<number>
  altarPulseRef: React.MutableRefObject<Record<TeaType, number>>
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  hearthTargetActive: boolean
  hearthBlessHint: boolean
  paused: boolean
  witchingHour: boolean
}

function InnEnvironmentInner(p: InnEnvironmentProps) {
  const { layout, upgrades } = p

  return (
    <group>
      <ManorRoomColliders layout={layout} gramophone={upgrades.gramophone > 0} />
      <ManorRoomMesh shift={layout.shift} />
      <HauntedFloorMist />
      <WindowRainStreaks />
      <FeatheredWindowMoonlight />
      <React.Suspense fallback={null}>
        <ClockPendulumGlb />
        <PerchedOwlGlb />
        <HearthAndAltarFlames
          altarPos={layout.cauldrons.amber.pos}
          ectoPos={layout.cauldrons.moonmint.pos}
          incensePos={layout.cauldrons.starberry.pos}
          altarPulseRef={p.altarPulseRef}
          witchingHour={p.witchingHour}
        />
        {TAPERS.map((pos, i) => (
          <FloatingTaperInstance key={`tap-${pos[0]}-${pos[1]}-${pos[2]}`} pos={pos} index={i} />
        ))}
        {MOTHS.map((pos, i) => (
          <LunaMothInstance key={`moth-${pos[0]}-${pos[1]}-${pos[2]}`} pos={pos} index={i} />
        ))}
        {layout.movingScreen ? (
          <MovingScreenGlb def={layout.movingScreen} paused={p.paused} />
        ) : null}
        {layout.fountain ? <MoonFountainGlb /> : null}
      </React.Suspense>
      {upgrades.copperKettle > 0
        ? TEA_TYPES.map((tea) => (
            <React.Suspense key={`coil-${tea}`} fallback={null}>
              <KettleCoilGlb pos={layout.cauldrons[tea].pos} />
            </React.Suspense>
          ))
        : null}
      {upgrades.gramophone > 0 ? (
        <React.Suspense fallback={null}>
          <GramophoneGlb />
        </React.Suspense>
      ) : null}
      {upgrades.chandelier > 0 ? (
        <React.Suspense fallback={null}>
          <ChandelierGlb
            playerPosRef={p.playerPosRef}
            stations={TEA_TYPES.map((tea) => layout.cauldrons[tea].pos)}
          />
        </React.Suspense>
      ) : null}
      {upgrades.spiritCat > 0 ? (
        <React.Suspense fallback={null}>
          <MochiFamiliarGlb
            catPosRef={p.catPosRef}
            catRotRef={p.catRotRef}
            catPounceRef={p.catPounceRef}
          />
        </React.Suspense>
      ) : null}
      <InteractiveSigilsAndLights
        layout={layout}
        activeTeaTarget={p.activeTeaTarget}
        neededTeas={p.neededTeas}
        hearthTargetActive={p.hearthTargetActive}
        hearthBlessHint={p.hearthBlessHint}
      />
      <FloatingStardust count={26} />
    </group>
  )
}

/** Canonical Blender PBR Haunted Manor diorama synced 1:1 with Exact 3. */
export const InnEnvironment = React.memo(InnEnvironmentInner)
