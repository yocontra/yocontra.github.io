import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { type ContainerNode, container, text } from 'takumi-js/helpers'
import { Renderer } from 'takumi-js/node'

export interface OgImageSource {
  src: string
  data: Uint8Array
}

export const OG_DIMENSIONS = {
  width: 1200,
  height: 630,
} as const

export const OG_WIDTH = OG_DIMENSIONS.width
export const OG_HEIGHT = OG_DIMENSIONS.height

export const DEFAULT_HUE = 150
const MAX_TAGS = 4
const MAX_DESCRIPTION_CHARS = 155

export interface CardPalette {
  bg: string
  glowPrimary: string
  glowSecondary: string
  panelBg: string
  panelBorder: string
  accent: string
  accentBg: string
  accentBorder: string
  rule: string
  fg: string
  fgMuted: string
  fgFaint: string
}

interface FontSpec {
  name: string
  relativePath: string
}

const FONT_SPECS: readonly FontSpec[] = [
  {
    name: 'Unbounded',
    relativePath:
      'node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2',
  },
  {
    name: 'Inter Tight',
    relativePath:
      'node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2',
  },
  {
    name: 'JetBrains Mono',
    relativePath:
      'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  },
]

let rendererPromise: Promise<Renderer> | undefined

/** Resolves a repository-relative path in both built bundles and source tests. */
export function resolveRepoPath(relativePath: string): string {
  const fromModule = fileURLToPath(new URL(`../../${relativePath}`, import.meta.url))
  if (existsSync(fromModule)) {
    return fromModule
  }
  return resolve(process.cwd(), relativePath)
}

function getRenderer(): Promise<Renderer> {
  if (!rendererPromise) {
    rendererPromise = (async () => {
      const renderer = new Renderer()
      const loaded = await Promise.all(
        FONT_SPECS.map(async (spec) => ({
          name: spec.name,
          data: await readFile(resolveRepoPath(spec.relativePath)),
        })),
      )
      await Promise.all(loaded.map((font) => renderer.registerFont(font)))
      return renderer
    })()
  }
  return rendererPromise
}

/** Builds a cohesive dark palette tinted around an oklch/hsl hue angle. */
export function buildPalette(rawHue: number | undefined): CardPalette {
  const hue = Math.round((((rawHue ?? DEFAULT_HUE) % 360) + 360) % 360)
  const secondaryHue = (hue + 140) % 360
  return {
    bg: `hsl(${hue}, 18%, 6%)`,
    glowPrimary: `radial-gradient(circle at 86% 14%, hsla(${hue}, 86%, 54%, 0.34), transparent 56%)`,
    glowSecondary: `radial-gradient(circle at 12% 92%, hsla(${secondaryHue}, 82%, 48%, 0.22), transparent 52%)`,
    panelBg: `hsla(${hue}, 22%, 9%, 0.62)`,
    panelBorder: `hsla(${hue}, 38%, 84%, 0.16)`,
    accent: `hsl(${hue}, 88%, 70%)`,
    accentBg: `hsla(${hue}, 72%, 52%, 0.14)`,
    accentBorder: `hsla(${hue}, 74%, 72%, 0.35)`,
    rule: `hsla(${hue}, 24%, 84%, 0.14)`,
    fg: '#f3f7f4',
    fgMuted: '#b7c3bb',
    fgFaint: '#839188',
  }
}

/** Selects display heading font size based on character count. */
export function pickTitleSize(title: string): number {
  if (title.length <= 20) {
    return 72
  }
  if (title.length <= 42) {
    return 56
  }
  if (title.length <= 68) {
    return 46
  }
  return 40
}

/** Clamps and normalizes card descriptions to fit cleanly inside 1200x630 cards. */
export function clampDescription(raw: string): string {
  const normalized = raw.trim().replaceAll(/\s+/gu, ' ')
  if (normalized.length <= MAX_DESCRIPTION_CHARS) {
    return normalized
  }
  const sliced = normalized.slice(0, MAX_DESCRIPTION_CHARS - 1)
  const lastSpace = sliced.lastIndexOf(' ')
  const cut = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced
  return `${cut}…`
}

/** Renders the top eyebrow pill and right metadata row for an OG card. */
export function renderTopBar(
  palette: CardPalette,
  eyebrow: string,
  rightMeta: string,
  framedBadge = false,
): ContainerNode {
  return container({
    style: {
      display: 'flex',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
    },
    children: [
      container({
        style: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 18px',
          borderRadius: '999px',
          backgroundColor: framedBadge ? 'rgba(10, 12, 16, 0.72)' : palette.accentBg,
          border: `1px solid ${palette.accentBorder}`,
        },
        children: [
          container({
            style: {
              width: '10px',
              height: '10px',
              borderRadius: '999px',
              backgroundColor: palette.accent,
            },
          }),
          text(eyebrow, {
            fontFamily: 'JetBrains Mono',
            fontWeight: 700,
            fontSize: '18px',
            letterSpacing: '0.1em',
            color: palette.fg,
          }),
        ],
      }),
      framedBadge
        ? container({
            style: {
              display: 'flex',
              alignItems: 'center',
              padding: '9px 16px',
              borderRadius: '999px',
              backgroundColor: 'rgba(10, 12, 16, 0.72)',
              border: `1px solid ${palette.panelBorder}`,
            },
            children: [
              text(rightMeta, {
                fontFamily: 'JetBrains Mono',
                fontWeight: 600,
                fontSize: '17px',
                letterSpacing: '0.08em',
                color: palette.fg,
              }),
            ],
          })
        : text(rightMeta, {
            fontFamily: 'JetBrains Mono',
            fontWeight: 500,
            fontSize: '18px',
            letterSpacing: '0.06em',
            color: palette.fgFaint,
          }),
    ],
  })
}

