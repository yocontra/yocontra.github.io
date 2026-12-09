// The full gate (pre-push, CI, deploy). Stages are independent, so they run side by side while the
// test suite, dominated by real-time Durable Object waits, runs throughout. Every stage always runs.

import { availableParallelism } from 'node:os'
import { spawn } from 'bun'

type Stage = string[][]

/** Static checks that do not require large binary art/public directories. */
const STATIC_STAGES: Stage[] = [
  [
    ['bun', '--bun', 'astro', 'check', '--tsconfig', 'tsconfig.astro.json'],
    ['tsrs', '--noEmit'],
  ],
  [['biome', 'ci', '--error-on-warnings', '.']],
  [['tsrs', '-p', 'tests']],
  [['tsrs', '-p', 'tools']],
  [['tsrs', '-p', 'api']],
  [['tsrs', '-p', 'src/experiments/shared']],
  [['tsrs', '-p', 'src/experiments/moonbell-manor']],
  [['tsrs', '-p', 'src/experiments/spirit-siege']],
  [['tsrs', '-p', 'scripts']],
  [['oxlint', '--deny-warnings']],
  [['bun', 'run', 'format:check']],
  [['bun', 'run', 'debt']],
  [['bun', 'scripts/no-any.ts']],
  [['scripts/vale-lint.sh']],
]

const TEST_SUITE: Stage = [['bun', 'run', 'test']]

/** Asset and repository checks that read `public/` or `tools/art/`. */
const ASSET_STAGES: Stage[] = [
  [['bun', 'tools/check-item-thumbs.ts']],
  [['bun', 'tools/build-pwa-icons.ts', '--check']],
  [['bun', 'scripts/no-js.ts']],
]

/** Static stages share a few cores; the test workers keep the rest. */
const FULL_STATIC_CONCURRENCY = 4
const ASSET_CONCURRENCY = 3

const env = { ...process.env, PATH: `${process.cwd()}/node_modules/.bin:${process.env.PATH}` }
const started = performance.now()
const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)}s`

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

const args = new Set(process.argv.slice(2))
const staticOnly = args.has('--static')
const testOnly = args.has('--test')
if (staticOnly && testOnly) {
  throw new Error('Pass at most one of --static or --test.')
}

let results: boolean[]
if (staticOnly) {
  results = await runPool(STATIC_STAGES, Math.max(4, availableParallelism()))
} else if (testOnly) {
  results = (await Promise.all([run(TEST_SUITE), runPool(ASSET_STAGES, ASSET_CONCURRENCY)])).flat()
} else {
  const concurrentStages = [...STATIC_STAGES, ...ASSET_STAGES]
  results = (
    await Promise.all([run(TEST_SUITE), runPool(concurrentStages, FULL_STATIC_CONCURRENCY)])
  ).flat()
}

const failed = results.filter((ok) => !ok).length
process.stdout.write(
  `\n${failed ? `${failed} check stage(s) failed` : 'All checks passed'} in ${seconds(started)}\n`,
)
process.exitCode = failed ? 1 : 0
