// Changed-file scoping for `scripts/check.ts` so local pre-push and CI skip unrelated work.

export type Stage = string[][]

export interface CheckPlan {
  readonly mode: 'full' | 'scoped'
  readonly reason: string
  readonly staticStages: Stage[]
  readonly assetStages: Stage[]
  readonly testStages: Stage[]
}

/** Static checks that do not require large binary art/public directories. */
export const FULL_STATIC_STAGES: Stage[] = [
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
  [['tsrs', '-p', 'src/experiments/spectral-sort']],
  [['tsrs', '-p', 'scripts']],
  [['oxlint', '--deny-warnings']],
  [['bun', 'run', 'format:check']],
  [['bun', 'scripts/no-any.ts']],
  [['scripts/vale-lint.sh']],
]

/** Asset and repository checks that read `public/` or `tools/art/`. */
export const FULL_ASSET_STAGES: Stage[] = [
  [['bun', 'tools/check-item-thumbs.ts']],
  [['bun', 'tools/build-pwa-icons.ts', '--check']],
  [['bun', 'scripts/no-js.ts']],
]

export const FULL_TEST_STAGES: Stage[] = [['bun', 'run', 'test']].map((cmd) => [cmd])

const GLOBAL_CONFIG_FILES = new Set(['package.json', 'bun.lock', 'tsconfig.json'])
const TEST_FILE_RE = /^(?:tests|api)\/.*\.test\.ts$/u
const ASTRO_CHECK_RE =
  /^(?:src\/.*\.(?:astro|mdx)|src\/content\.config\.ts|src\/(?:content\/blog|pages|layouts|components|lib|styles|data)\/.*|tsconfig\.astro\.json|astro\.config\..*)$/u
const ROOT_TS_RE = /^(?:src\/.*\.tsx?|astro\.config\..*)$/u
const ROOT_TS_EXCLUDED_RE =
  /^src\/experiments\/(?:shared|moonbell-manor|spirit-siege|spectral-sort)\//u
const BIOME_EXT_RE = /\.(?:[cm]?[jt]sx?|jsonc?|css|html|astro|md)$/u
const BIOME_EXCLUDED_RE = /^(?:dist|\.astro|public|node_modules|tools\/art)\//u
const OXLINT_EXT_RE = /\.(?:[cm]?[jt]sx?)$/u
const NON_SOURCE_EXCLUDED_RE = /^(?:public|tools\/art|\.astro|dist)\//u
const TS_ONLY_EXT_RE = /\.ts$/u
const NO_ANY_RE = /^(?:src|api|tools|scripts|tests)\/.*\.tsx?$/u
const VALE_RE =
  /^(?:src\/content\/blog\/(?!(?:AGENTS|CLAUDE|README)\.md$).*\.(?:md|mdx)|\.vale\.ini|\.vale-version|styles\/|scripts\/vale-lint\.sh)$/u
const THUMBS_RE =
  /^(?:public\/experiments\/out-west\/thumbs\/|src\/experiments\/out-west\/data\/catalog\.ts|src\/experiments\/out-west\/ui\/thumbs\.ts|tools\/(?:check-item-thumbs|item-art|item-thumbs)\.ts|tools\/art\/)/u
const PWA_ICONS_RE =
  /^(?:public\/experiments\/|tools\/build-pwa-icons\.ts|src\/pages\/experiments\/)/u

const BLOG_TEST_RE =
  /^(?:src\/content\/blog\/|src\/content\.config\.ts|src\/lib\/blog.*\.ts|src\/components\/blog\/|src\/pages\/blog\/|src\/layouts\/|src\/styles\/)/u
const EXPERIMENT_SITE_TEST_RE =
  /^(?:src\/pages\/experiments\/|src\/lib\/experiment.*\.ts|src\/data\/|src\/layouts\/|src\/components\/)/u
const PAGES_ARTIFACT_TEST_RE = /^(?:tools\/prepare-pages-artifact\.ts|astro\.config\.)/u
const OUT_WEST_ART_TEST_RE =
  /^(?:tools\/art\/|tools\/content\/|tools\/reference\/|tools\/test-playcanvas|public\/experiments\/out-west\/)/u

const MOONBELL_TESTS = [
  'tests/moonbell-achievements.test.ts',
  'tests/moonbell-controls.test.ts',
  'tests/moonbell-manor.test.ts',
  'tests/moonbell-music.test.ts',
  'tests/moonbell-pathfinding.test.ts',
]

