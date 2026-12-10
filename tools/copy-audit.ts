/**
 * Copy audit for out west: pulls the player-facing strings out of the game's source and flags the
 * copy rules they break. Re-runnable; no server needed.
 *
 *   bun tools/copy-audit.ts                 # summary + every violation
 *   bun tools/copy-audit.ts --list          # the whole inventory (file:line, kind, text)
 *   bun tools/copy-audit.ts --json          # machine-readable inventory + violations
 *   bun tools/copy-audit.ts --file=ui/daily # only files whose path contains this
 *   bun tools/copy-audit.ts --strict        # exit 1 when anything is flagged
 *   bun tools/copy-audit.ts --root=/old/tree # audit another checkout (before/after counts)
 *
 * What counts as copy: string and template literals in `src/experiments/out-west` (not the classic
 * game, tests or dev tools) and the out west pages that read as words (two or more words, or one
 * capitalised word handed to the DOM), plus the API's `error`/`message` texts. Templates are read
 * with each `${…}` as `{}`. Strings that are clearly code (class lists, selectors, CSS, URLs,
 * event names) are dropped.
 *
 * Each string is functional (rules, rewards, buttons, errors, HUD) unless it sits in a flavour spot:
 * outlaw dialogue and voice lines (spoken; captions must match the audio, so they are listed but
 * never flagged), or a flavour key such as a Gazette headline or an outlaw's epithet.
 *
 * Rules: at most 12 words per sentence (functional only), no semicolons, no em dashes, no ISO dates,
 * no "+$" inside a sentence, and no idioms from the banned list in functional copy.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

const ROOT =
  process.argv.find((a) => a.startsWith('--root='))?.slice(7) ?? join(import.meta.dir, '..')
const GAME = 'src/experiments/out-west'
const PAGES = 'src/pages/experiments/out-west'
const API = 'api/src'

const arg = (k: string): string | null =>
  process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? null
const list = process.argv.includes('--list')
const json = process.argv.includes('--json')
const strict = process.argv.includes('--strict')
const only = arg('file')

/** Not player-facing: dev tools, audits and the debug overlay. */
const SKIP_FILES = [
  /\.test\.ts$/u,
  /audit\.ts$/u,
  /\/ui\/perf\.ts$/u,
  /\.worker\.ts$/u,
  /classic/u,
  // 3D scene code: asset, bone and material names, painted signage
  /out-west\/(?:scene|engine|ffa\/scene)\//u,
  /d1-fake\.ts$/u,
  /fake-clock\.ts$/u,
]
/** Spoken lines: the captions must match the audio word for word, so they are never rewritten. */
const VOICED_FILES = [/audio\/voices\.ts$/u, /data\/roster-(?:early|late)\.ts$/u]

