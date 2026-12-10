import type { APIRoute } from 'astro'
import { experiments } from '~/data/experiments.ts'
import { renderExperimentsIndexOg } from '~/lib/experiment-og.ts'

export const GET: APIRoute = async () => {
  const counts = new Map<string, number>()
  for (const exp of experiments) {
    for (const tag of exp.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  const topTags = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag)

  const png = await renderExperimentsIndexOg({
    count: experiments.length,
    tags: topTags,
  })
  return new Response(png.slice(), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
