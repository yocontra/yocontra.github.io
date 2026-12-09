/**
 * Rasterize the canonical `public/experiments/<slug>/icon.svg` artwork into the PNGs the static
 * manifests and Astro pages install from. Sharp renders deterministically, so `--check` can fail
 * CI when the committed PNGs drift from the SVG or the settings below.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

interface Game {
  slug: string
  /** Manifest/theme background; also the opaque canvas behind every icon. */
  theme: string
}

interface Target {
  file: string
  size: number
  /** Fraction of the canvas the artwork occupies, centered. Maskable icons stay inside the safe zone. */
  scale: number
}

const GAMES: Game[] = [
  { slug: 'ghostlight-inn', theme: '#0f0c1d' },
  { slug: 'sanctuary-defense', theme: '#0d0912' },
]

const TARGETS: Target[] = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.7 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
]

const ROOT = new URL('../public/experiments/', import.meta.url)
/** Render the vector well above every output size before downsampling, so rasterization stays crisp. */
const SVG_DENSITY = 384

async function render(svg: Buffer, theme: string, target: Target): Promise<Buffer> {
  const inner = Math.round(target.size * target.scale)
  const emblem = await sharp(svg, { density: SVG_DENSITY })
    .resize(inner, inner, { fit: 'contain', background: theme, kernel: 'lanczos3' })
    .png()
    .toBuffer()
  const offset = Math.floor((target.size - inner) / 2)
  return sharp({
    create: { width: target.size, height: target.size, channels: 4, background: theme },
  })
    .composite([{ input: emblem, left: offset, top: offset }])
    .flatten({ background: theme })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer()
}

async function matches(path: URL, expected: Buffer, target: Target): Promise<boolean> {
  if (!existsSync(path)) {
    return false
  }
  const actual = await sharp(await readFile(path))
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (actual.info.width !== target.size || actual.info.height !== target.size) {
    return false
  }
  const rendered = await sharp(expected).raw().toBuffer({ resolveWithObject: true })
  return actual.data.equals(rendered.data)
}

const check = process.argv.includes('--check')
const stale: string[] = []
for (const game of GAMES) {
  const dir = new URL(`${game.slug}/`, ROOT)
  const svg = await readFile(new URL('icon.svg', dir))
  for (const target of TARGETS) {
    const path = new URL(target.file, dir)
    const expected = await render(svg, game.theme, target)
    if (check) {
      if (!(await matches(path, expected, target))) {
        stale.push(`${game.slug}/${target.file}`)
      }
    } else {
      await writeFile(path, expected)
    }
  }
}

if (check) {
  if (stale.length > 0) {
    throw new Error(`Stale PWA icons: ${stale.join(', ')}. Run bun tools/build-pwa-icons.ts.`)
  }
  console.log(`PWA icons current: ${GAMES.length * TARGETS.length} images`)
} else {
  console.log(`Wrote ${GAMES.length * TARGETS.length} PWA icons`)
}
