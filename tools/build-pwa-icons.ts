/**
 * Rasterize the canonical `public/experiments/<slug>/icon.svg` artwork into the PNGs the static
 * manifests and Astro pages install from, and verify the manifest/page wiring in `--check` mode.
 * Rasterizer output can drift by a level across libvips builds, so PNGs are compared with a tight
 * per-pixel tolerance while the manifest, icon sizes and page links are checked exactly.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

interface Game {
  slug: string
  /** Manifest/theme background; also the opaque canvas behind every icon. */
  theme: string
  name: string
  shortName: string
}

interface Target {
  file: string
  size: number
  /** Fraction of the canvas the artwork occupies, centered. Maskable corners stay inside the 80% circle. */
  scale: number
}

const GAMES: Game[] = [
  { slug: 'moonbell-manor', theme: '#0f0c1d', name: 'Moonbell Manor', shortName: 'Moonbell' },
  {
    slug: 'spirit-siege',
    theme: '#0d0912',
    name: 'Spirit Siege',
    shortName: 'Spirit Siege',
  },
  {
    slug: 'spectral-sort',
    theme: '#0c0812',
    name: 'Spectral Sort',
    shortName: 'Spectral Sort',
  },
]

const TARGETS: Target[] = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.56 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
]

const ROOT = new URL('../public/experiments/', import.meta.url)
/** Render the vector well above every output size before downsampling, so rasterization stays crisp. */
const SVG_DENSITY = 384

async function render(
  src: Buffer,
  isRaster: boolean,
  theme: string,
  target: Target,
): Promise<Buffer> {
  const scale = isRaster ? 1 : target.scale
  const inner = Math.round(target.size * scale)
  const emblem = await sharp(src, isRaster ? undefined : { density: SVG_DENSITY })
    .resize(inner, inner, { fit: 'cover', background: theme, kernel: 'lanczos3' })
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

/**
 * Cross-platform libvips builds can rasterize gradients and antialiasing a level or two apart,
 * so committed icons are compared with a tight per-pixel tolerance rather than byte equality.
 * Anything more than a few levels off, or affecting a visible part of the image, is stale.
 */
const MAX_MEAN_ABS_DIFF = 3
const MAX_LOUD_CHANNEL_DIFF = 8
const MAX_LOUD_FRACTION = 0.02

async function matches(path: URL, expected: Buffer, target: Target): Promise<boolean> {
  if (!existsSync(path)) {
    return false
  }
  const bytes = await readFile(path)
  const metadata = await sharp(bytes).metadata()
  if (metadata.width !== target.size || metadata.height !== target.size) {
    return false
  }
  if (metadata.channels !== 3 || metadata.hasAlpha) {
    return false
  }
  const actual = await sharp(bytes).raw().toBuffer({ resolveWithObject: true })
  const rendered = await sharp(expected).raw().toBuffer({ resolveWithObject: true })
  if (actual.data.equals(rendered.data)) {
    return true
  }
  let sum = 0
  let loud = 0
  for (let i = 0; i < actual.data.length; i++) {
    const diff = Math.abs((actual.data[i] ?? 0) - (rendered.data[i] ?? 0))
    sum += diff
    if (diff > MAX_LOUD_CHANNEL_DIFF) {
      loud++
    }
  }
  return (
    sum / actual.data.length <= MAX_MEAN_ABS_DIFF && loud / actual.data.length <= MAX_LOUD_FRACTION
  )
}

interface ManifestIcon {
  src: string
  sizes: string
  type: string
  purpose: string
}

interface Manifest {
  id: string
  name: string
  short_name: string
  start_url: string
  scope: string
  display: string
  theme_color: string
  background_color: string
  icons: ManifestIcon[]
}

/** Cross-check the static manifest and Astro page so install metadata cannot drift silently. */
async function wiringProblems(game: Game): Promise<string[]> {
  const problems: string[] = []
  const dir = new URL(`${game.slug}/`, ROOT)
  const manifestUrl = new URL('manifest.webmanifest', dir)
  if (!existsSync(manifestUrl)) {
    return [`${game.slug}: missing manifest.webmanifest`]
  }
  const manifest = JSON.parse(await readFile(manifestUrl, 'utf8')) as Manifest
  const expected: Record<string, string> = {
    id: `/experiments/${game.slug}/`,
    name: game.name,
    short_name: game.shortName,
    start_url: './',
    scope: './',
    display: 'standalone',
    theme_color: game.theme,
    background_color: game.theme,
  }
  for (const [field, value] of Object.entries(expected)) {
    if (manifest[field as keyof Manifest] !== value) {
      problems.push(`${game.slug}: manifest.${field} is not ${value}`)
    }
  }
  for (const target of TARGETS.filter((candidate) => !candidate.file.includes('apple-touch'))) {
    const icon = manifest.icons.find((candidate) => candidate.src === target.file)
    const purpose = target.file.includes('maskable') ? 'maskable' : 'any'
    if (!icon) {
      problems.push(`${game.slug}: manifest has no ${target.file}`)
      continue
    }
    if (icon.sizes !== `${target.size}x${target.size}` || icon.type !== 'image/png') {
      problems.push(`${game.slug}: manifest declares the wrong size/type for ${target.file}`)
    }
    if (!icon.purpose.split(' ').includes(purpose)) {
      problems.push(`${game.slug}: manifest purpose for ${target.file} is not ${purpose}`)
    }
  }

  const page = await readFile(
    new URL(`../src/pages/experiments/${game.slug}/index.astro`, import.meta.url),
    'utf8',
  )
  const isRaster = existsSync(new URL('icon.png', dir))
  const expectedIcon = isRaster
    ? `/experiments/${game.slug}/icon-192.png`
    : `/experiments/${game.slug}/icon.svg`
  for (const needle of [
    `href="/experiments/${game.slug}/manifest.webmanifest"`,
    `icon="${expectedIcon}"`,
    `appleIcon="/experiments/${game.slug}/apple-touch-icon.png"`,
    'staticFavicon',
    `content="${game.theme}"`,
    'apple-mobile-web-app-capable',
  ]) {
    if (!page.includes(needle)) {
      problems.push(`${game.slug}: page is missing ${needle}`)
    }
  }
  if (page.includes('<link rel="icon"')) {
    problems.push(`${game.slug}: page duplicates the layout favicon link`)
  }
  return problems
}

const check = process.argv.includes('--check')
const stale: string[] = []
for (const game of GAMES) {
  const dir = new URL(`${game.slug}/`, ROOT)
  const rasterUrl = new URL('icon.png', dir)
  const isRaster = existsSync(rasterUrl)
  const src = await readFile(isRaster ? rasterUrl : new URL('icon.svg', dir))
  for (const target of TARGETS) {
    const path = new URL(target.file, dir)
    const expected = await render(src, isRaster, game.theme, target)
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
  const wiring: string[] = []
  for (const game of GAMES) {
    wiring.push(...(await wiringProblems(game)))
  }
  if (stale.length > 0 || wiring.length > 0) {
    const details = [...stale.map((file) => `stale ${file}`), ...wiring].join('; ')
    throw new Error(`PWA assets are out of date: ${details}. Run bun tools/build-pwa-icons.ts.`)
  }
  console.log(`PWA icons current: ${GAMES.length * TARGETS.length} images; wiring checked`)
} else {
  console.log(`Wrote ${GAMES.length * TARGETS.length} PWA icons`)
}
