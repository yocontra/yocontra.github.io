import { getCollection } from 'astro:content'
import type { APIRoute } from 'astro'
import { buildRssXml, filterPublishedPosts, sortBlogPosts } from '~/lib/blog.ts'

export const GET: APIRoute = async (context) => {
  const posts = sortBlogPosts(
    filterPublishedPosts(await getCollection('blog'), import.meta.env.PROD),
  )
  const xml = buildRssXml(context.site?.toString() ?? 'https://contra.io', posts)
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  })
}
