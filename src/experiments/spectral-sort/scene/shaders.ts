/**
 * BONES. Every ghost has the same skeleton: neck at 0.60, shoulders at 0.25 and 0.60, hat from 0.95. The front is +z.
 * Each point has one bone and one weight. All turns are exact rotations about a joint, so no part gets thin.
 */
export const PLACED = /* glsl */ `
attribute vec4 aColor;  // square root of the color, w: occlusion
attribute vec4 aRig;    // surface layer, bone, weight, height of the eyes or of a pivot
attribute vec4 aKind;   // x: material kind
attribute vec4 aPlace;  // position and heading
attribute vec4 aTint;   // color, w: 1 for ghosts
attribute vec4 aShape;  // width, height, lean, phase of the steps
attribute vec4 aExtra;  // glow, flash, walk, blink
attribute vec4 aHead;   // turn, nod, tilt, roll of the body
attribute vec4 aLimbs;  // arms, then the lag of the hat and the hem
uniform float uTime;
uniform float uYaw;
struct Pose { vec3 p; vec3 n; };
vec3 spinX(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 spinY(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
vec3 spinZ(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
const vec3 NECK = vec3(0.0, 0.60, 0.0);
Pose posed() {
  Pose o = Pose(position, normal);
  int bone = int(aRig.y + 0.5);
  float w = aRig.z / 255.0;
  float eye = aRig.w / 255.0 * 2.0;
  float t = uTime;
  bool flame = aKind.x > 2.5 && aKind.x < 3.5;
  if (aTint.w < 0.5) {
    // Furniture: 4 is a plant or a flag in the air, 5 is a pendulum below its pivot, 6 is a flame.
    float phase = aPlace.x * 1.7 + aPlace.z;
    if (bone == 4) { o.p.x += sin(t * 1.3 + phase + o.p.y * 1.5) * 0.045 * w; o.p.z += cos(t * 1.1 + phase) * 0.03 * w; }
    if (bone == 5) { o.p.x += (eye - o.p.y) * sin(t * 3.1 + phase) * 0.16 * w; }
    if (flame && bone == 6) {
      o.p.x += sin(t * 11.0 + phase * 5.0 + o.p.y * 9.0) * 0.022 * w; o.p.y += sin(t * 17.0 + phase * 3.0) * 0.03 * w;
    }
    return o;
  }
  float s = sin(aShape.w); float c = cos(aShape.w);
  float walk = aExtra.z;
  float side = bone == 2 || bone == 6 ? -1.0 : 1.0;
  if (bone == 5) { o.p.y = eye + (o.p.y - eye) * (1.0 - 0.92 * aExtra.w); }
  if (bone == 4) {
    // The hat, the horns or the flame bend back when the ghost speeds up.
    float bend = (o.p.y - 0.93) * w;
    o.p.x -= aLimbs.z * bend * 1.5; o.p.z -= aLimbs.w * bend * 1.5;
    o.p.y -= (abs(aLimbs.z) + abs(aLimbs.w)) * bend * 0.35;
    if (flame) { o.p.x += sin(t * 13.0 + aPlace.w + aShape.w + o.p.y * 10.0) * 0.03 * w; o.p.y += sin(t * 19.0 + aShape.w) * 0.02 * w; }
  }
  if (bone == 1 || bone == 4 || bone == 5) {
    vec3 e = aHead.xyz * (bone == 1 ? w : 1.0);
    o.p = spinY(spinZ(spinX(o.p - NECK, e.y), e.z), e.x) + NECK; o.n = spinY(spinZ(spinX(o.n, e.y), e.z), e.x);
  }
  if (bone == 2 || bone == 3) {
    vec3 pivot = vec3(0.25 * side, 0.60, 0.02);
    float up = (bone == 2 ? aLimbs.x : aLimbs.y) * w * side;
    float swing = s * side * walk * 0.55 * w;
    o.p = spinZ(spinX(o.p - pivot, swing), up) + pivot; o.n = spinZ(spinX(o.n, swing), up);
  }
  if (bone == 6 || bone == 7) {
    o.p.z += s * side * 0.12 * walk;
    o.p.y += max(0.0, c * side) * walk * (0.10 - 0.35 * (o.p.z - 0.27));
  } else {
    // The hem is pushed by the legs, trails behind and ripples.
    float hem = 1.0 - smoothstep(0.08, 0.60, position.y);
    float round_ = atan(position.x, position.z);
    o.p.x -= aLimbs.z * hem * 0.55; o.p.z -= aLimbs.w * hem * 0.55;
    o.p += vec3(normal.x, 0.0, normal.z) * sin(t * 3.0 + aShape.w * 2.0 + round_ * 3.0) * 0.014 * hem;
    o.p.z += s * sign(position.x) * 0.045 * walk * hem * smoothstep(-0.1, 0.3, position.z);
    o.p.y += max(0.0, c * sign(position.x)) * 0.035 * walk * hem;
  }
  o.p = spinZ(o.p, aHead.w); o.n = spinZ(o.n, aHead.w);
  return o;
}
vec3 turned(vec3 p, float lean, float yaw) {
  float cl = cos(lean); float sl = sin(lean);
  return spinY(vec3(p.x, p.y * cl + p.z * sl, p.z * cl - p.y * sl), yaw);
}
Pose placed() {
  Pose o = posed();
  float yaw = aPlace.w - uYaw;
  o.p = turned(spinY(o.p * aShape.xyx, yaw), aShape.z, uYaw) + aPlace.xyz;
  o.n = turned(spinY(o.n / aShape.xyx, yaw), aShape.z, uYaw);
  return o;
}
`