const SPIRIT_SIEGE_TESTS = [
  'tests/spirit-siege-controls.test.ts',
  'tests/spirit-siege-sim.test.ts',
  'tests/spirit-siege.test.ts',
]

const SPECTRAL_SORT_TESTS = [
  'tests/spectral-sort-achievements.test.ts',
  'tests/spectral-sort-controls.test.ts',
  'tests/spectral-sort-levels.test.ts',
  'tests/spectral-sort-parity.test.ts',
  'tests/spectral-sort-save.test.ts',
  'tests/spectral-sort-sim.test.ts',
  'tests/spectral-sort-view.test.ts',
]

const API_FRONTIER_TESTS = [
  'api',
  'tests/runtime',
  'tests/voice',
  'tests/frontier-net.test.ts',
  'tests/frontier-persistent-state.test.ts',
  'tests/frontier-room-startup.test.ts',
  'tests/frontier-round.test.ts',
  'tests/frontier-fall-wire.test.ts',
]

const OUT_WEST_EXTRA_TESTS = [
  'tests/catalog.test.ts',
  'tests/client-playcanvas',
  'tests/duel-playcanvas',
  'tests/out-west-platform.test.ts',
  'tests/foreground-coverage.test.ts',
  'tests/frame-qualification.test.ts',
  'tests/frame-target.test.ts',
  'tests/frame-timing.test.ts',
  'tests/texture-memory.test.ts',
]

const OUT_WEST_CLIENT_RUNTIME_TESTS = [
  'tests/runtime/environment-response.test.ts',
  'tests/runtime/gait.test.ts',
  'tests/runtime/glass-shards.test.ts',
  'tests/runtime/prediction-input.test.ts',
  'tests/runtime/reconciliation.test.ts',
  'tests/runtime/stance.test.ts',
  'tests/runtime/window-contact.test.ts',
]

const SIMULATOR_TESTS = [
  'tests/simulator-capture.test.ts',
  'tests/simulator-client.test.ts',
  'tests/simulator-coordinates.test.ts',
  'tests/simulator-display-recovery.test.ts',
  'tests/simulator-native-schema.test.ts',
  'tests/simulator-orientation.test.ts',
  'tests/simulator-process.test.ts',
  'tests/simulator-qualification.test.ts',
  'tests/simulator-recording.test.ts',
  'tests/simulator-restore.test.ts',
  'tests/simulator-safari-readiness.test.ts',
]

function addAll(target: Set<string>, items: readonly string[]): void {
  for (const item of items) {
    target.add(item)
  }
}

function isGlobalChange(files: readonly string[]): string | null {
  for (const file of files) {
    if (GLOBAL_CONFIG_FILES.has(file) || file.startsWith('patches/')) {
      return `global config changed (${file})`
    }
  }
  return null
}

function isToolsSource(file: string): boolean {
  return file.startsWith('tools/') && !file.startsWith('tools/art/')
}

function planStaticStages(files: readonly string[], existing: readonly string[]): Stage[] {
  const stages: Stage[] = []
  const fileSet = new Set(files)

  const astroStage: Stage = []
  const needsAstro = files.some((f) => ASTRO_CHECK_RE.test(f))
  const needsRootTs = files.some((f) => ROOT_TS_RE.test(f) && !ROOT_TS_EXCLUDED_RE.test(f))
  if (needsAstro) {
    astroStage.push(['bun', '--bun', 'astro', 'check', '--tsconfig', 'tsconfig.astro.json'])
  } else if (needsRootTs) {
    astroStage.push(['bun', '--bun', 'astro', 'sync'])
  }
  if (needsRootTs) {
    astroStage.push(['tsrs', '--noEmit'])
  }
  if (astroStage.length > 0) {
    stages.push(astroStage)
  }

  addBiomeStage(stages, fileSet, existing)
  addTsrsProjectStages(stages, files)
  addLintAndFormatStages(stages, fileSet, existing)

  if (files.some((f) => VALE_RE.test(f))) {
    stages.push([['scripts/vale-lint.sh']])
  }
  return stages
}

