import { describe, expect, test as it } from 'bun:test'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import {
  type BlogEntryLike,
  buildRssXml,
  escapeXml,
  estimateReadingTime,
  filterPublishedPosts,
  filterRoutablePosts,
  formatBlogDate,
  formatIsoDate,
  getTagCounts,
  slugifyTag,
  sortBlogPosts,
} from '../src/lib/blog.ts'

import { OG_HEIGHT, OG_WIDTH, renderBlogIndexOg, renderBlogPostOg } from '../src/lib/blog-og.ts'
import { highlightCode } from '../src/lib/code-highlight.ts'

const FRONTMATTER_RE = /^---\n(?<frontmatter>[\s\S]*?)\n---/u
const TITLE_RE = /^title:\s*.+/mu
const DESCRIPTION_RE = /^description:\s*(?<value>.+)/mu
const DATE_RE = /^date:\s*\d{4}-\d{2}-\d{2}/mu
const DRAFT_RE = /^draft:\s*true$/mu

function entry(
  id: string,
  overrides: Partial<BlogEntryLike['data']> = {},
  body = '',
): BlogEntryLike {
  return {
    id,
    body,
    data: {
      title: `Post ${id}`,
      description: `Summary for ${id}`,
      date: new Date('2026-12-09T00:00:00.000Z'),
      tags: ['astro'],
      draft: false,
      ...overrides,
    },
  }
}

describe('blog helpers', () => {
  it('formats dates in UTC consistently', () => {
    const date = new Date('2026-12-09T00:00:00.000Z')
    expect(formatBlogDate(date)).toBe('Dec 9, 2026')
    expect(formatIsoDate(date)).toBe('2026-12-09')
  })

  it('estimates reading time with a 1-minute floor', () => {
    expect(estimateReadingTime(undefined)).toBe(1)
    expect(estimateReadingTime('   ')).toBe(1)
    expect(estimateReadingTime('one two three')).toBe(1)
    const longBody = Array.from({ length: 441 }, () => 'word').join(' ')
    expect(estimateReadingTime(longBody)).toBe(3)
  })

  it('filters drafts and unlisted posts in production and sorts newest-first', () => {
    const older = entry('older', { date: new Date('2026-11-01T00:00:00Z') })
    const newer = entry('newer', { date: new Date('2026-12-09T00:00:00Z') })
    const draft = entry('draft', { date: new Date('2026-12-10T00:00:00Z'), draft: true })
    const unlistedDraft = entry('unlisted-draft', {
      date: new Date('2026-12-10T00:00:00Z'),
      draft: true,
      unlisted: true,
    })
    const unlistedLive = entry('unlisted-live', {
      date: new Date('2026-12-10T00:00:00Z'),
      draft: false,
      unlisted: true,
    })

    const sample = [older, draft, unlistedDraft, unlistedLive, newer]
    expect(filterPublishedPosts(sample, true).map((p) => p.id)).toEqual(['older', 'newer'])
    expect(filterPublishedPosts(sample, false).map((p) => p.id)).toEqual([
      'older',
      'draft',
      'unlisted-draft',
      'unlisted-live',
      'newer',
    ])
    expect(filterRoutablePosts(sample, true).map((p) => p.id)).toEqual([
      'older',
      'unlisted-draft',
      'unlisted-live',
      'newer',
    ])
    expect(filterRoutablePosts(sample, false).map((p) => p.id)).toEqual([
      'older',
      'draft',
      'unlisted-draft',
      'unlisted-live',
      'newer',
    ])
    expect(sortBlogPosts([older, newer]).map((p) => p.id)).toEqual(['newer', 'older'])
  })

  it('slugifies tags and counts unique tags per post', () => {
    expect(slugifyTag(' WebGPU / Shaders ')).toBe('webgpu-shaders')

    const posts = [
      entry('a', { tags: ['CSS', 'css', 'Astro'] }),
      entry('b', { tags: ['Astro', 'WebGPU'] }),
    ]
    expect(getTagCounts(posts)).toEqual([
      { tag: 'Astro', slug: 'astro', count: 2 },
      { tag: 'CSS', slug: 'css', count: 1 },
      { tag: 'WebGPU', slug: 'webgpu', count: 1 },
    ])
  })

  it('escapes XML characters and builds valid RSS 2.0 XML', () => {
    expect(escapeXml(`A & B < "C" 'D'`)).toBe('A &amp; B &lt; &quot;C&quot; &apos;D&apos;')

    const xml = buildRssXml('https://contra.io', [
      entry('hello-world', {
        title: 'Hello & Welcome',
        description: 'Testing <RSS>',
        tags: ['astro', 'webgpu'],
      }),
    ])

    const postUrl = ['https://contra.io', 'blog', 'hello-world', ''].join('/')
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">')
    expect(xml).toContain('<link>https://contra.io/blog/</link>')
    expect(xml).toContain(
      '<atom:link href="https://contra.io/blog/rss.xml" rel="self" type="application/rss+xml" />',
    )
    expect(xml).toContain('<title>Hello &amp; Welcome</title>')
    expect(xml).toContain('<description>Testing &lt;RSS&gt;</description>')
    expect(xml).toContain(`<guid isPermaLink="true">${postUrl}</guid>`)
    expect(xml).toContain('<category>astro</category>')
  })
})