/** Material kinds: cloth, matte, metal, glow, polish, stone blocks, carpet. */
export const SURFACE = /* glsl */ `
varying vec3 vPlace;
varying vec3 vWay;
varying vec4 vPaint;
varying vec4 vTone;
varying vec2 vLight;
varying vec2 vTile;
flat varying vec2 vKind;
uniform float uTime;
uniform float uDanger;
uniform vec3 uRunner;
uniform vec3 uTrim;
uniform vec3 uWall;
uniform mediump sampler2DArray uSurfaces;
vec3 sBase; float sRough; float sMetal; float sAo; vec3 sTex; float sGlow; float sCarpet;
void carpet(vec3 q);
// Strength of the relief and of the tone for each layer: linen, walnut, metal, stone, velvet, bark, plaster, leather.
const float RELIEF[8] = float[8](1.5, 0.5, 0.5, 1.3, 1.2, 1.6, 0.7, 1.1);
const float TONE[8] = float[8](0.85, 1.2, 1.1, 1.1, 1.0, 1.1, 0.8, 1.0);
void readSurface() {
  int layer = int(vKind.y + 0.5);
  float kind = vKind.x;
  sTex = texture(uSurfaces, vec3(vTile, float(layer))).rgb;
  float tone = 1.0 + (sTex.x * 2.0 - 1.0) * TONE[layer];
  float cloth = 1.0 - step(0.5, kind);
  float matte = step(0.5, kind) * step(kind, 1.5);
  float metal = step(1.5, kind) * step(kind, 2.5);
  float polish = step(3.5, kind) * step(kind, 4.5);
  sGlow = step(2.5, kind) * step(kind, 3.5);
  sCarpet = step(5.5, kind);
  sBase = mix(vPaint.rgb, vTone.rgb, cloth);
  sAo = vPaint.a;
  sMetal = metal * 0.95;
  float wax = cloth * step(1.5, vKind.y);
  sRough = 0.92 - cloth * 0.14 - wax * 0.34 - polish * 0.56 - metal * 0.60 - matte * 0.04;
  sRough = clamp(sRough + (0.5 - sTex.x) * 0.35, 0.16, 1.0);
  if (kind > 4.5 && kind < 5.5) {
    // Stone blocks: red and green zigzag from joint to joint, blue is the tone.
    float joint = min(min(vPaint.r, 1.0 - vPaint.r), min(vPaint.g, 1.0 - vPaint.g));
    sBase = vec3(0.75, 0.80, 1.0) * vPaint.b * mix(0.25, 1.0, smoothstep(0.02, 0.09, joint));
    sRough = 0.86;
  }
  if (sCarpet > 0.5) { carpet(vPaint.rgb); }
  sBase *= max(tone, 0.12);
}
vec3 bumped() {
  // The directions of the texture come from how position and coordinates change between pixels.
  int layer = int(vKind.y + 0.5);
  vec3 px = dFdx(vPlace); vec3 py = dFdy(vPlace); vec2 ux = dFdx(vTile); vec2 uy = dFdy(vTile);
  vec3 n0 = normalize(vWay);
  vec3 a = cross(py, n0); vec3 b = cross(n0, px);
  vec3 tu = a * ux.x + b * uy.x; vec3 tv = a * ux.y + b * uy.y;
  float size = inversesqrt(max(max(dot(tu, tu), dot(tv, tv)), 1e-12));
  vec2 bump = (sTex.yz * 2.0 - 1.0) * RELIEF[layer];
  return normalize(n0 + (tu * bump.x + tv * bump.y) * size);
}
vec3 ownLight(vec3 n, vec3 v) {
  float cloth = 1.0 - step(0.5, vKind.x);
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6) * vTone.w;
  vec3 c = vTone.rgb * (rim * 0.42 + 0.02 * vTone.w * cloth) + vTone.rgb * vLight.x * (0.22 + rim);
  float flicker = 0.9 + 0.1 * sin(uTime * 11.0 + vPlace.x * 7.0 + vPlace.z * 5.0);
  c += vPaint.rgb * vPaint.rgb * 2.6 * flicker * sGlow;
  c += sCarpet * vec3(1.0, 0.08, 0.03) * uDanger * vPaint.a;
  c += vec3(3.0, 2.8, 2.5) * vLight.y;
  return c;
}
`

