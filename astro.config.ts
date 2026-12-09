import process from 'node:process'
import { fileURLToPath } from 'node:url'
import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://contra.io',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  // The perf harness's build (tools/frontier-perf.ts --prod) keeps hidden source maps so its
  // profile names real functions; the deploy never sets PUBLIC_OW_PERF_HARNESS.
  vite: {
    tsconfig: fileURLToPath(new URL('./tsconfig.json', import.meta.url)),
    plugins: [tailwindcss()],
    build: { sourcemap: process.env.PUBLIC_OW_PERF_HARNESS === '1' ? 'hidden' : false },
    ssr: {
      external: ['takumi-js', '@takumi-rs/core', '@takumi-rs/helpers', '@takumi-rs/wasm'],
    },
    optimizeDeps: {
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
    sitemap({
      // Dev tools, prank pages and app-only flows stay out of search.
      filter: (page) =>
        !['/out-west/auth/', '/out-west/delete/', '/experiments/hax/'].some((path) =>
          page.includes(path),
        ),
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
    },
  },
})
