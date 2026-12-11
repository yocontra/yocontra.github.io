import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three'

const COMMON_NOISE_GLSL = /* glsl */ `
varying vec2 vUv;
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);
}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*vnoise(p);p=mat2(0.8,0.6,-0.6,0.8)*p*2.05+vec2(1.7,9.2);a*=0.5;}return v;}
float safeAtan(float y,float x){return(abs(x)+abs(y)>0.0002)?atan(y,x):0.0;}
`
const BASIC_UV_VERTEX = /* glsl */ `
varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`

function makeShaderMat(
  rawUniforms: Record<string, unknown>,
  fragment: string,
  opts: { vertex?: string; additive?: boolean; cacheKey?: string } = {},
): ShaderMaterial {
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    ...(opts.additive ? { blending: AdditiveBlending } : {}),
    uniforms: Object.fromEntries(Object.entries(rawUniforms).map(([k, value]) => [k, { value }])),
    vertexShader: opts.vertex ?? BASIC_UV_VERTEX,
    fragmentShader: `${COMMON_NOISE_GLSL}\n${fragment}`,
  })
  if (opts.cacheKey) {
    const key = opts.cacheKey
    mat.customProgramCacheKey = () => key
  }
  return mat
}

/** 1. Volumetric moonlight & stained-glass god-ray shader with drifting dust motes. */
export const createMoonbeamShaderMaterial = (colorHex = '#8fb8ff', opacity = 0.24) =>
  makeShaderMat(
    { uTime: 0, uColor: new Color(colorHex), uOpacity: opacity },
    /* glsl */ `
      uniform float uTime, uOpacity; uniform vec3 uColor;
      void main() {
        float edgeX = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
        float topFade = smoothstep(1.0, 0.86, vUv.y), vy = clamp(vUv.y, 0.0, 1.0);
        float bottomFade = vy * sqrt(vy + 0.0001);
        float rays = 0.72 + 0.28 * sin(vUv.x * 18.0 + sin(uTime * 0.35) * 0.6);
        float haze = fbm(vec2(vUv.x * 3.5 + uTime * 0.05, vUv.y * 2.4 - uTime * 0.09));
        float motes = smoothstep(0.77, 0.92, vnoise(vec2(vUv.x * 16.0 - uTime * 0.14, vUv.y * 12.0 - uTime * 0.22)));
        float alpha = edgeX * topFade * bottomFade * (0.58 + 0.55 * haze) * rays + edgeX * bottomFade * motes * 0.38;
        gl_FragColor = vec4(clamp(uColor * (0.9 + 0.32 * motes), 0.0, 1.8), clamp(alpha * uOpacity, 0.0, 0.85));
      }
    `,
    { additive: true },
  )

/** 2. Living bioluminescent ectoplasm caustic puddle shader with pulsing spectral rim. */
export const createEctoplasmShaderMaterial = (seed = 0) =>
  makeShaderMat(
    { uTime: 0, uSeed: seed, uTargeted: 0 },
    /* glsl */ `
      uniform float uTime, uSeed, uTargeted;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p), angle = safeAtan(p.y, p.x);
        float wobble = sin(angle * 3.0 + uSeed + uTime * 1.4) * 0.11 +
          cos(angle * 5.0 - uSeed * 1.7 - uTime * 1.9) * 0.065 + sin(angle * 2.0 + uTime * 0.9) * 0.055;
        float edge = 0.78 + wobble, mask = 1.0 - smoothstep(edge - 0.09, edge + 0.02, r);
        if (mask < 0.01) discard;
        vec2 q = p * 2.4 + vec2(uSeed * 1.3, uSeed * 0.7);
        float warp = fbm(q + vec2(uTime * 0.32, -uTime * 0.26));
        float swirl = fbm(q * 1.6 + vec2(warp * 2.1 - uTime * 0.25, warp * 1.7 + uTime * 0.22));
        float caustics = smoothstep(0.46, 0.78, swirl);
        float rim = smoothstep(edge - 0.16, edge - 0.03, r) * mask, pulse = 0.88 + 0.12 * sin(uTime * 4.2 + uSeed);
        vec3 col = mix(vec3(0.02, 0.36, 0.27), vec3(0.07, 0.76, 0.56), clamp(swirl * 1.25, 0.0, 1.0));
        col = clamp(mix(col, vec3(0.56, 0.98, 0.86), clamp(caustics * 0.65 + rim * 0.78, 0.0, 1.0)) * (1.0 + uTargeted * 0.32) * pulse, 0.0, 2.0);
        gl_FragColor = vec4(col, clamp(mask * (0.76 + 0.2 * caustics + 0.14 * rim), 0.0, 0.95));
      }
    `,
    { cacheKey: 'moonbell-ectoplasm-v1' },
  )

