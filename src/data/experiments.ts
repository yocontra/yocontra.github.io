export interface Experiment {
  slug: string
  title: string
  /** ISO date: `YYYY`, `YYYY-MM`, or `YYYY-MM-DD` when the day is known. */
  date: string
  blurb: string
  tags: readonly string[]
  /** Path under /public, or undefined to render a generated gradient card. */
  thumb?: string
  /** CSS hue (oklch) used to tint the card. */
  hue: number
  /** Hidden from the landing page teaser (still listed on /experiments). */
  unlisted?: boolean
}

export const experiments: readonly Experiment[] = [
  {
    slug: 'spectral-sort',
    title: 'Spectral Sort',
    date: '2026-12-19',
    blurb:
      'A photoreal séance-table marble shooter: fire spirit orbs into the winding chain, match three to release them, and keep the chain from the cloche.',
    tags: ['game', 'rive', 'shader', 'audio'],
    thumb: '/experiments/spectral-sort/thumb.webp',
    hue: 255,
  },
  {
    slug: 'flow',
    title: 'Flow',
    date: '2026-11-02',
    blurb:
      'A playground for the shader behind this site’s homepage. Tweak it, randomize it, share the URL.',
    tags: ['webgpu', 'webgl2', 'shader'],
    thumb: '/experiments/flow/thumb.webp',
    hue: 150,
    unlisted: true,
  },
  {
    slug: 'out-west',
    title: 'out west',
    date: '2026-11-02',
    blurb:
      'Walk your paces, wait for the bell, and outdraw seventeen outlaws before they outdraw you. Now in 3D.',
    tags: ['game', 'three.js', 'webgl', 'audio'],
    thumb: '/experiments/out-west/thumb3d.webp',
    hue: 25,
  },
  {
    slug: 'moonbell-manor',
    title: 'Moonbell Manor',
    date: '2026-12-08',
    blurb:
      'Run a haunted manor: bottle soulflames, distill ecto elixirs, and keep the apparitions calm until dawn.',
    tags: ['game', 'three.js', 'react', 'audio'],
    thumb: '/experiments/moonbell-manor/thumb.webp',
    hue: 285,
  },
  {
    slug: 'spirit-siege',
    title: 'Spirit Siege',
    date: '2026-12-08',
    blurb:
      'A Victorian tower defense: build ghost-hunting towers, unlock arcane perks, and cast powers against invading spirits.',
    tags: ['game', 'tower defense', 'three.js', 'webgl'],
    thumb: '/experiments/spirit-siege/thumb.webp',
    hue: 145,
  },
  {
    slug: 'out-west/classic',
    title: 'out west (2019)',
    date: '2019',
    blurb: 'The original 2D version, exactly as it was.',
    tags: ['game', 'canvas', 'audio'],
    thumb: '/experiments/out-west/thumb.webp',
    hue: 25,
    unlisted: true,
  },
  {
    slug: 'hax',
    title: 'You Got Hacked',
    date: '2021',
    blurb: 'A prank page. Blinking red, looping audio, zero chill.',
    tags: ['prank', 'css', 'audio'],
    hue: 0,
    thumb: '/experiments/hax/thumb.webp',
    unlisted: true,
  },
]

const DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
const MONTH_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Renders an ISO experiment date at the precision it is known. */
export function formatExperimentDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  if (year === undefined || Number.isNaN(year)) {
    return date
  }
  if (month !== undefined && day !== undefined) {
    return DAY_FORMAT.format(new Date(Date.UTC(year, month - 1, day)))
  }
  if (month !== undefined) {
    return MONTH_FORMAT.format(new Date(Date.UTC(year, month - 1, 1)))
  }
  return String(year)
}
