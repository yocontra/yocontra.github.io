import React, { useMemo } from 'react'
import type { CanvasTexture, Vector3 } from 'three'
import { RepeatWrapping } from 'three'
import type { MapLayoutDef } from '../../config/maps.ts'
import type { InnUpgrades, TeaType } from '../../types.ts'
import {
  createDrapedCurtainGeometry,
  createFernFrondGeometry,
  createScrollCorbelGeometry,
  createTuftedVelvetTexture,
  createTurnedNewelGeometry,
} from '../geometries/furniture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createSoftLightPoolMaterial } from '../shaders.ts'
import { drawTex, fillBox, pen } from '../textures/canvasUtils.ts'
import {
  createBookSpinesTexture,
  createLaceDoilyTexture,
  createPaintedClockFaceTexture,
} from '../textures/decor.ts'
import { createArcaneFloorSigilTexture } from '../textures/signage.ts'
import {
  buildFloorTextures,
  createCarvedMahoganyWoodTexture,
  createCarvedRuneStoneTexture,
  createCarvedStoneBumpTexture,
  createMahoganyWoodBumpTexture,
  createMarquetryTabletopTexture,
  createOrnateManorRugTexture,
  createVelvetDraperyTexture,
  createVictorianDamaskTexture,
  createWovenRunnerTexture,
  drawStaggeredGrid,
} from '../textures/surfaces.ts'
import { createGothicWindowPaneTexture } from '../textures/windowsAndPortraits.ts'
import { ExpansiveExteriorDiorama, ExteriorDioramaFraming } from './CourtyardDiorama.tsx'
import {
  FeatheredWindowMoonlight,
  MovingBanquetScreen,
  PerchedManorOwl,
  RoomDividers,
  SpectralMoonFountain,
  WindowRainStreaks,
} from './DynamicFeatures.tsx'
import { env, useDispose } from './envMaterials.tsx'
import {
  CarvedBalustersAndWainscoting,
  ManorStructure,
  WallApothecaryShelvesAndGallery,
} from './GalleryAndWainscoting.tsx'
import {
  CozyFireplace,
  EntrywayStoryVignettes,
  FireplaceFiresideAccessories,
  VictorianMillworkAndBeams,
} from './InteriorMillwork.tsx'
import {
  FloatingHauntedCandles,
  FloatingStardust,
  HauntedExteriorBackdrop,
  HauntedFloorMist,
  HauntedLanternGarland,
  HearthChandelier,
  SpectralGramophone,
  SpectralLanternMoths,
  SpiritCatCompanion,
} from './LightingAndAtmosphere.tsx'
import {
  CozyBookshelf,
  GhostPortrait,
  GrandfatherClock,
  ParlorTables,
  WingSignatureDressing,
} from './ParlorFurniture.tsx'
import { CurioAlcoves, CuriosOrreryAndBirdcage, SacredBlessingPedestal } from './RichCurios.tsx'
import { TeaBarStations } from './Stations.tsx'

const PED_PTS = [0, 0.08, 0.18, 0.12, 0.14, 0.26, 0.22, 0.44, 0.12, 0.66, 0.28, 0.84]
const CLAW_PTS = [0.12, 0.24, 0, 0.34, 0.18, 0, 0.52, 0.08, 0, 0.58, 0.02, 0]
const ARM_PTS = [-0.2, 0.16, 0, -0.14, 0.08, 0, 0, 0.11, 0, 0.14, 0.08, 0, 0.2, 0.16, 0]

interface DynamicMapTextures {
  readonly floorTex: CanvasTexture
  readonly floorBump: CanvasTexture
  readonly wallpaperTex: CanvasTexture
  readonly rugTex: CanvasTexture
}

const WING_TEXTURE_CACHE = new Map<string, DynamicMapTextures>()

function getWingMapTextures(
  floorStyle: MapLayoutDef['floorStyle'],
  wallColor: string,
  rugColor: string,
  rugBorderColor: string,
): DynamicMapTextures {
  const key = `${floorStyle}|${wallColor}|${rugColor}|${rugBorderColor}`
  const cached = WING_TEXTURE_CACHE.get(key)
  if (cached) {
    return cached
  }
  const { albedo: floorTex, bump: floorBump } = buildFloorTextures(floorStyle)
  const created: DynamicMapTextures = {
    floorTex,
    floorBump,
    wallpaperTex: createVictorianDamaskTexture(wallColor),
    rugTex: createOrnateManorRugTexture(rugColor, rugBorderColor),
  }
  WING_TEXTURE_CACHE.set(key, created)
  return created
}

