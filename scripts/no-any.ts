/**
 * Type-hygiene gate: no `any` type keywords in the TypeScript sources. `unknown` (or a recursive
 * `JsonValue`) is the correct type for untrusted JSON, so it is allowed where a value genuinely
 * has no known shape yet.
 */

import { readFile } from 'node:fs/promises'
import { Glob } from 'bun'
import ts from 'typescript'

const SCANNED = ['src', 'api', 'tools', 'scripts', 'tests']

interface Finding {
  readonly file: string
  readonly line: number
  readonly column: number
}

const findings: Finding[] = []

for (const root of SCANNED) {
  for (const relative of new Glob('**/*.{ts,tsx}').scanSync(root)) {
    const file = `${root}/${relative}`
    const text = await readFile(file, 'utf8')
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )
    const visit = (node: ts.Node): void => {
      if (node.kind === ts.SyntaxKind.AnyKeyword) {
        const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source))
        findings.push({ file, line: line + 1, column: character + 1 })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
}

if (findings.length > 0) {
  for (const finding of findings) {
    console.error(`${finding.file}:${finding.line}:${finding.column} any`)
  }
  console.error(
    `\n${findings.length} \`any\` keyword(s). Name the real type, or use \`unknown\` for untrusted JSON.`,
  )
  process.exit(1)
}

console.log('type hygiene: no any')
