# Blog Authoring Guide

See @AGENTS.md for the full reference on writing `.md` / `.mdx` posts, frontmatter schema, width tracks, and all 13 rich blog components in `src/components/blog/`.

Quick summary:

- Put posts in `src/content/blog/<slug>.mdx` (or `.md`) and post assets in `public/blog/<slug>/`.
- **Mandatory humanizer pass:** Run every draft through the `humanizer` skill and pass `bun scripts/blog-slop.ts` before committing (no AI filler, no em-dashes in prose, descriptions <= 150 chars).
- Use `.mdx` + components from `~/components/blog/*.astro` (`Figure`, `BeforeAfter`, `Compare`, `Callout`, `CodeFrame`, `CodeGroup`/`CodeTab`, `Gallery`, `Stats`, `BarChart`, `Steps`, `Details`, `Embed`).
- Verify with `bun scripts/blog-slop.ts`, `bun test tests/blog.test.ts`, `bun run check:static`, and `bun run build`.