/** The woven pattern. q.x runs across the runner, q.y zigzags along it, and q.z at half the speed. */
export const CARPET = /* glsl */ `
void carpet(vec3 q) {
  float across = abs(q.x * 2.0 - 1.0);
  float w = (length(dFdx(vPlace)) + length(dFdy(vPlace))) * 0.7 + 0.004;
  // Border: a cord, a dark band with a row of beads, and a thin line.
  float cord = smoothstep(0.93 - w, 0.93 + w, across);
  float band = smoothstep(0.76 - w, 0.76 + w, across) * (1.0 - cord);
  float bead = 1.0 - smoothstep(0.050 - w, 0.050 + w, length(vec2(across - 0.855, (abs(fract(q.y * 2.0) - 0.5)) * 0.35)));
  float line = 1.0 - smoothstep(0.012, 0.012 + 2.0 * w, abs(across - 0.76));
  // Field: a double lattice around medallions with petals. Every second medallion is a small star.
  float d = abs(across / 0.76 - q.y);
  float lattice = (1.0 - smoothstep(0.045, 0.045 + 2.5 * w, abs(d - 0.05))) * step(across, 0.76);
  vec2 m = vec2(q.x * 2.0 - 1.0, (1.0 - q.y) * 0.69);
  float r = length(m); float turn8 = cos(atan(m.y, m.x) * 8.0);
  float big = smoothstep(0.45, 0.55, q.z);
  float petal = mix(0.17, 0.25, big) + turn8 * mix(0.05, 0.045, big);
  float flower = 1.0 - smoothstep(petal - w, petal + w, r);
  float heart = 1.0 - smoothstep(0.075 - w, 0.075 + w, r);
  float ringed = 1.0 - smoothstep(0.012, 0.012 + 2.0 * w, abs(r - petal * 0.62));
  float gold = clamp(cord + band * bead + line + lattice * 0.42 + flower * (1.0 - heart) * mix(0.25, 0.85, ringed) + heart, 0.0, 1.0);
  float inside = step(across / 0.76, q.y);
  vec3 field = uRunner * mix(0.62, 1.15, inside) * (1.0 - band * 0.62);
  sBase = mix(field, uTrim * 0.78, gold);
  sRough = mix(0.95, 0.42, gold); sMetal = gold * 0.45;
}
`
