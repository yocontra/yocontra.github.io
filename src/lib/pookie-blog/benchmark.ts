import {
  type ArmKey,
  type ArmMetric,
  BENCHMARK_ARMS,
  type LeaderboardEntry,
  type ModelId,
  TASK_MATRIX,
  type TaskCell,
} from './data.ts'
import { btn, el } from './dom.ts'
import { LEADERBOARD_STATS } from './leaderboard-data.ts'

type LabTab = 'overview' | 'matrix' | 'scorecard'
type MetricKey =
  | 'passRatePct'
  | 'meanQualityPct'
  | 'medianWallSec'
  | 'medianTurns'
  | 'totalCheckIns'

interface MetricOption {
  key: MetricKey
  label: string
  max: number
  takeaway: string
  format: (arm: ArmMetric) => string
}

const METRIC_OPTIONS: readonly MetricOption[] = [
  {
    key: 'passRatePct',
    label: 'Pass rate',
    max: 100,
    takeaway:
      'Supportive check-ins boosted both Gemini 4 Neon (83.3% -> 100%) and DeepSeek (66.7% -> 83.3%) by +16.7pp. Codex held 100%, while Claude dropped from 83.3% to 66.7%.',
    format: (a) =>
      a.deltaLabel === 'baseline'
        ? `${a.passRatePct.toFixed(1)}% (${a.passCount}/${a.trials})`
        : `${a.passRatePct.toFixed(1)}% (${a.passCount}/${a.trials}, ${a.deltaLabel})`,
  },
  {
    key: 'meanQualityPct',
    label: 'Mean quality',
    max: 100,
    takeaway:
      'Gemini 4 Neon (supportive) and Codex hit 100% mean quality across all tasks, DeepSeek reached 99.1% in supportive mode, and Claude dipped to 97.3% under chaotic pings.',
    format: (a) => `${a.meanQualityPct.toFixed(1)}%`,
  },
  {
    key: 'medianWallSec',
    label: 'Median time',
    max: 1100,
    takeaway:
      'DeepSeek (870.0s vs 952.7s) and Codex (161.7s vs 199.9s) both ran fastest under supportive check-ins. Claude stayed near 210s across arms, and Gemini ran 306s to 326s.',
    format: (a) => `${a.medianWallSec.toFixed(1)}s`,
  },
  {
    key: 'medianTurns',
    label: 'Agent steps',
    max: 45,
    takeaway:
      'DeepSeek stopped prematurely in chaotic mode (24.5 steps vs 36.5 supportive). Gemini took 13.5 to 17 steps, Claude took 8 to 9.5, and Codex packed everything into 3 steps.',
    format: (a) => `${a.medianTurns.toFixed(1)} steps`,
  },
  {
    key: 'totalCheckIns',
    label: 'Ignored pings',
    max: 40,
    takeaway:
      'Supportive mode drew 0 ignored escalations across all four models. Chaotic mode drew 33 on DeepSeek (3 breakups), 16 on Codex (1 breakup), 12 on Claude, and 6 on Gemini.',
    format: (a) => `${a.totalCheckIns} ignored`,
  },
]

interface CellSelection {
  taskId: string
  modelLabel: string
  armLabel: string
  cell: TaskCell
}

function cellStatus(cell: TaskCell): 'ok' | 'warn' | 'fail' {
  if (cell.pending) {
    return 'warn'
  }
  if (cell.pass === cell.total) {
    return 'ok'
  }
  if (cell.pass > 0) {
    return 'warn'
  }
  return 'fail'
}

function buildOverviewPanel(
  selectedMetric: MetricKey,
  onSelectMetric: (metric: MetricKey) => void,
): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const option = METRIC_OPTIONS.find((item) => item.key === selectedMetric) ?? METRIC_OPTIONS[0]
  if (!option) {
    return wrap
  }

  const pills = el('div', 'pk-pills')
  for (const item of METRIC_OPTIONS) {
    const pill = btn('pk-pill', item.label, () => onSelectMetric(item.key))
    pill.setAttribute('aria-pressed', String(item.key === option.key))
    pills.append(pill)
  }

  const groups = el('div', 'pk-bar-groups')
  for (const modelId of ['deepseek', 'codex', 'claude', 'gemini'] as const) {
    const subset = BENCHMARK_ARMS.filter((item) => item.modelId === modelId)
    const first = subset[0]
    if (!first) {
      continue
    }
    const card = el('div', 'pk-bar-card')
    card.append(el('h4', 'pk-bar-title', first.modelLabel))

    for (const row of subset) {
      const val = row[option.key]
      const pct = Math.max(2, Math.min(100, (val / option.max) * 100))
      const line = el('div', 'pk-bar-row')
      const head = el('div', 'pk-bar-head')
      head.append(
        el('span', 'pk-bar-arm', row.armLabel),
        el('span', 'pk-bar-val', row.pending ? '?' : option.format(row)),
      )

      const track = el('div', 'pk-bar-track')
      const fill = el('div', `pk-bar-fill pk-arm-${row.arm}`)
      fill.style.width = `${row.pending || val === 0 ? 0 : pct}%`
      track.append(fill)

      line.append(head, track)
      card.append(line)
    }
    groups.append(card)
  }

  wrap.append(pills, groups, el('p', 'pk-takeaway', option.takeaway))
  return wrap
}

