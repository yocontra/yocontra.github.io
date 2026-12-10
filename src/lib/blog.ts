export interface BlogMeta {
  title: string
  description: string
  date: Date
  updated?: Date | undefined
  tags: readonly string[]
  hue?: number | undefined
  draft: boolean
  unlisted?: boolean | undefined
}

export interface BlogEntryLike {
  id: string
  body?: string | undefined
  data: BlogMeta
}

export interface TagCount {
  tag: string
  slug: string
  count: number
}

const WORDS_PER_MINUTE = 220
const WHITESPACE = /\s+/u

const BLOG_DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Formats a blog date in UTC as `Dec 9, 2026`. */
export function formatBlogDate(date: Date): string {
  return BLOG_DATE_FORMAT.format(date)
}

/** Formats a Date as `YYYY-MM-DD` in UTC for `<time datetime>`. */
export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Estimates reading time in whole minutes (minimum 1). */
export function estimateReadingTime(body: string | undefined): number {
  if (!body) {
    return 1
  }
  const trimmed = body.trim()
  if (!trimmed) {
    return 1
  }
  const words = trimmed.split(WHITESPACE).length
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}

/** Excludes draft and unlisted posts from feeds and listings in production builds. */
export function filterPublishedPosts<
  T extends { data: { draft: boolean; unlisted?: boolean | undefined } },
>(posts: readonly T[], isProd: boolean): T[] {
  return isProd ? posts.filter((post) => !(post.data.draft || post.data.unlisted)) : [...posts]
}

/** Includes unlisted posts at direct URLs in production while omitting plain drafts. */
export function filterRoutablePosts<
  T extends { data: { draft: boolean; unlisted?: boolean | undefined } },
>(posts: readonly T[], isProd: boolean): T[] {
  return isProd
    ? posts.filter((post) => !post.data.draft || Boolean(post.data.unlisted))
    : [...posts]
}

/** Sorts posts newest-first by publication date. */
export function sortBlogPosts<T extends { data: { date: Date } }>(posts: readonly T[]): T[] {
  return [...posts].sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
}

/** Normalizes a tag label into a URL-safe slug. */
export function slugifyTag(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '')
}

/** Counts tags across posts, deduplicating by slug and sorting by frequency then label. */
export function getTagCounts(posts: readonly { data: { tags: readonly string[] } }[]): TagCount[] {
  const counts = new Map<string, TagCount>()
  for (const post of posts) {
    const seenInPost = new Set<string>()
    for (const raw of post.data.tags) {
      const tag = raw.trim()
      const slug = slugifyTag(tag)
      if (!slug || seenInPost.has(slug)) {
        continue
      }
      seenInPost.add(slug)
      const existing = counts.get(slug)
      if (existing) {
        existing.count++
      } else {
        counts.set(slug, { tag, slug, count: 1 })
      }
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** Escapes XML special characters for RSS output. */
export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/** Builds an RSS 2.0 XML document for the blog feed. */
export function buildRssXml(site: string, posts: readonly BlogEntryLike[]): string {
  const baseUrl = site.endsWith('/') ? site : `${site}/`
  const blogUrl = new URL('blog/', baseUrl).toString()
  const feedUrl = new URL('blog/rss.xml', baseUrl).toString()

  const items = posts
    .map((post) => {
      const link = new URL(`blog/${post.id}/`, baseUrl).toString()
      const categories = post.data.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n')
      return [
        '    <item>',
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(post.data.date.toUTCString())}</pubDate>`,
        `      <description>${escapeXml(post.data.description)}</description>`,
        categories,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>Eric Schoffstall — Blog</title>',
    `    <link>${escapeXml(blogUrl)}</link>`,
    '    <description>Notes on engineering, systems, graphics, and building things.</description>',
    '    <language>en-us</language>',
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}
