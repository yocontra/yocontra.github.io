// Deterministic generator for Spectral Sort's HDRI environment, diffuse SH
// coefficients and PBR tile atlas.
// Run: bun tools/gen-render-assets.ts
//
// Outputs (all deterministic, no downloads):
//   game/textures/hdri_rgbe.bin   512x256 RGBA8 equirect RGBE, row-major top-to-bottom
//   game/textures/pbr_atlas.bin   512x512 RGBA8, 2x2 atlas of 256x256 seamless tiles
//   game/textures/hdri_sh.txt     9 diffuse SH vec3<f32> constants (l=0..2)
//   /tmp/hdri-preview.png         512x256 tonemapped sRGB preview
//   /tmp/pbr-preview.png          512x512 lit material preview

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEX_DIR = join(ROOT, 'game', 'textures')
const HDRI_PATH = join(TEX_DIR, 'hdri_rgbe.bin')
const PBR_PATH = join(TEX_DIR, 'pbr_atlas.bin')
const SH_PATH = join(TEX_DIR, 'hdri_sh.txt')
const HDRI_PREVIEW = '/tmp/hdri-preview.png'
const PBR_PREVIEW = '/tmp/pbr-preview.png'

const W = 512
const H = 256
const TILE = 256
const ATLAS = 512
const TAU = Math.PI * 2
const PI = Math.PI

type V3 = [number, number, number]

// ------------------------------------------------------------------ math helpers
const clamp = (x: number, a: number, b: number): number => (x < a ? a : Math.min(x, b))
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const mix = lerp
function smoothstep(a: number, b: number, x: number): number {
  if (a === b) return x < a ? 0 : 1
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const dotV = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const addScaled = (out: V3, c: V3, k: number): void => {
  out[0] += c[0] * k
  out[1] += c[1] * k
  out[2] += c[2] * k
}
function hashCell(ix: number, iy: number, seed: number): number {
  let h =
    Math.imul(ix | 0, 0x1f_12_3b_b5) ^
    Math.imul(iy | 0, 0x27_d4_eb_2d) ^
    Math.imul(seed | 0, 0x16_56_67_b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c_1b_3c_6d)
  h = Math.imul(h ^ (h >>> 12), 0x29_7a_2d_39)
  h ^= h >>> 15
  return (h >>> 0) / 4_294_967_296
}
const wrapi = (i: number, p: number): number => {
  const m = i % p
  return m < 0 ? m + p : m
}

// ------------------------------------------------------------------ periodic noise
const GRAD_X = new Float64Array(16)
const GRAD_Y = new Float64Array(16)
for (let i = 0; i < 16; i++) {
  GRAD_X[i] = Math.cos((i / 16) * TAU)
  GRAD_Y[i] = Math.sin((i / 16) * TAU)
}

// Periodic 2D gradient noise. px/py are integer periods over the unit square.
function pgnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const wx0 = wrapi(x0, px)
  const wx1 = wrapi(x0 + 1, px)
  const wy0 = wrapi(y0, py)
  const wy1 = wrapi(y0 + 1, py)
  const k00 = (hashCell(wx0, wy0, seed) * 16) | 0
  const k10 = (hashCell(wx1, wy0, seed) * 16) | 0
  const k01 = (hashCell(wx0, wy1, seed) * 16) | 0
  const k11 = (hashCell(wx1, wy1, seed) * 16) | 0
  const n00 = GRAD_X[k00] * fx + GRAD_Y[k00] * fy
  const n10 = GRAD_X[k10] * (fx - 1) + GRAD_Y[k10] * fy
  const n01 = GRAD_X[k01] * fx + GRAD_Y[k01] * (fy - 1)
  const n11 = GRAD_X[k11] * (fx - 1) + GRAD_Y[k11] * (fy - 1)
  const nx0 = n00 + (n10 - n00) * u
  const nx1 = n01 + (n11 - n01) * u
  return (nx0 + (nx1 - nx0) * v) * 1.9
}

function pfbm(
  u: number,
  v: number,
  px: number,
  py: number,
  oct: number,
  seed: number,
  gain = 0.5,
): number {
  let amp = 1
  let freq = 1
  let sum = 0
  let norm = 0
  for (let o = 0; o < oct; o++) {
    const fx = px * freq
    const fy = py * freq
    sum += amp * pgnoise(u * fx, v * fy, fx, fy, seed + o * 101)
    norm += amp
    amp *= gain
    freq *= 2
  }
  return sum / norm
}

type Worley = { f1: number; f2: number; edge: number; id: number }
const worleyOut: Worley = { f1: 0, f2: 0, edge: 0, id: 0 }

// Periodic Worley/cell noise; distances are in cell units on the unit torus.
function pworley(u: number, v: number, cells: number, seed: number): Worley {
  const x = u * cells
  const y = v * cells
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  let f1 = 9
  let f2 = 9
  let id = 0
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const cx = ix + di
      const cy = iy + dj
      const wx = wrapi(cx, cells)
      const wy = wrapi(cy, cells)
      const h1 = hashCell(wx, wy, seed)
      const h2 = hashCell(wx, wy, seed + 7919)
      const h3 = hashCell(wx, wy, seed + 104_729)
      const dx = cx + 0.15 + 0.7 * h1 - x
      const dy = cy + 0.15 + 0.7 * h2 - y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < f1) {
        f2 = f1
        f1 = d
        id = h3
      } else if (d < f2) {
        f2 = d
      }
    }
  }
  worleyOut.f1 = f1
  worleyOut.f2 = f2
  worleyOut.edge = f2 - f1
  worleyOut.id = id
  return worleyOut
}

