import { describe, expect, test as it } from 'bun:test'
import { planChecks } from '../scripts/check-scope.ts'

const hasCmd = (stages: string[][][], prefix: readonly string[]): boolean =>
  stages.some((stage) => stage.some((cmd) => prefix.every((part, index) => cmd[index] === part)))

const testTargets = (stages: string[][][]): string[] => {
  const first = stages[0]?.[0] ?? []
  return first.slice(3)
}

describe('check-scope planner', () => {
  it('scopes blog-only MDX edits to astro check, vale, and blog tests', () => {
    const files = ['src/content/blog/agent-sandboxing-network-first.mdx']
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['bun', '--bun', 'astro', 'check'])).toBe(true)
    expect(hasCmd(plan.staticStages, ['scripts/vale-lint.sh'])).toBe(true)
    expect(hasCmd(plan.staticStages, ['oxfmt', '--check'])).toBe(false)
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'api'])).toBe(false)
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'tools'])).toBe(false)
    expect(testTargets(plan.testStages)).toEqual(['tests/blog.test.ts'])
  })

  it('scopes Base.astro and global.css edits to site and blog checks', () => {
    const files = ['src/layouts/Base.astro', 'src/styles/global.css']
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['bun', '--bun', 'astro', 'check'])).toBe(true)
    expect(
      hasCmd(plan.staticStages, ['biome', 'ci', '--error-on-warnings', '--no-errors-on-unmatched']),
    ).toBe(true)
    expect(hasCmd(plan.staticStages, ['scripts/vale-lint.sh'])).toBe(false)
    expect(testTargets(plan.testStages)).toEqual([
      'tests/blog.test.ts',
      'tests/experiment-og.test.ts',
      'tests/standalone-viewport-sync.test.ts',
    ])
  })

  it('skips astro check and bun tests for Spectral Sort-only edits', () => {
    const files = [
      'src/experiments/spectral-sort/README.md',
      'src/experiments/spectral-sort/game/sim/sim.as',
      'src/experiments/spectral-sort/game/shaders/scene.wgsl',
    ]
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['bun', '--bun', 'astro', 'check'])).toBe(false)
    expect(hasCmd(plan.staticStages, ['tsrs', '--noEmit'])).toBe(false)
    expect(
      hasCmd(plan.staticStages, ['biome', 'ci', '--error-on-warnings', '--no-errors-on-unmatched']),
    ).toBe(true)
    expect(hasCmd(plan.assetStages, ['bun', 'scripts/no-js.ts'])).toBe(true)
    expect(hasCmd(plan.assetStages, ['bun', 'tools/check-item-thumbs.ts'])).toBe(false)
    expect(plan.testStages).toEqual([])
  })

  it('runs full format:check without running tests when only .oxfmtrc.json changes', () => {
    const files = ['.oxfmtrc.json']
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['bun', 'run', 'format:check'])).toBe(true)
    expect(plan.testStages).toEqual([])
  })

  it('falls back to full mode for global config changes or missing base', () => {
    expect(planChecks(null, new Set()).mode).toBe('full')
    expect(planChecks([], new Set()).mode).toBe('full')
    expect(planChecks(['package.json'], new Set(['package.json'])).mode).toBe('full')
    expect(planChecks(['tsconfig.json'], new Set(['tsconfig.json'])).mode).toBe('full')
  })

  it('scopes api edits to api, tools, tests typechecks and frontier tests', () => {
    const files = ['api/src/index.ts']
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'api'])).toBe(true)
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'tools'])).toBe(true)
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'tests'])).toBe(true)
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'scripts'])).toBe(false)
    const targets = testTargets(plan.testStages)
    expect(targets).toContain('api')
    expect(targets).toContain('tests/runtime')
    expect(targets).not.toContain('tests/content-playcanvas')
  })

  it('skips api and workerd runtime suites for out-west client-only edits', () => {
    const files = ['src/experiments/out-west/client/input.ts']
    const plan = planChecks(files, new Set(files))
    expect(plan.mode).toBe('scoped')
    expect(hasCmd(plan.staticStages, ['tsrs', '-p', 'api'])).toBe(false)
    const targets = testTargets(plan.testStages)
    expect(targets).toContain('tests/client-playcanvas')
    expect(targets).toContain('tests/runtime/stance.test.ts')
    expect(targets).not.toContain('api')
    expect(targets).not.toContain('tests/runtime')
    expect(targets).not.toContain('tests/content-playcanvas')
  })

  it('deduplicates child test files already covered by a parent directory', () => {
    const files = [
      'tools/content/bank-curb.ts',
      'tests/content-playcanvas/player-head-fits.test.ts',
    ]
    const plan = planChecks(files, new Set(files))
    const targets = testTargets(plan.testStages)
    expect(targets).toContain('tests/content-playcanvas')
    expect(targets).not.toContain('tests/content-playcanvas/player-head-fits.test.ts')
  })
})
