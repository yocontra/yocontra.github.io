import { LAMP_COUNT } from './lamps.ts'

/** Half of the part of the floor that the light maps show. */
export const FLOOR_X = 15
export const FLOOR_Z = 12
/** The color of the far mist in the graveyard. */
export const NIGHT_AIR = [0.035, 0.062, 0.095] as const
/** Where the ground of the graveyard ends, behind the dead trees. */
export const YARD_X = 17.2
export const YARD_Z = 14

/**
 * BONES. Every ghost has the same skeleton: neck at 0.60, shoulders at 0.25 and 0.60, hat from 0.95. The front is +z.
 * Each point has one bone and one weight. All turns are exact rotations about a joint, so no part gets thin.
 */
export const PLACED = /* glsl */ `
attribute vec4 aColor;  // square root of the color, w: occlusion
attribute vec4 aRig;    // surface layer, bone, weight, height of the eyes or of a pivot
attribute vec4 aKind;   // x: material kind
attribute vec4 aPlace;  // position and heading
attribute vec4 aTint;   // color, w: 1 for ghosts, 2 for the rainbow ghost, -1 for walls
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
  if (aTint.w < 0.5) {
    // Furniture: 4 is a plant or a flag in the air, 5 is a pendulum below its pivot.
    float phase = aPlace.x * 1.7 + aPlace.z;
    if (bone == 4) { o.p.x += sin(t * 1.3 + phase + o.p.y * 1.5) * 0.045 * w; o.p.z += cos(t * 1.1 + phase) * 0.03 * w; }
    if (bone == 5) { o.p.x += (eye - o.p.y) * sin(t * 3.1 + phase) * 0.16 * w; }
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
    // atan(0, 0) has no value in GLSL. Some GPUs give NaN, and then each triangle at the middle of a model disappears.
    float round_ = position.x == 0.0 && position.z == 0.0 ? 0.0 : atan(position.x, position.z);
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

/**
 * Material kinds: 0 cloth, 1 matte, 2 metal, 3 flame, 4 polish, 6 carpet, 7 wallpaper, 8 tiles,
 * 9 colored glass, 10 night window, 11 mirror, 12 the light behind the door, 13 portrait, 14 globe.
 */
export const SURFACE = /* glsl */ `
varying vec3 vPlace;
varying vec3 vWay;
varying vec4 vPaint;
varying vec4 vTone; varying vec4 vRoom; varying float vHigh;
varying vec2 vLight;
varying vec2 vTile;
flat varying vec2 vKind;
uniform float uTime;
uniform float uDanger;
uniform float uPlain; // 1 on a small screen: ghosts are matte and show their color
uniform vec3 uRunner;
uniform vec3 uTrim;
uniform vec3 uWall;
uniform mediump sampler2DArray uSurfaces;
vec3 sBase; float sRough; float sMetal; float sAo; vec3 sTex; float sGlow; float sCarpet;
void carpet(vec3 q);
void wallpaper();
void glaze();
void painting();
void globeMap();
float sGlass; float misty(vec2 p); vec3 night(vec2 q); vec3 mirrored(vec2 q); vec3 beyond();
// Strength of the relief and of the tone for each layer: linen, walnut, metal, stone, velvet, bark, plaster, leather.
const float RELIEF[8] = float[8](0.9, 0.5, 0.5, 1.3, 1.2, 1.6, 0.7, 1.1);
const float TONE[8] = float[8](0.6, 1.2, 1.1, 1.1, 1.0, 1.1, 0.8, 1.0);
void readSurface() {
  int layer = int(vKind.y + 0.5);
  float kind = vKind.x;
  // Linen has fine threads, so its tile is half as large.
  sTex = texture(uSurfaces, vec3(layer == 0 ? vTile * 2.0 : vTile, float(layer))).rgb;
  float tone = 1.0 + (sTex.x * 2.0 - 1.0) * TONE[layer];
  float cloth = 1.0 - step(0.5, kind);
  float matte = step(0.5, kind) * step(kind, 1.5);
  float metal = step(1.5, kind) * step(kind, 2.5);
  float polish = step(3.5, kind) * step(kind, 4.5);
  sGlow = step(2.5, kind) * step(kind, 3.5);
  sCarpet = step(5.5, kind) * step(kind, 6.5);
  sBase = mix(vPaint.rgb, vTone.rgb, cloth);
  sAo = vPaint.a;
  sMetal = metal * 0.95;
  float wax = cloth * step(1.5, vKind.y);
  sRough = 0.92 - cloth * 0.14 - wax * 0.34 - polish * 0.56 - metal * 0.60 - matte * 0.04;
  sRough = clamp(sRough + (0.5 - sTex.x) * 0.35, 0.16, 1.0);
  if (sCarpet > 0.5) { carpet(vPaint.rgb); }
  sGlass = step(8.5, kind) * step(kind, 12.5);
  if (kind > 6.5 && kind < 7.5) { wallpaper(); }
  if (kind > 7.5 && kind < 8.5) { glaze(); }
  if (kind > 13.5) { globeMap(); tone = mix(1.0, tone, 0.5); }
  else if (kind > 12.5) { painting(); tone = mix(1.0, tone, 0.35); }
  if (sGlass > 0.5) { sRough = 0.10; if (kind > 10.5) { sGlass = 0.0; sGlow = kind > 11.5 ? -3.0 : -2.0; sBase = vec3(0.01); sRough = 0.3; } tone = 1.0; if (kind > 9.5 && kind < 10.5) { sGlass = 0.0; sGlow = -1.0; sBase = vec3(0.004); } }
  sBase *= max(tone, 0.12);
  // Less light reaches a ghost near the floor, so the body gets a form.
  if (vTone.w > 0.5) {
    sBase *= mix(mix(0.50, 0.85, uPlain), 1.10, smoothstep(0.0, 0.85, vHigh));
    // Trim keeps its light and dark, but takes much of the color of the ghost.
    float bright = dot(sBase, vec3(0.3, 0.5, 0.2));
    sBase = mix(sBase, vTone.rgb * (0.35 + 1.3 * bright), uPlain * (1.0 - cloth) * 0.4);
    sRough = mix(sRough, 1.0, uPlain * 0.85);
    sMetal *= 1.0 - uPlain * 0.8;
  }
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
  // Fine hairs on the cloth catch the light at the edge.
  vec3 fuzz = mix(vTone.rgb, vec3(0.75, 0.80, 1.0), 0.28 * (1.0 - uPlain)) * (0.75 + 0.5 * sTex.x);
  vec3 c = fuzz * rim * mix(0.30, 0.50, cloth) + vTone.rgb * vLight.x * (0.22 + rim);
  c += vTone.rgb * vTone.w * uPlain * 0.16;
  float flicker = 0.9 + 0.1 * sin(uTime * 11.0 + vPlace.x * 7.0 + vPlace.z * 5.0);
  if (sGlow > 0.5) {
    vec3 shine_ = vPaint.rgb * vPaint.rgb * vec3(2.3, 1.75, 1.3) * flicker;
    // Ghost light moves behind the glass like mist.
    if (vPaint.y > vPaint.x * 1.5) { shine_ *= 0.35 + 1.9 * misty(vec2(vPlace.x + vPlace.z, vPlace.y * 1.4) * 2.6 - vec2(uTime * 0.12, uTime * 0.35)); }
    c += shine_;
  }
  if (sGlow < -2.5) { c += beyond(); }
  else if (sGlow < -1.5) { c += mirrored(vTile); }
  else if (sGlow < -0.5) { c += night(vTile) * (0.35 + vPaint.rgb); }
  c += sCarpet * vec3(1.0, 0.08, 0.03) * uDanger * vPaint.a;
  c += vPaint.rgb * vPaint.rgb * sGlass * 1.1;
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
  sBase = mix(field, uTrim * mix(0.40, 0.70, cord), gold);
  sRough = mix(0.95, 0.62, gold); sMetal = gold * 0.25;
}
`

/** Walls: a damask pattern in the color of the room, and glazed tiles. The coordinates are units on the wall. */
export const WALLS = /* glsl */ `
float leafShape(vec2 p, vec2 at, float turn, vec2 size) {
  p -= at; float c = cos(turn); float s = sin(turn); p = vec2(p.x * c + p.y * s, p.y * c - p.x * s) / size;
  return length(vec2(p.x / max(0.15, 1.0 - p.y * p.y * 0.6), p.y)) - 1.0;
}
void wallpaper() {
  vec2 q = vTile / vec2(0.80, 1.16);
  q.y += 0.5 * mod(floor(q.x), 2.0);
  vec2 c = vec2(abs(fract(q.x) - 0.5), fract(q.y) - 0.5);
  float d = leafShape(c, vec2(0.0, 0.16), 0.0, vec2(0.085, 0.20));
  d = min(d, leafShape(c, vec2(0.155, 0.10), -0.62, vec2(0.060, 0.17)));
  d = min(d, leafShape(c, vec2(0.215, -0.08), -1.10, vec2(0.050, 0.15)));
  d = min(d, leafShape(c, vec2(0.0, -0.15), 0.0, vec2(0.055, 0.15)));
  d = min(d, leafShape(c, vec2(0.115, -0.22), 0.75, vec2(0.040, 0.12)));
  // A frame of two curves that meet above and below each flower.
  float ogee = abs(c.x - (0.27 + 0.20 * cos(c.y * 6.2832))) / 0.020 - 1.0;
  float w = fwidth(q.x) * 7.0 + 0.02;
  float ink = max(1.0 - smoothstep(-w, w, d * 0.7), (1.0 - smoothstep(-w, w * 2.0, ogee)) * 0.75);
  ink *= 1.0 - smoothstep(0.35, 1.1, w);
  float stripe = 0.94 + 0.06 * sin(vTile.x * 180.0) * (1.0 - smoothstep(0.004, 0.02, fwidth(vTile.x)));
  sBase = uWall * mix(1.0, 2.1, ink) * stripe;
  sRough = mix(0.86, 0.46, ink);
}
float oval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float inked(float d, float w) { return 1.0 - smoothstep(-w, w, d); }
/** A portrait in oil: a ghost in good clothes, lit from the left. The number of the picture selects the person. */
void painting() {
  float id = floor(vTile.x * 0.5); vec2 q = vec2(vTile.x - id * 2.0, vTile.y) - 0.5;
  q = vec2(q.x * 0.76, q.y + 0.03) * 0.86;
  float w = fwidth(q.y) + 0.004;
  // Strokes of the brush: they pull the shapes a little and give the paint its grain.
  vec2 stroke = vec2(misty(q * vec2(26.0, 9.0) + id * 7.0), misty(q * vec2(9.0, 30.0) + id * 3.0 + 5.0)) - 0.5;
  float brush = clamp(misty(vec2(q.x * 95.0 + q.y * 40.0, q.y * 22.0 - q.x * 14.0) + stroke * 3.0), 0.0, 1.0);
  vec2 flat_ = q;
  q += stroke * 0.016;
  float hue = mod(id, 3.0);
  vec3 back = hue < 0.5 ? vec3(0.085, 0.050, 0.026) : hue < 1.5 ? vec3(0.030, 0.055, 0.045) : vec3(0.050, 0.030, 0.055);
  vec3 coat = hue < 0.5 ? vec3(0.19, 0.022, 0.030) : hue < 1.5 ? vec3(0.030, 0.060, 0.15) : vec3(0.055, 0.11, 0.055);
  vec3 c = back * (1.9 - 2.2 * length(q - vec2(-0.12, 0.10)));
  // A curtain on the right side.
  float fold = 0.5 + 0.5 * sin(q.x * 62.0 + q.y * 5.0);
  c = mix(c, coat * (0.25 + 0.55 * fold), smoothstep(0.27, 0.33, q.x + 0.10 * q.y * q.y) * 0.8);
  // The sheet that falls over the head, then the coat over it, then the collar and a bow.
  float lit = (1.0 - smoothstep(-0.20, 0.24, q.x)) * 0.72 + 0.28;
  float sheet = min(oval(q - vec2(0.0, 0.07), vec2(0.185, 0.215)), max(abs(q.x) - 0.185 - 0.10 * max(0.05 - q.y, 0.0), abs(q.y + 0.12) - 0.18));
  float crease = 0.92 + 0.08 * sin(q.x * 70.0) * (1.0 - smoothstep(-0.15, 0.05, q.y));
  c = mix(c, vec3(0.60, 0.64, 0.66) * lit * crease * (0.92 + 0.08 * brush), inked(sheet, w));
  float body = oval(q - vec2(0.0, -0.53), vec2(0.37, 0.36));
  c = mix(c, coat * (0.7 + 1.3 * (1.0 - smoothstep(-0.28, 0.24, q.x + q.y * 0.3))), inked(body, w));
  float lapel = abs(abs(q.x) - (-0.18 - q.y) * 0.45) - 0.013;
  c = mix(c, vec3(0.50, 0.32, 0.10), inked(max(lapel, body), w) * step(q.y, -0.18));
  c = mix(c, vec3(0.60, 0.58, 0.50) * lit, inked(oval(q - vec2(0.0, -0.165), vec2(0.155, 0.040)), w));
  c = mix(c, coat * 2.0, inked(min(oval(q - vec2(-0.055, -0.185), vec2(0.056, 0.034)), oval(q - vec2(0.055, -0.185), vec2(0.056, 0.034))), w));
  vec2 eye = vec2(abs(q.x + 0.012) - 0.058, q.y - 0.115);
  c = mix(c, vec3(0.012, 0.010, 0.016), inked(oval(eye, vec2(0.024, 0.042)), w));
  c = mix(c, vec3(0.8), inked(oval(vec2(abs(q.x + 0.022) - 0.058, q.y - 0.130), vec2(0.007, 0.009)), w));
  c = mix(c, vec3(0.05, 0.03, 0.04), inked(abs(oval(q - vec2(-0.012, 0.045), vec2(0.030, 0.016))) - 0.003, w) * step(q.y, 0.045));
  // A bowler hat, a crown or a lace cap.
  if (hue < 0.5) { c = mix(c, vec3(0.028, 0.022, 0.026) * (1.0 + lit), inked(min(oval(q - vec2(0.0, 0.225), vec2(0.21, 0.024)), max(oval(q - vec2(0.0, 0.225), vec2(0.13, 0.15)), 0.225 - q.y)), w)); }
  else if (hue < 1.5) { float spike = 0.25 + 0.085 * abs(fract(q.x * 13.0) * 2.0 - 1.0); c = mix(c, vec3(0.75, 0.48, 0.14) * lit, inked(max(abs(q.x) - 0.115, max(q.y - spike, 0.225 - q.y)), w)); }
  else { c = mix(c, vec3(0.50, 0.44, 0.42) * lit, inked(max(oval(q - vec2(0.0, 0.17), vec2(0.19, 0.16 + 0.012 * sin(atan(q.y - 0.17, q.x) * 18.0))), 0.19 - q.y), w)); }
  // Old varnish: warm, dark at the edges, with fine cracks.
  float far = length(flat_ * vec2(1.25, 1.0));
  c = mix(c, vec3(dot(c, vec3(0.35, 0.5, 0.15))) * vec3(1.15, 0.92, 0.60), 0.22);
  float crack = abs(misty(flat_ * 34.0 + id) - 0.5) + abs(misty(flat_ * 11.0) - 0.5) * 0.5;
  sBase = c * (0.70 + 0.55 * brush) * (1.12 - 1.35 * far * far) * (0.78 + 0.22 * smoothstep(0.0, 0.035, crack)); sRough = 0.24 + 0.22 * brush;
}
float misty(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
/** An old map of the earth: land in faded inks with dark coasts, a green sea with wave lines, and a net of thin lines. */
void globeMap() {
  float lon = vTile.x * 6.2832; float lat = (vTile.y - 0.5) * 3.1416;
  vec3 d = vec3(cos(lon) * cos(lat), sin(lon) * cos(lat), sin(lat));
  vec2 a = d.xy * 1.5 + d.z * 1.1 + 4.3; vec2 b = d.yz * 1.7 - d.x * 0.8 + 9.1;
  float h = misty(a) * 0.36 + misty(b) * 0.36 + misty(a * 2.7 + b) * 0.17 + misty(b * 6.1 + a) * 0.08 + misty(a * 13.0) * 0.04 - 0.49;
  float w = fwidth(h) + 0.003;
  float land = smoothstep(-w, w, h);
  float zone = misty(a * 1.9 + 31.0);
  vec3 ink = zone < 0.38 ? vec3(0.40, 0.20, 0.065) : zone < 0.56 ? vec3(0.42, 0.31, 0.10) : vec3(0.20, 0.23, 0.075);
  vec3 sea = vec3(0.045, 0.125, 0.125) * (0.85 + 0.3 * misty(b * 3.0));
  sea *= 1.0 + 0.5 * smoothstep(0.6, 1.0, sin(h * 210.0)) * smoothstep(-0.075, -0.01, h);
  vec3 c = mix(sea, ink * (0.8 + 0.5 * misty(a * 9.0)), land);
  c = mix(c, vec3(0.035, 0.018, 0.010), (1.0 - smoothstep(0.004, 0.004 + w * 1.6, abs(h))) * 0.9);
  c = mix(c, vec3(0.52, 0.46, 0.34), smoothstep(1.22, 1.30, abs(lat) + 0.10 * misty(a * 5.0)));
  vec2 net = abs(fract(vec2(vTile.x * 24.0, vTile.y * 12.0)) - 0.5); vec2 e = fwidth(vec2(vTile.x * 24.0, vTile.y * 12.0));
  vec2 line = smoothstep(0.5 - e * 1.3, vec2(0.5), net) * step(e, vec2(0.35));
  c = mix(c, vec3(0.30, 0.20, 0.08), max(line.x * step(abs(lat), 1.35), line.y) * 0.42);
  sBase = c; sRough = 0.30;
}
void glaze() {
  vec2 q = vTile / vec2(0.40, 0.20);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 f = fract(q); vec2 id = floor(q);
  vec2 e = min(f, 1.0 - f) * vec2(2.0, 1.0);
  float w = fwidth(q.y) + 0.01;
  float body = smoothstep(0.03, 0.05 + w, min(e.x, e.y));
  float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
  sBase = mix(vec3(0.10, 0.095, 0.09), uWall * (0.75 + 0.5 * r), body);
  sRough = mix(0.9, 0.16 + 0.1 * r, body);
}
`

/**
 * Light of the wall lamps, fires and windows. It is soft and has no highlights, so that sixteen of them stay cheap.
 * Moonlight also falls through each window and draws its panes on the floor.
 */
export const GLOWS = 16
export const MOONS = 6
export const ROOMLIGHT = /* glsl */ `
uniform vec4 uGlowAt[${GLOWS}];
uniform vec3 uGlowColor[${GLOWS}];
uniform int uGlows;
vec3 roomLight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < uGlows; i++) {
    vec3 d = uGlowAt[i].xyz - p;
    float f = clamp(1.0 - dot(d, d) * uGlowAt[i].w, 0.0, 1.0);
    if (f > 0.0) { sum += uGlowColor[i] * f * f * clamp(dot(n, normalize(d)) * 0.7 + 0.3, 0.0, 1.0); }
  }
  return sum;
}
`

/** Moonlight through the windows, for the floor only. */
export const MOONLIGHT = /* glsl */ `
uniform vec4 uMoonAt[${MOONS}];
uniform vec3 uMoonColor;
uniform int uMoons;
uniform float uStained;
/** Window light on the floor. It stays cool on a warm floor. */
vec3 moonLight(vec3 p) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < uMoons; i++) {
    // The wall stands at xy and looks along zw. Light falls into the room at a slant.
    vec2 d = p.xz - uMoonAt[i].xy;
    float far = dot(d, uMoonAt[i].zw) - p.y * 0.8;
    float side = dot(d, vec2(uMoonAt[i].w, -uMoonAt[i].z)) + far * 0.28;
    vec2 q = vec2(side / 0.92 * 0.5 + 0.5, (far - 0.7) / 3.7);
    if (q.x < -0.1 || q.x > 1.1 || q.y < -0.1 || q.y > 1.1) { continue; }
    float soft = 0.03 + 0.09 * q.y;
    vec2 edge = smoothstep(vec2(-soft), vec2(soft), q) * smoothstep(vec2(-soft), vec2(soft), 1.0 - q);
    vec2 cell = q * vec2(3.0, 5.0);
    vec2 bar = abs(fract(cell) - 0.5);
    vec2 pane = 1.0 - smoothstep(vec2(0.5 - 0.05 - soft * vec2(1.6, 1.2)), vec2(0.5 + soft * 0.4), bar) * 0.8;
    vec3 tint = vec3(1.0);
    if (uStained > 0.5) {
      float h = fract(sin(dot(floor(cell), vec2(12.9, 78.2))) * 437.5);
      tint = 1.7 * (h < 0.33 ? vec3(1.0, 0.2, 0.16) : h < 0.66 ? vec3(0.2, 0.36, 1.0) : vec3(1.0, 0.65, 0.16));
    }
    sum += uMoonColor * tint * edge.x * edge.y * pane.x * pane.y * (1.0 - 0.6 * q.y);
  }
  return sum;
}
`

/**
 * The night around the house: a panorama of moonlit clouds. The stars, the moon and the trees are drawn on
 * top of it, so that they stay sharp on each screen. The moon stands ahead and to one side of the camera.
 */
export const SKY = /* glsl */ `
uniform sampler2D uSky;
uniform vec2 uSkyTurn; // sine and cosine of the way the camera looks
uniform vec2 uSkyMoon; // to the side and up, in radians
float skyBump(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 127.1) * 437.5), fract(sin((i + 1.0) * 127.1) * 437.5), f); }
float skyDot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float skySoft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(skyDot(i), skyDot(i + vec2(1.0, 0.0)), f.x), mix(skyDot(i + vec2(0.0, 1.0)), skyDot(i + vec2(1.0)), f.x), f.y); }
/** The side and the height of a direction, in radians, seen from the camera. */
vec2 skyWay(vec3 d) { return vec2(atan(d.x * uSkyTurn.y - d.z * uSkyTurn.x, -d.x * uSkyTurn.x - d.z * uSkyTurn.y), asin(clamp(d.y, -1.0, 1.0))); }
vec3 skyAt(vec2 a, float time) {
  vec2 m = a - uSkyMoon;
  // The camera sees only a low strip of the sky. Clouds of a third of their size fill it.
  float side = abs(mod(m.x * 6.0 / 6.2831853 + 1.5, 2.0) - 1.0); // turned around at the edges of the picture
  vec3 c = textureLod(uSky, vec2(side, clamp((m.y * 3.0 + 0.36) / 1.5707963, 0.002, 0.998)), 0.0).rgb;
  float clear = 1.0 - smoothstep(0.035, 0.075, c.g);
  c *= clamp(0.45 + 5.0 * c.g, 0.5, 1.55); // deep blue between bright clouds
  if (clear > 0.0) {
    vec2 grid = a * 70.0; vec2 star = fract(grid) - 0.5; float luck = skyDot(floor(grid));
    c += vec3(0.8, 0.9, 1.1) * clear * step(0.80, luck) * (1.0 - smoothstep(0.015, 0.075, length(star + (luck - 0.90) * 3.5))) * (0.65 + 0.35 * sin(time * 2.0 + luck * 90.0)) * (0.4 + 6.0 * fract(luck * 77.0) * (luck - 0.80));
  }
  float far = length(m);
  c += vec3(0.14, 0.19, 0.26) * exp(-far * far * 420.0);
  if (far < 0.0265) {
    float seas = skySoft(m * 100.0 + 3.0) * 0.6 + skySoft(m * 215.0) * 0.4;
    c = mix(c, vec3(2.05, 1.94, 1.64) * (0.62 + 0.50 * smoothstep(0.3, 0.62, seas)), 1.0 - smoothstep(0.0255, 0.0265, far));
  }
  if (a.y > 0.042) return c; // the highest hill
  float hills = 0.010 + 0.018 * skyBump(a.x * 9.0) + 0.009 * skyBump(a.x * 41.0) + 0.004 * skyBump(a.x * 163.0);
  float trees = 0.002 + 0.015 * skyBump(a.x * 7.0 + 9.0) + 0.011 * skyBump(a.x * 47.0 + 3.0) + 0.006 * skyBump(a.x * 211.0);
  c = mix(c, vec3(0.040, 0.088, 0.140), 1.0 - smoothstep(hills - 0.0005, hills + 0.001, a.y));
  c = mix(c, vec3(0.014, 0.032, 0.052), 1.0 - smoothstep(trees - 0.0005, trees + 0.001, a.y));
  return mix(c, vec3(${NIGHT_AIR.join(', ')}), 1.0 - smoothstep(-0.03, 0.004, a.y));
}
`

/** What the windows show: the same sky, behind old glass. */
export const NIGHT = /* glsl */ `
${SKY}
float bump1(float x) { return skyBump(x); }
vec3 night(vec2 q) {
  vec3 d = vPlace - cameraPosition;
  vec2 a = skyWay(normalize(d));
  // The camera of a level looks down. The glass still shows the sky at the height of the pane.
  a.y = max(a.y, (q.y - 1.25) / length(d));
  vec3 c = skyAt(a, uTime) * 1.25;
  // Old glass is not flat: each pane catches the light in its own way.
  vec2 cell = floor((q - vec2(0.70, 0.72)) / vec2(0.60, 0.655));
  float r = fract(sin(dot(cell, vec2(41.3, 289.1))) * 911.0);
  c *= 0.96 + 0.08 * r;
  c += vec3(0.05, 0.07, 0.10) * smoothstep(0.55, 1.0, sin((q.x * 1.6 + q.y) * 1.9 + r * 0.7));
  // The candles of the room shine back from the glass.
  c += vec3(0.20, 0.085, 0.02) * (1.0 - smoothstep(0.6, 3.2, q.y)) * (0.6 + 0.2 * r) * 0.35;
  return c;
}
/** How far a place is outside the opening: the round arch of the door, or the pointed arch of the gate, which is green. */
float corridor(vec2 q) {
  if (vPaint.y > vPaint.z) { return q.y > 0.72 ? length(vec2(abs(q.x) + 0.22, q.y - 0.72)) - 1.08 : abs(q.x) - 0.86; }
  return q.y > 1.28 ? length(q - vec2(0.0, 1.28)) - 0.80 : abs(q.x) - 0.80;
}
/** The light behind the door: slow veils that rise, and a bright heart. Ghosts go to rest there. */
vec3 beyond() {
  // A corridor of light: follow the view until it meets the walls or the floor.
  vec2 p = vec2(vTile.x - 1.6, vTile.y);
  vec3 v = normalize(vPlace - cameraPosition); vec3 n = normalize(vWay);
  vec2 way = vec2(dot(v, normalize(cross(vec3(0.0, 1.0, 0.0), n))), v.y) / max(0.22, -dot(v, n));
  float deep = 2.6; vec2 q = p;
  for (int i = 0; i < 13; i++) {
    float d = float(i) * 0.2;
    q = p + way * d;
    float wall = corridor(q);
    if (max(wall, 0.03 - q.y) > 0.0) { deep = d; break; }
  }
  // Halve the last step until the place is exact.
  float cut = 0.1; deep -= deep < 2.6 ? 0.1 : 0.0;
  for (int i = 0; i < 6; i++) {
    q = p + way * deep; cut *= 0.5;
    float wall = corridor(q);
    if (deep < 2.55) { deep += max(wall, 0.03 - q.y) > 0.0 ? -cut : cut; }
  }
  float t = uTime;
  float veil = bump1(q.x * 3.1 + 1.7 * bump1(q.y * 1.9 - t * 0.55) + t * 0.10) * bump1(deep * 4.0 - t * 0.9 + q.x * 2.0);
  float glow = 1.0 - exp(-deep * 0.95);
  float ring = smoothstep(0.80, 1.0, cos(deep * 10.5)) * step(deep, 2.5);
  vec3 c = mix(vec3(0.012, 0.035, 0.10), vec3(0.42, 0.86, 1.25), glow * glow);
  c += vec3(0.16, 0.34, 0.60) * veil * (0.3 + glow);
  c *= 1.0 - ring * 0.35;
  c += vec3(1.0, 0.98, 0.85) * exp(-dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)) * 2.6) * 0.32;
  // The way in is a deep green mist. Only the way out turns red.
  if (vPaint.y > vPaint.z) { return c.xzy * vec3(0.30, 0.62, 0.52) * (0.35 + 1.1 * veil); }
  return mix(c, vec3(1.0, 0.16, 0.07) * (0.25 + veil + glow), uDanger * 0.8);
}
/** An old mirror: the dark other side of the room, a far window and candle light, and a silver edge that has gone cloudy. */
vec3 mirrored(vec2 q) {
  vec2 p = q - vec2(1.6, 3.3);
  float shift = (cameraPosition.x * vWay.z - cameraPosition.z * vWay.x) * 0.02;
  vec3 c = mix(vec3(0.055, 0.040, 0.040), vec3(0.030, 0.034, 0.062), smoothstep(-1.2, 1.2, p.y));
  c += vec3(0.50, 0.25, 0.09) * exp(-dot(p - vec2(-0.42 + shift, -0.55), p - vec2(-0.42 + shift, -0.55)) * 5.0) * 0.55;
  c += vec3(0.50, 0.25, 0.09) * exp(-dot(p - vec2(0.50 + shift, -0.75), p - vec2(0.50 + shift, -0.75)) * 8.0) * 0.40;
  vec2 w = abs(p - vec2(0.22 + shift, 0.36)) / vec2(0.21, 0.44);
  float open_ = (1.0 - smoothstep(0.92, 1.04, max(w.x, w.y))) * smoothstep(0.02, 0.10, abs(w.x)) * smoothstep(0.02, 0.06, abs(fract(w.y * 1.5) - 0.5));
  c += vec3(0.10, 0.20, 0.36) * open_;
  c += vec3(0.055, 0.065, 0.085) * smoothstep(0.35, 0.9, sin((p.x + p.y * 0.55) * 3.1 + 0.8));
  float worn = bump1(p.x * 7.0 + p.y * 3.0) * bump1(p.y * 9.0 - p.x * 2.0);
  return c * (0.8 + 0.35 * worn) + vec3(0.03, 0.028, 0.022) * worn;
}
`

export const NOISE = /* glsl */ `
// No sine: its last digits are not the same on each GPU, and the mist would differ.
float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float soft(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1.0, 0.0)), f.x), mix(grain(i + vec2(0.0, 1.0)), grain(i + 1.0), f.x), f.y);
}
`

/** The last step of each pixel: film colors, then dark corners. There are no passes over the full screen. */
export const FINISH_PARS = /* glsl */ `
uniform vec2 uScreen; // one pixel, as a part of the screen
float corners() { return (1.0 - smoothstep(0.2237, 0.8, distance(gl_FragCoord.xy * uScreen, vec2(0.5)) * 0.83)); }
`
export const FINISH = /* glsl */ `
#include <tonemapping_fragment>
gl_FragColor.rgb *= corners();
`

/** The sky behind everything, for a place without walls. */
export const SKY_VERTEX =
  'varying vec3 vSky; uniform vec3 uSkyRight; uniform vec3 uSkyUp; uniform vec3 uSkyAhead;\nvoid main() { vSky = uSkyAhead + uSkyRight * position.x + uSkyUp * position.y; gl_Position = vec4(position.xy, 1.0, 1.0); }'
export const SKY_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uSkyEdge; // height of the camera over its distance to the end of the ground
varying vec3 vSky;
${SKY}
${FINISH_PARS}
void main() {
  vec2 a = skyWay(normalize(vSky));
  a.y += atan(uSkyEdge * cos(a.x)); // the camera looks down, so the sky stands on the end of the ground
  gl_FragColor = vec4(skyAt(a, uTime), 1.0);
  ${FINISH}
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; // no bands
}`

