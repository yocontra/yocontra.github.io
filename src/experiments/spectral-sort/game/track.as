// Spectral Sort — shared five-lap oval labyrinth geometry around the cloche.
// Lanes are concentric in normalized (u, v) space and mapped to a tall oval
// in world space so the track fills the table and portrait screen:
//   x = TRACK_RX * u,  z = TRACK_Z0 + TRACK_RZ * v.
// The chain enters at back-right (-52 deg) and spirals inward around the
// front of the cloche to the veil basin at front-center (90 deg).
// The shader constants in scene.wgsl mirror these values exactly.

export const TRACK_RX: f32 = 1.60;
export const TRACK_RZ: f32 = 2.14;
export const TRACK_Z0: f32 = -0.14;
export const TRACK_LANE_COUNT: i32 = 5;

// Normalized lane radii (outer -> inner), start/end angles, hairpin handles.
export const TRACK_LANE_R: StaticArray<f32> = [1.00, 0.86, 0.72, 0.58, 0.44];
export const TRACK_LANE_A0: StaticArray<f32> = [
    -0.90757121, 3.94444411, -0.69813170, 3.73500460, -0.48869219
];
export const TRACK_LANE_A1: StaticArray<f32> = [
    4.04916386, -0.80285146, 3.83972435, -0.59341195, 1.57079633
];
export const TRACK_HANDLES: StaticArray<f32> = [0.16, 0.16, 0.16, 0.15];

// Approximate physical length of each segment in travel order:
// lane0 arc, hp0, lane1 arc, hp1, lane2 arc, hp2, lane3 arc, hp3, lane4 arc.
export const TRACK_SEG_LENS: StaticArray<f32> = [
    9.58063, 0.61412, 7.90582, 0.61106, 6.33115, 0.60757, 4.86183, 0.57847, 1.75152
];
export const TRACK_TOTAL_LEN: f32 = 32.8422;

export const TRACK_START_X: f32 = 0.98505836;
export const TRACK_START_Z: f32 = -1.82634301;
export const TRACK_END_X: f32 = 0.0;
export const TRACK_END_Z: f32 = 0.8016;
