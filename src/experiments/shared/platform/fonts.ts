export interface FontFaceDef {
  readonly family: string
  readonly url: string
  readonly weight: string
  readonly style?: 'normal' | 'italic'
}

/** Injects self-hosted WOFF2 font faces once under the given style tag ID. */
export function installFontFaces(styleId: string, faces: readonly FontFaceDef[]): void {
  if (typeof document === 'undefined' || document.querySelector(`#${styleId}`)) {
    return
  }
  const css = faces
    .map(
      (face) =>
        `@font-face{font-family:'${face.family}';src:url('${face.url}') format('woff2');` +
        `font-weight:${face.weight};font-style:${face.style ?? 'normal'};font-display:swap;}`,
    )
    .join('')
  const style = document.createElement('style')
  style.id = styleId
  style.textContent = css
  document.head.appendChild(style)
}
