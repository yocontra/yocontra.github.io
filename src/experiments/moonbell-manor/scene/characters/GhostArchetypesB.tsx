import { DoubleSide } from 'three'
import type { MatStdProps, Vec3 } from '../../../shared/scene/meshParts.tsx'
import type { GhostArchetypeId } from '../../types.ts'
import { env as e, type PartSpec, type Phys } from '../environment/envMaterials.tsx'
import type { GhostArchetypeAssets } from './ghostAssets.ts'

export interface GhostGroupNode {
  ref?: 'A' | 'B'
  pos?: Vec3
  rot?: Vec3
  parts?: readonly PartSpec[]
  kids?: readonly GhostGroupNode[]
}

export interface GhostVisualDef {
  tail: readonly [string, string, number, number?, number?]
  bodyGeo: GhostArchetypeAssets['phantomCoat']
  bodyMat: Phys
  ds?: boolean
  armMat?: Phys
  handMat?: MatStdProps
  hr?: number
  parts?: readonly PartSpec[]
  armNodes?: readonly GhostGroupNode[]
  kids?: readonly GhostGroupNode[]
}

export const gn = (
  parts: readonly PartSpec[],
  o: Omit<GhostGroupNode, 'parts'> = {},
): GhostGroupNode => ({ ...o, parts })

const COPPER_TRIM = e.std('#c88d36', 0.86, 0.24)
const COPPER_GRILLE = { ...COPPER_TRIM, metalness: 0.85, roughness: 0.25 }
const port = (emissiveIntensity: number): Phys => ({
  color: '#0f766e',
  emissive: '#14b8a6',
  emissiveIntensity,
  roughness: 0.14,
  clearcoat: 0.8,
})
const HELMET_PHYS: Phys = { ...e.std('#a66f32', 0.82, 0.28), clearcoat: 0.32 }
const HELMET_BOLTS = e
  .ringA(6)
  .map((a) => e.oct([Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28], 0.024, e.gold))
