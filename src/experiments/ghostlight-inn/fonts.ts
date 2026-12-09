import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2'
import lora from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2'
import loraItalic from '@fontsource-variable/lora/files/lora-latin-wght-italic.woff2'
import spectral600 from '@fontsource/spectral/files/spectral-latin-600-normal.woff2'
import spectral700 from '@fontsource/spectral/files/spectral-latin-700-normal.woff2'
import spectral800 from '@fontsource/spectral/files/spectral-latin-800-normal.woff2'

interface FontFace {
  readonly family: string
  readonly url: string
  readonly weight: string
  readonly style?: 'normal' | 'italic'
}

const FACES: readonly FontFace[] = [
  { family: 'Cinzel', url: cinzel, weight: '400 900' },
  { family: 'Lora', url: lora, weight: '400 700' },
  { family: 'Lora', url: loraItalic, weight: '400 700', style: 'italic' },
  { family: 'Spectral', url: spectral600, weight: '600' },
  { family: 'Spectral', url: spectral700, weight: '700' },
  { family: 'Spectral', url: spectral800, weight: '800' },
]

const STYLE_ID = 'ghostlight-inn-fonts'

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