const TS_OR_ASTRO_EXT_RE = /\.(?:ts|astro)$/u
const ASCII_LETTER_RE = /[A-Za-z]/u
const SHADER_OR_MARKUP_RE = /gl_|void main|uniform |varying |#include|vec[234]\(|<\/?[a-z]+[ >]/u
const URL_OR_PATH_RE = /^(?:https?:|\/|\.\/|\.\.\/|#|data:|blob:|wss?:)/u
const CSS_BLOCK_END_RE = /[{};]\s*$/u
const CSS_DECL_RE = /:\s*[^ ]+;/u
const CSS_UNITS_RE =
  /var\(--|\bpx\b|rgba?\(|translate|cubic-bezier|\d(?:px|rem|em|vh|vw|ms|s)\b.*\d(?:px|rem|em)/u
const CSS_VALUE_RE = /^[a-z-]+\s*:|^[\d.]|var\(|rgba?\(|translate|cubic-bezier/u
const WHITESPACE_RE = /\s+/gu
const IDENT_TOKEN_RE = /^[a-z0-9_:.[\]=-]+$/u
const PLACEHOLDER_ONLY_RE = /^\{\}$/u
const IDENTIFIER_NAME_RE = /^[A-Z0-9_]+$|^[a-z]+[A-Z][A-Za-z0-9]*$/u
const SELECTOR_RE = /^[.#[]?[a-z][\w-]*(?:[.#[:>][\w\-=" \]]*)+$/u
const TWO_LOWER_WORDS_RE = / [a-z]+ [a-z]+/u
const TWO_LETTERS_RE = /[A-Za-z]{2}/u
const ONE_WORD_COPY_RE = /^[A-Z$+…][a-z’']/u
const CODE_CALLEE_RE =
  /console\.|querySelector|addEventListener|setAttribute|classList|getElementById|import|fetch|Error$|\.get$|\.has$|\.startsWith|\.includes|\.endsWith|\.split|\.replace|\.match|\.test|getItem|setItem|removeItem|setProperty|matchMedia|createElement|postMessage|\.send$|dispatch|emit|track|play|cue|sfx|load|asset/u
const EL_CALLEE_RE = /(?:^|\.)el$/u
const DOM_PROP_RE = /textContent|innerText|title|placeholder|ariaLabel|label/u
const DAY_EXPR_RE = /(?:^|\.)day$/u
const API_ERROR_CALL_RE = /\b(?:error|fail|refuse|deny|reject)\(/u
const FRONTMATTER_RE = /^---\n(?<fm>[\s\S]*?)\n---/u
const ASTRO_ATTR_RE = /\b(?:title|description|aria-label|placeholder|alt)="(?<text>[^"]+)"/gu
const SCRIPT_STYLE_RE = /<(?<tag>script|style)[\s\S]*?<\/\k<tag>>/gu
const NON_NEWLINE_RE = /[^\n]/gu
const ASTRO_TEXT_RE = />(?<text>[^<>{}]*[A-Za-z][^<>{}]*)</gu
const SENTENCE_SPLIT_RE = /(?<=[.!?…])\s+|\s·\s|\n/u
const WORD_TOKEN_RE = /[A-Za-z0-9{]/u
const ISO_DATE_RE = /\b\d{4}-\d{2}-\d{2}\b/u
const DAY_PLACEHOLDER_RE = /\{day\}/u
const MID_SENTENCE_PLUS_DOLLAR_RE = /\S\s+\+\$|\S\s+\+\{\}(?= and| XP)/u
const LOWER_PLUS_DOLLAR_RE = /[a-z] \+\$/u
const RULE_SUMMARY_RE = / \(\d+ words\)|"[^"]+"/u
const NEWLINE_RE = /\n/gu
/** Keys whose values may carry flavour (titles, headlines, epithets, taunts, dialogue). */
const FLAVOUR_KEYS = new Set([
  'headline',
  'epithet',
  'taunt',
  'taunts',
  'quote',
  'line',
  'lines',
  'bark',
  'barks',
  'intro',
  'outro',
  'boast',
  'lament',
  'nickname',
  'masthead',
  'kicker',
  'flavour',
  'flavor',
])

/** Idioms that confuse a first-time player when they sit in rules, buttons or errors. */
const IDIOMS = [
  'ride out',
  'saddle up',
  'saddling up',
  'sit on your hands',
  'stood a round',
  'line went dead',
  'line dropped',
  'hang up your hat',
  'much obliged',
  'asking around',
  'partner',
  'hit the trail',
  'ride for',
  'rides in',
  'booked to your ledger',
  'mosey',
  'reckon',
  'yonder',
  'hightail',
]

type Kind = 'functional' | 'flavour' | 'voiced'
interface Item {
  file: string
  line: number
  kind: Kind
  text: string
}
interface Violation extends Item {
  rule: string
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, name)
    if (statSync(join(ROOT, rel)).isDirectory()) {
      walk(rel, out)
    } else if (TS_OR_ASTRO_EXT_RE.test(name) && !SKIP_FILES.some((r) => r.test(rel))) {
      out.push(rel)
    }
  }
}

/** Code, not copy: class lists, selectors, CSS, URLs, keys, event and asset names. */
function isCode(s: string): boolean {
  const t = s.trim()
  if (t.length < 2 || !ASCII_LETTER_RE.test(t)) {
    return true
  }
  // shader source and inline markup
  if (SHADER_OR_MARKUP_RE.test(t) || URL_OR_PATH_RE.test(t)) {
    return true
  }
  if (CSS_BLOCK_END_RE.test(t) && CSS_DECL_RE.test(t)) {
    return true
  }
  if (CSS_UNITS_RE.test(t)) {
    return CSS_VALUE_RE.test(t)
  }
  // all tokens look like identifiers: "ow-tile ow-tile-daily", "pointerdown", "fog no-bell"
  if (t.split(WHITESPACE_RE).every((w) => IDENT_TOKEN_RE.test(w) || PLACEHOLDER_ONLY_RE.test(w))) {
    return true
  }
  if (IDENTIFIER_NAME_RE.test(t)) {
    return true
  }
  // selectors and attribute queries
  return SELECTOR_RE.test(t) && !TWO_LOWER_WORDS_RE.test(t)
}

function isCopy(s: string, toDom: boolean): boolean {
  if (isCode(s)) {
    return false
  }
  const words = s.trim().split(WHITESPACE_RE)
  if (words.length >= 2) {
    return TWO_LETTERS_RE.test(s)
  }
  // one word: only when it's handed to the DOM and reads as a word ("Back", "Equip")
  return toDom && ONE_WORD_COPY_RE.test(s.trim())
}

/** A call that writes text into the page: el(tag, cls, parent, TEXT), button(row, TEXT), … */
const DOM_CALLS = new Set([
  'el',
  'button',
  'status',
  'toast',
  'notice',
  'chip',
  'row',
  'label',
  'setText',
  'statusLine',
  'panelSheet',
  'confirm',
  'say',
  'banner',
])

function enclosingKey(node: ts.Node): string | null {
  let n: ts.Node | undefined = node.parent
  for (let depth = 0; n && depth < 4; depth++, n = n.parent) {
    if (ts.isPropertyAssignment(n) || ts.isVariableDeclaration(n) || ts.isPropertyDeclaration(n)) {
      const name = n.name
      return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : null
    }
  }
  return null
}

function isSyntaxCodeParent(node: ts.Node, p: ts.Node): boolean {
  if (
    ts.isImportDeclaration(p) ||
    ts.isExportDeclaration(p) ||
    ts.isLiteralTypeNode(p) ||
    ts.isElementAccessExpression(p) ||
    ts.isCaseClause(p)
  ) {
    return true
  }
  if (ts.isPropertyAssignment(p) && p.name === node) {
    return true
  }
  return (
    ts.isBinaryExpression(p) &&
    (p.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      p.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken)
  )
}

function codeContext(node: ts.Node): boolean {
  const p = node.parent
  if (!p) {
    return true
  }
  if (isSyntaxCodeParent(node, p)) {
    return true
  }
  if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
    const callee = p.expression.getText()
    if (CODE_CALLEE_RE.test(callee)) {
      return true
    }
    // el(tag, cls, …): the first two arguments are a tag and a class list
    if (EL_CALLEE_RE.test(callee) && (p.arguments?.indexOf(node as ts.Expression) ?? 0) < 3) {
      return true
    }
  }
  return false
}

function domSink(node: ts.Node): boolean {
  const p = node.parent
  if (!p) {
    return false
  }
  if (ts.isCallExpression(p)) {
    const name = p.expression.getText().split('.').pop() ?? ''
    return DOM_CALLS.has(name)
  }
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return DOM_PROP_RE.test(p.left.getText())
  }
  if (ts.isPropertyAssignment(p) || ts.isConditionalExpression(p) || ts.isReturnStatement(p)) {
    return true
  }
  return ts.isArrayLiteralExpression(p)
}

function templateText(node: ts.TemplateExpression): string {
  let s = node.head.text
  for (const span of node.templateSpans) {
    const inner = span.expression
    // a nested literal ("${cond ? 'a' : 'b'}") stays a placeholder; it's audited on its own
    s += DAY_EXPR_RE.test(inner.getText()) ? '{day}' : '{}'
    s += span.literal.text
  }
  return s
}

function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }
  if (ts.isTemplateExpression(node)) {
    return templateText(node)
  }
  return null
}