// ================================================================== HDRI environment
// Lighting directions mirrored from game/scene.wgsl so reflections agree with
// the analytic fallback lighting.
// biome-ignore lint/suspicious/noApproximativeNumericConstant: mirrors scene.wgsl BOX_C exactly
const BOX_C: V3 = [0.6172, 0.3452, 0.707]
const BOX_U: V3 = [0.753, 0.0, -0.657]
const BOX_V: V3 = [0.2267, -0.9378, 0.2598]
const SB2_C: V3 = [-0.5998, 0.2999, 0.7419]
const SB2_R: V3 = [0.7775, 0.0, 0.6287]
const SB2_U: V3 = [0.1885, 0.9539, -0.2332]
const COOL_C: V3 = [0.299_88, 0.549_78, -0.779_68]
const RIM_D: V3 = [0.591_95, 0.452_03, -0.667_28]
const WIN_C: V3 = [0.0, 0.3, -0.954]
const WARM_C: V3 = [0.351_63, 0.060_28, -0.934_33]
const WARM2_C: V3 = [-0.3503, 0.1001, -0.9308]
const CRIM_C: V3 = [-0.817_83, 0.122_67, -0.562_25]
const FRONT_C: V3 = [0.150_86, 0.160_91, 0.975_54]
const FLOOR_DIRS: ReadonlyArray<{ dir: V3; str: number }> = [
  { dir: WARM_C, str: 0.014 },
  { dir: WARM2_C, str: 0.011 },
  { dir: CRIM_C, str: 0.02 },
]

function addWarmPoint(
  c: V3,
  d: V3,
  dir: V3,
  peak: number,
  coreCol: V3,
  coreRad: number,
  haloCol: V3,
  haloStrength: number,
  haloRad: number,
  outerStrength: number,
  outerRad: number,
): void {
  const cd = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]
  if (cd < 0.35) return
  const th = Math.acos(Math.min(1, cd))
  const core = Math.exp(-((th / coreRad) * (th / coreRad)))
  const halo = Math.exp(-((th / haloRad) * (th / haloRad)))
  const outer = Math.exp(-((th / outerRad) * (th / outerRad)))
  addScaled(c, coreCol, core * peak)
  addScaled(c, haloCol, halo * haloStrength + outer * outerStrength)
}

