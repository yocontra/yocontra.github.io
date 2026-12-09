import * as THREE from 'three'
import { createSeededRandom } from '../random'

type LathePoint = THREE.Vector2

function makeVec2(x: number, y: number): LathePoint {
  return new THREE.Vector2(x, y)
}

function makeVec3(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z)
}

function makeCanvasTex(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 256,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (ctx) draw(ctx, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Shared Studio-Grade Procedural PBR Texture & Sculpted Geometry Library.
 * Created lazily once and reused across every tower, ghost, bridge, and landmark!
 */
export interface SharedModelAssets {
  woodTex: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  stoneTex: THREE.CanvasTexture
  stoneBump: THREE.CanvasTexture
  metalTex: THREE.CanvasTexture
  barkTex: THREE.CanvasTexture
  barkBump: THREE.CanvasTexture
  leafClusterTex: THREE.CanvasTexture
  pineNeedleTex: THREE.CanvasTexture
  slateRoofTex: THREE.CanvasTexture
  slateRoofBump: THREE.CanvasTexture
  brassTex: THREE.CanvasTexture
  wroughtIronTex: THREE.CanvasTexture
  plasterTrimTex: THREE.CanvasTexture
  velvetTex: THREE.CanvasTexture
  pumpkinTex: THREE.CanvasTexture
  pumpkinBump: THREE.CanvasTexture
  porcelainTex: THREE.CanvasTexture
  foliageBladeTex: THREE.CanvasTexture
  boneTex: THREE.CanvasTexture
  mossStoneTex: THREE.CanvasTexture
  leatherCoachTex: THREE.CanvasTexture
  clockFaceTex: THREE.CanvasTexture
  // Custom Hand-Painted Stylized 3D Runes, Ghost Drapery, Sails & Spell VFX Textures
  fireRuneTex: THREE.CanvasTexture
  iceRuneTex: THREE.CanvasTexture
  zapRuneTex: THREE.CanvasTexture
  sunRuneTex: THREE.CanvasTexture
  sunAuraTex: THREE.CanvasTexture
  ghostClothTex: THREE.CanvasTexture
  bossMantleTex: THREE.CanvasTexture
  shipSailTex: THREE.CanvasTexture
  ironFurnaceTex: THREE.CanvasTexture
  impactBurstTex: THREE.CanvasTexture
  acidPoolTex: THREE.CanvasTexture
  spanishMossTex: THREE.CanvasTexture
  cobbleCornerMedallionTex: THREE.CanvasTexture
  stormGrateTex: THREE.CanvasTexture
  // Sculpted reusable geometries
  cannonBarrelGeom: THREE.BufferGeometry
  cauldronGeom: THREE.BufferGeometry
  churchBellGeom: THREE.BufferGeometry
  insulatorGeom: THREE.BufferGeometry
  helixCoilGeom: THREE.BufferGeometry
  cupolaRoofGeom: THREE.BufferGeometry
  carriageCheekGeom: THREE.BufferGeometry
  ghostSheetGeom: THREE.BufferGeometry
  fastWispGeom: THREE.BufferGeometry
  sneakyCloakGeom: THREE.BufferGeometry
  bossMantleGeom: THREE.BufferGeometry
  knightHornLGeom: THREE.BufferGeometry
  knightHornRGeom: THREE.BufferGeometry
  pumpkinGeom: THREE.BufferGeometry
  pumpkinStemGeom: THREE.BufferGeometry
  urnGeom: THREE.BufferGeometry
  // Mid-poly (140–650 tris) environment & wildlife library
  victorianLanternGeom: THREE.BufferGeometry
  flameGeom: THREE.BufferGeometry
  batWingGeom: THREE.BufferGeometry
  ravenBodyGeom: THREE.BufferGeometry
  catBodyGeom: THREE.BufferGeometry
  catTailGeom: THREE.BufferGeometry
  rockerRunnerGeom: THREE.BufferGeometry
  mushroomGeom: THREE.BufferGeometry
  grassClumpGeom: THREE.BufferGeometry
  flowerBloomGeom: THREE.BufferGeometry
  foliageClusterGeom: THREE.BufferGeometry
  boulderGeom: THREE.BufferGeometry
  treeTrunkGeom: THREE.BufferGeometry
  pineCrownGeom: THREE.BufferGeometry
  benchSideGeom: THREE.BufferGeometry
  carriageCabinGeom: THREE.BufferGeometry
  gothicArchGeom: THREE.BufferGeometry
  oakBucketGeom: THREE.BufferGeometry
  archGraveGeom: THREE.BufferGeometry
  celticCrossGeom: THREE.BufferGeometry
  lilyPadGeom: THREE.BufferGeometry
  mothGeom: THREE.BufferGeometry
  witchHatGeom: THREE.BufferGeometry
  // Enhanced Paranormal Ghost sculpted character parts (140–450 tris each)
  ghostTailCurveGeom: THREE.BufferGeometry
  ghostTopHatGeom: THREE.BufferGeometry
  lanternCrookGeom: THREE.BufferGeometry
  knightArmorCuirassGeom: THREE.BufferGeometry
  shackleChainGeom: THREE.BufferGeometry
  porcelainMaskGeom: THREE.BufferGeometry
  shawlRibbonGeom: THREE.BufferGeometry
  twinTetherGeom: THREE.BufferGeometry
  bossCollarGeom: THREE.BufferGeometry
  bossScepterGeom: THREE.BufferGeometry
  bossCrownGeom: THREE.BufferGeometry
  bossSkullGeom: THREE.BufferGeometry
  bossJawGeom: THREE.BufferGeometry
  bossCapeGeom: THREE.BufferGeometry
  bossPauldronGeom: THREE.BufferGeometry
  iceCrystalClusterGeom: THREE.BufferGeometry
  // Special Enemy sculpted geometries (Iron Ghost, Heart Ghost, Ghost Ship)
  ironHelmGeom: THREE.BufferGeometry
  heartCoreGeom: THREE.BufferGeometry
  shipHullGeom: THREE.BufferGeometry
  shipSailGeom: THREE.BufferGeometry
  // Authentic Victorian Haunted Mansion Architectural Geometries
  mansardRoofGeom: THREE.BufferGeometry
  victorianSpireGeom: THREE.BufferGeometry
  gothicWindowHoodGeom: THREE.BufferGeometry
  gablePedimentGeom: THREE.BufferGeometry
  ivyVineGeom: THREE.BufferGeometry
  // Detailed Victorian Prop Geometries (Fountain, Crypt, Carriage, Bridge, Hanging Moss)
  fountainBowlGeom: THREE.BufferGeometry
  fountainPedestalGeom: THREE.BufferGeometry
  coachSpringGeom: THREE.BufferGeometry
  bridgeArchRibGeom: THREE.BufferGeometry
  cryptPedimentGeom: THREE.BufferGeometry
  spanishMossGeom: THREE.BufferGeometry
  wellWallGeom: THREE.BufferGeometry
  wellGableGeom: THREE.BufferGeometry
  // Detailed Multi-Limb Victorian Haunted Tree Geometries
  treeBranchLGeom: THREE.BufferGeometry
  treeBranchRGeom: THREE.BufferGeometry
  treeBranchBackGeom: THREE.BufferGeometry
  treeBranchTwigGeom: THREE.BufferGeometry
}

let cachedAssets: SharedModelAssets | null = null

/** Creates a LatheGeometry whose bottom hem undulates organically like real draped cloth! */
function createDrapedCloakGeom(
  profile: [number, number][],
  radialSegs: number,
  hemWaveAmp: number,
  hemWaveFreq: number,
): THREE.BufferGeometry {
  // LatheGeometry winds outward ONLY when Y ascends bottom-to-top!
  const ordered =
    profile.length >= 2 && profile[0][1] > profile[profile.length - 1][1]
      ? [...profile].reverse()
      : profile
  const pts = ordered.map(([r, y]) => makeVec2(r, y))
  const geom = new THREE.LatheGeometry(pts, radialSegs)
  const pos = geom.attributes.position
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const span = Math.max(0.01, maxY - minY)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const bottomWeight = Math.pow(Math.max(0, 1 - (y - minY) / (span * 0.55)), 1.7)
    if (bottomWeight > 0.001) {
      const wave = Math.sin(ang * hemWaveFreq) * hemWaveAmp * bottomWeight
      const radialFlare = 1 + Math.cos(ang * hemWaveFreq) * 0.12 * bottomWeight
      pos.setXYZ(i, x * radialFlare, y + wave, z * radialFlare)
    }
  }
  geom.computeVertexNormals()
  return geom
}

/** Creates a ribbed sculpted pumpkin sphere geometry (~520 tris). */
function createPumpkinGeom(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.26, 20, 14)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const rib = 1 + Math.abs(Math.sin(ang * 5)) * 0.14
    pos.setXYZ(i, x * rib * 1.12, y * 0.84, z * rib * 1.12)
  }
  geom.computeVertexNormals()
  return geom
}

/** Creates an organic multi-lobed bush / canopy cluster (~320 tris, smooth normals). */
function createOrganicDisplacedSphere(
  radius: number,
  detail: number,
  freqA: number,
  freqB: number,
  amp: number,
  squashY = 1.0,
): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(radius, detail)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const len = Math.max(0.0001, Math.hypot(x, y, z))
    const nx = x / len
    const ny = y / len
    const nz = z / len
    const n1 = Math.sin(nx * freqA + ny * 2.1) * Math.cos(nz * freqA - nx * 1.7)
    const n2 = Math.sin(ny * freqB + nz * 3.1) * Math.cos(nx * freqB + ny * 2.3)
    const scale = 1 + (n1 * 0.65 + n2 * 0.35) * amp
    pos.setXYZ(i, x * scale, y * scale * squashY, z * scale)
  }
  geom.computeVertexNormals()
  return geom
}

