import {
  AdditiveBlending,
  Color,
  DoubleSide,
  type IUniform,
  ShaderMaterial,
  type Texture,
} from 'three'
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

const col = (hex: string) => ({ value: new Color(hex) })

function mkShader(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
  opts: {
    transparent?: boolean
    side?: typeof DoubleSide
    blending?: typeof AdditiveBlending
  } = {},
): ShaderMaterial {
  return new ShaderMaterial({
    transparent: opts.transparent ?? true,
    depthWrite: opts.transparent === false,
    side: opts.side,
    blending: opts.blending,
    uniforms: { uTime: { value: 0 }, ...uniforms },
    vertexShader,
    fragmentShader,
  })
}

export const createChimneySmokeShaderMaterial = () =>
  mkShader(
    CHIMNEY_SMOKE_VERT,
    CHIMNEY_SMOKE_FRAG,
    { uBaseColor: col('#64748b'), uLitColor: col('#cbd5e1'), uEmberColor: col('#f59e0b') },
    { side: DoubleSide },
  )

export const createMoonlitWaterShaderMaterial = (
  deepHex: string,
  shallowHex: string,
  glintHex = '#dbeafe',
  opacity = 0.86,
) =>
  mkShader(MOONLIT_WATER_VERT, MOONLIT_WATER_FRAG, {
    uDeepColor: col(deepHex),
    uShallowColor: col(shallowHex),
    uGlintColor: col(glintHex),
    uOpacity: { value: opacity },
  })

export const createFountainJetShaderMaterial = () =>
  mkShader(
    FOUNTAIN_JET_VERT,
    FOUNTAIN_JET_FRAG,
    { uColor: col('#bae6fd'), uFoam: col('#f0f9ff') },
    { side: DoubleSide },
  )

export const createGroundMistShaderMaterial = (tintHex: string) =>
  mkShader(GROUND_MIST_VERT, GROUND_MIST_FRAG, { uColor: col(tintHex) }, { side: DoubleSide })

export interface VictorianFoliageOptions {
  baseHex: string
  rimHex: string
  fogHex: string
  fogNear?: number
  fogFar?: number
  leafTex?: Texture | null
}

export const createVictorianFoliageShaderMaterial = ({
  baseHex,
  rimHex,
  fogHex,
  fogNear = 44,
  fogFar = 96,
  leafTex = null,
}: VictorianFoliageOptions) =>
  mkShader(
    VICTORIAN_FOLIAGE_VERT,
    VICTORIAN_FOLIAGE_FRAG,
    {
      uBaseColor: col(baseHex),
      uRimColor: col(rimHex),
      uFogColor: col(fogHex),
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar },
      uLeafMap: { value: leafTex },
      uHasMap: { value: leafTex ? 1.0 : 0.0 },
    },
    { transparent: false },
  )

export const createSpectralPortalShaderMaterial = () =>
  mkShader(
    SPECTRAL_PORTAL_VERT,
    SPECTRAL_PORTAL_FRAG,
    {
      uActive: { value: 0 },
      uColorIdle: col('#6366f1'),
      uColorActive: col('#0ea5e9'),
      uCoreColor: col('#e0f2fe'),
    },
    { side: DoubleSide },
  )

export const createMoonbeamShaderMaterial = (colorHex: string) =>
  mkShader(
    MOONBEAM_VERT,
    MOONBEAM_FRAG,
    { uColor: col(colorHex) },
    { side: DoubleSide, blending: AdditiveBlending },
  )
