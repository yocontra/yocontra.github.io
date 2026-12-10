import type { APIRoute } from 'astro'
import {
  EXPERIMENT_OG_SPECS,
  type ExperimentOgSpec,
  renderExperimentOg,
} from '~/lib/experiment-og.ts'

export function getStaticPaths() {
  return EXPERIMENT_OG_SPECS.map((spec) => ({
    params: { slug: spec.slug },
    props: { spec },
  }))
}

export const GET: APIRoute = async ({ props }) => {
  const spec = props.spec as ExperimentOgSpec
  const png = await renderExperimentOg(spec)
  return new Response(png.slice(), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