const POST_FILE_RE = /\.(?:md|mdx)$/u
const DOC_FILES = new Set(['AGENTS.md', 'CLAUDE.md', 'README.md'])

describe('blog content', () => {
  it('contains at least one published post with required frontmatter', async () => {
    const dir = join(process.cwd(), 'src', 'content', 'blog')
    const files = (await readdir(dir)).filter(
      (name) => POST_FILE_RE.test(name) && !DOC_FILES.has(name),
    )
    expect(files.length).toBeGreaterThan(0)

    const sources = await Promise.all(files.map((file) => readFile(join(dir, file), 'utf8')))
    let publishedCount = 0
    for (const source of sources) {
      const match = FRONTMATTER_RE.exec(source)
      const frontmatter = match?.groups?.frontmatter ?? ''
      expect(frontmatter).not.toBe('')
      expect(frontmatter).toMatch(TITLE_RE)
      expect(frontmatter).toMatch(DESCRIPTION_RE)
      expect(frontmatter).toMatch(DATE_RE)
      const descMatch = DESCRIPTION_RE.exec(frontmatter)
      const desc = (descMatch?.groups?.value ?? '').trim().replaceAll(/^["']|["']$/gu, '')
      expect(desc.length).toBeLessThanOrEqual(150)
      if (!DRAFT_RE.test(frontmatter)) {
        publishedCount++
      }
    }
    expect(publishedCount).toBeGreaterThan(0)
  })

  it('includes authoring docs and rich blog components', async () => {
    const dir = join(process.cwd(), 'src', 'content', 'blog')
    const docs = await readdir(dir)
    expect(docs).toContain('AGENTS.md')
    expect(docs).toContain('CLAUDE.md')

    const components = await readdir(join(process.cwd(), 'src', 'components', 'blog'))
    expect(components).toContain('Figure.astro')
    expect(components).toContain('BeforeAfter.astro')
    expect(components).toContain('Compare.astro')
    expect(components).toContain('Callout.astro')
    expect(components).toContain('CodeFrame.astro')
    expect(components).toContain('CodeGroup.astro')
    expect(components).toContain('Stats.astro')
    expect(components).toContain('BarChart.astro')
  })
})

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

describe('blog OG image generation', () => {
  it('renders 1200x630 PNG cards for posts and index with distinct content', async () => {
    const first = await renderBlogPostOg({
      title: 'Back online',
      description: 'Left Apple, backlog of projects to ship, and new work coming.',
      date: new Date('2026-12-08T00:00:00Z'),
      readingMinutes: 1,
      tags: ['updates'],
      hue: 150,
    })
    const second = await renderBlogPostOg({
      title: "I Gave My AI Model a Partner, Here's What Happened",
      description: 'Testing what happens when coding agents get a partner mid-task.',
      date: new Date('2026-12-09T00:00:00Z'),
      readingMinutes: 8,
      tags: ['ai', 'agents', 'benchmarks', 'mcp'],
      hue: 345,
    })
    const indexPng = await renderBlogIndexOg({
      postCount: 2,
      tags: ['ai', 'updates'],
    })

    expect(readPngHeader(first)).toEqual({
      signature: PNG_SIGNATURE,
      width: OG_WIDTH,
      height: OG_HEIGHT,
    })
    expect(readPngHeader(second)).toEqual({
      signature: PNG_SIGNATURE,
      width: OG_WIDTH,
      height: OG_HEIGHT,
    })
    expect(readPngHeader(indexPng)).toEqual({
      signature: PNG_SIGNATURE,
      width: OG_WIDTH,
      height: OG_HEIGHT,
    })
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(false)
    expect(Buffer.from(first).equals(Buffer.from(indexPng))).toBe(false)
  })
})

describe('code-highlight', () => {
  it('escapes HTML tags so user input cannot inject markup', () => {
    const html = highlightCode('<script>alert("x")</script>', 'ts')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;')
    expect(html).toContain('&gt;')
    expect(html).toContain('<span class="tok-str">&quot;x&quot;</span>'.replaceAll('&quot;', '"'))
  })

  it('highlights TS/TSX keywords, calls, props, strings, numbers, and JSX tags', () => {
    const html = highlightCode(
      'return <FilterBar value={obj.count} label="hi" /> // count 42',
      'ts',
    )
    expect(html).toContain('<span class="tok-kw">return</span>')
    expect(html).toContain('<span class="tok-tag">FilterBar</span>')
    expect(html).toContain('<span class="tok-prop">count</span>')
    expect(html).toContain('<span class="tok-str">"hi"</span>')
    expect(html).toContain('<span class="tok-cmt">// count 42</span>')
  })

  it('highlights //@ contract comments separately from normal comments', () => {
    const html = highlightCode('//@ requires totalCents >= 0', 'ts')
    expect(html).toContain('<span class="tok-contract">//@ requires totalCents &gt;= 0</span>')
  })

  it('highlights CSS selectors, properties, numeric values, and comments', () => {
    const html = highlightCode('.toolbar { z-index: 50; /* note */ }', 'css')
    expect(html).toContain('<span class="tok-tag">.toolbar</span>')
    expect(html).toContain('<span class="tok-prop">z-index</span>')
    expect(html).toContain('<span class="tok-num">50</span>')
    expect(html).toContain('<span class="tok-cmt">/* note */</span>')
  })
})
