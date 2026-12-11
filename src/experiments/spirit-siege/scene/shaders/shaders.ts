export const GLSL_NOISE_UTILS = /* glsl */ `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.52; mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = rot * p * 2.03 + vec2(17.1, 9.7); a *= 0.5; }
  return v;
}`

const GLSL_VIEW_VEC = 'vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0001, 0.0));'
const GLSL_WORLD_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
  void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; vNormalW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`

export const CHIMNEY_SMOKE_VERT = /* glsl */ `
  uniform float uTime; varying vec2 vUv; varying float vHeight;
  void main() {
    vUv = uv; vHeight = uv.y; vec3 pos = position;
    float hSafe = max(uv.y, 0.0001); float spread = 1.0 + pow(hSafe, 1.15) * 2.35;
    pos.x *= spread; pos.z *= spread;
    pos.x += uv.y * uv.y * 0.82 + sin(uv.y * 4.4 - uTime * 1.35) * 0.28 * pow(hSafe, 1.1);
    pos.z += uv.y * 0.24 + cos(uv.y * 3.1 - uTime * 1.05) * 0.22 * pow(hSafe, 1.2);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }`

export const CHIMNEY_SMOKE_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uBaseColor; uniform vec3 uLitColor; uniform vec3 uEmberColor;
  varying vec2 vUv; varying float vHeight;
  ${GLSL_NOISE_UTILS}
  void main() {
    float edgeX = smoothstep(0.0, 0.72, 1.0 - abs(vUv.x * 2.0 - 1.0));
    float n1 = fbm(vec2(vUv.x * 2.4 + sin(vUv.y * 2.5 - uTime * 0.7) * 0.25, vUv.y * 2.9 - uTime * 0.58));
    float n2 = fbm(vec2(vUv.x * 4.6 - uTime * 0.14, vUv.y * 5.2 - uTime * 0.92));
    float threshold = mix(0.28, 0.58, vHeight);
    float wisp = smoothstep(threshold, threshold + 0.34, n1 * 0.65 + n2 * 0.35);
    float fade = smoothstep(0.0, 0.14, vHeight) * (1.0 - smoothstep(0.55, 1.0, vHeight));
    float alpha = wisp * edgeX * fade * 0.58;
    if (alpha < 0.015) discard;
    float emberGlow = (1.0 - smoothstep(0.0, 0.3, vHeight)) * n2 * 0.35;
    vec3 col = mix(mix(uBaseColor, uLitColor, smoothstep(0.32, 0.78, n1 + vHeight * 0.2)), uEmberColor, emberGlow);
    gl_FragColor = vec4(clamp(col, 0.0, 2.5), clamp(alpha, 0.0, 1.0));
  }`

export const MOONLIT_WATER_VERT = /* glsl */ `
  uniform float uTime; varying vec3 vWorldPos; varying vec2 vUv;
  void main() {
    vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += sin(wp.x * 1.4 + uTime * 1.6) * cos(wp.z * 1.2 - uTime * 1.2) * 0.007;
    vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp;
  }`

export const MOONLIT_WATER_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uDeepColor; uniform vec3 uShallowColor; uniform vec3 uGlintColor; uniform float uOpacity;
  varying vec3 vWorldPos; varying vec2 vUv;
  ${GLSL_NOISE_UTILS}
  void main() {
    vec2 p = vWorldPos.xz * 0.52;
    float nA = fbm(p + vec2(uTime * 0.14, -uTime * 0.24));
    float nB = fbm(p * 1.85 + vec2(-uTime * 0.18, uTime * 0.11));
    float ripple = nA * 0.55 + nB * 0.45;
    vec3 N = normalize(vec3((nA - 0.5) * 0.42, 1.0, (nB - 0.5) * 0.42));
    ${GLSL_VIEW_VEC}
    vec3 H = normalize(normalize(vec3(-0.35, 0.72, -0.55)) + V + vec3(0.0, 0.0001, 0.0));
    float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 3.0);
    float spec = pow(clamp(dot(N, H), 0.0001, 1.0), 42.0) * 0.75;
    float caustic = smoothstep(0.56, 0.76, ripple) * 0.26;
    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float shoreFoam = (1.0 - smoothstep(0.0, 0.075, edgeDist)) * smoothstep(0.36, 0.68, nB) * 0.34;
    vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.28, 0.72, ripple)) + uGlintColor * (caustic + fresnel * 0.34 + spec + shoreFoam);
    gl_FragColor = vec4(clamp(col, 0.0, 3.0), clamp(uOpacity + shoreFoam * 0.25, 0.0, 0.96));
  }`

export const FOUNTAIN_JET_VERT = GLSL_WORLD_VERT

export const FOUNTAIN_JET_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; uniform vec3 uFoam;
  varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
  ${GLSL_NOISE_UTILS}
  void main() {
    float streaks = smoothstep(0.32, 0.78, vnoise(vec2(vUv.x * 11.0 - uTime * 5.8, vUv.y * 5.0)));
    ${GLSL_VIEW_VEC}
    vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
    float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0001, 1.0), 1.6);
    float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
    vec3 col = mix(uColor, uFoam, clamp(streaks * 0.75 + rim * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(clamp(col, 0.0, 2.5), clamp((0.34 + streaks * 0.44 + rim * 0.22) * ends, 0.0, 0.88));
  }`

export const GROUND_MIST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

