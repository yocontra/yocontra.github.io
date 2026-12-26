import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2'
import crimsonProItalic from '@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-italic.woff2'
import crimsonPro from '@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-normal.woff2'
import { type FontFaceDef, installFontFaces } from '../../shared/platform/fonts.ts'

const FACES: readonly FontFaceDef[] = [
  { family: 'Cinzel', url: cinzel, weight: '400 900', display: 'block' },
  { family: 'Crimson Pro', url: crimsonPro, weight: '400 700', display: 'block' },
  {
    family: 'Crimson Pro',
    url: crimsonProItalic,
    weight: '400 700',
    style: 'italic',
    display: 'block',
  },
]

const STYLE_ID = 'spirit-siege-fonts'

/** Injects the game's self-hosted font faces once. */
export function installFonts(): void {
  installFontFaces(STYLE_ID, FACES)
}
