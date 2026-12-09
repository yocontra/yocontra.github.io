import { type CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three'
import { enhanceCanvasTexture, makeCanvas } from './canvasUtils.ts'

/**
 * Hand-painted Victorian Brocade Velvet Drapery Texture with vertical woven sheen
 * and antique-gold scalloped hem embroidery for window curtains & velvet trims.
 */
export function createVelvetDraperyTexture(baseHex = '#57122d'): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256)
  if (ctx) {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, 256, 256)

    for (let x = 0; x < 256; x += 32) {
      const fGrad = ctx.createLinearGradient(x, 0, x + 32, 0)
      fGrad.addColorStop(0, 'rgba(10, 4, 12, 0.45)')
      fGrad.addColorStop(0.45, 'rgba(255, 195, 210, 0.12)')
      fGrad.addColorStop(1, 'rgba(10, 4, 12, 0.45)')
      ctx.fillStyle = fGrad
      ctx.fillRect(x, 0, 32, 256)
    }

    ctx.fillStyle = 'rgba(230, 176, 76, 0.16)'
    for (let y = 24; y < 210; y += 36) {
      for (let x = 16; x < 256; x += 32) {
        ctx.beginPath()
        ctx.moveTo(x, y - 8)
        ctx.lineTo(x + 5, y)
        ctx.lineTo(x, y + 8)
        ctx.lineTo(x - 5, y)
        ctx.closePath()
        ctx.fill()
      }
    }

    ctx.fillStyle = 'rgba(217, 150, 48, 0.85)'
    ctx.fillRect(0, 232, 256, 6)
    ctx.fillRect(0, 244, 256, 3)
  }
  const tex = enhanceCanvasTexture(canvas, true)
  tex.wrapS = RepeatWrapping
  tex.wrapT = ClampToEdgeWrapping
  return tex
}

/** Hand-painted woven crimson-and-gold hearth & entryway runner rug texture. */
export function createWovenRunnerTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128)
  if (ctx) {
    ctx.fillStyle = '#5c1830'
    ctx.fillRect(0, 0, 256, 128)
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)'
      ctx.fillRect(0, y, 256, 2)
    }
    ctx.strokeStyle = '#ca8a04'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, 236, 108)
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)'
    ctx.lineWidth = 3
    ctx.strokeRect(20, 20, 216, 88)
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'
    ctx.beginPath()
    ctx.moveTo(128, 36)
    ctx.lineTo(148, 64)
    ctx.lineTo(128, 92)
    ctx.lineTo(108, 64)
    ctx.closePath()
    ctx.fill()
  }
  return enhanceCanvasTexture(canvas, true)
}
