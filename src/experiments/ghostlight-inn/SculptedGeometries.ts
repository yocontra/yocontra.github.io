import * as THREE from 'three'

/**
 * Sculptural 3D geometry & painted-texture builders for Ghostlight Inn.
 * Replaces raw primitives with smooth spline-lathed cloth folds, beveled extrusions,
 * tapered curved tubes, and stylized painted character faces & upholstery.
 */

/** Creates a smooth LatheGeometry from [radius, y] control points using a SplineCurve,
 *  with optional sinusoidal radial cloth pleats and wavy scalloped bottom hem. */
export function createSculptedLathe(
  controlPoints: readonly [number, number][],
  options: {
    curveSteps?: number
    radialSegments?: number
    pleatCount?: number
    pleatAmp?: number
    pleatStartY?: number
    pleatEndY?: number
    scallopAmp?: number
    scallopCount?: number
    phiStart?: number
    phiLength?: number
  } = {},
): THREE.BufferGeometry {
  const {
    curveSteps = 8,
    radialSegments = 12,
    pleatCount = 0,
    pleatAmp = 0,
    pleatStartY = 0,
    pleatEndY = 1,
    scallopAmp = 0,
    scallopCount = 7,
    phiStart = 0,
    phiLength = Math.PI * 2,
  } = options

  const splinePts = controlPoints.map(([r, y]) => new THREE.Vector2(r, y))
  const curve = new THREE.SplineCurve(splinePts)
  const sampled = curve.getPoints(curveSteps)
  const geo = new THREE.LatheGeometry(sampled, radialSegments, phiStart, phiLength)

  if (pleatAmp > 0 || scallopAmp > 0) {
    const pos = geo.attributes.position
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    const span = Math.max(0.001, maxY - minY)

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const r = Math.hypot(x, z)
      const angle = Math.atan2(z, x)
      const normY = (y - minY) / span

      let nx = x
      let ny = y
      let nz = z

      if (pleatAmp > 0 && r > 0.01) {
        // Taper pleats smoothly within [pleatStartY, pleatEndY]
        const mask =
          normY >= pleatStartY && normY <= pleatEndY
            ? Math.sin(((normY - pleatStartY) / Math.max(0.01, pleatEndY - pleatStartY)) * Math.PI)
            : 0
        // Stronger flutes toward the lower hem
        const hemWeight = 1 - normY * 0.55
        const scale = 1 + Math.sin(angle * pleatCount) * pleatAmp * mask * hemWeight
        nx = x * scale
        nz = z * scale
      }

      if (scallopAmp > 0 && normY < 0.35) {
        const edgeMask = Math.pow(1 - normY / 0.35, 1.6)
        ny += Math.sin(angle * scallopCount) * scallopAmp * edgeMask
      }

      pos.setXYZ(i, nx, ny, nz)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }

  return geo
}

/** Creates a smoothly tapered TubeGeometry along a 3D CatmullRom spline (for ghost tails,
 *  curved witch hat tips, hair locks, cabriole legs, scroll arms, and smoke ribbons). */
export function createTaperedTube(
  points: readonly [number, number, number][],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 9,
  radialSegments = 6,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false)
  const pos = geo.attributes.position
  const ringStride = radialSegments + 1

  for (let tIdx = 0; tIdx <= tubularSegments; tIdx++) {
    const u = tIdx / tubularSegments
    const center = curve.getPointAt(u)
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, u)
    for (let rIdx = 0; rIdx < ringStride; rIdx++) {
      const i = tIdx * ringStride + rIdx
      if (i >= pos.count) continue
      const vx = pos.getX(i) - center.x
      const vy = pos.getY(i) - center.y
      const vz = pos.getZ(i) - center.z
      pos.setXYZ(i, center.x + vx * radius, center.y + vy * radius, center.z + vz * radius)
    }
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a curved, beveled organic Spirit Wing (left or right) via ExtrudeGeometry. */
export function createSpiritWingGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.22, 0.34, 0.62, 0.44, 0.88, 0.24)
  // Scalloped primary feathers
  s.quadraticCurveTo(0.76, 0.1, 0.66, 0.12)
  s.quadraticCurveTo(0.74, -0.02, 0.56, -0.02)
  s.quadraticCurveTo(0.6, -0.15, 0.4, -0.12)
  s.quadraticCurveTo(0.4, -0.24, 0.2, -0.18)
  s.quadraticCurveTo(0.08, -0.12, 0, -0.08)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.center()
  // Shift pivot back near the root edge
  geo.translate(0.38, 0.06, 0)
  return geo
}

