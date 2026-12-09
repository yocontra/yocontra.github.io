import {
  type BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
} from 'three'
import { createTaperedTube } from './primitives.ts'

/** Creates an open sculpted arched-page Spellbook / Grimoire geometry. */
export function createOpenBookGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.34, 0.04)
  s.quadraticCurveTo(-0.17, 0.14, 0, 0.02)
  s.quadraticCurveTo(0.17, 0.14, 0.34, 0.04)
  s.lineTo(0.34, -0.015)
  s.quadraticCurveTo(0.17, 0.08, 0, -0.03)
  s.quadraticCurveTo(-0.17, 0.08, -0.34, -0.015)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 5,
  })
  geo.center()
  return geo
}

/** Creates a beveled scalloped Victorian wingback chair backrest cushion. */
export function createVictorianChairBackGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.24, 0)
  s.bezierCurveTo(-0.29, 0.18, -0.3, 0.48, -0.22, 0.64)
  s.quadraticCurveTo(-0.12, 0.68, -0.07, 0.72)
  s.quadraticCurveTo(0, 0.78, 0.07, 0.72)
  s.quadraticCurveTo(0.12, 0.68, 0.22, 0.64)
  s.bezierCurveTo(0.3, 0.48, 0.29, 0.18, 0.24, 0)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.translate(0, 0, -0.035)
  return geo
}

/** Creates a beveled rounded Victorian chair seat cushion. */
export function createChairSeatGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.24, -0.24)
  s.quadraticCurveTo(0, -0.29, 0.24, -0.24)
  s.quadraticCurveTo(0.29, 0, 0.25, 0.24)
  s.quadraticCurveTo(0, 0.27, -0.25, 0.24)
  s.quadraticCurveTo(-0.29, 0, -0.24, -0.24)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.rotateX(Math.PI / 2)
  geo.translate(0, 0.04, 0)
  return geo
}

/** Creates a carved Victorian swan-neck grandfather clock pediment crown. */
export function createClockPedimentGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(0.5, 0)
  s.lineTo(0.5, 0.14)
  s.bezierCurveTo(0.38, 0.42, 0.18, 0.48, 0.08, 0.24)
  s.lineTo(-0.08, 0.24)
  s.bezierCurveTo(-0.18, 0.48, -0.38, 0.42, -0.5, 0.14)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.translate(0, 0, -0.31)
  return geo
}

/** Creates a helical coiled distillation pipe for the Spectral Alembic workstation. */
export function createAlembicCoilGeometry(): BufferGeometry {
  const pts: [number, number, number][] = [
    [0, 0.0, 0],
    [0.06, 0.18, 0],
    [0.24, 0.24, 0.05],
    [0.34, 0.12, 0.12],
    [0.28, 0.02, -0.04],
    [0.36, -0.08, 0.08],
    [0.3, -0.2, -0.04],
    [0.35, -0.32, 0.02],
  ]
  return createTaperedTube({
    points: pts,
    radiusStart: 0.042,
    radiusEnd: 0.028,
    tubularSegments: 12,
    radialSegments: 6,
  })
}

/** Creates an arching curved botanical fern frond for conservatory planters & baskets. */
export function createFernFrondGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0)
  s.quadraticCurveTo(0.11, 0.18, 0.09, 0.38)
  s.quadraticCurveTo(0.05, 0.54, 0, 0.66)
  s.quadraticCurveTo(-0.05, 0.54, -0.09, 0.38)
  s.quadraticCurveTo(-0.11, 0.18, 0, 0)
  s.closePath()

  const geo = new ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 5,
  })
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const u = Math.max(0, y / 0.66)
    pos.setZ(i, pos.getZ(i) + u * u * 0.36)
    pos.setY(i, y - u * u * 0.12)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Paints a high-craft diamond-tufted velvet upholstery texture for chairs & booths. */
export function createTuftedVelvetTexture(
  baseHex = '#6b1230',
  creaseHex = '#380719',
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, 256, 256)
    const step = 64
    ctx.strokeStyle = creaseHex
    ctx.lineWidth = 3
    for (let y = -step; y <= 256 + step; y += step) {
      for (let x = -step; x <= 256 + step; x += step) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + step, y + step)
        ctx.moveTo(x + step, y)
        ctx.lineTo(x, y + step)
        ctx.stroke()
        ctx.fillStyle = creaseHex
        ctx.beginPath()
        ctx.arc(x + step / 2, y + step / 2, 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,215,190,0.22)'
        ctx.beginPath()
        ctx.arc(x + step / 2 - 1.5, y + step / 2 - 1.5, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(1.5, 1.5)
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 8
  tex.colorSpace = SRGBColorSpace
  return tex
}