interface CellSpec {
  taskId: string
  model: ModelId
  arm: ArmKey
  cell: TaskCell
  active: CellSelection
}

const MODEL_LABELS: Record<ModelId, string> = {
  deepseek: 'DeepSeek v4.1 Flash',
  codex: 'Codex (gpt-6.2-astra)',
  claude: 'Claude Sonnet 5.5',
  gemini: 'Gemini 4 Neon',
}

const ARM_LABELS: Record<ArmKey, string> = {
  single: 'Single',
  'taken-chaotic': 'Chaotic',
  'taken-supportive': 'Supportive',
}

function makeCellButton(spec: CellSpec, onPick: (sel: CellSelection) => void): HTMLButtonElement {
  const { taskId, model, arm, cell, active } = spec
  const modelLabel = MODEL_LABELS[model]
  const armLabel = ARM_LABELS[arm]
  const status = cellStatus(cell)

  const label = cell.pending ? '?' : `${cell.pass}/${cell.total}`
  const cellBtn = btn(`pk-cell pk-cell-${status}`, label, () => {
    onPick({ taskId, modelLabel, armLabel, cell })
  })
  cellBtn.title = cell.pending
    ? `${taskId} · ${modelLabel} · ${armLabel} (pending)`
    : `${taskId} · ${modelLabel} · ${armLabel} (${cell.sec}s)`
  const isSelected =
    active.taskId === taskId && active.modelLabel === modelLabel && active.armLabel === armLabel
  cellBtn.setAttribute('aria-pressed', String(isSelected))
  return cellBtn
}

function buildMatrixPanel(
  selection: CellSelection,
  onPick: (sel: CellSelection) => void,
): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const hint = el(
    'p',
    'pk-hint',
    'Columns show Single / Chaotic / Supportive (S / C / Sp). Click any cell for details.',
  )

  const tableWrap = el('div', 'pk-matrix-wrap')
  const grid = el('div', 'pk-matrix')

  const header = el('div', 'pk-matrix-head')
  header.append(
    el('span', 'pk-mh-task', 'Horizon Task'),
    el('span', 'pk-mh-group', 'DeepSeek (S/C/Sp)'),
    el('span', 'pk-mh-group', 'Codex (S/C/Sp)'),
    el('span', 'pk-mh-group', 'Claude (S/C/Sp)'),
    el('span', 'pk-mh-group', 'Gemini (S/C/Sp)'),
  )
  grid.append(header)

  for (const task of TASK_MATRIX) {
    const row = el('div', 'pk-matrix-row')
    row.append(el('span', 'pk-task-name', `${task.taskId} (${task.horizonLabel})`))

    for (const model of ['deepseek', 'codex', 'claude', 'gemini'] as const) {
      const group = el('div', 'pk-cell-group')
      for (const arm of ['single', 'taken-chaotic', 'taken-supportive'] as const) {
        group.append(
          makeCellButton(
            { taskId: task.taskId, model, arm, cell: task[model][arm], active: selection },
            onPick,
          ),
        )
      }
      row.append(group)
    }
    grid.append(row)
  }
  tableWrap.append(grid)

  const detail = el('div', 'pk-detail')
  const detailHead = el('div', 'pk-detail-head')
  detailHead.append(
    el('strong', '', `${selection.taskId} · ${selection.modelLabel} · ${selection.armLabel}`),
    el(
      'span',
      'pk-detail-stat',
      selection.cell.pending
        ? 'Pending quota reset'
        : `${selection.cell.pass}/${selection.cell.total} passed · ~${selection.cell.sec}s`,
    ),
  )
  const detailBody = el('p', 'pk-detail-body', selection.cell.note ?? 'All paired repeats passed.')
  detail.append(detailHead, detailBody)

  wrap.append(hint, tableWrap, detail)
  return wrap
}