function buildStaticProcTextures() {
  const g = (bg: string, inset: number, shades: readonly string[], srgb: boolean) =>
    drawTex(
      512,
      512,
      (ctx, w, h) => drawStaggeredGrid(ctx, [w, h], { bg, cols: 4, rows: 8, inset, shades }),
      { wrap: RepeatWrapping, repeat: [2, 3], srgb },
    )
  const marbleTex = drawTex(
    256,
    256,
    (ctx, w, h) => {
      fillBox(ctx, [0, 0, w, h], '#3c3748')
      pen(ctx, 'rgba(165, 160, 185, 0.16)', 3)
      for (let i = 0; i < 16; i++) {
        ctx.beginPath()
        ctx.moveTo((i * 71) % w, 0)
        ctx.bezierCurveTo(
          ((i * 113) % w) + 40,
          h * 0.33,
          ((i * 59) % w) - 40,
          h * 0.66,
          (i * 97) % w,
          h,
        )
        ctx.stroke()
      }
    },
    { wrap: RepeatWrapping, repeat: [2, 1] },
  )
  const cobwebTex = drawTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      pen(ctx, 'rgba(203, 213, 225, 0.52)', 2.4)
      for (let i = 0; i <= 7; i++) {
        const a = (i / 7) * (Math.PI / 2)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(Math.cos(a) * w, Math.sin(a) * h)
        ctx.stroke()
      }
      for (let ring = 1; ring <= 6; ring++) {
        const rad = (ring / 6) * (w * 0.92)
        ctx.beginPath()
        for (let i = 0; i <= 7; i++) {
          const a = (i / 7) * (Math.PI / 2)
          const [x, y] = [Math.cos(a) * rad, Math.sin(a) * rad]
          if (i === 0) {
            ctx.moveTo(x, y)
          } else {
            const pA = ((i - 0.5) / 7) * (Math.PI / 2)
            ctx.quadraticCurveTo(Math.cos(pA) * rad * 0.88, Math.sin(pA) * rad * 0.88, x, y)
          }
        }
        ctx.stroke()
      }
    },
    { wrap: RepeatWrapping, repeat: [1, 1] },
  )
  return {
    stoneTex: g('#1f1d26', 4, ['#413e4a', '#35323d', '#4b4754', '#2e2b36'], true),
    stoneBump: g('#141414', 5, ['#d0d0d0'], false),
    marbleTex,
    cobwebTex,
    windowPaneTex: createGothicWindowPaneTexture(),
    sigilTex: createArcaneFloorSigilTexture('#ffffff'),
  }
}

function useInnEnvironmentAssets(layout: MapLayoutDef) {
  const { floorStyle, wallColor, rugColor, rugBorderColor } = layout
  const dynamic = useMemo(
    () => getWingMapTextures(floorStyle, wallColor, rugColor, rugBorderColor),
    [floorStyle, rugBorderColor, rugColor, wallColor],
  )
  const staticAssets = useMemo(
    () => ({
      ...buildStaticProcTextures(),
      tablePedestalGeo: env.lathe(PED_PTS, { curveSteps: 6, radialSegments: 10 }),
      tableClawLegGeo: env.tube(CLAW_PTS, 0.06, 0.028, [5, 5]),
      candelabraArmGeo: env.tube(ARM_PTS, 0.018, 0.018, [8, 5]),
      candleFlameGeo: createSculptedFlameGeometry(0.036, 0.11),
      corbelGeo: createScrollCorbelGeometry(),
      curtainGeo: createDrapedCurtainGeometry(),
      newelGeo: createTurnedNewelGeometry(),
      fernGeo: createFernFrondGeometry(),
      laceDoilyTex: createLaceDoilyTexture(),
      clockFaceTex: createPaintedClockFaceTexture(),
      woodTex: createCarvedMahoganyWoodTexture(),
      woodBump: createMahoganyWoodBumpTexture(),
      runeStoneTex: createCarvedRuneStoneTexture(true),
      mossStoneTex: createCarvedRuneStoneTexture(false),
      mossStoneBump: createCarvedStoneBumpTexture(),
      curtainTex: createVelvetDraperyTexture('#57122d'),
      tuftedVelvetTex: createTuftedVelvetTexture('#6b1636', '#33081a'),
      bookSpinesTex: createBookSpinesTexture(),
      marquetryTex: createMarquetryTabletopTexture(),
      runnerTex: createWovenRunnerTexture(),
      tableLightPoolMat: createSoftLightPoolMaterial('#f59e0b', 0.16),
    }),
    [],
  )
  useDispose(staticAssets)
  return { ...dynamic, ...staticAssets }
}

