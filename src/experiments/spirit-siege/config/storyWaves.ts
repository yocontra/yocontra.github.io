import type { GhostType, MapTier, WaveDef } from '../types.ts'

const TIER_SCALE: Record<MapTier, number> = {
  beginner: 1.0,
  intermediate: 1.07,
  advanced: 1.14,
  expert: 1.22,
}

/** Escalating 20-Round Story Campaign across all 4 Estate Tiers. */
export function makeStoryWaves(tier: MapTier, pathCount: number): WaveDef[] {
  const m = TIER_SCALE[tier]
  const [isAdv, isBeg, isExp] = [
    tier === 'advanced' || tier === 'expert',
    tier === 'beginner',
    tier === 'expert',
  ]
  const nonBeg = !isBeg
  const c = (n: number) => Math.max(1, Math.round(n * m))
  const iv = (b: number) => Math.max(0.24, Number((b / Math.sqrt(m)).toFixed(2)))
  const bossP = pathCount >= 2 ? 1 : 0
  const acAdv = isAdv ? 'ac' : 'a'
  const rawBeg = isBeg ? '1' : '0'
  const spec = `
28 | lantern,7,.92,0 ; fast,4,.76,1
32 | lantern,9,.76,0 ; fast,7,.62,1
36 | lantern,9,.7,0 ; iron,5,.95,1 ; fast,6,.56,0
40 | sneaky,7,.72,0 ; fast,9,.5,1 ; lantern,7,.64,2
48 | ember,6,.76,0 ; frost,6,.76,1 ; heavy,3,1.15,0
50 | regen,7,.7,0 ; iron,6,.74,1,a ; fast,12,.42,2 ; heavy,2,1.05,0
54 | split,7,.72,0 ; sneaky,8,.54,1,c ; fast,12,.38,2,${isAdv ? 'c' : '-'} ; ember,6,.62,0
58 | heavy,4,.95,0,a ; ember,8,.58,1,${nonBeg ? 'a' : '-'} ; frost,8,.58,2,c ; iron,7,.64,0,a ; regen,6,.68,1
62 | heavy,6,.88,0,a ; split,8,.64,1,a ; regen,7,.6,2,${nonBeg ? 'ac' : 'a'} ; sneaky,9,.46,0
76 | ship,${isExp ? 2 : 1},2.6,0,${isAdv ? 'a' : '-'},1 ; heavy,5,.86,1,a ; ember,7,.56,2,a ; fast,12,.36,0,c
74 | fast,14,.34,0,c ; sneaky,11,.44,1,a ; iron,8,.6,2,${nonBeg ? 'ac' : 'c'} ; frost,8,.54,0,a
80 | porcelain,6,1.02,0,${nonBeg ? 'a' : '-'} ; regen,8,.56,1,a ; ember,8,.54,2,a ; heavy,5,.84,0,a
86 | ship,${isBeg ? 1 : 2},2.7,0,a,1 ; porcelain,7,.92,1,a ; frost,9,.48,2,ac ; split,8,.56,0,a
92 | ship,2,2.5,0,a,1 ; porcelain,6,.88,1,a ; regen,9,.5,2,ac ; heavy,6,.76,0,a
112 | boss,1,2.8,${bossP},${isAdv ? 'a' : '-'},1 ; ship,2,2.6,0,a,1 ; porcelain,7,.82,2,a ; sneaky,10,.42,0,a
102 | wraith_knight,${isBeg ? 3 : 4},1.18,0,a,${rawBeg} ; sneaky,12,.38,1,a ; split,9,.54,2,ac ; ember,9,.48,0,a
108 | ship,2,2.3,0,a,1 ; porcelain,9,.74,1,a ; regen,10,.46,2,ac ; iron,9,.5,3,ac
118 | ship,${isBeg ? 2 : 3},2.2,0,a,1 ; wraith_knight,${isBeg ? 4 : 5},.96,1,a,${rawBeg} ; porcelain,8,.72,2,${acAdv} ; heavy,8,.68,0,ac
132 | dreadnought,1,3.2,0,${nonBeg ? 'a' : '-'},1 ; ship,2,2.3,1,a,1 ; wraith_knight,${isBeg ? 4 : 6},.92,2,a,${rawBeg} ; regen,10,.45,0,ac
175 | dreadnought,${isExp ? 2 : 1},3,0,a,1 ; boss,${isExp ? 2 : 1},2.8,${bossP},a,1 ; ship,2,2.2,2,a,1 ; wraith_knight,${isBeg ? 5 : 6},.85,3,a,${rawBeg} ; porcelain,9,.7,0,${acAdv} ; iron,9,.48,1,ac`
  return spec
    .trim()
    .split('\n')
    .map((line) => {
      const [bonusStr = '0', groupsStr = ''] = line.split('|').map((s) => s.trim())
      return {
        clearBonus: Number(bonusStr),
        groups: groupsStr.split(';').map((gStr) => {
          const [type = 'lantern', cnt = '1', intv = '1', pIdx = '0', flags, raw] = gStr
            .trim()
            .split(',')
          const isRaw = raw === '1'
          return {
            type: type as GhostType,
            count: isRaw ? Number(cnt) : c(Number(cnt)),
            interval: isRaw ? Number(intv) : iv(Number(intv)),
            pathIndex: Number(pIdx) % pathCount,
            ...(flags === 'a' || flags === 'ac' ? { armored: true } : {}),
            ...(flags === 'c' || flags === 'ac' ? { cloaked: true } : {}),
          }
        }),
      }
    })
}
