// Order of the models in meshes.bin (see tools/pack.py).
export const MODELS = [
  'candle',
  'diver',
  'widow',
  'jester',
  'sheet',
  'host',
  'lantern',
  'door',
  'leaf',
  'post',
  'chain',
  'hourglass',
  'arrow',
  'eye',
  'bomb',
  'candelabra',
  'candles',
  'books',
  'chair',
  'clock',
  'urn',
  'globe',
  'grave',
  'pumpkin',
  'tree',
  'topiary',
  'crate',
  'barrel',
  'pillar',
  'chest',
  'organ',
  'fence',
] as const
export type ModelName = (typeof MODELS)[number]


/** Match colors in linear light, in the order of the ghost models. */
export const COLOR_R: readonly number[] = [1.0, 0.012, 0.36, 0.90, 0.20];
export const COLOR_G: readonly number[] = [0.20, 0.22, 0.07, 0.03, 0.74];
export const COLOR_B: readonly number[] = [0.01, 0.95, 0.90, 0.08, 0.16];
