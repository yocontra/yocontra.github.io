import { mulberry32 } from '../../../shared/utils/random.ts'
import { buildRunesAndOverlays, drawSpokes } from './overlays.ts'
import {
  strokeArc as arc,
  fillBg as bg,
  fillDot as dot,
  dots,
  linGrad as lg,
  makeCanvasTex as mk,
  rects,
  radGrad as rg,
  strokeSeg as seg,
  speckle as sp,
  strokeBox,
} from './textures.ts'

const NUMERALS = 'XII I II III IV V VI VII VIII IX X XI'.split(' ')

function buildArchitecturalMaterials() {
  const [brassRng, ironRng, plasterRng, velRng, porcRng] = [1208, 1209, 1210, 1211, 1213].map(
    mulberry32,
  )
  const brassTex = mk((ctx, w, h) => {
    lg(ctx, [0, 0, w, h], '0:#e5c158|0.5:#c89b3c|1:#9e7222')
    rects(ctx, 240, (i) => [
      i % 2 === 0 ? 'rgba(255, 245, 200, 0.16)' : 'rgba(60, 36, 8, 0.14)',
      0,
      brassRng() * h,
      w,
      1 + brassRng() * 2,
    ])
    dots(ctx, 65, () => [
      'rgba(42, 74, 62, 0.12)',
      brassRng() * w,
      brassRng() * h,
      3 + brassRng() * 9,
    ])
  })
  const wroughtIronTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#262938')
      dots(ctx, 420, () => {
        const v = 22 + Math.floor(ironRng() * 44)
        return [
          `rgba(${v}, ${v + 4}, ${v + 12}, 0.48)`,
          ironRng() * w,
          ironRng() * h,
          2 + ironRng() * 6,
        ]
      })
      rects(ctx, 90, () => [
        'rgba(148, 163, 184, 0.12)',
        ironRng() * w,
        ironRng() * h,
        8 + ironRng() * 14,
        1.5,
      ])
    },
    256,
    [2, 2],
  )
  const plasterTrimTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#c8c4cf')
      dots(ctx, 520, () => {
        const v = 165 + Math.floor(plasterRng() * 55)
        return [
          `rgba(${v}, ${v - 2}, ${v + 4}, 0.25)`,
          plasterRng() * w,
          plasterRng() * h,
          2 + plasterRng() * 8,
        ]
      })
      ctx.strokeStyle = 'rgba(55, 50, 72, 0.22)'
      ctx.lineWidth = 1.4
      sp(18, () => {
        const [sx, sy] = [plasterRng() * w, plasterRng() * h]
        seg(ctx, [sx, sy, sx + (plasterRng() - 0.5) * 28, sy + 12 + plasterRng() * 26])
      })
    },
    256,
    [2, 2],
  )
  const velvetTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#9ca3af')
      for (let p = 0; p < h; p += 4) {
        ctx.fillStyle = p % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
        ctx.fillRect(0, p, w, 2)
        ctx.fillStyle = p % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)'
        ctx.fillRect(p, 0, 2, h)
      }
      rects(ctx, 240, (i) => [
        i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)',
        velRng() * w,
        velRng() * h,
        3,
        3,
      ])
    },
    128,
    [2, 2],
  )
  const porcelainTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#f5eee2')
    dots(ctx, 80, (i) => [
      i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,165,148,0.16)',
      porcRng() * w,
      porcRng() * h,
      8 + porcRng() * 18,
    ])
    ctx.strokeStyle = 'rgba(107, 33, 168, 0.34)'
    ctx.lineWidth = 1.4
    sp(18, () => {
      let [cx, cy] = [porcRng() * w, porcRng() * h]
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      sp(4, () => {
        cx += (porcRng() - 0.5) * 44
        cy += (porcRng() - 0.5) * 44
        ctx.lineTo(cx, cy)
      })
      ctx.stroke()
    })
  })
  return { brassTex, wroughtIronTex, plasterTrimTex, velvetTex, porcelainTex }
}

