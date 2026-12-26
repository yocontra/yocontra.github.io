import { describe, expect, test as it } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import {
  EXPERIMENT_OG_SPECS,
  renderExperimentOg,
  renderExperimentsIndexOg,
} from '../src/lib/experiment-og.ts'
import { OG_HEIGHT, OG_WIDTH } from '../src/lib/og-shared.ts'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function readPngHeader(bytes: Uint8Array): {
  signature: number[]
  width: number
  height: number
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return {
    signature: [...bytes.slice(0, 8)],
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  }
}

const EXPECTED_PAGE_IMAGES: readonly { page: string; image: string }[] = [
  { page: 'src/pages/experiments/index.astro', image: '/experiments/og/index.png' },
  {
    page: 'src/pages/experiments/moonbell-manor/index.astro',
    image: '/experiments/og/moonbell-manor.png',
  },
  {
    page: 'src/pages/experiments/spectral-sort/index.astro',
    image: '/experiments/og/spectral-sort.png',
  },
  {
    page: 'src/pages/experiments/spirit-siege/index.astro',
    image: '/experiments/og/spirit-siege.png',
  },
  {
    page: 'src/pages/experiments/out-west/index.astro',
    image: '/experiments/og/out-west.png',
  },
  {
    page: 'src/pages/experiments/out-west/frontier.astro',
    image: '/experiments/og/out-west-frontier.png',
  },
  {
    page: 'src/pages/experiments/out-west/classic.astro',
    image: '/experiments/og/out-west-classic.png',
  },
  { page: 'src/pages/experiments/flow.astro', image: '/experiments/og/flow.png' },
]

describe('experiment OG image generation', () => {
  it('renders 1200x630 PNG cards for every game, Flow, and the experiments index', async () => {
    const rendered = await Promise.all(EXPERIMENT_OG_SPECS.map((spec) => renderExperimentOg(spec)))
    const indexPng = await renderExperimentsIndexOg({
      count: 6,
      tags: ['game', 'three.js', 'audio', 'webgl'],
    })

    for (const png of [...rendered, indexPng]) {
      expect(readPngHeader(png)).toEqual({
        signature: PNG_SIGNATURE,
        width: OG_WIDTH,
        height: OG_HEIGHT,
      })
    }

    const uniqueHashes = new Set(rendered.map((png) => Buffer.from(png).toString('base64')))
    expect(uniqueHashes.size).toBe(rendered.length)
  })

  it('wires every game and experiment page to its generated OG image', async () => {
    for (const entry of EXPECTED_PAGE_IMAGES) {
      const source = await readFile(join(process.cwd(), entry.page), 'utf8')
      expect(source).toContain(`image="${entry.image}"`)
    }
  })
})