function hdriRadiance(d: V3): V3 {
  // Dark indigo ambient: smooth latitude gradient + subtle mottled noise.
  const m1 = Math.sin(d[0] * 7.1 + d[1] * 4.3 + 1.3) * Math.sin(d[2] * 6.3 - d[1] * 5.1 + 0.7)
  const m2 = Math.sin(d[0] * 17.3 - d[2] * 19.1 + 2.1) * Math.sin(d[1] * 13.7 + d[0] * 7.9 - 0.4)
  const m3 = Math.sin((d[0] + d[2]) * 3.7 + d[1] * 2.9 + 0.2)
  const horizon = Math.exp(-(d[1] * d[1]) / (0.22 * 0.22))
  let amb =
    0.007 +
    0.0022 * smoothstep(-1, 1, d[1]) +
    0.0012 * m1 +
    0.0005 * m2 +
    0.0008 * m3 +
    0.001 * horizon
  amb = clamp(amb, 0.006, 0.0115)
  const c: V3 = [amb * 0.55, amb * 0.72, amb * 2.25]

  // ---- large silver-blue moon softbox (BOX_C / BOX_U / BOX_V)
  const bd1 = dotV(d, BOX_C)
  if (bd1 > 0.05) {
    const inv1 = 1 / Math.max(bd1, 0.06)
    const bu = dotV(d, BOX_U) * inv1
    const bv = dotV(d, BOX_V) * inv1
    const gate = smoothstep(0.08, 0.2, bd1)
    const au = Math.abs(bu)
    const av = Math.abs(bv)
    const inU = 1 - smoothstep(0.184, 0.194, au)
    const inV = 1 - smoothstep(0.735, 0.775, av)
    const panel = gate * inU * inV
    if (panel > 0) {
      const ribs = 0.84 + 0.16 * Math.cos(bu * TAU * 10)
      const center = 0.62 + 0.5 * Math.exp(-(bu * bu) / (0.13 * 0.13))
      const slat = 1 - smoothstep(0.005, 0.011, Math.abs(bu + 0.14))
      const rimU = smoothstep(0.155, 0.178, au) * (1 - smoothstep(0.184, 0.194, au))
      const rimV = smoothstep(0.7, 0.735, av) * (1 - smoothstep(0.735, 0.775, av))
      const rim = gate * Math.max(rimU * inV, rimV * inU)
      addScaled(c, [0.66, 0.82, 1.0], panel * ribs * center * 4.6)
      addScaled(c, [0.82, 0.91, 1.0], panel * slat * 2.8)
      addScaled(c, [0.78, 0.89, 1.0], rim * 3.0)
    }
    const halo = smoothstep(0.04, 0.5, bd1) * Math.exp(-(bu * bu) / 0.16 - (bv * bv) / 0.9)
    addScaled(c, [0.26, 0.36, 0.85], halo * 0.018)
  }

  // ---- slim cool softbox (second key highlight)
  const bd2 = dotV(d, SB2_C)
  if (bd2 > 0.12) {
    const inv2 = 1 / Math.max(bd2, 0.08)
    const bu2 = dotV(d, SB2_R) * inv2
    const bv2 = dotV(d, SB2_U) * inv2
    const gate2 = smoothstep(0.3, 0.46, bd2)
    const inU2 = 1 - smoothstep(0.034, 0.043, Math.abs(bu2))
    const inV2 = 1 - smoothstep(0.8, 0.86, Math.abs(bv2))
    const panel2 = gate2 * inU2 * inV2
    if (panel2 > 0) {
      const core = 1 - smoothstep(0.004, 0.012, Math.abs(bu2))
      addScaled(c, [0.58, 0.79, 1.0], panel2 * 2.6)
      addScaled(c, [0.82, 0.92, 1.0], panel2 * core * 1.8)
    }
    const halo2 = gate2 * Math.exp(-(bu2 * bu2) / (0.24 * 0.24) - (bv2 * bv2) / (1.1 * 1.1))
    addScaled(c, [0.28, 0.42, 0.9], halo2 * 0.015)
  }

  // ---- gothic arched moon window at (0, 0.30, -0.954) with leaded panes + tracery
  const wd = dotV(d, WIN_C)
  if (wd > 0.2) {
    const winGate = smoothstep(0.25, 0.45, wd)
    const invZ = 1 / Math.max(-d[2], 0.12)
    const wx = d[0] * invZ
    const wy = d[1] * invZ
    const t = clamp((wy - 0.25) / 0.75, 0, 1)
    const halfW = 0.6 * (1 - t) * (1 + 0.55 * t)
    const inside =
      (1 - smoothstep(halfW - 0.01, halfW + 0.006, Math.abs(wx))) *
      smoothstep(-0.42, -0.36, wy) *
      (1 - smoothstep(0.985, 1.015, wy)) *
      winGate
    if (inside > 0) {
      // mullion bars: 5 vertical lights, 3 transoms, rose ring + cross, two trefoils
      const awx = Math.abs(wx)
      let bar = 1 - smoothstep(0.021, 0.033, awx)
      bar = Math.max(bar, 1 - smoothstep(0.021, 0.033, Math.abs(awx - 0.2)))
      bar = Math.max(bar, 1 - smoothstep(0.019, 0.03, Math.abs(awx - 0.4)))
      for (const yBar of [-0.18, 0.12, 0.44]) {
        bar = Math.max(bar, 1 - smoothstep(0.016, 0.028, Math.abs(wy - yBar)))
      }
      const rRose = Math.hypot(wx, wy - 0.62)
      bar = Math.max(bar, 1 - smoothstep(0.016, 0.028, Math.abs(rRose - 0.135)))
      const inRose = 1 - smoothstep(0.12, 0.135, rRose)
      bar = Math.max(bar, (1 - smoothstep(0.013, 0.024, awx)) * inRose)
      bar = Math.max(bar, (1 - smoothstep(0.013, 0.024, Math.abs(wy - 0.62))) * inRose)
      const rTref = Math.hypot(awx - 0.245, wy - 0.58)
      bar = Math.max(bar, 1 - smoothstep(0.012, 0.022, Math.abs(rTref - 0.075)))

      const col = Math.floor((wx + 0.6) / 0.2)
      const row = Math.floor((wy + 0.42) / 0.3)
      const paneH = hashCell(col, row, 909)
      const grad = smoothstep(-0.25, 0.95, wy)
      const tintMix = clamp(0.22 + 0.58 * paneH + 0.2 * grad, 0, 1)
      const mott = 1 + 0.05 * Math.sin(wx * 37 + row * 2.3) * Math.sin(wy * 29 - col * 1.7)
      const roseBoost = Math.exp(-(rRose * rRose) / (0.14 * 0.14)) * 1.8
      const centerBoost =
        Math.exp(-(wx * wx) / (0.22 * 0.22) - ((wy - 0.3) * (wy - 0.3)) / (0.55 * 0.55)) * 0.9
      const val =
        (5.6 * (0.55 + 0.45 * paneH) * (0.72 + 0.4 * grad) + roseBoost + centerBoost) * mott
      const glass = inside * (1 - 0.985 * bar)
      addScaled(c, [mix(0.16, 0.62, tintMix), mix(0.42, 0.86, tintMix), 1.0], glass * val)
    }
    // thin cool stone rim framing the pointed arch
    const edgeD = halfW - Math.abs(wx)
    const frame =
      smoothstep(-0.058, -0.034, edgeD) *
      (1 - smoothstep(-0.014, -0.002, edgeD)) *
      smoothstep(-0.46, -0.38, wy) *
      (1 - smoothstep(1.0, 1.04, wy)) *
      winGate
    addScaled(c, [0.32, 0.4, 0.62], frame * 0.42)
    // soft cool window bloom spilling around the arch
    const haloW = smoothstep(0.2, 0.75, wd)
    addScaled(c, [0.25, 0.38, 0.88], 0.008 * haloW * haloW + 0.022 * smoothstep(0.5, 0.99, wd))
  }

  // ---- broad + tight cool rim accents
  const rd = Math.max(0, dotV(d, RIM_D))
  const rimBroad = smoothstep(0.55, 0.995, rd)
  addScaled(c, [0.42, 0.58, 1.0], rimBroad ** 2 * 0.22)
  addScaled(c, [0.75, 0.86, 1.0], smoothstep(0.988, 0.9985, rd) * 1.9)

  const cdC = Math.max(0, dotV(d, COOL_C))
  addScaled(c, [0.32, 0.48, 0.95], smoothstep(0.45, 0.98, cdC) ** 2.5 * 0.1)
  addScaled(c, [0.72, 0.86, 1.0], smoothstep(0.9955, 0.9988, cdC) * 2.3)

  // ---- warm candle practical points (hot cores + amber halos)
  addWarmPoint(c, d, WARM_C, 30.0, [1.0, 0.8, 0.52], 0.014, [1.0, 0.48, 0.14], 4.4, 0.065, 0.3, 0.2)
  addWarmPoint(
    c,
    d,
    WARM2_C,
    22.0,
    [1.0, 0.76, 0.46],
    0.012,
    [1.0, 0.46, 0.13],
    3.2,
    0.055,
    0.25,
    0.19,
  )
  addWarmPoint(
    c,
    d,
    CRIM_C,
    15.0,
    [1.0, 0.4, 0.28],
    0.011,
    [0.95, 0.18, 0.13],
    2.2,
    0.06,
    0.2,
    0.18,
  )

  // ---- warm practical glow from the front
  const fdot = Math.max(0, dotV(d, FRONT_C))
  const front = 0.08 * fdot ** 3 + 0.3 * fdot ** 14 + 0.7 * fdot ** 70
  addScaled(c, [1.0, 0.58, 0.26], front)
  addScaled(c, [1.0, 0.82, 0.55], fdot ** 380 * 1.0)

  // ---- warm floor bounce lobes under the candle positions
  const down = smoothstep(0.02, -0.55, d[1])
  if (down > 0) {
    const hl = Math.hypot(d[0], d[2]) || 1
    const ax = d[0] / hl
    const az = d[2] / hl
    let floor = 0.006
    for (const fd of FLOOR_DIRS) {
      const dl = Math.hypot(fd.dir[0], fd.dir[2]) || 1
      const lobe = Math.max(0, (ax * fd.dir[0] + az * fd.dir[2]) / dl)
      floor += fd.str * lobe * lobe * lobe
    }
    addScaled(c, [1.0, 0.46, 0.17], floor * down)
  }

  return [clamp(c[0], 0, 35), clamp(c[1], 0, 35), clamp(c[2], 0, 35)]
}

