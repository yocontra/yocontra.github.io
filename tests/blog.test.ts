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
  formatBlogDate,
  formatIsoDate,
  getTagCounts,
  slugifyTag,
  sortBlogPosts,
} from '../src/lib/blog.ts'

import { OG_HEIGHT, OG_WIDTH, renderBlogIndexOg, renderBlogPostOg } from '../src/lib/blog-og.ts'
import { auditBlogPostProse, type SlopFinding } from '../src/lib/blog-slop.ts'

const FRONTMATTER_RE = /^---\n(?<frontmatter>[\s\S]*?)\n---/u
const TITLE_RE = /^title:\s*.+/mu
const DESCRIPTION_RE = /^description:\s*.+/mu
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

  it('filters drafts only in production and sorts newest-first', () => {
    const older = entry('older', { date: new Date('2026-11-01T00:00:00Z') })
    const newer = entry('newer', { date: new Date('2026-12-09T00:00:00Z') })
    const draft = entry('draft', { date: new Date('2026-12-10T00:00:00Z'), draft: true })

    expect(filterPublishedPosts([older, draft, newer], true).map((p) => p.id)).toEqual([
      'older',
      'newer',
    ])
    expect(filterPublishedPosts([older, draft, newer], false).map((p) => p.id)).toEqual([
      'older',
      'draft',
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
      title: "I Gave My AI Model a Girlfriend, Here's What Happened",
      description: '96 controlled trials across Gemini 4 Neon and Claude Sonnet 5.5.',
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

describe('blog prose hygiene', () => {
  it('flags AI clichés, templates, false ease, em-dashes, spam bangs, and long descriptions', () => {
    const dirty = [
      '---',
      'title: Test Post',
      `description: "${'word '.repeat(35).trim()}"`,
      'date: 2026-12-09',
      '---',
      '',
      "You have probably noticed how we delve into a pivotal landscape — and it's not just fast, it's revolutionary!",
      'Simply utilize the tool! Certainly!! Happy coding!',
      '',
      '```ts',
      '// Inside code: delve into pivotal simply — should be ignored',
      '```',
      '',
      'Inline `delve — simply` and "delve in quotes" and https://example.com/delve are ignored.',
      '![img1](/a.png)',
      '![img2](/b.png)',
      '![img3](/c.png)',
    ].join('\n')

    const findings = auditBlogPostProse(dirty, 'sample.mdx')
    const rules = new Set(findings.map((finding) => finding.rule))
    expect(rules.has('description-too-long')).toBe(true)
    expect(rules.has('banned-phrase')).toBe(true)
    expect(rules.has('ai-template')).toBe(true)
    expect(rules.has('false-ease')).toBe(true)
    expect(rules.has('assistant-boilerplate')).toBe(true)
    expect(rules.has('no-em-dash')).toBe(true)
    expect(rules.has('exclamation-spam')).toBe(true)
    expect(findings.some((finding) => finding.line >= 10 && finding.line <= 14)).toBe(false)
    expect(auditBlogPostProse('![1](/1.png)\n![2](/2.png)\n![3](/3.png)\n', 'ok.mdx')).toEqual([])
  })

  it('keeps every published or draft blog post free of AI slop', async () => {
    const dir = join(process.cwd(), 'src', 'content', 'blog')
    const files = (await readdir(dir)).filter(
      (name) => POST_FILE_RE.test(name) && !DOC_FILES.has(name),
    )
    const perFile = await Promise.all(
      files.map(async (file): Promise<SlopFinding[]> => {
        const source = await readFile(join(dir, file), 'utf8')
        return auditBlogPostProse(source, `src/content/blog/${file}`)
      }),
    )
    const findings = perFile.flat()
    expect(findings).toEqual([])
  })
})
