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

describe('blog content', () => {
  it('contains at least one published post with required frontmatter', async () => {
    const dir = join(process.cwd(), 'src', 'content', 'blog')
    const files = (await readdir(dir)).filter((name) => name.endsWith('.md'))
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
})
