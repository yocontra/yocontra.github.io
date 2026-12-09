export type ArchetypeId = 'maya' | 'chloe' | 'hannah' | 'sasha' | 'nora'

export type SpriteExpression =
  | 'warm'
  | 'happy'
  | 'blushing'
  | 'typing'
  | 'side_eye'
  | 'hurt'
  | 'dumped'

type Rgb = readonly [number, number, number]

interface Palette {
  hair: Rgb
  hairDark: Rgb
  skin: Rgb
  skinShade: Rgb
  eye: Rgb
  outfit: Rgb
  outfitAccent: Rgb
  blush: Rgb
  lip: Rgb
  glass?: Rgb
  earring?: Rgb
  hairClip?: Rgb
}

const ARCHETYPE_PALETTES: Record<ArchetypeId, Palette> = {
  maya: {
    hair: [0x6e, 0x45, 0x32],
    hairDark: [0x4a, 0x2c, 0x1e],
    skin: [0xf7, 0xce, 0xb2],
    skinShade: [0xe3, 0xb0, 0x8f],
    eye: [0x3b, 0x25, 0x1e],
    outfit: [0x7a, 0x9e, 0x82],
    outfitAccent: [0xa6, 0xcc, 0xad],
    blush: [0xf2, 0x8d, 0x96],
    lip: [0xd9, 0x6b, 0x78],
    hairClip: [0xf5, 0x76, 0x9c],
  },
  chloe: {
    hair: [0x2a, 0x21, 0x26],
    hairDark: [0x18, 0x12, 0x16],
    skin: [0xf5, 0xd4, 0xbe],
    skinShade: [0xdd, 0xb3, 0x99],
    eye: [0x26, 0x2d, 0x3b],
    outfit: [0x38, 0x3f, 0x54],
    outfitAccent: [0xed, 0xef, 0xf5],
    blush: [0xeb, 0x8b, 0x95],
    lip: [0xc4, 0x51, 0x63],
  },
  hannah: {
    hair: [0xa6, 0x4e, 0x32],
    hairDark: [0x75, 0x32, 0x1d],
    skin: [0xfc, 0xdc, 0xc7],
    skinShade: [0xe6, 0xb9, 0x9e],
    eye: [0x3c, 0x5c, 0x42],
    outfit: [0xeb, 0xdf, 0xcb],
    outfitAccent: [0xcf, 0x98, 0x72],
    blush: [0xf5, 0x90, 0x9a],
    lip: [0xd8, 0x6d, 0x7a],
  },
  sasha: {
    hair: [0x4a, 0x22, 0x42],
    hairDark: [0x2e, 0x13, 0x29],
    skin: [0xd9, 0x9b, 0x76],
    skinShade: [0xb8, 0x7b, 0x58],
    eye: [0x2b, 0x18, 0x1c],
    outfit: [0xd6, 0x4b, 0x72],
    outfitAccent: [0xf7, 0xcb, 0x5e],
    blush: [0xe3, 0x6b, 0x7d],
    lip: [0xbd, 0x3c, 0x5a],
    earring: [0xff, 0xd4, 0x52],
  },
  nora: {
    hair: [0x22, 0x24, 0x33],
    hairDark: [0x12, 0x13, 0x1c],
    skin: [0xf7, 0xd8, 0xc6],
    skinShade: [0xdf, 0xb8, 0xa3],
    eye: [0x24, 0x29, 0x36],
    outfit: [0x46, 0x48, 0x57],
    outfitAccent: [0x7e, 0x84, 0x9c],
    blush: [0xeb, 0x91, 0x9b],
    lip: [0xc7, 0x60, 0x6f],
    glass: [0xb8, 0xd0, 0xf0],
  },
}

