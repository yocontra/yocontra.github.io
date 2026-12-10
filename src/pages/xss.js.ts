import type { APIRoute } from 'astro'

// Legacy payload kept at /xss.js for anything still pointing at it.
const PAYLOAD = "alert('XSS1');\n"

export const GET: APIRoute = () =>
  new Response(PAYLOAD, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  })
