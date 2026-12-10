import { formatBlogDate } from './blog.ts'
import { buildTypographicCardTree, DEFAULT_HUE, OG_DIMENSIONS, renderCardPng } from './og-shared.ts'

export const OG_WIDTH = OG_DIMENSIONS.width
export const OG_HEIGHT = OG_DIMENSIONS.height

export interface BlogPostOgInput {
  title: string
  description: string
  date: Date
  readingMinutes: number
  tags: readonly string[]
  hue?: number | undefined
}

export interface BlogIndexOgInput {
  postCount: number
  tags: readonly string[]
}

/** Renders a 1200x630 Open Graph PNG preview card for a blog article. */
export function renderBlogPostOg(post: BlogPostOgInput): Promise<Uint8Array> {
  const meta = `${formatBlogDate(post.date).toUpperCase()}  ·  ${post.readingMinutes} MIN READ`
  const tree = buildTypographicCardTree({
    hue: post.hue,
    eyebrow: 'CONTRA.IO / BLOG',
    rightMeta: meta,
    title: post.title,
    description: post.description,
    tags: post.tags,
  })
  return renderCardPng(tree)
}

/** Renders a 1200x630 Open Graph PNG preview card for the blog index page. */
export function renderBlogIndexOg(options: BlogIndexOgInput): Promise<Uint8Array> {
  const countLabel = options.postCount === 1 ? '1 POST' : `${options.postCount} POSTS`
  const tree = buildTypographicCardTree({
    hue: DEFAULT_HUE,
    eyebrow: 'CONTRA.IO / WRITING',
    rightMeta: countLabel,
    title: 'Engineering, systems, and experiments.',
    description:
      'Long-form notes on systems programming, graphics, AI tooling, and projects built along the way.',
    tags: options.tags,
  })
  return renderCardPng(tree)
}