/** 3. Animated arcane floor sigil shader with counter-rotating runic notches & radial sweep. */
export const createArcaneSigilShaderMaterial = (colorHex = '#d99a32') =>
  makeShaderMat(
    { uTime: 0, uColor: new Color(colorHex), uIntensity: 0.45 },
    /* glsl */ `
      uniform float uTime, uIntensity; uniform vec3 uColor;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float a = safeAtan(p.y, p.x);
        float outerRing = smoothstep(0.032, 0.0, abs(r - 0.88)), midRing = smoothstep(0.022, 0.0, abs(r - 0.72));
        float ticks = step(0.45, fract((a + uTime * 0.55) * 24.0 / 6.2831853)) *
          smoothstep(0.73, 0.75, r) * (1.0 - smoothstep(0.85, 0.87, r));
        float starLine = smoothstep(0.028, 0.0, abs(r - (0.52 + 0.14 * cos((a - uTime * 0.35) * 8.0)))) * 0.7;
        float waveR = fract(uTime * 0.42);
        float wave = smoothstep(0.09, 0.0, abs(r - waveR * 0.9)) * (1.0 - waveR) * 0.55;
        float alpha = clamp((outerRing + midRing * 0.75 + ticks * 0.65 + starLine + wave + (1.0 - smoothstep(0.2, 0.9, r)) * 0.16) * uIntensity, 0.0, 0.95);
        if (alpha < 0.01) discard;
        vec3 col = clamp(mix(uColor, vec3(1.0, 0.97, 0.86), clamp(outerRing * 0.45 + wave * 0.4, 0.0, 1.0)), 0.0, 2.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    { additive: true },
  )

/** 4. Living spectral hearthfire & altar flame shader with vertex-displaced swaying tongues. */
export const createSpectralFlameShaderMaterial = (innerHex = '#fff3c4', outerHex = '#ea580c') =>
  makeShaderMat(
    { uTime: 0, uInnerColor: new Color(innerHex), uOuterColor: new Color(outerHex), uBoost: 1.0 },
    /* glsl */ `
      uniform float uTime, uBoost; uniform vec3 uInnerColor, uOuterColor; varying float vHeight;
      void main() {
        float n = fbm(vec2(vUv.x * 4.0, vUv.y * 3.5 - uTime * 3.4));
        float core = clamp(1.0 - vHeight * 0.92 + (n - 0.45) * 0.65, 0.0, 1.0);
        vec3 col = clamp(mix(uOuterColor, uInnerColor, smoothstep(0.32, 0.88, core)) * (1.12 + 0.32 * n) * uBoost, 0.0, 2.2);
        gl_FragColor = vec4(col, clamp(smoothstep(0.05, 0.25, 1.0 - vHeight + n * 0.38) * 0.94, 0.0, 0.98));
      }
    `,
    {
      vertex: /* glsl */ `
        uniform float uTime, uBoost; varying vec2 vUv; varying float vHeight;
        void main() {
          vUv = uv; vec3 pos = position; float h = clamp(pos.y * 1.4, 0.0, 1.0); vHeight = h;
          pos.x += sin(uTime * 8.5 + pos.y * 7.0) * 0.065 * h * uBoost;
          pos.z += cos(uTime * 7.2 + pos.y * 6.0) * 0.055 * h * uBoost;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
    },
  )

