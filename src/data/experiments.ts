export interface Experiment {
  slug: string
  title: string
  year: number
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
    slug: 'flow',
    title: 'Flow',
    year: 2026,
    blurb:
      'A playground for the shader behind this site’s homepage. Tweak it, randomize it, share the URL.',
    tags: ['webgpu', 'webgl2', 'shader'],
    thumb: '/experiments/flow/thumb.webp',
    hue: 150,
  },
  {
    slug: 'out-west',
    title: 'out west',
    year: 2026,
    blurb:
      'Walk your paces, wait for the bell, and outdraw seventeen outlaws before they outdraw you. Now in 3D.',
    tags: ['game', 'three.js', 'webgl', 'audio'],
    thumb: '/experiments/out-west/thumb3d.webp',
    hue: 25,
  },
  {
    slug: 'ghostlight-inn',
    title: 'Ghostlight Inn',
    year: 2026,
    blurb:
      'Run a haunted manor: bottle soulflames, distill ecto elixirs, and keep the apparitions calm until dawn.',
    tags: ['game', 'three.js', 'react', 'audio'],
    thumb: '/experiments/ghostlight-inn/thumb.webp',
    hue: 285,
  },
  {
    slug: 'sanctuary-defense',
    title: 'Sanctuary Defense',
    year: 2026,
    blurb:
      'A Victorian tower defense: build ghost-hunting towers, unlock arcane perks, and cast powers against invading spirits.',
    tags: ['game', 'tower defense', 'three.js', 'webgl'],
    thumb: '/experiments/sanctuary-defense/thumb.webp',
    hue: 145,
  },
  {
    slug: 'out-west/classic',
    title: 'out west (2019)',
    year: 2019,
    blurb: 'The original 2D version, exactly as it was.',
    tags: ['game', 'canvas', 'audio'],
    thumb: '/experiments/out-west/thumb.webp',
    hue: 25,
    unlisted: true,
  },
  {
    slug: 'hax',
    title: 'You Got Hacked',
    year: 2021,
    blurb: 'A prank page. Blinking red, looping audio, zero chill.',
    tags: ['prank', 'css', 'audio'],
    hue: 0,
    thumb: '/experiments/hax/thumb.webp',
    unlisted: true,
  },
]
