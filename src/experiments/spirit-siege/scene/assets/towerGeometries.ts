import {
  type BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'

export interface TowerGeometries {
  cannonBarrelGeom: BufferGeometry
  cauldronGeom: BufferGeometry
  churchBellGeom: BufferGeometry
  insulatorGeom: BufferGeometry
  helixCoilGeom: BufferGeometry
  cupolaRoofGeom: BufferGeometry
  carriageCheekGeom: BufferGeometry
}

export function createTowerGeometries(): TowerGeometries {
  // A. Authentic 18th-Century Bell-Mouthed Cannon Barrel
  const cannonPts = [
    [0.0, -0.58],
    [0.11, -0.56],
    [0.06, -0.46],
    [0.24, -0.42],
    [0.27, -0.35],
    [0.24, -0.1],
    [0.26, -0.05],
    [0.22, 0.0],
    [0.18, 0.42],
    [0.22, 0.48],
    [0.25, 0.56],
    [0.18, 0.58],
    [0.12, 0.52],
    [0.0, 0.45],
  ].map(([r, y]) => new Vector2(r, y))
  const cannonBarrelGeom = new LatheGeometry(cannonPts, 18)

  // B. Bulbous Cast-Iron Alchemist Kettle Cauldron
  const cauldronPts = [
    [0.0, 0.0],
    [0.3, 0.02],
    [0.46, 0.16],
    [0.52, 0.36],
    [0.46, 0.54],
    [0.36, 0.64],
    [0.44, 0.7],
    [0.38, 0.72],
    [0.32, 0.62],
  ].map(([r, y]) => new Vector2(r, y))
  const cauldronGeom = new LatheGeometry(cauldronPts, 18)

  // C. Authentic Flared Bronze/Crystal Church Bell Profile
  const bellPts = [
    [0.0, 0.54],
    [0.16, 0.46],
    [0.26, 0.12],
    [0.36, 0.0],
    [0.42, 0.0],
    [0.32, 0.1],
    [0.22, 0.28],
    [0.2, 0.5],
    [0.14, 0.62],
    [0.0, 0.64],
  ].map(([r, y]) => new Vector2(r, y))
  const churchBellGeom = new LatheGeometry(bellPts, 18)

  // D. Ribbed Porcelain High-Voltage Insulator Column
  const insPts: Vector2[] = [new Vector2(0, 0), new Vector2(0.24, 0)]
  for (let i = 0; i < 4; i++) {
    const y0 = 0.08 + i * 0.22
    insPts.push(
      new Vector2(0.16, y0),
      new Vector2(0.28, y0 + 0.07),
      new Vector2(0.28, y0 + 0.13),
      new Vector2(0.15, y0 + 0.19),
    )
  }
  insPts.push(new Vector2(0.18, 0.98), new Vector2(0, 1.0))
  const insulatorGeom = new LatheGeometry(insPts, 16)

  // E. True 3D Helical Copper Induction Coil
  const helixPts: Vector3[] = []
  const turns = 4.5
  const helixSamples = 56
  for (let i = 0; i <= helixSamples; i++) {
    const u = i / helixSamples
    const ang = u * Math.PI * 2 * turns
    const rad = 0.42 - u * 0.12
    helixPts.push(new Vector3(Math.cos(ang) * rad, 0.08 + u * 0.82, Math.sin(ang) * rad))
  }
  const helixCoilGeom = new TubeGeometry(new CatmullRomCurve3(helixPts), 56, 0.042, 7, false)

  // F. Curved Onion-Cupola Windmill & Gazebo Roof Cap
  const cupPts = [
    [0.56, 0.0],
    [0.58, 0.1],
    [0.5, 0.28],
    [0.32, 0.48],
    [0.12, 0.64],
    [0.03, 0.78],
    [0.0, 0.84],
  ].map(([r, y]) => new Vector2(r, y))
  const cupolaRoofGeom = new LatheGeometry(cupPts, 16)

  // G. Extruded Stepped Naval Gun-Carriage Cheek with Beveled Edges
  const cheekShape = new Shape()
  cheekShape.moveTo(-0.56, 0.0)
  cheekShape.lineTo(0.46, 0.0)
  cheekShape.lineTo(0.46, 0.52)
  cheekShape.lineTo(0.14, 0.52)
  cheekShape.lineTo(0.06, 0.42)
  cheekShape.lineTo(-0.18, 0.42)
  cheekShape.lineTo(-0.26, 0.31)
  cheekShape.lineTo(-0.56, 0.25)
  cheekShape.closePath()
  const carriageCheekGeom = new ExtrudeGeometry(cheekShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  carriageCheekGeom.center()

  return {
    cannonBarrelGeom,
    cauldronGeom,
    churchBellGeom,
    insulatorGeom,
    helixCoilGeom,
    cupolaRoofGeom,
    carriageCheekGeom,
  }
}
