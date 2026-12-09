import * as THREE from 'three'

// ============================================================================
// CUSTOM GLSL SHADER MATERIALS FOR GHOSTLIGHT INN
// Strict WebGL2 / Metal / ANGLE NaN-safe math:
// - NEVER call pow(x, y) when x <= 0.0 (uses polynomial curves or max(x, 1e-4))
// - NEVER call atan(0.0, 0.0) (guards radius > 1e-4)
// - Always clamps RGB & alpha outputs to finite non-negative ranges so HDR Bloom
//   never propagates NaN/Inf black flashes!
// ============================================================================

const COMMON_NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.05 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

float safeAtan(float y, float x) {
  return (abs(x) + abs(y) > 0.0002) ? atan(y, x) : 0.0;
}
`

/**
 * 1. VOLUMETRIC MOONLIGHT & STAINED-GLASS GOD-RAY SHADER
 * Soft animated diagonal shafts streaming through the Gothic windows & rose window
 * with gently drifting volumetric dust motes and feathered edges.
 */
export function createMoonbeamShaderMaterial(
  colorHex = '#8fb8ff',
  opacity = 0.24,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        float edgeX = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        float vy = clamp(vUv.y, 0.0, 1.0);
        float bottomFade = vy * sqrt(vy + 0.0001);

        float rays = 0.72 + 0.28 * sin(vUv.x * 18.0 + sin(uTime * 0.35) * 0.6);
        float haze = fbm(vec2(vUv.x * 3.5 + uTime * 0.05, vUv.y * 2.4 - uTime * 0.09));
        float motes = smoothstep(0.77, 0.92, vnoise(vec2(vUv.x * 16.0 - uTime * 0.14, vUv.y * 12.0 - uTime * 0.22)));

        float alpha = edgeX * topFade * bottomFade * (0.58 + 0.55 * haze) * rays;
        alpha += edgeX * bottomFade * motes * 0.38;
        vec3 col = clamp(uColor * (0.9 + 0.32 * motes), 0.0, 1.8);
        gl_FragColor = vec4(col, clamp(alpha * uOpacity, 0.0, 0.85));
      }
    `,
  })
}

/**
 * 2. LIVING BIOLUMINESCENT ECTOPLASM CAUSTIC SHADER
 * Domain-warped organic puddle boundary with animated emerald-to-cyan slime caustics,
 * bubbling subsurface glow, and an unmistakable pulsing spectral rim.
 */
export function createEctoplasmShaderMaterial(seed = 0): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uTargeted: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uTargeted;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = safeAtan(p.y, p.x);

        float wobble =
          sin(angle * 3.0 + uSeed + uTime * 1.4) * 0.11 +
          cos(angle * 5.0 - uSeed * 1.7 - uTime * 1.9) * 0.065 +
          sin(angle * 2.0 + uTime * 0.9) * 0.055;
        float edge = 0.78 + wobble;
        float mask = 1.0 - smoothstep(edge - 0.09, edge + 0.02, r);
        if (mask < 0.01) discard;

        vec2 q = p * 2.4 + vec2(uSeed * 1.3, uSeed * 0.7);
        float warp = fbm(q + vec2(uTime * 0.32, -uTime * 0.26));
        float swirl = fbm(q * 1.6 + vec2(warp * 2.1 - uTime * 0.25, warp * 1.7 + uTime * 0.22));
        float caustics = smoothstep(0.46, 0.78, swirl);

        float rim = smoothstep(edge - 0.16, edge - 0.03, r) * mask;
        float pulse = 0.88 + 0.12 * sin(uTime * 4.2 + uSeed);

        vec3 deepEcto = vec3(0.02, 0.36, 0.27);
        vec3 midEcto = vec3(0.07, 0.76, 0.56);
        vec3 brightEcto = vec3(0.56, 0.98, 0.86);

        vec3 col = mix(deepEcto, midEcto, clamp(swirl * 1.25, 0.0, 1.0));
        col = mix(col, brightEcto, clamp(caustics * 0.65 + rim * 0.78, 0.0, 1.0));
        col = clamp(col * (1.0 + uTargeted * 0.32) * pulse, 0.0, 2.0);

        float alpha = clamp(mask * (0.76 + 0.2 * caustics + 0.14 * rim), 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  mat.customProgramCacheKey = () => 'ghostlight-ectoplasm-v1'
  return mat
}

