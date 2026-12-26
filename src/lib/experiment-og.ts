import { readFile } from 'node:fs/promises'
import { container, image, text } from 'takumi-js/helpers'
import {
  buildPalette,
  buildTypographicCardTree,
  clampDescription,
  DEFAULT_HUE,
  pickTitleSize,
  renderBottomBar,
  renderCardPng,
  renderTopBar,
  resolveRepoPath,
} from './og-shared.ts'

export interface ExperimentOgSpec {
  slug: string
  title: string
  description: string
  eyebrow: string
  badge: string
  tags: readonly string[]
  hue: number
  thumb: string
}

export interface ExperimentsIndexOgInput {
  count: number
  tags: readonly string[]
}

export const EXPERIMENT_OG_SPECS: readonly ExperimentOgSpec[] = [
  {
    slug: 'moonbell-manor',
    title: 'Moonbell Manor',
    description:
      'Run a 3D haunted manor for eerie apparitions: bottle Soulflames, distill Ecto elixirs, and keep the guests calm until dawn.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: 'PLAY IN BROWSER',
    tags: ['game', '3d', 'cozy'],
    hue: 285,
    thumb: '/experiments/moonbell-manor/thumb.webp',
  },
  {
    slug: 'spectral-sort',
    title: 'Spectral Sort',
    description:
      'Lead a parade of restless ghosts to rest. Aim the lantern, match three of a kind, and set off chains through twelve rooms of a haunted manor.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: 'PLAY IN BROWSER',
    tags: ['game', '3d', 'marble-shooter'],
    hue: 268,
    thumb: '/experiments/spectral-sort/share.webp',
  },
  {
    slug: 'spirit-siege',
    title: 'Spirit Siege',
    description:
      'Build ghost-hunting towers, unlock arcane perks, and cast powers to defend your Victorian manor from invading spirits.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: 'PLAY IN BROWSER',
    tags: ['game', 'tower-defense', '3d'],
    hue: 145,
    thumb: '/experiments/spirit-siege/thumb.webp',
  },
  {
    slug: 'out-west',
    title: 'Out West',
    description:
      'Walk your paces, wait for the bell, and outdraw seventeen outlaws before they outdraw you. Now in 3D.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: 'PLAY IN BROWSER',
    tags: ['game', 'western', '3d'],
    hue: 25,
    thumb: '/experiments/out-west/thumb3d.webp',
  },
  {
    slug: 'out-west-frontier',
    title: 'Out West: Frontier',
    description: 'A 32-player free-for-all showdown across a living western frontier town.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: '32-PLAYER FFA',
    tags: ['game', 'multiplayer', '3d'],
    hue: 25,
    thumb: '/experiments/out-west/thumb3d.webp',
  },
  {
    slug: 'out-west-classic',
    title: 'Out West (2019)',
    description:
      'The original 2D quick-draw western duel: walk your paces, wait for the call, and draw first.',
    eyebrow: 'CONTRA.IO / GAME',
    badge: '2019 ORIGINAL',
    tags: ['game', 'western', '2d'],
    hue: 25,
    thumb: '/experiments/out-west/thumb.webp',
  },
  {
    slug: 'flow',
    title: 'Flow',
    description:
      'A live domain-warped FBM ink shader playground built for WebGPU with a WebGL2 fallback.',
    eyebrow: 'CONTRA.IO / SHADER',
    badge: 'WEBGPU · WEBGL2',
    tags: ['webgpu', 'webgl2', 'shader'],
    hue: 150,
    thumb: '/experiments/flow/thumb.webp',
  },
]

/** Renders a 1200x630 Open Graph PNG preview card composited over a game's thumbnail art. */
export async function renderExperimentOg(spec: ExperimentOgSpec): Promise<Uint8Array> {
  const palette = buildPalette(spec.hue)
  const titleSize = pickTitleSize(spec.title)
  const relativeThumb = `public${spec.thumb}`
  const thumbBytes = await readFile(resolveRepoPath(relativeThumb))
  const hue = Math.round(((spec.hue % 360) + 360) % 360)
  const directionalScrim = `linear-gradient(100deg, hsla(${hue}, 26%, 5%, 0.94) 0%, hsla(${hue}, 24%, 6%, 0.84) 44%, hsla(${hue}, 20%, 6%, 0.42) 74%, hsla(${hue}, 18%, 6%, 0.16) 100%)`
  const verticalVignette = `linear-gradient(180deg, hsla(${hue}, 20%, 5%, 0.36) 0%, transparent 32%, hsla(${hue}, 20%, 5%, 0.8) 100%)`

  const tree = container({
    style: {
      position: 'relative',
      display: 'flex',
      width: '100%',
      height: '100%',
      padding: '28px',
      backgroundColor: palette.bg,
    },
    children: [
      image({
        src: 'thumb',
        style: {
          position: 'absolute',
          top: '0',
          left: '0',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        },
      }),
      container({
        style: {
          position: 'absolute',
          top: '0',
          left: '0',
          width: '100%',
          height: '100%',
          backgroundImage: `${directionalScrim}, ${verticalVignette}`,
        },
      }),
      container({
        style: {
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '40px 48px',
          borderRadius: '24px',
          border: `1px solid hsla(${hue}, 38%, 88%, 0.24)`,
        },
        children: [
          renderTopBar(palette, spec.eyebrow, spec.badge, true),
          container({
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              width: '100%',
              maxWidth: '680px',
              marginTop: '8px',
              marginBottom: '8px',
            },
            children: [
              text(spec.title, {
                fontFamily: 'Unbounded',
                fontWeight: 800,
                fontSize: `${titleSize}px`,
                lineHeight: 1.1,
                letterSpacing: '-0.025em',
                color: palette.fg,
              }),
              text(clampDescription(spec.description), {
                fontFamily: 'Inter Tight',
                fontWeight: 400,
                fontSize: '26px',
                lineHeight: 1.38,
                color: '#e0e7e2',
                maxWidth: '640px',
              }),
            ],
          }),
          renderBottomBar(palette, spec.tags, true),
        ],
      }),
    ],
  })

  return renderCardPng(tree, [{ src: 'thumb', data: thumbBytes }])
}

/** Renders a 1200x630 Open Graph PNG preview card for the experiments index page. */
export function renderExperimentsIndexOg(options: ExperimentsIndexOgInput): Promise<Uint8Array> {
  const countLabel = options.count === 1 ? '1 EXPERIMENT' : `${options.count} EXPERIMENTS`
  const tree = buildTypographicCardTree({
    hue: DEFAULT_HUE,
    eyebrow: 'CONTRA.IO / LAB',
    rightMeta: countLabel,
    title: 'Games, shaders, and experiments.',
    description:
      'Playable 3D browser games, WebGPU shaders, and interactive toys built along the way.',
    tags: options.tags,
  })
  return renderCardPng(tree)
}
