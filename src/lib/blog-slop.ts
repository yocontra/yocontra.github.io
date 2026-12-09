export const MAX_OG_DESCRIPTION_LENGTH = 150

export type SlopRule =
  | 'banned-phrase'
  | 'ai-template'
  | 'false-ease'
  | 'assistant-boilerplate'
  | 'no-em-dash'
  | 'exclamation-spam'
  | 'description-too-long'

export interface SlopFinding {
  file: string
  line: number
  rule: SlopRule
  match: string
  message: string
}

interface PatternSpec {
  rule: Exclude<SlopRule, 'exclamation-spam' | 'description-too-long'>
  pattern: RegExp
  message: string
}

interface ParsedFrontmatter {
  bodyStartLine: number
  title?: { value: string; line: number }
  description?: { value: string; line: number }
}

const PATTERN_SPECS: readonly PatternSpec[] = [
  {
    rule: 'banned-phrase',
    pattern:
      /\b(?:delve(?:s|d|ing)?|tapestry|testament|pivotal|paramount|multifaceted|synergy|utiliz(?:e|es|ed|ing|ation)|evolving landscape|ever-evolving|game-?changer|groundbreaking|revolutionary|revolutioniz(?:e|es|ed|ing)|cutting-edge|next-level|supercharg(?:e|es|ed|ing)|turbocharg(?:e|es|ed|ing)|seamlessly|seamless|effortlessly|effortless|bustling|realm|embark(?:s|ed|ing)?|foster(?:s|ed|ing)?|underscor(?:e|es|ed|ing)|beacon|navigate the complexities|in today'?s fast-paced|at the end of the day|it goes without saying|needless to say|serves as a|stands as a|in order to|due to the fact that|bigger unlock|true unlock|real unlock|table stakes)\b/giu,
    message: 'Cut inflated AI cliché or filler phrasing.',
  },
  {
    rule: 'ai-template',
    pattern:
      /(?:it'?s not just [^.,;!?]+,\s*it'?s|not just [^.,;!?]+,\s*but\b|isn'?t just [^.,;!?]+(?:—|--|,)\s*it'?s|in this (?:blog )?(?:post|article)\b|let'?s (?:dive in|explore|break down|unpack)\b|\bhere'?s the thing\b|\bthe truth is,|\byou have probably noticed\b|\bfast forward a year\b)/giu,
    message: 'Replace rhetorical AI template framing with direct concrete statements.',
  },
  {
    rule: 'false-ease',
    pattern: /\b(?:simply|obviously|just works)\b/giu,
    message: 'Cut false-ease modifiers ("simply", "obviously", "just works").',
  },
  {
    rule: 'assistant-boilerplate',
    pattern: /(?:certainly!|i hope this helps|\bfeel free to\b|\bhappy coding\b)/giu,
    message: 'Remove assistant chatbot boilerplate.',
  },
  {
    rule: 'no-em-dash',
    pattern: /—|\s--\s/gu,
    message: 'Replace em-dash stacks with commas, colons, parentheses, or separate sentences.',
  },
]

const FENCE_RE = /^\s*(?<fence>`{3,}|~{3,})/u
const FRONTMATTER_FIELD_RE = /^(?<key>[a-zA-Z0-9_-]+):\s*(?<raw>.*)$/u
const MDX_ESM_RE = /^\s*(?:import|export)\s+/u
const TABLE_RULE_RE = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$/u
const INLINE_CODE_RE = /`[^`]*`/gu
const MD_IMAGE_SIGIL_RE = /!\[/gu
const MD_LINK_URL_RE = /\]\([^)]+\)/gu
const URL_RE = /https?:\/\/\S+/gu
const QUOTED_SPEECH_RE = /"[^"\n]*"/gu
const JSX_TAG_RE = /<\/?[A-Za-z][^>\n]*>/gu
const DOUBLE_BANG_RE = /!!+/gu
const SINGLE_BANG_RE = /!/gu
const MAX_PROSE_BANGS = 2

function stripWrappingQuotes(raw: string): string {
  const trimmed = raw.trim()
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function parseFrontmatter(lines: readonly string[]): ParsedFrontmatter {
  if (lines[0]?.trim() !== '---') {
    return { bodyStartLine: 0 }
  }
  const result: ParsedFrontmatter = { bodyStartLine: 0 }
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (line.trim() === '---') {
      result.bodyStartLine = i + 1
      return result
    }
    const match = FRONTMATTER_FIELD_RE.exec(line)
    const key = match?.groups?.key
    const raw = match?.groups?.raw
    if (!(key && raw)) {
      continue
    }
    if (key === 'title') {
      result.title = { value: stripWrappingQuotes(raw), line: i + 1 }
    } else if (key === 'description') {
      result.description = { value: stripWrappingQuotes(raw), line: i + 1 }
    }
  }
  return result
}

function stripProseNoise(line: string, isMdx: boolean): string {
  if (TABLE_RULE_RE.test(line)) {
    return ''
  }
  let cleaned = line
    .replaceAll(INLINE_CODE_RE, ' ')
    .replaceAll(MD_IMAGE_SIGIL_RE, '[')
    .replaceAll(MD_LINK_URL_RE, ']')
    .replaceAll(URL_RE, ' ')
    .replaceAll(QUOTED_SPEECH_RE, ' ')
  if (isMdx) {
    cleaned = cleaned.replaceAll(JSX_TAG_RE, ' ')
  }
  return cleaned
}

function scanTextLine(
  file: string,
  lineNumber: number,
  text: string,
  findings: SlopFinding[],
): void {
  for (const spec of PATTERN_SPECS) {
    const regex = new RegExp(spec.pattern.source, spec.pattern.flags)
    for (const match of text.matchAll(regex)) {
      findings.push({
        file,
        line: lineNumber,
        rule: spec.rule,
        match: match[0],
        message: spec.message,
      })
    }
  }
}

function scanFrontmatter(
  frontmatter: ParsedFrontmatter,
  file: string,
  findings: SlopFinding[],
): void {
  if (frontmatter.title) {
    scanTextLine(file, frontmatter.title.line, frontmatter.title.value, findings)
  }
  if (frontmatter.description) {
    scanTextLine(file, frontmatter.description.line, frontmatter.description.value, findings)
    if (frontmatter.description.value.length > MAX_OG_DESCRIPTION_LENGTH) {
      findings.push({
        file,
        line: frontmatter.description.line,
        rule: 'description-too-long',
        match: `${frontmatter.description.value.length} chars`,
        message: `Keep description within ${MAX_OG_DESCRIPTION_LENGTH} chars so social OG cards do not truncate.`,
      })
    }
  }
}

/** Audits a Markdown or MDX blog post for AI clichés, filler, em-dash clutter, and long OG descriptions. */
export function auditBlogPostProse(source: string, file: string): SlopFinding[] {
  const findings: SlopFinding[] = []
  const lines = source.split('\n')
  const frontmatter = parseFrontmatter(lines)
  scanFrontmatter(frontmatter, file, findings)

  const isMdx = file.endsWith('.mdx')
  let activeFence: string | undefined
  const bangLines: number[] = []

  for (let index = frontmatter.bodyStartLine; index < lines.length; index++) {
    const rawLine = lines[index] ?? ''
    const lineNumber = index + 1
    const fenceMatch = FENCE_RE.exec(rawLine)
    const fenceToken = fenceMatch?.groups?.fence

    if (fenceToken) {
      if (!activeFence) {
        activeFence = fenceToken[0]
      } else if (fenceToken[0] === activeFence) {
        activeFence = undefined
      }
      continue
    }
    if (activeFence || (isMdx && MDX_ESM_RE.test(rawLine))) {
      continue
    }

    const prose = stripProseNoise(rawLine, isMdx)
    scanTextLine(file, lineNumber, prose, findings)

    for (const match of prose.matchAll(DOUBLE_BANG_RE)) {
      findings.push({
        file,
        line: lineNumber,
        rule: 'exclamation-spam',
        match: match[0],
        message: 'Avoid repeated exclamation marks.',
      })
    }
    for (const _ of prose.matchAll(SINGLE_BANG_RE)) {
      bangLines.push(lineNumber)
    }
  }

  if (bangLines.length > MAX_PROSE_BANGS) {
    findings.push({
      file,
      line: bangLines[MAX_PROSE_BANGS] ?? 1,
      rule: 'exclamation-spam',
      match: `${bangLines.length} exclamation marks`,
      message: `Limit prose exclamation marks to at most ${MAX_PROSE_BANGS} per post.`,
    })
  }

  return findings
}
