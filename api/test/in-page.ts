import type { Page } from 'playwright'

/** Runs `body` in the page with the client's own module at `${baseUrl}/${path}` as `m`. */
export function inPage<T>(page: Page, baseUrl: string, path: string, body: string): Promise<T> {
  return page.evaluate<T>(
    `(async () => { const m = await import(${JSON.stringify(`${baseUrl}/${path}`)}); ${body} })()`,
  )
}
