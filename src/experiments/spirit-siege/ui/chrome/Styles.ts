import type { CSSProperties } from 'react'

/**
 * Authentic Paranormal Victorian Fleur-de-Lis Damask Wallpaper SVG Tile (smoked gold on obsidian plum).
 * Used across EVERY modal, HUD bar, and command dock for total visual coherence.
 */
const DAMASK_SVG =
  "<svg width='44' height='44' viewBox='0 0 44 44' xmlns='http://www.w3.org/2000/svg'>" +
  "<path d='M22 4C25 11 29 15 36 22C29 29 25 33 22 40C19 33 15 29 8 22C15 15 19 11 22 4Z' " +
  "fill='none' stroke='#d4af37' stroke-opacity='0.06' stroke-width='0.9'/>" +
  "<circle cx='22' cy='22' r='2.1' fill='none' stroke='#d4af37' stroke-opacity='0.09' stroke-width='0.8'/>" +
  "<circle cx='22' cy='22' r='0.8' fill='#d4af37' fill-opacity='0.12'/>" +
  "<path d='M0 0L4 4M44 0L40 4M0 44L4 40M44 44L40 40' stroke='#d4af37' stroke-opacity='0.07' stroke-width='0.8'/>" +
  '</svg>'

export const VICTORIAN_DAMASK_URI = `url("data:image/svg+xml,${encodeURIComponent(DAMASK_SVG)}")`

/** Unified Smoked-Mahogany & Tarnished-Brass Modal Panel Material. */
export const GAME_PANEL_STYLE: CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(28, 21, 35, 0.96) 0%, rgba(14, 10, 19, 0.98) 100%)`,
  boxShadow:
    'inset 0 1px 0 rgba(235, 210, 143, 0.28), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -4px 14px rgba(0, 0, 0, 0.78), 0 22px 50px rgba(0, 0, 0, 0.84)',
}

/** Unified Victorian Command Dock Material (Bottom HUD & Start Crest). */
export const GAME_DOCK_STYLE: CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(26, 20, 33, 0.95) 0%, rgba(13, 9, 17, 0.97) 100%)`,
  boxShadow:
    'inset 0 1px 0 rgba(235, 210, 143, 0.3), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -3px 10px rgba(0, 0, 0, 0.78), 0 16px 38px rgba(0, 0, 0, 0.78)',
}

/** Unified Top Header Bar Material (Cast Wrought-Iron + Brass Moulding). */
export const GAME_HEADER_STYLE: CSSProperties = {
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(24, 18, 30, 0.96) 0%, rgba(12, 9, 16, 0.98) 100%)`,
  boxShadow: 'inset 0 -1px 0 rgba(201, 162, 75, 0.32), 0 6px 22px rgba(0, 0, 0, 0.68)',
}

/** Unified Recessed Inner Ledger / Apothecary Card Material (for rows, stat boxes, tips). */
export const VICTORIAN_CARD_STYLE: CSSProperties = {
  backgroundImage: 'linear-gradient(180deg, rgba(22, 16, 28, 0.92) 0%, rgba(12, 9, 17, 0.96) 100%)',
  borderColor: 'rgba(201, 162, 75, 0.32)',
  boxShadow: 'inset 0 1px 0 rgba(235, 210, 143, 0.12), inset 0 -2px 6px rgba(0, 0, 0, 0.65)',
}

/** Recessed Victorian Apothecary HUD Chip Material (Coins, Round, Score, Map Name). */
export const VICTORIAN_CHIP_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, rgba(28, 21, 34, 0.94) 0%, rgba(14, 10, 19, 0.97) 100%)',
  boxShadow: 'inset 0 1px 0 rgba(235, 210, 143, 0.2), inset 0 -1.5px 4px rgba(0, 0, 0, 0.75)',
}
