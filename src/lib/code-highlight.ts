export type HighlightLang = 'ts' | 'css'

const TS_KEYWORDS = new Set([
  'async',
  'await',
  'boolean',
  'const',
  'else',
  'export',
  'false',
  'from',
  'function',
  'if',
  'import',
  'interface',
  'let',
  'new',
  'null',
  'number',
  'return',
  'string',
  'throw',
  'true',
  'type',
  'undefined',
  'var',
  'void',
])

const CONTRACT_RE = /^\/\/@[^\n]*/u
const LINE_COMMENT_RE = /^\/\/[^\n]*/u
const BLOCK_COMMENT_RE = /^\/\*[\s\S]*?\*\//u
const STRING_RE = /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/u
const CSS_NUM_RE = /^\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms)?\b/u
const TS_NUM_RE = /^\d+(?:\.\d+)?\b/u
const CSS_PROP_RE = /^[a-z-]+(?=\s*:)/u
const CSS_SELECTOR_RE = /^[.#][a-zA-Z_-][\w-]*/u
const JSX_TAG_RE = /^<\/?[A-Za-z][A-Za-z0-9.]*/u
const IDENT_RE = /^[A-Za-z_$][\w$]*/u
const CALL_AHEAD_RE = /^\s*\(/u
const TS_OP_RE = /^(?:===|!==|==|!=|>=|<=|=>|&&|\|\||\.\.\.|[+\-*/%=<>!&|?:])/u
const CSS_OP_RE = /^[:;,{}()]/u
const WS_RE = /^\s+/u
const ESCAPE_RE = /[&<>]/gu

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
}

function escapeHtml(text: string): string {
  return text.replace(ESCAPE_RE, (ch) => HTML_ESCAPES[ch] ?? ch)
}

function span(cls: string, text: string): string {
  return `<span class="${cls}">${escapeHtml(text)}</span>`
}

interface TokenMatch {
  readonly html: string
  readonly length: number
}

function matchCommon(rest: string): TokenMatch | null {
  const ws = WS_RE.exec(rest)
  if (ws) {
    return { html: escapeHtml(ws[0]), length: ws[0].length }
  }
  const block = BLOCK_COMMENT_RE.exec(rest)
  if (block) {
    return { html: span('tok-cmt', block[0]), length: block[0].length }
  }
  const str = STRING_RE.exec(rest)
  if (str) {
    return { html: span('tok-str', str[0]), length: str[0].length }
  }
  return null
}

function matchCssToken(rest: string): TokenMatch {
  const common = matchCommon(rest)
  if (common) {
    return common
  }
  const selector = CSS_SELECTOR_RE.exec(rest)
  if (selector) {
    return { html: span('tok-tag', selector[0]), length: selector[0].length }
  }
  const prop = CSS_PROP_RE.exec(rest)
  if (prop) {
    return { html: span('tok-prop', prop[0]), length: prop[0].length }
  }
  const num = CSS_NUM_RE.exec(rest)
  if (num) {
    return { html: span('tok-num', num[0]), length: num[0].length }
  }
  const op = CSS_OP_RE.exec(rest)
  if (op) {
    return { html: escapeHtml(op[0]), length: op[0].length }
  }
  const ident = IDENT_RE.exec(rest)
  if (ident) {
    return { html: span('tok-str', ident[0]), length: ident[0].length }
  }
  const ch = rest[0] ?? ''
  return { html: escapeHtml(ch), length: ch.length }
}

function matchTsIdent(rest: string, prevChar: string): TokenMatch | null {
  const ident = IDENT_RE.exec(rest)
  if (!ident) {
    return null
  }
  const word = ident[0]
  if (TS_KEYWORDS.has(word)) {
    return { html: span('tok-kw', word), length: word.length }
  }
  const after = rest.slice(word.length)
  if (CALL_AHEAD_RE.test(after)) {
    return { html: span('tok-fn', word), length: word.length }
  }
  if (prevChar === '.') {
    return { html: span('tok-prop', word), length: word.length }
  }
  return { html: escapeHtml(word), length: word.length }
}

function matchTsCommentOrTag(rest: string): TokenMatch | null {
  const contract = CONTRACT_RE.exec(rest)
  if (contract) {
    return { html: span('tok-contract', contract[0]), length: contract[0].length }
  }
  const comment = LINE_COMMENT_RE.exec(rest)
  if (comment) {
    return { html: span('tok-cmt', comment[0]), length: comment[0].length }
  }
  const tag = JSX_TAG_RE.exec(rest)
  if (tag) {
    const raw = tag[0]
    const prefix = raw.startsWith('</') ? '</' : '<'
    return {
      html: `${escapeHtml(prefix)}${span('tok-tag', raw.slice(prefix.length))}`,
      length: raw.length,
    }
  }
  return null
}

function matchTsToken(rest: string, prevChar: string): TokenMatch {
  const common = matchCommon(rest)
  if (common) {
    return common
  }
  const special = matchTsCommentOrTag(rest)
  if (special) {
    return special
  }
  const num = TS_NUM_RE.exec(rest)
  if (num) {
    return { html: span('tok-num', num[0]), length: num[0].length }
  }
  const ident = matchTsIdent(rest, prevChar)
  if (ident) {
    return ident
  }
  const op = TS_OP_RE.exec(rest)
  if (op) {
    return { html: span('tok-op', op[0]), length: op[0].length }
  }
  const ch = rest[0] ?? ''
  return { html: escapeHtml(ch), length: ch.length }
}

/**
 * Highlights TypeScript/TSX (including `//@` contracts) or CSS using classes
 * matching Shiki's `github-dark-default` palette. Always HTML-escapes input.
 */
export function highlightCode(source: string, lang: HighlightLang = 'ts'): string {
  let out = ''
  let i = 0
  while (i < source.length) {
    const rest = source.slice(i)
    const prevChar = i > 0 ? (source[i - 1] ?? '') : ''
    const token = lang === 'css' ? matchCssToken(rest) : matchTsToken(rest, prevChar)
    out += token.html
    i += Math.max(1, token.length)
  }
  return out
}
