import * as THREE from 'three'

/**
 * Shared GLSL noise & utility chunk (2D/3D simplex-free fast hash + value FBM)
 * engineered for rock-solid WebGL2 compilation across iOS Safari, Android & Desktop GPUs.
 */
const GLSL_NOISE_UTILS = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(17.1, 9.7);
    a *= 0.5;
  }
  return v;
}
`

/**
 * 1. Volumetric-Style Rising Victorian Chimney Smoke Plume Shader (FBM curl + wind drift + moonlit rim).
 * Renders soft, billowing, semi-translucent coal smoke that dissolves organically with zero hard edges!
 */
export function createChimneySmokeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color('#64748b') },
      uLitColor: { value: new THREE.Color('#cbd5e1') },
      uEmberColor: { value: new THREE.Color('#f59e0b') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vHeight;

      void main() {
        vUv = uv;
        vHeight = uv.y;
        vec3 pos = position;

        // Expand plume width gracefully as smoke climbs & curls downwind (clamp > 0 so GLSL pow never emits NaN!)
        float hSafe = max(uv.y, 0.0001);
        float spread = 1.0 + pow(hSafe, 1.15) * 2.35;
        pos.x *= spread;
        pos.z *= spread;

        // Organic billowing wind curl (drifts right & gently swirls)
        float swirlA = sin(uv.y * 4.4 - uTime * 1.35) * 0.28 * pow(hSafe, 1.1);
        float swirlB = cos(uv.y * 3.1 - uTime * 1.05) * 0.22 * pow(hSafe, 1.2);
        pos.x += uv.y * uv.y * 0.82 + swirlA;
        pos.z += uv.y * 0.24 + swirlB;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uLitColor;
      uniform vec3 uEmberColor;
      varying vec2 vUv;
      varying float vHeight;
      ${GLSL_NOISE_UTILS}

      void main() {
        // Horizontal radial softness (0 at ribbon edges, 1 in core)
        float edgeX = 1.0 - abs(vUv.x * 2.0 - 1.0);
        edgeX = smoothstep(0.0, 0.72, edgeX);

        // Two counter-drifting rising FBM smoke octaves for realistic curling wisps
        vec2 uv1 = vec2(vUv.x * 2.4 + sin(vUv.y * 2.5 - uTime * 0.7) * 0.25, vUv.y * 2.9 - uTime * 0.58);
        vec2 uv2 = vec2(vUv.x * 4.6 - uTime * 0.14, vUv.y * 5.2 - uTime * 0.92);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float billow = n1 * 0.65 + n2 * 0.35;

        // Erode wispy tendrils higher up so smoke dissolves naturally into night air
        float threshold = mix(0.28, 0.58, vHeight);
        float wisp = smoothstep(threshold, threshold + 0.34, billow);

        // Soft emergence from chimney pot & soft fade at top
        float bottomFade = smoothstep(0.0, 0.14, vHeight);
        float topFade = 1.0 - smoothstep(0.55, 1.0, vHeight);

        float alpha = wisp * edgeX * bottomFade * topFade * 0.58;
        if (alpha < 0.015) discard;

        // Subtle warm fireplace glow right near the chimney pot + cool moonlit upper highlights
        float emberGlow = (1.0 - smoothstep(0.0, 0.3, vHeight)) * n2 * 0.35;
        vec3 col = mix(uBaseColor, uLitColor, smoothstep(0.32, 0.78, n1 + vHeight * 0.2));
        col = mix(col, uEmberColor, emberGlow);

        gl_FragColor = vec4(clamp(col, 0.0, 2.5), clamp(alpha, 0.0, 1.0));
      }
    `,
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
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(deepHex) },
      uShallowColor: { value: new THREE.Color(shallowHex) },
      uGlintColor: { value: new THREE.Color(glintHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle living water swell (amplitude safely clears submerged bed & riverbank!)
        float wave = sin(wp.x * 1.4 + uTime * 1.6) * cos(wp.z * 1.2 - uTime * 1.2) * 0.007;
        wp.y += wave;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uGlintColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      ${GLSL_NOISE_UTILS}

      void main() {
        vec2 p = vWorldPos.xz * 0.52;
        float nA = fbm(p + vec2(uTime * 0.14, -uTime * 0.24));
        float nB = fbm(p * 1.85 + vec2(-uTime * 0.18, uTime * 0.11));
        float ripple = nA * 0.55 + nB * 0.45;

        // Perturbed normal from FBM gradient for authentic moonlit specular glints
        vec3 N = normalize(vec3((nA - 0.5) * 0.42, 1.0, (nB - 0.5) * 0.42));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0001, 0.0));
        vec3 L = normalize(vec3(-0.35, 0.72, -0.55)); // moon direction
        vec3 H = normalize(L + V + vec3(0.0, 0.0001, 0.0));

        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 3.0);
        float spec = pow(clamp(dot(N, H), 0.0001, 1.0), 42.0) * 0.75;

        // Soft luminous underwater caustic web
        float caustic = smoothstep(0.56, 0.76, ripple) * 0.26;
        // Subtle foam crest along shoreline UV edges
        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float shoreFoam = (1.0 - smoothstep(0.0, 0.075, edgeDist)) * smoothstep(0.36, 0.68, nB) * 0.34;

        vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.28, 0.72, ripple));
        col += uGlintColor * (caustic + fresnel * 0.34 + spec + shoreFoam);

        gl_FragColor = vec4(clamp(col, 0.0, 3.0), clamp(uOpacity + shoreFoam * 0.25, 0.0, 0.96));
      }
    `,
  })
}

/**
 * 3. Flowing Frothy Fountain Water Stream Shader (animated droplet streaks + Fresnel sparkle).
 */
export function createFountainJetShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#bae6fd') },
      uFoam: { value: new THREE.Color('#f0f9ff') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      ${GLSL_NOISE_UTILS}

      void main() {
        // TubeGeometry uv.x runs along the water arc from spout (0) to splashdown (1)
        float flow = vnoise(vec2(vUv.x * 11.0 - uTime * 5.8, vUv.y * 5.0));
        float streaks = smoothstep(0.32, 0.78, flow);
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0001, 0.0));
        vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0001, 1.0), 1.6);

        float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        vec3 col = mix(uColor, uFoam, clamp(streaks * 0.75 + rim * 0.45, 0.0, 1.0));
        float alpha = (0.34 + streaks * 0.44 + rim * 0.22) * ends;
        gl_FragColor = vec4(clamp(col, 0.0, 2.5), clamp(alpha, 0.0, 0.88));
      }
    `,
  })
}

