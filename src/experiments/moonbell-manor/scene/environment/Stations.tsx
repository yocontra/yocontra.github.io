import { useFrame } from '@react-three/fiber'
import { type RefObject, useMemo, useRef } from 'react'
import type { CanvasTexture, Group, ShaderMaterial } from 'three'
import { TEA_META } from '../../config/catalog.ts'
import type { MapLayoutDef } from '../../config/maps.ts'
import type { TeaType } from '../../types.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createSpectralFlameShaderMaterial } from '../shaders.ts'
import { createAltarSignTexture } from '../textures/signage.ts'
import {
  env as e,
  FixedGroup,
  GroupParts,
  OctaSwarm,
  useDispose,
  type WoodProps,
} from './envMaterials.tsx'

const TEA_TYPES: readonly TeaType[] = ['amber', 'moonmint', 'starberry']
const KETTLE_RING = e.glow('#f59e0b', '#d97706', 0.45, { metalness: 0.88, roughness: 0.18 })
const KETTLE_PARTS = [
  e.cyl([0, 0.04, 0], [0.11, 0.13, 0.08, 10], e.met('#92400e', 0.84, 0.28)),
  e.cyl([0, 0.38, 0], [0.042, 0.068, 0.64, 10], e.met('#c87d28', 0.88, 0.2), true),
  ...[0.24, 0.42, 0.6].map((ry) => e.tor([0, ry, 0], [0.08, 0.016, 6, 12], KETTLE_RING, e.rxp90)),
  e.oct([0, 0.74, 0], [0.055, 0], e.glow('#5eead4', '#2dd4bf', 1.45)),
]
const PLAQUE_FRAME = e.met('#b45309', 0.84, 0.26)
const TIER_VALUES = [
  [0.14, 2.0],
  [0.36, 3.2],
  [0.82, 5.2],
] as const

