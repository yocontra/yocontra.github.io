// Order of the models in meshes.bin (see .spectral-art-work/pack.py).
export const enum Model {
    candle, diver, widow, jester, sheet,
    lantern, door, post, chain, hourglass, arrow, eye, bomb,
    candelabra, candles, books, chair, clock, urn, globe, grave, pumpkin,
    tree, topiary, crate, barrel, pillar, chest, organ, fence,
}

/** Match colors in linear light, in the order of the ghost models. */
export const COLOR_R: StaticArray<f64> = [1.0, 0.012, 0.36, 0.90, 0.20];
export const COLOR_G: StaticArray<f64> = [0.20, 0.22, 0.07, 0.03, 0.74];
export const COLOR_B: StaticArray<f64> = [0.01, 0.95, 0.90, 0.08, 0.16];
/** The same colors for the interface. */
export const COLOR_UI: StaticArray<u32> = [0xFFFF9A3C, 0xFF3DB9FF, 0xFFA76BFF, 0xFFFF4D62, 0xFF6BE36B];
