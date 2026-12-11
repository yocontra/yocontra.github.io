import {
  Color,
  Entity,
  FOG_EXP,
  FOG_EXP2,
  FOG_LINEAR,
  Quat,
  type StandardMaterial,
  Vec3,
} from 'playcanvas'
import lighting from '../content/lighting.json' with { type: 'json' }
import { SKIES } from '../content/skies.ts'
import type { GameApplication } from './application.ts'
import { clamp } from './pc-utils.ts'

const UP = new Vec3(0, 1, 0)
const FRONTIER_SUN = new Vec3(-0.55, 0.62, 0.56).normalize()
export interface EnvironmentFogState {
  denseFog: boolean
  fogColor: Color
  fogStart: number
  fogEnd: number
  haze: number
}
const color = (rgb: readonly number[]): Color =>
  new Color(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0).gamma()
export function applyEnvironmentFog(
  game: GameApplication,
  frontier: boolean,
  state: EnvironmentFogState,
): void {
  const { fog } = game.app.scene
  fog.start = state.fogStart
  fog.end = state.fogEnd
  if (state.denseFog) {
    fog.type = FOG_EXP2
    fog.color.set(0.6, 0.58, 0.53)
    fog.density = 0.07
    return
  }
  fog.color.copy(state.fogColor)
  fog.type = frontier ? FOG_LINEAR : FOG_EXP
  fog.density = frontier ? 0 : state.haze
}
export function applyLightingPreset(ctx: {
  game: GameApplication
  frontier: boolean
  day: number
  windows: Iterable<StandardMaterial>
  fog: EnvironmentFogState
}) {
  const { game, frontier, day, windows, fog } = ctx
  const preset = lighting[clamp(Math.round(day * 20), 0, lighting.length - 1)]
  if (!preset) {
    return
  }
  const scene = game.app.scene
  const elevation = (preset.sunElev * Math.PI) / 180
  const azimuth = (preset.sunAz * Math.PI) / 180
  const direction = frontier
    ? FRONTIER_SUN
    : new Vec3(
        Math.sin(azimuth) * Math.cos(elevation),
        Math.max(0.12, Math.sin(elevation)),
        Math.cos(azimuth) * Math.cos(elevation),
      ).normalize()
  const sun = game.app.root.findByPath('sun')
  if (sun instanceof Entity && sun.light) {
    sun.setRotation(new Quat().setFromDirections(UP, direction))
    const irradiance = (preset.sunIntensity / Math.PI) * (frontier ? 0.8 : 1)
    sun.light.color = color(preset.sunColor.map((c) => c * Math.min(1, irradiance)))
    sun.light.intensity = Math.max(1, irradiance)
    const dist = game.tier === 'low' ? 44 : 55
    sun.light.shadowDistance = frontier ? dist : 65
  }
  scene.exposure = preset.exposure
  const fill = color(preset.hemiSky)
  fill.mulScalar(preset.hemiIntensity * 0.2)
  scene.ambientLight.copy(fill)
  fog.fogColor.copy(color(preset.fog))
  fog.fogStart = frontier ? 25 : preset.fogNear
  fog.fogEnd = frontier ? 110 : preset.fogFar
  fog.haze = preset.haze * 0.9
  applyEnvironmentFog(game, frontier, fog)
  game.post?.grade(preset, frontier)
  for (const m of windows) {
    m.emissive.copy(color([1, 0.32, 0.06]))
    m.emissiveIntensity = preset.windows * 1.6
    m.update()
  }
  const sky = Object.values(SKIES).reduce((a, b) =>
    Math.abs(b.day - day) < Math.abs(a.day - day) ? b : a,
  )
  return {
    lanterns: preset.lanterns,
    skyUrl: sky.url,
    skyResolution: sky.day >= 0.75 ? 1024 : 256,
  }
}