function buildHDRI(): {
  bytes: Uint8Array
  linear: Float32Array
  maxVal: number
  maxIdx: number
  minVal: number
} {
  const bytes = new Uint8Array(W * H * 4)
  const linear = new Float32Array(W * H * 3)
  let maxVal = 0
  let minVal = Number.POSITIVE_INFINITY
  let maxIdx = 0
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H
    const theta = v * PI
    const st = Math.sin(theta)
    const ct = Math.cos(theta)
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W
      const phi = (u - 0.5) * TAU
      const d: V3 = [Math.sin(phi) * st, ct, -Math.cos(phi) * st]
      const rgb = hdriRadiance(d)
      const idx = y * W + x
      const li = idx * 3
      linear[li] = rgb[0]
      linear[li + 1] = rgb[1]
      linear[li + 2] = rgb[2]
      const mval = Math.max(rgb[0], rgb[1], rgb[2])
      if (mval > maxVal) {
        maxVal = mval
        maxIdx = idx
      }
      if (rgb[0] + rgb[1] + rgb[2] < minVal) minVal = rgb[0] + rgb[1] + rgb[2]

      const p = idx * 4
      const m = Math.max(rgb[0], rgb[1], rgb[2])
      if (m < 1e-4) {
        bytes[p] = 0
        bytes[p + 1] = 0
        bytes[p + 2] = 0
        bytes[p + 3] = 0
        continue
      }
      const e = Math.ceil(Math.log2(m))
      const scale = 256 / 2 ** e
      bytes[p] = clamp(Math.round(rgb[0] * scale), 0, 255)
      bytes[p + 1] = clamp(Math.round(rgb[1] * scale), 0, 255)
      bytes[p + 2] = clamp(Math.round(rgb[2] * scale), 0, 255)
      bytes[p + 3] = clamp(e + 128, 0, 255)
    }
  }
  return { bytes, linear, maxVal, maxIdx, minVal }
}

function decodeRGBE(bytes: Uint8Array, idx: number): V3 {
  const p = idx * 4
  const a = bytes[p + 3]
  if (a === 0) return [0, 0, 0]
  const f = 2 ** (a - 128) / 256
  return [bytes[p] * f, bytes[p + 1] * f, bytes[p + 2] * f]
}

// ================================================================== spherical harmonics
// Real SH basis order: Y00, Y1-1, Y10, Y11, Y2-2, Y2-1, Y20, Y21, Y22
const SH_K0 = 0.282_094_791_773_878_14
const SH_K1 = 0.488_602_511_902_919_9
const SH_K2 = 1.092_548_430_592_079_2
const SH_K20 = 0.315_391_565_252_520_05
const SH_K22 = 0.546_274_215_296_039_6

function shBasis(nx: number, ny: number, nz: number, out: Float64Array): void {
  out[0] = SH_K0
  out[1] = SH_K1 * ny
  out[2] = SH_K1 * nz
  out[3] = SH_K1 * nx
  out[4] = SH_K2 * nx * ny
  out[5] = SH_K2 * ny * nz
  out[6] = SH_K20 * (3 * nz * nz - 1)
  out[7] = SH_K2 * nx * nz
  out[8] = SH_K22 * (nx * nx - ny * ny)
}

// Diffuse SH convolution: outgoing radiance = albedo * sum(C_lm * Y_lm(n)).
// The l=0,1,2 convolution weights A=[1, 2/3, 1/4] already include the 1/PI from
// the Lambert BRDF (kernel max(n.w,0)/PI), so C_lm = A_l * integral(L * Y_lm dOmega).
// For a constant environment L=1 this yields sum(C*Y) = 1 exactly.
const SH_BAND_WEIGHT = [1, 2 / 3, 1 / 4]
const SH_BAND_OF_INDEX = [0, 1, 1, 1, 2, 2, 2, 2, 2]

function computeSH(radiance: (idx: number) => V3): V3[] {
  const coeff: V3[] = Array.from({ length: 9 }, () => [0, 0, 0])
  const basis = new Float64Array(9)
  const dPhi = TAU / W
  const dTheta = PI / H
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H
    const theta = v * PI
    const st = Math.sin(theta)
    const ct = Math.cos(theta)
    const w0 = dPhi * dTheta * st
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W
      const phi = (u - 0.5) * TAU
      const d: V3 = [Math.sin(phi) * st, ct, -Math.cos(phi) * st]
      const idx = y * W + x
      const Lr = radiance(idx)
      if (Lr[0] === 0 && Lr[1] === 0 && Lr[2] === 0) continue
      shBasis(d[0], d[1], d[2], basis)
      for (let k = 0; k < 9; k++) {
        const w = basis[k] * w0
        const ck = coeff[k]
        ck[0] += Lr[0] * w
        ck[1] += Lr[1] * w
        ck[2] += Lr[2] * w
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = SH_BAND_WEIGHT[SH_BAND_OF_INDEX[k]]
    coeff[k][0] *= a
    coeff[k][1] *= a
    coeff[k][2] *= a
  }
  return coeff
}

function evalSH(coeff: V3[], n: V3): V3 {
  const basis = new Float64Array(9)
  shBasis(n[0], n[1], n[2], basis)
  const out: V3 = [0, 0, 0]
  for (let k = 0; k < 9; k++) {
    out[0] += coeff[k][0] * basis[k]
    out[1] += coeff[k][1] * basis[k]
    out[2] += coeff[k][2] * basis[k]
  }
  return out
}

