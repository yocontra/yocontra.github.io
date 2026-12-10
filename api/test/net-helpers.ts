/** Shared network and timing helpers for `api/test/` scripts. */

/** Resolve after `ms` milliseconds. */
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

interface BunWebSocketConstructor {
  new (
    url: string,
    options?: string[] | string | { readonly headers: Readonly<Record<string, string>> },
  ): WebSocket
}

/**
 * Open a client WebSocket with an `Origin` header (and optional extra headers).
 *
 * `@cloudflare/workers-types` shadows Bun's `WebSocket` options overload with the DOM
 * `(url, protocols?)` signature, so widen the constructor parameter type cleanly.
 */
export function openWebSocket(
  url: string,
  origin: string,
  extraHeaders?: Readonly<Record<string, string>>,
): WebSocket {
  const ctor: { new (url: string, protocols?: string[] | string): WebSocket } = WebSocket
  const bunCtor = ctor as BunWebSocketConstructor
  return new bunCtor(url, { headers: { Origin: origin, ...extraHeaders } })
}