export const GROUND_MIST_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
  ${GLSL_NOISE_UTILS}
  void main() {
    float r = length(vUv * 2.0 - 1.0); if (r > 1.0) discard;
    float radial = pow(clamp(1.0 - smoothstep(0.1, 1.0, r), 0.0001, 1.0), 1.6);
    float m1 = fbm(vUv * 3.2 + vec2(uTime * 0.06, -uTime * 0.04));
    float m2 = fbm(vUv * 5.5 - vec2(uTime * 0.09, uTime * 0.05));
    float alpha = radial * smoothstep(0.32, 0.74, m1 * 0.65 + m2 * 0.35) * 0.26;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(clamp(uColor * (0.85 + 0.25 * m2), 0.0, 2.5), clamp(alpha, 0.0, 1.0));
  }`

export const VICTORIAN_FOLIAGE_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormalW; varying vec3 vWorldPos; varying float vLocalY; varying vec2 vUv;
  void main() {
    vLocalY = position.y; vUv = uv; vec4 localPos = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      vec4 wp = modelMatrix * instanceMatrix * localPos; mat3 nMat = mat3(modelMatrix) * mat3(instanceMatrix);
    #else
      vec4 wp = modelMatrix * localPos; mat3 nMat = mat3(modelMatrix);
    #endif
    float flutter = max(0.0, position.y + 0.45) * 0.042;
    wp.x += sin(uTime * 1.55 + wp.x * 0.45 + wp.z * 0.35) * flutter;
    wp.z += cos(uTime * 1.25 + wp.z * 0.45 - wp.x * 0.3) * flutter * 0.7;
    vWorldPos = wp.xyz; vNormalW = normalize(nMat * normal); gl_Position = projectionMatrix * viewMatrix * wp;
  }`

export const VICTORIAN_FOLIAGE_FRAG = /* glsl */ `
  uniform vec3 uBaseColor; uniform vec3 uRimColor; uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
  uniform sampler2D uLeafMap; uniform float uHasMap;
  varying vec3 vNormalW; varying vec3 vWorldPos; varying float vLocalY; varying vec2 vUv;
  ${GLSL_NOISE_UTILS}
  void main() {
    vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
    ${GLSL_VIEW_VEC}
    float texGrain = 1.0;
    if (uHasMap > 0.5) {
      vec3 tCol = texture2D(uLeafMap, vUv * vec2(2.5, 2.0) + vec2(vWorldPos.x * 0.14, vWorldPos.z * 0.14)).rgb;
      texGrain = mix(0.62, 1.38, dot(tCol, vec3(0.3, 0.58, 0.12)));
    }
    float keyWrap = clamp((dot(N, normalize(vec3(0.42, 0.8, 0.44))) + 0.55) / 1.55, 0.0, 1.0);
    float moonWrap = clamp((dot(N, normalize(vec3(-0.45, 0.62, -0.64))) + 0.35) / 1.35, 0.0, 1.0);
    float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 2.5);
    float dapple = vnoise(vWorldPos.xz * 2.6 + vec2(vWorldPos.y * 1.9));
    vec3 shadowCol = uBaseColor * vec3(0.44, 0.48, 0.64) * mix(0.82, 1.08, texGrain * 0.75);
    vec3 litCol = uBaseColor * (0.9 + dapple * 0.24) * clamp(0.68 + vLocalY * 0.25, 0.5, 1.2) * texGrain;
    vec3 col = mix(shadowCol, litCol, keyWrap) + uRimColor * (fresnel * 0.34 + moonWrap * 0.15) * mix(0.75, 1.15, texGrain * 0.7);
    col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, length(cameraPosition - vWorldPos)));
    gl_FragColor = vec4(clamp(col, 0.0, 3.0), 1.0);
  }`

export const SPECTRAL_PORTAL_VERT = GROUND_MIST_VERT

export const SPECTRAL_PORTAL_FRAG = /* glsl */ `
  uniform float uTime; uniform float uActive; uniform vec3 uColorIdle; uniform vec3 uColorActive; uniform vec3 uCoreColor;
  varying vec2 vUv;
  ${GLSL_NOISE_UTILS}
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
    float speed = mix(0.85, 2.1, uActive);
    float swirl = atan(p.y, p.x) + (1.0 - r) * 5.2 - uTime * speed;
    float n = fbm(vec2(cos(swirl) * 2.0 + r * 3.0, sin(swirl) * 2.0 - uTime * speed * 0.45));
    float energy = clamp((sin(swirl * 3.0) * 0.5 + 0.5) * 0.52 + n * 0.65, 0.0, 1.0);
    float core = exp(-r * r * 5.5); float rimGlow = smoothstep(0.62, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r));
    vec3 baseTint = mix(uColorIdle, uColorActive, uActive);
    vec3 col = mix(mix(baseTint * 0.45, baseTint * 1.45, energy), uCoreColor * 1.55, clamp(core + rimGlow * 0.55, 0.0, 1.0));
    float alpha = clamp((0.35 + energy * 0.55 + core * 0.4) * (1.0 - smoothstep(0.82, 1.0, r)), 0.0, 0.96);
    gl_FragColor = vec4(clamp(col, 0.0, 3.0), alpha);
  }`

export const MOONBEAM_VERT = GLSL_WORLD_VERT

export const MOONBEAM_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
  ${GLSL_NOISE_UTILS}
  void main() {
    ${GLSL_VIEW_VEC}
    vec3 N = normalize(vNormalW + vec3(0.0, 0.0001, 0.0));
    float centerSoft = pow(clamp(abs(dot(N, V)), 0.0001, 1.0), 1.75);
    float vertFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
    float motes = fbm(vec2(vUv.x * 5.0 + uTime * 0.04, vUv.y * 4.0 - uTime * 0.09));
    float alpha = centerSoft * vertFade * (0.045 + motes * 0.055);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(clamp(uColor, 0.0, 2.5), clamp(alpha, 0.0, 1.0));
  }`
