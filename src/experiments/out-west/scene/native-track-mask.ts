import { AnimTrack } from 'playcanvas'
import { cloneAnimEvents, filterTrackCurves } from './pc-helpers.ts'

type BoneMask = Readonly<Record<string, { children: boolean }>>
const tracks = new WeakMap<AnimTrack, Map<string, AnimTrack>>()
/** Keep authored data intact while omitting channels this native layer always masks out. */
export function maskedTrack(track: AnimTrack, mask: BoneMask): AnimTrack {
  const entries = Object.entries(mask).sort(([left], [right]) => left.localeCompare(right))
  const key = JSON.stringify(entries)
  const cached = tracks.get(track)?.get(key)
  if (cached) {
    return cached
  }
  const curves = filterTrackCurves(track.curves, (path) => {
    if (path.component !== 'graph') {
      return true
    }
    const bone = path.entityPath.join('/')
    return entries.some(
      ([root, value]) => bone === root || (value.children && bone.startsWith(`${root}/`)),
    )
  })
  const result = new AnimTrack(
    track.name,
    track.duration,
    track.inputs,
    track.outputs,
    curves,
    cloneAnimEvents(track),
  )
  const variants = tracks.get(track) ?? new Map<string, AnimTrack>()
  variants.set(key, result)
  tracks.set(track, variants)
  return result
}