function addBiomeStage(
  stages: Stage[],
  fileSet: ReadonlySet<string>,
  existing: readonly string[],
): void {
  if (fileSet.has('biome.json')) {
    stages.push([['biome', 'ci', '--error-on-warnings', '.']])
    return
  }
  const biomeFiles = existing.filter((f) => BIOME_EXT_RE.test(f) && !BIOME_EXCLUDED_RE.test(f))
  if (biomeFiles.length > 0) {
    stages.push([['biome', 'ci', '--error-on-warnings', '--no-errors-on-unmatched', ...biomeFiles]])
  }
}

function addTsrsProjectStages(stages: Stage[], files: readonly string[]): void {
  const hasApi = files.some(
    (f) =>
      f.startsWith('api/') ||
      (f.startsWith('src/experiments/out-west/') &&
        !f.startsWith('src/experiments/out-west/client/')),
  )
  const hasTools = files.some(isToolsSource)
  const hasShared = files.some((f) => f.startsWith('src/experiments/shared/'))
  const hasMoonbell =
    hasShared || files.some((f) => f.startsWith('src/experiments/moonbell-manor/'))
  const hasSpirit = hasShared || files.some((f) => f.startsWith('src/experiments/spirit-siege/'))
  const hasSpectral =
    hasShared ||
    files.some(
      (f) => f.startsWith('src/experiments/spectral-sort/') || f.startsWith('tests/spectral-sort'),
    )
  const hasScripts = files.some((f) => f.startsWith('scripts/'))
  const hasTests = files.some(
    (f) =>
      f.startsWith('tests/') ||
      f.startsWith('api/') ||
      isToolsSource(f) ||
      (f.startsWith('src/') && !f.startsWith('src/content/blog/')),
  )

  if (hasTests) {
    stages.push([['tsrs', '-p', 'tests']])
  }
  if (hasTools || hasApi) {
    stages.push([['tsrs', '-p', 'tools']])
  }
  if (hasApi) {
    stages.push([['tsrs', '-p', 'api']])
  }
  if (hasShared) {
    stages.push([['tsrs', '-p', 'src/experiments/shared']])
  }
  if (hasMoonbell) {
    stages.push([['tsrs', '-p', 'src/experiments/moonbell-manor']])
  }
  if (hasSpirit) {
    stages.push([['tsrs', '-p', 'src/experiments/spirit-siege']])
  }
  if (hasSpectral) {
    stages.push([['tsrs', '-p', 'src/experiments/spectral-sort']])
  }
  if (hasScripts) {
    stages.push([['tsrs', '-p', 'scripts']])
  }
}

function addLintAndFormatStages(
  stages: Stage[],
  fileSet: ReadonlySet<string>,
  existing: readonly string[],
): void {
  if (fileSet.has('.oxlintrc.json')) {
    stages.push([['oxlint', '--deny-warnings']])
  } else {
    const oxlintFiles = existing.filter(
      (f) => OXLINT_EXT_RE.test(f) && !NON_SOURCE_EXCLUDED_RE.test(f),
    )
    if (oxlintFiles.length > 0) {
      stages.push([['oxlint', '--deny-warnings', ...oxlintFiles]])
    }
  }

  if (fileSet.has('.oxfmtrc.json')) {
    stages.push([['bun', 'run', 'format:check']])
  } else {
    const oxfmtFiles = existing.filter(
      (f) => TS_ONLY_EXT_RE.test(f) && !NON_SOURCE_EXCLUDED_RE.test(f),
    )
    if (oxfmtFiles.length > 0) {
      stages.push([['oxfmt', '--check', ...oxfmtFiles]])
    }
  }

  const noAnyFiles = existing.filter((f) => NO_ANY_RE.test(f) && !f.startsWith('tools/art/'))
  if (noAnyFiles.length > 0) {
    stages.push([['bun', 'scripts/no-any.ts', ...noAnyFiles]])
  }
}

function planAssetStages(files: readonly string[]): Stage[] {
  const stages: Stage[] = []
  if (files.some((f) => THUMBS_RE.test(f))) {
    stages.push([['bun', 'tools/check-item-thumbs.ts']])
  }
  if (files.some((f) => PWA_ICONS_RE.test(f))) {
    stages.push([['bun', 'tools/build-pwa-icons.ts', '--check']])
  }
  stages.push([['bun', 'scripts/no-js.ts']])
  return stages
}

