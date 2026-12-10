/** Post-capture qualification checks and shared receipt types for simulator recordings. */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { frameTarget } from './frame-target.ts'
import { frameTiming } from './frame-timing.ts'
import {
  type BuildReceipt,
  type NativeSample,
  qualifyProductionFixture,
} from './production-fixture.ts'
import type { simulatorClient } from './simulator-client.ts'
import {
  type Gesture,
  joinGestures,
  type NativeForegroundSample,
  nativeForeground,
  type recordingOptions,
  type TrustedInput,
  walkingEvidence,
} from './simulator-hid.ts'
import { type Frame, type PageState, preflightIssues } from './simulator-native.ts'

export interface Recording {
  timestamps: number[]
  inputs: TrustedInput[]
  samples: Parameters<typeof qualifyProductionFixture>[0]['samples']
  completed: boolean
  resources: { path: string }[]
}

export interface Receipt {
  recording: Recording
  history?: NativeSample
  authority?: Parameters<typeof qualifyProductionFixture>[0]['server']
  scriptHashes: Parameters<typeof qualifyProductionFixture>[0]['scripts']
  preflight: boolean
  failure?: string
}

export interface RecordingState {
  stage: string
  page: PageState
  receipt?: Receipt
  settingsRestored?: boolean
  error?: string
}

export type NativeClient = Awaited<ReturnType<typeof simulatorClient>>

export interface CaptureResult {
  beforeAX: unknown
  afterAX: unknown
  beforeApps: unknown
  afterApps: unknown
  ready: RecordingState
  receipt: Receipt
  tape: Gesture[]
  bridgeResult: unknown
  nativeFailure: string | null
  orientation: string
  web: Frame
}

const developmentPath = /^\/(?:@vite|src|node_modules)\//u

function extraIssues(
  data: CaptureResult,
  timing: ReturnType<typeof frameTiming> | null,
  source: string,
) {
  const issues: string[] = []
  const recording = data.receipt.recording
  const canvas = data.ready.page.canvas
  if (!timing || timing.durationMs < 60_000 || !recording.completed) {
    issues.push('Less than60s completed native timing')
  }
  if (recording.resources.some((r) => developmentPath.test(r.path))) {
    issues.push('Development resource served')
  }
  if (data.receipt.failure || data.nativeFailure) {
    issues.push('Native/browser partial failure retained')
  }
  if (
    Bun.spawnSync(['git', 'rev-parse', 'HEAD']).stdout.toString().trim() !== source ||
    Bun.spawnSync(['git', 'status', '--porcelain', '--untracked-files=all'])
      .stdout.toString()
      .trim()
  ) {
    issues.push('Source changed during recording')
  }
  const samples = recording.samples as {
    contexts?: { css?: { width: number; height: number } }[]
  }[]
  if (
    !canvas ||
    samples.some(
      (sample) =>
        !sample.contexts?.length ||
        sample.contexts.some(
          (c) =>
            !c.css ||
            Math.abs(c.css.width - canvas.width) > 1 ||
            Math.abs(c.css.height - canvas.height) > 1,
        ),
    )
  ) {
    issues.push('Canvas geometry changed after native gesture transform')
  }
  return issues
}

export async function qualifyNative(context: {
  data: CaptureResult
  native: NativeClient
  build: BuildReceipt
  source: string
  selected: ReturnType<typeof recordingOptions>
  udid: string
}) {
  const { data, native, build, source, selected, udid } = context
  const receipt = data.receipt
  const recording = receipt.recording
  const timing = recording.timestamps.length >= 2 ? frameTiming(recording.timestamps) : null
  const start = recording.samples[0]?.wall ?? 0
  const end = recording.samples.at(-1)?.wall ?? 0
  const foreground = (native.events as { event: string; value?: NativeForegroundSample }[]).flatMap(
    (e) => (e.event === 'foreground' && e.value ? [e.value] : []),
  )
  const foregroundCoverage = nativeForeground(foreground, {
    start,
    end,
    orientation: data.orientation,
    udid,
  })
  const gestures = joinGestures(data.tape, recording.inputs, data.web, data.ready.page)
  const issues = preflightIssues({
    beforeAX: data.beforeAX,
    afterAX: data.afterAX,
    beforeApps: data.beforeApps,
    afterApps: data.afterApps,
    expectedURL: data.ready.page.url,
    receipt,
    seconds: 60,
  })
  issues.push(
    ...qualifyProductionFixture({
      samples: recording.samples,
      ...(receipt.history ? { history: receipt.history } : {}),
      ...(receipt.authority ? { server: receipt.authority } : {}),
      build,
      source,
      contentHash: createHash('sha256')
        .update(await readFile('src/experiments/out-west/content/manifest.ts'))
        .digest('hex'),
      scripts: receipt.scriptHashes ?? [],
      stress: selected.population === 'stress',
      start,
      end,
    }),
    ...extraIssues(data, timing, source),
  )
  const walking = walkingEvidence(
    (receipt.authority?.samples ?? []).filter(
      (sample) => sample.wall >= start && sample.wall <= end,
    ),
  )
  if (walking.distance <= 0.5) {
    issues.push(
      'Continuous living movement not confirmed after excluding death/respawn/teleport segments',
    )
  }
  if (!gestures.passed) {
    issues.push('Native gesture endpoint/shape qualification failed (unchanged ±35ms)')
  }
  if (!foregroundCoverage.passed) {
    issues.push('Native guest foreground/orientation timeline incomplete')
  }
  const target = timing ? frameTarget(timing, 'simulator') : null
  let performanceTarget = 'unqualified'
  if (issues.length === 0) {
    performanceTarget = target?.passed ? 'pass' : 'fail'
  }
  return {
    ...data,
    browserReceipt: receipt,
    foregroundCoverage,
    gestures,
    walking,
    timing,
    issues,
    target,
    qualification: issues.length > 0 ? 'incomplete' : 'complete',
    performanceTarget,
    limits:
      'Simulator only, not physical iPhone. Guest native AX foreground, not Mac frontmost. No WebContent/profiler attribution or causal speedup claim.',
  }
}