function norm3(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

// ================================================================== PBR tiles
type TileOut = { h: number; rough: number }
type TileDef = {
  name: string
  targetSlopeRms: number
  shade: (u: number, v: number) => TileOut
}

// (0,0) Figured mahogany lacquer: flowing growth rings along x, ribbon figure, pores.
function mahogany(u: number, v: number): TileOut {
  const w1 = pgnoise(u * 1, v * 2, 1, 2, 101)
  const w2 = pgnoise(u * 2, v * 5, 2, 5, 102)
  const w3 = pgnoise(u * 4, v * 9, 4, 9, 103)
  const flow1 = pgnoise(u * 1, v * 7, 1, 7, 104)
  const flow2 = pgnoise(u * 2, v * 17, 2, 17, 105)
  const vw = v + 0.05 * w1 + 0.02 * w2 + 0.007 * w3 + 0.035 * flow1 + 0.012 * flow2

  const waveX = pgnoise(u * 2, v * 1, 2, 1, 106)
  const rings = 0.5 + 0.5 * Math.sin(TAU * (14 * vw + 0.55 * waveX))
  const grain = rings ** 2.4
  const fine = 0.5 + 0.5 * Math.sin(TAU * (41 * vw + 0.9 * pgnoise(u * 3, v * 2, 3, 2, 107)))
  const fig = pfbm(u, v, 2, 8, 3, 108, 0.55)
  const fig2 = pgnoise(u * 3, v * 13, 3, 13, 109)
  const poreN = pfbm(u, v, 6, 64, 2, 110, 0.5) + 0.25 * pgnoise(u * 4, v * 192, 4, 192, 111)
  const pores = smoothstep(0.35, 0.85, poreN)

  const h =
    0.62 * grain + 0.2 * fine + 0.38 * (0.5 + 0.5 * fig) + 0.18 * (0.5 + 0.5 * fig2) - 0.55 * pores
  const rough = clamp(
    0.15 + 0.13 * (1 - grain) + 0.12 * pores + 0.06 * (1 - (0.5 + 0.5 * fig)) + 0.04 * fine,
    0.15,
    0.45,
  )
  return { h, rough }
}

// (1,0) Brushed brass: fine horizontal anisotropic brushing, soft patina.
function brass(u: number, v: number): TileOut {
  const lo = pgnoise(u * 1, v * 12, 1, 12, 201)
  const sA = pgnoise(u * 2, v * 128, 2, 128, 202)
  const sB = pgnoise(u * 3, v * 192, 3, 192, 203)
  const sC = pgnoise(u * 4, v * 256, 4, 256, 204)
  const sD = pgnoise(u * 6, v * 256, 6, 256, 205)
  const pat = pfbm(u, v, 2, 2, 3, 206, 0.55)
  const pat2 = pgnoise(u * 3, v * 3, 3, 3, 207)
  const brush = 0.42 * lo + 0.5 * sA + 0.35 * sB + 0.22 * sC + 0.14 * sD
  const ridge = Math.max(0, 0.6 * sA + 0.4 * sB) ** 2

  const h = 0.55 * lo + 0.75 * sA + 0.55 * sB + 0.32 * sC + 0.18 * sD + 0.25 * ridge
  const rough = clamp(
    0.3 -
      0.11 * clamp(brush * 1.4, -1, 1) +
      0.16 * Math.max(0, pat + 0.15) +
      0.07 * pat2 -
      0.04 * ridge +
      0.05,
    0.18,
    0.55,
  )
  return { h, rough }
}

// (0,1) Mineral / obsidian / ceramic / stone: fbm, Voronoi crackle, chips, pits, quartz veins.
function stone(u: number, v: number): TileOut {
  const wu = u + 0.03 * pgnoise(u * 2, v * 2, 2, 2, 301) + 0.012 * pgnoise(u * 5, v * 5, 5, 5, 302)
  const wv = v + 0.03 * pgnoise(u * 2, v * 3, 2, 3, 303) + 0.012 * pgnoise(u * 5, v * 6, 5, 6, 304)
  const base = pfbm(wu, wv, 3, 3, 6, 310, 0.53)
  const medium = pfbm(wu, wv, 8, 8, 4, 311, 0.5)

  const bigW = pworley(wu, wv, 6, 320)
  const bigEdge = bigW.edge
  const bigId = bigW.id
  const fineW = pworley(wu, wv, 15, 321)
  const fineF1 = fineW.f1
  const fineEdge = fineW.edge
  const fineId = fineW.id
  const pitW = pworley(wu, wv, 30, 322)
  const pitF1 = pitW.f1
  const pitId = pitW.id

  const crack = 1 - smoothstep(0.018, 0.075, bigEdge)
  const crack2 = (1 - smoothstep(0.02, 0.065, fineEdge)) * smoothstep(0.35, 0.55, fineId)
  const plate = (bigId - 0.5) * smoothstep(0.02, 0.14, bigEdge)
  const pitCluster = smoothstep(0.25, 0.65, pfbm(u, v, 5, 5, 3, 323, 0.5) + 0.5)
  const pits =
    (1 - smoothstep(0.03, 0.24, pitF1)) * smoothstep(0.5, 0.75, pitId) * (0.35 + 0.65 * pitCluster)
  const veinN = pfbm(wu + 0.07, wv - 0.04, 4, 4, 4, 330, 0.5)
  const vein = 1 - smoothstep(0, 0.045, Math.abs(veinN))
  const microPit = Math.max(0, 1 - fineF1 * 1.6) ** 3 * 0.25

  const h =
    1.1 * base +
    0.35 * medium +
    0.55 * plate -
    0.85 * crack -
    0.5 * crack2 -
    0.7 * pits -
    0.2 * microPit +
    0.4 * vein
  const rough = clamp(
    0.58 +
      0.15 * base +
      0.08 * medium -
      0.22 * vein -
      0.16 * clamp(plate * 2, -1, 1) +
      0.25 * Math.max(crack, crack2 * 0.7) +
      0.12 * pits +
      0.05 * microPit,
    0.25,
    0.78,
  )
  return { h, rough }
}

// (1,1) Soft wax / fabric / paper / leather: pebbled dimples, soft folds, crossed fibers.
function waxFabric(u: number, v: number): TileOut {
  const wu = u + 0.022 * pgnoise(u * 2, v * 2, 2, 2, 403) + 0.009 * pgnoise(u * 5, v * 5, 5, 5, 412)
  const wv = v + 0.022 * pgnoise(u * 2, v * 3, 2, 3, 404) + 0.009 * pgnoise(u * 5, v * 6, 5, 6, 413)
  const fold = pfbm(u, v, 2, 2, 3, 401, 0.55)

  const dim1 = pworley(wu, wv, 18, 402)
  const bump1 = smoothstep(0.62, 0.04, dim1.f1)
  const dim2 = pworley(wu, wv, 41, 405)
  const bump2 = smoothstep(0.58, 0.05, dim2.f1)

  const fH = pgnoise(u * 2, v * 112, 2, 112, 406)
  const fV = pgnoise(u * 112, v * 3, 112, 3, 407)
  const fD1 = pgnoise((u + v) * 64, (u - v) * 64, 64, 64, 408)
  const fD2 = pgnoise((u - v) * 48, (u + v) * 48, 48, 48, 409)
  const fFine = pgnoise(u * 256, v * 256, 256, 256, 410)
  const sel = pgnoise(u * 2, v * 2, 2, 2, 411)
  const blend = 0.5 + 0.5 * clamp(sel, -1, 1)
  const fiberMix = lerp(0.55 * fV + 0.45 * fD2, 0.55 * fH + 0.45 * fD1, blend) + 0.15 * fFine
  const fibNorm = clamp(fiberMix * 1.6, -1, 1)

  const h = 0.42 * bump1 + 0.16 * bump2 + 0.4 * fold + 0.36 * fiberMix
  const rough = clamp(0.6 + 0.16 * (1 - bump1) + 0.06 * fold + 0.12 * fibNorm, 0.42, 0.85)
  return { h, rough }
}

const TILES: TileDef[] = [
  { name: 'mahogany lacquer', targetSlopeRms: 0.24, shade: mahogany },
  { name: 'brushed brass', targetSlopeRms: 0.13, shade: brass },
  { name: 'obsidian / stone', targetSlopeRms: 0.5, shade: stone },
  { name: 'wax / fabric', targetSlopeRms: 0.22, shade: waxFabric },
]

type TileStats = {
  name: string
  scale: number
  slopeRms: number
  normalXyRms: number
  normalXyMax: number
  roughMin: number
  roughMax: number
  roughMean: number
  periodicityErr: number
}

// Exact periodic-boundary check: values (and the first derivative sample) across
// the tile edges must match those at the opposite edge.
function tilePeriodicityError(tile: TileDef): number {
  let maxErr = 0
  const eps = 1 / TILE
  for (let k = 0; k < 33; k++) {
    const t = k / 32
    const pairs: Array<[number, number, number, number]> = [
      [0, t, 1, t],
      [t, 0, t, 1],
      [1 + eps, t, eps, t],
      [t, 1 + eps, t, eps],
    ]
    for (const [ua, va, ub, vb] of pairs) {
      const a = tile.shade(ua, va)
      const b = tile.shade(ub, vb)
      maxErr = Math.max(maxErr, Math.abs(a.h - b.h), Math.abs(a.rough - b.rough))
    }
  }
  return maxErr
}

function buildPBR(): { atlas: Uint8Array; stats: TileStats[] } {
  const atlas = new Uint8Array(ATLAS * ATLAS * 4)
  const stats: TileStats[] = []

  for (let ti = 0; ti < 4; ti++) {
    const tile = TILES[ti]
    const tx = ti % 2
    const ty = (ti / 2) | 0
    const n = TILE * TILE
    const hs = new Float32Array(n)
    const roughs = new Float32Array(n)

    for (let j = 0; j < TILE; j++) {
      for (let i = 0; i < TILE; i++) {
        const s = tile.shade(i / TILE, j / TILE)
        hs[j * TILE + i] = s.h
        roughs[j * TILE + i] = s.rough
      }
    }

    // Central differences with periodic wrap -> seamless tangent-space normals.
    const gx = new Float32Array(n)
    const gy = new Float32Array(n)
    let grad2 = 0
    for (let j = 0; j < TILE; j++) {
      const jm = (j + TILE - 1) % TILE
      const jp = (j + 1) % TILE
      for (let i = 0; i < TILE; i++) {
        const im = (i + TILE - 1) % TILE
        const ip = (i + 1) % TILE
        const dx = (hs[j * TILE + ip] - hs[j * TILE + im]) * (TILE / 2)
        const dy = (hs[jp * TILE + i] - hs[jm * TILE + i]) * (TILE / 2)
        gx[j * TILE + i] = dx
        gy[j * TILE + i] = dy
        grad2 += dx * dx + dy * dy
      }
    }
    const slopeRms = Math.sqrt(grad2 / n)
    const scale = tile.targetSlopeRms / slopeRms

    let nx2 = 0
    let nxMax = 0
    let rMin = 1
    let rMax = 0
    let rSum = 0
    for (let j = 0; j < TILE; j++) {
      for (let i = 0; i < TILE; i++) {
        const k = j * TILE + i
        const sx = gx[k] * scale
        const sy = gy[k] * scale
        const invLen = 1 / Math.sqrt(sx * sx + sy * sy + 1)
        const nx = -sx * invLen
        const ny = -sy * invLen
        const r = clamp(roughs[k], 0, 1)
        nx2 += nx * nx + ny * ny
        nxMax = Math.max(nxMax, Math.abs(nx), Math.abs(ny))
        rMin = Math.min(rMin, r)
        rMax = Math.max(rMax, r)
        rSum += r

        const p = ((ty * TILE + j) * ATLAS + (tx * TILE + i)) * 4
        atlas[p] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255)
        atlas[p + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255)
        atlas[p + 2] = clamp(Math.round(r * 255), 0, 255)
        atlas[p + 3] = 255
      }
    }
    stats.push({
      name: tile.name,
      scale,
      slopeRms,
      normalXyRms: Math.sqrt(nx2 / n),
      normalXyMax: nxMax,
      roughMin: rMin,
      roughMax: rMax,
      roughMean: rSum / n,
      periodicityErr: tilePeriodicityError(tile),
    })
  }
  return { atlas, stats }
}

