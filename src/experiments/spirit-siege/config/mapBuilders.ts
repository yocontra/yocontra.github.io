import type {
  HouseMapDef,
  MapBiome,
  MapLandmarkKind,
  MapTier,
  OverpassDef,
  WaterRect,
} from '../types.ts'
import { makeStoryWaves } from './storyWaves.ts'

const RE_PTS = /[\s,]+/u
const RE_WS = /\s+/u

export function parsePts(s: string): [number, number][] {
  const nums = s.trim().split(RE_PTS).map(Number)
  const out: [number, number][] = []
  for (let i = 0; i < nums.length; i += 2) {
    out.push([nums[i] ?? 0, nums[i + 1] ?? 0])
  }
  return out
}

const parseLandmarks = (s: string): HouseMapDef['landmarks'] =>
  s
    .trim()
    .split(RE_WS)
    .map((tok) => {
      const [xy = '', kind = 'tree'] = tok.split(':')
      const [col = 0, row = 0] = xy.split(',').map(Number)
      return { col, row, kind: kind as MapLandmarkKind }
    })

const parseWater = (s?: string): WaterRect[] | undefined =>
  s
    ? s
        .trim()
        .split(RE_WS)
        .map((tok) => {
          const [c1 = 0, r1 = 0, c2 = 0, r2 = 0] = tok.split(',').map(Number)
          return { c1, r1, c2, r2 }
        })
    : undefined

const parseOverpasses = (s?: string): OverpassDef[] | undefined =>
  s
    ? s
        .trim()
        .split(RE_WS)
        .map((tok) => {
          const [pos = '', axis = 'ns', seg = ''] = tok.split(':')
          const [x = 0, z = 0] = pos.split(',').map(Number)
          const [upperPathIndex = 0, upperSegmentIndex = 0] = seg.split(',').map(Number)
          return {
            x,
            z,
            axis: axis as 'ns' | 'ew',
            height: 2.15,
            upperPathIndex,
            upperSegmentIndex,
          }
        })
    : undefined

const ROT_PI: Record<string, number> = { '0': 0, '-h': -Math.PI / 2, h: Math.PI / 2, pi: Math.PI }

/** Parses `===`-separated map blocks: header | paths | landmarks | subtitle | tacticalNote. */
export function buildMapsFromText(tier: MapTier, spec: string): HouseMapDef[] {
  return spec
    .trim()
    .split('\n===\n')
    .map((block) => {
      const [hdr = '', pathStr = '', lmStr = '', subtitle = '', tacticalNote = ''] = block
        .trim()
        .split('\n')
        .map((l) => l.trim())
      const [
        lvl = '1',
        name = '',
        biome = 'courtyard',
        seed = '1',
        hPos = '0,0,0',
        hRot = '0',
        style = 'manor',
        wp = '1',
        waterStr,
        ovStr,
      ] = hdr.split('|').map((s) => s.trim())
      const waterRects = waterStr && waterStr !== '-' ? parseWater(waterStr) : undefined
      const overpasses = ovStr && ovStr !== '-' ? parseOverpasses(ovStr) : undefined
      return {
        level: Number(lvl),
        name,
        subtitle,
        tacticalNote,
        biome: biome as MapBiome,
        tier,
        seed: Number(seed),
        housePos: hPos.split(',').map(Number) as [number, number, number],
        houseRotY: ROT_PI[hRot] ?? Number(hRot),
        houseStyle: style as HouseMapDef['houseStyle'],
        ...(waterRects ? { waterRects } : {}),
        paths: pathStr.split(';').map(parsePts),
        ...(overpasses ? { overpasses } : {}),
        landmarks: parseLandmarks(lmStr),
        waves: makeStoryWaves(tier, Number(wp)),
      }
    })
}
