// Spectral Sort — display-space FXAA for the one-time baked plate.
// Input: rgba16float plate holding display sRGB colour in rgb and linear ray
// distance * 0.0625 in alpha. Output keeps the center depth untouched so
// dynamic-pass occlusion never blurs; only colour is antialiased.

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSamp: sampler;

struct VOut {
    @builtin(position) pos: vec4<f32>,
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

fn luma(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.299, 0.587, 0.114));
}

fn tap(uv: vec2<f32>) -> vec4<f32> {
    return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.0015), vec2<f32>(0.9985)), 0.0);
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4<f32> {
    let dims = vec2<f32>(textureDimensions(srcTex));
    let uv = in.pos.xy / dims;
    let px = vec2<f32>(1.0) / dims;

    let cM = tap(uv);
    let cNW = tap(uv + vec2<f32>(-px.x, -px.y));
    let cNE = tap(uv + vec2<f32>(px.x, -px.y));
    let cSW = tap(uv + vec2<f32>(-px.x, px.y));
    let cSE = tap(uv + vec2<f32>(px.x, px.y));
    let lNW = luma(cNW.rgb);
    let lNE = luma(cNE.rgb);
    let lSW = luma(cSW.rgb);
    let lSE = luma(cSE.rgb);
    let lM = luma(cM.rgb);
    let lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    let lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));

    // Flat gradients (wood, tabletop, haze) stay untouched. Only real
    // geometry/highlight edges enter the directional gather.
    if (lMax - lMin < max(0.030, lMax * 0.11)) {
        return cM;
    }

    let dir = vec2<f32>((lNW + lNE) - (lSW + lSE), (lNW + lSW) - (lNE + lSE));
    let dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    let rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    let d = clamp(dir * rcp, vec2<f32>(-6.0), vec2<f32>(6.0)) * px;

    let rgbA = 0.5 * (tap(uv + d * -0.1666667).rgb + tap(uv + d * 0.1666667).rgb);
    let rgbB = 0.5 * rgbA + 0.25 * (tap(uv + d * -0.5).rgb + tap(uv + d * 0.5).rgb);
    let lA = luma(rgbA);
    let lB = luma(rgbB);
    let useA = lB < lMin || lB > lMax;
    let edgeCol = select(rgbB, rgbA, useA);
    // Center anchor keeps engraved marks / fine grain crisp.
    let outRgb = mix(cM.rgb, edgeCol, 0.84);
    return vec4<f32>(outRgb, cM.a);
}
