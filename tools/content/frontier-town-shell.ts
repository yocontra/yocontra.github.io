/** Town ground slab, building shells, and window glazing helpers for Frontier authoring. */

import { join } from 'node:path'
import type { Node } from '@gltf-transform/core'
import { townWindows } from '../../src/experiments/out-west/ffa/sim/building-rules.ts'
import { buildGrid, type TownLayout } from '../../src/experiments/out-west/ffa/sim/layout.ts'
import { buildingDetails } from './frontier-architecture.ts'
import type { FrontierPlan } from './frontier-authoring.ts'
import { dressSiding, readClapboards } from './frontier-clapboards.ts'
import { structuralWalls } from './frontier-collision.ts'
import type { FrontierGeometry, Rgb } from './frontier-geometry.ts'
import { frontierFlatGround } from './frontier-ground.ts'
import { townGround } from './frontier-ground-detail.ts'
import { surround } from './frontier-openings.ts'
import { readPorchPosts } from './frontier-porch-posts.ts'
import { frontierSiding } from './frontier-siding.ts'
import { dressWaterTower } from './frontier-water-tower.ts'
import { weatheredTimber } from './frontier-weathering.ts'

export function flatGround(g: FrontierGeometry, ground: Node, layout: TownLayout): void {
  const soil: Rgb = [0.92, 0.85, 0.7]
  const slab = frontierFlatGround(layout.size)
  const [x0, z0, x1, z1, y0, s] = [
    slab.x,
    slab.z,
    slab.x + slab.w,
    slab.z + slab.d,
    slab.y0,
    layout.size,
  ]
  for (const [ax, az, bx, bz] of [
    [x0, z0, x1, 0],
    [x0, s, x1, z1],
    [x0, 0, 0, s],
    [s, 0, x1, s],
  ] as const) {
    g.quad(
      ground,
      'ground',
      [
        [ax, 0, az],
        [ax, 0, bz],
        [bx, 0, bz],
        [bx, 0, az],
      ],
      { tint: soil },
    )
  }
  const corners = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ] as const
  for (const [index, [ax, az]] of corners.entries()) {
    const [bx, bz] = corners[(index + 1) % 4] ?? corners[0]
    g.quad(
      ground,
      'ground',
      [
        [ax, y0, az],
        [ax, 0, az],
        [bx, 0, bz],
        [bx, y0, bz],
      ],
      { tint: soil },
    )
  }
  g.surface(ground, 'ground', townGround(layout))
}

export async function authorBuildings(
  g: FrontierGeometry,
  plan: FrontierPlan,
  layout: TownLayout,
  sourceDir: string,
): Promise<Map<string, Node>> {
  const groups = new Map(layout.buildings.map((b) => [b.id, g.group(`building-${b.id}`)]))
  const paint = new Map(
    layout.buildings.flatMap((building) => {
      const color = plan.style.buildingPaint[building.id]
      return color && !['bank', 'jail', 'church', 'tower'].includes(building.kind)
        ? [[building.id, color] as const]
        : []
    }),
  )
  const posts = await readPorchPosts(join(sourceDir, 'frontier-porch-posts.glb'))
  const boards = await readClapboards(join(sourceDir, 'frontier-clapboards.glb'))
  await frontierSiding(g, paint)
  for (const b of layout.buildings) {
    const root = groups.get(b.id)
    if (!root) {
      throw new Error(`Missing ${b.id}`)
    }
    if (b.kind === 'water_tower') {
      await dressWaterTower(g, root, b, join(sourceDir, 'frontier-water-tower.glb'))
      continue
    }
    const role = ['bank', 'jail', 'church', 'tower'].includes(b.kind) ? 'stone' : 'wood'
    const tint =
      plan.style.buildingPaint[b.id] ??
      (role === 'stone' ? plan.style.stoneTint : plan.style.woodTint)
    const siding = paint.has(b.id)
    const timber = role === 'wood' && !siding ? weatheredTimber(b, tint) : tint
    const finishRole = siding ? `siding:${b.id}` : role
    for (const wall of structuralWalls({ ...layout, buildings: [b] })) {
      const finish = wall.id.includes(':partition:') ? tint : timber
      const color = siding ? undefined : finish
      g.box(root, finishRole, { ...wall, top: wall.y1, grime: 0.32 }, color)
      dressSiding(g, root, {
        building: b,
        wall,
        layout,
        boards,
        role: finishRole,
        color: color ?? [1, 1, 1],
      })
    }
    buildingDetails(g, root, b, { plan, posts })
  }
  return groups
}

export function authorPanes(g: FrontierGeometry, layout: TownLayout, groups: Map<string, Node>) {
  const panes = buildGrid(layout).glass
  const windows = townWindows(layout)
  for (const pane of panes) {
    const along = (pane.a0 + pane.a1) / 2
    const cy = (pane.y0 + pane.y1) / 2
    const pos: [number, number, number] =
      pane.axis === 0 ? [pane.at, cy, along] : [along, cy, pane.at]
    const root = g.group(`window-glass-${pane.index}`).setTranslation(pos)
    const w = (pane.a1 - pane.a0) / 2
    const h = (pane.y1 - pane.y0) / 2
    g.quad(
      root,
      'glass',
      pane.axis === 0
        ? [
            [0, -h, -w],
            [0, -h, w],
            [0, h, w],
            [0, h, -w],
          ]
        : [
            [-w, -h, 0],
            [w, -h, 0],
            [w, h, 0],
            [-w, h, 0],
          ],
      {
        uvs: [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
      },
    )
    const window = windows[pane.index]
    const frame = window && groups.get(window.b.id)
    if (!(window && frame)) {
      throw new Error(`Missing building for window ${pane.index}`)
    }
    surround(g, frame, window.b, {
      side: window.w.side,
      at: window.w.at,
      width: window.w.width,
      y0: window.w.sill,
      y1: window.w.top,
    })
  }
  return panes
}