function collectTestTargets(files: readonly string[], existing: readonly string[]): string[] {
  const targets = new Set<string>()
  for (const file of existing) {
    if (TEST_FILE_RE.test(file)) {
      targets.add(file)
    }
  }
  for (const file of files) {
    addFileTestTargets(targets, file)
  }
  const sorted = [...targets].sort((a, b) => a.localeCompare(b))
  return sorted.filter(
    (target) => !sorted.some((other) => other !== target && target.startsWith(`${other}/`)),
  )
}

function addFileTestTargets(targets: Set<string>, file: string): void {
  if (BLOG_TEST_RE.test(file)) {
    targets.add('tests/blog.test.ts')
  }
  if (EXPERIMENT_SITE_TEST_RE.test(file)) {
    targets.add('tests/experiment-og.test.ts')
    targets.add('tests/standalone-viewport-sync.test.ts')
  }
  if (PAGES_ARTIFACT_TEST_RE.test(file)) {
    targets.add('tests/pages-artifact.test.ts')
  }
  if (file === 'scripts/check.ts' || file === 'scripts/check-scope.ts') {
    targets.add('tests/check-scope.test.ts')
  }
  if (file.startsWith('src/experiments/shared/')) {
    targets.add('tests/games-shared.test.ts')
    addAll(targets, MOONBELL_TESTS)
    addAll(targets, SPIRIT_SIEGE_TESTS)
    addAll(targets, SPECTRAL_SORT_TESTS)
  }
  if (file.startsWith('src/experiments/spectral-sort/')) {
    addAll(targets, SPECTRAL_SORT_TESTS)
  }
  if (file.startsWith('src/experiments/moonbell-manor/')) {
    addAll(targets, MOONBELL_TESTS)
  }
  if (file.startsWith('src/experiments/spirit-siege/')) {
    addAll(targets, SPIRIT_SIEGE_TESTS)
  }
  if (file.startsWith('api/') || file === 'scripts/build-worker.ts') {
    addAll(targets, API_FRONTIER_TESTS)
  }
  if (file.startsWith('src/experiments/out-west/client/')) {
    addAll(targets, OUT_WEST_EXTRA_TESTS)
    addAll(targets, OUT_WEST_CLIENT_RUNTIME_TESTS)
  } else if (file.startsWith('src/experiments/out-west/')) {
    addAll(targets, API_FRONTIER_TESTS)
    addAll(targets, OUT_WEST_EXTRA_TESTS)
    if (file.startsWith('src/experiments/out-west/content/')) {
      targets.add('tests/content-playcanvas')
    }
  }
  if (OUT_WEST_ART_TEST_RE.test(file)) {
    targets.add('tests/content-playcanvas')
    targets.add('tests/client-playcanvas')
    targets.add('tests/duel-playcanvas')
    addAll(targets, SIMULATOR_TESTS)
  }
  if (file.startsWith('tests/') && !TEST_FILE_RE.test(file)) {
    targets.add('tests')
  }
}

/** Build the minimal check plan for the given changed files, or full suite when unscoped. */
export function planChecks(
  changedFiles: readonly string[] | null,
  existingFiles: ReadonlySet<string>,
): CheckPlan {
  if (changedFiles === null) {
    return {
      mode: 'full',
      reason: 'full suite requested or no git base resolved',
      staticStages: FULL_STATIC_STAGES,
      assetStages: FULL_ASSET_STAGES,
      testStages: FULL_TEST_STAGES,
    }
  }
  if (changedFiles.length === 0) {
    return {
      mode: 'full',
      reason: 'no changed files detected',
      staticStages: FULL_STATIC_STAGES,
      assetStages: FULL_ASSET_STAGES,
      testStages: FULL_TEST_STAGES,
    }
  }
  const globalReason = isGlobalChange(changedFiles)
  if (globalReason) {
    return {
      mode: 'full',
      reason: globalReason,
      staticStages: FULL_STATIC_STAGES,
      assetStages: FULL_ASSET_STAGES,
      testStages: FULL_TEST_STAGES,
    }
  }

  const existing = changedFiles.filter((file) => existingFiles.has(file))
  const targets = collectTestTargets(changedFiles, existing)
  return {
    mode: 'scoped',
    reason: `${changedFiles.length} changed file(s)`,
    staticStages: planStaticStages(changedFiles, existing),
    assetStages: planAssetStages(changedFiles),
    testStages: targets.length > 0 ? [[['bun', 'test', '--parallel=5', ...targets]]] : [],
  }
}
