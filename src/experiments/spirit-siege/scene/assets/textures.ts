import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { mulberry32 } from '../../../shared/utils/random.ts'

export function makeCanvasTex(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 256,
  repeat: [number, number] = [1, 1],
  isColor = true,
): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (ctx) {
    draw(ctx, size, size)
  }
  const tex = new CanvasTexture(c)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  if (isColor) {
    tex.colorSpace = SRGBColorSpace
  }
  return tex
}

function buildWoodPair(): { woodTex: CanvasTexture; woodBump: CanvasTexture } {
  const rng = mulberry32(1201)
  const woodTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#6b4226'
    ctx.fillRect(0, 0, w, h)
    const planks = 6
    const ph = h / planks
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph
      const shade = 88 + Math.floor(rng() * 34)
      ctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.44)})`
      ctx.fillRect(0, y0 + 2, w, ph - 4)
      for (let g = 0; g < 24; g++) {
        ctx.fillStyle = g % 2 === 0 ? 'rgba(38, 19, 8, 0.22)' : 'rgba(180, 128, 76, 0.14)'
        ctx.fillRect(0, y0 + 3 + rng() * (ph - 6), w, 1 + rng() * 2)
      }
      ctx.fillStyle = '#291509'
      ctx.fillRect(0, y0, w, 3)
      ctx.fillStyle = '#1e293b'
      ctx.beginPath()
      ctx.arc(16, y0 + ph * 0.5, 3, 0, Math.PI * 2)
      ctx.arc(w - 16, y0 + ph * 0.5, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  const woodBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#909090'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#202020'
        ctx.fillRect(0, (i * h) / 6, w, 4)
      }
      for (let i = 0; i < 160; i++) {
        const v = 100 + Math.floor(rng() * 70)
        ctx.fillStyle = `rgb(${v},${v},${v})`
        ctx.fillRect(0, rng() * h, w, 1.5)
      }
    },
    256,
    [1, 1],
    false,
  )
  return { woodTex, woodBump }
}

function buildStonePair(): { stoneTex: CanvasTexture; stoneBump: CanvasTexture } {
  const rng = mulberry32(1202)
  const stoneTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#283245'
    ctx.fillRect(0, 0, w, h)
    const rows = 8
    const cols = 4
    const rh = h / rows
    const rw = w / cols
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (rw * 0.5)
      for (let c = -1; c <= cols; c++) {
        const x = c * rw + off
        const y = r * rh
        const base = 78 + Math.floor(rng() * 34)
        ctx.fillStyle = `rgb(${base}, ${base + 9}, ${base + 22})`
        ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4)
        ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'
        ctx.fillRect(x + 3, y + 2, rw - 6, 3)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.34)'
        ctx.fillRect(x + 3, y + rh - 5, rw - 6, 3)
      }
    }
    for (let s = 0; s < 550; s++) {
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)'
      ctx.fillRect(rng() * w, rng() * h, 2, 2)
    }
  })

  const stoneBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#252525'
      ctx.fillRect(0, 0, w, h)
      const rows = 8
      const cols = 4
      const rh = h / rows
      const rw = w / cols
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (rw * 0.5)
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = '#d4d4d4'
          ctx.fillRect(c * rw + off + 3, r * rh + 3, rw - 6, rh - 6)
        }
      }
    },
    256,
    [1, 1],
    false,
  )
  return { stoneTex, stoneBump }
}

function buildMetalTex(): CanvasTexture {
  const rng = mulberry32(1203)
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#2a3444'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 420; i++) {
      const v = 35 + Math.floor(rng() * 48)
      ctx.fillStyle = `rgba(${v + 8}, ${v + 14}, ${v + 24}, 0.4)`
      ctx.beginPath()
      ctx.arc(rng() * w, rng() * h, 2 + rng() * 5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, w - 8, h - 8)
    ctx.fillStyle = '#64748b'
    for (let i = 16; i < w; i += 32) {
      ctx.beginPath()
      ctx.arc(i, 12, 3, 0, Math.PI * 2)
      ctx.arc(i, h - 12, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

function buildBarkPair(): { barkTex: CanvasTexture; barkBump: CanvasTexture } {
  const barkRng = mulberry32(1204)
  const barkColors = ['#1c120f', '#584036', '#2c1e19', '#4a352c']
  const barkTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#382721'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 145; i++) {
        const x = barkRng() * w
        ctx.strokeStyle = barkColors[i % 4]
        ctx.lineWidth = 2 + barkRng() * 6.5
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.bezierCurveTo(
          x + (barkRng() - 0.5) * 14,
          h * 0.33,
          x + (barkRng() - 0.5) * 14,
          h * 0.66,
          x,
          h,
        )
        ctx.stroke()
      }
      for (let m = 0; m < 28; m++) {
        const mx = barkRng() * w
        const my = barkRng() * h
        const mr = 5 + barkRng() * 14
        const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr)
        mg.addColorStop(0, m % 2 === 0 ? 'rgba(68, 108, 78, 0.38)' : 'rgba(116, 134, 104, 0.24)')
        mg.addColorStop(1, 'rgba(68, 108, 78, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(mx, my, mr, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    [2, 2],
  )

  const bRng = mulberry32(1205)
  const barkBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#707070'
      ctx.fillRect(0, 0, w, h)
      const vals = [30, 210, 120]
      for (let i = 0; i < 130; i++) {
        const x = bRng() * w
        const val = vals[i % 3]
        ctx.strokeStyle = `rgb(${val},${val},${val})`
        ctx.lineWidth = 2 + bRng() * 5
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.bezierCurveTo(
          x + (bRng() - 0.5) * 12,
          h * 0.33,
          x + (bRng() - 0.5) * 12,
          h * 0.66,
          x,
          h,
        )
        ctx.stroke()
      }
    },
    256,
    [2, 2],
    false,
  )
  return { barkTex, barkBump }
}

function buildFoliageTextures(): {
  leafClusterTex: CanvasTexture
  pineNeedleTex: CanvasTexture
} {
  const leafRng = mulberry32(1206)
  const leafClusterTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#5c7066'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 360; i++) {
        const lx = leafRng() * w
        const ly = leafRng() * h
        const rx = 7 + leafRng() * 11
        const ry = 4 + leafRng() * 6
        const ang = leafRng() * Math.PI * 2
        const tone = 115 + Math.floor(leafRng() * 120)
        ctx.save()
        ctx.translate(lx, ly)
        ctx.rotate(ang)
        ctx.fillStyle = `rgb(${Math.round(tone * 0.88)}, ${tone}, ${Math.round(tone * 0.92)})`
        ctx.beginPath()
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(20, 32, 28, 0.42)'
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
        ctx.beginPath()
        ctx.moveTo(-rx * 0.7, 0)
        ctx.lineTo(rx * 0.7, 0)
        ctx.stroke()
        ctx.restore()
      }
    },
    256,
    [2, 2],
  )

  const pineRng = mulberry32(1207)
  const pineNeedleTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#475955'
      ctx.fillRect(0, 0, w, h)
      for (let row = 0; row < 12; row++) {
        const y0 = (row / 12) * h
        for (let col = 0; col < 10; col++) {
          const x0 = ((col + (row % 2) * 0.5) / 10) * w
          const boughTone = 120 + Math.floor(pineRng() * 105)
          ctx.strokeStyle = `rgb(${Math.round(boughTone * 0.85)}, ${boughTone}, ${Math.round(boughTone * 0.94)})`
          ctx.lineWidth = 2.2
          for (let n = -5; n <= 5; n++) {
            const a = Math.PI * 0.5 + n * 0.16 + (pineRng() - 0.5) * 0.08
            const len = 14 + (5 - Math.abs(n)) * 2.4
            ctx.beginPath()
            ctx.moveTo(x0, y0)
            ctx.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len)
            ctx.stroke()
          }
        }
      }
    },
    256,
    [3, 2],
  )
  return { leafClusterTex, pineNeedleTex }
}

function buildSlateRoofPair(): { slateRoofTex: CanvasTexture; slateRoofBump: CanvasTexture } {
  const slateRoofTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#1d1c33'
      ctx.fillRect(0, 0, w, h)
      const rows = 10
      const cols = 8
      const rh = h / rows
      const rw = w / cols
      for (let r = 0; r <= rows; r++) {
        const off = (r % 2) * (rw * 0.5)
        for (let c = -1; c <= cols + 1; c++) {
          const cx = c * rw + off
          const cy = r * rh
          let fill = '#201e38'
          if ((r + c) % 3 === 0) {
            fill = '#323052'
          } else if ((r + c) % 2 === 0) {
            fill = '#272542'
          }
          ctx.fillStyle = fill
          ctx.beginPath()
          ctx.arc(cx, cy, rw * 0.54, 0, Math.PI)
          ctx.lineTo(cx - rw * 0.54, cy - rh * 0.52)
          ctx.lineTo(cx + rw * 0.54, cy - rh * 0.52)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = 'rgba(186, 198, 240, 0.22)'
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.arc(cx, cy, rw * 0.51, 0.15, Math.PI - 0.15)
          ctx.stroke()
        }
      }
    },
    256,
    [2, 2],
  )

  const slateRoofBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#303030'
      ctx.fillRect(0, 0, w, h)
      const rows = 10
      const cols = 8
      const rh = h / rows
      const rw = w / cols
      for (let r = 0; r <= rows; r++) {
        const off = (r % 2) * (rw * 0.5)
        for (let c = -1; c <= cols + 1; c++) {
          ctx.fillStyle = '#cccccc'
          ctx.beginPath()
          ctx.arc(c * rw + off, r * rh, rw * 0.46, 0, Math.PI)
          ctx.fill()
        }
      }
    },
    256,
    [2, 2],
    false,
  )
  return { slateRoofTex, slateRoofBump }
}

function buildPumpkinPair(): { pumpkinTex: CanvasTexture; pumpkinBump: CanvasTexture } {
  const rng = mulberry32(1212)
  const pumpkinTex = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(0, 0, w, h)
    const rw = w / 10
    for (let i = 0; i < 10; i++) {
      const x = i * rw
      const g = ctx.createLinearGradient(x, 0, x + rw, 0)
      g.addColorStop(0, '#9a3412')
      g.addColorStop(0.25, '#ea580c')
      g.addColorStop(0.55, '#fb923c')
      g.addColorStop(1, '#9a3412')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, rw, h)
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(124, 45, 18, 0.24)' : 'rgba(254, 215, 170, 0.16)'
      ctx.beginPath()
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  const pumpkinBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, w, h)
      const rw = w / 10
      for (let i = 0; i < 10; i++) {
        const x = i * rw
        const g = ctx.createLinearGradient(x, 0, x + rw, 0)
        g.addColorStop(0, '#303030')
        g.addColorStop(0.5, '#e0e0e0')
        g.addColorStop(1, '#303030')
        ctx.fillStyle = g
        ctx.fillRect(x, 0, rw, h)
      }
    },
    128,
    [1, 1],
    false,
  )
  return { pumpkinTex, pumpkinBump }
}

export interface SurfaceTextures {
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  stoneTex: CanvasTexture
  stoneBump: CanvasTexture
  metalTex: CanvasTexture
  barkTex: CanvasTexture
  barkBump: CanvasTexture
  leafClusterTex: CanvasTexture
  pineNeedleTex: CanvasTexture
  slateRoofTex: CanvasTexture
  slateRoofBump: CanvasTexture
  pumpkinTex: CanvasTexture
  pumpkinBump: CanvasTexture
}

export function createSurfaceTextures(): SurfaceTextures {
  return {
    ...buildWoodPair(),
    ...buildStonePair(),
    metalTex: buildMetalTex(),
    ...buildBarkPair(),
    ...buildFoliageTextures(),
    ...buildSlateRoofPair(),
    ...buildPumpkinPair(),
  }
}
