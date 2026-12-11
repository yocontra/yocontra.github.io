import {
  type ArmMetric,
  BENCHMARK_ARMS,
  LEADERBOARD_STATS,
  type LeaderboardEntry,
  TASK_MATRIX,
  type TaskCell,
  type TaskRow,
} from './data.ts'
import { btn, el } from './dom.ts'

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
    takeaway: 'All four models cleared 100% of completed trials across both single and taken arms.',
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
      'Claude edged up in quality while taken (97.4% vs 97.0%), Gemini held exact parity (97.8%), Codex ran 95.5% vs 96.6%, and DeepSeek traded 2.3pp for speed.',
    format: (a) => `${a.meanQualityPct.toFixed(1)}%`,
  },
  {
    key: 'medianWallSec',
    label: 'Median time',
    max: 500,
    takeaway:
      'Both DeepSeek (471.4s -> 425.4s) and Codex (160.0s -> 149.8s) ran faster when taken; Gemini added +20.2s and Claude added +58.1s for active threads.',
    format: (a) => `${a.medianWallSec.toFixed(1)}s`,
  },
  {
    key: 'medianTurns',
    label: 'Agent steps',
    max: 40,
    takeaway:
      'Codex finished in 3 steps per task, Claude averaged 13 when taken, Gemini averaged 17, and DeepSeek averaged 32.',
    format: (a) => `${a.medianTurns.toFixed(1)} steps`,
  },
  {
    key: 'totalCheckIns',
    label: 'Ignored pings',
    max: 25,
    takeaway:
      'Claude never triggered a single ignored check-in (0), Gemini drew 3, Codex drew 13 with zero replies, and DeepSeek drew 20.',
    format: (a) => `${a.totalCheckIns} ignored`,
  },
]

const CATEGORIES: readonly { id: TaskRow['category']; label: string }[] = [
  { id: 'debug', label: 'Debug & Audit' },
  { id: 'implement', label: 'Implement' },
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
  for (const modelId of ['gemini', 'claude', 'deepseek', 'codex'] as const) {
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
  task: TaskRow
  model: 'gemini' | 'claude' | 'deepseek' | 'codex'
  arm: 'single' | 'taken'
  active: CellSelection
}

const MODEL_LABELS: Record<CellSpec['model'], string> = {
  gemini: 'Gemini 4 Neon',
  claude: 'Claude Sonnet 5.5',
  deepseek: 'DeepSeek v4.1 Flash',
  codex: 'Codex (gpt-6.2-astra)',
}

function makeCellButton(spec: CellSpec, onPick: (sel: CellSelection) => void): HTMLButtonElement {
  const { task, model, arm, active } = spec
  const cell = task[model][arm]
  const modelLabel = MODEL_LABELS[model]
  const armLabel = arm[0] ? `${arm[0].toUpperCase()}${arm.slice(1)}` : arm
  const status = cellStatus(cell)

  const label = cell.pending ? '?' : `${cell.pass}/${cell.total}`
  const cellBtn = btn(`pk-cell pk-cell-${status}`, label, () => {
    onPick({ taskId: task.taskId, modelLabel, armLabel, cell })
  })
  cellBtn.title = cell.pending
    ? `${task.taskId} · ${modelLabel} · ${armLabel} (pending)`
    : `${task.taskId} · ${modelLabel} · ${armLabel} (${cell.sec}s)`
  const isSelected =
    active.taskId === task.taskId &&
    active.modelLabel === modelLabel &&
    active.armLabel === armLabel
  cellBtn.setAttribute('aria-pressed', String(isSelected))
  return cellBtn
}

function buildMatrixPanel(
  selection: CellSelection,
  onPick: (sel: CellSelection) => void,
): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const hint = el('p', 'pk-hint', 'Click any cell to inspect wall time and failure details.')

  const tableWrap = el('div', 'pk-matrix-wrap')
  const grid = el('div', 'pk-matrix')

  const header = el('div', 'pk-matrix-head')
  header.append(
    el('span', 'pk-mh-task', 'Task'),
    el('span', 'pk-mh-group', 'Gemini (S / T)'),
    el('span', 'pk-mh-group', 'Claude (S / T)'),
    el('span', 'pk-mh-group', 'DeepSeek (S / T)'),
    el('span', 'pk-mh-group', 'Codex (S / T)'),
  )
  grid.append(header)

  for (const cat of CATEGORIES) {
    grid.append(el('div', 'pk-matrix-cat', cat.label))
    for (const task of TASK_MATRIX.filter((item) => item.category === cat.id)) {
      const row = el('div', 'pk-matrix-row')
      row.append(el('span', 'pk-task-name', task.taskId))

      const gGroup = el('div', 'pk-cell-group')
      const clGroup = el('div', 'pk-cell-group')
      const dGroup = el('div', 'pk-cell-group')
      const cGroup = el('div', 'pk-cell-group')
      for (const arm of ['single', 'taken'] as const) {
        gGroup.append(makeCellButton({ task, model: 'gemini', arm, active: selection }, onPick))
        clGroup.append(makeCellButton({ task, model: 'claude', arm, active: selection }, onPick))
        dGroup.append(makeCellButton({ task, model: 'deepseek', arm, active: selection }, onPick))
        cGroup.append(makeCellButton({ task, model: 'codex', arm, active: selection }, onPick))
      }
      row.append(gGroup, clGroup, dGroup, cGroup)
      grid.append(row)
    }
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
        ? 'Pending uncapped run'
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
    'Gemini 4 Neon led narrowly on Partner Score (71.8), Claude Sonnet 5.5 tied the top tier (71.7) with zero ignored check-ins and higher quality when taken, DeepSeek followed (70.7) while finishing faster when taken, and Codex (40.0) solved every task silently before replies became urgent.',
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

/** Mounts the interactive paired multi-turn benchmark explorer. */
export function mountBenchmarkLab(root: HTMLElement): void {
  const defaultTask =
    TASK_MATRIX.find((t) => t.taskId === 'deep-http-proxy-cache') ?? TASK_MATRIX[0]
  if (!defaultTask) {
    return
  }

  let activeTab: LabTab = 'overview'
  let activeMetric: MetricKey = 'passRatePct'
  let activeCell: CellSelection = {
    taskId: defaultTask.taskId,
    modelLabel: 'Gemini 4 Neon',
    armLabel: 'Taken',
    cell: defaultTask.gemini.taken,
  }

  const shell = el('div', 'pookie-widget pookie-bench')
  shell.setAttribute('aria-label', 'Interactive pookie benchmark explorer')

  const tabsRow = el('div', 'pk-tabs')
  tabsRow.setAttribute('role', 'tablist')
  const bodyHost = el('div', 'pk-bench-body')

  const tabs: readonly { id: LabTab; label: string }[] = [
    { id: 'overview', label: 'Arm Comparison' },
    { id: 'matrix', label: '4-Task Matrix' },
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