/** Creates an open sculpted arched-page Spellbook / Grimoire geometry. */
export function createOpenBookGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  // Cross-section of arched open book pages
  s.moveTo(-0.34, 0.04)
  s.quadraticCurveTo(-0.17, 0.14, 0, 0.02)
  s.quadraticCurveTo(0.17, 0.14, 0.34, 0.04)
  s.lineTo(0.34, -0.015)
  s.quadraticCurveTo(0.17, 0.08, 0, -0.03)
  s.quadraticCurveTo(-0.17, 0.08, -0.34, -0.015)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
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

/** Creates a classic sculpted Sailor Anchor with curved flukes & ring. */
export function createAnchorGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(-0.032, 0.42)
  s.lineTo(0.032, 0.42)
  s.lineTo(0.032, -0.24)
  s.quadraticCurveTo(0.16, -0.22, 0.24, -0.08)
  s.lineTo(0.31, -0.14)
  s.quadraticCurveTo(0.2, -0.36, 0, -0.38)
  s.quadraticCurveTo(-0.2, -0.36, -0.31, -0.14)
  s.lineTo(-0.24, -0.08)
  s.quadraticCurveTo(-0.16, -0.22, -0.032, -0.24)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 5,
  })
  geo.center()
  return geo
}

/** Creates a sculpted organic teardrop flame silhouette with slight spiral twist. */
export function createSculptedFlameGeometry(radius = 0.16, height = 0.42): THREE.BufferGeometry {
  const geo = createSculptedLathe(
    [
      [0.0, 0.0],
      [radius * 0.72, height * 0.1],
      [radius, height * 0.3],
      [radius * 0.78, height * 0.56],
      [radius * 0.38, height * 0.8],
      [0.0, height],
    ],
    { curveSteps: 6, radialSegments: 8 },
  )
  // Add gentle organic flame S-curl
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const u = y / Math.max(0.01, height)
    pos.setX(i, pos.getX(i) + Math.sin(u * Math.PI * 1.4) * radius * 0.25 * u)
    pos.setZ(i, pos.getZ(i) + Math.cos(u * Math.PI) * radius * 0.12 * u)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a beveled scalloped Victorian wingback chair backrest cushion. */
export function createVictorianChairBackGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(-0.24, 0)
  s.bezierCurveTo(-0.29, 0.18, -0.3, 0.48, -0.22, 0.64)
  // Scalloped Victorian crest arch at top
  s.quadraticCurveTo(-0.12, 0.68, -0.07, 0.72)
  s.quadraticCurveTo(0, 0.78, 0.07, 0.72)
  s.quadraticCurveTo(0.12, 0.68, 0.22, 0.64)
  s.bezierCurveTo(0.3, 0.48, 0.29, 0.18, 0.24, 0)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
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
export function createChairSeatGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(-0.24, -0.24)
  s.quadraticCurveTo(0, -0.29, 0.24, -0.24)
  s.quadraticCurveTo(0.29, 0, 0.25, 0.24)
  s.quadraticCurveTo(0, 0.27, -0.25, 0.24)
  s.quadraticCurveTo(-0.29, 0, -0.24, -0.24)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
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

/** Creates a real carved Gothic pointed-arch stone fireplace surround with a hollow firebox cutout. */
export function createGothicFireplaceArchGeometry(): THREE.BufferGeometry {
  const outer = new THREE.Shape()
  outer.moveTo(-1.72, 0)
  outer.lineTo(1.72, 0)
  outer.lineTo(1.72, 2.15)
  outer.lineTo(-1.72, 2.15)
  outer.closePath()

  // Carved pointed-arch firebox opening cutout
  const hole = new THREE.Path()
  hole.moveTo(-0.96, 0.08)
  hole.lineTo(0.96, 0.08)
  hole.lineTo(0.96, 1.15)
  hole.quadraticCurveTo(0.88, 1.68, 0, 1.88)
  hole.quadraticCurveTo(-0.88, 1.68, -0.96, 1.15)
  hole.closePath()
  outer.holes.push(hole)

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 1,
    curveSegments: 7,
  })
  geo.translate(0, 0, -0.36)
  return geo
}

