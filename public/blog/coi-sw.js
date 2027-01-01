/*
 * Scoped COOP/COEP service worker for blog posts that embed cross-origin
 * isolated demos (for example, Z3 WASM using SharedArrayBuffer).
 */
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
    return
  }
  if (req.mode !== 'navigate') {
    return
  }
  event.respondWith(
    fetch(req).then((res) => {
      if (res.status === 0) {
        return res
      }
      const headers = new Headers(res.headers)
      headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      headers.set('Cross-Origin-Embedder-Policy', 'credentialless')
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      })
    }),
  )
})