const SAILOR_FACEPLATE: readonly PartSpec[] = [
  e.cir(undefined, [0.145, 14], port(1.08), [0, Math.PI, 0]),
  e.tor([0, 0, -0.006], [0.15, 0.025, 5, 14], COPPER_TRIM),
  e.cyl([0, 0, -0.026], [0.012, 0.012, 0.28, 6], COPPER_GRILLE),
  e.cyl([0, 0, -0.026], [0.012, 0.012, 0.28, 6], COPPER_GRILLE, e.rz90),
  ...e.symX(0.052, e.oct([0, 0.015, -0.014], 0.028, e.glow('#ccfbf1', '#2dd4bf', 1.75))),
]
const HELMET_PORTS = ([-0.282, 0.282] as const).flatMap((sx): PartSpec[] => {
  const [ry, rx] = [sx < 0 ? -Math.PI / 2 : Math.PI / 2, sx + (sx < 0 ? -0.006 : 0.006)]
  return [
    e.cir([sx, 0.27, 0], [0.092, 12], port(0.9), [0, ry, 0]),
    e.tor([rx, 0.27, 0], [0.095, 0.02, 5, 12], COPPER_TRIM, [0, ry, 0]),
  ]
})
const BOOKWORM_HEAD: readonly PartSpec[] = [
  e.sph([0, 1.24, -0.02], [0.21, 12, 9], { color: '#0b0618', roughness: 0.95, metalness: 0 }),
  e.box([0, 1.24, -0.236], [0.052, 0.014, 0.014], e.gold),
  ...e.symX(0.092, e.tor([0, 1.24, -0.236], [0.066, 0.012, 5, 12], e.gold)),
  ...e.symX(0.092, e.oct([0, 1.24, -0.212], 0.034, e.glow('#e9d5ff', '#a855f7', 1.85))),
]
const M_STACK = e.std('#deb04c', 0.88, 0.2, 1.35)
const M_GOLD35 = e.std('#deb04c', 0.86, 0.22, 1.35)
const AUTO_HAT: readonly PartSpec[] = [
  e.cyl(undefined, [0.29, 0.3, 0.032, 14], e.std('#3c2618', 0.72, 0.34, 1.2)),
  e.cyl([0, 0.1, 0], [0.17, 0.19, 0.18, 12], e.std('#4d2f1c', 0.74, 0.32, 1.2)),
  e.cyl([0.11, 0.2, 0.02], [0.032, 0.038, 0.16, 8], M_STACK),
]
const AUTO_HEAD_PARTS: readonly PartSpec[] = [
  e.cyl(
    undefined,
    [0.205, 0.22, 0.34, 18],
    { ...e.std('#9a6428', 0.82, 0.28, 1.35), clearcoat: 0.3 },
    true,
  ),
  e.sph(
    [0, 0.17, 0],
    [0.205, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2],
    e.std('#b87630', 0.84, 0.26, 1.35),
    true,
  ),
  e.box([0, 0.01, -0.205], [0.28, 0.12, 0.05], e.std('#21140c', 0.7, 0.32, 1)),
  ...e.symX(
    0.075,
    e.sph([0, 0.01, -0.236], [0.04, 10, 8], e.glow('#fef9c3', '#fbbf24', 1.75, 0.18)),
  ),
  ...e.symX(0.23, e.cyl([0, 0.02, 0], [0.055, 0.045, 0.08, 8], e.gold, e.rz90)),
]
const AUTO_CORE: readonly PartSpec[] = [
  ...e.symX(0.34, e.sph([0, 0.96, 0], [0.095, 10, 8], M_GOLD35)),
  ...e.symX(0.36, e.sph([0, 0.72, -0.34], [0.062, 8, 6], e.gold)),
  e.tor([0, 0.8, -0.375], [0.12, 0.024, 6, 14], M_GOLD35),
  e.cyl([0, 0.8, -0.39], [0.012, 0.012, 0.22, 6], e.std('#4a2c16', 0.82, 0.3, 1)),
  e.cir([0, 0.8, -0.375], [0.11, 14], e.glow('#fef08a', '#f59e0b', 1.45, 0.24), [0, Math.PI, 0]),
  e.tor([0, 1.13, 0], [0.24, 0.04, 6, 14], e.met('#b86b2a', 0.84, 0.26), e.rxp90),
]
const BUD_STD = e.glow('#a7f3d0', '#34d399', 1.25, 0.28)
const FERN_STD = { ...e.glow('#10b981', '#059669', 0.28, 0.62), side: DoubleSide }
const ORB_PARTS: readonly PartSpec[] = [
  e.sph(undefined, [0.13, 12, 10], e.glass('#a7f3d0', 0.34, { roughness: 0.1, metalness: 0 })),
  e.oct(undefined, 0.065, e.glow('#6ee7b7', '#10b981', 1.45, 0.25)),
  e.tor(undefined, [0.132, 0.015, 5, 14], e.gold, e.rxp90),
]
const PETAL_PARTS = e
  .ringA(4)
  .map((a, pi) =>
    e.oct(
      [Math.cos(a) * 0.56, Math.sin(pi * 1.8) * 0.16, Math.sin(a) * 0.56],
      0.048,
      e.glow(pi % 2 === 0 ? '#6ee7b7' : '#fef08a', pi % 2 === 0 ? '#10b981' : '#f59e0b', 1.2, 0.28),
      [0.4, a, 0.3],
    ),
  )
const BONNET_BASE = e.velvet('#ffffff', 0.66, '#a7f3d0', { sheenRoughness: 0.6, side: DoubleSide })
const NOTES = e
  .ringA(3)
  .map((a, ni) => [Math.cos(a) * 0.48, Math.sin(ni * 2) * 0.08, Math.sin(a) * 0.48] as const)