function classifyCopyKind(file: string, key: string | null, voiced: boolean): Kind {
  if (voiced) {
    return 'voiced'
  }
  if (key && FLAVOUR_KEYS.has(key)) {
    return 'flavour'
  }
  if (file.endsWith('data/gazette.ts') && key !== 'body') {
    return 'flavour'
  }
  return 'functional'
}

function isApiCopyNode(node: ts.Node, key: string | null, api: boolean): boolean {
  if (!api || key === 'error' || key === 'message') {
    return true
  }
  return API_ERROR_CALL_RE.test(node.parent.getText().slice(0, 40))
}

function scanTs(file: string, source: string, out: Item[]): void {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const voiced = VOICED_FILES.some((r) => r.test(file))
  const api = file.startsWith(API)
  const visit = (node: ts.Node): void => {
    const text = literalText(node)
    if (text !== null && !codeContext(node)) {
      const key = enclosingKey(node)
      if (isApiCopyNode(node, key, api) && isCopy(text, domSink(node))) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart())
        out.push({ file, line: line + 1, kind: classifyCopyKind(file, key, voiced), text })
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

/** .astro pages: the frontmatter as TS, then the text and the title/description/aria attributes. */
function scanAstro(file: string, source: string, out: Item[]): void {
  const fm = FRONTMATTER_RE.exec(source)
  if (fm?.groups?.fm) {
    scanTs(file, fm.groups.fm, out)
  }
  const body = fm ? source.slice(fm[0].length) : source
  const lineOf = (i: number): number =>
    source.slice(0, i + (fm?.[0].length ?? 0)).split('\n').length
  for (const m of body.matchAll(ASTRO_ATTR_RE)) {
    const attrText = m.groups?.text
    if (attrText && isCopy(attrText, true)) {
      out.push({ file, line: lineOf(m.index ?? 0), kind: 'functional', text: attrText })
    }
  }
  const stripped = body.replace(SCRIPT_STYLE_RE, (s) => s.replace(NON_NEWLINE_RE, ' '))
  for (const m of stripped.matchAll(ASTRO_TEXT_RE)) {
    const t = (m.groups?.text ?? '').replace(WHITESPACE_RE, ' ').trim()
    if (t && isCopy(t, true)) {
      out.push({ file, line: lineOf(m.index ?? 0), kind: 'functional', text: t })
    }
  }
}

function sentences(text: string): string[] {
  return text
    .split(SENTENCE_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean)
}

function checkFunctionalCopy(text: string, flag: (rule: string) => void): void {
  for (const s of sentences(text)) {
    const words = s.split(WHITESPACE_RE).filter((w) => WORD_TOKEN_RE.test(w)).length
    if (words > 12) {
      flag(`long sentence (${words} words)`)
      break
    }
  }
  const lower = text.toLowerCase()
  for (const idiom of IDIOMS) {
    if (lower.includes(idiom)) {
      flag(`idiom "${idiom}"`)
    }
  }
}

function check(item: Item): Violation[] {
  if (item.kind === 'voiced') {
    return []
  }
  const v: Violation[] = []
  const flag = (rule: string): void => {
    v.push({ ...item, rule })
  }
  const t = item.text
  if (item.kind === 'functional') {
    checkFunctionalCopy(t, flag)
  }
  if (t.includes(';')) {
    flag('semicolon')
  }
  if (t.includes('—')) {
    flag('em dash')
  }
  if (ISO_DATE_RE.test(t) || DAY_PLACEHOLDER_RE.test(t)) {
    flag('ISO date')
  }
  if (MID_SENTENCE_PLUS_DOLLAR_RE.test(t) || LOWER_PLUS_DOLLAR_RE.test(t)) {
    flag('"+$" mid-sentence')
  }
  return v
}

const files: string[] = []
for (const dir of [GAME, PAGES, API]) {
  walk(dir, files)
}
const items: Item[] = []
for (const file of files.filter((f) => !only || f.includes(only))) {
  const source = readFileSync(join(ROOT, file), 'utf8')
  if (file.endsWith('.astro')) {
    scanAstro(file, source, items)
  } else {
    scanTs(file, source, items)
  }
}
const violations = items.flatMap(check)
const byRule = new Map<string, number>()
for (const x of violations) {
  const rule = x.rule.replace(RULE_SUMMARY_RE, (m) => (m.startsWith(' (') ? '' : '*'))
  byRule.set(rule, (byRule.get(rule) ?? 0) + 1)
}
const kinds = { functional: 0, flavour: 0, voiced: 0 }
for (const i of items) {
  kinds[i.kind]++
}

if (json) {
  console.log(JSON.stringify({ items, violations, byRule: Object.fromEntries(byRule) }, null, 2))
} else {
  const where = (i: Item): string =>
    `${relative(GAME, i.file).startsWith('..') ? i.file : relative(GAME, i.file)}:${i.line}`
  if (list) {
    for (const i of items) {
      console.log(`${where(i)}\t${i.kind}\t${i.text.replace(NEWLINE_RE, '\\n')}`)
    }
    console.log('')
  }
  for (const x of violations) {
    console.log(`${where(x)}\t${x.rule}\t${x.text.replace(NEWLINE_RE, '\\n')}`)
  }
  console.log(
    `\n${items.length} strings (${kinds.functional} functional, ${kinds.flavour} flavour, ${kinds.voiced} voiced) in ${new Set(items.map((i) => i.file)).size} files`,
  )
  console.log(
    `${violations.length} violations in ${new Set(violations.map((x) => `${x.file}:${x.line}`)).size} strings`,
  )
  for (const [rule, n] of [...byRule].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${rule}`)
  }
}
process.exit(strict && violations.length > 0 ? 1 : 0)
