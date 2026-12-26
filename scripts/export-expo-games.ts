import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

type PreferredOrientation = 'landscape' | 'portrait' | 'any'

interface GameSpec {
  readonly id: 'moonbell-manor' | 'spirit-siege' | 'spectral-sort' | 'out-west'
  readonly title: string
  readonly orientation: PreferredOrientation
  readonly htmlPages: readonly string[]
}

interface GameManifestEntry {
  readonly id: string
  readonly title: string
  readonly entryPath: string
  readonly orientation: PreferredOrientation
  readonly fileCount: number
  readonly totalBytes: number
}

interface CopyStats {
  fileCount: number
  totalBytes: number
}

const DIST_DIR = 'dist'
const OUT_DIR = 'dist-expo'
const ASTRO_DIR = join(DIST_DIR, '_astro')

const GAMES: readonly GameSpec[] = [
  {
    id: 'moonbell-manor',
    title: 'Moonbell Manor',
    orientation: 'landscape',
    htmlPages: ['experiments/moonbell-manor/index.html'],
  },
  {
    id: 'spirit-siege',
    title: 'Spirit Siege',
    orientation: 'landscape',
    htmlPages: ['experiments/spirit-siege/index.html'],
  },
  {
    id: 'spectral-sort',
    title: 'Spectral Sort',
    orientation: 'any',
    htmlPages: ['experiments/spectral-sort/index.html'],
  },
  {
    id: 'out-west',
    title: 'Out West',
    orientation: 'any',
    htmlPages: ['experiments/out-west/index.html', 'experiments/out-west/frontier/index.html'],
  },
]

const HTML_ASTRO_RE = /\/_astro\/(?<file>[^"'`\s()<>?#]+)/gu
const ASSET_IMPORT_RE = /(?:\/_astro\/|\.\/)(?<file>[^"'`\s()<>?#]+)/gu

function collectMatches(text: string, pattern: RegExp): string[] {
  const found: string[] = []
  pattern.lastIndex = 0
  let match = pattern.exec(text)
  while (match !== null) {
    const candidate = match.groups?.file
    if (candidate) {
      found.push(candidate)
    }
    match = pattern.exec(text)
  }
  return found
}

async function copyTrackedFile(
  src: string,
  dst: string,
  stats: CopyStats,
  seenDst: Set<string>,
): Promise<void> {
  if (seenDst.has(dst)) {
    return
  }
  await mkdir(dirname(dst), { recursive: true })
  await copyFile(src, dst)
  const info = await stat(dst)
  seenDst.add(dst)
  stats.fileCount += 1
  stats.totalBytes += info.size
}

async function copyStaticDir(
  srcDir: string,
  dstDir: string,
  stats: CopyStats,
  seenDst: Set<string>,
): Promise<void> {
  const entries = await readdir(srcDir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name === 'og') {
      continue
    }
    const srcPath = join(srcDir, entry.name)
    const dstPath = join(dstDir, entry.name)
    if (entry.isDirectory()) {
      await copyStaticDir(srcPath, dstPath, stats, seenDst)
    } else if (entry.isFile()) {
      await copyTrackedFile(srcPath, dstPath, stats, seenDst)
    }
  }
}

async function isAstroFile(rel: string): Promise<boolean> {
  const fullPath = join(ASTRO_DIR, rel)
  if (!existsSync(fullPath)) {
    return false
  }
  return (await stat(fullPath)).isFile()
}

async function enqueueRefs(
  candidates: readonly string[],
  queued: Set<string>,
  queue: string[],
): Promise<void> {
  for (const rel of candidates) {
    if (queued.has(rel) || !(await isAstroFile(rel))) {
      continue
    }
    queued.add(rel)
    queue.push(rel)
  }
}

async function exportGame(game: GameSpec): Promise<GameManifestEntry> {
  const gameOutDir = join(OUT_DIR, game.id)
  const stats: CopyStats = { fileCount: 0, totalBytes: 0 }
  const seenDst = new Set<string>()
  const queued = new Set<string>()
  const queue: string[] = []

  for (const relPage of game.htmlPages) {
    const srcPage = join(DIST_DIR, relPage)
    if (!existsSync(srcPage)) {
      throw new Error(`Missing built page: ${srcPage}`)
    }
    await copyTrackedFile(srcPage, join(gameOutDir, relPage), stats, seenDst)
    const html = await readFile(srcPage, 'utf8')
    await enqueueRefs(collectMatches(html, HTML_ASTRO_RE), queued, queue)
  }

  const staticRoot = join(DIST_DIR, 'experiments', game.id)
  if (existsSync(staticRoot)) {
    await copyStaticDir(staticRoot, join(gameOutDir, 'experiments', game.id), stats, seenDst)
  }

  while (queue.length > 0) {
    const rel = queue.shift()
    if (!rel) {
      continue
    }
    const srcAsset = join(ASTRO_DIR, rel)
    await copyTrackedFile(srcAsset, join(gameOutDir, '_astro', rel), stats, seenDst)
    if (rel.endsWith('.js') || rel.endsWith('.mjs') || rel.endsWith('.css')) {
      const content = await readFile(srcAsset, 'utf8')
      await enqueueRefs(collectMatches(content, ASSET_IMPORT_RE), queued, queue)
    }
  }

  return {
    id: game.id,
    title: game.title,
    entryPath: game.htmlPages[0] ?? `experiments/${game.id}/index.html`,
    orientation: game.orientation,
    fileCount: stats.fileCount,
    totalBytes: stats.totalBytes,
  }
}

async function main(): Promise<void> {
  const skipBuild = process.argv.includes('--skip-build')
  if (!(skipBuild && existsSync(DIST_DIR))) {
    const build = Bun.spawnSync({
      cmd: ['bun', 'run', 'build'],
      stdout: 'inherit',
      stderr: 'inherit',
    })
    if (build.exitCode !== 0) {
      process.exit(build.exitCode ?? 1)
    }
  }

  await rm(OUT_DIR, { recursive: true, force: true })
  await mkdir(OUT_DIR, { recursive: true })

  const games: GameManifestEntry[] = []
  for (const spec of GAMES) {
    games.push(await exportGame(spec))
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    protocolVersion: 1,
    games,
  }
  await writeFile(join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  console.log(`Exported ${games.length} Expo game bundles to ${OUT_DIR}/`)
}

await main()