/** Creates a carved Victorian swan-neck grandfather clock pediment crown. */
export function createClockPedimentGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(0.5, 0)
  s.lineTo(0.5, 0.14)
  s.bezierCurveTo(0.38, 0.42, 0.18, 0.48, 0.08, 0.24)
  s.lineTo(-0.08, 0.24)
  s.bezierCurveTo(-0.18, 0.48, -0.38, 0.42, -0.5, 0.14)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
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
export function createAlembicCoilGeometry(): THREE.BufferGeometry {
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
  return createTaperedTube(pts, 0.042, 0.028, 12, 6)
}

/** Creates a carved Victorian S-scroll wooden corbel bracket (replaces boxy mantel & beam blocks). */
export function createScrollCorbelGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0, 0.42)
  s.lineTo(0.32, 0.42)
  s.bezierCurveTo(0.34, 0.28, 0.16, 0.24, 0.18, 0.12)
  s.quadraticCurveTo(0.18, 0.02, 0.06, 0)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.translate(0, -0.21, -0.08)
  return geo
}

/** Creates a fluted, sculpted Victorian gothic altar column for the Celestial Blessing Shrine. */
export function createShrinePedestalGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.44, 0.0],
      [0.42, 0.1],
      [0.32, 0.18],
      [0.23, 0.34],
      [0.2, 0.56],
      [0.24, 0.76],
      [0.36, 0.9],
      [0.4, 0.96],
    ],
    {
      curveSteps: 10,
      radialSegments: 16,
      pleatCount: 8,
      pleatAmp: 0.065,
      pleatStartY: 0.22,
      pleatEndY: 0.84,
    },
  )
}

/** Creates a scalloped gothic celestial chalice bowl for the top of the Blessing Shrine. */
export function createShrineChaliceGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.22, 0.02],
      [0.36, 0.1],
      [0.44, 0.2],
      [0.4, 0.23],
      [0.28, 0.12],
      [0.0, 0.09],
    ],
    {
      curveSteps: 8,
      radialSegments: 16,
      pleatCount: 8,
      pleatAmp: 0.055,
      pleatStartY: 0.25,
      pleatEndY: 0.98,
    },
  )
}

/** Creates a pleated, pinched velvet window curtain drape (replaces raw solid cylinder curtains). */
export function createDrapedCurtainGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.24, 0.0],
      [0.23, 0.45],
      [0.14, 0.95],
      [0.22, 1.55],
      [0.21, 2.3],
    ],
    {
      curveSteps: 8,
      radialSegments: 14,
      pleatCount: 6,
      pleatAmp: 0.12,
      pleatStartY: 0.04,
      pleatEndY: 0.96,
    },
  )
}

/** Creates an ornate turned Victorian newel post (replaces blocky entryway cubes). */
export function createTurnedNewelGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.22, 0.0],
      [0.22, 0.22],
      [0.17, 0.3],
      [0.19, 0.56],
      [0.14, 0.82],
      [0.18, 0.98],
      [0.14, 1.08],
      [0.21, 1.2],
      [0.22, 1.28],
    ],
    { curveSteps: 10, radialSegments: 12 },
  )
}

/** Creates a smooth curved Victorian Caretaker witch/innkeeper hat crown with a solid closed base
 *  and zero-kink bent spire (prevents hair or skull clipping at any animation tilt angle). */
