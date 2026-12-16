import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import type { AstroIntegration } from 'astro'
import { defineConfig } from 'astro/config'

const FRONTMATTER_RE = /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---/u
const HIDDEN_FLAG_RE = /^(?:draft|unlisted):\s*true\b/mu
const POST_EXT_RE = /\.(?:md|mdx)$/u
const DOC_FILES = new Set(['AGENTS.md', 'CLAUDE.md', 'README.md'])

function getHiddenBlogPaths(): string[] {
  const blogDir = fileURLToPath(new URL('./src/content/blog', import.meta.url))
  const hidden: string[] = []
  for (const file of readdirSync(blogDir)) {
    if (!POST_EXT_RE.test(file) || DOC_FILES.has(file)) {
      continue
    }
    const source = readFileSync(join(blogDir, file), 'utf8')
    const frontmatter = FRONTMATTER_RE.exec(source)?.groups?.frontmatter ?? ''
    if (HIDDEN_FLAG_RE.test(frontmatter)) {
      const slug = file.replace(POST_EXT_RE, '')
      hidden.push(`/blog/${slug}/`)
    }
  }
  return hidden
}

const EXCLUDED_SITEMAP_PATHS = [
  '/out-west/auth/',
  '/out-west/delete/',
  '/experiments/hax/',
  ...getHiddenBlogPaths(),
]

/**
 * @astrojs/react injects the React Refresh preamble only before island hydration. Pages that mount
 * React from a plain <script> (Out West) never get it, so in dev every .tsx module throws
 * "@vitejs/plugin-react can't detect preamble". Inject it on every page in dev.
 */
// Same as @vitejs/plugin-react's `preambleCode` (not a direct dependency, so inlined here).
const REACT_REFRESH_PREAMBLE = `import { injectIntoGlobalHook } from "/@react-refresh";
injectIntoGlobalHook(window);
window.$RefreshReg$ = () => {};
window.$RefreshSig$ = () => (type) => type;`

const reactRefreshPreamble: AstroIntegration = {
  name: 'react-refresh-preamble',
  hooks: {
    'astro:config:setup': ({ command, injectScript }) => {
      if (command === 'dev') {
        injectScript('page', REACT_REFRESH_PREAMBLE)
      }
    },
  },
}

export default defineConfig({
  site: 'https://contra.io',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  // Perf-harness builds (`PUBLIC_OW_PERF_HARNESS=1`) keep hidden source maps so profiles
  // name real functions; the deploy never sets PUBLIC_OW_PERF_HARNESS.
  vite: {
    tsconfig: fileURLToPath(new URL('./tsconfig.json', import.meta.url)),
    plugins: [tailwindcss()],
    build: { sourcemap: process.env.PUBLIC_OW_PERF_HARNESS === '1' ? 'hidden' : false },
    ssr: {
      external: ['takumi-js', '@takumi-rs/core', '@takumi-rs/helpers', '@takumi-rs/wasm'],
    },
    optimizeDeps: {
      // @astrojs/react asks for this through a renderer field that Astro 7.4 never reads, so
      // without it dev serves react-dom/client as raw CommonJS and islands fail on `createRoot`.
      include: ['react-dom/client'],
      exclude: ['takumi-js', '@takumi-rs/core', '@takumi-rs/helpers', '@takumi-rs/wasm'],
    },
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  integrations: [
    mdx(),
    react(),
    reactRefreshPreamble,
    sitemap({
      // Dev tools, prank pages, app-only flows, and drafts/unlisted posts stay out of search.
      filter: (page) => !EXCLUDED_SITEMAP_PATHS.some((path) => page.includes(path)),
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
    },
  },
})
