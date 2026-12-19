// Spectral Sort — final FXAA 3.11-quality antialiasing pass (WGSL).
//
// Input: the post pass's LDR output (display-space sRGB-encoded color,
// already tonemapped / graded / grained, in canvas.format). Output: the same
// display-space color with geometric and sub-pixel aliasing smoothed, resolved
// directly into the GPU canvas. Colors are never re-encoded and low-contrast
// pixels return the exact center texel unchanged (clean identity pass).
//
// Algorithm: NVIDIA FXAA 3.11 "quality" preset (12-tap edge search) by
// Timothy Lottes, adapted to WGSL:
//  - perceptual luma (0.299, 0.587, 0.114) over display-space RGB, as FXAA
//    requires non-linear input (the post pass writes gamma-encoded values)
//  - 5-tap cross (center + N/S/E/W) luma range early-out against the edge
//    thresholds, so flat regions, film grain ramps and soft bokeh pass through
//    untouched
//  - 4 corner taps give the edge orientation (second-derivative weights) and
//    the sub-pixel aliasing factor
//  - directional span search along the edge tangent with the quality preset
//    step sequence (1, 1.5, 2..2, 4, 8 texels), stopping when local contrast
//    returns; every offset derives from textureDimensions, so 720p through 4K
//    get identical screen-space geometry
//  - final offset = max(good-span offset, sub-pixel term), one bilinear tap
// Sampler contract: linear filtering + clamp-to-edge (the clamp keeps off-frame
// edge walks valid at the border).

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSamp: sampler;

// FXAA quality knobs (FXAA3_11.h quality defaults, tuned for LDR display-space
// input: the post pass's film grain and letterbox falloff must not band).
const EDGE_THRESHOLD_MIN: f32 = 1.0 / 24.0; // 0.0417: trims dark/noisy regions
const EDGE_THRESHOLD: f32 = 0.125;          // lumaMax * 1/8: min local contrast
const SUBPIX_QUALITY: f32 = 0.75;           // sub-pixel aliasing removal