export function createCaretakerHatCrownGeometry(): THREE.BufferGeometry {
  const controlPts: [number, number, number][] = [
    [0, 0.0, 0],
    [0, 0.14, 0.0],
    [0.015, 0.28, 0.025],
    [0.075, 0.42, 0.095],
    [0.165, 0.49, 0.19],
    [0.23, 0.45, 0.27],
  ]
  const radii = [0.262, 0.252, 0.21, 0.14, 0.068, 0.018]
  const curve = new THREE.CatmullRomCurve3(
    controlPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  const segs = 14
  const radSegs = 14
  const geo = new THREE.TubeGeometry(curve, segs, 1, radSegs, false)
  const pos = geo.attributes.position
  const ringStride = radSegs + 1

  for (let tIdx = 0; tIdx <= segs; tIdx++) {
    const u = tIdx / segs
    const center = curve.getPointAt(u)
    // Piece-wise smooth radius interpolation along the crown height
    const scaled = u * (radii.length - 1)
    const lo = Math.min(radii.length - 2, Math.floor(scaled))
    const frac = scaled - lo
    const smoothFrac = frac * frac * (3 - 2 * frac)
    const radius = THREE.MathUtils.lerp(radii[lo], radii[lo + 1], smoothFrac)

    for (let rIdx = 0; rIdx < ringStride; rIdx++) {
      const i = tIdx * ringStride + rIdx
      if (i >= pos.count) continue
      const vx = pos.getX(i) - center.x
      const vy = pos.getY(i) - center.y
      const vz = pos.getZ(i) - center.z
      // Keep bottom ring strictly horizontal on y = 0 so it meets the brim seamlessly
      const ny = tIdx === 0 ? 0 : center.y + vy * radius
      pos.setXYZ(i, center.x + vx * radius, ny, center.z + vz * radius)
    }
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a notched Victorian brass clockwork gear wheel for Baron Clockwork. */
export function createGearWheelGeometry(
  outerR = 0.24,
  innerR = 0.175,
  teeth = 8,
): THREE.BufferGeometry {
  const s = new THREE.Shape()
  const steps = teeth * 4
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const isTooth = i % 4 === 1 || i % 4 === 2
    const r = isTooth ? outerR : innerR
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  const hole = new THREE.Path()
  hole.absarc(0, 0, innerR * 0.42, 0, Math.PI * 2, true)
  s.holes.push(hole)

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  })
  geo.center()
  return geo
}

/** Creates a classic hourglass-waisted mahogany violin body for Maestro Nocturne. */
export function createViolinBodyGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, -0.22)
  s.bezierCurveTo(0.14, -0.22, 0.16, -0.1, 0.075, -0.02)
  s.bezierCurveTo(0.055, 0.01, 0.065, 0.04, 0.11, 0.09)
  s.bezierCurveTo(0.135, 0.15, 0.09, 0.21, 0, 0.21)
  s.bezierCurveTo(-0.09, 0.21, -0.135, 0.15, -0.11, 0.09)
  s.bezierCurveTo(-0.065, 0.04, -0.055, 0.01, -0.075, -0.02)
  s.bezierCurveTo(-0.16, -0.1, -0.14, -0.22, 0, -0.22)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.center()
  return geo
}

/** Creates a tall fluted puff pastry-chef toque hat for Chef Potage. */
export function createChefToqueGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.22, 0.0],
      [0.215, 0.13],
      [0.295, 0.22],
      [0.32, 0.34],
      [0.26, 0.46],
      [0.14, 0.51],
      [0.0, 0.5],
    ],
    {
      curveSteps: 8,
      radialSegments: 16,
      pleatCount: 9,
      pleatAmp: 0.075,
      pleatStartY: 0.26,
      pleatEndY: 0.94,
    },
  )
}

/** Creates a broad wavy-brimmed Victorian Conservatory botanical sun-bonnet for Madame Belladonna. */
export function createFloralBonnetGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.54, -0.04],
      [0.44, 0.025],
      [0.27, 0.045],
      [0.23, 0.14],
      [0.16, 0.22],
      [0.0, 0.25],
    ],
    {
      curveSteps: 7,
      radialSegments: 16,
      scallopAmp: 0.028,
      scallopCount: 6,
    },
  )
}