function buildOrganicMaterials() {
  const [botRng, boneRng, mossRng, coachRng] = [1214, 1215, 1216, 1217].map(mulberry32)
  const foliageBladeTex = mk((ctx, w, h) => {
    lg(ctx, [0, 0, 0, h], '0:#c8d6cc|0.55:#eef5ef|1:#98b0a0')
    ctx.lineWidth = 1.6
    sp(42, (i) =>
      seg(
        ctx,
        [(i / 42) * w, 0, (i / 42) * w + (botRng() - 0.5) * 8, h],
        i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15, 35, 25, 0.2)',
      ),
    )
  }, 128)
  const boneTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#ece4d0')
    rects(ctx, 320, (i) => [
      i % 2 === 0 ? 'rgba(130, 114, 88, 0.16)' : 'rgba(255, 252, 240, 0.22)',
      boneRng() * w,
      boneRng() * h,
      2 + boneRng() * 8,
      1.5,
    ])
  }, 128)
  const mossStoneTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#5a6578')
      dots(ctx, 480, () => {
        const v = 58 + Math.floor(mossRng() * 58)
        return [`rgb(${v}, ${v + 6}, ${v + 15})`, mossRng() * w, mossRng() * h, 2 + mossRng() * 9]
      })
      sp(36, () => {
        const [mx, my, mr] = [mossRng() * w, mossRng() * h, 8 + mossRng() * 18]
        rg(ctx, [mx, my, 2, mr, mr], '0:rgba(54, 112, 82, 0.56)|1:rgba(54, 112, 82, 0)')
      })
    },
    256,
    [2, 2],
  )
  const leatherCoachTex = mk((ctx, w, h) => {
    bg(ctx, w, h, '#252136')
    strokeBox(ctx, [w, h], 10, ['rgba(212, 175, 55, 0.35)', 3])
    strokeBox(ctx, [w, h], 18, ['rgba(10, 8, 18, 0.65)', 4])
    dots(ctx, 420, (i) => [
      i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)',
      coachRng() * w,
      coachRng() * h,
      1.5 + coachRng() * 3,
    ])
  })
  return { foliageBladeTex, boneTex, mossStoneTex, leatherCoachTex }
}