struct VOut {
    @builtin(position) pos: vec4<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VOut {
    // Fullscreen triangle. The fragment derives its pixel center from
    // @builtin(position), so no interpolated UVs are needed.
    var p = array<vec2<f32>, 3>(
        vec2<f32>(-1.0, -1.0),
        vec2<f32>(3.0, -1.0),
        vec2<f32>(-1.0, 3.0),
    );
    var o: VOut;
    o.pos = vec4<f32>(p[vi], 0.0, 1.0);
    return o;
}

fn lumaOf(c: vec3<f32>) -> f32 {
    return dot(c, vec3<f32>(0.299, 0.587, 0.114));
}

fn sat(x: f32) -> f32 {
    return clamp(x, 0.0, 1.0);
}

fn tap(uv: vec2<f32>) -> vec3<f32> {
    return textureSampleLevel(srcTex, srcSamp, uv, 0.0).rgb;
}

fn tapLuma(uv: vec2<f32>) -> f32 {
    return lumaOf(tap(uv));
}

@fragment
fn fs_main(@builtin(position) fragPos: vec4<f32>) -> @location(0) vec4<f32> {
    let dimsU = textureDimensions(srcTex);
    let dims = vec2<f32>(f32(dimsU.x), f32(dimsU.y));
    let rcp = 1.0 / dims;
    // fragPos.xy is (x + 0.5, y + 0.5) from the top-left corner, which is the
    // exact center of this pixel in top-left texture coordinates.
    let posM = fragPos.xy * rcp;

    let rgbM = tap(posM);
    let lumaM = lumaOf(rgbM);

    // 5-tap cross: center + N/S/E/W neighbors.
    let lumaS = tapLuma(posM + vec2<f32>(0.0, 1.0) * rcp);
    let lumaE = tapLuma(posM + vec2<f32>(1.0, 0.0) * rcp);
    let lumaN = tapLuma(posM + vec2<f32>(0.0, -1.0) * rcp);
    let lumaW = tapLuma(posM + vec2<f32>(-1.0, 0.0) * rcp);

    // Local contrast range; below the thresholds there is no edge to smooth.
    let maxSM = max(lumaS, lumaM);
    let minSM = min(lumaS, lumaM);
    let maxESM = max(lumaE, maxSM);
    let minESM = min(lumaE, minSM);
    let maxWN = max(lumaN, lumaW);
    let minWN = min(lumaN, lumaW);
    let rangeMax = max(maxWN, maxESM);
    let rangeMin = min(minWN, minESM);
    let range = rangeMax - rangeMin;
    let rangeMaxScaled = rangeMax * EDGE_THRESHOLD;
    let rangeMaxClamped = max(EDGE_THRESHOLD_MIN, rangeMaxScaled);
    if (range < rangeMaxClamped) {
        // Clean identity: return the untouched center color.
        return vec4<f32>(rgbM, 1.0);
    }

    // 4 diagonal taps for edge orientation and the sub-pixel factor.
    let lumaNW = tapLuma(posM + vec2<f32>(-1.0, -1.0) * rcp);
    let lumaNE = tapLuma(posM + vec2<f32>(1.0, -1.0) * rcp);
    let lumaSW = tapLuma(posM + vec2<f32>(-1.0, 1.0) * rcp);
    let lumaSE = tapLuma(posM + vec2<f32>(1.0, 1.0) * rcp);

    let lumaNS = lumaN + lumaS;
    let lumaWE = lumaW + lumaE;
    let subpixRcpRange = 1.0 / range;
    let subpixNSWE = lumaNS + lumaWE;
    let edgeHorz1 = (-2.0 * lumaM) + lumaNS;
    let edgeVert1 = (-2.0 * lumaM) + lumaWE;

    let lumaNESE = lumaNE + lumaSE;
    let lumaNWNE = lumaNW + lumaNE;
    let edgeHorz2 = (-2.0 * lumaE) + lumaNESE;
    let edgeVert2 = (-2.0 * lumaN) + lumaNWNE;

    let lumaNWSW = lumaNW + lumaSW;
    let lumaSWSE = lumaSW + lumaSE;
    let edgeHorz4 = (abs(edgeHorz1) * 2.0) + abs(edgeHorz2);
    let edgeVert4 = (abs(edgeVert1) * 2.0) + abs(edgeVert2);
    let edgeHorz3 = (-2.0 * lumaW) + lumaNWSW;
    let edgeVert3 = (-2.0 * lumaS) + lumaSWSE;
    let edgeHorz = abs(edgeHorz3) + edgeHorz4;
    let edgeVert = abs(edgeVert3) + edgeVert4;

    let subpixNWSWNESE = lumaNWSW + lumaNESE;
    var lengthSign = rcp.x;
    let horzSpan = edgeHorz >= edgeVert;
    let subpixA = subpixNSWE * 2.0 + subpixNWSWNESE;
    var lumaN2 = lumaN;
    var lumaS2 = lumaS;
    if (!horzSpan) {
        lumaN2 = lumaW;
        lumaS2 = lumaE;
    }
    if (horzSpan) {
        lengthSign = rcp.y;
    }
    let subpixB = (subpixA * (1.0 / 12.0)) - lumaM;

    let gradientN = lumaN2 - lumaM;
    let gradientS = lumaS2 - lumaM;
    var lumaNN = lumaN2 + lumaM;
    let lumaSS = lumaS2 + lumaM;
    let pairN = abs(gradientN) >= abs(gradientS);
    let gradient = max(abs(gradientN), abs(gradientS));
    if (pairN) {
        lengthSign = -lengthSign;
    }
    let subpixC = sat(abs(subpixB) * subpixRcpRange);

    // Edge-tangent unit step and edge-normal pixel offset (same axis labels
    // as FXAA3_11.h: horzSpan walks along x, !horzSpan along y).
    let offNP = select(vec2<f32>(0.0, rcp.y), vec2<f32>(rcp.x, 0.0), horzSpan);

    // Start half a pixel off-center along the chosen normal, then walk both
    // ways along the tangent until the local contrast returns.
    let posB = select(posM + vec2<f32>(lengthSign * 0.5, 0.0), posM + vec2<f32>(0.0, lengthSign * 0.5), horzSpan);
    let gradientScaled = gradient * 0.25;
    if (!pairN) {
        lumaNN = lumaSS;
    }
    let lumaMM = lumaM - lumaNN * 0.5;
    let subpixD = (-2.0 * subpixC) + 3.0;
    let subpixE = subpixC * subpixC;
    let subpixF = subpixD * subpixE;
    let lumaMLTZero = lumaMM < 0.0;

    // Outer step 0 is P0 = 1 texel; the loop applies P1..P11 of the quality
    // preset (1.5, 2..2, 4, 8), stopping as soon as both ends settle.
    var steps = array<f32, 11>(1.5, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 4.0, 8.0);
    var posN = posB - offNP;
    var posP = posB + offNP;
    var lumaEndN = tapLuma(posN) - lumaNN * 0.5;
    var lumaEndP = tapLuma(posP) - lumaNN * 0.5;
    var doneN = abs(lumaEndN) >= gradientScaled;
    var doneP = abs(lumaEndP) >= gradientScaled;
    for (var i: u32 = 0u; i < 11u; i = i + 1u) {
        if (doneN && doneP) {
            break;
        }
        let st = steps[i];
        if (!doneN) {
            posN = posN - offNP * st;
            lumaEndN = tapLuma(posN) - lumaNN * 0.5;
            doneN = abs(lumaEndN) >= gradientScaled;
        }
        if (!doneP) {
            posP = posP + offNP * st;
            lumaEndP = tapLuma(posP) - lumaNN * 0.5;
            doneP = abs(lumaEndP) >= gradientScaled;
        }
    }
    // Unsettled ends continue one last preset step for the distance estimate,
    // matching FXAA3_11.h's final P11 fallback.
    if (!doneN) {
        posN = posN - offNP * 8.0;
    }
    if (!doneP) {
        posP = posP + offNP * 8.0;
    }

    let dstN = select(posM.y - posN.y, posM.x - posN.x, horzSpan);
    let dstP = select(posP.y - posM.y, posP.x - posM.x, horzSpan);
    let goodSpanN = (lumaEndN < 0.0) != lumaMLTZero;
    let spanLength = dstP + dstN;
    let goodSpanP = (lumaEndP < 0.0) != lumaMLTZero;
    let spanLengthRcp = 1.0 / spanLength;
    let directionN = dstN < dstP;
    let dst = min(dstN, dstP);
    let goodSpan = select(goodSpanP, goodSpanN, directionN);
    let subpixG = subpixF * subpixF;
    let pixelOffset = (dst * (-spanLengthRcp)) + 0.5;
    let subpixH = subpixG * SUBPIX_QUALITY;

    let pixelOffsetGood = select(0.0, pixelOffset, goodSpan);
    let pixelOffsetSubpix = max(pixelOffsetGood, subpixH);
    var posF = posM;
    if (!horzSpan) {
        posF.x = posF.x + pixelOffsetSubpix * lengthSign;
    }
    if (horzSpan) {
        posF.y = posF.y + pixelOffsetSubpix * lengthSign;
    }
    let rgbF = tap(posF);
    return vec4<f32>(rgbF, 1.0);
}