/**
 * 4. Swirling Victorian Graveyard Ground Mist Shader (replaces flat static mist circles).
 */
export function createGroundMistShaderMaterial(tintHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(tintHex) },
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
      ${GLSL_NOISE_UTILS}

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        float radial = pow(clamp(1.0 - smoothstep(0.1, 1.0, r), 0.0001, 1.0), 1.6);

        float m1 = fbm(vUv * 3.2 + vec2(uTime * 0.06, -uTime * 0.04));
        float m2 = fbm(vUv * 5.5 - vec2(uTime * 0.09, uTime * 0.05));
        float cloud = smoothstep(0.32, 0.74, m1 * 0.65 + m2 * 0.35);

        float alpha = radial * cloud * 0.26;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(clamp(uColor * (0.85 + 0.25 * m2), 0.0, 2.5), clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}

/**
 * 5. Stylized Textured Moonlit Rim-Lit Foliage & Gentle Wind-Sway Shader!
 * Combines a real hand-painted botanical leaf / pine-needle texture (`uLeafMap`),
 * wrapped subsurface diffuse lighting (hiding low-poly facets), cool moonlight Fresnel rim glow,
 * vertical canopy AO shading, and GPU nocturnal breeze flutter!
 */
export function createVictorianFoliageShaderMaterial(
  baseHex: string,
  rimHex: string,
  fogHex: string,
  fogNear = 44,
  fogFar = 96,
  leafTex?: THREE.Texture | null,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uFogColor: { value: new THREE.Color(fogHex) },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar },
      uLeafMap: { value: leafTex ?? null },
      uHasMap: { value: leafTex ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec2 vUv;

      void main() {
        vLocalY = position.y;
        vUv = uv;
        vec3 pos = position;

        // World anchor (supports both normal meshes and InstancedMesh!)
        vec4 localPos = vec4(pos, 1.0);
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * localPos;
          mat3 nMat = mat3(modelMatrix) * mat3(instanceMatrix);
        #else
          vec4 wp = modelMatrix * localPos;
          mat3 nMat = mat3(modelMatrix);
        #endif

        // Gentle organic nocturnal breeze ripple on upper boughs & outer leaves
        float flutter = max(0.0, pos.y + 0.45) * 0.042;
        wp.x += sin(uTime * 1.55 + wp.x * 0.45 + wp.z * 0.35) * flutter;
        wp.z += cos(uTime * 1.25 + wp.z * 0.45 - wp.x * 0.3) * flutter * 0.7;

        vWorldPos = wp.xyz;
        vNormalW = normalize(nMat * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform sampler2D uLeafMap;
      uniform float uHasMap;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec2 vUv;
      ${GLSL_NOISE_UTILS}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0001, 0.0));
        vec3 keyDir = normalize(vec3(0.42, 0.8, 0.44));
        vec3 moonDir = normalize(vec3(-0.45, 0.62, -0.64));

        // Sample hand-painted botanical leaf / pine-needle frond texture using seamless tri-aware UVs
        vec2 texUv = vUv * vec2(2.5, 2.0) + vec2(vWorldPos.x * 0.14, vWorldPos.z * 0.14);
        float texGrain = 1.0;
        if (uHasMap > 0.5) {
          vec3 tCol = texture2D(uLeafMap, texUv).rgb;
          float lum = dot(tCol, vec3(0.3, 0.58, 0.12));
          texGrain = mix(0.62, 1.38, lum);
        }

        // Soft wrapped Lambert lighting hides harsh low-poly faceting!
        float keyWrap = clamp((dot(N, keyDir) + 0.55) / 1.55, 0.0, 1.0);
        float moonWrap = clamp((dot(N, moonDir) + 0.35) / 1.35, 0.0, 1.0);
        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 2.5);

        // Painted leaf dappling + vertical canopy gradient (darker sheltered undersides, moonlit crowns)
        float dapple = vnoise(vWorldPos.xz * 2.6 + vec2(vWorldPos.y * 1.9));
        float heightShade = clamp(0.68 + vLocalY * 0.25, 0.5, 1.2);

        vec3 shadowCol = uBaseColor * vec3(0.44, 0.48, 0.64) * mix(0.82, 1.08, texGrain * 0.75);
        vec3 litCol = uBaseColor * (0.9 + dapple * 0.24) * heightShade * texGrain;
        vec3 col = mix(shadowCol, litCol, keyWrap);

        // Cool silver-blue moonlight grazing rim light makes every haunted tree silhouette pop!
        col += uRimColor * (fresnel * 0.34 + moonWrap * 0.15) * mix(0.75, 1.15, texGrain * 0.7);

        // Smooth atmospheric distance fog integration
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(clamp(col, 0.0, 3.0), 1.0);
      }
    `,
  })
}

/**
 * 6. Swirling Arcane Spectral Gate Vortex Shader (for GhostGate portal!).
 */
export function createSpectralPortalShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uColorIdle: { value: new THREE.Color('#6366f1') },
      uColorActive: { value: new THREE.Color('#0ea5e9') },
      uCoreColor: { value: new THREE.Color('#e0f2fe') },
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
      uniform float uActive;
      uniform vec3 uColorIdle;
      uniform vec3 uColorActive;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      ${GLSL_NOISE_UTILS}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float speed = mix(0.85, 2.1, uActive);
        float swirl = ang + (1.0 - r) * 5.2 - uTime * speed;

        // Multi-armed logarithmic spectral energy ribbons + FBM plasma turbulence
        float arms = sin(swirl * 3.0) * 0.5 + 0.5;
        float n = fbm(vec2(cos(swirl) * 2.0 + r * 3.0, sin(swirl) * 2.0 - uTime * speed * 0.45));
        float energy = clamp(arms * 0.52 + n * 0.65, 0.0, 1.0);

        float core = exp(-r * r * 5.5);
        float rimGlow = smoothstep(0.62, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r));
        float edgeAlpha = 1.0 - smoothstep(0.82, 1.0, r);

        vec3 baseTint = mix(uColorIdle, uColorActive, uActive);
        vec3 col = mix(baseTint * 0.45, baseTint * 1.45, energy);
        col = mix(col, uCoreColor * 1.55, clamp(core + rimGlow * 0.55, 0.0, 1.0));

        float alpha = clamp((0.35 + energy * 0.55 + core * 0.4) * edgeAlpha, 0.0, 0.96);
        gl_FragColor = vec4(clamp(col, 0.0, 3.0), alpha);
      }
    `,
  })
}

/**
 * 7. Volumetric Fresnel-Faded Moonbeam God-Ray Shader (zero hard cylinder silhouettes!).
 */
export function createMoonbeamShaderMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      ${GLSL_NOISE_UTILS}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0001, 0.0));
        vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
        // Edge-softening Fresnel: brightest along center axis, fades to 0 at grazing edges!
        float centerSoft = pow(clamp(abs(dot(N, V)), 0.0001, 1.0), 1.75);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float motes = fbm(vec2(vUv.x * 5.0 + uTime * 0.04, vUv.y * 4.0 - uTime * 0.09));
        float alpha = centerSoft * vertFade * (0.045 + motes * 0.055);
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(clamp(uColor, 0.0, 2.5), clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}
