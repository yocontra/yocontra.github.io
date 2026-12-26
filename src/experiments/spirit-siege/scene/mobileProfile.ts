import { isCoarsePointer } from '../../shared/platform/device.ts'

const SCREEN_W = globalThis.screen?.width ?? globalThis.innerWidth ?? 1024
const SCREEN_H = globalThis.screen?.height ?? globalThis.innerHeight ?? 768

/** True for compact touch phones (e.g. iPhone 13 mini 375×812) where TBDR fillrate & draw calls dominate. */
export const IS_COMPACT_MOBILE_GPU = isCoarsePointer() && Math.min(SCREEN_W, SCREEN_H) <= 560
