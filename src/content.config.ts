import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const blog = defineCollection({
  loader: glob({
    pattern: ['**/*.{md,mdx}', '!AGENTS.md', '!CLAUDE.md', '!README.md'],
    base: './src/content/blog',
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    hue: z.number().min(0).max(360).optional(),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    coverCaption: z.string().optional(),
    ogImage: z.string().optional(),
    repo: z.url().optional(),
    repoLabel: z.string().optional(),
    demo: z.string().optional(),
    demoLabel: z.string().optional(),
    toc: z.boolean().default(true),
    draft: z.boolean().default(false),
    unlisted: z.boolean().default(false),
    crossOriginIsolated: z.boolean().default(false),
  }),
})

export const collections = { blog }