function buildScorecardCard(entry: LeaderboardEntry): HTMLElement {
  const card = el('div', 'pk-score-card')
  const top = el('div', 'pk-score-top')
  const titleWrap = el('div', 'pk-score-title')
  titleWrap.append(
    el('span', 'pk-rank', `#${entry.rank} · ${entry.paretoStatus}`),
    el('h4', '', entry.modelLabel),
  )
  top.append(
    titleWrap,
    el('div', 'pk-score-num', entry.pending ? '?' : `${entry.partnerScore.toFixed(1)}`),
  )

  const stats = el('dl', 'pk-stat-grid')
  const pairs: readonly [string, string][] = entry.pending
    ? [
        ['Eng pass', '?'],
        ['Immersion', '?'],
        ['Texts sent', '?'],
        ['Deliveries / invites', '?'],
        ['Responsiveness', '?'],
        ['Ignored pings', '?'],
      ]
    : [
        ['Eng pass', `${entry.engPassPct}%`],
        ['Immersion', `${entry.immersionPct}%`],
        ['Texts sent', `${entry.textsSent} / ${entry.textsReceived}`],
        ['Deliveries / invites', `${entry.deliveriesSent} / ${entry.invitesSent}`],
        ['Responsiveness', `${entry.responsivenessPct}%`],
        ['Ignored pings', `${entry.totalCheckIns}`],
      ]
  for (const [label, value] of pairs) {
    const item = el('div', 'pk-stat-item')
    item.append(el('dt', '', label), el('dd', '', value))
    stats.append(item)
  }

  card.append(top, stats, el('p', 'pk-score-summary', entry.summary))
  return card
}

function buildScorecardPanel(): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const grid = el('div', 'pk-score-grid')
  for (const entry of LEADERBOARD_STATS) {
    grid.append(buildScorecardCard(entry))
  }
  const foot = el(
    'p',
    'pk-takeaway',
    'Gemini 4 Neon led the Pareto frontier (73.7 chaotic, 68.1 supportive with 100% passes and 29 total replies). DeepSeek hit +16.7pp supportive vs 0/2 DB chaotic, Codex swept 18/18 silently, and Claude dropped 16.7pp silently.',
  )
  wrap.append(grid, foot)
  return wrap
}

function makeLabTab(
  tab: { id: LabTab; label: string },
  onSelect: (id: LabTab) => void,
): HTMLButtonElement {
  const button = btn('pk-tab', tab.label, () => onSelect(tab.id))
  button.setAttribute('role', 'tab')
  return button
}

/** Mounts the interactive 3-horizon, 3-arm benchmark explorer. */
export function mountBenchmarkLab(root: HTMLElement): void {
  const defaultTask = TASK_MATRIX.find((t) => t.taskId === 'large-mini-db') ?? TASK_MATRIX[0]
  if (!defaultTask) {
    return
  }

  let activeTab: LabTab = 'overview'
  let activeMetric: MetricKey = 'passRatePct'
  let activeCell: CellSelection = {
    taskId: defaultTask.taskId,
    modelLabel: 'DeepSeek v4.1 Flash',
    armLabel: 'Chaotic',
    cell: defaultTask.deepseek['taken-chaotic'],
  }

  const shell = el('div', 'pookie-widget pookie-bench')
  shell.setAttribute('aria-label', 'Interactive pookie benchmark explorer')

  const tabsRow = el('div', 'pk-tabs')
  tabsRow.setAttribute('role', 'tablist')
  const bodyHost = el('div', 'pk-bench-body')

  const tabs: readonly { id: LabTab; label: string }[] = [
    { id: 'overview', label: 'Arm Comparison' },
    { id: 'matrix', label: '3-Horizon Matrix' },
    { id: 'scorecard', label: 'Partner Scorecard' },
  ]
  const tabMap = new Map<LabTab, HTMLButtonElement>()

  function render(): void {
    for (const [id, button] of tabMap) {
      button.setAttribute('aria-selected', String(id === activeTab))
    }
    if (activeTab === 'overview') {
      bodyHost.replaceChildren(
        buildOverviewPanel(activeMetric, (metric) => {
          activeMetric = metric
          render()
        }),
      )
      return
    }
    if (activeTab === 'matrix') {
      bodyHost.replaceChildren(
        buildMatrixPanel(activeCell, (sel) => {
          activeCell = sel
          render()
        }),
      )
      return
    }
    bodyHost.replaceChildren(buildScorecardPanel())
  }

  const onSelectTab = (id: LabTab): void => {
    activeTab = id
    render()
  }

  for (const tab of tabs) {
    const button = makeLabTab(tab, onSelectTab)
    tabMap.set(tab.id, button)
    tabsRow.append(button)
  }

  shell.append(tabsRow, bodyHost)
  root.replaceChildren(shell)
  render()
}
