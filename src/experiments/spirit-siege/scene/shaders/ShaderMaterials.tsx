import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, type Texture } from 'three'
import {
  CHIMNEY_SMOKE_FRAG,
  CHIMNEY_SMOKE_VERT,
  FOUNTAIN_JET_FRAG,
  FOUNTAIN_JET_VERT,
  GROUND_MIST_FRAG,
  GROUND_MIST_VERT,
  MOONBEAM_FRAG,
  MOONBEAM_VERT,
  MOONLIT_WATER_FRAG,
  MOONLIT_WATER_VERT,
  SPECTRAL_PORTAL_FRAG,
  SPECTRAL_PORTAL_VERT,
  VICTORIAN_FOLIAGE_FRAG,
  VICTORIAN_FOLIAGE_VERT,
} from './shaders.ts'

/**
 * 1. Volumetric-Style Rising Victorian Chimney Smoke Plume Shader (FBM curl + wind drift + moonlit rim).
 * Renders soft, billowing, semi-translucent coal smoke that dissolves organically with zero hard edges!
 */
export function createChimneySmokeShaderMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new Color('#64748b') },
      uLitColor: { value: new Color('#cbd5e1') },
      uEmberColor: { value: new Color('#f59e0b') },
    },
    vertexShader: CHIMNEY_SMOKE_VERT,
    fragmentShader: CHIMNEY_SMOKE_FRAG,
  })
}

/**
 * 2. Moonlit Victorian Water Surface Shader (rivers, moats, canals & fountain basins).
 * Computes dual-layer flowing FBM wave ripples, organic caustic highlights, and Fresnel moon-glint!
 */
export function createMoonlitWaterShaderMaterial(
  deepHex: string,
  shallowHex: string,
  glintHex = '#dbeafe',
  opacity = 0.86,
): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new Color(deepHex) },
      uShallowColor: { value: new Color(shallowHex) },
      uGlintColor: { value: new Color(glintHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: MOONLIT_WATER_VERT,
    fragmentShader: MOONLIT_WATER_FRAG,
  })
}

/**
 * 3. Flowing Frothy Fountain Water Stream Shader (animated droplet streaks + Fresnel sparkle).
 */
export function createFountainJetShaderMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color('#bae6fd') },
      uFoam: { value: new Color('#f0f9ff') },
    },
    vertexShader: FOUNTAIN_JET_VERT,
    fragmentShader: FOUNTAIN_JET_FRAG,
  })
}

/**
 * 4. Swirling Victorian Graveyard Ground Mist Shader (replaces flat static mist circles).
 */
export function createGroundMistShaderMaterial(tintHex: string): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(tintHex) },
    },
    vertexShader: GROUND_MIST_VERT,
    fragmentShader: GROUND_MIST_FRAG,
  })
}

export interface VictorianFoliageOptions {
  baseHex: string
  rimHex: string
  fogHex: string
  fogNear?: number
  fogFar?: number
  leafTex?: Texture | null
}

/**
 * 5. Stylized Textured Moonlit Rim-Lit Foliage & Gentle Wind-Sway Shader!
 * Combines a real hand-painted botanical leaf / pine-needle texture (`uLeafMap`),
 * wrapped subsurface diffuse lighting (hiding low-poly facets), cool moonlight Fresnel rim glow,
 * vertical canopy AO shading, and GPU nocturnal breeze flutter!
 */
export function createVictorianFoliageShaderMaterial({
  baseHex,
  rimHex,
  fogHex,
  fogNear = 44,
  fogFar = 96,
  leafTex = null,
}: VictorianFoliageOptions): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new Color(baseHex) },
      uRimColor: { value: new Color(rimHex) },
      uFogColor: { value: new Color(fogHex) },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar },
      uLeafMap: { value: leafTex },
      uHasMap: { value: leafTex ? 1.0 : 0.0 },
    },
    vertexShader: VICTORIAN_FOLIAGE_VERT,
    fragmentShader: VICTORIAN_FOLIAGE_FRAG,
  })
}

/**
 * 6. Swirling Arcane Spectral Gate Vortex Shader (for GhostGate portal!).
 */
export function createSpectralPortalShaderMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uColorIdle: { value: new Color('#6366f1') },
      uColorActive: { value: new Color('#0ea5e9') },
      uCoreColor: { value: new Color('#e0f2fe') },
    },
    vertexShader: SPECTRAL_PORTAL_VERT,
    fragmentShader: SPECTRAL_PORTAL_FRAG,
  })
}

/**
 * 7. Volumetric Fresnel-Faded Moonbeam God-Ray Shader (zero hard cylinder silhouettes!).
 */
export function createMoonbeamShaderMaterial(colorHex: string): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(colorHex) },
    },
    vertexShader: MOONBEAM_VERT,
    fragmentShader: MOONBEAM_FRAG,
  })
}