/** Creates an arching curved botanical fern frond for conservatory planters & baskets. */
export function createFernFrondGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.quadraticCurveTo(0.11, 0.18, 0.09, 0.38)
  s.quadraticCurveTo(0.05, 0.54, 0, 0.66)
  s.quadraticCurveTo(-0.05, 0.54, -0.09, 0.38)
  s.quadraticCurveTo(-0.11, 0.18, 0, 0)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 5,
  })
  // Curve the frond gently outward along +Z as Y rises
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

/** Creates a 9-ribbed sculpted Victorian pumpkin body (~320 tris, replaces smooth spheres). */
export function createRibbedPumpkinGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, -0.78],
      [0.42, -0.82],
      [0.86, -0.64],
      [1.08, -0.18],
      [1.06, 0.28],
      [0.8, 0.66],
      [0.34, 0.8],
      [0.0, 0.68],
    ],
    {
      curveSteps: 8,
      radialSegments: 22,
      pleatCount: 9,
      pleatAmp: 0.088,
      pleatStartY: 0.06,
      pleatEndY: 0.94,
    },
  )
}

/** Creates a sculpted swept-wing night-bat silhouette (~160 tris, replaces 8-tri octahedra). */
export function createBatSilhouetteGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0.22)
  s.lineTo(0.08, 0.34)
  s.lineTo(0.14, 0.2)
  s.quadraticCurveTo(0.52, 0.44, 0.98, 0.14)
  s.quadraticCurveTo(0.76, -0.02, 0.64, -0.16)
  s.quadraticCurveTo(0.46, -0.02, 0.32, -0.22)
  s.quadraticCurveTo(0.16, -0.1, 0, -0.28)
  s.quadraticCurveTo(-0.16, -0.1, -0.32, -0.22)
  s.quadraticCurveTo(-0.46, -0.02, -0.64, -0.16)
  s.quadraticCurveTo(-0.76, -0.02, -0.98, 0.14)
  s.quadraticCurveTo(-0.52, 0.44, -0.14, 0.2)
  s.lineTo(-0.08, 0.34)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 5,
  })
  geo.center()
  return geo
}

/** Creates a single sculpted scalloped Luna-Moth wing (mirror on X for pair, ~96 tris per wing). */
export function createMothWingGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0.01)
  s.bezierCurveTo(0.05, 0.085, 0.13, 0.095, 0.17, 0.04)
  s.quadraticCurveTo(0.155, -0.015, 0.09, -0.028)
  s.quadraticCurveTo(0.12, -0.075, 0.075, -0.105)
  s.quadraticCurveTo(0.035, -0.08, 0, -0.042)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.004,
    bevelEnabled: false,
    curveSegments: 6,
  })
  geo.translate(0, 0, -0.002)
  return geo
}

/** Creates a lobed autumn maple/oak leaf geometry (~120 tris, replaces 5-sided pentagons). */
export function createMapleLeafGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, -0.82)
  s.lineTo(0.16, -0.42)
  s.lineTo(0.68, -0.52)
  s.lineTo(0.42, -0.1)
  s.lineTo(0.92, 0.14)
  s.lineTo(0.44, 0.3)
  s.lineTo(0.56, 0.68)
  s.lineTo(0.18, 0.56)
  s.lineTo(0, 0.96)
  s.lineTo(-0.18, 0.56)
  s.lineTo(-0.56, 0.68)
  s.lineTo(-0.44, 0.3)
  s.lineTo(-0.92, 0.14)
  s.lineTo(-0.42, -0.1)
  s.lineTo(-0.68, -0.52)
  s.lineTo(-0.16, -0.42)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 2,
  })
  geo.center()
  return geo
}

/** Creates a sculpted fluted Victorian rosebud blossom (~180 tris, replaces dodecahedron). */
export function createRosebudGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.024, 0.012],
      [0.046, 0.038],
      [0.052, 0.068],
      [0.038, 0.088],
      [0.018, 0.074],
      [0.0, 0.062],
    ],
    {
      curveSteps: 6,
      radialSegments: 14,
      pleatCount: 5,
      pleatAmp: 0.16,
      pleatStartY: 0.2,
      pleatEndY: 0.95,
    },
  )
}