/**
 * 3. ANIMATED ARCANE FLOOR SIGIL SHADER
 * Procedural Victorian occult compass ring with counter-rotating runic notches,
 * radial energy sweep, and luminous bloom when targeted or blessed.
 */
export function createArcaneSigilShaderMaterial(colorHex = '#d99a32'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.45 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = safeAtan(p.y, p.x);

        float outerRing = smoothstep(0.032, 0.0, abs(r - 0.88));
        float midRing = smoothstep(0.022, 0.0, abs(r - 0.72));

        float rotA = a + uTime * 0.55;
        float ticks = step(0.45, fract(rotA * 24.0 / 6.2831853)) *
                      smoothstep(0.73, 0.75, r) * (1.0 - smoothstep(0.85, 0.87, r));

        float rotB = a - uTime * 0.35;
        float starR = 0.52 + 0.14 * cos(rotB * 8.0);
        float starLine = smoothstep(0.028, 0.0, abs(r - starR)) * 0.7;

        float waveR = fract(uTime * 0.42);
        float wave = smoothstep(0.09, 0.0, abs(r - waveR * 0.9)) * (1.0 - waveR) * 0.55;

        float wash = (1.0 - smoothstep(0.2, 0.9, r)) * 0.16;

        float glow = outerRing + midRing * 0.75 + ticks * 0.65 + starLine + wave + wash;
        float alpha = clamp(glow * uIntensity, 0.0, 0.95);
        if (alpha < 0.01) discard;

        vec3 col = clamp(mix(uColor, vec3(1.0, 0.97, 0.86), clamp(outerRing * 0.45 + wave * 0.4, 0.0, 1.0)), 0.0, 2.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

/**
 * 4. LIVING SPECTRAL HEARTHFIRE & ALTAR FLAME SHADER
 * Vertex-displaced flickering 3D flame tongues with turbulent plasma gradient.
 */
export function createSpectralFlameShaderMaterial(
  innerHex = '#fff3c4',
  outerHex = '#ea580c',
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color(innerHex) },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      varying float vHeight;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = clamp(pos.y * 1.4, 0.0, 1.0);
        vHeight = h;
        float swayX = sin(uTime * 8.5 + pos.y * 7.0) * 0.065 * h * uBoost;
        float swayZ = cos(uTime * 7.2 + pos.y * 6.0) * 0.055 * h * uBoost;
        pos.x += swayX;
        pos.z += swayZ;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform float uBoost;
      varying vec2 vUv;
      varying float vHeight;
      ${COMMON_NOISE_GLSL}

      void main() {
        float n = fbm(vec2(vUv.x * 4.0, vUv.y * 3.5 - uTime * 3.4));
        float core = clamp(1.0 - vHeight * 0.92 + (n - 0.45) * 0.65, 0.0, 1.0);
        vec3 col = mix(uOuterColor, uInnerColor, smoothstep(0.32, 0.88, core));
        col = clamp(col * (1.12 + 0.32 * n) * uBoost, 0.0, 2.2);
        float alpha = smoothstep(0.05, 0.25, 1.0 - vHeight + n * 0.38);
        gl_FragColor = vec4(col, clamp(alpha * 0.94, 0.0, 0.98));
      }
    `,
  })
}

/**
 * 5. DIMENSIONAL SPECTRAL RIFT VORTEX SHADER
 * Swirling polar-twisted cosmic rift portal.
 */
export function createRiftVortexShaderMaterial(accentHex = '#c084fc'): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = safeAtan(p.y, p.x);

        float twist = a + (1.0 - r) * 5.5 - uTime * 3.8;
        float arms = 0.5 + 0.5 * sin(twist * 3.0);
        float n = fbm(vec2(cos(twist) * 2.0 + r * 3.0, sin(twist) * 2.0 - uTime * 1.2));

        float rim = smoothstep(0.62, 0.96, r) * (1.0 - smoothstep(0.95, 1.0, r));
        float voidCore = 1.0 - smoothstep(0.0, 0.45, r);

        vec3 voidCol = vec3(0.04, 0.02, 0.1);
        vec3 col = mix(voidCol, uColor * 1.35, clamp((arms * 0.45 + n * 0.55) * (1.0 - voidCore * 0.85), 0.0, 1.0));
        col += mix(uColor, vec3(1.0, 0.96, 0.88), 0.5) * rim * 1.5;
        col = clamp(col, 0.0, 2.2);

        float alpha = clamp((1.0 - smoothstep(0.88, 1.0, r)) * (0.86 + 0.14 * rim), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  mat.customProgramCacheKey = () => 'ghostlight-rift-vortex-v1'
  return mat
}

/**
 * 6. LUMINOUS MOON-FOUNTAIN RIPPLE WATER SHADER
 */
export function createFountainWaterShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ripple = sin(r * 22.0 - uTime * 4.5) * 0.5 + 0.5;
        float ripple2 = sin(r * 13.0 - uTime * 2.8 + 1.4) * 0.5 + 0.5;
        float caustics = fbm(p * 4.2 + vec2(uTime * 0.25, -uTime * 0.2));
        float shimmer = smoothstep(0.58, 0.86, caustics * 0.7 + ripple * 0.35);

        vec3 deepPool = vec3(0.04, 0.26, 0.34);
        vec3 tealPool = vec3(0.08, 0.68, 0.62);
        vec3 starSpec = vec3(0.75, 0.98, 0.95);

        vec3 col = mix(deepPool, tealPool, clamp(0.45 + 0.35 * ripple2 + 0.2 * (1.0 - r), 0.0, 1.0));
        col = clamp(mix(col, starSpec, shimmer * 0.72), 0.0, 2.0);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  })
}

/**
 * 7. SEAMLESS LOW-LYING SPECTRAL FLOOR MIST SHADER
 */
export function createFloorMistShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${COMMON_NOISE_GLSL}

      void main() {
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float edgeY = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float borderMask = edgeX * edgeY;

        float centerDist = length((vUv - vec2(0.5, 0.54)) * vec2(1.5, 1.3));
        float perimeterWeight = mix(0.28, 1.0, smoothstep(0.25, 0.88, centerDist));

        vec2 p = vUv * vec2(4.2, 3.8);
        float warp = fbm(p + vec2(uTime * 0.045, -uTime * 0.032));
        float wisps = fbm(p * 1.35 + vec2(warp * 1.4 - uTime * 0.05, warp * 1.1 + uTime * 0.035));
        float density = smoothstep(0.46, 0.84, wisps);

        float alpha = clamp(density * borderMask * perimeterWeight * 0.14, 0.0, 0.2);
        if (alpha < 0.004) discard;

        vec3 coolMist = vec3(0.42, 0.56, 0.72);
        vec3 tealMist = vec3(0.32, 0.68, 0.68);
        vec3 col = mix(coolMist, tealMist, smoothstep(0.35, 0.78, warp));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

/**
 * 8. FEATHERED RADIAL CANDLELIGHT / LAMPLIGHT FLOOR POOL SHADER
 * Uses NaN-free quadratic polynomial falloff (never pow(0.0, x)).
 */
export function createSoftLightPoolMaterial(
  colorHex = '#f59e0b',
  opacity = 0.16,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        if (d >= 1.0) discard;
        float t = 1.0 - smoothstep(0.0, 1.0, d);
        float falloff = t * t;
        gl_FragColor = vec4(clamp(uColor, 0.0, 1.5), clamp(falloff * uOpacity, 0.0, 0.85));
      }
    `,
  })
}
