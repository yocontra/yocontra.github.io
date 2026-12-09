import { getCollection } from 'astro:content'
import type { APIRoute } from 'astro'
import { filterPublishedPosts, getTagCounts, sortBlogPosts } from '~/lib/blog.ts'
import { renderBlogIndexOg } from '~/lib/blog-og.ts'

export const GET: APIRoute = async () => {
  const posts = sortBlogPosts(
    filterPublishedPosts(await getCollection('blog'), import.meta.env.PROD),
  )
  const topTags = getTagCounts(posts).map((item) => item.tag)
  const png = await renderBlogIndexOg({
    postCount: posts.length,
    tags: topTags,
  })
  return new Response(png.slice(), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
