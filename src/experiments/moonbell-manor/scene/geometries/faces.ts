import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

export type StylizedFaceVariant =
  | 'caretaker'
  | 'hollow'
  | 'mourning'
  | 'eclipse'
  | 'botanist'
  | 'musician'
  | 'chef'

function fillVerticalGradient(
  ctx: CanvasRenderingContext2D,
  topHex: string,
  bottomHex: string,
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, 256)
  bg.addColorStop(0, topHex)
  bg.addColorStop(1, bottomHex)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 256)
}

function paintCaretakerFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#e5bfa2', '#d3a585')

  for (const dx of [-52, 52]) {
    const blush = ctx.createRadialGradient(cx + dx, cy + 20, 2, cx + dx, cy + 20, 22)
    blush.addColorStop(0, 'rgba(219, 112, 126, 0.55)')
    blush.addColorStop(1, 'rgba(219, 112, 126, 0)')
    ctx.fillStyle = blush
    ctx.fillRect(cx + dx - 28, cy - 5, 56, 56)
  }

  for (const dx of [-32, 32]) {
    ctx.fillStyle = '#f8f2eb'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy - 2, 15, 18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#854d1e'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy, 10.5, 13, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#181024'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy + 1, 6, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx + dx - 4, cy - 5, 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx + dx + 3.5, cy + 5, 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#241421'
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(cx + dx, cy + 1, 16, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
    ctx.strokeStyle = '#3b211a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(cx + dx - 14, cy - 24)
    ctx.quadraticCurveTo(cx + dx, cy - 30, cx + dx + 14, cy - 24)
    ctx.stroke()
  }

  ctx.strokeStyle = '#7d4436'
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy + 22, 12, 0.2 * Math.PI, 0.8 * Math.PI)
  ctx.stroke()
}

function paintHollowFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#cfc7d8', '#9c92ad')

  for (const dx of [-32, 32]) {
    ctx.fillStyle = '#120b1f'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy - 2, 18, 22, dx < 0 ? -0.14 : 0.14, 0, Math.PI * 2)
    ctx.fill()
    const g = ctx.createRadialGradient(cx + dx, cy - 2, 1, cx + dx, cy - 2, 11)
    g.addColorStop(0, '#fde047')
    g.addColorStop(0.55, '#f59e0b')
    g.addColorStop(1, 'rgba(245, 158, 11, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx + dx, cy - 2, 11, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#181026'
  ctx.beginPath()
  ctx.moveTo(cx, cy + 12)
  ctx.lineTo(cx - 7, cy + 26)
  ctx.lineTo(cx + 7, cy + 26)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#181026'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(cx - 32, cy + 40)
  ctx.quadraticCurveTo(cx, cy + 50, cx + 32, cy + 40)
  ctx.stroke()
  for (let t = -20; t <= 20; t += 10) {
    ctx.beginPath()
    ctx.moveTo(cx + t, cy + 38)
    ctx.lineTo(cx + t, cy + 49)
    ctx.stroke()
  }
}

function paintMourningFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#d8c8de', '#ab96b8')

  for (const dx of [-30, 30]) {
    const sh = ctx.createRadialGradient(cx + dx, cy + 2, 3, cx + dx, cy + 2, 22)
    sh.addColorStop(0, 'rgba(72, 20, 58, 0.72)')
    sh.addColorStop(1, 'rgba(72, 20, 58, 0)')
    ctx.fillStyle = sh
    ctx.fillRect(cx + dx - 24, cy - 22, 48, 48)

    ctx.fillStyle = '#1a0c21'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy + 2, 14, 10, dx < 0 ? 0.12 : -0.12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fb7185'
    ctx.beginPath()
    ctx.arc(cx + dx, cy + 2, 6.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffe4e6'
    ctx.beginPath()
    ctx.arc(cx + dx - 2.5, cy, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(253, 164, 175, 0.8)'
    ctx.beginPath()
    ctx.ellipse(cx + dx + (dx < 0 ? -4 : 4), cy + 20, 2.8, 6.5, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#9f1239'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 32, 9, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

function paintBotanistFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#d2e2d6', '#9ab7a5')

  for (const dx of [-30, 30]) {
    ctx.fillStyle = '#0f2924'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy, 14, 12, dx < 0 ? -0.1 : 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#34d399'
    ctx.beginPath()
    ctx.arc(cx + dx, cy, 7.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ecfdf5'
    ctx.beginPath()
    ctx.arc(cx + dx - 2.5, cy - 2.5, 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#0f766e'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(cx + dx * 1.45, cy + 20, 8, 0.2, Math.PI * 1.2)
    ctx.stroke()
  }

  ctx.strokeStyle = '#115e59'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy + 24, 11, 0.22 * Math.PI, 0.78 * Math.PI)
  ctx.stroke()
}

function paintMusicianFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#c8cce0', '#9298b8')

  ctx.fillStyle = '#f1ead8'
  ctx.beginPath()
  ctx.ellipse(cx + 28, cy - 4, 46, 58, -0.08, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#d97706'
  ctx.lineWidth = 4
  ctx.stroke()

  for (const dx of [-30, 30]) {
    ctx.fillStyle = '#141028'
    ctx.beginPath()
    ctx.ellipse(cx + dx, cy - 2, 15, 11, dx < 0 ? 0.14 : -0.14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = dx > 0 ? '#fbbf24' : '#60a5fa'
    ctx.beginPath()
    ctx.arc(cx + dx, cy - 2, 6.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx + dx - 2, cy - 4, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.strokeStyle = '#31254d'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 14, cy + 30)
  ctx.quadraticCurveTo(cx + 2, cy + 36, cx + 18, cy + 26)
  ctx.stroke()
}

function paintChefFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  fillVerticalGradient(ctx, '#ebd3c0', '#caa790')

  for (const dx of [-50, 50]) {
    const ch = ctx.createRadialGradient(cx + dx, cy + 16, 2, cx + dx, cy + 16, 24)
    ch.addColorStop(0, 'rgba(225, 92, 108, 0.58)')
    ch.addColorStop(1, 'rgba(225, 92, 108, 0)')
    ctx.fillStyle = ch
    ctx.fillRect(cx + dx - 26, cy - 10, 52, 52)
  }

  for (const dx of [-30, 30]) {
    ctx.fillStyle = '#241510'
    ctx.beginPath()
    ctx.arc(cx + dx, cy - 2, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(cx + dx, cy - 2, 6.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fefce8'
    ctx.beginPath()
    ctx.arc(cx + dx - 2.5, cy - 5, 2.6, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#f8f2eb'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx + dx - 14, cy - 20)
    ctx.quadraticCurveTo(cx + dx, cy - 28, cx + dx + 14, cy - 20)
    ctx.stroke()
  }

  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy + 26, 15, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
}

function paintEclipseFace(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.fillStyle = '#19122b'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = '#d97706'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, 74, 0, Math.PI * 2)
  ctx.stroke()

  for (const dx of [-28, 28]) {
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.moveTo(cx + dx - 16, cy)
    ctx.quadraticCurveTo(cx + dx, cy - 14, cx + dx + 16, cy)
    ctx.quadraticCurveTo(cx + dx, cy + 12, cx + dx - 16, cy)
    ctx.fill()
  }
  ctx.fillStyle = '#5eead4'
  ctx.beginPath()
  ctx.moveTo(cx, cy - 42)
  ctx.lineTo(cx + 8, cy - 28)
  ctx.lineTo(cx, cy - 14)
  ctx.lineTo(cx - 8, cy - 28)
  ctx.closePath()
  ctx.fill()
}

const FACE_PAINTERS: Record<
  StylizedFaceVariant,
  (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void
> = {
  caretaker: paintCaretakerFace,
  hollow: paintHollowFace,
  mourning: paintMourningFace,
  botanist: paintBotanistFace,
  musician: paintMusicianFace,
  chef: paintChefFace,
  eclipse: paintEclipseFace,
}

/**
 * Paints a crisp, expressive stylized character face texture onto a UV-mapped sphere.
 * Painted centered at u = 0.5 so rotating the head sphere by +Math.PI/2 on Y places
 * the face dead-center on -Z.
 */
export function createStylizedFaceTexture(variant: StylizedFaceVariant): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    FACE_PAINTERS[variant](ctx, 256, 128)
  }
  const tex = new CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 8
  tex.colorSpace = SRGBColorSpace
  return tex
}
