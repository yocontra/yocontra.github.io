import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { DoubleSide } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'
import { P } from '../partBuilders.tsx'

export function WaterEdgeStorytelling({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
}) {
  const assets = getSharedModelAssets()
  const lilyRefs = useRef<(Group | null)[]>([])

  const { lilies, reeds } = useMemo(() => {
    if (!mapDef.waterRects || mapDef.waterRects.length === 0) {
      return { lilies: [], reeds: [] }
    }
    const rng = mulberry32(mapDef.seed * 53 + 7)
    const bridgeSet = new Set(
      tileLayout.bridges.map((b) => `${Math.round(b.x)}_${Math.round(b.z)}`),
    )
    const lilyList: {
      x: number
      z: number
      s: number
      rotY: number
      hasFlower: boolean
      phase: number
    }[] = []
    const reedList: { x: number; z: number; h: number; lean: number }[] = []
    for (const wt of tileLayout.waterTiles) {
      if (
        bridgeSet.has(`${Math.round(wt.x)}_${Math.round(wt.z)}`) ||
        tileLayout.bridges.some((b) => Math.hypot(b.x - wt.x, b.z - wt.z) < 2.2)
      ) {
        continue
      }
      if (mapDef.biome !== 'winter' && rng() > 0.36) {
        lilyList.push({
          x: wt.x + (rng() - 0.5) * 1.0,
          z: wt.z + (rng() - 0.5) * 1.0,
          s: 0.78 + rng() * 0.52,
          rotY: rng() * Math.PI * 2,
          hasFlower: rng() > 0.45,
          phase: rng() * Math.PI * 2,
        })
      }
      if (rng() > 0.48) {
        reedList.push({
          x: wt.x + (rng() > 0.5 ? 1 : -1) * 0.88,
          z: wt.z + (rng() - 0.5) * 1.1,
          h: 0.65 + rng() * 0.48,
          lean: (rng() - 0.5) * 0.16,
        })
      }
    }
    return { lilies: lilyList, reeds: reedList }
  }, [mapDef.seed, mapDef.biome, mapDef.waterRects, tileLayout.waterTiles, tileLayout.bridges])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < lilies.length; i++) {
      const grp = lilyRefs.current[i]
      if (!grp) {
        continue
      }
      const l = lilies[i]
      grp.position.y = 0.068 + Math.sin(t * 2.0 + l.phase) * 0.012
      grp.rotation.y = l.rotY + Math.sin(t * 0.8 + l.phase) * 0.1
    }
  })

  if (lilies.length === 0 && reeds.length === 0) {
    return null
  }
  const m = {
    pad: {
      map: assets.foliageBladeTex,
      color: '#267d54',
      roughness: 0.78,
      metalness: 0,
      side: DoubleSide,
    },
    flw: {
      map: assets.foliageBladeTex,
      color: '#fbcfe8',
      emissive: '#f472b6',
      emissiveIntensity: 0.4,
      roughness: 0.55,
    },
    stk: { map: assets.foliageBladeTex, color: '#34724a', roughness: 0.88, metalness: 0 },
  }
  return (
    <group>
      {lilies.map((l, i) => (
        <group
          key={`ly-${l.x.toFixed(2)}-${l.z.toFixed(2)}`}
          ref={(el) => {
            lilyRefs.current[i] = el
          }}
          position={[l.x, 0.068, l.z]}
          scale={l.s}
        >
          {P.m(m)`
            g ${assets.lilyPadGeom} | - | pad
            ${l.hasFlower && P.t`g ${assets.flowerBloomGeom} | 0,0.02,0 | flw | - | - | 1.1`}
          `}
        </group>
      ))}
      {reeds.map((rd, i) => (
        <group
          key={`rd-${rd.x.toFixed(2)}-${rd.z.toFixed(2)}`}
          position={[rd.x, 0, rd.z]}
          rotation={[rd.lean, i * 0.8, rd.lean * 0.6]}
        >
          {P.m(m)`
            c 0.022,0.034,${rd.h},8 | 0,${rd.h * 0.5},0 | stk
            p 0.045,0.14,6,10 | 0,${rd.h * 0.88},0 | velvet:c=#784b2c,r=.9,m=0
          `}
        </group>
      ))}
    </group>
  )
}
