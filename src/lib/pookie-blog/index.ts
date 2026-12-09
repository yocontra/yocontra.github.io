import { mountBenchmarkLab } from './benchmark.ts'
import { mountCastSimulator } from './cast-sim.ts'
import { mountTranscriptViewer } from './transcripts.ts'

/** Hydrates all interactive pookie embeds on the blog post page. */
export function mountPookieBlogEmbeds(): void {
  const mounts = document.querySelectorAll<HTMLElement>('[data-pookie-embed]')
  for (const node of mounts) {
    if (node.dataset.mounted === 'true') {
      continue
    }
    node.dataset.mounted = 'true'
    const kind = node.dataset.pookieEmbed
    if (kind === 'cast-sim') {
      mountCastSimulator(node)
    } else if (kind === 'benchmark') {
      mountBenchmarkLab(node)
    } else if (kind === 'transcripts') {
      mountTranscriptViewer(node)
    }
  }
}