/** A shaft of moonlight from each window to its place on the floor, with slow dust in it. */
export const SHAFT_VERTEX = /* glsl */ `
attribute vec3 aEnd; // across, along, number of the window
uniform vec4 uMoonAt[${MOONS}];
uniform int uMoons;
varying vec2 vAt;
varying float vWho;
void main() {
  int i = int(aEnd.z + 0.5);
  vec4 m = uMoonAt[i];
  vec3 side = vec3(m.w, 0.0, -m.z);
  vec3 from = vec3(m.x, 2.9, m.y) + vec3(m.z, 0.0, m.w) * 0.12;
  vec3 to = vec3(m.x, 0.0, m.y) + vec3(m.z, 0.0, m.w) * 2.75 - side * 0.77;
  vec3 at = mix(from, to, aEnd.y);
  // The sheet turns to the camera, so that the shaft has a body from each side.
  vec3 wide = normalize(cross(to - from, cameraPosition - at));
  at += wide * aEnd.x * mix(1.0, 1.5, aEnd.y);
  gl_Position = i < uMoons ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  vAt = aEnd.xy; vWho = aEnd.z;
}`
export const SHAFT_FRAGMENT = /* glsl */ `
uniform vec3 uMoonColor;
uniform float uTime;
varying vec2 vAt;
varying float vWho;
${NOISE}
void main() {
  float edge = 1.0 - smoothstep(0.35, 1.0, abs(vAt.x));
  float ray = 0.55 + 0.45 * soft(vec2(vAt.x * 5.0 + vWho * 9.0, uTime * 0.06)) * smoothstep(0.10, 0.35, abs(fract(vAt.x * 1.5 + 0.5) - 0.5));
  float dust = 0.7 + 0.6 * soft(vec2(vAt.x * 4.0 + uTime * 0.05, vAt.y * 5.0 - uTime * 0.07 + vWho * 5.0));
  float fade = smoothstep(0.0, 0.12, vAt.y) * (1.0 - smoothstep(0.55, 1.0, vAt.y));
  gl_FragColor = vec4(uMoonColor * edge * ray * dust * fade * 0.11, 0.0);
  ${FINISH}
  #include <colorspace_fragment>
}`

