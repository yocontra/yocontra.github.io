import { MEDALS } from '../assets/files.ts'

/** The picture of one trophy. A locked one is dark. */
export function Medal({ id, lit }: { readonly id: string; readonly lit: boolean }) {
  return (
    // biome-ignore lint/performance/noImgElement: Next.js is not in use here
    <img
      className="sp-medal"
      data-lit={lit}
      src={MEDALS[`./trophies/${id}.svg`]}
      alt=""
      width={64}
      height={64}
      draggable={false}
    />
  )
}
