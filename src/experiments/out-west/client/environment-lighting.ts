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

const UP = new Vec3(0, 1, 0)
/** Per-metre haze relative to the authored presets; distant hills soften, duelists stay crisp. */
const CAMPAIGN_HAZE = 0.9
const FRONTIER_SUN = new Vec3(-0.55, 0.62, 0.56).normalize()

export interface EnvironmentFogState {
  denseFog: boolean
  fogColor: Color
  fogStart: number
  fogEnd: number
  haze: number
}

function color(rgb: readonly number[]): Color {
  return new Color(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0).gamma()
}

export function applyEnvironmentFog(
  game: GameApplication,
  frontier: boolean,
  state: EnvironmentFogState,
): void {
  const fog = game.app.scene.fog
  fog.start = state.fogStart
  fog.end = state.fogEnd
  if (state.denseFog) {
    fog.type = FOG_EXP2
    fog.color.set(0.6, 0.58, 0.53)
    fog.density = 0.07
    return
  }
  fog.color.copy(state.fogColor)
  // Campaign arenas restore the original aerial perspective: exponential haze in the horizon colour.
  fog.type = frontier ? FOG_LINEAR : FOG_EXP
  fog.density = frontier ? 0 : state.haze
}

export interface LightingPresetResult {
  lanterns: number
  skyUrl: string
  skyResolution: number
}

export function applyLightingPreset(ctx: {
  game: GameApplication
  frontier: boolean
  day: number
  windows: Iterable<StandardMaterial>
  fog: EnvironmentFogState
}): LightingPresetResult | undefined {
  const { game, frontier, day, windows, fog } = ctx
  const preset = lighting[Math.max(0, Math.min(lighting.length - 1, Math.round(day * 20)))]
  if (!preset) {
    return undefined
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
    // The authored irradiance used a Lambert BRDF with 1/pi; native diffuse light is cosine-only.
    const irradiance = (preset.sunIntensity / Math.PI) * (frontier ? 0.8 : 1)
    // Native's legacy intensity<1 branch gamma-converts intensity with color; keep energy linear.
    sun.light.color = color(preset.sunColor.map((channel) => channel * Math.min(1, irradiance)))
    sun.light.intensity = Math.max(1, irradiance)
    // Tighten the low-tier sun frustum while keeping nearby cover and characters shadowed.
    const frontierShadowDistance = game.tier === 'low' ? 44 : 55
    sun.light.shadowDistance = frontier ? frontierShadowDistance : 65
  }
  scene.exposure = preset.exposure
  const fill = color(preset.hemiSky)
  fill.mulScalar(preset.hemiIntensity * 0.2)
  scene.ambientLight.copy(fill)
  fog.fogColor.copy(color(preset.fog))
  // Leave nearby combat clear while the town's distant foliage and hills fade into dust.
  fog.fogStart = frontier ? 25 : preset.fogNear
  fog.fogEnd = frontier ? 110 : preset.fogFar
  fog.haze = preset.haze * CAMPAIGN_HAZE
  applyEnvironmentFog(game, frontier, fog)
  game.post?.grade(preset, frontier)
  for (const material of windows) {
    material.emissive.copy(color([1, 0.32, 0.06]))
    material.emissiveIntensity = preset.windows * 1.6
    material.update()
  }
  const sky = Object.values(SKIES).reduce((nearest, candidate) =>
    Math.abs(candidate.day - day) < Math.abs(nearest.day - day) ? candidate : nearest,
  )
  return {
    lanterns: preset.lanterns,
    skyUrl: sky.url,
    skyResolution: sky.day >= 0.75 ? 1024 : 256,
  }
}