/** Renders the bottom tag pills and attribution footer for an OG card. */
export function renderBottomBar(
  palette: CardPalette,
  tags: readonly string[],
  framed = false,
): ContainerNode {
  const visibleTags = tags
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, MAX_TAGS)

  return container({
    style: {
      display: 'flex',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      paddingTop: '24px',
      borderTop: `1px solid ${palette.rule}`,
    },
    children: [
      container({
        style: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: '10px',
        },
        children:
          visibleTags.length > 0
            ? visibleTags.map((tag) =>
                container({
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    padding: '7px 14px',
                    borderRadius: '999px',
                    backgroundColor: framed
                      ? 'rgba(10, 12, 16, 0.72)'
                      : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${palette.rule}`,
                  },
                  children: [
                    text(`#${tag}`, {
                      fontFamily: 'JetBrains Mono',
                      fontWeight: 500,
                      fontSize: '17px',
                      color: framed ? palette.fg : palette.fgMuted,
                    }),
                  ],
                }),
              )
            : [
                text('NOTES & ENGINEERING', {
                  fontFamily: 'JetBrains Mono',
                  fontWeight: 500,
                  fontSize: '17px',
                  letterSpacing: '0.08em',
                  color: palette.fgFaint,
                }),
              ],
      }),
      framed
        ? container({
            style: {
              display: 'flex',
              alignItems: 'center',
              padding: '7px 14px',
              borderRadius: '999px',
              backgroundColor: 'rgba(10, 12, 16, 0.72)',
              border: `1px solid ${palette.rule}`,
            },
            children: [
              text('Eric Schoffstall · contra.io', {
                fontFamily: 'JetBrains Mono',
                fontWeight: 600,
                fontSize: '18px',
                color: palette.fg,
              }),
            ],
          })
        : text('Eric Schoffstall · contra.io', {
            fontFamily: 'JetBrains Mono',
            fontWeight: 600,
            fontSize: '18px',
            color: palette.fgMuted,
          }),
    ],
  })
}

/** Renders a 1200x630 typographic gradient OG card node tree. */
export function buildTypographicCardTree(options: {
  hue?: number | undefined
  eyebrow: string
  rightMeta: string
  title: string
  description: string
  tags: readonly string[]
}): ContainerNode {
  const palette = buildPalette(options.hue)
  const titleSize = pickTitleSize(options.title)

  return container({
    style: {
      display: 'flex',
      width: '100%',
      height: '100%',
      padding: '28px',
      backgroundColor: palette.bg,
      backgroundImage: `${palette.glowPrimary}, ${palette.glowSecondary}`,
    },
    children: [
      container({
        style: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '44px 52px',
          borderRadius: '24px',
          backgroundColor: palette.panelBg,
          border: `1px solid ${palette.panelBorder}`,
        },
        children: [
          renderTopBar(palette, options.eyebrow, options.rightMeta),
          container({
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              width: '100%',
              marginTop: '8px',
              marginBottom: '8px',
            },
            children: [
              text(options.title, {
                fontFamily: 'Unbounded',
                fontWeight: 800,
                fontSize: `${titleSize}px`,
                lineHeight: 1.12,
                letterSpacing: '-0.025em',
                color: palette.fg,
              }),
              text(clampDescription(options.description), {
                fontFamily: 'Inter Tight',
                fontWeight: 400,
                fontSize: '26px',
                lineHeight: 1.38,
                color: palette.fgMuted,
                maxWidth: '940px',
              }),
            ],
          }),
          renderBottomBar(palette, options.tags),
        ],
      }),
    ],
  })
}

/** Renders a takumi node tree to a 1200x630 PNG buffer. */
export async function renderCardPng(
  node: ContainerNode,
  images?: OgImageSource[],
): Promise<Uint8Array> {
  const renderer = await getRenderer()
  const buffer = await renderer.render(node, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    format: 'png',
    dithering: 'ordered-bayer',
    ...(images && images.length > 0 ? { images } : {}),
  })
  return new Uint8Array(buffer)
}