const NOTE_GOLD = e.glow('#fde047', '#f59e0b', 1.35, 0.24)
const NOTE_PARTS: readonly PartSpec[] = [
  e.oct(NOTES[0], 0.052, NOTE_GOLD),
  e.oct(NOTES[2], 0.052, NOTE_GOLD),
  e.oct(NOTES[1], 0.052, e.glow('#93c5fd', '#3b82f6', 1.35, 0.24)),
]
const CHEF_VEL = e.velvet('#881337', 0.62, '#fda4af', 0.52)
const VIOLIN_PHYS: Phys = {
  ...e.std('#8c3b1e', 0.08, 0.28, 1),
  clearcoat: 0.75,
  clearcoatRoughness: 0.18,
}
const CLOCHE_PHYS: Phys = {
  ...e.std('#d8e0ea', 0.88, 0.18, 1.4),
  clearcoat: 0.45,
  side: DoubleSide,
}
const VIOLIN_PARTS: readonly PartSpec[] = [
  e.cyl([0, 0.32, 0], [0.022, 0.028, 0.28, 8], { color: '#2a1610', roughness: 0.46 }),
  e.box([0, 0.06, -0.036], [0.026, 0.46, 0.012], { ...e.gold, metalness: 0.84 }),
]
const BOW_PARTS: readonly PartSpec[] = [
  e.cyl(undefined, [0.01, 0.012, 0.68, 6], { color: '#4a2216', roughness: 0.42 }, e.rz90),
  e.cyl([0, -0.016, 0], [0.005, 0.005, 0.62, 5], e.glow('#fef9c3', '#fde047', 0.65, 0.35), e.rz90),
]
const PLATTER_PARTS: readonly PartSpec[] = [
  e.cyl(undefined, [0.26, 0.22, 0.032, 16], e.silver),
  e.cyl([0, 0.09, 0], [0.125, 0.11, 0.14, 12], e.glow('#fbbf24', '#f59e0b', 0.85, 0.45)),
]
const CLOCHE_PARTS: readonly PartSpec[] = [
  e.sph(undefined, [0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2], CLOCHE_PHYS, true),
  e.sph([0, 0.25, 0], [0.042, 8, 8], {
    ...e.gold,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.35,
  }),
]
const COLLAR_MAT = e.velvet('#59122b', 0.64, '#fda4af', { side: DoubleSide })
const WIG_MAT: Phys = { ...e.velvet('#d8dee9', 0.46, '#ffffff', 0.45), sheenRoughness: 0.52 }
const TOQUE_MAT = { ...e.velvet('#efe8dc', 0.72, '#ffffff', 0.42), sheenRoughness: 0.7 }
const CROWN_BASE: MatStdProps = e.glow('#deb04c', '#b45309', 0.42, {
  metalness: 0.88,
  roughness: 0.2,
  envMapIntensity: 1.35,
})
const wingMat = (
  c: string,
  em: string,
  ei: number,
  [r, op]: readonly [number, number],
): MatStdProps =>
  e.glow(c, em, ei, { roughness: r, transparent: true, opacity: op, depthWrite: false })
const WING_OUTER = wingMat('#e0a63b', '#b45309', 0.55, [0.32, 0.82])
const WING_INNER = wingMat('#7c3aed', '#6d28d9', 0.5, [0.34, 0.72])
const CROWN_SPIRE = { ...CROWN_BASE, color: '#e6b04c', emissiveIntensity: 0.48 }
const CROWN_GEM = e.glow('#fef08a', '#fde047', 1.45)
const CROWN_PARTS: readonly PartSpec[] = [
  e.tor([0, 1.56, 0], [0.175, 0.026, 6, 16], CROWN_BASE, e.rxp90),
  ...e.ringA(5, -Math.PI / 2).flatMap((a, ci) => {
    const h = ci === 0 ? 0.19 : 0.14
    const [x, z] = [Math.cos(a) * 0.17, Math.sin(a) * 0.17]
    return [
      e.con([x, 1.58 + h * 0.5, z], [0.036, h, 5], CROWN_SPIRE),
      e.sph([x, 1.598 + h, z], [0.022, 6, 6], CROWN_GEM),
    ]
  }),
]
const VIP_ORB_MAT = e.glow('#2dd4bf', '#14b8a6', 1.05, 0.24)
const VIP_ORBS = e
  .ringA(3)
  .map((a) => e.sph([Math.cos(a) * 0.64, 0.04, Math.sin(a) * 0.64], [0.055, 8, 6], VIP_ORB_MAT))
const VIP_HALO_MAT = e.glow('#f5b841', '#d97706', 1.1, {
  metalness: 0.86,
  roughness: 0.2,
  envMapIntensity: 1.35,
})
const KELP_STD = { color: '#0d6e68', roughness: 0.72, metalness: 0.02 }
const ANC_STD = e.glow('#477378', '#0f766e', 0.42, {
  roughness: 0.3,
  metalness: 0.78,
  envMapIntensity: 1.25,
})
const ANC_RING = e.std('#c88d36', 0.84, 0.24, 1.25)
const TOME_COVER = { color: '#4c1d95', roughness: 0.55, metalness: 0.06 }
const VIP_RING_MAT = { ...e.gold, envMapIntensity: 1.35 }
const FS = [0.58, 0.56, 0.58] as const

export const GHOST_BUILDERS_B: Partial<
  Record<GhostArchetypeId, (g: GhostArchetypeAssets) => GhostVisualDef>