function animateStation(
  idx: number,
  st: Group | null,
  core: Group | null,
  {
    activeTeaTarget,
    key,
    pulse,
    t,
  }: { key: TeaType; activeTeaTarget: TeaType | null; pulse: number; t: number },
): void {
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

/** Three Occult Ritual Workstations atop dark slate altars with reactive conjuring animations. */
export function TeaBarStations(
  p: WoodProps & {
    layout: MapLayoutDef
    copperKettle: boolean
    marbleTex: CanvasTexture
    sigilTex: CanvasTexture
    activeTeaTarget: TeaType | null
    neededTeas: Record<TeaType, boolean>
    altarPulseRef: RefObject<Record<TeaType, number>>
  },
) {
  const coreRefs = useRef<(Group | null)[]>([null, null, null])
  const stationRefs = useRef<(Group | null)[]>([null, null, null])
  const res = useMemo(
    () => ({
      amber: createAltarSignTexture('amber'),
      moonmint: createAltarSignTexture('moonmint'),
      starberry: createAltarSignTexture('starberry'),
      soulflameMat: createSpectralFlameShaderMaterial('#fffbeb', '#f59e0b'),
      ...buildWorkstationGeos(),
    }),
    [],
  )
  useDispose(res)

  useFrame(({ clock }, delta) => {
    const [t, dt] = [clock.getElapsedTime(), Math.min(delta, 0.05)]
    res.soulflameMat.uniforms.uTime.value = t * 1.15
    res.soulflameMat.uniforms.uBoost.value =
      1.0 + (p.activeTeaTarget === 'amber' ? 0.35 : 0) + p.altarPulseRef.current.amber * 0.7
    for (let i = 0; i < 3; i++) {
      const key = TEA_TYPES[i]
      if (p.altarPulseRef.current[key] > 0) {
        p.altarPulseRef.current[key] = Math.max(0, p.altarPulseRef.current[key] - dt * 2.4)
      }
      animateStation(i, stationRefs.current[i], coreRefs.current[i], {
        key,
        activeTeaTarget: p.activeTeaTarget,
        pulse: p.altarPulseRef.current[key],
        t,
      })
    }
  })

  return (
    <group>
      {p.layout.counters.map((cnt) => (
        <RitualCounterBlock
          key={`${p.layout.shift}-cnt-${cnt.pos[0]}-${cnt.pos[2]}`}
          cnt={cnt}
          marbleTex={p.marbleTex}
          woodTex={p.woodTex}
          woodBump={p.woodBump}
        />
      ))}
      {TEA_TYPES.map((tea, idx) => {
        const meta = TEA_META[tea]
        const slot = p.layout.cauldrons[tea]
        const isNeeded = Boolean(p.neededTeas[tea])
        const isTargeted = p.activeTeaTarget === tea && isNeeded
        const host = p.layout.counters.find(
          (c) =>
            Math.abs(c.pos[0] - slot.pos[0]) <= c.size[0] * 0.55 &&
            Math.abs(c.pos[2] - slot.pos[2]) <= c.size[2] * 0.65,
        )
        const pz = (host ? host.size[2] * 0.5 : 0.625) + 0.032
        let tier = 0
        if (isTargeted) {
          tier = 2
        } else if (isNeeded) {
          tier = 1
        }
        const [plaqueEmissive, lightIntensity] = TIER_VALUES[tier]
        const signMat = e.texGlow(res[tea], meta.color, plaqueEmissive, 0.45)
        const sigilSize = isTargeted ? 1.48 : 1.3
        const sigilBasic = { ...e.fade(meta.color, isTargeted ? 0.92 : 0.4), map: p.sigilTex }
        const sigilParts = isNeeded
          ? slot.ringOffsets.map(([ox, oz], ri) =>
              e.plane([ox, 0.032, oz], [sigilSize, sigilSize], undefined, {
                rot: [-Math.PI / 2, 0, ri * 0.4],
                renderOrder: 2,
                basic: sigilBasic,
              }),
            )
          : []
        return (
          <GroupParts
            key={tea}
            pos={slot.pos}
            parts={[
              ...e.s2.flatMap((s) => {
                const rot: [number, number, number] = [0, s < 0 ? Math.PI : 0, 0]
                return [
                  e.box([0, 0.6, s * pz], [0.74, 0.74, 0.055], PLAQUE_FRAME, [rot, true]),
                  e.plane([0, 0.6, s * (pz + 0.032)], [0.66, 0.66], signMat, rot),
                ]
              }),
              ...sigilParts,
            ]}
          >
            <RitualWorkstationVessel
              tea={tea}
              baseMetalColor={p.copperKettle ? '#9a4f1d' : '#252136'}
              isTargeted={isTargeted}
              geos={res}
              soulflameMat={res.soulflameMat}
              stationRef={(el) => {
                stationRefs.current[idx] = el
              }}
              coreRef={(el) => {
                coreRefs.current[idx] = el
              }}
            />
            {p.copperKettle ? <GroupParts pos={[-0.6, 1.12, -0.28]} parts={KETTLE_PARTS} /> : null}
            <pointLight {...e.pt(meta.color, lightIntensity, 4.2, [0, 2.08, 0.15])} decay={1.9} />
          </GroupParts>
        )
      })}
      <OctaSwarm
        kind="sphere"
        count={15}
        color="#a5b4fc"
        emissive="#6366f1"
        emissiveIntensity={0.42}
        opacity={0.34}
        roughness={0.88}
        update={(d, idx, t) => {
          const [c, pt] = [Math.floor(idx / 5), idx % 5]
          const cPos = p.layout.cauldrons[TEA_TYPES[c]].pos
          const phase = (t * 0.58 + pt / 5 + c * 0.31) % 1
          d.position.set(
            cPos[0] + Math.sin(t * 2.6 + pt * 1.7 + c) * 0.16,
            1.96 + phase * 1.1,
            cPos[2] + Math.cos(t * 2.2 + pt * 1.3) * 0.13,
          )
          d.scale.setScalar(Math.sin(phase * Math.PI) * 0.095)
          d.rotation.set(t + pt, t * 1.3, 0)
        }}
      />
    </group>
  )
}

const BRAZIER_LEGS = e.ringA(3)
const RETORT_PTS = [
  0, 0, 0.26, 0.04, 0.34, 0.24, 0.22, 0.5, 0.11, 0.72, 0.14, 0.8, 0.07, 0.76, 0, 0.78,
]
const CENSER_PTS = [0, -0.1, 0.24, -0.02, 0.22, 0.16, 0.09, 0.26, 0.04, 0.34, 0, 0.36]
const BRAZIER_PTS = [0, 0.05, 0.28, 0.08, 0.48, 0.26, 0.44, 0.5, 0.38, 0.5, 0.36, 0.44, 0, 0.42]
const LEG_PTS = [0.22, 0.42, 0, 0.36, 0.24, 0, 0.38, 0.06, 0, 0.45, -0.05, 0]
const COIL_PTS = [-0.04, 0, 0, 0.08, 0.18, 0.04, 0.28, 0.14, 0.02, 0.38, -0.02, -0.04]
const ARCH_PTS = [
  -0.34, 0, 0, -0.34, 0.85, 0, -0.18, 1.18, 0, 0, 1.24, 0, 0.18, 1.18, 0, 0.34, 0.85, 0, 0.34, 0, 0,
]
const RIBBON_PTS = [0, 0.12, 0, 0.12, 0.36, 0.05, -0.12, 0.62, -0.05, 0.08, 0.9, 0.04]

const buildWorkstationGeos = () => ({
  brazierGeo: e.pleat(BRAZIER_PTS, 7, 14, [6, 0.07, 0.1, 0.92]),
  brazierLegGeo: e.tube(LEG_PTS, 0.045, 0.025, [7, 5]),
  soulflameGeo: createSculptedFlameGeometry(0.24, 0.68),
  alembicRetortGeo: e.lathe(RETORT_PTS, { curveSteps: 6, radialSegments: 14 }),
  alembicCoilGeo: e.tube(COIL_PTS, 0.026, 0.016, [12, 6]),
  censerArchGeo: e.tube(ARCH_PTS, 0.036, 0.036, [14, 6]),
  censerBodyGeo: e.pleat(CENSER_PTS, 6, 12, [6, 0.08, 0.12, 0.88]),
  smokeRibbonGeo: e.tube(RIBBON_PTS, 0.038, 0.012, [9, 5]),
})

function RitualCounterBlock(
  p: WoodProps & { cnt: MapLayoutDef['counters'][number]; marbleTex: CanvasTexture },
) {
  const [w, , d] = p.cnt.size
  const [hw, hd] = [w * 0.5, d * 0.5]
  const trimMat = e.met('#b45309', 0.85, 0.25)
  const panMat = e.wood(p.woodTex, undefined, { color: '#9e7f76', roughness: 0.64 })
  return (
    <FixedGroup
      pos={p.cnt.pos}
      col={[hw, 0.55, hd]}
      colPos={[0, 0.55, 0]}
      parts={[
        e.box([0, 0.55, 0], [w, 1.1, d], e.wd(p)([0.54, 0.025]), e.cr),
        e.box([0, 1.13, 0], [w + 0.08, 0.06, d + 0.08], e.tex(p.marbleTex, 0.25), {
          receiveShadow: true,
        }),
        e.box([0, 1.09, 0], [w + 0.06, 0.035, d + 0.06], trimMat),
        ...e.s2.map((sz) => e.box([0, 0.55, sz * (hd + 0.015)], [w - 0.16, 0.8, 0.03], panMat)),
        ...e.corners(hw - 0.04, hd - 0.04, (cx, cz) =>
          e.cyl([cx, 0.56, cz], [0.055, 0.062, 1.12, 10], trimMat, true),
        ),
      ]}
    />
  )
}

function RitualWorkstationVessel(p: {
  tea: TeaType
  baseMetalColor: string
  isTargeted: boolean
  geos: ReturnType<typeof buildWorkstationGeos>
  soulflameMat: ShaderMaterial
  stationRef: (el: Group | null) => void
  coreRef: (el: Group | null) => void
}) {
  if (p.tea === 'amber') {
    const legBrass = e.met('#b45309', 0.84, 0.28)
    const basinMat = e.glow('#c2410c', '#ea580c', p.isTargeted ? 1.55 : 1.1)
    return (
      <GroupParts
        gRef={p.stationRef}
        parts={[
          e.g(p.geos.brazierGeo, [0, 1.14, 0], e.met(p.baseMetalColor, 0.78, 0.32), e.cr),
          ...BRAZIER_LEGS.map((a) =>
            e.g(p.geos.brazierLegGeo, [0, 1.14, 0], legBrass, [[0, a, 0], true]),
          ),
          e.cir([0, 1.62, 0], [0.42, 20], basinMat, e.rx90),
        ]}
      >
        <group ref={p.coreRef} position={[0, 1.63, 0]}>
          <mesh geometry={p.geos.soulflameGeo} material={p.soulflameMat} />
        </group>
      </GroupParts>
    )
  }

  if (p.tea === 'moonmint') {
    const retortMat = e.glow('#0f766e', '#14b8a6', p.isTargeted ? 1.45 : 0.98, {
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.86,
    })
    return (
      <GroupParts
        gRef={p.stationRef}
        parts={[
          e.cyl([0, 1.2, 0], [0.34, 0.4, 0.14, 16], e.met(p.baseMetalColor, 0.82, 0.3), true),
          e.sph([0.28, 1.32, 0.02], [0.14, 14, 12], e.glow('#2dd4bf', '#14b8a6', 1.3, 0.18)),
          e.g(p.geos.alembicRetortGeo, [-0.08, 1.24, 0], retortMat, true),
          e.g(p.geos.alembicCoilGeo, [-0.08, 2.04, 0], { ...e.amberBrass, metalness: 0.88 }, true),
        ]}
      />
    )
  }

  const censerMat = e.glow('#881337', '#e11d48', p.isTargeted ? 1.5 : 1.05, {
    roughness: 0.3,
    metalness: 0.42,
  })
  const smokeMat = e.glow('#f472b6', '#e879f9', 0.85, { transparent: true, opacity: 0.55 })
  return (
    <GroupParts
      gRef={p.stationRef}
      parts={[
        e.cyl([0, 1.18, 0], [0.42, 0.48, 0.12, 16], e.met(p.baseMetalColor, 0.74, 0.34), true),
        e.g(p.geos.censerArchGeo, [0, 1.22, 0], e.met('#b45309', 0.85, 0.26), true),
      ]}
    >
      <GroupParts
        gRef={p.coreRef}
        pos={[0, 2.36, 0]}
        parts={[
          e.cyl([0, -0.22, 0], [0.015, 0.015, 0.42, 8], e.goldBrass),
          e.tor([0, -0.56, 0], [0.26, 0.024, 8, 22], e.goldBrass, e.rxp90),
          e.g(p.geos.censerBodyGeo, [0, -0.58, 0], censerMat, true),
          e.g(p.geos.smokeRibbonGeo, [0, -0.52, 0], smokeMat),
        ]}
      />
    </GroupParts>
  )
}