// ================================================================== PNG writer + previews
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Uint8Array): number {
  let c = 0xff_ff_ff_ff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xff_ff_ff_ff) >>> 0
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePNG(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const idat = deflateSync(raw, { level: 9 })
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return new Uint8Array(
    Buffer.concat([
      sig,
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', idat),
      pngChunk('IEND', Buffer.alloc(0)),
    ]),
  )
}

function srgbEncode(x: number): number {
  const v = clamp(x, 0, 1)
  return v <= 0.003_130_8 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
}

function acesTonemap(x: number): number {
  const a = 2.51
  const b = 0.03
  const c = 2.43
  const d = 0.59
  const e = 0.14
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)
}

function buildHDRIpreview(linear: Float32Array): Uint8Array {
  const out = new Uint8Array(W * H * 4)
  // Exponential shoulder with a tiny black lift keeps the deep indigo ambient
  // visible while preserving colour and structure through the HDR highlights.
  const exposure = 0.55
  const lift = 0.004
  for (let i = 0; i < W * H; i++) {
    for (let ch = 0; ch < 3; ch++) {
      const x = linear[i * 3 + ch]
      const mapped = lift + (1 - lift) * (1 - Math.exp(-x * exposure))
      out[i * 4 + ch] = Math.round(srgbEncode(clamp(mapped, 0, 1)) * 255)
    }
    out[i * 4 + 3] = 255
  }
  return out
}