> = {
  sailor: (g) => ({
    tail: ['#114d52', '#0d9488', 0.76],
    bodyGeo: g.diverCoat,
    bodyMat: e.sheen(g.sailorTex, '#5eead4', { roughness: 0.58, metalness: 0.05, sheen: 0.48 }),
    hr: 0.064,
    handMat: e.glow('#5eead4', '#0d9488', 0.42, 0.38),
    parts: [e.g(g.kelpL, undefined, KELP_STD), e.g(g.kelpR, undefined, KELP_STD)],
    kids: [
      gn([e.g(g.diverHelmet, undefined, HELMET_PHYS, true), ...HELMET_BOLTS, ...HELMET_PORTS], {
        pos: [0, 1.06, 0],
        kids: [gn(SAILOR_FACEPLATE, { pos: [0, 0.27, -0.286] })],
      }),
      gn(
        [
          e.g(g.anchor, undefined, ANC_STD, true),
          e.tor([0, 0.42, 0], [0.075, 0.02, 5, 12], ANC_RING),
        ],
        {
          ref: 'A',
          pos: [0.42, 0.96, 0.36],
          rot: [0.1, -0.35, -0.25],
        },
      ),
    ],
  }),
  bookworm: (g) => {
    const scholarMat = e.sheen(g.scholarTex, '#c4b5fd')
    const cowlMat: Phys = { ...scholarMat, sheen: 0.55 }
    const pageMat = e.texGlow(g.spellPageTex, '#7c3aed', 0.22, 0.68)
    return {
      tail: ['#341a61', '#7c3aed', 0.74],
      bodyGeo: g.scholarCloak,
      bodyMat: scholarMat,
      hr: 0.056,
      handMat: e.glow('#c4b5fd', '#7c3aed', 0.42, 0.4),
      parts: [
        e.g(g.scholarCowl, undefined, { ...cowlMat, side: DoubleSide }, true),
        e.g(g.scholarHoodTip, undefined, cowlMat, true),
        ...BOOKWORM_HEAD,
      ],
      kids: [
        gn(
          [
            e.box([0, -0.035, 0], [0.72, 0.035, 0.42], TOME_COVER, true),
            e.g(g.openBook, [0, 0.01, 0], pageMat, true),
          ],
          { ref: 'A', pos: [0, 0.72, -0.58], rot: [0.42, 0, 0] },
        ),
      ],
    }
  },
  automaton: (g) => {
    const armMat = { map: g.automatonTex, metalness: 0.8, roughness: 0.28, envMapIntensity: 1.3 }
    const smGearMat = e.std('#c27a34', 0.86, 0.24, 1.35)
    return {
      tail: ['#78350f', '#f59e0b', 0.72, 0.65, 0.35],
      bodyGeo: g.automatonTorso,
      ds: false,
      bodyMat: { ...armMat, clearcoat: 0.28, envMapIntensity: 1.35 },
      armMat,
      parts: AUTO_CORE,
      kids: [
        gn(AUTO_HEAD_PARTS, {
          pos: [0, 1.36, 0],
          kids: [gn(AUTO_HAT, { pos: [0, 0.28, 0], rot: [0.06, 0, -0.1] })],
        }),
        gn(
          [
            e.g(g.gearWheel, [-0.08, 0.05, 0], M_STACK, true),
            e.g(g.smallGear, [0.2, -0.1, 0.02], smGearMat, true),
          ],
          { ref: 'A', pos: [0, 0.88, 0.4] },
        ),
      ],
    }
  },
  botanist: (g) => {
    const bodyMat = e.sheen(g.botanistTex, '#6ee7b7', {
      emissive: '#065f46',
      emissiveIntensity: 0.14,
      sheen: 0.64,
    })
    const bonnetMat: Phys = { ...BONNET_BASE, map: g.botanistTex, color: undefined }
    const faceMat = e.texGlow(g.botanistFace, '#34d399', 0.18, 0.46)
    return {
      tail: ['#0f4f42', '#10b981', 0.74, 0.34, 0.48],
      bodyGeo: g.mourningGown,
      bodyMat,
      armMat: { ...bodyMat, sheen: 0.62, metalness: undefined },
      armNodes: [gn(ORB_PARTS, { pos: [0.36, 0.78, -0.4] })],
      parts: [e.sph([0, 1.32, -0.01], [0.215, 14, 10], faceMat, [e.ry90, true])],
      kids: [
        gn(
          [
            e.g(g.floralBonnet, undefined, bonnetMat, true),
            ...[-0.6, 0.15, 0.85].map((a) =>
              e.g(g.fernFrond, [0.16, 0.09, -0.14], FERN_STD, [[0.35, a, -0.45], false, FS]),
            ),
            e.oct([-0.22, 0.11, -0.22], 0.055, BUD_STD),
            e.oct([0.24, 0.11, -0.22], 0.055, BUD_STD),
            e.oct([0.04, 0.11, -0.22], 0.055, e.glow('#fef08a', '#f59e0b', 1.25, 0.28)),
          ],
          { pos: [0, 1.47, 0.01], rot: [-0.08, 0, 0.04] },
        ),
        gn(PETAL_PARTS, { ref: 'A', pos: [0, 1.0, 0] }),
      ],
    }
  },
  musician: (g) => ({
    tail: ['#1e2257', '#3b82f6', 0.76, 0.34, 0.48],
    bodyGeo: g.phantomCoat,
    bodyMat: e.sheen(g.musicianTex, '#93c5fd', { roughness: 0.58, metalness: 0.06, sheen: 0.62 }),
    parts: [
      e.g(g.operaCollar, [0, 0, 0.04], COLLAR_MAT, true),
      e.sph([0, 1.32, 0], [0.215, 14, 10], e.texGlow(g.musicianFace, '#93c5fd', 0.18, 0.42), [
        e.ry90,
        true,
      ]),
      e.sph([0, 1.46, 0.04], [0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56], WIG_MAT, [
        [-0.2, 0, 0],
        true,
      ]),
    ],
    armNodes: [
      gn([e.g(g.violinBody, undefined, VIOLIN_PHYS, true), ...VIOLIN_PARTS], {
        pos: [-0.22, 0.88, -0.44],
        rot: [0.45, 0.35, -0.55],
      }),
      gn(BOW_PARTS, { ref: 'A', pos: [0.06, 0.92, -0.52], rot: [0.2, 0.1, -0.35] }),
    ],
    kids: [gn(NOTE_PARTS, { ref: 'B', pos: [0, 1.48, 0] })],
  }),
  chef: (g) => {
    const bodyMat = e.sheen(g.chefTex, '#fef3c7', {
      roughness: 0.72,
      metalness: 0.02,
      sheen: 0.45,
      sheenRoughness: 0.68,
    })
    const faceMat = { map: g.chefFace, roughness: 0.56, metalness: 0 }
    return {
      tail: ['#78350f', '#d97706', 0.72, 0.32],
      bodyGeo: g.chefCoat,
      bodyMat,
      armMat: { ...bodyMat, metalness: undefined },
      handMat: { color: '#e5c8b2', roughness: 0.58 },
      parts: [
        e.tor([0, 1.09, -0.02], [0.23, 0.045, 6, 14], CHEF_VEL, e.rxp90),
        e.con([0, 0.99, -0.32], [0.095, 0.18, 6], CHEF_VEL, [0.35, 0, 0]),
        e.sph([0, 1.32, 0], [0.23, 14, 10], faceMat, [e.ry90, true]),
        e.g(g.mustache, [0, 1.305, 0.005], { color: '#f5efe6', roughness: 0.58, metalness: 0 }),
      ],
      armNodes: [
        gn(PLATTER_PARTS, {
          pos: [0, 0.66, -0.56],
          kids: [gn(CLOCHE_PARTS, { ref: 'A', pos: [0, 0.1, 0] })],
        }),
      ],
      kids: [
        gn(
          [
            e.g(g.chefToque, undefined, TOQUE_MAT, true),
            e.tor(
              [0, 0.06, 0],
              [0.222, 0.024, 5, 14],
              { color: '#881337', roughness: 0.62 },
              e.rxp90,
            ),
          ],
          { pos: [0, 1.5, 0.01], rot: [-0.06, 0, 0.05] },
        ),
      ],
    }
  },
  vip: (g) => ({
    tail: ['#3d2754', '#b45309', 0.78, 0.38, 0.45],
    bodyGeo: g.phantomCoat,
    bodyMat: e.sheen(g.vipTex, '#fbbf24', { roughness: 0.46, metalness: 0.16, sheen: 0.68 }),
    parts: [
      e.tor([0, 1.12, 0], [0.25, 0.048, 5, 14], VIP_RING_MAT, e.rxp90),
      e.sph(
        [0, 1.36, 0],
        [0.225, 14, 10],
        { ...e.texGlow(g.eclipseFace, '#f59e0b', 0.32, 0.32), clearcoat: 0.55 },
        [e.ry90, true],
      ),
      e.tor([0, 1.38, 0.14], [0.34, 0.026, 5, 16], VIP_HALO_MAT),
      ...CROWN_PARTS,
    ],
    kids: [
      {
        ref: 'A',
        pos: [0, 0.96, 0.26],
        kids: e.s2.map((s) =>
          gn(
            [
              e.g(g.spiritWing, undefined, WING_OUTER, { scale: [s, 1, 1] }),
              e.g(g.spiritWing, [-s * 0.04, -0.14, 0.04], WING_INNER, {
                scale: [s * 0.78, 0.78, 0.9],
              }),
            ],
            { pos: [s * 0.08, 0, 0] },
          ),
        ),
      },
      gn(VIP_ORBS, { ref: 'B', pos: [0, 0.72, 0] }),
    ],
  }),
}
