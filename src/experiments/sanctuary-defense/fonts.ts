import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2'
import crimsonPro from '@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-normal.woff2'
import crimsonProItalic from '@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-italic.woff2'

interface FontFace {
  readonly family: string
  readonly url: string
  readonly weight: string
  readonly style?: 'normal' | 'italic'
}

const FACES: readonly FontFace[] = [
  { family: 'Cinzel', url: cinzel, weight: '400 900' },
  { family: 'Crimson Pro', url: crimsonPro, weight: '400 700' },
  { family: 'Crimson Pro', url: crimsonProItalic, weight: '400 700', style: 'italic' },
]

const STYLE_ID = 'sanctuary-defense-fonts'

/** Injects the game's self-hosted font faces once. */
export function installFonts(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
  const css = FACES.map(
    (face) =>
      `@font-face{font-family:'${face.family}';src:url('${face.url}') format('woff2');` +
      `font-weight:${face.weight};font-style:${face.style ?? 'normal'};font-display:swap;}`,
  ).join('')
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = css
  document.head.appendChild(style)
}