function ggxSpec(n: V3, l: V3, f0: V3, rough: number): V3 {
  const ndl = Math.max(n[0] * l[0] + n[1] * l[1] + n[2] * l[2], 0)
  if (ndl <= 0) return [0, 0, 0]
  const ndv = Math.max(n[2], 0.001)
  let hx = l[0]
  let hy = l[1]
  let hz = l[2] + 1
  const hl = Math.hypot(hx, hy, hz) || 1
  hx /= hl
  hy /= hl
  hz /= hl
  const ndh = Math.max(n[0] * hx + n[1] * hy + n[2] * hz, 0)
  const vdh = Math.max(hz, 0)
  const a = Math.max(rough * rough, 0.004)
  const a2 = a * a
  const den = ndh * ndh * (a2 - 1) + 1
  const D = a2 / (PI * den * den)
  const k = ((rough + 1) * (rough + 1)) / 8
  const G = (ndl / (ndl * (1 - k) + k)) * (ndv / (ndv * (1 - k) + k))
  const spec = (D * G) / (4 * ndv + 1e-4)
  const f = (1 - vdh) ** 5
  return [
    (f0[0] + (1 - f0[0]) * f) * spec,
    (f0[1] + (1 - f0[1]) * f) * spec,
    (f0[2] + (1 - f0[2]) * f) * spec,
  ]
}

function buildPBRpreview(atlas: Uint8Array): Uint8Array {
  const out = new Uint8Array(ATLAS * ATLAS * 4)
  const L = norm3([-0.5, -0.62, 0.6])
  const L2 = norm3([0.68, 0.32, 0.55])
  const exposure = 1.1
  for (let y = 0; y < ATLAS; y++) {
    const ty = (y / TILE) | 0
    for (let x = 0; x < ATLAS; x++) {
      const tx = (x / TILE) | 0
      const tile = ty * 2 + tx
      const p = (y * ATLAS + x) * 4
      const nx = (atlas[p] / 255) * 2 - 1
      const ny = (atlas[p + 1] / 255) * 2 - 1
      const rough = atlas[p + 2] / 255
      const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny))
      const n: V3 = [nx, ny, nz]

      let base: V3
      let metal = 0
      if (tile === 0) {
        const g = 0.72 + 0.5 * (1 - rough / 0.45)
        base = [0.42 * g, 0.155 * g, 0.075 * g]
      } else if (tile === 1) {
        base = [0.95, 0.72, 0.34]
        metal = 1
      } else if (tile === 2) {
        const dust = smoothstep(0.34, 0.62, rough)
        base = [mix(0.035, 0.3, dust), mix(0.045, 0.31, dust), mix(0.065, 0.34, dust)]
      } else {
        const g = 0.9 + 0.2 * (1 - rough / 0.85)
        base = [0.82 * g, 0.75 * g, 0.6 * g]
      }
      const f0: V3 = [
        mix(0.05, base[0], metal),
        mix(0.05, base[1], metal),
        mix(0.05, base[2], metal),
      ]

      const ndl = Math.max(n[0] * L[0] + n[1] * L[1] + n[2] * L[2], 0)
      const ndl2 = Math.max(n[0] * L2[0] + n[1] * L2[1] + n[2] * L2[2], 0)
      const diffK = ((1 - metal) * 3.0 * ndl) / PI
      const diffK2 = ((1 - metal) * 0.55 * ndl2) / PI
      const s1 = ggxSpec(n, L, f0, rough)
      const s2 = ggxSpec(n, L2, f0, rough)
      for (let ch = 0; ch < 3; ch++) {
        const amb = base[ch] * (metal ? 0.16 : 0.11)
        const rimCol = ch === 0 ? 0.32 : ch === 1 ? 0.48 : 0.95
        const val =
          amb +
          base[ch] * diffK +
          base[ch] * diffK2 * 0.4 +
          s1[ch] * 3.0 +
          s2[ch] * 0.5 * rimCol * 3
        out[p + ch] = Math.round(srgbEncode(acesTonemap(val * exposure)) * 255)
      }
      out[p + 3] = 255
    }
  }
  return out
}

