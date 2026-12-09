import React from 'react'
import type { Vector3 } from 'three'
import type { MapLayoutDef } from '../../config/maps.ts'
import type { InnUpgrades, TeaType } from '../../types.ts'
import { SacredBlessingPedestal } from './BlessingAndAlcoves.tsx'
import { CurioAlcoves } from './CurioAlcoves.tsx'
import { MovingBanquetScreen, RoomDividers, SpectralMoonFountain } from './DynamicFeatures.tsx'
import { useInnEnvironmentAssets } from './environmentAssets.ts'
import { ManorStructure } from './FloorAndWalls.tsx'
import { CozyFireplace } from './HearthFireplace.tsx'
import {
  FloatingHauntedCandles,
  FloatingStardust,
  HauntedExteriorBackdrop,
  HauntedFloorMist,
  HauntedLanternGarland,
  SpectralLanternMoths,
} from './LightingAndAtmosphere.tsx'
import { ManorEnvironmentDetails } from './ManorDetails.tsx'
import { ManorRichDetails } from './ManorRichDetails.tsx'
import { CozyBookshelf, GhostPortrait, GrandfatherClock, ParlorTables } from './ParlorFurniture.tsx'
import { TeaBarStations } from './Stations.tsx'
import { HearthChandelier, SpectralGramophone, SpiritCatCompanion } from './UpgradesProps.tsx'

export interface InnEnvironmentProps {
  layout: MapLayoutDef
  upgrades: InnUpgrades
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

function InnEnvironmentInner({
  layout,
  upgrades,
  catPosRef,
  catRotRef,
  catPounceRef,
  altarPulseRef,
  activeTeaTarget,
  neededTeas,
  hearthTargetActive,
  hearthBlessHint,
  paused,
  witchingHour,
}: InnEnvironmentProps) {
  const assets = useInnEnvironmentAssets(layout)

  return (
    <group>
      <HauntedExteriorBackdrop />
      <HauntedFloorMist />

      <ManorStructure
        layout={layout}
        floorTex={assets.floorTex}
        floorBump={assets.floorBump}
        rugTex={assets.rugTex}
        wallpaperTex={assets.wallpaperTex}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        windowPaneTex={assets.windowPaneTex}
        curtainTex={assets.curtainTex}
        curtainGeo={assets.curtainGeo}
        newelGeo={assets.newelGeo}
        runnerTex={assets.runnerTex}
        mossStoneTex={assets.mossStoneTex}
        mossStoneBump={assets.mossStoneBump}
        cobwebTex={assets.cobwebTex}
      />

      <HauntedLanternGarland />
      <FloatingHauntedCandles />
      <GhostPortrait
        position={[-7.82, 2.68, 1.3]}
        rotationY={Math.PI / 2}
        tilt={0.05}
        variant="lord"
      />
      <GhostPortrait
        position={[7.82, 2.68, 0.95]}
        rotationY={-Math.PI / 2}
        tilt={-0.04}
        variant="lady"
      />
      <CozyBookshelf
        position={[7.58, 0, 5.42]}
        rotationY={-Math.PI / 2}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        bookSpinesTex={assets.bookSpinesTex}
      />
      <GrandfatherClock
        clockFaceTex={assets.clockFaceTex}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
      />
      <SpectralLanternMoths />
      <CozyFireplace
        stoneTex={assets.stoneTex}
        stoneBump={assets.stoneBump}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        corbelGeo={assets.corbelGeo}
        clockFaceTex={assets.clockFaceTex}
        witchingHour={witchingHour}
      />

      <SacredBlessingPedestal
        key={`shrine-${layout.shift}`}
        position={layout.blessPos}
        targetActive={hearthTargetActive}
        blessHint={hearthBlessHint}
        runeStoneTex={assets.runeStoneTex}
        stoneBump={assets.mossStoneBump}
      />

      <ManorEnvironmentDetails
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        mossStoneTex={assets.mossStoneTex}
        mossStoneBump={assets.mossStoneBump}
        runnerTex={assets.runnerTex}
      />

      <ManorRichDetails
        shift={layout.shift}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        mossStoneTex={assets.mossStoneTex}
        mossStoneBump={assets.mossStoneBump}
      />

      <TeaBarStations
        layout={layout}
        copperKettle={upgrades.copperKettle > 0}
        marbleTex={assets.marbleTex}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        sigilTex={assets.sigilTex}
        activeTeaTarget={activeTeaTarget}
        neededTeas={neededTeas}
        altarPulseRef={altarPulseRef}
      />

      <RoomDividers
        shift={layout.shift}
        dividers={layout.dividers}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        mossStoneTex={assets.mossStoneTex}
        mossStoneBump={assets.mossStoneBump}
        bookSpinesTex={assets.bookSpinesTex}
        fernGeo={assets.fernGeo}
      />

      {layout.movingScreen ? (
        <MovingBanquetScreen
          def={layout.movingScreen}
          paused={paused}
          woodTex={assets.woodTex}
          woodBump={assets.woodBump}
          tuftedVelvetTex={assets.tuftedVelvetTex}
        />
      ) : null}

      {layout.fountain ? (
        <SpectralMoonFountain
          def={layout.fountain}
          runeStoneTex={assets.runeStoneTex}
          stoneBump={assets.mossStoneBump}
        />
      ) : null}

      <ParlorTables
        shift={layout.shift}
        tables={layout.tables}
        tableLightPoolMat={assets.tableLightPoolMat}
        tablePedestalGeo={assets.tablePedestalGeo}
        tableClawLegGeo={assets.tableClawLegGeo}
        candelabraArmGeo={assets.candelabraArmGeo}
        candleFlameGeo={assets.candleFlameGeo}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
        marquetryTex={assets.marquetryTex}
        laceDoilyTex={assets.laceDoilyTex}
      />

      <CurioAlcoves
        shift={layout.shift}
        alcoves={layout.alcoves}
        woodTex={assets.woodTex}
        woodBump={assets.woodBump}
      />

      {upgrades.gramophone > 0 ? (
        <SpectralGramophone woodTex={assets.woodTex} woodBump={assets.woodBump} />
      ) : null}
      {upgrades.chandelier > 0 ? <HearthChandelier /> : null}
      <SpiritCatCompanion
        catPosRef={catPosRef}
        catRotRef={catRotRef}
        catPounceRef={catPounceRef}
        active={upgrades.spiritCat > 0}
      />

      <FloatingStardust count={26} />
    </group>
  )
}

/** Handcrafted multi-room Haunted Manor diorama adapting dynamically to each Shift's MapLayoutDef. */
export const InnEnvironment = React.memo(InnEnvironmentInner)
