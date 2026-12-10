import { type Pack, SFX_FILES } from './catalog.ts'
import type { AudioRuntime } from './types.ts'

/** Rest a failed URL before a repeated caller can fetch or decode it again. */
const AUDIO_RETRY_MS = 2000
const NO_AUDIO = Promise.resolve(null)
const BELL_URL = /(?:^|\/)bell\.[a-z0-9]+$/iu

/**
 * Decode order for the core pack: the bell a duel cannot wait for, then the draw, the feet and the
 * menu ticks. Everything else follows in file order.
 */
const CORE_ORDER: readonly string[] = [
  'bell',
  'cocking',
  'hammer',
  'holster',
  'revClose',
  'revTail',
  'dirtsteps',
  'woodsteps',
  'spursteps',
  'uiTick',
  'uiPaper',
  'uiStamp',
  'uiBuy',
  'heart',
]

function coolingDown(rt: AudioRuntime, url: string): boolean {
  const until = rt.retryAudioAt.get(url)
  return until !== undefined && performance.now() < until
}

/** URL of the canonical bell, if present in the core pack. */
export function bellUrl(): string | undefined {
  return Object.values(SFX_FILES).find((s) => s.pack === 'core' && BELL_URL.test(s.url))?.url
}

export function fetchRawAudio(rt: AudioRuntime, url: string): Promise<ArrayBuffer | null> {
  const have = rt.raw.get(url)
  if (have) {
    return have
  }
  if (rt.buffers.has(url) || coolingDown(rt, url)) {
    return NO_AUDIO
  }
  rt.retryAudioAt.delete(url)
  const request = fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((data) => {
      if (!data) {
        rt.raw.delete(url)
        rt.retryAudioAt.set(url, performance.now() + AUDIO_RETRY_MS)
      }
      return data
    })
  rt.raw.set(url, request)
  return request
}

export function decodeAudio(rt: AudioRuntime, url: string): Promise<AudioBuffer | null> {
  const have = rt.decoding.get(url)
  if (have) {
    return have
  }
  const ctx = rt.ctx
  if (!ctx || ctx.state === 'closed' || coolingDown(rt, url)) {
    return NO_AUDIO
  }
  const active = () => rt.ctx === ctx && ctx.state !== 'closed'
  const raw = fetchRawAudio(rt, url)
  const request = raw.then(async (data) => {
    try {
      if (data && active()) {
        const buffer = await ctx.decodeAudioData(data)
        if (active()) {
          rt.buffers.set(url, buffer)
          return buffer
        }
      }
    } catch {
      if (active()) {
        rt.retryAudioAt.set(url, performance.now() + AUDIO_RETRY_MS)
      }
    } finally {
      // Keep the request shared through decode. Release the compressed data once consumed.
      if (rt.raw.get(url) === raw) {
        rt.raw.delete(url)
      }
    }
    rt.decoding.delete(url)
    return null
  })
  rt.decoding.set(url, request)
  return request
}

/**
 * Fetch and decode a mode's sounds (Frontier's guns, dynamite, bank…). Resolves when decoded.
 * Safe to call before the unlock gesture (it fetches, and decodes on unlock) and repeatedly.
 *
 * The bell and the sounds a tap can reach first decode together right away; the rest wait a
 * moment, so the first gesture is not competing with thirty decoders on a phone.
 */
export function loadAudioPack(rt: AudioRuntime, pack: Pack): Promise<void> {
  rt.packs.add(pack)
  const files = Object.entries(SFX_FILES).filter(([, s]) => s.pack === pack)
  if (!rt.ctx) {
    for (const [, s] of files) {
      void fetchRawAudio(rt, s.url)
    }
    return Promise.resolve()
  }
  const rank = (name: string): number => {
    const i = CORE_ORDER.indexOf(name)
    return i < 0 ? CORE_ORDER.length : i
  }
  files.sort(([a], [b]) => rank(a) - rank(b))
  const ordered = files.map(([, s]) => s.url)
  const head = pack === 'core' ? ordered.slice(0, CORE_ORDER.length) : ordered
  const tail = pack === 'core' ? ordered.slice(CORE_ORDER.length) : []
  // The sounds a tap can reach first decode together, right away. The rest wait a moment so the
  // first gesture (the title song, the hub) is not competing with thirty decoders on a phone.
  const headDone = Promise.all(head.map((url) => decodeAudio(rt, url))).then(() => undefined)
  const tailDone =
    tail.length === 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          setTimeout(() => {
            Promise.all(tail.map((url) => decodeAudio(rt, url))).then(
              () => resolve(),
              () => resolve(),
            )
          }, 1200)
        })
  return Promise.all([headDone, tailDone]).then(() => undefined)
}

export async function waitDecoded(rt: AudioRuntime, timeoutMs = 6000): Promise<void> {
  const all = Promise.all([...rt.decoding.values()])
  await Promise.race([all, new Promise((r) => setTimeout(r, timeoutMs))])
}

export function decodedMemoryBytes(buffers: Map<string, AudioBuffer>): number {
  let bytes = 0
  for (const b of buffers.values()) {
    bytes += b.length * b.numberOfChannels * 4
  }
  return bytes
}