const ManorStaticDetails = React.memo(function ManorStaticDetailsInner(p: {
  shift: number
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  runnerTex: CanvasTexture
}) {
  return (
    <group>
      <WindowRainStreaks />
      <FeatheredWindowMoonlight />
      <PerchedManorOwl />
      <FireplaceFiresideAccessories runnerTex={p.runnerTex} />
      <VictorianMillworkAndBeams woodTex={p.woodTex} woodBump={p.woodBump} />
      <EntrywayStoryVignettes woodTex={p.woodTex} woodBump={p.woodBump} />
      <ExteriorDioramaFraming mossStoneTex={p.mossStoneTex} mossStoneBump={p.mossStoneBump} />
      <CarvedBalustersAndWainscoting woodTex={p.woodTex} woodBump={p.woodBump} />
      <WallApothecaryShelvesAndGallery />
      <CuriosOrreryAndBirdcage />
      <ExpansiveExteriorDiorama mossStoneTex={p.mossStoneTex} mossStoneBump={p.mossStoneBump} />
      <WingSignatureDressing shift={p.shift} woodTex={p.woodTex} />
    </group>
  )
})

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

function InnEnvironmentInner(p: InnEnvironmentProps) {
  const { layout, upgrades } = p
  const assets = useInnEnvironmentAssets(layout)
  const { runeStoneTex, mossStoneBump } = assets

  return (
    <group>
      <HauntedExteriorBackdrop />
      <HauntedFloorMist />
      <ManorStructure layout={layout} {...assets} />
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
      <CozyBookshelf position={[7.58, 0, 5.42]} rotationY={-Math.PI / 2} {...assets} />
      <GrandfatherClock {...assets} />
      <SpectralLanternMoths />
      <CozyFireplace {...assets} witchingHour={p.witchingHour} />
      <SacredBlessingPedestal
        key={`shrine-${layout.shift}`}
        position={layout.blessPos}
        targetActive={p.hearthTargetActive}
        blessHint={p.hearthBlessHint}
        runeStoneTex={runeStoneTex}
        stoneBump={mossStoneBump}
      />
      <ManorStaticDetails shift={layout.shift} {...assets} />
      <TeaBarStations
        layout={layout}
        copperKettle={upgrades.copperKettle > 0}
        {...assets}
        activeTeaTarget={p.activeTeaTarget}
        neededTeas={p.neededTeas}
        altarPulseRef={p.altarPulseRef}
      />
      <RoomDividers shift={layout.shift} dividers={layout.dividers} {...assets} />
      {layout.movingScreen ? (
        <MovingBanquetScreen def={layout.movingScreen} paused={p.paused} {...assets} />
      ) : null}
      {layout.fountain ? (
        <SpectralMoonFountain
          def={layout.fountain}
          runeStoneTex={runeStoneTex}
          stoneBump={mossStoneBump}
        />
      ) : null}
      <ParlorTables shift={layout.shift} tables={layout.tables} {...assets} />
      <CurioAlcoves shift={layout.shift} alcoves={layout.alcoves} {...assets} />
      {upgrades.gramophone > 0 ? <SpectralGramophone {...assets} /> : null}
      {upgrades.chandelier > 0 ? <HearthChandelier /> : null}
      <SpiritCatCompanion
        catPosRef={p.catPosRef}
        catRotRef={p.catRotRef}
        catPounceRef={p.catPounceRef}
        active={upgrades.spiritCat > 0}
      />
      <FloatingStardust count={26} />
    </group>
  )
}

/** Handcrafted multi-room Haunted Manor diorama adapting dynamically to each Shift's MapLayoutDef. */
export const InnEnvironment = React.memo(InnEnvironmentInner)
