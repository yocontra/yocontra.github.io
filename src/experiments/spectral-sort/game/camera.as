// Spectral Sort — shared stage camera rig (AnimaScript).
// Mirrors cameraBasis() in scene.wgsl exactly so project(), screenToPlane()
// and the chain view-warp LUT agree with the baked 3D plate at every aspect.
//
// Tilted macro stage rig: the inverted five-lap track is a front-arc
// labyrinth below the crystal orb, with the shooter on its center/front
// socket and the entire populated playfield in the lower foreground.
// Landscape uses a telephoto (~36.9 deg down) framing; portrait uses a closer
// high-angle rig so the whole front fan and crystal orb stay visible without
// cropping either side.

export const CAM_LAND_RO_Y: f32 = 11.108;
export const CAM_LAND_RO_Z: f32 = 15.015;
export const CAM_LAND_TA_Y: f32 = -0.323;
export const CAM_LAND_TA_Z: f32 = -0.229;
export const CAM_LAND_FOCAL: f32 = 10.790;

export const CAM_PORT_RO_Y: f32 = 6.935;
export const CAM_PORT_RO_Z: f32 = 4.437;
export const CAM_PORT_TA_Y: f32 = -0.563;
export const CAM_PORT_TA_Z: f32 = 0.379;
export const CAM_PORT_FOCAL: f32 = 2.063;
export const CAM_PORT_ASPECT: f32 = 0.462;
export const CAM_PORT_FOCAL_CAP: f32 = 3.20;
// Wide portrait phones/tablets (9:16 through 4:3 portrait): pull the focal
// cap back and tilt down so the inverted front fan stays above the bottom dock.
export const CAM_WIDE_TA_Y: f32 = -1.80;
export const CAM_WIDE_FOCAL_CAP: f32 = 2.75;

// Portrait narrows the front arcs in X (2.00 -> 1.48) while keeping the same
// Z depth, so the nested fan fills the tall screen without cropping the outer
// orbs, and lets the camera zoom in for a legible spirit orb. The inner lap
// still clears the plinth at every aspect.
export function trackRX(aspect: f32): f32 {
    let x = (aspect - 0.55) / 0.50;
    if (x < 0.0) { x = 0.0; }
    if (x > 1.0) { x = 1.0; }
    let s = x * x * (3.0 - 2.0 * x);
    return 1.48 + 0.52 * s;
}

export function cameraLand(aspect: f32): f32 {
    let x = (aspect - 0.90) / 0.45;
    if (x < 0.0) { x = 0.0; }
    if (x > 1.0) { x = 1.0; }
    return x * x * (3.0 - 2.0 * x);
}

// 0 for tall 19.5:9 phones (<= 0.48), 1 for wide portrait (>= 0.54): 18:9,
// 16:9 and tablet portrait get the lifted/retracted framing.
export function cameraWide(aspect: f32): f32 {
    let x = (aspect - 0.48) / 0.06;
    if (x < 0.0) { x = 0.0; }
    if (x > 1.0) { x = 1.0; }
    return x * x * (3.0 - 2.0 * x);
}

export function cameraRoY(aspect: f32): f32 {
    return CAM_PORT_RO_Y + (CAM_LAND_RO_Y - CAM_PORT_RO_Y) * cameraLand(aspect);
}

export function cameraRoZ(aspect: f32): f32 {
    return CAM_PORT_RO_Z + (CAM_LAND_RO_Z - CAM_PORT_RO_Z) * cameraLand(aspect);
}

export function cameraTaY(aspect: f32): f32 {
    let land = cameraLand(aspect);
    let w = cameraWide(aspect) * (1.0 - land);
    let portY = CAM_PORT_TA_Y + (CAM_WIDE_TA_Y - CAM_PORT_TA_Y) * w;
    return portY + (CAM_LAND_TA_Y - portY) * land;
}

export function cameraTaZ(aspect: f32): f32 {
    return CAM_PORT_TA_Z + (CAM_LAND_TA_Z - CAM_PORT_TA_Z) * cameraLand(aspect);
}

export function cameraFocal(aspect: f32): f32 {
    let land = cameraLand(aspect);
    let w = cameraWide(aspect) * (1.0 - land);
    let cap = CAM_PORT_FOCAL_CAP + (CAM_WIDE_FOCAL_CAP - CAM_PORT_FOCAL_CAP) * w;
    let pf = CAM_PORT_FOCAL * aspect / CAM_PORT_ASPECT;
    if (pf > cap) { pf = cap; }
    let f: f32 = pf + (CAM_LAND_FOCAL - pf) * land;
    // Ultra-wide phones (>= 19.5:9) pull back 12% so outer orbs keep clear
    // side margins and the compact bottom-right dock stays off the ring.
    if (aspect > <f32>1.7777778) {
        let t: f32 = (aspect - <f32>1.7777778) / <f32>0.3888889;
        let tt: f32 = t > <f32>1.0 ? <f32>1.0 : t;
        f = f * (<f32>1.0 - <f32>0.12 * tt);
    }
    return f;
}

// Vertical ground-plane foreshortening of the view direction (sin of the
// downward tilt). Matches the projection of +z on screen: the chain's logical
// spacing LUT is warped by sqrt(tx^2 + tz^2 * k^2).
export function cameraForeshorten(aspect: f32): f32 {
    let dy = cameraTaY(aspect) - cameraRoY(aspect);
    let dz = cameraTaZ(aspect) - cameraRoZ(aspect);
    let len = <f32>Math.sqrt(<f64>(dy * dy + dz * dz));
    let k = len > 0.0001 ? -dy / len : 0.600;
    if (k < 0.18) { k = 0.18; }
    if (k > 1.0) { k = 1.0; }
    return k;
}

// Project a world point into isotropic height-normalized screen coordinates.
// x/y share the focal scale (so circular radii stay circular); out[2] is the
// camera depth and out[3] is focal length for perspective sizing.
export function cameraProjectScreen(
    aspect: f32,
    wx: f32,
    wy: f32,
    wz: f32,
    out: StaticArray<f32>,
): void {
    let roY = cameraRoY(aspect);
    let roZ = cameraRoZ(aspect);
    let taY = cameraTaY(aspect);
    let taZ = cameraTaZ(aspect);
    let focal = cameraFocal(aspect);
    let fy = taY - roY;
    let fz = taZ - roZ;
    let fl = <f32>Math.sqrt(<f64>(fy * fy + fz * fz));
    let fwy = fy / fl;
    let fwz = fz / fl;

    // Camera rig centered on x = 0: rt = normalize(cross(fw, up)) = (±1, 0, 0)
    let rx: f32 = fwz > 0.0 ? -1.0 : 1.0;
    // up = cross(rt, fw) = (0, -rx*fwz, rx*fwy)
    let upy = -rx * fwz;
    let upz = rx * fwy;

    let vx = wx;
    let vy = wy - roY;
    let vz = wz - roZ;
    let depth = vy * fwy + vz * fwz;
    let px = vx * rx;
    let py = vy * upy + vz * upz;
    out[0] = (px / depth) * focal;
    out[1] = (py / depth) * focal;
    out[2] = depth;
    out[3] = focal;
}
