// Spectral Sort — game post pass (WGSL).
// Input: HDR scene texture (rgb = radiance, a = ray distance).
// Look 02 "Moonlit Victorian Séance" (v10 film pass):
//  - Crisp photographic focus: table / chain / orbs / ghost stay sharp at
//    every tier; the far room falls off softly into controlled highlight-
//    weighted bokeh (windows/tracery stay half-legible, no dreamy veil, no
//    bottom-edge melt over chain/aim).
//  - Far backdrop recedes ~1.3 stops behind the subject, is desaturated and
//    tinted into each chapter's single dominant key so it never competes
//    with the chain; top-to-horizon gradient + gentle top halo protect
//    title/HUD lockups. Peak backdrop chroma stays well below orb chroma.
//  - Gameplay readability first: chapter grades only touch the far room and
//    neutral shadow ranges. Warm practicals (candles, wax, brass/gold with
//    R>G>B) are protected from cool/pink/violet casts and receive a shared
//    warm key + bounce; jewel orbs keep their hue and saturation (no whole-
//    frame desaturation, including cold Ch10 "Cracked Cameo"). Chapter
//    grades ship in h10.z (0..11).
//  - Hue-preserving highlight rolloff (max-channel ACES scalar) so bright
//    orbs, flame cores and glass keep colour/texture instead of bleaching.
//  - Higher-threshold multi-scale bloom (tight core + mid halo + two-ring
//    wide halo + halation + thin anamorphic streak + soft vertical glint),
//    tier-normalized, attenuated on pale cores and far backdrop; still
//    driven by combo / flash / resFlash / winGlow / burst / ghostPop.
//  - Corner-weighted chromatic aberration pulsing wider on cues (edges
//    only; center stays crisp), zero extra taps for the pulse.
//  - Filmic ACES-scalar tonemap + display S-curve + split-tone: cool
//    blue-cyan (~200 deg, no green/olive) shadows against warm gold candle
//    highlights, chapter-tinted shadow floor. Soft wide vignette plus a
//    scene-tinted deep teal/indigo/plum corner ambient so engraving/wood
//    survives instead of black wedges. Luma-weighted fine grain + dither.
//  - Result-lose grade (STATE_LOST: mood~0.18, danger=1, winGlow=0):
//    intentional atmospheric grade — scene kept ~half brightness, 25%
//    desat, shadows lifted to deep indigo-violet floor (~#141223), far room
//    graded cool violet, hard edge orange spill suppressed, controlled
//    candle-gold pool bottom-right, wax/rim kept ivory-warm.
// Quality tiers from UBO h10.w (byte offset 172, 0..1 or <=0 -> 1.0):
//   q >= 0.85: full path (3 base/CA + 8 DOF + 4 tight + 4 mid + 6 wide +
//              4 streak = 29 taps; vertical star glint reuses the vertical
//              tight-ring taps, zero extra fetches)
//   q <  0.85: 3 + 6 DOF + 4 tight + 3 mid + 4 wide + 2 streak = 22 taps
//   q <  0.65: 3 + 5 DOF + 2 tight + 2 mid + 2 wide + 2 streak = 16 taps
//   q <  0.45: 3 + 2 DOF + 2 tight + 1 mid + 1 wide + 2 streak = 11 taps
//   q <  0.25: 3 base/CA taps only; no DOF gather or bloom ring taps (the
//              3D target is 0.14 MP and is bilinearly upscaled, so extra
//              taps are invisible while costing fill on slow phones)
//   All tiers renormalize kernel weights so brightness/bokeh balance holds.

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSamp: sampler;
@group(0) @binding(2) var<uniform> F: Frame;
@group(0) @binding(3) var motionTex: texture_2d<f32>;
@group(0) @binding(4) var motionSamp: sampler;
@group(0) @binding(5) var histTex: texture_2d<f32>;
@group(0) @binding(6) var histSamp: sampler;

const MAX_ORBS: i32 = 32;

struct OrbU {
    pos: vec4<f32>,
    info: vec4<f32>,
};

struct Frame {
    h0: vec4<f32>,
    h1: vec4<f32>,
    h2: vec4<f32>,
    h3: vec4<f32>,
    h4: vec4<f32>,
    h5: vec4<f32>,
    h6: vec4<f32>,
    h7: vec4<f32>,
    h8: vec4<f32>,
    h9: vec4<f32>,
    h10: vec4<f32>,
    orbs: array<OrbU, 32>,
    fx0: vec4<f32>,
    fx1: vec4<f32>,
    fx2: vec4<f32>,
    fx3: vec4<f32>,
    post0: vec4<f32>,
    curView: vec4<f32>,
    prevView: vec4<f32>,
    prevJitter: vec4<f32>,
    prevOrbs: array<OrbU, 32>,
};

struct VOut {
    @builtin(position) pos: vec4<f32>,
};