/** The ground outside gets lost in the night mist. */
export const MIST = /* glsl */ `
uniform float uTime;
varying vec3 vMist;
${NOISE}
void main() {
  vec2 p = vMist.xz * 0.22 + vec2(uTime * 0.035, uTime * 0.012);
  float n = soft(p) * 0.55 + soft(p * 2.3 - uTime * 0.03) * 0.30 + soft(p * 5.1 + uTime * 0.02) * 0.15;
  // Thin over the play field, thick at the edge of the yard.
  float edge = max(smoothstep(5.0, 11.5, abs(vMist.x)), smoothstep(3.2, 8.5, abs(vMist.z)));
  float end = smoothstep(-${YARD_X.toFixed(1)}, -${(YARD_X - 3).toFixed(1)}, vMist.x) * smoothstep(-${YARD_Z.toFixed(1)}, -${(YARD_Z - 3).toFixed(1)}, vMist.z);
  float a = smoothstep(0.36, 0.80, n) * mix(0.16, 0.62, edge) * end;
  gl_FragColor = vec4(vec3(0.21, 0.34, 0.44), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * Light of the candles and the reflections of the room. All candles share one highlight, from the direction
 * where most of their light comes from.
 */
export const CANDLE_SUM = /* glsl */ `
uniform vec4 uLampAt[${LAMP_COUNT}]; // place, then 1 / reach
uniform vec3 uLampColor[${LAMP_COUNT}];
struct Candles { vec3 sum; vec3 all; vec3 way; };
Candles candlesAt(vec3 p, vec3 n) {
  Candles c = Candles(vec3(0.0), vec3(0.0), vec3(0.0));
  for (int i = 0; i < ${LAMP_COUNT}; i++) {
    vec3 d = uLampAt[i].xyz - p;
    float far2 = dot(d, d);
    float edge = far2 * uLampAt[i].w * uLampAt[i].w;
    if (edge >= 1.0) { continue; }
    edge = 1.0 - edge * edge;
    float power = edge * edge / max(far2, 0.01);
    vec3 l = d * inversesqrt(far2);
    vec3 light = uLampColor[i] * power;
    c.sum += light * max(dot(n, l), 0.0);
    c.all += light; c.way += l * (light.r + light.g + light.b);
  }
  return c;
}
`
export const CANDLES = /* glsl */ `
${CANDLE_SUM}
uniform samplerCube uRoom;
void shine(Candles c, vec3 n, vec3 v, vec3 color, float rough, float metal, inout ReflectedLight light) {
  vec3 dull = color * (1.0 - metal);
  vec3 polish = mix(vec3(0.04), color, metal);
  light.directDiffuse += dull * c.sum;
  float a = rough * rough; float a2 = a * a;
  vec3 l = normalize(c.way + vec3(0.0, 1e-4, 0.0)); vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.0); float lh = max(dot(l, h), 0.1);
  float q = nh * nh * (a2 - 1.0) + 1.0;
  light.directSpecular += c.all * polish * max(dot(n, l), 0.0) * a2 / (q * q * lh * lh * (rough * 4.0 + 2.0));
  // The room: a blurred look for the dull part, and a sharper one for polish and metal.
  float nv = max(dot(n, v), 0.0);
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float k = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * k + r.zw;
  light.indirectDiffuse += dull * textureLod(uRoom, n, 5.5).rgb * 0.75;
  light.indirectSpecular += (polish * ab.x + ab.y) * textureLod(uRoom, reflect(-v, n), clamp(7.0 + 2.0 * log2(1.16 * rough), 0.0, 6.0)).rgb * 0.75;
}
`

/** The soft dark place under a ghost or a piece of furniture, so that it stands on the ground and does not float. */
export const CONTACT_VERTEX = /* glsl */ `
attribute vec2 aCorner;
attribute vec2 aFoot; // half the size of the place that the model covers
attribute vec4 aPlace;
attribute vec4 aShape;
attribute vec4 aTint;
varying vec2 vAt;
varying float vDark;
void main() {
  float up = aPlace.y;
  float ghost = step(0.5, aTint.w);
  float ground = up > 0.04 ? 0.078 : 0.012;
  vec2 q = aCorner * aFoot * aShape.x;
  float s = sin(aPlace.w); float c = cos(aPlace.w);
  vec3 at = vec3(aPlace.x + q.x * c + q.y * s, ground, aPlace.z + q.y * c - q.x * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  vAt = aCorner;
  vDark = mix(0.85, 0.62, ghost) * (1.0 - smoothstep(0.02, 0.55, up - ground));
}`
export const CONTACT_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying float vDark;
void main() {
  float a = clamp(1.0 - dot(vAt, vAt), 0.0, 1.0);
  gl_FragColor = vec4(0.010, 0.004, 0.012, vDark * a * a * (3.0 - 2.0 * a));
}`

/** The fire and the soft glow of each flame of a model. It follows the pose of the model. */
export const FIRE_VERTEX = /* glsl */ `
uniform vec3 uRight;
uniform vec3 uUp;
attribute vec2 aCorner;
attribute vec3 aFire; // height, a number of its own, 1 for ghost fire
varying vec2 vAt;     // in heights of the flame, from the wick
varying vec3 vFlame;  // seed, wildness, 1 for ghost fire
varying float vGlow;
uniform float uGloom;
// Each flame goes out at its own time.
float burning(vec4 at) { return 1.0 - clamp(uGloom * 2.0 - fract(at.x * 0.37 + at.z * 0.71), 0.0, 1.0); }
void main() {
  Pose q = placed();
  float alive = burning(aPlace);
  float tall = max(aFire.x * aShape.y * alive, 0.001);
  float room = 0.10 + tall * 2.0; // space for the glow and the bloom
  vec3 at = q.p + (uRight * aCorner.x + uUp * aCorner.y) * room;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  // A little nearer, so that the wax does not cut the fire.
  vec4 near = projectionMatrix * viewMatrix * vec4(at + normalize(cameraPosition - at) * (0.10 + tall * 0.12), 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w;
  vAt = vec2(aCorner.x * room, aCorner.y * room + step(0.0, aCorner.y) * tall) / tall;
  // A ghost walks, so its number may only change slowly.
  float seed = aTint.w > 0.5 ? aFire.y * 40.0 + (aPlace.x + aPlace.z) * 0.6 : fract(aFire.y + aPlace.x * 1.37 + aPlace.z * 2.11) * 40.0;
  vFlame = vec3(seed, smoothstep(0.34, 0.62, aFire.x), aFire.z);
  vGlow = (0.92 + 0.08 * sin(uTime * 11.0 + aPlace.x * 7.0 + aPlace.z * 5.0)) * alive;
}`
/** The flame again, upside down in the polished floor. It is long and soft, because the floor is not a perfect mirror. */
export const GLINT_VERTEX = /* glsl */ `
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uPolish;
uniform float uGloom;
attribute vec2 aCorner;
attribute vec3 aFire;
varying vec2 vAt;
varying vec3 vShine;
void main() {
  Pose q = placed();
  float tall = aFire.x * aShape.y;
  vec3 at = vec3(q.p.x, -q.p.y, q.p.z);
  float high = q.p.y;
  at += uRight * aCorner.x * (0.07 + tall * 0.42 + high * 0.03) + uUp * aCorner.y * (0.12 + tall * 0.6 + high * 0.10);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  // It lies on the floor, so things that stand in front of that place hide it.
  vec3 way = at - cameraPosition;
  vec4 on = projectionMatrix * viewMatrix * vec4(cameraPosition + way * (cameraPosition.y - 0.02) / max(0.1, -way.y), 1.0);
  gl_Position.z = on.z / on.w * gl_Position.w;
  if (uPolish == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); } // the ground outside has no polish
  float slant = 1.0 - clamp(-normalize(way).y, 0.0, 1.0);
  vAt = aCorner;
  vShine = (aFire.z > 0.5 ? vec3(0.10, 0.75, 0.42) : vec3(1.0, 0.46, 0.13)) * uPolish * (1.0 - uGloom) * (0.20 + 1.5 * slant * slant * slant)
    * (0.9 + 0.1 * sin(uTime * 11.0 + aPlace.x * 7.0 + aPlace.z * 5.0)) / (1.0 + high * 0.25);
}`
export const GLINT_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vShine;
void main() {
  float a = clamp(1.0 - dot(vAt, vAt), 0.0, 1.0);
  float core = clamp(1.0 - dot(vAt * vec2(2.6, 1.5), vAt * vec2(2.6, 1.5)), 0.0, 1.0);
  gl_FragColor = vec4(vShine * (a * a * a * 0.45 + core * core), 0.0);
  ${FINISH}
  #include <colorspace_fragment>
}`
export const FIRE_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vAt;
varying vec3 vFlame;
varying float vGlow;
${NOISE}
void main() {
  float wild = vFlame.y; float t = uTime * mix(1.5, 2.3, wild) + vFlame.x; vec2 p = vAt;
  // Hot air rises: the noise moves up, bends the flame more near the tip, and tears it there.
  float up = clamp(p.y, 0.0, 1.3);
  float bend = soft(vec2(vFlame.x, p.y * 1.6 - t * 1.6)) - 0.5;
  float curl = soft(vec2(p.x * 5.0 + vFlame.x, p.y * 4.2 - t * 2.6)) - 0.5;
  p.x += (bend * mix(0.16, 0.42, wild) + curl * mix(0.03, 0.22, wild)) * up;
  float reach = 1.0 + 0.16 * (soft(vec2(t * 1.9, vFlame.x)) - 0.5) + curl * mix(0.10, 0.55, wild);
  float y = p.y / reach;
  // A drop: round at the wick, widest at a quarter, thin at the tip.
  float body = smoothstep(-0.03, 0.26, y) * pow(clamp(1.0 - y, 0.0, 1.0), mix(0.85, 0.65, wild));
  float wide = mix(0.185, 0.30, wild) * body;
  float d = 1.0 - abs(p.x) / max(wide, 1e-3);
  float shape = smoothstep(0.0, mix(0.34, 0.62, wild), d) * step(-0.03, y) * step(y, 1.0);
  float heat = clamp(d, 0.0, 1.0) * (1.08 - 0.92 * y);
  vec3 fire = mix(vec3(0.85, 0.06, 0.004), vec3(1.5, 0.34, 0.02), smoothstep(0.0, 0.26, heat));
  fire = mix(fire, vec3(1.9, 0.92, 0.16), smoothstep(0.18, 0.46, heat));
  fire = mix(fire, vec3(2.3, 1.85, 0.95), smoothstep(0.40, 0.80, heat));
  // The gas is blue and clear at the wick, and the wick stands in a dark space.
  float low = 1.0 - smoothstep(0.02, 0.20, y);
  fire = mix(fire, vec3(0.10, 0.20, 0.95), low * (1.0 - 0.7 * wild));
  shape *= 1.0 - low * 0.45;
  vec2 g = vec2(vAt.x, max(abs(vAt.y - 0.45) - 0.18, 0.0)) / 0.98;
  float glow = pow(clamp(1.0 - length(g), 0.0, 1.0), 2.6);
  // The bloom of a bright light in dark air: wide, weak and soft. The flame draws it, so no pass over the full screen is needed.
  float far = clamp(1.0 - length(vec2(vAt.x, vAt.y - 0.45)) / 2.1, 0.0, 1.0);
  vec3 c = fire * shape + vec3(0.62, 0.25, 0.06) * (glow * mix(0.62, 0.16, wild) + far * far * far * mix(0.40, 0.16, wild));
  if (vFlame.z > 0.5) { c = c.r * vec3(0.03, 0.72, 0.36) + c.g * vec3(0.10, 0.55, 0.30) + c.b * vec3(0.5, 0.6, 0.6); }
  gl_FragColor = vec4(c * vGlow, 0.0);
  #include <tonemapping_fragment>
  gl_FragColor.rgb *= sqrt(corners()); // the dark corners hide less of a light
  #include <colorspace_fragment>
}`

/** Reads the light on the floor from small maps, see floorlight.ts. */
export const FLOORLIGHT = /* glsl */ `
uniform sampler2D uFloorLight; // light of candles and lamps, w: strength of the candles
uniform sampler2D uFloorWay;   // where the candle light comes from
uniform sampler2D uFloorStill; // moonlight, w: stains
vec2 floorAt(vec3 p) { return p.xz / vec2(${(FLOOR_X * 2).toFixed(1)}, ${(FLOOR_Z * 2).toFixed(1)}) + 0.5; }
Candles floorCandles(vec3 p, vec3 n) {
  vec4 a = texture2D(uFloorLight, floorAt(p));
  vec3 way = texture2D(uFloorWay, floorAt(p)).rgb;
  vec3 l = normalize(way + vec3(0.0, 1e-4, 0.0));
  // The map is for a flat floor. The relief of the surface turns to the light or away from it.
  float relief = clamp((max(dot(n, l), 0.0) + 0.05) / (max(l.y, 0.0) + 0.05), 0.0, 2.0);
  vec3 tint = a.rgb / max(max(a.r, max(a.g, a.b)), 1e-3);
  return Candles(a.rgb * relief, tint * a.w, way);
}
`