const SILHOUETTES: Record<ArchetypeId, readonly string[]> = {
  maya: [
    '....HHHHHHHH....',
    '...HHHHHhHHHH...',
    '..HAhSSSSSShHH..',
    '..HhSSSSSSSShH..',
    '..HSSSSSSSSSSH..',
    '..HhSSSSSSSShH..',
    '...hSSSSSSSSh...',
    '...hhSSSSSShh...',
    '.....ssOOss.....',
    '...OOOoOOoOOO...',
    '..OOOOoOOoOOOO..',
    '..OOOOOOOOOOOO..',
  ],
  chloe: [
    '....HHHHHHHH....',
    '...HHHHHHHHHh...',
    '..HHhSSSSSShHH..',
    '..HHSSSSSSSSHH..',
    '..HhSSSSSSSShH..',
    '...SSSSSSSSSh...',
    '...hSSSSSSSSh...',
    '....SSSSSSSS....',
    '.....ssOOss.....',
    '...OOooooooOO...',
    '..OOOOooooOOOO..',
    '..OOOOOooOOOOO..',
  ],
  hannah: [
    '...HHHHHHHHHH...',
    '..HHHHHHHHHHHH..',
    '..HHhSSSSSShHH..',
    '.HHhSSSSSSSShHH.',
    '.HhSSSSSSSSSShH.',
    '.HHSSSSSSSSSSHH.',
    '.HHhSSSSSSSShHH.',
    '..HhSSSSSSSShH..',
    '...Hsssooosss...',
    '..OOOooOOooOOO..',
    '..OOOoOOOOoOOO..',
    '..OOOOOOOOOOOO..',
  ],
  sasha: [
    '..HHHHHHHHHHHH..',
    '.HHHHHHHHHHHHHH.',
    '.HHHhSSSSSShHHH.',
    '.HHESSSSSSSSEHH.',
    '.HhESSSSSSSSEhH.',
    '.HHHSSSSSSSSHHH.',
    '..HhSSSSSSSShH..',
    '...hSSSSSSSSh...',
    '.....ssOOss.....',
    '..OOOOoOOoOOOO..',
    '..OOOOoOOoOOOO..',
    '..OOOOOOOOOOOO..',
  ],
  nora: [
    '......HHHH......',
    '.....HhHHhH.....',
    '...HHHHHHHHHH...',
    '..HHhSSSSSShHH..',
    '..HhSSSSSSSShH..',
    '..HhSSSSSSSShH..',
    '...SSSSSSSSSS...',
    '....SSSSSSSS....',
    '.....oooooo.....',
    '...OOOooooOOO...',
    '..OOOOOOOOOOOO..',
    '..OOOOOOOOOOOO..',
  ],
}

const HEART: Rgb = [0xff, 0x4f, 0x8b]
const HEART_SOFT: Rgb = [0xff, 0x94, 0xb8]
const SHINE: Rgb = [0xff, 0xff, 0xff]
const TEAR: Rgb = [0x6e, 0xb8, 0xff]
const DOT_ON: Rgb = [0xff, 0xe0, 0x7d]
const DOT_DIM: Rgb = [0x78, 0x6f, 0x8a]
const CRACK_GRAY: Rgb = [0x9a, 0xa0, 0xb8]

function decodePixel(ch: string, pal: Palette): Rgb | null {
  switch (ch) {
    case 'H':
      return pal.hair
    case 'h':
      return pal.hairDark
    case 'S':
      return pal.skin
    case 's':
      return pal.skinShade
    case 'O':
      return pal.outfit
    case 'o':
      return pal.outfitAccent
    case 'E':
      return pal.earring ?? pal.hair
    case 'A':
      return pal.hairClip ?? pal.outfitAccent
    default:
      return null
  }
}

function setPixel(grid: (Rgb | null)[][], x: number, y: number, color: Rgb | null): void {
  const row = grid[y]
  if (row && x >= 0 && x < row.length) {
    row[x] = color
  }
}

function applyEyesAndGlasses(
  grid: (Rgb | null)[][],
  pal: Palette,
  expression: SpriteExpression,
  blink: boolean,
): void {
  if (blink || expression === 'happy') {
    setPixel(grid, 5, 4, pal.eye)
    setPixel(grid, 6, 4, pal.eye)
    setPixel(grid, 9, 4, pal.eye)
    setPixel(grid, 10, 4, pal.eye)
  } else if (expression === 'side_eye') {
    setPixel(grid, 5, 3, pal.hairDark)
    setPixel(grid, 5, 4, SHINE)
    setPixel(grid, 6, 4, pal.eye)
    setPixel(grid, 9, 4, SHINE)
    setPixel(grid, 10, 4, pal.eye)
  } else if (expression === 'dumped' || expression === 'hurt') {
    setPixel(grid, 5, 4, pal.hairDark)
    setPixel(grid, 6, 4, pal.eye)
    setPixel(grid, 9, 4, pal.eye)
    setPixel(grid, 10, 4, pal.hairDark)
  } else {
    setPixel(grid, 5, 4, SHINE)
    setPixel(grid, 6, 4, pal.eye)
    setPixel(grid, 5, 5, pal.eye)
    setPixel(grid, 6, 5, pal.eye)
    setPixel(grid, 9, 4, SHINE)
    setPixel(grid, 10, 4, pal.eye)
    setPixel(grid, 9, 5, pal.eye)
    setPixel(grid, 10, 5, pal.eye)
  }

  if (pal.glass) {
    setPixel(grid, 4, 4, pal.glass)
    setPixel(grid, 4, 5, pal.glass)
    setPixel(grid, 7, 4, pal.glass)
    setPixel(grid, 8, 4, pal.glass)
    setPixel(grid, 11, 4, pal.glass)
    setPixel(grid, 11, 5, pal.glass)
  }
}

