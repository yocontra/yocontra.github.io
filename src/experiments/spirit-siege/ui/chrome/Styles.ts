import type { CSSProperties } from 'react'

const DAMASK_SVG =
  "<svg width='44' height='44' viewBox='0 0 44 44' xmlns='http://www.w3.org/2000/svg'>" +
  "<path d='M22 4C25 11 29 15 36 22C29 29 25 33 22 40C19 33 15 29 8 22C15 15 19 11 22 4Z' fill='none' stroke='#d4af37' stroke-opacity='0.06' stroke-width='0.9'/>" +
  "<circle cx='22' cy='22' r='2.1' fill='none' stroke='#d4af37' stroke-opacity='0.09' stroke-width='0.8'/>" +
  "<circle cx='22' cy='22' r='0.8' fill='#d4af37' fill-opacity='0.12'/>" +
  "<path d='M0 0L4 4M44 0L40 4M0 44L4 40M44 44L40 40' stroke='#d4af37' stroke-opacity='0.07' stroke-width='0.8'/></svg>"

export const VICTORIAN_DAMASK_URI = `url("data:image/svg+xml,${encodeURIComponent(DAMASK_SVG)}")`

const panelBg = (top: string, bot: string, shadow: string): CSSProperties => ({
  backgroundImage: `${VICTORIAN_DAMASK_URI}, linear-gradient(180deg, rgba(${top}, 0.96) 0%, rgba(${bot}, 0.98) 100%)`,
  boxShadow: shadow,
})

export const GAME_PANEL_STYLE = panelBg(
  '28, 21, 35',
  '14, 10, 19',
  'inset 0 1px 0 rgba(235, 210, 143, 0.28), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -4px 14px rgba(0, 0, 0, 0.78), 0 22px 50px rgba(0, 0, 0, 0.84)',
)

export const GAME_DOCK_STYLE = panelBg(
  '26, 20, 33',
  '13, 9, 17',
  'inset 0 1px 0 rgba(235, 210, 143, 0.3), inset 0 0 0 1px rgba(201, 162, 75, 0.14), inset 0 -3px 10px rgba(0, 0, 0, 0.78), 0 16px 38px rgba(0, 0, 0, 0.78)',
)

export const GAME_HEADER_STYLE = panelBg(
  '24, 18, 30',
  '12, 9, 16',
  'inset 0 -1px 0 rgba(201, 162, 75, 0.32), 0 6px 22px rgba(0, 0, 0, 0.68)',
)
