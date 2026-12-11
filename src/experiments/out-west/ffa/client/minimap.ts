import type { TownLayout } from '../sim/layout.ts'
export interface MapDot {
  x: number
  z: number
}
export interface MapFrame {
  self: (MapDot & { aim: number }) | null
  others: readonly MapDot[]
  bags: readonly MapDot[]
  strongbox: MapDot | null
  mostWanted: (MapDot & { you: boolean }) | null
  callout: MapDot | null
  heading?: number | null
  bank?: MapDot | null
}
const PAD = 4
const BUILDING_FILL: Record<string, string> = { bank: '#edc46a', stage_line: '#87a995' }

export class Minimap {
  readonly el: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private readonly base: HTMLCanvasElement
  private readonly size: number
  private readonly px: number
  private readonly half: number
  private readonly scale: number
  private northGlyph: HTMLCanvasElement | null = null
  constructor(layout: TownLayout, cssSize: number) {
    this.size = cssSize
    this.px = Math.round(cssSize * Math.min(2, window.devicePixelRatio || 1))
    this.half = this.px / 2
    this.scale = (this.px - PAD * 2) / layout.size
    this.el = document.createElement('canvas')
    this.el.className = 'fr-map'
    this.el.width = this.px
    this.el.height = this.px
    this.el.style.width = `${cssSize}px`
    this.el.style.height = `${cssSize}px`
    this.el.setAttribute('aria-label', 'Map of Perdition')
    this.ctx = this.el.getContext('2d')
    this.base = this.bake(layout)
  }
  private bake(layout: TownLayout): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.width = this.px
    c.height = this.px
    const ctx = c.getContext('2d')
    if (!ctx) {
      return c
    }
    ctx.fillStyle = 'rgba(35, 29, 23, 0.88)'
    ctx.beginPath()
    ctx.roundRect(0, 0, this.px, this.px, this.px * 0.08)
    ctx.fill()
    ctx.save()
    ctx.translate(PAD, PAD)
    ctx.scale(this.scale, this.scale)
    ctx.fillStyle = '#cbb188'
    ctx.fillRect(
      0,
      layout.creek.z + layout.creek.d,
      layout.size,
      layout.size - layout.creek.z - layout.creek.d,
    )
    ctx.fillStyle = '#486a77'
    ctx.fillRect(layout.creek.x, layout.creek.z + 1.4, layout.creek.w, layout.creek.d - 2.6)
    ctx.fillStyle = '#9a7a54'
    const br = layout.creek.bridge
    ctx.fillRect(br.x, br.z, br.w, br.d)
    ctx.fillStyle = '#b69a76'
    for (const s of layout.streets) {
      ctx.fillRect(s.x, s.z, s.w, s.d)
    }
    for (const b of layout.buildings) {
      ctx.fillStyle = BUILDING_FILL[b.kind] ?? '#4b3c30'
      ctx.fillRect(b.x, b.z, b.w, b.d)
    }
    const buffers = layout.cover.filter((c2) => c2.kind === 'buffer')
    if (buffers.length >= 2) {
      const xs = buffers.map((c2) => c2.x + c2.w / 2)
      const tz = (buffers[0]?.z ?? 0) + (buffers[0]?.d ?? 0) / 2
      ctx.fillStyle = '#5a4a3a'
      ctx.fillRect(Math.min(...xs), tz - 1.1, Math.max(...xs) - Math.min(...xs), 2.2)
    }
    for (const c2 of layout.cover) {
      if (c2.kind !== 'post') {
        ctx.fillStyle = c2.low ? '#8a6e50' : '#4a3424'
        ctx.fillRect(c2.x, c2.z, Math.max(0.8, c2.w), Math.max(0.8, c2.d))
      }
    }
    ctx.fillStyle = '#ffd860'
    for (const z of layout.zones) {
      if (z.kind === 'bank') {
        circle(ctx, [z.x, z.z], 1.1)
      }
    }
    const bank = layout.buildings.find((b) => b.kind === 'bank')
    if (bank) {
      ctx.fillStyle = '#3a2810'
      ctx.font = `bold ${bank.d * 0.8}px Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('$', bank.x + bank.w / 2, bank.z + bank.d / 2 + 1)
    }
    ctx.restore()
    return c
  }
  private readonly at = (d: MapDot): [number, number] => [
    PAD + d.x * this.scale,
    PAD + d.z * this.scale,
  ]
  draw(f: MapFrame, nowS: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    const r = this.px / this.size
    ctx.clearRect(0, 0, this.px, this.px)
    const heading = f.heading ?? null
    if (heading !== null && f.self) {
      const [sx, sy] = this.at(f.self)
      const zoom = (this.px - PAD * 2) / (64 * this.scale)
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(0, 0, this.px, this.px, this.px * 0.08)
      ctx.fillStyle = 'rgba(35, 29, 23, 0.88)'
      ctx.fill()
      ctx.clip()
      ctx.translate(this.half, this.half)
      ctx.rotate(-Math.PI / 2 - heading)
      ctx.scale(zoom, zoom)
      ctx.translate(-sx, -sy)
      ctx.drawImage(this.base, 0, 0)
      this.dots(f, nowS, r / zoom)
      ctx.restore()
      this.north(heading, r)
      ctx.save()
      ctx.translate(this.half, this.half)
      ctx.rotate(-Math.PI / 2)
      arrow(ctx, r)
      ctx.restore()
      return
    }
    ctx.drawImage(this.base, 0, 0)
    this.dots(f, nowS, r)
    if (f.self) {
      const [x, y] = this.at(f.self)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(f.self.aim)
      arrow(ctx, r)
      ctx.restore()
    }
  }
  private north(heading: number, r: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    let g = this.northGlyph
    if (!g) {
      g = document.createElement('canvas')
      const side = Math.ceil(16 * r)
      g.width = side
      g.height = side
      const gc = g.getContext('2d')
      if (gc) {
        gc.fillStyle = '#f0d898'
        gc.strokeStyle = '#1a120a'
        gc.lineWidth = 2 * r
        gc.font = `bold ${10 * r}px Georgia, serif`
        gc.textAlign = 'center'
        gc.textBaseline = 'middle'
        gc.strokeText('N', side / 2, side / 2)
        gc.fillText('N', side / 2, side / 2)
      }
      this.northGlyph = g
    }
    const a = -Math.PI - heading
    const rad = this.half - 9 * r
    ctx.drawImage(
      g,
      this.half + Math.cos(a) * rad - g.width / 2,
      this.half + Math.sin(a) * rad - g.height / 2,
    )
  }
  private dots(f: MapFrame, nowS: number, r: number): void {
    const ctx = this.ctx
    if (!ctx) {
      return
    }
    ctx.fillStyle = '#ffd860'
    for (const b of f.bags) {
      const [x, y] = this.at(b)
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    ctx.fillStyle = '#e04a32'
    for (const o of f.others) {
      circle(ctx, this.at(o), 2.2 * r)
    }
    if (f.strongbox) {
      const [x, y] = this.at(f.strongbox)
      const p = 1 + Math.sin(nowS * 5) * 0.2
      ctx.fillStyle = '#ffcf4a'
      ctx.strokeStyle = '#2a1a08'
      ctx.lineWidth = r
      const [rx, ry, rw, rh] = [x - 3.5 * r * p, y - 2.5 * r * p, 7 * r * p, 5 * r * p]
      ctx.fillRect(rx, ry, rw, rh)
      ctx.strokeRect(rx, ry, rw, rh)
    }
    if (f.callout) {
      ctx.strokeStyle = '#ff5a3a'
      ctx.lineWidth = 1.5 * r
      circle(ctx, this.at(f.callout), (5 + Math.sin(nowS * 8)) * r, true)
    }
    if (f.mostWanted) {
      const [x, y] = this.at(f.mostWanted)
      star(ctx, { x, y }, (f.mostWanted.you ? 6 : 5.5) * r, nowS)
    }
    if (f.bank && f.self) {
      const [sx, sy] = this.at(f.self)
      const bank = this.at(f.bank)
      ctx.save()
      ctx.strokeStyle = 'rgba(255, 216, 96, 0.85)'
      ctx.lineWidth = 1.5 * r
      ctx.setLineDash([3 * r, 3 * r])
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(bank[0], bank[1])
      ctx.stroke()
      ctx.setLineDash([])
      circle(ctx, bank, (4 + Math.sin(nowS * 6)) * r, true)
      ctx.restore()
    }
  }
}
function circle(
  ctx: CanvasRenderingContext2D,
  [x, y]: readonly [number, number],
  rad: number,
  stroke = false,
): void {
  ctx.beginPath()
  ctx.arc(x, y, rad, 0, Math.PI * 2)
  if (stroke) {
    ctx.stroke()
  } else {
    ctx.fill()
  }
}
function arrow(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#1a120a'
  ctx.lineWidth = r
  ctx.beginPath()
  ctx.moveTo(5 * r, 0)
  ctx.lineTo(-3.5 * r, 3.2 * r)
  ctx.lineTo(-2 * r, 0)
  ctx.lineTo(-3.5 * r, -3.2 * r)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}
function star(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  rad: number,
  t: number,
): void {
  ctx.save()
  ctx.translate(pos.x, pos.y)
  ctx.rotate(Math.sin(t * 2) * 0.15)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 === 0 ? rad : rad * 0.45
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fillStyle = '#ffd030'
  ctx.strokeStyle = '#3a2400'
  ctx.lineWidth = rad * 0.18
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
