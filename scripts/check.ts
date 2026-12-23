// Verification gate (pre-push, CI, deploy). Scopes static checks and tests to changed files
// relative to the upstream/base branch unless `--all` is passed or global config files changed.

import { existsSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { spawn, spawnSync } from 'bun'
import { planChecks, type Stage } from './check-scope.ts'

/** Static stages share a few cores; the test workers keep the rest. */
const FULL_STATIC_CONCURRENCY = 4
const ASSET_CONCURRENCY = 3

const env = { ...process.env, PATH: `${process.cwd()}/node_modules/.bin:${process.env.PATH}` }
const started = performance.now()
const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)}s`

function gitLines(args: readonly string[]): string[] | null {
  const result = spawnSync(['git', ...args])
  if (result.exitCode !== 0) {
    return null
  }
  return result.stdout
    .toString()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function resolveBaseRef(explicitBase?: string): string | null {
  const candidates = [explicitBase, process.env.CHECK_BASE, '@{upstream}', 'origin/master']
  for (const candidate of candidates) {
    if (!candidate) {
      continue
    }
    const probe = spawnSync(['git', 'rev-parse', '--verify', '--quiet', candidate])
    if (probe.exitCode === 0) {
      return candidate
    }
  }
  return null
}

function detectChangedFiles(
  all: boolean,
  explicitBase?: string,
): {
  files: string[] | null
  source: string
} {
  if (all) {
    return { files: null, source: '--all' }
  }
  const envFiles = process.env.CHECK_FILES
  if (envFiles && envFiles.trim().length > 0) {
    const files = [
      ...new Set(
        envFiles
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ]
    return { files, source: 'CHECK_FILES' }
  }
  const base = resolveBaseRef(explicitBase)
  if (!base) {
    return { files: null, source: 'no git base' }
  }
  const committed = gitLines(['diff', '--name-only', `${base}...HEAD`]) ?? []
  const tracked = gitLines(['diff', '--name-only', 'HEAD']) ?? []
  const untracked = gitLines(['ls-files', '--others', '--exclude-standard']) ?? []
  return { files: [...new Set([...committed, ...tracked, ...untracked])], source: `base: ${base}` }
}

function parseArgs(argv: readonly string[]): {
  staticOnly: boolean
  testOnly: boolean
  all: boolean
  base?: string
} {
  let staticOnly = false
  let testOnly = false
  let all = false
  let base: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--static') {
      staticOnly = true
    } else if (arg === '--test') {
      testOnly = true
    } else if (arg === '--all') {
      all = true
    } else if (arg === '--base') {
      base = argv[i + 1]
      i++
    }
  }
  if (staticOnly && testOnly) {
    throw new Error('Pass at most one of --static or --test.')
  }
  return { staticOnly, testOnly, all, ...(base ? { base } : {}) }
}

async function run(commands: Stage): Promise<boolean> {
  for (const command of commands) {
    const since = performance.now()
    const child = spawn(command, { env, stdout: 'pipe', stderr: 'pipe' })
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    const label = command.join(' ')
    if (code !== 0) {
      process.stdout.write(`\n✗ ${label} (${seconds(since)})\n${stdout}${stderr}\n`)
      return false
    }
    process.stdout.write(`✓ ${label} (${seconds(since)})\n`)
  }
  return true
}

async function runPool(stages: Stage[], concurrency: number): Promise<boolean[]> {
  if (stages.length === 0) {
    return []
  }
  const queue = [...stages]
  const pool = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    const results: boolean[] = []
    for (let stage = queue.shift(); stage; stage = queue.shift()) {
      results.push(await run(stage))
    }
    return results
  })
  return (await Promise.all(pool)).flat()
}

const options = parseArgs(process.argv.slice(2))
const { files: changedFiles, source } = detectChangedFiles(options.all, options.base)
const existingFiles = new Set((changedFiles ?? []).filter((file) => existsSync(file)))
const plan = planChecks(changedFiles, existingFiles)

process.stdout.write(`check: ${plan.mode} (${plan.reason}; ${source})\n`)

let results: boolean[]
if (options.staticOnly) {
  results = await runPool(plan.staticStages, Math.max(4, availableParallelism()))
} else if (options.testOnly) {
  if (plan.testStages.length === 0) {
    process.stdout.write('○ tests skipped (no matching test targets)\n')
  }
  const testRuns = plan.testStages.map((stage) => run(stage))
  results = (await Promise.all([...testRuns, runPool(plan.assetStages, ASSET_CONCURRENCY)])).flat()
} else {
  if (plan.testStages.length === 0) {
    process.stdout.write('○ tests skipped (no matching test targets)\n')
  }
  const testRuns = plan.testStages.map((stage) => run(stage))
  const concurrentStages = [...plan.staticStages, ...plan.assetStages]
  results = (
    await Promise.all([...testRuns, runPool(concurrentStages, FULL_STATIC_CONCURRENCY)])
  ).flat()
}

const failed = results.filter((ok) => !ok).length
process.stdout.write(
  `\n${failed ? `${failed} check stage(s) failed` : 'All checks passed'} in ${seconds(started)}\n`,
)
process.exitCode = failed ? 1 : 0
