import type { ReactNode } from 'react'
import { IconSvg, type SvgAttrs, type SvgShape } from '../../../shared/ui/svgParts.tsx'

const WS_RE = /\s+/u
const ATTRS: Record<string, keyof SvgAttrs> = {
  sw: 'strokeWidth',
  fo: 'fillOpacity',
  so: 'strokeOpacity',
  lj: 'strokeLinejoin',
  lc: 'strokeLinecap',
}
const NUM_ATTRS = new Set(['sw', 'fo', 'so'])

function parseAttrs(raw: string | undefined, base: SvgAttrs): SvgAttrs {
  if (!raw) {
    return base
  }
  const out: Record<string, string | number> = { ...(base as Record<string, string | number>) }
  for (const tok of raw.trim().split(WS_RE)) {
    const eq = tok.indexOf('=')
    if (eq <= 0) {
      continue
    }
    const [k, v] = [tok.slice(0, eq), tok.slice(eq + 1)]
    if (k === 'da') {
      out.strokeDasharray = v.replaceAll('_', ' ')
    } else if (ATTRS[k]) {
      out[ATTRS[k]] = NUM_ATTRS.has(k) ? Number(v) : v
    }
  }
  return out as SvgAttrs
}

const fs = (f: string | undefined, s: string | undefined, kv: string | undefined): SvgAttrs =>
  parseAttrs(kv, {
    ...(f && f !== '-' ? { fill: f } : {}),
    ...(s && s !== '-' ? { stroke: s, strokeWidth: 1.2 } : {}),
  })

/** Compact line-per-shape SVG decoder: `op | geom | fill_or_stroke | stroke_or_sw | kv` */
export const parseSvgText = (text: string): readonly SvgShape[] => {
  const out: SvgShape[] = []
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line) {
      continue
    }
    const [op, g, a, b, c] = line.split('|').map((s) => s.trim())
    const n = g.split(WS_RE).map(Number)
    if (op === 'pf') {
      out.push(['p', g, fs(a, b, c)])
    } else if (op === 'ps') {
      const sw = b && b !== '-' ? Number(b) : 1.6
      out.push(['p', g, parseAttrs(c, { stroke: a, strokeWidth: sw, strokeLinecap: 'round' })])
    } else if (op === 'c') {
      out.push(['c', n[0], n[1], n[2], fs(a, b, c)])
    } else if (op === 'r') {
      out.push(['r', n[0], n[1], n[2], n[3], n[4], fs(a, b, c)])
    } else if (op === 'e') {
      out.push(['e', n[0], n[1], n[2], n[3], fs(a, b, c)])
    } else if (op === 'l') {
      const sw = b && b !== '-' ? Number(b) : 1.4
      out.push(['l', n[0], n[1], n[2], n[3], parseAttrs(c, { stroke: a, strokeWidth: sw })])
    } else if (op === 'pg') {
      out.push(['pg', g, fs(a, b, c)])
    }
  }
  return out
}

export const svg = (strings: TemplateStringsArray, ...vals: readonly (string | number)[]) =>
  parseSvgText(String.raw({ raw: strings }, ...vals))

export function svgMap<K extends string>(
  strings: TemplateStringsArray,
  ...vals: readonly (string | number)[]
): Record<K, readonly SvgShape[]> {
  const out: Record<string, readonly SvgShape[]> = {}
  for (const block of String.raw({ raw: strings }, ...vals).split('===\n')) {
    const nl = block.indexOf('\n')
    if (nl > 0) {
      out[block.slice(0, nl).trim()] = parseSvgText(block.slice(nl + 1))
    }
  }
  return out as Record<K, readonly SvgShape[]>
}

type GradStops = string | readonly (readonly [string, string, number?])[]

export function RadGrad({
  id,
  pos = ['50%', '35%', '60%'],
  stops,
}: {
  id: string
  pos?: readonly [string, string, string]
  stops: GradStops
}) {
  const rows: readonly (readonly [string, string, number?])[] =
    typeof stops === 'string'
      ? stops.split(';').map((row) => {
          const [o, c, op] = row.split(',')
          return [o, c, op === undefined ? undefined : Number(op)]
        })
      : stops
  return (
    <radialGradient id={id} cx={pos[0]} cy={pos[1]} r={pos[2]}>
      {rows.map(([offset, stopColor, stopOpacity]) => (
        <stop key={offset} offset={offset} stopColor={stopColor} stopOpacity={stopOpacity} />
      ))}
    </radialGradient>
  )
}

export function BoxIcon({
  size,
  vb = '0 0 32 32',
  shapes,
  className = 'shrink-0',
  defs,
}: {
  size: number | string
  vb?: string
  shapes: readonly SvgShape[]
  className?: string
  defs?: ReactNode
}) {
  return <IconSvg size={size} viewBox={vb} className={className} defs={defs} shapes={shapes} />
}
