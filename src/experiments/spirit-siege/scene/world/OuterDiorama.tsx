import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useMemo, useRef } from 'react'
import type { BufferGeometry, Group, ShaderMaterial } from 'three'
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import type { Vec3 } from '../../../shared/scene/meshParts.tsx'
import type { BiomePalette } from '../../config/biomes.ts'
import { getTerrainHeightAt } from '../../simulation/terrain.ts'
import type { HouseMapDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'
import {
  createMoonlitWaterShaderMaterial,
  createVictorianFoliageShaderMaterial,
} from '../shaders/ShaderMaterials.tsx'
import {
  GardenerShedLandmark,
  MourningCoachLandmark,
  WishingWellLandmark,
} from './OuterWellAndShed.tsx'

function RuinedArchLandmark({ y }: { y: number }) {
  const a = getSharedModelAssets()
  return (
    <group position={[-20.2, y, -2.5]} rotation={[0, P.HPI, 0]}>
      {P.x`
        c 0.26,0.28,1.15,16 | 1.95,0.26,0.95 | st:r=.9 | ${P.HPI},0.4,0.2 | 1
        g ${a.gothicArchGeom} | - | stB:b=.06,r=.9 | - | 3
        g ${a.cauldronGeom} | 0,0.05,0 | ir:c=#323b4d,m=.62,r=.44 | - | 1 | 0.85
        g ${a.flameGeom} | 0,0.62,0 | #fde047,e=#f97316,ei=2.1 | - | - | 1.15
      `}
    </group>
  )
}

function ConservatoryGazeboLandmark({
  y,
  roofTint,
  gazeboLeafMat,
}: {
  y: number
  roofTint: string
  gazeboLeafMat: ShaderMaterial
}) {
  const a = getSharedModelAssets()
  const ch = 'ir:c=#202436,m=.8,r=.32'
  return (
    <group position={[20.8, y, 1.5]}>
      <P.Sh r={2.45} y={0.03} op={0.38} segs={24} />
      {P.m({ lf: gazeboLeafMat })`
        c 2,2.18,0.36,16 | 0,0.18,0 | st | - | 3
        ${P.rN(8, (_, _ang, c, s) => `c 0.055,0.068,2.25,10 | ${c * 1.78},1.48,${s * 1.78} | ir:c=#283145,m=.62,r=.42 | - | 1`)}
        g ${a.cupolaRoofGeom} | 0,2.58,0 | slate:c=${roofTint},r=.72,m=.22 | - | 1 | 3.35,2.2,3.35
        g ${a.foliageClusterGeom} | 0,0.82,0 | lf | - | 1 | 0.74
      `}
      <group position={[0, 2.15, 0]}>
        {P.x`
          c 0.02,0.02,0.64,6 | 0,0.32,0 | ${ch}
          t 0.42,0.026,8,20 | - | ${ch} | ${P.HPI},0,0
          b 0.82,0.022,0.022 | - | ${ch}
          b 0.82,0.022,0.022 | - | ${ch} | 0,${P.HPI},0
          ${P.rN(4, (_, _ang, c, s) => `c 0.024,0.028,0.12,8 | ${c * 0.42},0.1,${s * 0.42} | bn`)}
          ${P.rN(4, (_, _ang, c, s) => P.t`g ${a.flameGeom} | ${c * 0.42},0.17,${s * 0.42} | #fef08a | - | - | 0.22`)}
        `}
      </group>
    </group>
  )
}

function ScarecrowAndSignpostLandmark({
  yScarecrow,
  ySign,
  biome,
  signpostLanternRef,
}: {
  yScarecrow: number
  ySign: number
  biome: HouseMapDef['biome']
  signpostLanternRef: RefObject<Group | null>
}) {
  const a = getSharedModelAssets()
  const pumpkins: readonly [Vec3, number, boolean][] = [
    [[-0.08, 0.22, -0.22], 1.1, false],
    [[0.46, 0.18, -0.52], 0.84, false],
    [[-0.66, 0.84, -0.42], 0.94, true],
  ]
  const mPk = { map: a.pumpkinTex, bumpMap: a.pumpkinBump, bumpScale: 0.05, roughness: 0.66 }
  const pkCol = biome === 'winter' ? '#dbeafe' : '#ffffff'
  const m = {
    ...P.mt('w86=wd:r=.86 | w90=wd:r=.9 | stem=bk:c=#2e6b3f,r=.85,b=0'),
    stw: { map: a.foliageBladeTex, color: '#d9a441', roughness: 0.92 },
    pkDim: { ...mPk, color: pkCol, emissive: '#000000', emissiveIntensity: 0 },
    pkGlow: { ...mPk, color: pkCol, emissive: '#f59e0b', emissiveIntensity: 0.55 },
    head: { ...mPk, emissive: '#ea580c', emissiveIntensity: 0.8, roughness: 0.62 },
  }
  return (
    <>
      <group position={[-15.2, yScarecrow, 13.4]} rotation={[0, Math.PI * 0.42, 0]}>
        {P.m(m)`
          b 0.74,0.64,0.7 | -0.75,0.32,-0.45 | w86 | - | 3
          ${pumpkins.flatMap(([p, s, glow]) => [
            P.t`g ${a.pumpkinGeom} | ${p} | ${glow ? 'pkGlow' : 'pkDim'} | - | 1 | ${s}`,
            P.t`g ${a.pumpkinStemGeom} | ${p} | stem | - | - | ${s}`,
          ])}
        `}
        <group position={[0.78, 0, 0.28]}>
          {P.m(m)`
            c 0.06,0.085,2.1,10 | 0,1.05,0 | w90 | - | 1
            c 0.05,0.055,1.55,10 | 0,1.56,0 | w90 | 0,0,${P.HPI} | 1
            ${P.s((s) => `n 0.11,0.26,7 | ${s * 0.76},1.56,0 | stw | 0,0,${s > 0 ? -P.HPI : P.HPI}`)}
            g ${a.ghostSheetGeom} | 0,0.56,0 | velvet:c=#6b3416,r=.92 | - | 1 | 0.92,0.8,0.92
            g ${a.pumpkinGeom} | 0,1.98,0 | head | - | 1 | 0.95
            g ${a.witchHatGeom} | 0,2.16,0 | velvet:c=#4d321c,r=.9 | 0.1,0,-0.08 | 1
          `}
        </group>
      </group>
      <group position={[-19.2, ySign, 6.8]} rotation={[0, 0.35, 0]}>
        {P.m(m)`
          c 0.075,0.1,2.5,12 | 0,1.25,0 | wd:r=.88 | - | 1
          b 0.96,0.24,0.07 | 0.38,2.08,0 | w86 | 0,0,0.06 | 1
          b 0.82,0.22,0.07 | -0.32,1.72,0 | w86 | 0,0.35,-0.05 | 1
        `}
        <group ref={signpostLanternRef} position={[0.78, 1.96, 0]}>
          {P.x`
            c 0.012,0.012,0.2,6 | 0,-0.1,0 | #1e293b,r=.5,m=.74
            n 0.13,0.1,10 | 0,-0.22,0 | ir
            c 0.085,0.095,0.19,10 | 0,-0.35,0 | #fef3c7,e=#f59e0b,ei=1.65,r=.25
            t 0.115,0.01,6,14 | 0,-0.35,0 | ir:m=.8,r=.32 | 0,${P.HPI},0
            c 0.12,0.14,0.07,10 | 0,-0.47,0 | ir
          `}
        </group>
      </group>
    </>
  )
}

function getDioramaRoofTint(biome: HouseMapDef['biome']): string {
  if (biome === 'winter') {
    return '#587899'
  }
  return biome === 'autumn' ? '#7a4528' : '#7b82a8'
}

export function FenceWroughtIronSwags() {
  const cables = useMemo(() => {
    const pillars = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18]
    const list: { id: string; geom: BufferGeometry }[] = []
    for (let i = 0; i < pillars.length - 1; i++) {
      const [x1, x2] = [pillars[i], pillars[i + 1]]
      const curve = new CatmullRomCurve3([
        new Vector3(x1, 1.24, -11.6),
        new Vector3(x1 + 1.0, 1.06, -11.6),
        new Vector3((x1 + x2) * 0.5, 0.99, -11.6),
        new Vector3(x2 - 1.0, 1.06, -11.6),
        new Vector3(x2, 1.24, -11.6),
      ])
      list.push({ id: `fc-${x1}-${x2}`, geom: new TubeGeometry(curve, 14, 0.024, 6, false) })
    }
    return list
  }, [])
  return P.x`${cables.map((c) => P.t`g ${c.geom} | - | ir:c=#25283a,r=.44,m=.72`)}`
}

export function GrandOuterDioramaLandmarks({
  seed,
  biome,
  palette,
}: {
  seed: number
  biome: HouseMapDef['biome']
  palette: BiomePalette
}) {
  const assets = getSharedModelAssets()
  const signpostLanternRef = useRef<Group>(null)
  const wellBucketRef = useRef<Group>(null)
  const wellWaterMat = useMemo(
    () => createMoonlitWaterShaderMaterial('#082333', '#154e68', palette.moonHalo, 0.92),
    [palette.moonHalo],
  )
  const gazeboLeafMat = useMemo(
    () =>
      createVictorianFoliageShaderMaterial({
        baseHex: palette.treePalette[0],
        rimHex: palette.moonHalo,
        fogHex: palette.fogColor,
        fogNear: 44,
        fogFar: 96,
        leafTex: assets.leafClusterTex,
      }),
    [palette.treePalette, palette.moonHalo, palette.fogColor, assets.leafClusterTex],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    wellWaterMat.uniforms.uTime.value = t
    gazeboLeafMat.uniforms.uTime.value = t
    if (signpostLanternRef.current) {
      signpostLanternRef.current.rotation.z = Math.sin(t * 2.1) * 0.14
    }
    if (wellBucketRef.current) {
      wellBucketRef.current.rotation.z = Math.sin(t * 1.4 + 0.8) * 0.08
    }
  })

  const roofTint = getDioramaRoofTint(biome)
  return (
    <group>
      <MourningCoachLandmark y={getTerrainHeightAt(seed, 14.8, 14.2)} />
      <WishingWellLandmark
        y={getTerrainHeightAt(seed, -14.6, -14.2)}
        roofTint={roofTint}
        wellWaterMat={wellWaterMat}
        wellBucketRef={wellBucketRef}
      />
      <GardenerShedLandmark y={getTerrainHeightAt(seed, 14.8, -14.8)} roofTint={roofTint} />
      <RuinedArchLandmark y={getTerrainHeightAt(seed, -20.2, -2.5)} />
      <ConservatoryGazeboLandmark
        y={getTerrainHeightAt(seed, 20.8, 1.5)}
        roofTint={roofTint}
        gazeboLeafMat={gazeboLeafMat}
      />
      <ScarecrowAndSignpostLandmark
        yScarecrow={getTerrainHeightAt(seed, -15.2, 13.4)}
        ySign={getTerrainHeightAt(seed, -19.2, 6.8)}
        biome={biome}
        signpostLanternRef={signpostLanternRef}
      />
    </group>
  )
}