struct PostOut {
    @location(0) display: vec4<f32>,
    @location(1) history: vec4<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VOut {
    var p = array<vec2<f32>, 3>(
        vec2<f32>(-1.0, -1.0),
        vec2<f32>(3.0, -1.0),
        vec2<f32>(-1.0, 3.0),
    );
    var o: VOut;
    o.pos = vec4<f32>(p[vi], 0.0, 1.0);
    return o;
}

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn vnoise(p: vec2<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (vec2<f32>(3.0) - 2.0 * f);
    let a = hash2(i);
    let b = hash2(i + vec2<f32>(1.0, 0.0));
    let c = hash2(i + vec2<f32>(0.0, 1.0));
    let d = hash2(i + vec2<f32>(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn luminance(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
}

fn acesScalar(x: f32) -> f32 {
    let a = 2.51;
    let b = 0.03;
    let c = 2.43;
    let d = 0.59;
    let e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Hue-preserving filmic rolloff: tonemap the max channel and scale the rgb
// vector by that ratio so bright orbs, glass and flame cores keep chroma
// and texture instead of per-channel bleaching to white. Only extreme
// energy drifts very slightly toward a hot white core.
fn hueTonemap(c: vec3<f32>) -> vec3<f32> {
    let mx = max(c.r, max(c.g, c.b));
    let mxS = max(mx, 1e-5);
    let t = acesScalar(mx);
    var o = c * (t / mxS);
    let wh = smoothstep(2.4, 9.0, mx);
    o = mix(o, vec3<f32>(t), wh * 0.28);
    return clamp(o, vec3<f32>(0.0), vec3<f32>(1.0));
}

fn toSRGB(c: vec3<f32>) -> vec3<f32> {
    let lo = c * 12.92;
    let hi = 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055;
    return select(lo, hi, c > vec3<f32>(0.0031308));
}

struct ChapGrade {
    bg: vec3<f32>,       // far backdrop key tint (mean ~1.0, applied in linear)
    shadow: vec3<f32>,   // chapter shadow split-tone (display additive)
    haze: vec3<f32>,     // far mist tint (restrained)
    bloom: vec3<f32>,    // subtle bloom tint
    sat: f32,            // focal saturation trim (>= 0; never desaturates)
    expo: f32,           // global exposure trim
    contrast: f32,       // S-curve trim
    bgExp: f32,          // linear backdrop exposure (~0.36-0.44 = -1.2..-1.5 stops)
    bgSat: f32,          // backdrop saturation retention (0.62-0.72)
    warm: f32,           // warm practical/gold richness (~0.98-1.10)
};

// Twelve designed chapter moods, all sharing the warm-gold candle / cool
// blue-cyan shadow language. The grade only moves the far room and neutral
// shadows; focal orbs, brass and candles are protected downstream.
fn chapterGrade(ch: i32) -> ChapGrade {
    var g: ChapGrade;
    // ch 0 — The Drawing Room (flagship Moonlit Victorian Séance):
    // silver-blue moonlight + warm gold candles, Daily silver-teal (no olive).
    g.bg = vec3<f32>(0.84, 1.00, 1.24);
    g.shadow = vec3<f32>(-0.002, 0.008, 0.030);
    g.haze = vec3<f32>(0.028, 0.050, 0.098);
    g.bloom = vec3<f32>(1.00, 0.98, 0.94);
    g.sat = 0.03;
    g.expo = 0.0;
    g.contrast = 0.040;
    g.bgExp = 0.44;
    g.bgSat = 0.70;
    g.warm = 1.00;
    if (ch == 1) {
        // The Conservatory — sea-teal moon glasshouse (Daily "silver-teal"):
        // ambient shifts blue-cyan (~200 deg) so brass/table never go olive.
        g.bg = vec3<f32>(0.74, 1.00, 1.04);
        g.shadow = vec3<f32>(-0.006, 0.016, 0.028);
        g.haze = vec3<f32>(0.016, 0.046, 0.068);
        g.bloom = vec3<f32>(0.92, 1.02, 1.00);
        g.sat = 0.03;
        g.expo = 0.0;
        g.contrast = 0.035;
        g.bgExp = 0.40;
        g.bgSat = 0.60;
        g.warm = 1.00;
    } else if (ch == 2) {
        // The Library — amber lamplight, deep teal-blue shadow
        g.bg = vec3<f32>(1.16, 0.94, 0.72);
        g.shadow = vec3<f32>(-0.008, 0.010, 0.026);
        g.haze = vec3<f32>(0.046, 0.040, 0.024);
        g.bloom = vec3<f32>(1.06, 1.00, 0.84);
        g.sat = 0.04;
        g.expo = -0.005;
        g.contrast = 0.045;
        g.bgExp = 0.40;
        g.bgSat = 0.72;
        g.warm = 1.06;
    } else if (ch == 3) {
        // The Ballroom (Velvet Chandelier) — controlled crimson candle haze
        g.bg = vec3<f32>(1.18, 0.76, 0.80);
        g.shadow = vec3<f32>(0.020, 0.002, 0.020);
        g.haze = vec3<f32>(0.068, 0.026, 0.038);
        g.bloom = vec3<f32>(1.08, 0.90, 0.92);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.045;
        g.bgExp = 0.35;
        g.bgSat = 0.58;
        g.warm = 1.05;
    } else if (ch == 4) {
        // The Chapel — ivory highlights and moonlit sapphire
        g.bg = vec3<f32>(0.78, 0.94, 1.26);
        g.shadow = vec3<f32>(-0.008, 0.006, 0.034);
        g.haze = vec3<f32>(0.026, 0.048, 0.112);
        g.bloom = vec3<f32>(0.92, 0.98, 1.08);
        g.sat = 0.02;
        g.expo = 0.0;
        g.contrast = 0.040;
        g.bgExp = 0.42;
        g.bgSat = 0.68;
        g.warm = 0.98;
    } else if (ch == 5) {
        // The Nursery — soft pearl-mint (deep darks, not milky)
        g.bg = vec3<f32>(0.84, 1.05, 0.98);
        g.shadow = vec3<f32>(-0.004, 0.014, 0.016);
        g.haze = vec3<f32>(0.028, 0.054, 0.060);
        g.bloom = vec3<f32>(0.94, 1.02, 0.98);
        g.sat = 0.02;
        g.expo = 0.0;
        g.contrast = 0.045;
        g.bgExp = 0.44;
        g.bgSat = 0.64;
        g.warm = 0.98;
    } else if (ch == 6) {
        // The Observatory — deep indigo and starlight gold
        g.bg = vec3<f32>(0.72, 0.82, 1.26);
        g.shadow = vec3<f32>(-0.006, 0.004, 0.038);
        g.haze = vec3<f32>(0.022, 0.034, 0.108);
        g.bloom = vec3<f32>(0.90, 0.92, 1.08);
        g.sat = 0.05;
        g.expo = -0.01;
        g.contrast = 0.050;
        g.bgExp = 0.40;
        g.bgSat = 0.72;
        g.warm = 1.04;
    } else if (ch == 7) {
        // The Parlor — burgundy and candle gold
        g.bg = vec3<f32>(1.18, 0.72, 0.78);
        g.shadow = vec3<f32>(0.018, 0.002, 0.016);
        g.haze = vec3<f32>(0.058, 0.024, 0.030);
        g.bloom = vec3<f32>(1.06, 0.90, 0.90);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.050;
        g.bgExp = 0.35;
        g.bgSat = 0.58;
        g.warm = 1.05;
    } else if (ch == 8) {
        // The Cellar — ember hearth bronze (no orange wash)
        g.bg = vec3<f32>(1.14, 0.86, 0.66);
        g.shadow = vec3<f32>(0.016, 0.006, 0.002);
        g.haze = vec3<f32>(0.058, 0.034, 0.018);
        g.bloom = vec3<f32>(1.06, 0.92, 0.80);
        g.sat = 0.04;
        g.expo = -0.01;
        g.contrast = 0.055;
        g.bgExp = 0.38;
        g.bgSat = 0.64;
        g.warm = 1.08;
    } else if (ch == 9) {
        // The Gallery (Ch10 "Cracked Cameo") — cold moon-blue, deep blue-
        // charcoal table shadows, crisp bone highlights, cameo coral accent.
        // Never desaturates or lifts gameplay; deep darks stay deep.
        g.bg = vec3<f32>(0.74, 0.94, 1.26);
        g.shadow = vec3<f32>(-0.006, 0.008, 0.034);
        g.haze = vec3<f32>(0.020, 0.046, 0.102);
        g.bloom = vec3<f32>(0.94, 0.99, 1.08);
        g.sat = 0.04;
        g.expo = 0.0;
        g.contrast = 0.065;
        g.bgExp = 0.36;
        g.bgSat = 0.66;
        g.warm = 1.04;
    } else if (ch == 10) {
        // The Bell Tower — bronze details + cold cyan relay
        g.bg = vec3<f32>(0.80, 0.98, 1.08);
        g.shadow = vec3<f32>(-0.006, 0.014, 0.028);
        g.haze = vec3<f32>(0.024, 0.046, 0.078);
        g.bloom = vec3<f32>(0.96, 0.99, 1.02);
        g.sat = 0.03;
        g.expo = -0.005;
        g.contrast = 0.050;
        g.bgExp = 0.40;
        g.bgSat = 0.64;
        g.warm = 1.10;
    } else if (ch == 11) {
        // The Hollow Hour (Ch12 "Eclipse Requiem") — deep plum and amber candles
        g.bg = vec3<f32>(0.96, 0.74, 1.24);
        g.shadow = vec3<f32>(0.010, -0.002, 0.040);
        g.haze = vec3<f32>(0.046, 0.026, 0.102);
        g.bloom = vec3<f32>(0.92, 0.88, 1.12);
        g.sat = 0.04;
        g.expo = -0.01;
        g.contrast = 0.055;
        g.bgExp = 0.35;
        g.bgSat = 0.59;
        g.warm = 1.06;
    }
    return g;
}

// Signed circle of confusion in pixels (<0 foreground, >0 background).
// Tighter than v9: table / chain / ghost stay crisp; only the far room
// ramps into soft bokeh.
fn cocAt(d: f32, ns: f32, nsp: f32, fs: f32, fsp: f32, mn: f32, mf: f32) -> f32 {
    if (d < ns) {
        let t = clamp((ns - d) / nsp, 0.0, 1.0);
        return -(t * t) * mn;
    }
    if (d > fs) {
        let t = clamp((d - fs) / fsp, 0.0, 1.0);
        return (t * t) * mf;
    }
    return 0.0;
}

fn tap(uv: vec2<f32>) -> vec4<f32> {
    return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.001), vec2<f32>(0.999)), 0.0);
}

fn softBloom(c: vec3<f32>, thresh: f32, knee: f32) -> vec3<f32> {
    let br = max(c - vec3<f32>(thresh), vec3<f32>(0.0));
    return br * br / (br + vec3<f32>(knee));
}

// Backdrop/depth selector shared by far grade and bloom-source attenuation.
fn farDepth(d: f32, a: f32, b: f32) -> f32 {
    return smoothstep(a, b, d);
}

@fragment
fn fs_main(in: VOut) -> PostOut {
    let res = F.h0.zw;
    let aspect = F.h0.y;
    let time = F.h0.x;
    let uv = in.pos.xy / res;

    let combo = clamp(F.h1.x, 0.0, 1.0);
    let danger = clamp(F.h1.y, 0.0, 1.0);
    let mood = clamp(F.h1.z, 0.0, 1.0);
    let flash = clamp(F.h1.w, 0.0, 1.0);
    let ghostPop = clamp(F.h5.z, 0.0, 1.0);
    let wrong = clamp(F.h6.w, 0.0, 1.0);
    let winGlow = clamp(F.h8.z, 0.0, 1.0);
    let resFlash = clamp(F.h10.x, 0.0, 1.0);
    let burst = clamp(F.h10.y, 0.0, 1.0);
    var chap = 0;
    let chapRaw = F.h10.z;
    if (chapRaw >= 0.0 && chapRaw <= 11.0) {
        let ci = i32(chapRaw + 0.5);
        if (chapRaw == f32(ci)) { chap = ci; }
    }
    let cg = chapterGrade(chap);
    let land = smoothstep(0.90, 1.35, aspect);
    let farA: f32 = mix(10.3, 21.1, land);
    let farB: f32 = mix(12.5, 24.0, land);

    // ---- Current linear HDR radiance + velocity.
    let cur = textureSampleLevel(srcTex, srcSamp, uv, 0.0);
    let curDepth = cur.a * 16.0;
    let motionSample = textureSampleLevel(motionTex, motionSamp, uv, 0.0);
    var orbVel = vec2<f32>(0.0, 0.0);
    if F.prevJitter.w > 0.5 {
        orbVel = motionSample.xy * motionSample.a;
    } else {
        // 8-bit fallback stores signed velocity in rg; keep it conservative.
        let mv = motionSample.rg * 2.0 - 1.0;
        orbVel = mv * 0.5 * select(0.0, 1.0, motionSample.a > 0.5);
    }

    // Camera 2D presentation (drift/zoom/shake) reprojects analytically from
    // the same view transform applied by RenderCore.draw().
    let curV = F.curView;
    let prevV = F.prevView;
    let curScreen = (uv - vec2<f32>(0.5)) * curV.x + vec2<f32>(0.5) + curV.yz;
    let prevRaw = (curScreen - vec2<f32>(0.5) - prevV.yz) / max(prevV.x, 0.001) + vec2<f32>(0.5);
    let camVel = uv - prevRaw;
    let blurVel = camVel + orbVel;
    let vPix = blurVel * res;
    let historyValid = F.post0.w > 0.5;

    // ---- Velocity-based motion blur: short 180-degree shutter integrated
    // around the current sample. Skipped when sub-pixel so static gameplay
    // pays nothing; orb motion vectors come from consecutive analytic centres.
    var curCol = cur.rgb;
    if (historyValid && length(vPix) > 0.35) {
        let shutter = 0.34;
        var acc = cur.rgb * 0.24;
        for (var i = 0; i < 4; i = i + 1) {
            let ft = (f32(i) + 0.5) / 4.0 - 0.5;
            let uvs = clamp(uv + blurVel * (ft * shutter), vec2<f32>(0.001), vec2<f32>(0.999));
            acc = acc + textureSampleLevel(srcTex, srcSamp, uvs, 0.0).rgb * 0.19;
        }
        curCol = acc;
    }

    // ---- Temporal anti-aliasing: reproject the previous resolved linear HDR
    // history with sub-pixel jitter compensation (Halton jitter from
    // RenderCore), depth rejection and a motion-adaptive resolve weight.
    var resolved = curCol;
    if (historyValid) {
        let uvJ = uv + F.post0.xy / res;
        let curScreenJ = (uvJ - vec2<f32>(0.5)) * curV.x + vec2<f32>(0.5) + curV.yz;
        let prevRayJ = (curScreenJ - vec2<f32>(0.5) - prevV.yz) / max(prevV.x, 0.001) + vec2<f32>(0.5);
        let histUv = prevRayJ - orbVel - F.prevJitter.xy / res;
        if (histUv.x > 0.001 && histUv.x < 0.999 && histUv.y > 0.001 && histUv.y < 0.999) {
            let hist = textureSampleLevel(histTex, histSamp, histUv, 0.0);
            let histDepth = hist.a * 16.0;
            let depthTol = max(0.16, curDepth * 0.025);
            let depthOk = abs(histDepth - curDepth) < depthTol;
            if depthOk {
                // Variance clipping: bound the reprojected history by the
                // current 4-neighbour colour box. Static edges keep their
                // jittered temporal accumulation, while animated plasma,
                // flames and particles cannot smear into ghosted trails.
                let texel = vec2<f32>(1.0) / res;
                let nbL = textureSampleLevel(srcTex, srcSamp, clamp(uv - vec2<f32>(texel.x, 0.0), vec2<f32>(0.001), vec2<f32>(0.999)), 0.0).rgb;
                let nbR = textureSampleLevel(srcTex, srcSamp, clamp(uv + vec2<f32>(texel.x, 0.0), vec2<f32>(0.001), vec2<f32>(0.999)), 0.0).rgb;
                let nbD = textureSampleLevel(srcTex, srcSamp, clamp(uv - vec2<f32>(0.0, texel.y), vec2<f32>(0.001), vec2<f32>(0.999)), 0.0).rgb;
                let nbU = textureSampleLevel(srcTex, srcSamp, clamp(uv + vec2<f32>(0.0, texel.y), vec2<f32>(0.001), vec2<f32>(0.999)), 0.0).rgb;
                let boxLo = min(curCol, min(min(nbL, nbR), min(nbD, nbU)));
                let boxHi = max(curCol, max(max(nbL, nbR), max(nbD, nbU)));
                let boxPad = (boxHi - boxLo) * 0.14 + vec3<f32>(0.0008);
                let histClip = clamp(hist.rgb, boxLo - boxPad, boxHi + boxPad);
                var alpha = clamp(0.07 + length(vPix) * 0.022, 0.07, 0.34);
                if (motionSample.a > 0.5) { alpha = max(alpha, 0.30); }
                resolved = mix(histClip, curCol, alpha);
            }
        }
    }

    // ---- Subtle multi-tap bloom from linear HDR highlights (subtle at rest,
    // swelling gently on pops / resonant / burst / ghost manifests).
    let b0 = softBloom(cur.rgb, 1.10, 0.58);
    var bloom = b0 * 0.42;
    let tightR = 0.0042 * res.y;
    let midR = 0.0135 * res.y;
    let tapDirs = array<vec2<f32>, 8>(
        vec2<f32>(1.0, 0.0), vec2<f32>(0.7071, 0.7071),
        vec2<f32>(0.0, 1.0), vec2<f32>(-0.7071, 0.7071),
        vec2<f32>(-1.0, 0.0), vec2<f32>(-0.7071, -0.7071),
        vec2<f32>(0.0, -1.0), vec2<f32>(0.7071, -0.7071));
    for (var i = 0; i < 8; i = i + 1) {
        let inner = i < 4;
        let ang = f32(i) * 1.5707963 + select(0.0, 0.392699, inner);
        let dir = vec2<f32>(cos(ang), sin(ang));
        let rr = select(midR, tightR, inner);
        let off = dir * rr / res;
        let s = textureSampleLevel(srcTex, srcSamp, clamp(uv + off, vec2<f32>(0.001), vec2<f32>(0.999)), 0.0).rgb;
        bloom = bloom + softBloom(s, select(1.02, 1.10, inner), 0.54) * select(0.24, 0.34, inner);
    }
    bloom = bloom / 2.50;
    let coreMx = max(cur.rgb.r, max(cur.rgb.g, cur.rgb.b));
    let coreMn = min(cur.rgb.r, min(cur.rgb.g, cur.rgb.b));
    let coreChroma = (coreMx - coreMn) / max(coreMx, 1e-4);
    let paleCore = (1.0 - smoothstep(0.10, 0.42, coreChroma)) * smoothstep(0.82, 2.30, coreMx);
    let coreProtect = 1.0 - 0.55 * paleCore;
    let elec = clamp(0.45 * flash + 0.70 * resFlash + 0.55 * burst + 0.45 * ghostPop + 0.14 * combo, 0.0, 1.25);
    let bloomStr = 0.095 + 0.045 * combo + 0.30 * flash + 0.26 * resFlash + 0.38 * winGlow + 0.20 * burst + 0.14 * ghostPop;
    let bloomTint = mix(cg.bloom, vec3<f32>(1.08, 0.94, 0.72), clamp(winGlow * 0.42, 0.0, 0.42));
    var col = resolved + bloom * bloomStr * bloomTint * coreProtect;
    // Spectral cyan-violet lift on strong cues, never a foggy veil.
    col = col + bloom * elec * 0.10 * vec3<f32>(0.34, 0.66, 1.18) * coreProtect;

    // Far room depth haze in linear space (subtle, consistent with the baked
    // plate's aerial perspective); affects only the far backdrop.
    let farT = farDepth(curDepth, farA, farB);
    if (farT > 0.001) {
        let hazeCol = cg.haze * (0.45 + 0.25 * mood) + cg.bg * 0.012;
        col = mix(col, col * 0.80 + hazeCol, farT * 0.22);
    }

    // Result-lose detector feeds both the pre-tonemap grade and display tail.
    let loseT = (1.0 - smoothstep(0.17, 0.26, mood))
        * smoothstep(0.86, 0.97, danger)
        * (1.0 - smoothstep(0.01, 0.06, winGlow));
    // --- Hue-preserving filmic tonemap: balanced exposure (warmth lives in
    //     candles + warm-protected highlights), clean ACES highlight shoulder.
    col = max(col, vec3<f32>(0.0));
    col = col * vec3<f32>(0.995, 0.997, 1.005);
    let expo = 0.96 + 0.05 * mood + 0.025 * resFlash + 0.012 * ghostPop + cg.expo;
    col = toSRGB(hueTonemap(col * expo));

    // --- Display-space film finish: S-curve, focal saturation, warm-protected
    //     gold/practicals, and blue-cyan shadow split-tone.
    let scMix = clamp(0.36 + cg.contrast, 0.12, 0.58);
    col = mix(col, col * col * (vec3<f32>(3.0) - 2.0 * col), scMix);
    // gentle toe (keeps rich detail, pure black stays black)
    let lToe = luminance(col);
    col = max(col - vec3<f32>(0.004) * (1.0 - smoothstep(0.0, 0.18, lToe)), vec3<f32>(0.0));
    // saturation: focal/jewel boost only (+ non-negative chapter trim)
    let lSat = luminance(col);
    col = mix(vec3<f32>(lSat), col, 1.13 + cg.sat);

    let lPre = luminance(col);
    let mxC = max(col.r, max(col.g, col.b));
    let mnC = min(col.r, min(col.g, col.b));
    let chromaC = (mxC - mnC) / max(mxC, 1e-4);
    // Warm practical mask: R > G > B (candle flame, wax/ivory-amber, brass,
    // gold). Pink/magenta (G <= B) and cool ghost/teal never trigger it.
    let rB = col.r - col.b;
    let rG = col.r - col.g;
    let gB = col.g - col.b;
    let warmM = smoothstep(0.010, 0.090, rB) * smoothstep(-0.005, 0.050, rG) * smoothstep(0.005, 0.070, gB);
    // Olive/chartreuse mask: yellow-green midtones (G >= R, B well below G,
    // B not zero/black) — this is brass/gold/table wood lit by a cool teal
    // chapter ambient, NOT emerald/teal jewels (R/G low) or cyan/ghost (B~G).
    let invG = 1.0 / max(col.g, 1e-4);
    let rGg = col.r * invG;
    let bGg = col.b * invG;
    let oliveM = smoothstep(0.30, 0.60, rGg) * (1.0 - smoothstep(0.62, 0.88, bGg))
        * smoothstep(0.04, 0.14, gB) * smoothstep(0.03, 0.12, lPre);
    let warmAll = max(warmM, oliveM);
    let satProt = smoothstep(0.22, 0.52, chromaC);

    // pull olive/chartreuse metal & wood toward candle-gold (enforce R>G>B)
    let greenW = smoothstep(-0.015, 0.060, col.g - col.r);
    let goldPull = clamp((warmM * 0.22 + oliveM * (0.18 + 0.80 * greenW)) * cg.warm, 0.0, 0.85);
    if (goldPull > 0.001) {
        let tR = max(col.r, col.g * 1.12);
        let tG = min(col.g, tR * 0.86);
        var goldT = vec3<f32>(tR, tG, col.b * 0.90);
        goldT = goldT * (lPre / max(luminance(goldT), 1e-4));
        col = mix(col, goldT, goldPull);
    }

    // cool blue-cyan (~203 deg) shadow tint into neutral darks: never golden
    // midtones/brass (no olive/green), never saturated jewel orbs.
    let shW = (1.0 - smoothstep(0.04, 0.52, lPre)) * (1.0 - 0.92 * warmAll) * (1.0 - 0.72 * satProt);
    col = col * mix(vec3<f32>(1.0), vec3<f32>(0.66, 0.89, 1.30), shW * 0.78);
    // chapter split-tone shadow tint (fades out of pure black, keeps darks deep)
    let cshW = (1.0 - smoothstep(0.03, 0.46, lPre)) * smoothstep(0.015, 0.09, lPre) * (1.0 - 0.88 * warmAll) * (1.0 - 0.50 * satProt);
    col = col + cg.shadow * cshW * 0.85;

    // warm practicals / gold: protect and enrich (R > G > B stays true)
    let hiW = smoothstep(0.46, 0.95, lPre);
    col = col * mix(vec3<f32>(1.0), vec3<f32>(1.07, 1.00, 0.89), clamp(warmAll * hiW * 0.85 * cg.warm, 0.0, 1.0));
    col = col * mix(vec3<f32>(1.0), vec3<f32>(1.035, 1.00, 0.94), clamp(warmAll * (1.0 - hiW) * 0.55 * cg.warm, 0.0, 1.0));
    let bounceW = warmAll * (0.30 + 0.70 * (1.0 - smoothstep(0.35, 0.88, lPre))) * cg.warm;
    col = col + vec3<f32>(0.026, 0.017, 0.003) * bounceW * 0.55;

    // top-to-horizon scrim + gentle backdrop halo damping behind title/HUD
    let topGrad = 1.0 - smoothstep(0.0, 0.66, uv.y);
    col = col * (1.0 - topGrad * (0.10 + 0.18 * farT) * (1.0 - 0.55 * loseT));
    let titleHalo = (1.0 - smoothstep(0.0, 0.78, length((uv - vec2<f32>(0.5, 0.22)) * vec2<f32>(1.15, 1.35)))) * farT;
    col = col * (1.0 - 0.14 * titleHalo * (1.0 - 0.55 * loseT));

    // --- Event flashes & tints (clean when calm; never a flashbang)
    if (flash > 0.001) {
        col = col + vec3<f32>(1.0, 0.84, 0.62) * flash * 0.055;
        col = col * (1.0 + 0.030 * flash);
    }
    if (resFlash > 0.001) {
        let rs = clamp(resFlash, 0.0, 1.0);
        col = col + vec3<f32>(1.0, 0.80, 0.40) * rs * 0.040;
        col = mix(col, col * vec3<f32>(1.10, 1.05, 0.94) + vec3<f32>(0.014, 0.009, 0.0), rs * 0.42);
        let rdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let re = smoothstep(0.34, 0.82, rdv);
        col = col + vec3<f32>(0.04, 0.12, 0.24) * re * rs * 0.24;
    }
    if (burst > 0.001) {
        let bdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let be = smoothstep(0.30, 0.84, bdv);
        col = mix(col, col * vec3<f32>(0.88, 0.98, 1.14) + vec3<f32>(0.0, 0.010, 0.024), 0.42 * burst);
        col = col + vec3<f32>(0.05, 0.14, 0.26) * be * burst * 0.28;
    }
    if (ghostPop > 0.001) {
        col = mix(col, col * vec3<f32>(0.94, 1.00, 1.10) + vec3<f32>(0.0, 0.006, 0.018), 0.32 * ghostPop);
        col = col + vec3<f32>(0.05, 0.10, 0.16) * ghostPop * 0.10;
    }
    if (winGlow > 0.001) {
        col = col + vec3<f32>(1.0, 0.83, 0.48) * winGlow * 0.032;
        col = mix(col, col * vec3<f32>(1.08, 1.02, 0.88), winGlow * 0.45);
    }
    if (wrong > 0.001) {
        let wdv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
        let we = smoothstep(0.38, 0.90, wdv);
        let wl = luminance(col);
        col = mix(col, vec3<f32>(wl) * vec3<f32>(1.10, 0.84, 0.80), clamp(wrong * 0.14, 0.0, 0.20));
        col = mix(col, col * vec3<f32>(1.22, 0.58, 0.52) + vec3<f32>(0.045, 0.0, 0.0), clamp(we * wrong * 0.85, 0.0, 0.85));
    }

    // --- Intentional result-lose grade (never a flat black multiply):
    //     ~half brightness, 25% desat, shadows lifted to #141223 indigo-violet,
    //     far room cool-violet, edge orange spill suppressed, controlled
    //     candle-gold pool bottom-right falling off before the frame edge.
    if (loseT > 0.001) {
        let lt = loseT;
        // grade far room / arch / pillars cool violet
        let loseFar = farT * lt;
        if (loseFar > 0.001) {
            let fl = luminance(col);
            let cool = mix(vec3<f32>(fl), col, 0.58) * vec3<f32>(0.84, 0.78, 1.12);
            col = mix(col, cool, loseFar * 0.78);
        }
        // keep ~half brightness + desaturate 25%
        let dl0 = luminance(col);
        col = mix(vec3<f32>(dl0), col, 1.0 - 0.25 * lt);
        col = col * (1.0 - 0.22 * lt);
        // lift crushed shadows to deep indigo-violet ambient floor (~#141223)
        let dlum = luminance(col);
        col = col + vec3<f32>(0.020, 0.017, 0.038) * (1.0 - smoothstep(0.08, 0.55, dlum)) * lt;
        col = max(col, vec3<f32>(0.062, 0.055, 0.108) * lt);
        // keep wax / warm rim ivory-warm (against the cool violet scene)
        col = mix(col, col * vec3<f32>(1.08, 1.02, 0.94), warmM * 0.30 * lt);
        // controlled candle-gold pool anchored bottom-right, falls off before edge
        let poolD = length((uv - vec2<f32>(0.86, 0.88)) * vec2<f32>(aspect * 0.90, 1.0));
        let pool = (1.0 - smoothstep(0.10, 0.34, poolD)) * lt;
        // suppress hard off-frame orange spill at edges outside the pool
        let edgeD = length((uv - vec2<f32>(0.5, 0.52)) * vec2<f32>(1.0, 0.92));
        let edgeM = smoothstep(0.34, 0.62, edgeD);
        let spill = warmM * edgeM * (1.0 - pool);
        let sl = luminance(col);
        col = mix(col, vec3<f32>(sl) * vec3<f32>(0.80, 0.78, 1.08), clamp(spill * 0.70, 0.0, 0.80));
        col = col * mix(vec3<f32>(1.0), vec3<f32>(1.10, 1.02, 0.88), pool * 0.55);
        col = col + vec3<f32>(0.052, 0.032, 0.010) * pool * 0.50;
    }

    // --- Lens vignette (softened/widened) + scene-tinted corner ambient +
    //     gentle frame falloff + candle-loss crimson edge pulse.
    let dv = length((uv - vec2<f32>(0.5)) * vec2<f32>(1.0, 1.08));
    let vedge = smoothstep(0.46, 1.04, dv);
    let vig = clamp((0.24 + 0.18 * danger - 0.04 * winGlow) * (1.0 - 0.70 * loseT), 0.0, 0.60);
    col = col * (1.0 - vig * vedge * (0.72 + 0.28 * vedge));
    let tbed = smoothstep(0.78, 1.05, abs(uv.y * 2.0 - 1.0));
    let sidef = smoothstep(0.64, 1.0, abs(uv.x * 2.0 - 1.0));
    let frameDark = 0.06 * tbed * (0.72 + 0.28 * sidef);
    col = col * (1.0 - frameDark);
    // corner ambient lift: scene-tinted deep teal/indigo/plum so wood/engraving
    // survives in the corners instead of crushing to black wedges.
    let darkM = 1.0 - smoothstep(0.05, 0.48, luminance(col));
    let ambTint = max(vec3<f32>(0.032, 0.045, 0.072) + cg.shadow * 0.90, vec3<f32>(0.010));
    col = col + ambTint * vedge * (0.30 + 0.70 * darkM) * (1.0 - 0.55 * loseT) * 0.85;
    // danger: breathing crimson edge pulse only (center/playfield untouched)
    if (danger > 0.001) {
        let dPulse = danger * (0.78 + 0.22 * sin(time * 4.2 + 0.6));
        let dEdge = smoothstep(0.46, 0.96, dv) * dPulse * (1.0 - 0.75 * loseT);
        let dl = luminance(col);
        col = mix(col, vec3<f32>(dl), 0.05 * danger * (1.0 - 0.70 * loseT));
        col = col * (1.0 - 0.06 * danger * (1.0 - 0.70 * loseT));
        col = mix(col, col * vec3<f32>(1.26, 0.46, 0.42) + vec3<f32>(0.060, 0.0, 0.006), clamp(dEdge * 1.10, 0.0, 0.90));
    }

    // --- Fine 35mm grain (luma-weighted, stronger in dark fog/backdrop to
    //     kill banding, softer on bright chain/ghost detail) + triangular dither
    let tf = floor(time * 18.0);
    let gp = in.pos.xy;
    let gseed = vec2<f32>(tf * 13.73, tf * 7.31);
    let fine = (hash2(gp + gseed) + hash2(gp * 1.07 + vec2<f32>(19.3, 41.1) + gseed * 1.9)) - 1.0;
    let coarse = vnoise(gp * 0.54 + vec2<f32>(tf * 5.3, tf * 3.1)) - 0.5;
    let gl = luminance(col);
    let gsh = 1.0 - 0.78 * smoothstep(0.40, 0.92, gl);
    // Restrained baked grain: the plate is static, so heavy per-pixel grain
    // reads as sandy speckle rather than film texture. Keep a whisper for
    // shadow tooth; dither below still kills 8-bit banding.
    let grain = (fine * 0.74 + coarse * 0.26) * 0.0085 * gsh;
    col = col + vec3<f32>(grain);
    let dth = (hash2(in.pos.xy + vec2<f32>(0.37, 0.71)) + hash2(in.pos.xy + vec2<f32>(11.3, 5.9)) - 1.0) / 255.0;
    col = col + vec3<f32>(dth);

    col = clamp(col, vec3<f32>(0.0), vec3<f32>(1.0));
    // MRT result: display-space sRGB to the canvas, plus the TAA-resolved
    // linear HDR radiance and depth for next frame's history texture.
    var out: PostOut;
    out.display = vec4<f32>(col, 1.0);
    out.history = vec4<f32>(max(resolved, vec3<f32>(0.0)), cur.a);
    return out;
}