function applyMouthAndBlush(
  grid: (Rgb | null)[][],
  pal: Palette,
  expression: SpriteExpression,
): void {
  if (expression === 'blushing' || expression === 'happy' || expression === 'warm') {
    setPixel(grid, 4, 6, pal.blush)
    setPixel(grid, 11, 6, pal.blush)
    if (expression === 'blushing') {
      setPixel(grid, 5, 6, pal.blush)
      setPixel(grid, 10, 6, pal.blush)
    }
  }

  if (expression === 'happy' || expression === 'blushing') {
    setPixel(grid, 6, 6, pal.lip)
    setPixel(grid, 7, 6, pal.lip)
    setPixel(grid, 8, 6, pal.lip)
    setPixel(grid, 9, 6, pal.lip)
  } else if (expression === 'warm' || expression === 'typing') {
    setPixel(grid, 7, 6, pal.lip)
    setPixel(grid, 8, 6, pal.lip)
  } else if (expression === 'side_eye') {
    setPixel(grid, 7, 6, pal.skinShade)
    setPixel(grid, 8, 6, pal.lip)
    setPixel(grid, 9, 6, pal.lip)
  } else {
    setPixel(grid, 7, 7, pal.lip)
    setPixel(grid, 8, 7, pal.lip)
    setPixel(grid, 6, 7, pal.skinShade)
  }
}

function applyParticles(grid: (Rgb | null)[][], expression: SpriteExpression, phase: number): void {
  if (expression === 'blushing' || expression === 'happy') {
    const lift = phase % 2
    setPixel(grid, 1, 2 - lift, HEART)
    setPixel(grid, 2, 2 - lift, HEART)
    setPixel(grid, 1, 3 - lift, HEART_SOFT)
    setPixel(grid, 14, 1 + lift, HEART)
    setPixel(grid, 13, 2 + lift, HEART_SOFT)
    return
  }
  if (expression === 'typing') {
    const active = phase % 3
    setPixel(grid, 12, 1, active === 0 ? DOT_ON : DOT_DIM)
    setPixel(grid, 13, 1, active === 1 ? DOT_ON : DOT_DIM)
    setPixel(grid, 14, 1, active === 2 ? DOT_ON : DOT_DIM)
    return
  }
  if (expression === 'hurt' || expression === 'dumped') {
    const drop = phase % 2
    setPixel(grid, 4, 6 + drop, TEAR)
    setPixel(grid, 11, 6 + ((drop + 1) % 2), TEAR)
    if (expression === 'dumped') {
      setPixel(grid, 1, 2, CRACK_GRAY)
      setPixel(grid, 2, 3, CRACK_GRAY)
      setPixel(grid, 14, 2, CRACK_GRAY)
    }
    return
  }
}

/** Builds a 16x12 RGB pixel grid for an archetype portrait and mood expression. */
export function buildPortraitGrid(
  archetypeId: ArchetypeId,
  expression: SpriteExpression,
  frameIndex = 0,
): (Rgb | null)[][] {
  const pal = ARCHETYPE_PALETTES[archetypeId]
  const base = SILHOUETTES[archetypeId]
  const grid = base.map((row) => [...row].map((ch) => decodePixel(ch, pal)))
  const phase = Math.abs(frameIndex) % 6
  const blink = phase === 5 && expression !== 'dumped' && expression !== 'hurt'

  applyEyesAndGlasses(grid, pal, expression, blink)
  applyMouthAndBlush(grid, pal, expression)
  applyParticles(grid, expression, phase)
  return grid
}

export interface DrawPortraitOptions {
  archetypeId: ArchetypeId
  expression: SpriteExpression
  frameIndex?: number
  pixelSize?: number
}

/** Draws a crisp 16x12 pixel portrait onto an HTML canvas element. */
export function drawPortraitCanvas(canvas: HTMLCanvasElement, options: DrawPortraitOptions): void {
  const { archetypeId, expression, frameIndex = 0, pixelSize = 6 } = options
  const width = 16 * pixelSize
  const height = 12 * pixelSize
  if (canvas.width !== width) {
    canvas.width = width
  }
  if (canvas.height !== height) {
    canvas.height = height
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  ctx.clearRect(0, 0, width, height)
  const grid = buildPortraitGrid(archetypeId, expression, frameIndex)
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]
    if (!row) {
      continue
    }
    for (let x = 0; x < row.length; x++) {
      const color = row[x]
      if (!color) {
        continue
      }
      ctx.fillStyle = `rgb(${color[0]} ${color[1]} ${color[2]})`
      ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize)
    }
  }
}
