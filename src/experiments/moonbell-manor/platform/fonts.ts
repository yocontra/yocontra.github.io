import spectral600 from '@fontsource/spectral/files/spectral-latin-600-normal.woff2'
import spectral700 from '@fontsource/spectral/files/spectral-latin-700-normal.woff2'
import spectral800 from '@fontsource/spectral/files/spectral-latin-800-normal.woff2'
import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2'
import loraItalic from '@fontsource-variable/lora/files/lora-latin-wght-italic.woff2'
import lora from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2'
import { type FontFaceDef, installFontFaces } from '../../shared/platform/fonts.ts'

const FACES: readonly FontFaceDef[] = [
  { family: 'Cinzel', url: cinzel, weight: '400 900' },
  { family: 'Lora', url: lora, weight: '400 700' },
  { family: 'Lora', url: loraItalic, weight: '400 700', style: 'italic' },
  { family: 'Spectral', url: spectral600, weight: '600' },
  { family: 'Spectral', url: spectral700, weight: '700' },
  { family: 'Spectral', url: spectral800, weight: '800' },
]

const STYLE_ID = 'moonbell-manor-fonts'

/** Injects Moonbell Manor's self-hosted font faces once. */
export function installFonts(): void {
  installFontFaces(STYLE_ID, FACES)
}