/** Creates a 5-blade gracefully arching grass clump (~160 tris). */
function createGrassClumpGeom(): THREE.BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  const blades = 5
  const segs = 4

  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + (b % 2) * 0.28
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const perpX = -sa
    const perpZ = ca
    const h = 0.28 + (b % 3) * 0.08
    const arch = 0.14 + (b % 2) * 0.07
    const baseR = 0.045
    const baseOffset = positions.length / 3

    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const w = (1 - u * 0.92) * 0.042
      const r = baseR + u * u * arch
      const y = u * h - u * u * u * 0.05
      const cx = ca * r
      const cz = sa * r
      positions.push(cx - perpX * w, y, cz - perpZ * w)
      positions.push(cx + perpX * w, y, cz + perpZ * w)
    }

    for (let s = 0; s < segs; s++) {
      const i0 = baseOffset + s * 2
      const i1 = i0 + 1
      const i2 = i0 + 2
      const i3 = i0 + 3
      // Front face
      indices.push(i0, i1, i2, i1, i3, i2)
      // Back face so blades read cleanly from every camera angle
      indices.push(i0, i2, i1, i1, i2, i3)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

export function getSharedModelAssets(): SharedModelAssets {
  if (cachedAssets) return cachedAssets

  // 1. Aged Planks Timber Diffuse + Bump
  const woodRng = createSeededRandom(1201)
  const woodTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#6b4226'
      ctx.fillRect(0, 0, w, h)
      const planks = 6
      const ph = h / planks
      for (let p = 0; p < planks; p++) {
        const y0 = p * ph
        const shade = 88 + Math.floor(woodRng() * 34)
        ctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.44)})`
        ctx.fillRect(0, y0 + 2, w, ph - 4)
        // Fine wood grain streaks
        for (let g = 0; g < 24; g++) {
          ctx.fillStyle = g % 2 === 0 ? 'rgba(38, 19, 8, 0.22)' : 'rgba(180, 128, 76, 0.14)'
          ctx.fillRect(0, y0 + 3 + woodRng() * (ph - 6), w, 1 + woodRng() * 2)
        }
        // Dark seam & iron bolt heads
        ctx.fillStyle = '#291509'
        ctx.fillRect(0, y0, w, 3)
        ctx.fillStyle = '#1e293b'
        ctx.beginPath()
        ctx.arc(16, y0 + ph * 0.5, 3, 0, Math.PI * 2)
        ctx.arc(w - 16, y0 + ph * 0.5, 3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    1,
    1,
    true,
  )

  const woodBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#909090'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#202020'
        ctx.fillRect(0, (i * h) / 6, w, 4)
      }
      for (let i = 0; i < 160; i++) {
        const v = 100 + Math.floor(woodRng() * 70)
        ctx.fillStyle = `rgb(${v},${v},${v})`
        ctx.fillRect(0, woodRng() * h, w, 1.5)
      }
    },
    256,
    1,
    1,
    false,
  )

  // 2. Carved Gothic Ashlar Stone Diffuse + Bump
  const stoneRng = createSeededRandom(1202)
  const stoneTex = makeCanvasTex(
    (ctx, w, h) => {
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
          const base = 78 + Math.floor(stoneRng() * 34)
          ctx.fillStyle = `rgb(${base}, ${base + 9}, ${base + 22})`
          ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4)
          // Beveled highlight top/left
          ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'
          ctx.fillRect(x + 3, y + 2, rw - 6, 3)
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)'
          ctx.fillRect(x + 3, y + rh - 5, rw - 6, 3)
        }
      }
      for (let s = 0; s < 550; s++) {
        ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)'
        ctx.fillRect(stoneRng() * w, stoneRng() * h, 2, 2)
      }
    },
    256,
    1,
    1,
    true,
  )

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
    1,
    1,
    false,
  )

  // 3. Hammered Riveted Wrought Iron & Metal Patina
  const metalRng = createSeededRandom(1203)
  const metalTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#2a3444'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 420; i++) {
        const v = 35 + Math.floor(metalRng() * 48)
        ctx.fillStyle = `rgba(${v + 8}, ${v + 14}, ${v + 24}, 0.4)`
        ctx.beginPath()
        ctx.arc(metalRng() * w, metalRng() * h, 2 + metalRng() * 5, 0, Math.PI * 2)
        ctx.fill()
      }
      // Subtle riveted panel seams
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
    },
    256,
    1,
    1,
    true,
  )

  // 4. Deeply Fissured Mossy Victorian Tree Bark Diffuse + Bump Relief
  const barkRng = createSeededRandom(1204)
  const barkTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#382721'
      ctx.fillRect(0, 0, w, h)
      // Organic wavy vertical bark ridges & deep shadow fissures
      for (let i = 0; i < 145; i++) {
        const x = barkRng() * w
        const bw = 2 + barkRng() * 6.5
        ctx.strokeStyle =
          i % 4 === 0 ? '#1c120f' : i % 4 === 1 ? '#584036' : i % 4 === 2 ? '#2c1e19' : '#4a352c'
        ctx.lineWidth = bw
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
      // Subtle woodland lichen & moss patches clinging to ancient bark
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
    2,
    2,
    true,
  )

  const barkBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#707070'
      ctx.fillRect(0, 0, w, h)
      const bRng = createSeededRandom(1205)
      for (let i = 0; i < 130; i++) {
        const x = bRng() * w
        const val = i % 3 === 0 ? 30 : i % 3 === 1 ? 210 : 120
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
    2,
    2,
    false,
  )

  // 4B. Hand-Painted Layered Leaf-Cluster Canopy Texture (fed into GLSL foliage shader for Oaks/Hedges/Bushes!)
  const leafRng = createSeededRandom(1206)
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
        ctx.strokeStyle = `rgba(20, 32, 28, 0.42)`
        ctx.lineWidth = 1.1
        ctx.stroke()
        // Crisp leaf midrib highlight
        ctx.strokeStyle = `rgba(255, 255, 255, 0.22)`
        ctx.beginPath()
        ctx.moveTo(-rx * 0.7, 0)
        ctx.lineTo(rx * 0.7, 0)
        ctx.stroke()
        ctx.restore()
      }
    },
    256,
    2,
    2,
    true,
  )

  // 4C. Hand-Painted Radiating Gothic Spruce/Pine Needle Frond Texture (fed into GLSL foliage shader!)
  const pineRng = createSeededRandom(1207)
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
    3,
    2,
    true,
  )

  // 4D. Scalloped Victorian Slate Roof Shingles Diffuse + Bump (shared across Crypt, Shed, Well, Gazebo, Towers, Skyline!)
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
          ctx.fillStyle = (r + c) % 3 === 0 ? '#323052' : (r + c) % 2 === 0 ? '#272542' : '#201e38'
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
    2,
    2,
    true,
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
    2,
    2,
    false,
  )

  // 4E. Brushed Antique Victorian Brass Patina Texture
  const brassRng = createSeededRandom(1208)
  const brassTex = makeCanvasTex(
    (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, w, h)
      gr.addColorStop(0, '#e5c158')
      gr.addColorStop(0.5, '#c89b3c')
      gr.addColorStop(1, '#9e7222')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 200, 0.16)' : 'rgba(60, 36, 8, 0.14)'
        ctx.fillRect(0, brassRng() * h, w, 1 + brassRng() * 2)
      }
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = 'rgba(42, 74, 62, 0.12)'
        ctx.beginPath()
        ctx.arc(brassRng() * w, brassRng() * h, 3 + brassRng() * 9, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 4F. Hammered Forged Wrought-Iron Texture
  const ironRng = createSeededRandom(1209)
  const wroughtIronTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#262938'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 420; i++) {
        const v = 22 + Math.floor(ironRng() * 44)
        ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.48)`
        ctx.beginPath()
        ctx.arc(ironRng() * w, ironRng() * h, 2 + ironRng() * 6, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.12)'
        ctx.fillRect(ironRng() * w, ironRng() * h, 8 + ironRng() * 14, 1.5)
      }
    },
    256,
    2,
    2,
    true,
  )

  // 4G. Carved Weathered Victorian Limestone / Plaster Moulding Texture
  const plasterRng = createSeededRandom(1210)
  const plasterTrimTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c4cf'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 520; i++) {
        const v = 165 + Math.floor(plasterRng() * 55)
        ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v + 4}, 0.25)`
        ctx.beginPath()
        ctx.arc(plasterRng() * w, plasterRng() * h, 2 + plasterRng() * 8, 0, Math.PI * 2)
        ctx.fill()
      }
      // Fine aged weathering streaks
      ctx.strokeStyle = 'rgba(55, 50, 72, 0.22)'
      ctx.lineWidth = 1.4
      for (let k = 0; k < 18; k++) {
        const sx = plasterRng() * w
        const sy = plasterRng() * h
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx + (plasterRng() - 0.5) * 28, sy + 12 + plasterRng() * 26)
        ctx.stroke()
      }
    },
    256,
    2,
    2,
    true,
  )

  // 4H. Woven Victorian Velvet / Heavy Cloth Damask Texture
  const velRng = createSeededRandom(1211)
  const velvetTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#9ca3af'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
        ctx.fillRect(0, y, w, 2)
      }
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)'
        ctx.fillRect(x, 0, 2, h)
      }
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'
        ctx.fillRect(velRng() * w, velRng() * h, 3, 3)
      }
    },
    128,
    2,
    2,
    true,
  )

  // 4I. Ribbed Organic Harvest Pumpkin Rind Diffuse + Bump
  const pmkRng = createSeededRandom(1212)
  const pumpkinTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#ea580c'
      ctx.fillRect(0, 0, w, h)
      const ribs = 10
      const rw = w / ribs
      for (let i = 0; i < ribs; i++) {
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
        ctx.arc(pmkRng() * w, pmkRng() * h, 1 + pmkRng() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    1,
    1,
    true,
  )

  const pumpkinBump = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, w, h)
      const ribs = 10
      const rw = w / ribs
      for (let i = 0; i < ribs; i++) {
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
    1,
    1,
    false,
  )

  // 4J. Antique Crazed Victorian Porcelain Texture (Porcelain Golem, Theater Mask, Spark Insulator!)
  const porcRng = createSeededRandom(1213)
  const porcelainTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#f5eee2'
      ctx.fillRect(0, 0, w, h)
      // Soft porcelain glaze sheen mottling
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,165,148,0.16)'
        ctx.beginPath()
        ctx.arc(porcRng() * w, porcRng() * h, 8 + porcRng() * 18, 0, Math.PI * 2)
        ctx.fill()
      }
      // Fine antique crazing / violet-gold porcelain cracks
      ctx.strokeStyle = 'rgba(107, 33, 168, 0.34)'
      ctx.lineWidth = 1.4
      for (let c = 0; c < 18; c++) {
        let cx = porcRng() * w
        let cy = porcRng() * h
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        for (let s = 0; s < 4; s++) {
          cx += (porcRng() - 0.5) * 44
          cy += (porcRng() - 0.5) * 44
          ctx.lineTo(cx, cy)
        }
        ctx.stroke()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 4K. Veined Botanical Blade, Moss & Petal Texture (Grass clumps, flowers, reeds, lily pads, ivy, moss!)
  const botRng = createSeededRandom(1214)
  const foliageBladeTex = makeCanvasTex(
    (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#c8d6cc')
      g.addColorStop(0.55, '#eef5ef')
      g.addColorStop(1, '#98b0a0')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 42; i++) {
        const x = (i / 42) * w
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15, 35, 25, 0.2)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + (botRng() - 0.5) * 8, h)
        ctx.stroke()
      }
    },
    128,
    1,
    1,
    true,
  )

  // 4L. Aged Ivory Bone & Wax Texture (Skulls, horns, candles)
  const boneRng = createSeededRandom(1215)
  const boneTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#ece4d0'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 114, 88, 0.16)' : 'rgba(255, 252, 240, 0.22)'
        ctx.fillRect(boneRng() * w, boneRng() * h, 2 + boneRng() * 8, 1.5)
      }
    },
    128,
    1,
    1,
    true,
  )

  // 4M. Weathered Mossy Estate Stone Texture (Boulders, pebbles, curbs, riverbanks!)
  const mossRng = createSeededRandom(1216)
  const mossStoneTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#5a6578'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 480; i++) {
        const v = 58 + Math.floor(mossRng() * 58)
        ctx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 15})`
        ctx.beginPath()
        ctx.arc(mossRng() * w, mossRng() * h, 2 + mossRng() * 9, 0, Math.PI * 2)
        ctx.fill()
      }
      // Emerald woodland moss clusters
      for (let m = 0; m < 36; m++) {
        const mx = mossRng() * w
        const my = mossRng() * h
        const mr = 8 + mossRng() * 18
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr)
        mg.addColorStop(0, 'rgba(54, 112, 82, 0.56)')
        mg.addColorStop(1, 'rgba(54, 112, 82, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(mx, my, mr, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    2,
    2,
    true,
  )

  // 4N. Lacquered Victorian Coach Carriage Panel & Tufted Leather Texture
  const coachRng = createSeededRandom(1217)
  const leatherCoachTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#252136'
      ctx.fillRect(0, 0, w, h)
      // Recessed carriage moulding borders with fine brass pinstripe
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)'
      ctx.lineWidth = 3
      ctx.strokeRect(10, 10, w - 20, h - 20)
      ctx.strokeStyle = 'rgba(10, 8, 18, 0.65)'
      ctx.lineWidth = 4
      ctx.strokeRect(18, 18, w - 36, h - 36)
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)'
        ctx.beginPath()
        ctx.arc(coachRng() * w, coachRng() * h, 1.5 + coachRng() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 5. High-Resolution Ornate Victorian Roman-Numeral Clock Dial!
  const clockFaceTex = makeCanvasTex(
    (ctx, w, h) => {
      const cx = w / 2
      const cy = h / 2
      const rad = w * 0.46
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad)
      grad.addColorStop(0, '#ffffff')
      grad.addColorStop(0.75, '#e0f2fe')
      grad.addColorStop(1, '#bae6fd')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, rad, 0, Math.PI * 2)
      ctx.fill()

      // Inner decorative filigree ring
      ctx.strokeStyle = '#0369a1'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = '#0f172a'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2)
      ctx.stroke()

      // 12 Crisp Hour Ticks + Roman Numerals
      const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 20px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2
        const tx = cx + Math.cos(a) * rad * 0.8
        const ty = cy + Math.sin(a) * rad * 0.8
        ctx.fillText(numerals[i], tx, ty)
      }
    },
    256,
    1,
    1,
    true,
  )

  // 6. Bespoke Hand-Painted Elemental Arcane Tower Pedestal Rune Medallions
  const makeTowerRuneTex = (
    primary: string,
    secondary: string,
    motif: 'fire' | 'ice' | 'zap' | 'sun',
  ) =>
    makeCanvasTex(
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h)
        const cx = w / 2
        const cy = h / 2
        const rad = w * 0.46

        // Soft ambient glow halo
        const gr = ctx.createRadialGradient(cx, cy, rad * 0.25, cx, cy, rad)
        gr.addColorStop(0, 'rgba(0,0,0,0)')
        gr.addColorStop(0.65, `${primary}30`)
        gr.addColorStop(0.92, `${secondary}55`)
        gr.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = gr
        ctx.beginPath()
        ctx.arc(cx, cy, rad, 0, Math.PI * 2)
        ctx.fill()

        // Outer carved rune ring + inner dashed ring
        ctx.strokeStyle = primary
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(cx, cy, rad * 0.9, 0, Math.PI * 2)
        ctx.stroke()

        ctx.strokeStyle = secondary
        ctx.lineWidth = 2
        ctx.setLineDash([10, 8])
        ctx.beginPath()
        ctx.arc(cx, cy, rad * 0.76, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])

        // Element-specific geometric sigil around outer collar
        const spokes = motif === 'ice' ? 8 : motif === 'sun' ? 12 : motif === 'zap' ? 6 : 8
        ctx.strokeStyle = secondary
        ctx.fillStyle = primary
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * Math.PI * 2
          const x1 = cx + Math.cos(a) * rad * 0.74
          const y1 = cy + Math.sin(a) * rad * 0.74
          const x2 = cx + Math.cos(a) * rad * 0.96
          const y2 = cy + Math.sin(a) * rad * 0.96
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(x1, y1)
          ctx.lineTo(x2, y2)
          ctx.stroke()

          // Decorative elemental pip/diamond at cardinal points
          if (motif === 'fire' || motif === 'sun') {
            ctx.beginPath()
            ctx.arc(cx + Math.cos(a) * rad * 0.84, cy + Math.sin(a) * rad * 0.84, 4, 0, Math.PI * 2)
            ctx.fill()
          } else if (motif === 'ice') {
            // Snowflake V-barb
            const mx = cx + Math.cos(a) * rad * 0.86
            const my = cy + Math.sin(a) * rad * 0.86
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(mx + Math.cos(a + 0.6) * 8, my + Math.sin(a + 0.6) * 8)
            ctx.lineTo(mx, my)
            ctx.lineTo(mx + Math.cos(a - 0.6) * 8, my + Math.sin(a - 0.6) * 8)
            ctx.stroke()
          } else {
            // Zigzag arc notch
            const aNext = ((i + 0.5) / spokes) * Math.PI * 2
            ctx.lineWidth = 2.2
            ctx.beginPath()
            ctx.moveTo(x1, y1)
            ctx.lineTo(cx + Math.cos(aNext) * rad * 0.86, cy + Math.sin(aNext) * rad * 0.86)
            ctx.stroke()
          }
        }
      },
      256,
      1,
      1,
      true,
    )

  const fireRuneTex = makeTowerRuneTex('#fb923c', '#fef08a', 'fire')
  const iceRuneTex = makeTowerRuneTex('#38bdf8', '#e0f2fe', 'ice')
  const zapRuneTex = makeTowerRuneTex('#c084fc', '#67e8f9', 'zap')
  const sunRuneTex = makeTowerRuneTex('#facc15', '#a7f3d0', 'sun')

  // 8. Ornate Rotating Sun Temple Zodiac Support Aura Texture
  const sunAuraTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const rad = w * 0.47
      const bg = ctx.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad)
      bg.addColorStop(0, 'rgba(254, 240, 138, 0.03)')
      bg.addColorStop(0.82, 'rgba(251, 191, 36, 0.12)')
      bg.addColorStop(0.95, 'rgba(254, 249, 195, 0.42)')
      bg.addColorStop(1, 'rgba(254, 249, 195, 0)')
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(cx, cy, rad, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)'
      ctx.lineWidth = 2
      ctx.setLineDash([14, 10])
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.84, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])

      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        const r1 = rad * (i % 2 === 0 ? 0.78 : 0.86)
        const r2 = rad * 0.95
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
        ctx.stroke()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 9. Hand-Painted Stylized Spectral Ghost Shroud Texture (drapery folds + rune hem!)
  const ghostClothTex = makeCanvasTex(
    (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, '#ffffff')
      gr.addColorStop(0.62, '#e2e8f0')
      gr.addColorStop(0.88, '#94a3b8')
      gr.addColorStop(1, '#ffffff')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, w, h)

      // Painted vertical cloth shadow pleats
      for (let i = 0; i < 16; i++) {
        const x = (i / 16) * w
        const grad = ctx.createLinearGradient(x, 0, x + w / 16, 0)
        grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)')
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)')
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.24)')
        ctx.fillStyle = grad
        ctx.fillRect(x, 0, w / 16, h)
      }

      // Luminous stitched arcane border near bottom hem
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.lineWidth = 4
      ctx.beginPath()
      for (let x = 0; x <= w; x += 16) {
        const y = h * 0.86 + (x % 32 === 0 ? -7 : 7)
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    },
    256,
    1,
    1,
    true,
  )

  // 10. Royal Crimson & Gold Gothic Damask Mantle Texture (Ghost Boss!)
  const bossMantleTex = makeCanvasTex(
    (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, '#881337')
      gr.addColorStop(0.75, '#4c0519')
      gr.addColorStop(1, '#fbbf24')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, w, h)

      // Ornate gold gothic diamond damask filigree
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
      ctx.lineWidth = 2.5
      const step = 32
      for (let y = 16; y < h - 32; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.beginPath()
          ctx.moveTo(x + step * 0.5, y - 10)
          ctx.lineTo(x + step * 0.85, y)
          ctx.lineTo(x + step * 0.5, y + 10)
          ctx.lineTo(x + step * 0.15, y)
          ctx.closePath()
          ctx.stroke()
        }
      }
      // Heavy gilded royal trim band along bottom edge
      ctx.fillStyle = '#f59e0b'
      ctx.fillRect(0, h - 24, w, 10)
      ctx.fillStyle = '#fef08a'
      ctx.fillRect(0, h - 28, w, 4)
    },
    256,
    2,
    1,
    true,
  )

  // 11. Hand-Painted Spectral Galleon Sail with Glowing Compass-Skull Emblem!
  const shipSailTex = makeCanvasTex(
    (ctx, w, h) => {
      // Translucent weathered sea-mist canvas panels
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, '#ccfbf1')
      bg.addColorStop(0.55, '#5eead4')
      bg.addColorStop(1, '#115e59')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      // Vertical stitched canvas seams & horizontal reefing lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'
      ctx.lineWidth = 2.5
      for (let x = 32; x < w; x += 32) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
      }
      for (let y = 52; y < h; y += 52) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
      }

      // Iconic Painted Spectral Compass-Skull Emblem in Center of Sail!
      const cx = w / 2
      const cy = h * 0.46
      ctx.strokeStyle = '#042f2e'
      ctx.lineWidth = 7
      // Crossed cutlass / compass rays behind skull
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI + Math.PI / 4
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * -72, cy + Math.sin(a) * -72)
        ctx.lineTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72)
        ctx.stroke()
      }
      // Stylized skull cranium + jaw
      ctx.fillStyle = '#042f2e'
      ctx.beginPath()
      ctx.arc(cx, cy - 8, 42, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(cx - 24, cy + 16, 48, 28)
      // Blazing spectral eyes & nose inside skull
      ctx.fillStyle = '#fef08a'
      ctx.beginPath()
      ctx.arc(cx - 16, cy - 8, 10, 0, Math.PI * 2)
      ctx.arc(cx + 16, cy - 8, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(cx, cy + 2)
      ctx.lineTo(cx - 6, cy + 16)
      ctx.lineTo(cx + 6, cy + 16)
      ctx.closePath()
      ctx.fill()
      // Teeth gaps
      ctx.fillStyle = '#5eead4'
      for (let tx = -14; tx <= 14; tx += 14) {
        ctx.fillRect(cx + tx - 3, cy + 30, 6, 14)
      }
    },
    256,
    1,
    1,
    true,
  )

  // 12. Riveted Cast-Iron Furnace Armor with Glowing Molten Slag Seams (Iron Ghost!)
  const ironFurnaceTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.fillStyle = '#334155'
      ctx.fillRect(0, 0, w, h)
      // Heavy riveted iron bands
      for (let r = 0; r < 4; r++) {
        const y = r * (h / 4)
        ctx.fillStyle = r % 2 === 0 ? '#475569' : '#3b485c'
        ctx.fillRect(0, y + 3, w, h / 4 - 6)
        // Glowing molten coal seam crack
        ctx.fillStyle = '#f97316'
        ctx.fillRect(0, y, w, 3)
        ctx.fillStyle = '#cbd5e1'
        for (let rx = 16; rx < w; rx += 32) {
          ctx.beginPath()
          ctx.arc(rx, y + 14, 4, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    },
    256,
    2,
    1,
    true,
  )

  // 13. Custom Painted Stylized Spell Impact Shockwave Starburst Texture!
  const impactBurstTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const rad = w * 0.47

      const grad = ctx.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad)
      grad.addColorStop(0, 'rgba(255,255,255,0)')
      grad.addColorStop(0.55, 'rgba(255,255,255,0.22)')
      grad.addColorStop(0.84, 'rgba(255,255,255,0.92)')
      grad.addColorStop(0.95, 'rgba(255,255,255,0.35)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, rad, 0, Math.PI * 2)
      ctx.fill()

      // Painted jagged arcane burst spikes radiating around the wave crest
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        const inner = rad * (i % 2 === 0 ? 0.56 : 0.7)
        const outer = rad * (i % 2 === 0 ? 0.96 : 0.88)
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
        ctx.stroke()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 14. Bubbling Corrosive Ectoplasm Road Puddle Texture (Plague Alchemist lingering hazard!)
  const acidPoolTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const rad = w * 0.46

      // Irregular organic splattered puddle silhouette
      const rng = createSeededRandom(909)
      const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad)
      g.addColorStop(0, 'rgba(220, 252, 231, 0.85)')
      g.addColorStop(0.42, 'rgba(52, 211, 153, 0.78)')
      g.addColorStop(0.78, 'rgba(16, 185, 129, 0.55)')
      g.addColorStop(1, 'rgba(6, 78, 59, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2
        const wobble = rad * (0.78 + Math.sin(a * 5) * 0.1 + Math.cos(a * 3) * 0.08)
        const px = cx + Math.cos(a) * wobble
        const py = cy + Math.sin(a) * wobble
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()

      // Bubbling alchemical foam rings inside the pool
      for (let b = 0; b < 14; b++) {
        const ba = rng() * Math.PI * 2
        const br = rng() * rad * 0.62
        const bx = cx + Math.cos(ba) * br
        const by = cy + Math.sin(ba) * br
        const size = 5 + rng() * 11
        ctx.strokeStyle = 'rgba(236, 253, 245, 0.78)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.arc(bx, by, size, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = 'rgba(190, 242, 100, 0.45)'
        ctx.beginPath()
        ctx.arc(bx - size * 0.28, by - size * 0.28, size * 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    256,
    1,
    1,
    true,
  )

  // 15. Feathery Lacy Silvery-Sage Spanish Moss Alpha Texture (for Haunted Oaks & Weeping Willows!)
  const spanishMossTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const rng = createSeededRandom(1407)
      // Paint 9 staggered wispy cascading Spanish moss beards tapering gently downward
      const strandCount = 9
      for (let s = 0; s < strandCount; s++) {
        const baseX = w * (0.14 + (s / (strandCount - 1)) * 0.72) + (rng() - 0.5) * 14
        const maxLen =
          h *
          (0.48 + (1 - Math.abs(s - (strandCount - 1) * 0.5) / 4.5) * 0.44 + (rng() - 0.5) * 0.12)
        const swayFreq = 2.4 + rng() * 2.2
        const swayAmp = 6 + rng() * 10
        const phase = rng() * Math.PI * 2

        // Soft feathery scalloped moss clusters along each cascading strand
        const steps = 28
        for (let k = 0; k < steps; k++) {
          const u = k / (steps - 1)
          const y = u * maxLen
          const x = baseX + Math.sin(u * Math.PI * swayFreq + phase) * swayAmp * u
          // Thick fluffy beard near top/middle, tapering into delicate wispy tendrils at tip
          const r = Math.max(2.2, (1 - u * 0.78) * (13 + Math.sin(u * 14 + s) * 4))
          const shade = rng()
          ctx.fillStyle =
            shade < 0.3
              ? 'rgba(176, 198, 186, 0.92)'
              : shade < 0.65
                ? 'rgba(132, 158, 144, 0.9)'
                : 'rgba(84, 110, 98, 0.88)'
          ctx.beginPath()
          ctx.ellipse(
            x + (rng() - 0.5) * 5,
            y,
            r * (0.62 + rng() * 0.4),
            r * (1.1 + rng() * 0.45),
            (rng() - 0.5) * 0.5,
            0,
            Math.PI * 2,
          )
          ctx.fill()

          // Tiny curling air-plant leaflets sprouting off the sides of the beard
          if (k % 2 === 0 && u < 0.92) {
            ctx.strokeStyle =
              k % 4 === 0 ? 'rgba(196, 216, 206, 0.86)' : 'rgba(112, 138, 125, 0.84)'
            ctx.lineWidth = Math.max(1.2, (1 - u) * 2.6)
            const side = k % 4 === 0 ? 1 : -1
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.quadraticCurveTo(
              x + side * (r * 0.9 + 5),
              y + 5,
              x + side * (r * 0.65 + 4),
              y + 13 + rng() * 7,
            )
            ctx.stroke()
          }
        }
      }
      // Upper crown anchor tuft connecting cleanly to tree limb underside
      const topGrad = ctx.createRadialGradient(w * 0.5, 16, 8, w * 0.5, 28, w * 0.42)
      topGrad.addColorStop(0, 'rgba(118, 144, 130, 0.94)')
      topGrad.addColorStop(0.65, 'rgba(92, 118, 106, 0.78)')
      topGrad.addColorStop(1, 'rgba(92, 118, 106, 0)')
      ctx.fillStyle = topGrad
      ctx.beginPath()
      ctx.ellipse(w * 0.5, 22, w * 0.4, 24, 0, 0, Math.PI * 2)
      ctx.fill()
    },
    256,
    1,
    1,
    true,
  )
  spanishMossTex.wrapS = THREE.ClampToEdgeWrapping
  spanishMossTex.wrapT = THREE.ClampToEdgeWrapping

  // 16. Understated Carved Victorian Granite & Aged-Bronze Medallion Inlay for Path Corners & Junctions
  const cobbleCornerMedallionTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const rad = w * 0.44

      // Dark carved recessed stone ring
      ctx.fillStyle = 'rgba(22, 26, 36, 0.85)'
      ctx.beginPath()
      ctx.arc(cx, cy, rad, 0, Math.PI * 2)
      ctx.fill()

      // Concentric weathered cut-granite mosaic ring segments (12 dressed stones)
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2 + 0.04
        const a1 = ((i + 1) / 12) * Math.PI * 2 - 0.04
        ctx.fillStyle = i % 2 === 0 ? '#748096' : '#616d82'
        ctx.beginPath()
        ctx.arc(cx, cy, rad * 0.92, a0, a1)
        ctx.arc(cx, cy, rad * 0.62, a1, a0, true)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)'
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      // Inner dark slate octagon stone + subtle tarnished bronze compass-rose filigree (no neon!)
      ctx.fillStyle = '#485266'
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        const px = cx + Math.cos(a) * rad * 0.56
        const py = cy + Math.sin(a) * rad * 0.56
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()

      // Tarnished bronze 4-point compass diamond inlaid flush in stone
      ctx.fillStyle = '#9c834c'
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = i % 2 === 0 ? rad * 0.44 : rad * 0.14
        const px = cx + Math.cos(a) * r
        const py = cy + Math.sin(a) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()

      // Subtle weathered bronze border ring
      ctx.strokeStyle = 'rgba(170, 146, 94, 0.72)'
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.58, 0, Math.PI * 2)
      ctx.stroke()

      ctx.fillStyle = '#363d4d'
      ctx.beginPath()
      ctx.arc(cx, cy, rad * 0.09, 0, Math.PI * 2)
      ctx.fill()
    },
    256,
    1,
    1,
    true,
  )
  cobbleCornerMedallionTex.wrapS = THREE.ClampToEdgeWrapping
  cobbleCornerMedallionTex.wrapT = THREE.ClampToEdgeWrapping

  // 17. Weathered Victorian Cast-Iron Gutter Storm Drain Grate Texture
  const stormGrateTex = makeCanvasTex(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      // Heavy riveted cast-iron surround plate
      ctx.fillStyle = '#242936'
      ctx.fillRect(6, 6, w - 12, h - 12)
      ctx.strokeStyle = '#475569'
      ctx.lineWidth = 3
      ctx.strokeRect(8, 8, w - 16, h - 16)
      // Dark recessed drain aperture + iron grating bars
      ctx.fillStyle = '#090b12'
      ctx.fillRect(18, 18, w - 36, h - 36)
      ctx.fillStyle = '#333b4d'
      const bars = 6
      const bw = (w - 36) / bars
      for (let i = 0; i < bars; i++) {
        ctx.fillRect(18 + i * bw + 3, 18, bw * 0.42, h - 36)
      }
      // Horizontal center cross-rib
      ctx.fillRect(18, h * 0.5 - 4, w - 36, 8)
    },
    128,
    1,
    1,
    true,
  )
  stormGrateTex.wrapS = THREE.ClampToEdgeWrapping
  stormGrateTex.wrapT = THREE.ClampToEdgeWrapping

  // =========================================================================
  // TRUE SCULPTED CUSTOM 3D GEOMETRIES (Lathe, Extrude, Helical Tube)
  // =========================================================================

  // A. Authentic 18th-Century Bell-Mouthed Cannon Barrel (Lathe along +Y, rotated +Z on mount)
  const cannonPts = [
    [0.0, -0.58],
    [0.11, -0.56], // cascabel pommel knob
    [0.06, -0.46],
    [0.24, -0.42], // breech molding
    [0.27, -0.35],
    [0.24, -0.1],
    [0.26, -0.05], // reinforcing astragal ring
    [0.22, 0.0],
    [0.18, 0.42], // tapered chase
    [0.22, 0.48], // muzzle swell
    [0.25, 0.56], // flared bell mouth
    [0.18, 0.58],
    [0.12, 0.52], // recessed dark bore
    [0.0, 0.45],
  ].map(([r, y]) => makeVec2(r, y))
  const cannonBarrelGeom = new THREE.LatheGeometry(cannonPts, 18)

  // B. Bulbous Cast-Iron Alchemist Kettle Cauldron
  const cauldronPts = [
    [0.0, 0.0],
    [0.3, 0.02],
    [0.46, 0.16],
    [0.52, 0.36],
    [0.46, 0.54],
    [0.36, 0.64],
    [0.44, 0.7], // rolled kettle rim
    [0.38, 0.72],
    [0.32, 0.62],
  ].map(([r, y]) => makeVec2(r, y))
  const cauldronGeom = new THREE.LatheGeometry(cauldronPts, 18)

  // C. Authentic Flared Bronze/Crystal Church Bell Profile (bottom-to-top for outward normals!)
  const bellPts = [
    [0.0, 0.54],
    [0.16, 0.46],
    [0.26, 0.12],
    [0.36, 0.0],
    [0.42, 0.0], // flared sound bow lip
    [0.32, 0.1],
    [0.22, 0.28], // waist
    [0.2, 0.5], // shoulder
    [0.14, 0.62],
    [0.0, 0.64],
  ].map(([r, y]) => makeVec2(r, y))
  const churchBellGeom = new THREE.LatheGeometry(bellPts, 18)

  // D. Ribbed Porcelain High-Voltage Insulator Column
  const insPts: LathePoint[] = [makeVec2(0, 0), makeVec2(0.24, 0)]
  for (let i = 0; i < 4; i++) {
    const y0 = 0.08 + i * 0.22
    insPts.push(makeVec2(0.16, y0))
    insPts.push(makeVec2(0.28, y0 + 0.07))
    insPts.push(makeVec2(0.28, y0 + 0.13))
    insPts.push(makeVec2(0.15, y0 + 0.19))
  }
  insPts.push(makeVec2(0.18, 0.98), makeVec2(0, 1.0))
  const insulatorGeom = new THREE.LatheGeometry(insPts, 16)

  // E. True 3D Helical Copper Induction Coil using CatmullRomCurve3 + TubeGeometry!
  const helixPts: THREE.Vector3[] = []
  const turns = 4.5
  const helixSamples = 56
  for (let i = 0; i <= helixSamples; i++) {
    const u = i / helixSamples
    const ang = u * Math.PI * 2 * turns
    const rad = 0.42 - u * 0.12
    helixPts.push(makeVec3(Math.cos(ang) * rad, 0.08 + u * 0.82, Math.sin(ang) * rad))
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts)
  const helixCoilGeom = new THREE.TubeGeometry(helixCurve, 56, 0.042, 7, false)

  // F. Curved Onion-Cupola Windmill & Gazebo Roof Cap
  const cupPts = [
    [0.56, 0.0],
    [0.58, 0.1],
    [0.5, 0.28],
    [0.32, 0.48],
    [0.12, 0.64],
    [0.03, 0.78],
    [0.0, 0.84],
  ].map(([r, y]) => makeVec2(r, y))
  const cupolaRoofGeom = new THREE.LatheGeometry(cupPts, 16)

  // G. Extruded Stepped Naval Gun-Carriage Cheek with Beveled Edges!
  const cheekShape = new THREE.Shape()
  cheekShape.moveTo(-0.56, 0.0)
  cheekShape.lineTo(0.46, 0.0)
  cheekShape.lineTo(0.46, 0.52)
  cheekShape.lineTo(0.14, 0.52)
  cheekShape.lineTo(0.06, 0.42)
  cheekShape.lineTo(-0.18, 0.42)
  cheekShape.lineTo(-0.26, 0.31)
  cheekShape.lineTo(-0.56, 0.25)
  cheekShape.closePath()
  const carriageCheekGeom = new THREE.ExtrudeGeometry(cheekShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  carriageCheekGeom.center()

  // J. Sculpted Draped Organic Ghost Cloaks (wavy billowing hems hovering cleanly ABOVE the Y=0.09 road!)
  const ghostSheetGeom = createDrapedCloakGeom(
    [
      [0.0, 1.58],
      [0.2, 1.54],
      [0.34, 1.39],
      [0.36, 1.18],
      [0.33, 0.98],
      [0.44, 0.7],
      [0.52, 0.44],
      [0.45, 0.34],
    ],
    22,
    0.09,
    6,
  )

  const fastWispGeom = createDrapedCloakGeom(
    [
      [0.0, 1.44],
      [0.22, 1.4],
      [0.35, 1.24],
      [0.34, 1.02],
      [0.28, 0.78],
      [0.2, 0.5],
      [0.06, 0.28],
    ],
    18,
    0.07,
    5,
  )

  const sneakyCloakGeom = createDrapedCloakGeom(
    [
      [0.0, 1.72],
      [0.16, 1.56],
      [0.3, 1.32],
      [0.28, 1.04],
      [0.37, 0.72],
      [0.48, 0.36],
    ],
    20,
    0.11,
    5,
  )

  const bossMantleGeom = createDrapedCloakGeom(
    [
      [0.0, 2.12],
      [0.3, 2.04],
      [0.46, 1.82],
      [0.5, 1.52],
      [0.58, 1.08],
      [0.76, 0.54],
      [0.82, 0.36],
    ],
    24,
    0.12,
    7,
  )

  // K. Curved Sculpted Knight Helmet Horns (TubeGeometry)
  const hornCurveL = new THREE.CatmullRomCurve3([
    makeVec3(-0.24, 1.58, 0),
    makeVec3(-0.44, 1.7, -0.06),
    makeVec3(-0.48, 1.96, -0.14),
    makeVec3(-0.34, 2.1, -0.18),
  ])
  const hornCurveR = new THREE.CatmullRomCurve3([
    makeVec3(0.24, 1.58, 0),
    makeVec3(0.44, 1.7, -0.06),
    makeVec3(0.48, 1.96, -0.14),
    makeVec3(0.34, 2.1, -0.18),
  ])
  const knightHornLGeom = new THREE.TubeGeometry(hornCurveL, 12, 0.055, 6, false)
  const knightHornRGeom = new THREE.TubeGeometry(hornCurveR, 12, 0.055, 6, false)

  // L. Ribbed Pumpkin (~520 tris), Curled Vine Stem (~128 tris) & Classical Urn (~224 tris)
  const pumpkinGeom = createPumpkinGeom()
  const stemCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0.16, 0),
    makeVec3(0.02, 0.26, 0.02),
    makeVec3(0.07, 0.32, 0.06),
    makeVec3(0.11, 0.29, 0.09),
  ])
  const pumpkinStemGeom = new THREE.TubeGeometry(stemCurve, 10, 0.032, 6, false)

  const urnPts = [
    [0.0, 0.0],
    [0.14, 0.0],
    [0.08, 0.1],
    [0.18, 0.22],
    [0.16, 0.34],
    [0.1, 0.4],
    [0.15, 0.46],
    [0.0, 0.44],
  ].map(([r, y]) => makeVec2(r, y))
  const urnGeom = new THREE.LatheGeometry(urnPts, 16)

  // =========================================================================
  // MID-POLY (140–650 TRIS EACH) ENVIRONMENT & WILDLIFE SCULPTED LIBRARY
  // =========================================================================

  // M1. Ornate Victorian Brass/Glass Lantern (~384 tris)
  const lanternPts = [
    [0.0, -0.2],
    [0.08, -0.18],
    [0.14, -0.12],
    [0.11, -0.09],
    [0.17, 0.02], // curved glass belly
    [0.18, 0.1],
    [0.13, 0.15], // collar
    [0.22, 0.18], // flared hood eave
    [0.14, 0.25],
    [0.06, 0.31], // stepped pagoda finial
    [0.08, 0.35],
    [0.0, 0.39],
  ].map(([r, y]) => makeVec2(r, y))
  const victorianLanternGeom = new THREE.LatheGeometry(lanternPts, 16)

  // M2. Sculpted Organic Teardrop Flame (~192 tris)
  const flamePts = [
    [0.0, 0.0],
    [0.13, 0.04],
    [0.18, 0.13],
    [0.15, 0.24],
    [0.09, 0.35],
    [0.04, 0.46],
    [0.0, 0.54],
  ].map(([r, y]) => makeVec2(r, y))
  const flameGeom = new THREE.LatheGeometry(flamePts, 14)
  {
    const fp = flameGeom.attributes.position
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i)
      const y = fp.getY(i)
      const z = fp.getZ(i)
      const twist = y * 0.35
      fp.setXYZ(i, x + Math.sin(y * 8) * 0.025, y, z + Math.cos(y * 7) * 0.02 + twist * 0.04)
    }
    flameGeom.computeVertexNormals()
  }

  // M3. Scalloped 3-Fingered Bat Wing Membrane (~168 tris per wing)
  const batWingShape = new THREE.Shape()
  batWingShape.moveTo(0.0, 0.05)
  batWingShape.quadraticCurveTo(0.18, 0.14, 0.38, 0.1)
  batWingShape.quadraticCurveTo(0.46, 0.04, 0.44, -0.08)
  batWingShape.quadraticCurveTo(0.35, -0.02, 0.28, -0.11)
  batWingShape.quadraticCurveTo(0.2, -0.03, 0.13, -0.1)
  batWingShape.quadraticCurveTo(0.06, -0.04, 0.0, -0.07)
  batWingShape.closePath()
  const batWingGeom = new THREE.ExtrudeGeometry(batWingShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 6,
  })

  // M4. Sculpted Plumed Raven Body (~252 tris)
  const ravenPts = [
    [0.0, -0.22],
    [0.07, -0.17],
    [0.12, -0.06],
    [0.13, 0.06],
    [0.11, 0.16],
    [0.06, 0.22],
    [0.0, 0.25],
  ].map(([r, y]) => makeVec2(r, y))
  const ravenBodyGeom = new THREE.LatheGeometry(ravenPts, 14)

  // M5. Sculpted Seated Manor Cat Torso (~252 tris) & Curved S-Tail (~224 tris)
  const catPts = [
    [0.0, 0.0],
    [0.11, 0.01],
    [0.12, 0.08],
    [0.095, 0.17],
    [0.085, 0.24],
    [0.055, 0.28],
    [0.0, 0.29],
  ].map(([r, y]) => makeVec2(r, y))
  const catBodyGeom = new THREE.LatheGeometry(catPts, 14)
  const catTailCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0.05, -0.08),
    makeVec3(0, 0.14, -0.17),
    makeVec3(0.03, 0.26, -0.18),
    makeVec3(0.05, 0.34, -0.12),
  ])
  const catTailGeom = new THREE.TubeGeometry(catTailCurve, 14, 0.022, 8, false)

  // M6. Curved Wooden Rocking-Chair Rocker Rail (~150 tris each)
  const rockerShape = new THREE.Shape()
  rockerShape.moveTo(-0.34, 0.1)
  rockerShape.quadraticCurveTo(0.0, -0.04, 0.34, 0.1)
  rockerShape.lineTo(0.32, 0.15)
  rockerShape.quadraticCurveTo(0.0, 0.02, -0.32, 0.15)
  rockerShape.closePath()
  const rockerRunnerGeom = new THREE.ExtrudeGeometry(rockerShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 10,
  })
  rockerRunnerGeom.center()

  // M7. Sculpted Single-Mesh Woodland Mushroom (~308 tris)
  const mushPts = [
    [0.0, 0.0],
    [0.055, 0.01],
    [0.042, 0.09],
    [0.034, 0.17],
    [0.045, 0.21],
    [0.135, 0.2], // flared gill underside
    [0.145, 0.22],
    [0.125, 0.27],
    [0.085, 0.31],
    [0.038, 0.33],
    [0.0, 0.335],
  ].map(([r, y]) => makeVec2(r, y))
  const mushroomGeom = new THREE.LatheGeometry(mushPts, 14)

  // M8. 5-Blade Arching Grass Clump (~160 tris)
  const grassClumpGeom = createGrassClumpGeom()

  // M9. 6-Petal Open Cup Blossom / Lotus Flower (~192 tris)
  const flowerPts = [
    [0.0, 0.0],
    [0.03, 0.01],
    [0.075, 0.045],
    [0.105, 0.085],
    [0.085, 0.095],
    [0.04, 0.05],
    [0.0, 0.035],
  ].map(([r, y]) => makeVec2(r, y))
  const flowerBloomGeom = new THREE.LatheGeometry(flowerPts, 18)
  {
    const flp = flowerBloomGeom.attributes.position
    for (let i = 0; i < flp.count; i++) {
      const x = flp.getX(i)
      const y = flp.getY(i)
      const z = flp.getZ(i)
      const ang = Math.atan2(z, x)
      const r = Math.hypot(x, z)
      const petal = 1 + Math.abs(Math.sin(ang * 3)) * 0.38
      flp.setXYZ(i, x * petal, y + r * Math.abs(Math.sin(ang * 3)) * 0.28, z * petal)
    }
    flowerBloomGeom.computeVertexNormals()
  }

  // M10. Sculpted Organic Leaf-Lobe Foliage Cluster (~320 tris) & Weathered Boulder (~320 tris)
  const foliageClusterGeom = createOrganicDisplacedSphere(0.74, 2, 4.2, 7.1, 0.16, 0.86)
  const boulderGeom = createOrganicDisplacedSphere(0.84, 2, 3.1, 5.4, 0.22, 0.72)

  // M11. Deeply Buttressed Gnarled Tree Trunk (~448 tris, 5 twisted roots & organic bend!)
  const trunkPts = [
    [0.54, 0.0],
    [0.44, 0.18],
    [0.34, 0.48],
    [0.27, 0.92],
    [0.24, 1.48],
    [0.21, 2.02],
    [0.17, 2.48],
    [0.12, 2.75],
  ].map(([r, y]) => makeVec2(r, y))
  const treeTrunkGeom = new THREE.LatheGeometry(trunkPts, 20)
  {
    const tp = treeTrunkGeom.attributes.position
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i)
      const y = tp.getY(i)
      const z = tp.getZ(i)
      const ang = Math.atan2(z, x)
      const rootWeight = Math.pow(Math.max(0, 1 - y / 1.05), 1.75)
      const flute = 1 + Math.sin(ang * 5 + y * 1.1) * 0.075
      const flare = flute + Math.sin(ang * 4 + y * 0.55) * 0.38 * rootWeight
      const twistX = Math.sin(y * 1.15) * 0.095
      const twistZ = Math.cos(y * 0.9) * 0.055
      tp.setXYZ(i, x * flare + twistX, y, z * flare + twistZ)
    }
    treeTrunkGeom.computeVertexNormals()
  }

  // Deeply Scalloped 9-Bough Drooping Gothic Spruce Tier (bottom-to-top winding for 100% solid outward normals!)
  const pinePts = [
    [0.0, 0.14],
    [0.78, 0.08],
    [1.18, -0.06], // drooping outer bough tips!
    [1.32, 0.04],
    [1.08, 0.28],
    [0.76, 0.64],
    [0.46, 1.0],
    [0.2, 1.34],
    [0.0, 1.65],
  ].map(([r, y]) => makeVec2(r, y))
  const pineCrownGeom = new THREE.LatheGeometry(pinePts, 27)
  {
    const pp = pineCrownGeom.attributes.position
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i)
      const y = pp.getY(i)
      const z = pp.getZ(i)
      const ang = Math.atan2(z, x)
      const r = Math.hypot(x, z)
      const wave = Math.sin(ang * 9) * 0.16 + Math.cos(ang * 4) * 0.05
      const bough = 1 + wave * Math.min(1, r * 0.9)
      const droop = -Math.abs(Math.sin(ang * 4.5)) * 0.16 * Math.min(1, r)
      pp.setXYZ(i, x * bough, y + droop, z * bough)
    }
    pineCrownGeom.computeVertexNormals()
  }

  // M12. Ornate Curved S-Scroll Victorian Cast-Iron Park Bench Side Frame (~240 tris)
  const benchShape = new THREE.Shape()
  benchShape.moveTo(-0.24, 0.0)
  benchShape.lineTo(-0.16, 0.0)
  benchShape.quadraticCurveTo(-0.18, 0.26, -0.14, 0.42)
  benchShape.lineTo(0.18, 0.42)
  benchShape.quadraticCurveTo(0.24, 0.26, 0.2, 0.0)
  benchShape.lineTo(0.28, 0.0)
  benchShape.quadraticCurveTo(0.32, 0.34, 0.26, 0.56)
  benchShape.quadraticCurveTo(0.22, 0.64, 0.12, 0.62)
  benchShape.lineTo(-0.14, 0.56)
  benchShape.lineTo(-0.2, 0.88)
  benchShape.lineTo(-0.28, 0.86)
  benchShape.lineTo(-0.22, 0.44)
  benchShape.closePath()
  const benchSideGeom = new THREE.ExtrudeGeometry(benchShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8,
  })
  benchSideGeom.center()

  // M13. Authentic Curved Victorian Horse-Drawn Coach Cabin Profile (~380 tris)
  const coachShape = new THREE.Shape()
  coachShape.moveTo(-0.92, 0.0)
  coachShape.lineTo(0.92, 0.0)
  coachShape.quadraticCurveTo(1.12, 0.45, 1.08, 1.28)
  coachShape.quadraticCurveTo(0.55, 1.56, 0.0, 1.58)
  coachShape.quadraticCurveTo(-0.55, 1.56, -1.08, 1.28)
  coachShape.quadraticCurveTo(-1.12, 0.45, -0.92, 0.0)
  coachShape.closePath()
  const carriageCabinGeom = new THREE.ExtrudeGeometry(coachShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  })
  carriageCabinGeom.center()

  // M14. Pointed Gothic Lancet Ruin Archway (~340 tris)
  const archShape = new THREE.Shape()
  archShape.moveTo(-1.75, 0.0)
  archShape.lineTo(-1.15, 0.0)
  archShape.lineTo(-1.15, 1.75)
  archShape.quadraticCurveTo(-1.05, 2.65, 0.0, 3.05)
  archShape.quadraticCurveTo(1.05, 2.65, 1.15, 1.75)
  archShape.lineTo(1.15, 0.0)
  archShape.lineTo(1.75, 0.0)
  archShape.lineTo(1.75, 2.1)
  archShape.quadraticCurveTo(1.3, 3.25, 0.0, 3.65)
  archShape.quadraticCurveTo(-1.3, 3.25, -1.75, 2.1)
  archShape.closePath()
  const gothicArchGeom = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 10,
  })
  gothicArchGeom.translate(0, 0, -0.28)

  // M15. Coopered Oak Wishing-Well Bucket with Raised Hoops (~288 tris)
  const bucketPts = [
    [0.0, 0.0],
    [0.14, 0.0],
    [0.155, 0.06],
    [0.17, 0.08], // lower iron hoop
    [0.165, 0.1],
    [0.185, 0.22],
    [0.2, 0.24], // upper iron hoop
    [0.195, 0.27],
    [0.2, 0.3],
    [0.17, 0.3],
    [0.14, 0.05],
    [0.0, 0.04],
  ].map(([r, y]) => makeVec2(r, y))
  const oakBucketGeom = new THREE.LatheGeometry(bucketPts, 16)

  // M16. Sculpted Beveled Gothic Pointed Headstone (~260 tris) & Celtic Cross (~340 tris)
  const graveShape = new THREE.Shape()
  graveShape.moveTo(-0.38, 0.0)
  graveShape.lineTo(0.38, 0.0)
  graveShape.lineTo(0.38, 0.72)
  graveShape.quadraticCurveTo(0.34, 1.04, 0.0, 1.2)
  graveShape.quadraticCurveTo(-0.34, 1.04, -0.38, 0.72)
  graveShape.closePath()
  const archGraveGeom = new THREE.ExtrudeGeometry(graveShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 10,
  })
  archGraveGeom.translate(0, 0, -0.09)

  const crossShape = new THREE.Shape()
  crossShape.moveTo(-0.14, 0.0)
  crossShape.lineTo(0.14, 0.0)
  crossShape.lineTo(0.12, 0.72)
  crossShape.lineTo(0.38, 0.72)
  crossShape.lineTo(0.38, 0.94)
  crossShape.lineTo(0.12, 0.94)
  crossShape.lineTo(0.11, 1.24)
  crossShape.lineTo(-0.11, 1.24)
  crossShape.lineTo(-0.12, 0.94)
  crossShape.lineTo(-0.38, 0.94)
  crossShape.lineTo(-0.38, 0.72)
  crossShape.lineTo(-0.12, 0.72)
  crossShape.closePath()
  const celticCrossGeom = new THREE.ExtrudeGeometry(crossShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  celticCrossGeom.translate(0, 0, -0.075)

  // M17. Curled-Rim Notched Water Lily Pad (~192 tris)
  const lilyPts = [
    [0.0, 0.0],
    [0.09, 0.004],
    [0.18, 0.008],
    [0.24, 0.018],
    [0.27, 0.032], // gentle upturned rim
    [0.25, 0.034],
  ].map(([r, y]) => makeVec2(r, y))
  const lilyPadGeom = new THREE.LatheGeometry(lilyPts, 20, 0.22, Math.PI * 1.88)

  // M18. Sculpted Twin-Wing Luna Moth (~144 tris)
  const mothShape = new THREE.Shape()
  mothShape.moveTo(0, 0.03)
  mothShape.quadraticCurveTo(0.05, 0.07, 0.09, 0.04)
  mothShape.quadraticCurveTo(0.08, -0.01, 0.04, -0.02)
  mothShape.quadraticCurveTo(0.06, -0.06, 0.02, -0.07)
  mothShape.lineTo(0, -0.03)
  mothShape.lineTo(-0.02, -0.07)
  mothShape.quadraticCurveTo(-0.06, -0.06, -0.04, -0.02)
  mothShape.quadraticCurveTo(-0.08, -0.01, -0.09, 0.04)
  mothShape.quadraticCurveTo(-0.05, 0.07, 0, 0.03)
  const mothGeom = new THREE.ExtrudeGeometry(mothShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
    curveSegments: 5,
  })
  mothGeom.center()

  // M19. Curved-Brim Bent-Tip Scarecrow Hat (~288 tris)
  const hatPts = [
    [0.46, 0.02],
    [0.36, 0.0],
    [0.25, 0.05],
    [0.22, 0.22],
    [0.14, 0.42],
    [0.06, 0.56],
    [0.0, 0.64],
  ].map(([r, y]) => makeVec2(r, y))
  const witchHatGeom = new THREE.LatheGeometry(hatPts, 16)
  {
    const hp = witchHatGeom.attributes.position
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i)
      const y = hp.getY(i)
      const z = hp.getZ(i)
      // Graceful curved bend toward tip + floppy brim wave
      const bend = y * y * 0.38
      const wave = Math.sin(Math.atan2(z, x) * 2) * 0.035 * Math.max(0, 1 - y * 3)
      hp.setXYZ(i, x + bend, y + wave, z)
    }
    witchHatGeom.computeVertexNormals()
  }

  // =========================================================================
  // ENHANCED PARANORMAL GHOST CHARACTER GEOMETRIES (Sculpted Mid-Poly)
  // =========================================================================

  // G1. Swept S-Curve Comet Wisp Tail (Fast Ghost, ~192 tris, trails toward +Z)
  const wispTailCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0.72, 0.14),
    makeVec3(0.06, 0.6, 0.42),
    makeVec3(-0.07, 0.56, 0.76),
    makeVec3(0.02, 0.68, 1.06),
  ])
  const ghostTailCurveGeom = new THREE.TubeGeometry(wispTailCurve, 16, 0.12, 8, false)
  {
    // Taper radius cleanly down to a sharp ghostly wisp tip toward +Z
    const pos = ghostTailCurveGeom.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const u = Math.max(0, Math.min(1, (z - 0.14) / 0.94))
      const spine = wispTailCurve.getPoint(u)
      const taper = 1 - u * 0.88
      pos.setXYZ(
        i,
        spine.x + (x - spine.x) * taper,
        spine.y + (y - spine.y) * taper,
        spine.z + (z - spine.z) * taper,
      )
    }
    ghostTailCurveGeom.computeVertexNormals()
  }

  // G2. Tilted Victorian Lamplighter Top Hat (Lantern Ghost, ~256 tris)
  const topHatPts = [
    [0.34, 0.02],
    [0.29, 0.0],
    [0.2, 0.03],
    [0.19, 0.16],
    [0.23, 0.42], // classic flared stove-pipe crown
    [0.21, 0.45],
    [0.0, 0.44],
  ].map(([r, y]) => makeVec2(r, y))
  const ghostTopHatGeom = new THREE.LatheGeometry(topHatPts, 18)
  {
    const hp = ghostTopHatGeom.attributes.position
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i)
      const y = hp.getY(i)
      const z = hp.getZ(i)
      // Slight jauntily bent Victorian silhouette & curled brim
      const curl = Math.abs(x) > 0.22 ? Math.pow(Math.abs(x) - 0.22, 1.4) * 0.45 : 0
      hp.setXYZ(i, x + y * 0.08, y + curl, z)
    }
    ghostTopHatGeom.computeVertexNormals()
  }

  // G3. Curved Wrought-Iron Lamplighter Shepherd's Crook Staff (~208 tris)
  const crookCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, -0.45, 0),
    makeVec3(0, 0.22, -0.02),
    makeVec3(0, 0.56, -0.08),
    makeVec3(0, 0.68, -0.24),
    makeVec3(0, 0.54, -0.34),
  ])
  const lanternCrookGeom = new THREE.TubeGeometry(crookCurve, 18, 0.028, 7, false)

  // G4. Sculpted Fluted Gothic Breastplate Cuirass (Heavy Ghost, ~288 tris)
  const cuirassPts = [
    [0.26, 0.0],
    [0.36, 0.14], // waist fauld flare
    [0.31, 0.28], // cinched armored waist
    [0.44, 0.52], // broad sculpted chest
    [0.46, 0.68],
    [0.34, 0.78], // gorget collar
    [0.22, 0.8],
  ].map(([r, y]) => makeVec2(r, y))
  const knightArmorCuirassGeom = new THREE.LatheGeometry(cuirassPts, 16)

  // G5. Curved Hanging Spectral Iron Chain for Heavy Ghost's Flail (~192 tris)
  const chainCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0, 0),
    makeVec3(0.08, -0.22, -0.08),
    makeVec3(-0.04, -0.46, -0.14),
    makeVec3(0.02, -0.68, -0.1),
  ])
  const shackleChainGeom = new THREE.TubeGeometry(chainCurve, 16, 0.032, 7, false)

  // G6. Sculpted Curved Gothic Porcelain Theater Mask (Sneaky Ghost, ~220 tris)
  const maskGeom = new THREE.SphereGeometry(
    0.24,
    16,
    14,
    -Math.PI * 0.42,
    Math.PI * 0.84,
    Math.PI * 0.16,
    Math.PI * 0.68,
  )
  {
    const mp = maskGeom.attributes.position
    for (let i = 0; i < mp.count; i++) {
      const x = mp.getX(i)
      const y = mp.getY(i)
      const z = mp.getZ(i)
      // Taper chin gently into a classic haunting elongated theater mask
      const chinTaper = y < 0 ? 1 + y * 1.15 : 1.0
      mp.setXYZ(i, x * Math.max(0.42, chinTaper) * 0.92, y * 1.24, z * 0.85)
    }
    maskGeom.computeVertexNormals()
  }
  const porcelainMaskGeom = maskGeom

  // G7. Flowing Translucent Phantom Shawl Ribbon (Sneaky Ghost, ~160 tris)
  const shawlCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0.0, 0.0),
    makeVec3(0.08, -0.16, 0.24),
    makeVec3(-0.06, -0.32, 0.56),
    makeVec3(0.05, -0.42, 0.9),
  ])
  const shawlRibbonGeom = new THREE.TubeGeometry(shawlCurve, 16, 0.065, 6, false)
  {
    const sp = shawlRibbonGeom.attributes.position
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i)
      const y = sp.getY(i)
      const z = sp.getZ(i)
      const u = Math.max(0, Math.min(1, z / 0.92))
      const spine = shawlCurve.getPoint(u)
      // Flatten into a fluttering silk ribbon tapering at tip
      sp.setXYZ(
        i,
        spine.x + (x - spine.x) * (1.4 - u * 0.9),
        spine.y + (y - spine.y) * 0.28,
        spine.z + (z - spine.z) * (1 - u * 0.5),
      )
    }
    shawlRibbonGeom.computeVertexNormals()
  }

  // G8. Helical Ectoplasmic Energy Tether linking Split Ghost Twins (~192 tris)
  const tetherPts: THREE.Vector3[] = []
  for (let i = 0; i <= 20; i++) {
    const u = i / 20
    const x = -0.38 + u * 0.76
    const a = u * Math.PI * 3.0
    const env = Math.sin(u * Math.PI)
    tetherPts.push(makeVec3(x, Math.sin(a) * 0.1 * env, Math.cos(a) * 0.1 * env))
  }
  const twinTetherCurve = new THREE.CatmullRomCurve3(tetherPts)
  const twinTetherGeom = new THREE.TubeGeometry(twinTetherCurve, 22, 0.04, 7, false)

  // G9. High Flared Royal Gothic Mantle Collar (Ghost Boss, ~240 tris)
  const collarShape = new THREE.Shape()
  collarShape.moveTo(-0.52, 0.0)
  collarShape.quadraticCurveTo(-0.68, 0.36, -0.46, 0.62)
  collarShape.quadraticCurveTo(0.0, 0.78, 0.46, 0.62)
  collarShape.quadraticCurveTo(0.68, 0.36, 0.52, 0.0)
  collarShape.quadraticCurveTo(0.0, 0.18, -0.52, 0.0)
  const bossCollarGeom = new THREE.ExtrudeGeometry(collarShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 10,
  })
  bossCollarGeom.translate(0, 0, -0.03)

  // G10. Ornate Curved Soul-Lantern Scepter Staff (Ghost Boss, ~224 tris)
  const scepterCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, -0.75, 0),
    makeVec3(0, 0.15, 0),
    makeVec3(0.04, 0.78, -0.05),
    makeVec3(0.14, 1.04, -0.18),
    makeVec3(0.02, 1.12, -0.32),
  ])
  const bossScepterGeom = new THREE.TubeGeometry(scepterCurve, 20, 0.042, 8, false)

  // G11. Tall Sculpted 6-Spire Gothic Cathedral Crown (Ghost King, ~480 tris)
  const crownPts = [
    [0.32, 0.0],
    [0.37, 0.05],
    [0.36, 0.14],
    [0.39, 0.18],
    [0.48, 0.56],
    [0.42, 0.56],
    [0.33, 0.16],
    [0.3, 0.0],
  ].map(([r, y]) => makeVec2(r, y))
  const bossCrownGeom = new THREE.LatheGeometry(crownPts, 36)
  {
    const cp = bossCrownGeom.attributes.position
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i)
      const y = cp.getY(i)
      const z = cp.getZ(i)
      if (y > 0.19) {
        const ang = Math.atan2(z, x)
        // Alternating tall primary cathedral spires + crisp secondary crown points
        const primary = Math.pow(Math.max(0, Math.cos(ang * 3)), 3.2)
        const secondary = Math.pow(Math.max(0, Math.cos(ang * 6 + Math.PI)), 2.4) * 0.52
        const spire = Math.max(primary, secondary)
        // Slightly taller dramatic front spire facing -Z (ang ≈ -PI/2)
        const frontBoost = Math.pow(Math.max(0, -Math.sin(ang)), 4) * 0.14
        const flare = 1 + spire * 0.12
        cp.setXYZ(i, x * flare, 0.17 + (spire + frontBoost) * 0.44, z * flare)
      }
    }
    bossCrownGeom.computeVertexNormals()
  }

  // G11B. Sculpted Anatomical Sovereign Skull Cranium (faces -Z with brow ridge, deep eye sockets & cheekbones!)
  const bossSkullGeom = new THREE.SphereGeometry(0.36, 24, 18)
  {
    const sp = bossSkullGeom.attributes.position
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i)
      let y = sp.getY(i)
      let z = sp.getZ(i)
      const len = Math.max(0.0001, Math.hypot(x, y, z))
      const nx = x / len
      const ny = y / len
      const nz = z / len

      // Elongated regal Gothic cranium + narrower face tapering downward toward maxilla
      y *= 1.12
      if (ny < 0) {
        const lowerTaper = 1 - Math.abs(ny) * 0.34
        x *= lowerTaper
        z *= 1 - Math.abs(ny) * 0.18
      } else {
        // Slightly domed cranium back (+Z)
        z += ny * 0.04
      }

      // Sculpted facial anatomy strictly on front hemisphere (nz < 0)
      if (nz < -0.15) {
        const frontWeight = Math.min(1, (-nz - 0.15) / 0.65)

        // Prominent fierce overhanging V-shaped brow ridge
        const browDist = Math.abs(ny - (0.22 - Math.abs(nx) * 0.14))
        if (browDist < 0.18) {
          const browPush = Math.cos((browDist / 0.18) * Math.PI * 0.5) * 0.085 * frontWeight
          z -= browPush
        }

        // Deeply hollowed dark orbital eye sockets (left & right)
        const eyeDistL = Math.hypot(nx + 0.34, ny - 0.03)
        const eyeDistR = Math.hypot(nx - 0.34, ny - 0.03)
        const eyeDist = Math.min(eyeDistL, eyeDistR)
        if (eyeDist < 0.25) {
          const socketDepth = Math.cos((eyeDist / 0.25) * Math.PI * 0.5) * 0.12 * frontWeight
          z += socketDepth
        }

        // Sharp angular zygomatic cheekbones flaring beneath eyes
        const cheekDistL = Math.hypot(nx + 0.56, ny + 0.16)
        const cheekDistR = Math.hypot(nx - 0.56, ny + 0.16)
        const cheekDist = Math.min(cheekDistL, cheekDistR)
        if (cheekDist < 0.26) {
          const cheekFlare = Math.cos((cheekDist / 0.26) * Math.PI * 0.5) * 0.075 * frontWeight
          x += Math.sign(nx) * cheekFlare
          z -= cheekFlare * 0.55
        }

        // Hollowed triangular nasal bridge cavity
        const noseDist = Math.hypot(nx * 1.4, ny + 0.22)
        if (noseDist < 0.16) {
          const noseDepth = Math.cos((noseDist / 0.16) * Math.PI * 0.5) * 0.095 * frontWeight
          z += noseDepth
        }

        // Sunken hollows at temples for gaunt royal lich silhouette
        const templeDist = Math.hypot(Math.abs(nx) - 0.72, ny - 0.1)
        if (templeDist < 0.26) {
          const hollow = Math.cos((templeDist / 0.26) * Math.PI * 0.5) * 0.055
          x -= Math.sign(nx) * hollow
        }

        // Protruding upper maxilla teeth ridge along lower front rim
        if (ny < -0.34 && Math.abs(nx) < 0.42) {
          const toothWave = Math.sin(nx * 28) * 0.014
          z -= 0.035 * frontWeight + toothWave
        }
      }

      sp.setXYZ(i, x, y, z)
    }
    bossSkullGeom.computeVertexNormals()
  }

  // G12. Sculpted Articulated Spectral Mandible Jawbone (Ghost King, ~180 tris)
  const jawShape = new THREE.Shape()
  jawShape.moveTo(-0.23, 0.12)
  jawShape.lineTo(-0.19, -0.14)
  jawShape.quadraticCurveTo(0.0, -0.24, 0.19, -0.14)
  jawShape.lineTo(0.23, 0.12)
  jawShape.lineTo(0.15, 0.06)
  jawShape.lineTo(0.1, -0.04)
  jawShape.lineTo(0.04, 0.04)
  jawShape.lineTo(0.0, -0.04)
  jawShape.lineTo(-0.04, 0.04)
  jawShape.lineTo(-0.1, -0.04)
  jawShape.lineTo(-0.15, 0.06)
  jawShape.closePath()
  const bossJawGeom = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  })
  bossJawGeom.center()

  // G12B. Flowing Swept Royal Sovereign Cape Train (billows dramatically behind Ghost King toward +Z!)
  const bossCapeGeom = new THREE.PlaneGeometry(1.56, 1.85, 14, 12)
  {
    const cp = bossCapeGeom.attributes.position
    for (let i = 0; i < cp.count; i++) {
      const lx = cp.getX(i) // -0.78..0.78
      const ly = cp.getY(i) // -0.925..0.925
      const u = lx / 0.78 // -1..1
      const v = (0.925 - ly) / 1.85 // 0 at shoulders -> 1 at flowing bottom hem
      // Narrow at gilded shoulder clasp, flaring wide into regal royal train
      const widthScale = 0.56 + v * 0.72
      const x = lx * widthScale
      // Draped downward from shoulders (Y=0) while sweeping majestically backward (+Z)
      const y = -v * 1.54 + Math.sin(u * Math.PI * 3.5) * 0.08 * v * v
      const foldWave = Math.cos(u * Math.PI * 3.0) * 0.085 * v
      const wrapBack = u * u * 0.18 * (1 - v * 0.45)
      const sweepZ = v * v * 0.86 + foldWave - wrapBack
      cp.setXYZ(i, x, y, sweepZ)
    }
    bossCapeGeom.computeVertexNormals()
  }

  // G12C. Curved Layered Gothic Shoulder Pauldron Armor Shell (Ghost King!)
  const bossPauldronGeom = new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)
  {
    const pp = bossPauldronGeom.attributes.position
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i)
      const y = pp.getY(i)
      const z = pp.getZ(i)
      // Slight outer ridge & flared gothic eave edge
      const rim = y < 0.06 ? 1.18 : 1.0
      pp.setXYZ(i, x * 1.16 * rim, y * 0.92, z * 1.06 * rim)
    }
    bossPauldronGeom.computeVertexNormals()
  }

  // G13. Jagged Multi-Faceted Frost Crystal Cage (Frozen Status, ~240 tris)
  const iceCrystalClusterGeom = createOrganicDisplacedSphere(0.76, 2, 5.2, 8.1, 0.24, 1.25)

  // G14. Riveted Cast-Iron Bell Furnace Helm (Iron Ghost, ~320 tris)
  const ironHelmPts = [
    [0.0, 0.28],
    [0.52, 0.28], // flared iron skirt rim
    [0.46, 0.56],
    [0.42, 0.96],
    [0.44, 1.22], // riveted visor brow
    [0.36, 1.48],
    [0.2, 1.62],
    [0.0, 1.66],
  ].map(([r, y]) => makeVec2(r, y))
  const ironHelmGeom = new THREE.LatheGeometry(ironHelmPts, 18)

  // G15. Sculpted 3D Anatomical-Style Glowing Heart Crystal (Heart Ghost, ~260 tris)
  const heartShape = new THREE.Shape()
  heartShape.moveTo(0, -0.22)
  heartShape.bezierCurveTo(0.24, -0.08, 0.28, 0.16, 0.12, 0.22)
  heartShape.bezierCurveTo(0.04, 0.25, 0.0, 0.17, 0, 0.13)
  heartShape.bezierCurveTo(0.0, 0.17, -0.04, 0.25, -0.12, 0.22)
  heartShape.bezierCurveTo(-0.28, 0.16, -0.24, -0.08, 0, -0.22)
  const heartCoreGeom = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 10,
  })
  heartCoreGeom.center()

  // G16. Sculpted Curved Spectral Galleon Hull (Ghost Ship, ~420 tris, oriented facing -Z!)
  const hullShape = new THREE.Shape()
  hullShape.moveTo(0, -1.55) // sharp bow prow (-Z)
  hullShape.quadraticCurveTo(0.74, -0.95, 0.78, -0.1)
  hullShape.quadraticCurveTo(0.76, 0.85, 0.56, 1.38) // elevated stern castle (+Z)
  hullShape.lineTo(-0.56, 1.38)
  hullShape.quadraticCurveTo(-0.76, 0.85, -0.78, -0.1)
  hullShape.quadraticCurveTo(-0.74, -0.95, 0, -1.55)
  const shipHullGeom = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 2,
    curveSegments: 10,
  })
  shipHullGeom.rotateX(Math.PI / 2)
  // Taper the lower keel inward cleanly for a true boat hull silhouette!
  {
    const hp = shipHullGeom.attributes.position
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i)
      const y = hp.getY(i)
      const z = hp.getZ(i)
      // After rotateX(+PI/2), y is in [-0.74..0.12]; lower y = keel
      const keelFactor = y < -0.25 ? 0.58 + ((y + 0.74) / 0.49) * 0.42 : 1.0
      const sheerLift = Math.pow(Math.abs(z) / 1.55, 2) * 0.22
      hp.setXYZ(i, x * keelFactor, y + 0.78 + sheerLift, z)
    }
    shipHullGeom.computeVertexNormals()
  }

  // G17. Billowing Curved Spectral Galleon Sail (~192 tris, bellies forward toward -Z!)
  const shipSailGeom = new THREE.PlaneGeometry(1.55, 1.45, 10, 8)
  {
    const sp = shipSailGeom.attributes.position
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i)
      const y = sp.getY(i)
      const u = x / 0.775 // -1..1
      const v = y / 0.725 // -1..1
      const belly = -Math.cos(u * Math.PI * 0.48) * Math.cos(v * Math.PI * 0.46) * 0.42
      // Slight tattered notch wave along bottom hem
      const tatter = v < -0.75 ? Math.sin(u * 9) * 0.08 : 0
      sp.setXYZ(i, x * (1 - v * 0.1), y + tatter, belly)
    }
    shipSailGeom.computeVertexNormals()
  }

  // =========================================================================
  // AUTHENTIC SECOND-EMPIRE / QUEEN ANNE VICTORIAN MANSION ARCHITECTURAL MESHES
  // =========================================================================

  // V1. Concave-Sloped Rectangular Second-Empire Mansard Roof (4.56 x 3.76 base -> 2.76 x 2.04 deck, H=1.38)
  const mansardRoofGeom = (() => {
    const segsY = 6
    const h = 1.38
    const baseHX = 2.28
    const baseHZ = 1.88
    const topHX = 1.38
    const topHZ = 1.02
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []

    // Helper to evaluate concave Victorian mansard cross-section half-extents at u in [0..1]
    const evalExtents = (u: number) => {
      // Concave bell-curve flare near the eaves (classic Second-Empire Mansard silhouette!)
      const curve = Math.pow(u, 0.78)
      return {
        hx: baseHX + (topHX - baseHX) * curve,
        hz: baseHZ + (topHZ - baseHZ) * curve,
        y: u * h,
      }
    }

    const sides: [number, number, number, number][] = [
      [-1, 1, 1, 1], // Front (+Z)
      [1, 1, 1, -1], // Right (+X)
      [1, -1, -1, -1], // Back (-Z)
      [-1, -1, -1, 1], // Left (-X)
    ]

    for (const [sx0, sz0, sx1, sz1] of sides) {
      const baseVertex = positions.length / 3
      for (let iy = 0; iy <= segsY; iy++) {
        const u = iy / segsY
        const { hx, hz, y } = evalExtents(u)
        positions.push(sx0 * hx, y, sz0 * hz)
        uvs.push(0, u * 1.4)
        positions.push(sx1 * hx, y, sz1 * hz)
        uvs.push(1.8, u * 1.4)
      }
      for (let iy = 0; iy < segsY; iy++) {
        const a = baseVertex + iy * 2
        const b = a + 1
        const c = a + 2
        const d = a + 3
        indices.push(a, b, c, b, d, c)
      }
    }

    // Flat top deck cap inside the Widow's Walk balustrade
    const topStart = positions.length / 3
    positions.push(-topHX, h, topHZ, topHX, h, topHZ, topHX, h, -topHZ, -topHX, h, -topHZ)
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
    indices.push(topStart, topStart + 1, topStart + 2, topStart, topStart + 2, topStart + 3)

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })()

  // V2. Concave Flared Octagonal Queen Anne Witch's-Cap Turret Spire (LatheGeometry, 8 facets)
  const spirePts = [
    [1.06, 0.0], // flared eave bell overhang
    [0.88, 0.16],
    [0.64, 0.48],
    [0.44, 0.92],
    [0.26, 1.42],
    [0.12, 1.88],
    [0.03, 2.22],
    [0.0, 2.34],
  ].map(([r, y]) => makeVec2(r, y))
  const victorianSpireGeom = new THREE.LatheGeometry(spirePts, 8)

  // V3. Sculpted Pointed Gothic Window Hood Moulding (ExtrudeGeometry, sits cleanly around window top)
  const hoodShape = new THREE.Shape()
  hoodShape.moveTo(-0.34, 0.0)
  hoodShape.lineTo(-0.26, 0.0)
  hoodShape.quadraticCurveTo(-0.22, 0.16, 0.0, 0.25)
  hoodShape.quadraticCurveTo(0.22, 0.16, 0.26, 0.0)
  hoodShape.lineTo(0.34, 0.0)
  hoodShape.quadraticCurveTo(0.28, 0.22, 0.0, 0.34)
  hoodShape.quadraticCurveTo(-0.28, 0.22, -0.34, 0.0)
  hoodShape.closePath()
  const gothicWindowHoodGeom = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  })
  gothicWindowHoodGeom.translate(0, 0, -0.05)

  // V4. Triangular Attic Gable Wall Pediment (Width 1.52, Height 0.88, Depth 1.12)
  const gableShape = new THREE.Shape()
  gableShape.moveTo(-0.76, 0.0)
  gableShape.lineTo(0.76, 0.0)
  gableShape.lineTo(0.0, 0.88)
  gableShape.closePath()
  const gablePedimentGeom = new THREE.ExtrudeGeometry(gableShape, {
    depth: 1.12,
    bevelEnabled: false,
  })
  gablePedimentGeom.translate(0, 0, -0.56)

  // V5. Twisting Gnarled Creeping Ivy Vine climbing the haunted stone & clapboard wall
  const ivyCurve = new THREE.CatmullRomCurve3([
    makeVec3(0.0, 0.02, 0.04),
    makeVec3(0.18, 0.65, 0.05),
    makeVec3(-0.14, 1.38, 0.04),
    makeVec3(0.16, 2.18, 0.05),
    makeVec3(-0.08, 2.95, 0.04),
    makeVec3(0.12, 3.68, 0.03),
  ])
  const ivyVineGeom = new THREE.TubeGeometry(ivyCurve, 26, 0.034, 6, false)

  // V6. Scalloped Classical Stone Fountain Bowl (fluted outer ribs + rolled rim)
  const bowlPts = [
    [0.0, 0.0],
    [0.18, 0.0],
    [0.24, 0.06],
    [0.44, 0.14],
    [0.58, 0.24],
    [0.64, 0.29], // rolled coping lip
    [0.59, 0.32],
    [0.52, 0.26],
    [0.34, 0.17],
    [0.0, 0.15],
  ].map(([r, y]) => makeVec2(r, y))
  const fountainBowlGeom = new THREE.LatheGeometry(bowlPts, 24)
  {
    const bp = fountainBowlGeom.attributes.position
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i)
      const y = bp.getY(i)
      const z = bp.getZ(i)
      const r = Math.hypot(x, z)
      if (r > 0.28) {
        const ang = Math.atan2(z, x)
        const scallop = 1 + Math.sin(ang * 12) * 0.045
        bp.setXYZ(i, x * scallop, y, z * scallop)
      }
    }
    fountainBowlGeom.computeVertexNormals()
  }

  // V7. Fluted Turned Classical Stone Fountain Pedestal Column
  const pedPts = [
    [0.38, 0.0],
    [0.34, 0.09],
    [0.25, 0.16],
    [0.2, 0.36],
    [0.24, 0.56],
    [0.17, 0.78],
    [0.26, 0.92],
    [0.22, 0.98],
  ].map(([r, y]) => makeVec2(r, y))
  const fountainPedestalGeom = new THREE.LatheGeometry(pedPts, 18)

  // V8. Authentic Victorian C-Scroll Wrought-Iron Coach Suspension Spring
  const springCurve = new THREE.CatmullRomCurve3([
    makeVec3(0, 0.0, 0.0),
    makeVec3(0, 0.18, 0.28),
    makeVec3(0, 0.46, 0.34),
    makeVec3(0, 0.64, 0.18),
    makeVec3(0, 0.56, 0.02),
  ])
  const coachSpringGeom = new THREE.TubeGeometry(springCurve, 18, 0.036, 7, false)

  // V9. Arched Victorian Timber/Stone Footbridge Under-Arch Rib (Span 2.6, Height 0.52)
  const ribShape = new THREE.Shape()
  ribShape.moveTo(-1.32, 0.0)
  ribShape.lineTo(-1.32, 0.34)
  ribShape.quadraticCurveTo(0.0, 0.56, 1.32, 0.34)
  ribShape.lineTo(1.32, 0.0)
  ribShape.lineTo(1.04, 0.0)
  ribShape.quadraticCurveTo(0.0, 0.38, -1.04, 0.0)
  ribShape.closePath()
  const bridgeArchRibGeom = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 12,
  })
  bridgeArchRibGeom.translate(0, 0, -0.07)

  // V10. Sculpted Gothic Crypt Gable Pediment (Width 1.72, Height 0.72, Depth 1.66)
  const cryptPedShape = new THREE.Shape()
  cryptPedShape.moveTo(-0.86, 0.0)
  cryptPedShape.lineTo(0.86, 0.0)
  cryptPedShape.lineTo(0.0, 0.72)
  cryptPedShape.closePath()
  const cryptPedimentGeom = new THREE.ExtrudeGeometry(cryptPedShape, {
    depth: 1.64,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  cryptPedimentGeom.translate(0, 0, -0.82)

  // V11. Volumetric Crossed Feathery Spanish Moss Drape Geometry (3 billowing curtains)
  const spanishMossGeom = (() => {
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const planes = 3
    const segsY = 6
    const segsX = 2
    const width = 0.68
    const height = 1.18

    for (let p = 0; p < planes; p++) {
      const ang = (p / planes) * Math.PI + p * 0.14
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const baseV = positions.length / 3
      for (let iy = 0; iy <= segsY; iy++) {
        const v = iy / segsY // 0 = top anchor, 1 = bottom wispy tip
        const y = -v * height
        // Slight organic billowing drape wave
        const billow = Math.sin(v * Math.PI * 1.6 + p * 1.4) * 0.065 * v
        const taper = 1.0 - v * 0.18
        for (let ix = 0; ix <= segsX; ix++) {
          const u = ix / segsX // 0..1
          const lx = (u - 0.5) * width * taper
          const lz = Math.sin(u * Math.PI) * 0.06 + billow
          const wx = lx * ca - lz * sa
          const wz = lx * sa + lz * ca
          positions.push(wx, y, wz)
          uvs.push(u, 1 - v)
        }
      }
      for (let iy = 0; iy < segsY; iy++) {
        for (let ix = 0; ix < segsX; ix++) {
          const row0 = baseV + iy * (segsX + 1) + ix
          const row1 = row0 + (segsX + 1)
          indices.push(row0, row1, row0 + 1, row0 + 1, row1, row1 + 1)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })()

  // V11B. Hollow Thick-Walled Ashlar Stone Wishing Well Cylinder (real recessed water shaft, zero solid top!)
  // Ordered cleanly bottom-to-top on outer wall, across top lip, and down inner shaft for valid outward normals!
  const wellWallPts = [
    [1.04, 0.0], // outer flared stone base
    [1.0, 0.16],
    [0.94, 0.5],
    [0.92, 0.84],
    [1.02, 0.88], // molded outer coping lip overhang
    [1.02, 0.96],
    [0.72, 0.96], // flat stone rim top
    [0.7, 0.86], // inner dark shaft descends deeply!
    [0.68, 0.34],
  ].map(([r, y]) => makeVec2(r, y))
  const wellWallGeom = new THREE.LatheGeometry(wellWallPts, 20)

  // V11C. Solid Timber-Framed Triangular Gable End Wall for Wishing Well Roof (closes roof cleanly, zero gaps!)
  const wellGableShape = new THREE.Shape()
  wellGableShape.moveTo(-0.94, 0.0)
  wellGableShape.lineTo(0.94, 0.0)
  wellGableShape.lineTo(0.0, 0.72)
  wellGableShape.closePath()
  const wellGableGeom = new THREE.ExtrudeGeometry(wellGableShape, {
    depth: 0.1,
    bevelEnabled: false,
  })
  wellGableGeom.translate(0, 0, -0.05)

  // Helper to build a smoothly tapered curved TubeGeometry branch so oak/willow limbs look genuinely organic!
  const makeTaperedBranch = (
    pts: THREE.Vector3[],
    startRadius: number,
    endRadius: number,
    tubularSegs = 14,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts)
    const geom = new THREE.TubeGeometry(curve, tubularSegs, startRadius, 8, false)
    const pos = geom.attributes.position
    const radialCount = 9 // radialSegments + 1
    for (let s = 0; s <= tubularSegs; s++) {
      const u = s / tubularSegs
      const spine = curve.getPoint(u)
      const taper = 1 + (endRadius / startRadius - 1) * u
      for (let r = 0; r < radialCount; r++) {
        const idx = s * radialCount + r
        if (idx >= pos.count) continue
        const vx = pos.getX(idx)
        const vy = pos.getY(idx)
        const vz = pos.getZ(idx)
        pos.setXYZ(
          idx,
          spine.x + (vx - spine.x) * taper,
          spine.y + (vy - spine.y) * taper,
          spine.z + (vz - spine.z) * taper,
        )
      }
    }
    geom.computeVertexNormals()
    return geom
  }

  // V12. Sculpted Sweeping Gnarled Tree Boughs (Left, Right, Rear + Crooked Secondary Twig + Willow Frond!)
  const treeBranchLGeom = makeTaperedBranch(
    [
      makeVec3(0.0, 0.0, 0.0),
      makeVec3(-0.36, 0.34, 0.14),
      makeVec3(-0.84, 0.64, 0.22),
      makeVec3(-1.26, 0.92, 0.08),
    ],
    0.15,
    0.042,
  )
  const treeBranchRGeom = makeTaperedBranch(
    [
      makeVec3(0.0, 0.0, 0.0),
      makeVec3(0.4, 0.28, -0.1),
      makeVec3(0.88, 0.54, 0.14),
      makeVec3(1.28, 0.78, 0.26),
    ],
    0.155,
    0.044,
  )
  const treeBranchBackGeom = makeTaperedBranch(
    [
      makeVec3(0.0, 0.0, 0.0),
      makeVec3(0.14, 0.42, -0.34),
      makeVec3(-0.1, 0.88, -0.78),
      makeVec3(-0.24, 1.24, -1.08),
    ],
    0.135,
    0.036,
  )
  const treeBranchTwigGeom = makeTaperedBranch(
    [
      makeVec3(0.0, 0.0, 0.0),
      makeVec3(0.22, 0.2, 0.16),
      makeVec3(0.54, 0.32, 0.38),
      makeVec3(0.76, 0.56, 0.44),
    ],
    0.075,
    0.018,
    10,
  )
  cachedAssets = {
    woodTex,
    woodBump,
    stoneTex,
    stoneBump,
    metalTex,
    barkTex,
    barkBump,
    leafClusterTex,
    pineNeedleTex,
    slateRoofTex,
    slateRoofBump,
    brassTex,
    wroughtIronTex,
    plasterTrimTex,
    velvetTex,
    pumpkinTex,
    pumpkinBump,
    porcelainTex,
    foliageBladeTex,
    boneTex,
    mossStoneTex,
    leatherCoachTex,
    clockFaceTex,
    fireRuneTex,
    iceRuneTex,
    zapRuneTex,
    sunRuneTex,
    sunAuraTex,
    ghostClothTex,
    bossMantleTex,
    shipSailTex,
    ironFurnaceTex,
    impactBurstTex,
    acidPoolTex,
    spanishMossTex,
    cobbleCornerMedallionTex,
    stormGrateTex,
    cannonBarrelGeom,
    cauldronGeom,
    churchBellGeom,
    insulatorGeom,
    helixCoilGeom,
    cupolaRoofGeom,
    carriageCheekGeom,
    ghostSheetGeom,
    fastWispGeom,
    sneakyCloakGeom,
    bossMantleGeom,
    knightHornLGeom,
    knightHornRGeom,
    pumpkinGeom,
    pumpkinStemGeom,
    urnGeom,
    victorianLanternGeom,
    flameGeom,
    batWingGeom,
    ravenBodyGeom,
    catBodyGeom,
    catTailGeom,
    rockerRunnerGeom,
    mushroomGeom,
    grassClumpGeom,
    flowerBloomGeom,
    foliageClusterGeom,
    boulderGeom,
    treeTrunkGeom,
    pineCrownGeom,
    benchSideGeom,
    carriageCabinGeom,
    gothicArchGeom,
    oakBucketGeom,
    archGraveGeom,
    celticCrossGeom,
    lilyPadGeom,
    mothGeom,
    witchHatGeom,
    ghostTailCurveGeom,
    ghostTopHatGeom,
    lanternCrookGeom,
    knightArmorCuirassGeom,
    shackleChainGeom,
    porcelainMaskGeom,
    shawlRibbonGeom,
    twinTetherGeom,
    bossCollarGeom,
    bossScepterGeom,
    bossCrownGeom,
    bossSkullGeom,
    bossJawGeom,
    bossCapeGeom,
    bossPauldronGeom,
    iceCrystalClusterGeom,
    ironHelmGeom,
    heartCoreGeom,
    shipHullGeom,
    shipSailGeom,
    mansardRoofGeom,
    victorianSpireGeom,
    gothicWindowHoodGeom,
    gablePedimentGeom,
    ivyVineGeom,
    fountainBowlGeom,
    fountainPedestalGeom,
    coachSpringGeom,
    bridgeArchRibGeom,
    cryptPedimentGeom,
    spanishMossGeom,
    wellWallGeom,
    wellGableGeom,
    treeBranchLGeom,
    treeBranchRGeom,
    treeBranchBackGeom,
    treeBranchTwigGeom,
  }
  return cachedAssets
}