/** Creates a turned cast-iron Victorian courtyard streetlamp post (~360 tris). */
export function createVictorianLampPostGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.24, 0.0],
      [0.23, 0.12],
      [0.18, 0.24],
      [0.14, 0.48],
      [0.16, 0.56],
      [0.095, 0.68],
      [0.068, 2.25],
      [0.12, 2.38],
      [0.075, 2.48],
      [0.14, 2.62],
    ],
    {
      curveSteps: 10,
      radialSegments: 12,
      pleatCount: 8,
      pleatAmp: 0.045,
      pleatStartY: 0.25,
      pleatEndY: 0.82,
    },
  )
}

/** Creates a curved feathered Victorian writing quill plume (~130 tris). */
export function createQuillFeatherGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0.01, 0.07)
  s.quadraticCurveTo(0.058, 0.14, 0.048, 0.22)
  s.quadraticCurveTo(0.03, 0.28, 0, 0.31)
  s.quadraticCurveTo(-0.028, 0.27, -0.042, 0.2)
  s.quadraticCurveTo(-0.046, 0.13, -0.01, 0.07)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: false,
    curveSegments: 6,
  })
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const u = Math.max(0, y / 0.31)
    pos.setZ(i, pos.getZ(i) - u * u * 0.065)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Creates a melted-wax drip taper candle pillar (~180 tris, replaces raw cylinders). */
export function createDripCandleGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.064, 0.0],
      [0.062, 0.26],
      [0.069, 0.33],
      [0.056, 0.38],
      [0.032, 0.365],
      [0.0, 0.36],
    ],
    {
      curveSteps: 6,
      radialSegments: 12,
      pleatCount: 5,
      pleatAmp: 0.08,
      pleatStartY: 0.52,
      pleatEndY: 0.92,
    },
  )
}

/** Creates a sculpted fluted Victorian mini-lantern for the wall garland (~140 tris). */
export function createMiniLanternCageGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, -0.11],
      [0.045, -0.09],
      [0.095, -0.02],
      [0.082, 0.06],
      [0.042, 0.095],
      [0.0, 0.115],
    ],
    {
      curveSteps: 5,
      radialSegments: 10,
      pleatCount: 5,
      pleatAmp: 0.09,
      pleatStartY: 0.15,
      pleatEndY: 0.85,
    },
  )
}

/** Paints a high-craft diamond-tufted velvet upholstery texture for chairs & booths. */
export function createTuftedVelvetTexture(
  baseHex = '#6b1230',
  creaseHex = '#380719',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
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
        // Tufted button dimple + subtle highlight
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
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1.5, 1.5)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.anisotropy = 8
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Paints a crisp, expressive stylized character face texture onto a UV-mapped sphere.
 * Note: Three.js SphereGeometry places u = 0.25 at -Z when rotated appropriately,
 * or u = 0.5 at +X; we paint the face centered cleanly at u = 0.5 and rotate the
 * head sphere by +Math.PI/2 on Y so the face sits dead-center on -Z!
 */