/** 5. Dimensional spectral rift vortex shader with swirling polar-twisted cosmic arms. */
export const createRiftVortexShaderMaterial = (accentHex = '#c084fc') =>
  makeShaderMat(
    { uTime: 0, uColor: new Color(accentHex) },
    /* glsl */ `
      uniform float uTime; uniform vec3 uColor;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float a = safeAtan(p.y, p.x), twist = a + (1.0 - r) * 5.5 - uTime * 3.8;
        float arms = 0.5 + 0.5 * sin(twist * 3.0);
        float n = fbm(vec2(cos(twist) * 2.0 + r * 3.0, sin(twist) * 2.0 - uTime * 1.2));
        float rim = smoothstep(0.62, 0.96, r) * (1.0 - smoothstep(0.95, 1.0, r)), voidCore = 1.0 - smoothstep(0.0, 0.45, r);
        vec3 col = mix(vec3(0.04, 0.02, 0.1), uColor * 1.35, clamp((arms * 0.45 + n * 0.55) * (1.0 - voidCore * 0.85), 0.0, 1.0));
        col = clamp(col + mix(uColor, vec3(1.0, 0.96, 0.88), 0.5) * rim * 1.5, 0.0, 2.2);
        gl_FragColor = vec4(col, clamp((1.0 - smoothstep(0.88, 1.0, r)) * (0.86 + 0.14 * rim), 0.0, 1.0));
      }
    `,
    { cacheKey: 'moonbell-rift-vortex-v1' },
  )

/** 6. Luminous moon-fountain ripple water shader. */
export const createFountainWaterShaderMaterial = () =>
  makeShaderMat(
    { uTime: 0 },
    /* glsl */ `
      uniform float uTime;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float ripple = sin(r * 22.0 - uTime * 4.5) * 0.5 + 0.5, ripple2 = sin(r * 13.0 - uTime * 2.8 + 1.4) * 0.5 + 0.5;
        float caustics = fbm(p * 4.2 + vec2(uTime * 0.25, -uTime * 0.2));
        float shimmer = smoothstep(0.58, 0.86, caustics * 0.7 + ripple * 0.35);
        vec3 col = mix(vec3(0.04, 0.26, 0.34), vec3(0.08, 0.68, 0.62), clamp(0.45 + 0.35 * ripple2 + 0.2 * (1.0 - r), 0.0, 1.0));
        gl_FragColor = vec4(clamp(mix(col, vec3(0.75, 0.98, 0.95), shimmer * 0.72), 0.0, 2.0), 0.92);
      }
    `,
  )

/** 7. Seamless low-lying spectral floor mist shader. */
export const createFloorMistShaderMaterial = () =>
  makeShaderMat(
    { uTime: 0 },
    /* glsl */ `
      uniform float uTime;
      void main() {
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float edgeY = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float perimeterWeight = mix(0.28, 1.0, smoothstep(0.25, 0.88, length((vUv - vec2(0.5, 0.54)) * vec2(1.5, 1.3))));
        vec2 p = vUv * vec2(4.2, 3.8);
        float warp = fbm(p + vec2(uTime * 0.045, -uTime * 0.032));
        float wisps = fbm(p * 1.35 + vec2(warp * 1.4 - uTime * 0.05, warp * 1.1 + uTime * 0.035));
        float alpha = clamp(smoothstep(0.46, 0.84, wisps) * edgeX * edgeY * perimeterWeight * 0.14, 0.0, 0.2);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mix(vec3(0.42, 0.56, 0.72), vec3(0.32, 0.68, 0.68), smoothstep(0.35, 0.78, warp)), alpha);
      }
    `,
  )

/** 8. Feathered radial candlelight/lamplight floor pool shader (NaN-free quadratic falloff). */
export const createSoftLightPoolMaterial = (colorHex = '#f59e0b', opacity = 0.16) =>
  makeShaderMat(
    { uColor: new Color(colorHex), uOpacity: opacity },
    /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity;
      void main() {
        float d = length(vUv * 2.0 - 1.0); if (d >= 1.0) discard;
        float t = 1.0 - smoothstep(0.0, 1.0, d);
        gl_FragColor = vec4(clamp(uColor, 0.0, 1.5), clamp(t * t * uOpacity, 0.0, 0.85));
      }
    `,
    { additive: true },
  )