// ================================================================== main
function main(): void {
  mkdirSync(TEX_DIR, { recursive: true })

  // ---- 1. HDRI
  const hdri = buildHDRI()
  writeFileSync(HDRI_PATH, hdri.bytes)
  const expectedHdri = W * H * 4
  if (hdri.bytes.length !== expectedHdri) {
    throw new Error(`hdri byte length ${hdri.bytes.length} != expected ${expectedHdri}`)
  }

  // derived radiance stats
  let litCount = 0
  let hdrCount = 0
  const lum: number[] = []
  const rgbSum: V3 = [0, 0, 0]
  let minAlpha = 255
  let maxAlpha = 0
  for (let i = 0; i < W * H; i++) {
    const L = [hdri.linear[i * 3], hdri.linear[i * 3 + 1], hdri.linear[i * 3 + 2]] as V3
    const m = Math.max(L[0], L[1], L[2])
    if (m > 1) {
      hdrCount++
      litCount++
    }
    if (m > 0.1) litCount++
    rgbSum[0] += L[0]
    rgbSum[1] += L[1]
    rgbSum[2] += L[2]
    lum.push(0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2])
    minAlpha = Math.min(minAlpha, hdri.bytes[i * 4 + 3])
    maxAlpha = Math.max(maxAlpha, hdri.bytes[i * 4 + 3])
  }
  lum.sort((a, b) => a - b)
  const pct = (q: number): number => lum[Math.min(lum.length - 1, Math.floor(q * lum.length))]
  const mx = hdri.maxIdx
  const maxU = ((mx % W) + 0.5) / W
  const maxV = (((mx / W) | 0) + 0.5) / H
  console.log(`HDRI ${W}x${H} RGBE`)
  console.log(`  bytes: ${hdri.bytes.length} (expected ${expectedHdri})`)
  console.log(
    `  radiance min(sum)=${hdri.minVal.toFixed(5)} max=${hdri.maxVal.toFixed(3)} at u=${maxU.toFixed(3)} v=${maxV.toFixed(3)}`,
  )
  console.log(
    `  mean rgb=(${(rgbSum[0] / (W * H)).toFixed(5)}, ${(rgbSum[1] / (W * H)).toFixed(5)}, ${(rgbSum[2] / (W * H)).toFixed(5)})`,
  )
  console.log(
    `  luminance p50=${pct(0.5).toFixed(5)} p90=${pct(0.9).toFixed(5)} p99=${pct(0.99).toFixed(3)} p99.9=${pct(0.999).toFixed(3)}`,
  )
  console.log(
    `  pixels >0.1: ${litCount}  pixels >1.0: ${hdrCount}  alpha range: ${minAlpha}..${maxAlpha}`,
  )

  // ---- 3. SH from the encoded HDRI bytes (exact decode path the shader uses)
  const radianceFromBytes = (idx: number): V3 => decodeRGBE(hdri.bytes, idx)
  const sh = computeSH(radianceFromBytes)

  // Sanity A: constant environment L=1 -> albedo * sum(C*Y) must equal albedo everywhere.
  const shConst = computeSH(() => [1, 1, 1])
  const constNormals: V3[] = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    norm3([0.3, 0.4, 0.85]),
    norm3([-0.6, 0.2, -0.75]),
  ]
  let constMaxErr = 0
  for (const n of constNormals) {
    const e = evalSH(shConst, n)
    for (let ch = 0; ch < 3; ch++) constMaxErr = Math.max(constMaxErr, Math.abs(e[ch] - 1))
  }
  console.log(
    `SH constant-env check (L=1, albedo=1 => outgoing 1.0): max |error| = ${constMaxErr.toExponential(2)}`,
  )
  if (constMaxErr > 5e-3) throw new Error(`SH constant-env normalization failed: ${constMaxErr}`)

  // Sanity B: compare SH diffuse against direct numerical convolution of the HDRI.
  const directNormals: V3[] = [
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, -1],
    norm3([0.4, 0.3, 0.85]),
    norm3([-0.7, 0.25, -0.6]),
    norm3([0.65, -0.35, 0.65]),
  ]
  const dPhi = TAU / W
  const dTheta = PI / H
  let directMaxRel = 0
  let directMaxAbs = 0
  for (const n of directNormals) {
    const direct: V3 = [0, 0, 0]
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / H
      const theta = v * PI
      const st = Math.sin(theta)
      const ct = Math.cos(theta)
      const w0 = dPhi * dTheta * st
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W
        const phi = (u - 0.5) * TAU
        const d: V3 = [Math.sin(phi) * st, ct, -Math.cos(phi) * st]
        const nd = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]
        if (nd <= 0) continue
        const L = radianceFromBytes(y * W + x)
        const w = (nd / PI) * w0
        direct[0] += L[0] * w
        direct[1] += L[1] * w
        direct[2] += L[2] * w
      }
    }
    const rec = evalSH(sh, n)
    for (let ch = 0; ch < 3; ch++) {
      const abs = Math.abs(rec[ch] - direct[ch])
      directMaxAbs = Math.max(directMaxAbs, abs)
      directMaxRel = Math.max(directMaxRel, abs / Math.max(direct[ch], 0.02))
    }
  }
  console.log(
    `SH vs direct convolution over ${directNormals.length} normals: max abs=${directMaxAbs.toFixed(4)} max rel=${(directMaxRel * 100).toFixed(1)}%`,
  )

  const fmt = (x: number): string => {
    const s = x.toFixed(6)
    return Number(s) === 0 ? '0.000000' : s
  }
  const shLines = sh.map(
    (c, i) => `const HDRI_SH${i}: vec3<f32> = vec3<f32>(${fmt(c[0])}, ${fmt(c[1])}, ${fmt(c[2])});`,
  )
  writeFileSync(SH_PATH, `${shLines.join('\n')}\n`)
  console.log('SH coefficients (Y00,Y1-1,Y10,Y11,Y2-2,Y2-1,Y20,Y21,Y22), C=A*integral(L*Y*dOmega):')
  for (const line of shLines) console.log(line)

  // ---- 2. PBR atlas
  const pbr = buildPBR()
  writeFileSync(PBR_PATH, pbr.atlas)
  const expectedPbr = ATLAS * ATLAS * 4
  if (pbr.atlas.length !== expectedPbr) {
    throw new Error(`pbr byte length ${pbr.atlas.length} != expected ${expectedPbr}`)
  }
  console.log(
    `PBR atlas ${ATLAS}x${ATLAS} RGBA8 (2x2 tiles of ${TILE}x${TILE}, row-major; R,G=normal xy, B=roughness, A=255)`,
  )
  for (const s of pbr.stats) {
    console.log(
      `  ${s.name}: normalScale=${s.scale.toFixed(3)} normalXyRms=${s.normalXyRms.toFixed(3)} normalXyMax=${s.normalXyMax.toFixed(3)} ` +
        `rough=${s.roughMin.toFixed(3)}..${s.roughMax.toFixed(3)} mean=${s.roughMean.toFixed(3)} ` +
        `seamErr=${s.periodicityErr.toExponential(1)}`,
    )
    if (s.periodicityErr > 1e-4) {
      throw new Error(`tile "${s.name}" is not periodic across its edges: err=${s.periodicityErr}`)
    }
  }
  console.log(`  bytes: ${pbr.atlas.length} (expected ${expectedPbr})`)

  // ---- 4. Preview PNGs
  const hdriPng = encodePNG(W, H, buildHDRIpreview(hdri.linear))
  writeFileSync(HDRI_PREVIEW, hdriPng)
  const pbrPng = encodePNG(ATLAS, ATLAS, buildPBRpreview(pbr.atlas))
  writeFileSync(PBR_PREVIEW, pbrPng)
  console.log(
    `Previews: ${HDRI_PREVIEW} (${hdriPng.length} bytes), ${PBR_PREVIEW} (${pbrPng.length} bytes)`,
  )
  console.log(`Wrote ${HDRI_PATH}, ${PBR_PATH}, ${SH_PATH}`)
}

main()
