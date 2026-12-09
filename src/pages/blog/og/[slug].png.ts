import { type CollectionEntry, getCollection } from 'astro:content'
import type { APIRoute } from 'astro'
import { estimateReadingTime, filterPublishedPosts, sortBlogPosts } from '~/lib/blog.ts'
import { renderBlogPostOg } from '~/lib/blog-og.ts'

export async function getStaticPaths() {
  const posts = sortBlogPosts(
    filterPublishedPosts(await getCollection('blog'), import.meta.env.PROD),
  )
  return posts.map((entry) => ({
    params: { slug: entry.id },
    props: { post: entry },
  }))
}

export const GET: APIRoute = async ({ props }) => {
  const post = props.post as CollectionEntry<'blog'>
  const png = await renderBlogPostOg({
    title: post.data.title,
    description: post.data.description,
    date: post.data.date,
    readingMinutes: estimateReadingTime(post.body),
    tags: post.data.tags,
    hue: post.data.hue,
  })
  return new Response(png.slice(), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
