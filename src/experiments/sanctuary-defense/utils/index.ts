/**
 * @fileoverview Canonical barrel export for shared game utilities.
 *
 * Re-exports shared helpers, components, and types from `./BackgroundMusic`
 * and `./helper` so imports from `./utils` or `../utils` resolve cleanly when
 * `utils/` is a directory.
 */

export {
  BackgroundMusic,
  createSeamlessLoopBuffer,
  scanAudioBoundaries,
  type AudioBoundaries,
  type BackgroundMusicProps,
  type SeamlessLoopResult,
} from './BackgroundMusic'
export {
  MenuOverlay,
  Overlay,
  clamp,
  createFixedStepper,
  drawAsset,
  drawBackground,
  formatTime,
  gameAudio,
  prepareCanvas,
  shuffle,
  useAssets,
  useAutoFocus,
  useInput,
  useIsMobile,
  useModalDialog,
  useOverlayFocusNavigation,
  type Entity,
  type GamePhase,
  type GameState,
  type InputAction,
  type InputSnapshot,
  type MenuOverlayProps,
  type OverlayProps,
  type OverlayTone,
  type PointerState,
  type Position,
  type SpriteConfig,
} from './helper'