function buildClockAndCloth() {
  const clockFaceTex = mk((ctx, w, h) => {
    const [cx, cy, rad] = [w / 2, h / 2, w * 0.46]
    rg(ctx, [cx, cy, 10, rad, rad], '0:#ffffff|0.75:#e0f2fe|1:#bae6fd')
    arc(ctx, [cx, cy, rad * 0.68], '#0369a1', 4)
    arc(ctx, [cx, cy, rad * 0.94], '#0f172a', 6)
    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 20px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    sp(12, (i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2
      ctx.fillText(NUMERALS[i], cx + Math.cos(a) * rad * 0.8, cy + Math.sin(a) * rad * 0.8)
    })
  })
  const sunAuraTex = mk((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const [cx, cy, rad] = [w / 2, h / 2, w * 0.47]
    rg(
      ctx,
      [cx, cy, rad * 0.2, rad, rad],
      '0:rgba(254, 240, 138, 0.03)|0.82:rgba(251, 191, 36, 0.12)|0.95:rgba(254, 249, 195, 0.42)|1:rgba(254, 249, 195, 0)',
    )
    arc(ctx, [cx, cy, rad * 0.94], 'rgba(254, 240, 138, 0.9)', 4)
    ctx.setLineDash([14, 10])
    arc(ctx, [cx, cy, rad * 0.84], 'rgba(251, 191, 36, 0.6)', 2)
    ctx.setLineDash([])
    drawSpokes(ctx, [cx, cy, 16], [(i) => rad * (i % 2 === 0 ? 0.78 : 0.86), () => rad * 0.95])
  })
  const ghostClothTex = mk((ctx, w, h) => {
    lg(ctx, [0, 0, 0, h], '0:#ffffff|0.62:#e2e8f0|0.88:#94a3b8|1:#ffffff')
    sp(16, (i) =>
      lg(
        ctx,
        [(i / 16) * w, 0, ((i + 1) / 16) * w, 0],
        '0:rgba(15, 23, 42, 0.24)|0.5:rgba(255, 255, 255, 0.18)|1:rgba(15, 23, 42, 0.24)',
        [(i / 16) * w, 0, w / 16, h],
      ),
    )
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 4
    ctx.beginPath()
    for (let x = 0; x <= w; x += 16) {
      const y = h * 0.86 + (x % 32 === 0 ? -7 : 7)
      if (x === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.stroke()
  })
  const bossMantleTex = mk(
    (ctx, w, h) => {
      lg(ctx, [0, 0, 0, h], '0:#881337|0.75:#4c0519|1:#fbbf24')
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
      ctx.lineWidth = 2.5
      for (let y = 16; y < h - 32; y += 32) {
        for (let x = 0; x < w; x += 32) {
          ctx.beginPath()
          ctx.moveTo(x + 16, y - 10)
          for (const [px, py] of [
            [x + 27.2, y],
            [x + 16, y + 10],
            [x + 4.8, y],
          ]) {
            ctx.lineTo(px, py)
          }
          ctx.closePath()
          ctx.stroke()
        }
      }
      rects(ctx, 2, (i) => (i === 0 ? ['#f59e0b', 0, h - 24, w, 10] : ['#fef08a', 0, h - 28, w, 4]))
    },
    256,
    [2, 1],
  )
  const shipSailTex = mk((ctx, w, h) => {
    lg(ctx, [0, 0, 0, h], '0:#ccfbf1|0.55:#5eead4|1:#115e59')
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'
    ctx.lineWidth = 2.5
    for (let k = 32; k < w; k += 32) {
      seg(ctx, [k, 0, k, h])
      if (k % 52 === 0 || k <= 208) {
        const y = Math.floor(k / 32) * 52
        if (y < h) {
          seg(ctx, [0, y, w, y])
        }
      }
    }
    const [cx, cy] = [w / 2, h * 0.46]
    ctx.strokeStyle = '#042f2e'
    ctx.lineWidth = 7
    sp(4, (i) => {
      const a = (i / 4) * Math.PI + Math.PI / 4
      seg(ctx, [
        cx - Math.cos(a) * 72,
        cy - Math.sin(a) * 72,
        cx + Math.cos(a) * 72,
        cy + Math.sin(a) * 72,
      ])
    })
    ctx.fillStyle = '#042f2e'
    dot(ctx, cx, cy - 8, 42)
    ctx.fillRect(cx - 24, cy + 16, 48, 28)
    ctx.fillStyle = '#fef08a'
    dot(ctx, cx - 16, cy - 8, 10)
    dot(ctx, cx + 16, cy - 8, 10)
    ctx.beginPath()
    ctx.moveTo(cx, cy + 2)
    ctx.lineTo(cx - 6, cy + 16)
    ctx.lineTo(cx + 6, cy + 16)
    ctx.closePath()
    ctx.fill()
    rects(ctx, 3, (i) => ['#5eead4', cx + (i - 1) * 14 - 3, cy + 30, 6, 14])
  })
  const ironFurnaceTex = mk(
    (ctx, w, h) => {
      bg(ctx, w, h, '#334155')
      sp(4, (r) => {
        const y = r * (h / 4)
        ctx.fillStyle = r % 2 === 0 ? '#475569' : '#3b485c'
        ctx.fillRect(0, y + 3, w, h / 4 - 6)
        ctx.fillStyle = '#f97316'
        ctx.fillRect(0, y, w, 3)
        ctx.fillStyle = '#cbd5e1'
        for (let rx = 16; rx < w; rx += 32) {
          dot(ctx, rx, y + 14, 4)
        }
      })
    },
    256,
    [2, 1],
  )
  return { clockFaceTex, sunAuraTex, ghostClothTex, bossMantleTex, shipSailTex, ironFurnaceTex }
}

export type MaterialTextures = ReturnType<typeof createMaterialTextures>

export function createMaterialTextures() {
  return {
    ...buildArchitecturalMaterials(),
    ...buildOrganicMaterials(),
    ...buildClockAndCloth(),
    ...buildRunesAndOverlays(),
  }
}
