import { useEffect, useMemo } from 'react'
import type { MapLayoutDef } from '../../config/maps.ts'
import {
  createDrapedCurtainGeometry,
  createScrollCorbelGeometry,
  createTurnedNewelGeometry,
} from '../geometries/architecture.ts'
import { createFernFrondGeometry, createTuftedVelvetTexture } from '../geometries/furniture.ts'
import {
  createSculptedFlameGeometry,
  createSculptedLathe,
  createTaperedTube,
} from '../geometries/primitives.ts'
import { createSoftLightPoolMaterial } from '../shaders.ts'
import {
  createBookSpinesTexture,
  createLaceDoilyTexture,
  createPaintedClockFaceTexture,
} from '../textures/decor.ts'
import { createVelvetDraperyTexture, createWovenRunnerTexture } from '../textures/fabrics.ts'
import { createArcaneFloorSigilTexture } from '../textures/signage.ts'
import {
  createCarvedMahoganyWoodTexture,
  createCarvedRuneStoneTexture,
  createCarvedStoneBumpTexture,
  createMahoganyWoodBumpTexture,
  createMarquetryTabletopTexture,
  createOrnateManorRugTexture,
  createVictorianDamaskTexture,
} from '../textures/surfaces.ts'
import { createGothicWindowPaneTexture } from '../textures/windowsAndPortraits.ts'
import { buildFloorTextures, createProceduralTexture } from './floorTextures.ts'

function buildDynamicMapTextures(
  floorStyle: MapLayoutDef['floorStyle'],
  wallColor: string,
  rugColor: string,
  rugBorderColor: string,
) {
  const { albedo: floorTex, bump: floorBump } = buildFloorTextures(floorStyle)
  const wallpaperTex = createVictorianDamaskTexture(wallColor)

  const stoneTex = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#1f1d26'
      ctx.fillRect(0, 0, w, h)
      const rows = 8
      const rh = h / rows
      const shades = ['#413e4a', '#35323d', '#4b4754', '#2e2b36']
      for (let r = 0; r < rows; r++) {
        const cols = 4
        const cw = w / cols
        const offset = (r % 2) * (cw * 0.5)
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length]
          ctx.fillRect(c * cw + offset + 4, r * rh + 4, cw - 8, rh - 8)
        }
      }
    },
    512,
    [2, 3],
  )

  const stoneBump = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#141414'
      ctx.fillRect(0, 0, w, h)
      const rows = 8
      const rh = h / rows
      for (let r = 0; r < rows; r++) {
        const cols = 4
        const cw = w / cols
        const offset = (r % 2) * (cw * 0.5)
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = '#d0d0d0'
          ctx.fillRect(c * cw + offset + 5, r * rh + 5, cw - 10, rh - 10)
        }
      }
    },
    512,
    [2, 3],
    false,
  )

  const rugTex = createOrnateManorRugTexture(rugColor, rugBorderColor)
  const windowPaneTex = createGothicWindowPaneTexture()
  const sigilTex = createArcaneFloorSigilTexture('#ffffff')

  const marbleTex = createProceduralTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#3c3748'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(165, 160, 185, 0.16)'
      ctx.lineWidth = 3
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
    256,
    [2, 1],
  )

  const cobwebTex = createProceduralTexture(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.52)'
      ctx.lineWidth = 2.4
      const rays = 7
      for (let i = 0; i <= rays; i++) {
        const a = (i / rays) * (Math.PI / 2)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(Math.cos(a) * w, Math.sin(a) * h)
        ctx.stroke()
      }
      for (let ring = 1; ring <= 6; ring++) {
        const rad = (ring / 6) * (w * 0.92)
        ctx.beginPath()
        for (let i = 0; i <= rays; i++) {
          const a = (i / rays) * (Math.PI / 2)
          const x = Math.cos(a) * rad
          const y = Math.sin(a) * rad
          if (i === 0) {
            ctx.moveTo(x, y)
          } else {
            const prevA = ((i - 0.5) / rays) * (Math.PI / 2)
            ctx.quadraticCurveTo(Math.cos(prevA) * rad * 0.88, Math.sin(prevA) * rad * 0.88, x, y)
          }
        }
        ctx.stroke()
      }
    },
    256,
    1,
  )

  return {
    floorTex,
    floorBump,
    wallpaperTex,
    stoneTex,
    stoneBump,
    rugTex,
    marbleTex,
    cobwebTex,
    windowPaneTex,
    sigilTex,
  }
}

function buildStaticEnvironmentAssets() {
  const tablePedestalGeo = createSculptedLathe(
    [
      [0.0, 0.08],
      [0.18, 0.12],
      [0.14, 0.26],
      [0.22, 0.44],
      [0.12, 0.66],
      [0.28, 0.84],
    ],
    { curveSteps: 6, radialSegments: 10 },
  )
  const tableClawLegGeo = createTaperedTube({
    points: [
      [0.12, 0.24, 0],
      [0.34, 0.18, 0],
      [0.52, 0.08, 0],
      [0.58, 0.02, 0],
    ],
    radiusStart: 0.06,
    radiusEnd: 0.028,
    tubularSegments: 5,
    radialSegments: 5,
  })
  const candelabraArmGeo = createTaperedTube({
    points: [
      [-0.2, 0.16, 0],
      [-0.14, 0.08, 0],
      [0, 0.11, 0],
      [0.14, 0.08, 0],
      [0.2, 0.16, 0],
    ],
    radiusStart: 0.018,
    radiusEnd: 0.018,
    tubularSegments: 8,
    radialSegments: 5,
  })
  return {
    tablePedestalGeo,
    tableClawLegGeo,
    candelabraArmGeo,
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
  }
}

export function useInnEnvironmentAssets(layout: MapLayoutDef) {
  const dynamic = useMemo(
    () =>
      buildDynamicMapTextures(
        layout.floorStyle,
        layout.wallColor,
        layout.rugColor,
        layout.rugBorderColor,
      ),
    [layout.floorStyle, layout.rugBorderColor, layout.rugColor, layout.wallColor],
  )
  const staticAssets = useMemo(() => buildStaticEnvironmentAssets(), [])

  useEffect(
    () => () => {
      for (const tex of Object.values(dynamic)) {
        tex.dispose()
      }
    },
    [dynamic],
  )

  useEffect(
    () => () => {
      for (const item of Object.values(staticAssets)) {
        item.dispose()
      }
    },
    [staticAssets],
  )

  return { ...dynamic, ...staticAssets }
}
