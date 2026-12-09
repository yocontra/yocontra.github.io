import { CapsuleCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier'
import type { RefObject } from 'react'
import type { Group, Vector3 } from 'three'
import type { MapLayoutDef } from '../config/maps.ts'
import { findTrayMatchForOrder } from '../simulation/orders.ts'
import type {
  ActiveGhostOrder,
  BellWaveState,
  BonusShardMote,
  CaretakerActionAnim,
  EctoplasmSpill,
  HauntedPropState,
  HiddenKeepsakeState,
  InnUpgrades,
  PlayerAnimState,
  ServedCupEffect,
  SparkParticle,
  SpectralRiftEffect,
  TeaType,
  TrayItem,
  WorldPopup,
} from '../types.ts'
import { GhostGuestMesh } from './characters/GhostMesh.tsx'
import { InnkeeperCharacter } from './characters/InnkeeperMesh.tsx'
import { InnEnvironment } from './environment/InnEnvironment.tsx'
import { BellSonarWave, SparkBurstSystem } from './props/BellAndSparks.tsx'
import {
  PoltergeistChair,
  SilverServingTrayVisual,
  type VictorianChairAssets,
} from './props/ChairAndTray.tsx'
import { CaretakerFloorAura, FloatingScorePopup } from './props/HauntedEffects.tsx'
import { KeepsakePickupMesh } from './props/KeepsakeAndSun.tsx'
import { EctoplasmSpillMesh, SpectralRiftPortalMesh } from './props/SpectralEffects.tsx'
import { BonusShardMoteMesh, ServedTeaTableProp } from './props/SpiritOfferings.tsx'

export interface SceneWorldProps {
  mapLayout: MapLayoutDef
  upgrades: InnUpgrades
  isPaused: boolean
  isPlaying: boolean
  showWorldHtml: boolean
  htmlScale: number
  witchingHourState: boolean
  feverState: boolean
  inEctoState: boolean
  isDashingState: boolean
  playerAnim: PlayerAnimState
  nearbyTableId: number
  activeTeaTarget: TeaType | null
  neededTeas: Record<TeaType, boolean>
  hearthTargetActive: boolean
  hearthBlessHint: boolean
  targetedSpillId: number
  orders: ActiveGhostOrder[]
  propsState: HauntedPropState[]
  keepsake: HiddenKeepsakeState
  tray: TrayItem[]
  spills: EctoplasmSpill[]
  bonusMotes: BonusShardMote[]
  popups: WorldPopup[]
  servedCups: ServedCupEffect[]
  rifts: SpectralRiftEffect[]
  chairAssets: VictorianChairAssets
  bodyRef: RefObject<RapierRigidBody | null>
  playerVisualRef: RefObject<Group | null>
  catPosRef: RefObject<Vector3>
  catRotRef: RefObject<number>
  catPounceRef: RefObject<number>
  altarPulseRef: RefObject<Record<TeaType, number>>
  chairDropRef: RefObject<number[]>
  bellWaveRef: RefObject<BellWaveState>
  sparksRef: RefObject<SparkParticle[]>
  actionAnimRef: RefObject<CaretakerActionAnim>
}

/** Pure 3D scene graph rendering the manor environment, guests, effects, and Caretaker rig. */
export function SceneWorld({
  mapLayout,
  upgrades,
  isPaused,
  isPlaying,
  showWorldHtml,
  htmlScale,
  witchingHourState,
  feverState,
  inEctoState,
  isDashingState,
  playerAnim,
  nearbyTableId,
  activeTeaTarget,
  neededTeas,
  hearthTargetActive,
  hearthBlessHint,
  targetedSpillId,
  orders,
  propsState,
  keepsake,
  tray,
  spills,
  bonusMotes,
  popups,
  servedCups,
  rifts,
  chairAssets,
  bodyRef,
  playerVisualRef,
  catPosRef,
  catRotRef,
  catPounceRef,
  altarPulseRef,
  chairDropRef,
  bellWaveRef,
  sparksRef,
  actionAnimRef,
}: SceneWorldProps) {
  return (
    <group>
      <InnEnvironment
        layout={mapLayout}
        upgrades={upgrades}
        catPosRef={catPosRef}
        catRotRef={catRotRef}
        catPounceRef={catPounceRef}
        altarPulseRef={altarPulseRef}
        activeTeaTarget={activeTeaTarget}
        neededTeas={neededTeas}
        hearthTargetActive={hearthTargetActive}
        hearthBlessHint={hearthBlessHint}
        paused={isPaused || !isPlaying}
        witchingHour={witchingHourState}
      />

      {/* Dramatic 3D Spectral Rifts, Entryway Vortices & Ascension Light Beams */}
      {rifts.map((rift) => (
        <SpectralRiftPortalMesh key={rift.id} rift={rift} />
      ))}

      {propsState.map((prop) => {
        const tableSlot = mapLayout.tables[prop.tableId]
        if (!tableSlot) {
          return null
        }
        return (
          <PoltergeistChair
            key={prop.tableId}
            tableId={prop.tableId}
            tableSlot={tableSlot}
            haunted={prop.haunted}
            calmedFlashActive={prop.calmedFlash > 0}
            chairAssets={chairAssets}
            chairDropRef={chairDropRef}
          />
        )
      })}

      {spills.map((spill) => (
        <EctoplasmSpillMesh key={spill.id} spill={spill} targeted={targetedSpillId === spill.id} />
      ))}

      {/* Collectible Starfall Dew Moon-Crystal Motes */}
      {bonusMotes.map((mote) => (
        <BonusShardMoteMesh key={mote.id} mote={mote} />
      ))}

      {servedCups.map((cup) => {
        const tableSlot = mapLayout.tables[cup.tableId]
        if (!tableSlot) {
          return null
        }
        return <ServedTeaTableProp key={cup.id} cup={cup} tablePos={tableSlot.pos} />
      })}

      {orders.map((order) => {
        const tableSlot = mapLayout.tables[order.tableId]
        if (!tableSlot) {
          return null
        }
        const isHoldingMatch = findTrayMatchForOrder(order, tray).matchIndex >= 0
        const needsBellPing =
          order.orderKind === 'keepsake' &&
          keepsake.active &&
          keepsake.revealedTimer <= 0 &&
          keepsake.forTableId === order.tableId
        const isChairHaunted = Boolean(propsState[order.tableId]?.haunted)
        const isLeaving = order.happyTimer > 0 || order.departTimer > 0
        const isSeated = order.spawnAnim >= 0.85 && !isLeaving
        const patiencePct = Math.max(
          0,
          Math.min(100, Math.round((order.patience / Math.max(1, order.maxPatience)) * 100)),
        )
        return (
          <GhostGuestMesh
            key={order.id}
            order={order}
            tableSlot={tableSlot}
            showHtml={showWorldHtml}
            seated={isSeated}
            patiencePct={patiencePct}
            firstDelivered={Boolean(order.firstDelivered)}
            secondDelivered={Boolean(order.secondDelivered)}
            isNearby={nearbyTableId === order.tableId}
            isHoldingMatch={isHoldingMatch}
            needsBellPing={needsBellPing}
            isChairHaunted={isChairHaunted}
            htmlScale={htmlScale}
          />
        )
      })}

      <KeepsakePickupMesh
        keepsake={keepsake}
        alcoves={mapLayout.alcoves}
        showHtml={showWorldHtml}
        htmlScale={htmlScale}
      />

      {popups.map((popup) => (
        <FloatingScorePopup
          key={popup.id}
          popup={popup}
          showHtml={showWorldHtml}
          htmlScale={htmlScale}
        />
      ))}

      <BellSonarWave bellWaveRef={bellWaveRef} />
      <SparkBurstSystem sparksRef={sparksRef} paused={isPaused} />

      {/* Bespoke Victorian Haunted-Inn Caretaker Player Rig */}
      <RigidBody
        ref={bodyRef}
        colliders={false}
        mass={1}
        type="dynamic"
        position={mapLayout.playerSpawn}
        linearDamping={0}
        lockRotations
      >
        <CapsuleCollider args={[0.45, 0.4]} position={[0, 0.85, 0]} friction={0} />
        <group ref={playerVisualRef}>
          <CaretakerFloorAura feverActive={feverState} inEctoplasm={inEctoState} />
          <InnkeeperCharacter
            state={playerAnim}
            isHolding={tray.length > 0}
            isDashing={isDashingState}
            feverActive={feverState}
            actionAnimRef={actionAnimRef}
          />
          <pointLight
            color={feverState ? '#2dd4bf' : '#f5b461'}
            intensity={feverState ? 13 : 10.5}
            distance={11}
            decay={1.7}
            position={[0.32, 1.35, -0.4]}
            castShadow={false}
          />
          <SilverServingTrayVisual tray={tray} />
        </group>
      </RigidBody>
    </group>
  )
}
