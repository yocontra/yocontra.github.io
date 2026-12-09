/** Blog editorial hygiene gate: enforces humanized prose and rejects AI clichés across posts. */

import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { Glob } from 'bun'
import { auditBlogPostProse, type SlopFinding } from '../src/lib/blog-slop.ts'

const BLOG_DIR = 'src/content/blog'
const DOC_FILES = new Set(['AGENTS.md', 'CLAUDE.md', 'README.md'])

const findings: SlopFinding[] = []
let scanned = 0

for (const relative of new Glob('*.{md,mdx}').scanSync(BLOG_DIR)) {
  if (DOC_FILES.has(relative)) {
    continue
  }
  const file = `${BLOG_DIR}/${relative}`
  const source = await readFile(file, 'utf8')
  findings.push(...auditBlogPostProse(source, file))
  scanned++
}

if (findings.length > 0) {
  for (const finding of findings) {
    console.error(
      `${finding.file}:${finding.line} [${finding.rule}] "${finding.match}" — ${finding.message}`,
    )
  }
  console.error(`\n${findings.length} blog prose issue(s) found. Run through the humanizer skill.`)
  process.exit(1)
}

console.log(`blog prose hygiene: clean (${scanned} posts)`)
