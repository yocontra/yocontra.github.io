import type { RefObject } from 'react'
import type { CanvasTexture, Group, MeshStandardMaterial } from 'three'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import { IRON_COLOR, VictorianWindow } from './HauntedHouseDetails.tsx'

function WidowsWalkAndVane({
  roofTex,
  trimColor,
  weathervaneRef,
}: {
  roofTex: CanvasTexture
  trimColor: string
  weathervaneRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const m = { ...P.mt(`i76=${IRON_COLOR},r=.34,m=.76`), rf: { map: roofTex, roughness: 0.74 } }
  return (
    <>
      {P.m(m)`
        g ${a.mansardRoofGeom} | 0,4.06,0 | rf | - | 3
        b 2.86,0.1,2.14 | 0,5.44,0 | ${trimColor},r=.64 | - | 1
        ${P.qF((sx, sz) => [`c 0.03,0.036,0.48,6 | ${sx * 1.34},5.73,${sz * 0.98} | ${IRON_COLOR},r=.32,m=.78`, `n 0.06,0.18,4 | ${sx * 1.34},6.03,${sz * 0.98} | ${trimColor},r=.26,m=.82`])}
        ${[0.12, 0.42].flatMap((ry) => P.sF((s) => [`b 2.68,0.035,0.035 | 0,${5.49 + ry},${s * 0.98} | i76`, `b 0.035,0.035,1.96 | ${s * 1.34},${5.49 + ry},0 | i76`]))}
        ${[-0.9, -0.45, 0, 0.45, 0.9].flatMap((px) => P.s((s) => `c 0.015,0.015,0.36,5 | ${px},5.76,${s * 0.98} | i76`))}
        ${[-0.5, 0, 0.5].flatMap((pz) => P.s((s) => `c 0.015,0.015,0.36,5 | ${s * 1.34},5.76,${pz} | i76`))}
        c 0.024,0.04,0.88,8 | 0,5.94,0 | ir:c=#232236,m=.76,r=.36
      `}
      <group ref={weathervaneRef} position={[0, 6.36, 0]}>
        {P.x`
          c 0.018,0.018,0.9,6 | - | br | 0,0,${P.HPI}
          n 0.075,0.22,4 | 0.48,0,0 | br | 0,0,${-P.HPI}
          b 0.22,0.16,0.022 | -0.4,0.03,0 | br
        `}
      </group>
    </>
  )
}

export function MansardAndGables({
  sidingTex,
  roofTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
  weathervaneRef,
}: {
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
  weathervaneRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const m = { sd: { map: sidingTex, roughness: 0.84 }, rf: { map: roofTex, roughness: 0.74 } }
  return (
    <>
      <WidowsWalkAndVane roofTex={roofTex} trimColor={trimColor} weathervaneRef={weathervaneRef} />
      {[
        [1, 0, 5],
        [-1, Math.PI, 13],
      ].map(([zSign, rotY, matIdx]) => (
        <group key={`gbl-${zSign}`} position={[0, 4.04, zSign * 1.44]} rotation={[0, rotY, 0]}>
          {P.m(m)`
            b 1.44,0.84,0.92 | 0,0.42,0 | sd | - | 3
            ${P.sF((s) => [`b 1.18,0.085,1.06 | ${s * 0.41},1.19,0.04 | rf | 0,0,${-s * 0.705} | 1`, `b 1.14,0.075,0.055 | ${s * 0.4},1.14,0.56 | ${trimColor},r=.62 | 0,0,${-s * 0.705}`])}
            b 0.09,0.09,1.08 | 0,1.54,0.04 | ${IRON_COLOR},r=.38,m=.7
            c 0.02,0.036,0.46,6 | 0,1.78,0.54 | ${IRON_COLOR},r=.3,m=.8
            g ${a.gablePedimentGeom} | 0,0.84,0.02 | sd | - | 1 | 0.96,0.72,0.82
            o 0.072,0 | 0,2.04,0.54 | ${trimColor},r=.26,m=.82
          `}
          <VictorianWindow
            position={[0, 0.52, 0.48]}
            width={0.46}
            height={0.64}
            stainedGlassTex={stainedGlassTex}
            trimColor={trimColor}
            windowBoost={windowBoost}
            registerMat={registerMats[matIdx]}
            shutters={false}
          />
        </group>
      ))}
    </>
  )
}

export function TurretsAssembly({
  hasSecondTurret,
  sidingTex,
  roofTex,
  stainedGlassTex,
  trimColor,
  windowBoost,
  registerMats,
}: {
  hasSecondTurret: boolean
  sidingTex: CanvasTexture
  roofTex: CanvasTexture
  stainedGlassTex: CanvasTexture
  trimColor: string
  windowBoost: number
  registerMats: ((mat: MeshStandardMaterial | null) => void)[]
}) {
  const a = getSharedModelAssets()
  const m = {
    ...P.mt(`t66=${trimColor},r=.66 | t64=${trimColor},r=.64 | ir=${IRON_COLOR},r=.28,m=.82`),
    sd: { map: sidingTex, roughness: 0.84 },
    rf: { map: roofTex, roughness: 0.74 },
  }
  const winProps = { stainedGlassTex, trimColor, windowBoost, shutters: false }
  const win = (
    ang: number,
    r: number,
    y: number,
    [w, h, mIdx]: readonly [number, number, number],
  ) => (
    <VictorianWindow
      key={`tw-${ang}-${y}`}
      position={[Math.sin(ang) * r, y, Math.cos(ang) * r]}
      rotationY={ang}
      width={w}
      height={h}
      registerMat={registerMats[mIdx]}
      {...winProps}
    />
  )
  return (
    <>
      <group position={[-2.42, 0, 0.96]}>
        {P.m(m)`
          c 0.84,0.9,0.6,8 | 0,0.3,0 | stB | - | 3
          c 0.76,0.78,4.6,8 | 0,2.9,0 | sd | - | 3
          c 0.83,0.83,0.12,8 | 0,2.32,0 | t66 | - | 1
          c 0.83,0.83,0.12,8 | 0,3.98,0 | t66 | - | 1
          c 0.9,0.8,0.2,8 | 0,5.18,0 | t64 | - | 1
          c 0.022,0.045,0.68,6 | 0,7.82,0 | ir
          t 0.12,0.022,6,12 | 0,7.72,0 | ${trimColor},r=.24,m=.84
          g ${a.victorianSpireGeom} | 0,5.24,0 | rf | - | 1
        `}
        {[0, -Math.PI / 4, -P.HPI].map((ang, wi) =>
          win(ang, 0.74, 4.56, [0.34, 0.62, wi === 0 ? 6 : 15 + wi]),
        )}
        {win(-Math.PI / 4, 0.74, 3.16, [0.36, 0.72, 18])}
      </group>
      {hasSecondTurret ? (
        <group position={[2.36, 0, -1.05]}>
          {P.m(m)`
            c 0.78,0.84,0.6,8 | 0,0.3,0 | st | - | 3
            c 0.7,0.72,4.2,8 | 0,2.7,0 | sd | - | 3
            c 0.76,0.76,0.12,8 | 0,2.32,0 | t66
            c 0.76,0.76,0.12,8 | 0,3.98,0 | t66
            c 0.82,0.74,0.18,8 | 0,4.78,0 | t64 | - | 1
            c 0.02,0.04,0.56,6 | 0,7.12,0 | ir
            g ${a.victorianSpireGeom} | 0,4.84,0 | rf | - | 1 | 0.9,0.88,0.9
          `}
          {[P.HPI, Math.PI * 0.75].map((ang, wi) =>
            win(ang, 0.68, 4.35, [0.32, 0.54, wi === 0 ? 7 : 19]),
          )}
        </group>
      ) : null}
    </>
  )
}
