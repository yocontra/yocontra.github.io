import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'
import type { HouseMapDef, MapTileLayout } from '../../types.ts'
import { type GlbInstance, GlbModel, InstancedGlb } from '../assets/glbModels.ts'

export function WaterEdgeStorytelling({
  mapDef,
  tileLayout,
}: {
  mapDef: HouseMapDef
  tileLayout: MapTileLayout
}) {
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
      if (mapDef.biome !== 'winter' && rng() > 0.34) {
        lilyList.push({
          x: wt.x + (rng() - 0.5) * 1.0,
          z: wt.z + (rng() - 0.5) * 1.0,
          s: 0.85 + rng() * 0.56,
          rotY: rng() * Math.PI * 2,
          hasFlower: rng() > 0.45,
          phase: rng() * Math.PI * 2,
        })
      }
      if (rng() > 0.44) {
        reedList.push({
          x: wt.x + (rng() > 0.5 ? 1 : -1) * 0.88,
          z: wt.z + (rng() - 0.5) * 1.1,
          h: 0.72 + rng() * 0.48,
          lean: (rng() - 0.5) * 0.14,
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
      grp.position.y = 0.072 + Math.sin(t * 2.0 + l.phase) * 0.012
      grp.rotation.y = l.rotY + Math.sin(t * 0.8 + l.phase) * 0.1
    }
  })

  const reedInstances = useMemo<readonly GlbInstance[]>(
    () =>
      reeds.map((rd, i) => ({
        pos: [rd.x, 0, rd.z],
        rot: [rd.lean, i * 0.8, rd.lean * 0.6],
        scale: rd.h,
      })),
    [reeds],
  )

  if (lilies.length === 0 && reeds.length === 0) {
    return null
  }
  return (
    <group>
      {lilies.map((l, i) => (
        <group
          key={`ly-${l.x.toFixed(2)}-${l.z.toFixed(2)}`}
          ref={(el) => {
            lilyRefs.current[i] = el
          }}
          position={[l.x, 0.072, l.z]}
          scale={l.s}
        >
          <GlbModel
            stem={l.hasFlower ? 'lily-flower' : 'lily-pad'}
            castShadow={false}
            receiveShadow
            disableRaycast
          />
        </group>
      ))}
      <InstancedGlb stem="pond-reed" instances={reedInstances} castShadow={false} receiveShadow />
    </group>
  )
}
