import { memo, type RefObject } from 'react'
import { getHouseDoorRotY } from '../simulation/paths.ts'
import type { HomeUpgradesState, HouseMapDef, MapTileLayout } from '../types.ts'
import { CobblePaths } from './world/CobblePaths.tsx'
import { GhostGate } from './world/GhostGate.tsx'
import { MoonlitTerrain } from './world/GroundAndGrid.tsx'
import { HauntedHouse } from './world/HauntedHouseShell.tsx'
import { YardScenery } from './world/YardScenery.tsx'

interface SceneWorldProps {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
  waveActiveState: boolean
  homeUpgrades: HomeUpgradesState
  centuryCrownUnlocked: boolean
  lastHouseRatioRef: RefObject<number>
  houseHitPulseRef: RefObject<number>
  onGroundClick: (pt: { x: number; y: number; z: number }) => void
  onGroundMove: (pt: { x: number; y: number; z: number }) => void
}

function SceneWorldImpl({
  mapDef,
  tileLayout,
  waveActiveState,
  homeUpgrades,
  centuryCrownUnlocked,
  lastHouseRatioRef,
  houseHitPulseRef,
  onGroundClick,
  onGroundMove,
}: SceneWorldProps) {
  return (
    <group>
      {/* Biome-styled undulating terrain + Rapier thick floor & boundary colliders */}
      <MoonlitTerrain
        seed={mapDef.seed}
        biome={mapDef.biome}
        onGroundClick={onGroundClick}
        onGroundMove={onGroundMove}
      />

      {/* Seamless auto-tiled cobblestone paths + true 3D stone arch overpass viaduct bridges */}
      <CobblePaths
        paths={mapDef.paths}
        overpasses={mapDef.overpasses}
        seed={mapDef.seed}
        biome={mapDef.biome}
        waveActive={waveActiveState}
      />

      {/* Ghost spawn gates */}
      {mapDef.paths.map((path) => {
        const startPt = path[0]
        const nextPt = path[1]
        if (!(startPt && nextPt)) {
          return null
        }
        const [sx, sz] = startPt
        const [nx, nz] = nextPt
        const rotY = Math.atan2(nx - sx, nz - sz)
        return (
          <GhostGate
            key={`gate-${sx}_${sz}_${nx}_${nz}`}
            position={[sx, 0, sz]}
            rotY={rotY}
            waveActive={waveActiveState}
          />
        )
      })}

      {/* Defended Sanctuary — door automatically faces the cobblestone sidewalk leading to it */}
      <HauntedHouse
        position={mapDef.housePos}
        rotY={getHouseDoorRotY(mapDef)}
        style={mapDef.houseStyle}
        healthRatioRef={lastHouseRatioRef}
        upgrades={homeUpgrades}
        hitPulseRef={houseHitPulseRef}
        centuryCrown={centuryCrownUnlocked}
      />

      {/* Curated landmarks + bridges + creek + outer forest strictly synced to tileLayout */}
      <YardScenery
        mapDef={mapDef}
        tileLayout={tileLayout}
        luckyBellsLevel={homeUpgrades.lucky_bells}
      />
    </group>
  )
}

export const SceneWorld = memo(SceneWorldImpl)