export function createStylizedFaceTexture(
  variant: 'caretaker' | 'hollow' | 'mourning' | 'eclipse' | 'botanist' | 'musician' | 'chef',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const cx = 256 // Center of equirectangular texture -> faces -Z when mesh rotY = Math.PI/2
    const cy = 128

    if (variant === 'caretaker') {
      // Warm soft stylized skin tone with gentle gradient
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#e5bfa2')
      bg.addColorStop(1, '#d3a585')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Soft warm blush cheeks
      const blushL = ctx.createRadialGradient(cx - 52, cy + 20, 2, cx - 52, cy + 20, 22)
      blushL.addColorStop(0, 'rgba(219, 112, 126, 0.55)')
      blushL.addColorStop(1, 'rgba(219, 112, 126, 0)')
      ctx.fillStyle = blushL
      ctx.fillRect(cx - 80, cy - 5, 56, 56)

      const blushR = ctx.createRadialGradient(cx + 52, cy + 20, 2, cx + 52, cy + 20, 22)
      blushR.addColorStop(0, 'rgba(219, 112, 126, 0.55)')
      blushR.addColorStop(1, 'rgba(219, 112, 126, 0)')
      ctx.fillStyle = blushR
      ctx.fillRect(cx + 24, cy - 5, 56, 56)

      // Stylized expressive eyes (dark lash arc + warm amber iris + crisp catchlight)
      ;[-32, 32].forEach((dx) => {
        // Sclera
        ctx.fillStyle = '#f8f2eb'
        ctx.beginPath()
        ctx.ellipse(cx + dx, cy - 2, 15, 18, 0, 0, Math.PI * 2)
        ctx.fill()
        // Iris
        ctx.fillStyle = '#854d1e'
        ctx.beginPath()
        ctx.ellipse(cx + dx, cy, 10.5, 13, 0, 0, Math.PI * 2)
        ctx.fill()
        // Pupil
        ctx.fillStyle = '#181024'
        ctx.beginPath()
        ctx.ellipse(cx + dx, cy + 1, 6, 8, 0, 0, Math.PI * 2)
        ctx.fill()
        // Dual specular catchlights
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(cx + dx - 4, cy - 5, 3.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(cx + dx + 3.5, cy + 5, 1.8, 0, Math.PI * 2)
        ctx.fill()
        // Upper eyelid lash arc
        ctx.strokeStyle = '#241421'
        ctx.lineWidth = 4.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(cx + dx, cy + 1, 16, Math.PI * 1.15, Math.PI * 1.85)
        ctx.stroke()
        // Gentle eyebrow
        ctx.strokeStyle = '#3b211a'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(cx + dx - 14, cy - 24)
        ctx.quadraticCurveTo(cx + dx, cy - 30, cx + dx + 14, cy - 24)
        ctx.stroke()
      })

      // Warm confident little smile
      ctx.strokeStyle = '#7d4436'
      ctx.lineWidth = 3.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy + 22, 12, 0.2 * Math.PI, 0.8 * Math.PI)
      ctx.stroke()
    } else if (variant === 'hollow') {
      // Aged bone-ivory phantom gentleman skull visage with gothic shading
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#cfc7d8')
      bg.addColorStop(1, '#9c92ad')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Deep sculpted eye sockets with warm glowing amber spectral pupils
      ;[-32, 32].forEach((dx) => {
        ctx.fillStyle = '#120b1f'
        ctx.beginPath()
        ctx.ellipse(cx + dx, cy - 2, 18, 22, dx < 0 ? -0.14 : 0.14, 0, Math.PI * 2)
        ctx.fill()
        // Glowing amber pinprick spirit eye inside hollow socket
        const g = ctx.createRadialGradient(cx + dx, cy - 2, 1, cx + dx, cy - 2, 11)
        g.addColorStop(0, '#fde047')
        g.addColorStop(0.55, '#f59e0b')
        g.addColorStop(1, 'rgba(245, 158, 11, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(cx + dx, cy - 2, 11, 0, Math.PI * 2)
        ctx.fill()
      })

      // Stylized inverted-heart skull nasal cavity
      ctx.fillStyle = '#181026'
      ctx.beginPath()
      ctx.moveTo(cx, cy + 12)
      ctx.lineTo(cx - 7, cy + 26)
      ctx.lineTo(cx + 7, cy + 26)
      ctx.closePath()
      ctx.fill()

      // Dapper stitched grin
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
    } else if (variant === 'mourning') {
      // Porcelain-lavender Victorian phantom lady visage
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#d8c8de')
      bg.addColorStop(1, '#ab96b8')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Soft shadowed eye-makeup & serene glowing rose crescent eyes
      ;[-30, 30].forEach((dx) => {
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

        // Delicate luminous tear shimmer
        ctx.fillStyle = 'rgba(253, 164, 175, 0.8)'
        ctx.beginPath()
        ctx.ellipse(cx + dx + (dx < 0 ? -4 : 4), cy + 20, 2.8, 6.5, 0, 0, Math.PI * 2)
        ctx.fill()
      })

      // Tiny rosebud lips
      ctx.fillStyle = '#9f1239'
      ctx.beginPath()
      ctx.ellipse(cx, cy + 32, 9, 4.5, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (variant === 'botanist') {
      // Madame Belladonna: Moonlit sage-ivory face with luminous jade eyes & delicate vine cheek filigree
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#d2e2d6')
      bg.addColorStop(1, '#9ab7a5')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Soft botanical emerald blush & vine curls
      ;[-30, 30].forEach((dx) => {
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
        // Delicate leaf-vine cheek mark
        ctx.strokeStyle = '#0f766e'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(cx + dx * 1.45, cy + 20, 8, 0.2, Math.PI * 1.2)
        ctx.stroke()
      })

      ctx.strokeStyle = '#115e59'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy + 24, 11, 0.22 * Math.PI, 0.78 * Math.PI)
      ctx.stroke()
    } else if (variant === 'musician') {
      // Maestro Nocturne: Dramatic pale phantom with gilded ivory half-opera mask on right side
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#c8cce0')
      bg.addColorStop(1, '#9298b8')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Painted ivory & gold opera half-mask over right side of face
      ctx.fillStyle = '#f1ead8'
      ctx.beginPath()
      ctx.ellipse(cx + 28, cy - 4, 46, 58, -0.08, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#d97706'
      ctx.lineWidth = 4
      ctx.stroke()

      // Luminous sapphire-amber theatrical eyes
      ;[-30, 30].forEach((dx) => {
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
      })

      // Confident aristocratic smirk
      ctx.strokeStyle = '#31254d'
      ctx.lineWidth = 3.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx - 14, cy + 30)
      ctx.quadraticCurveTo(cx + 2, cy + 36, cx + 18, cy + 26)
      ctx.stroke()
    } else if (variant === 'chef') {
      // Chef Potage: Warm jovial spectral rosy-peach face with twinkling amber eyes & cheerful cheeks
      const bg = ctx.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#ebd3c0')
      bg.addColorStop(1, '#caa790')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 256)

      // Rosy kitchen-hearth cheeks
      ;[-50, 50].forEach((dx) => {
        const ch = ctx.createRadialGradient(cx + dx, cy + 16, 2, cx + dx, cy + 16, 24)
        ch.addColorStop(0, 'rgba(225, 92, 108, 0.58)')
        ch.addColorStop(1, 'rgba(225, 92, 108, 0)')
        ctx.fillStyle = ch
        ctx.fillRect(cx + dx - 26, cy - 10, 52, 52)
      })

      // Jolly smiling crescent eyes & thick arched brows
      ;[-30, 30].forEach((dx) => {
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
      })

      // Big jolly grin beneath his 3D mustache
      ctx.strokeStyle = '#7c2d12'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy + 26, 15, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
    } else {
      // Eclipse Sovereign: Carved porcelain-and-gold celestial theatre mask
      ctx.fillStyle = '#19122b'
      ctx.fillRect(0, 0, 512, 256)
      // Golden crescent half-mask filigree
      ctx.strokeStyle = '#d97706'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(cx, cy, 74, 0, Math.PI * 2)
      ctx.stroke()

      // Luminous golden celestial eyes
      ;[-28, 28].forEach((dx) => {
        ctx.fillStyle = '#fbbf24'
        ctx.beginPath()
        ctx.moveTo(cx + dx - 16, cy)
        ctx.quadraticCurveTo(cx + dx, cy - 14, cx + dx + 16, cy)
        ctx.quadraticCurveTo(cx + dx, cy + 12, cx + dx - 16, cy)
        ctx.fill()
      })
      // Third-eye golden star on forehead
      ctx.fillStyle = '#5eead4'
      ctx.beginPath()
      ctx.moveTo(cx, cy - 42)
      ctx.lineTo(cx + 8, cy - 28)
      ctx.lineTo(cx, cy - 14)
      ctx.lineTo(cx - 8, cy - 28)
      ctx.closePath()
      ctx.fill()
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.anisotropy = 8
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
