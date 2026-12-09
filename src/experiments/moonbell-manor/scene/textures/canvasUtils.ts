import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

export function makeCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return { canvas, ctx: canvas.getContext('2d') }
}

/**
 * Applies high-quality trilinear mipmapping + 8x anisotropic filtering (auto-clamped to GPU max)
 * to any CanvasTexture so angled 3D surfaces stay razor-sharp without shimmer.
 */
export function enhanceCanvasTexture(canvas: HTMLCanvasElement, isSrgb = true): CanvasTexture {
  const tex = new CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 8
  if (isSrgb) {
    tex.colorSpace = SRGBColorSpace
  }
  return tex
}
