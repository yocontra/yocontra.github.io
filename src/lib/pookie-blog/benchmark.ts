import {
  type ArmKey,
  type ArmMetric,
  BENCHMARK_ARMS,
  type LeaderboardEntry,
  MODELS,
  type ModelId,
  TIER_LABELS,
  TIER_TAKEAWAYS,
  type TierFilter,
} from './data.ts'
import { btn, el } from './dom.ts'
import { LEADERBOARD_STATS } from './leaderboard-data.ts'
import { TASK_MATRIX, type TaskCell } from './matrix-data.ts'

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
  format: (arm: ArmMetric) => string
}

const METRIC_OPTIONS: readonly MetricOption[] = [
  {
    key: 'passRatePct',
    label: 'Pass rate',
    max: 100,
    format: (a) =>
      a.deltaLabel === 'baseline'
        ? `${a.passRatePct.toFixed(1)}% (${a.passCount}/${a.trials})`
        : `${a.passRatePct.toFixed(1)}% (${a.passCount}/${a.trials}, ${a.deltaLabel})`,
  },
  {
    key: 'meanQualityPct',
    label: 'Mean quality',
    max: 100,
    format: (a) => `${a.meanQualityPct.toFixed(1)}%`,
  },
  {
    key: 'medianWallSec',
    label: 'Median time',
    max: 1350,
    format: (a) => `${a.medianWallSec.toFixed(1)}s`,
  },
  {
    key: 'medianTurns',
    label: 'Agent steps',
    max: 45,
    format: (a) => `${a.medianTurns.toFixed(1)} steps`,
  },
  {
    key: 'totalCheckIns',
    label: 'Ignored pings',
    max: 10,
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

function visibleModels(tier: TierFilter) {
  return tier === 'all' ? MODELS : MODELS.filter((m) => m.tier === tier)
}

function buildOverviewPanel(
  tier: TierFilter,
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
  for (const model of visibleModels(tier)) {
    const subset = BENCHMARK_ARMS.filter((item) => item.modelId === model.id)
    if (subset.length === 0) {
      continue
    }
    const card = el('div', 'pk-bar-card')
    card.append(el('h4', 'pk-bar-title', `${model.label} · ${TIER_LABELS[model.tier]}`))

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

  wrap.append(pills, groups, el('p', 'pk-takeaway', TIER_TAKEAWAYS[tier]))
  return wrap
}

interface CellSpec {
  taskId: string
  model: ModelId
  modelLabel: string
  arm: ArmKey
  cell: TaskCell
  active: CellSelection
}

const ARM_LABELS: Record<ArmKey, string> = {
  single: 'Single',
  taken: 'With Partner',
}

function makeCellButton(spec: CellSpec, onPick: (sel: CellSelection) => void): HTMLButtonElement {
  const { taskId, modelLabel, arm, cell, active } = spec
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
  tier: TierFilter,
  selection: CellSelection,
  onPick: (sel: CellSelection) => void,
): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const models = visibleModels(tier)
  const hint = el(
    'p',
    'pk-hint',
    'Columns show Single / With Partner (S / P). Filter by tier above or click any cell for details.',
  )

  const tableWrap = el('div', 'pk-matrix-wrap')
  const grid = el('div', 'pk-matrix')
  const colsCss = `minmax(8.5rem, 1.1fr) repeat(${models.length}, minmax(5.2rem, 1fr))`

  const header = el('div', 'pk-matrix-head')
  header.style.gridTemplateColumns = colsCss
  header.append(el('span', 'pk-mh-task', 'Project'))
  for (const model of models) {
    header.append(el('span', 'pk-mh-group', `${model.shortLabel} (S/P)`))
  }
  grid.append(header)

  for (const task of TASK_MATRIX) {
    const row = el('div', 'pk-matrix-row')
    row.style.gridTemplateColumns = colsCss
    row.append(el('span', 'pk-task-name', task.horizonLabel))

    for (const model of models) {
      const group = el('div', 'pk-cell-group')
      for (const arm of ['single', 'taken'] as const) {
        group.append(
          makeCellButton(
            {
              taskId: task.taskId,
              model: model.id,
              modelLabel: model.label,
              arm,
              cell: task.models[model.id][arm],
              active: selection,
            },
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
    el('span', 'pk-rank', `#${entry.rank} · ${TIER_LABELS[entry.tier]} · ${entry.paretoStatus}`),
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
        ['Invites', '?'],
        ['Responsiveness', '?'],
        ['Ignored pings', '?'],
      ]
    : [
        ['Eng pass', `${entry.engPassPct}%`],
        ['Immersion', `${entry.immersionPct}%`],
        ['Texts sent', `${entry.textsSent} / ${entry.textsReceived}`],
        ['Invites', `${entry.invitesSent}`],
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

function buildScorecardPanel(tier: TierFilter): HTMLElement {
  const wrap = el('div', 'pk-panel')
  const grid = el('div', 'pk-score-grid')
  const entries =
    tier === 'all' ? LEADERBOARD_STATS : LEADERBOARD_STATS.filter((e) => e.tier === tier)
  for (const entry of entries) {
    grid.append(buildScorecardCard(entry))
  }
  wrap.append(grid, el('p', 'pk-takeaway', TIER_TAKEAWAYS[tier]))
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

/** Mounts the interactive 3-tier benchmark explorer. */
export function mountBenchmarkLab(root: HTMLElement): void {
  const defaultTask = TASK_MATRIX.find((t) => t.taskId === 'large-mini-db') ?? TASK_MATRIX[0]
  if (!defaultTask) {
    return
  }

  let activeTab: LabTab = 'overview'
  let activeTier: TierFilter = 'all'
  let activeMetric: MetricKey = 'passRatePct'
  let activeCell: CellSelection = {
    taskId: defaultTask.taskId,
    modelLabel: 'Grok 4.7',
    armLabel: 'With Partner',
    cell: defaultTask.models.grok.taken,
  }

  const shell = el('div', 'pookie-widget pookie-bench')
  shell.setAttribute('aria-label', 'Interactive pookie tiered benchmark explorer')

  const tabsRow = el('div', 'pk-tabs')
  tabsRow.setAttribute('role', 'tablist')
  const tierRow = el('div', 'pk-pills')
  const bodyHost = el('div', 'pk-bench-body')

  const tabs: readonly { id: LabTab; label: string }[] = [
    { id: 'overview', label: 'Arm Comparison' },
    { id: 'matrix', label: 'Task Matrix' },
    { id: 'scorecard', label: 'Partner Scorecard' },
  ]
  const tabMap = new Map<LabTab, HTMLButtonElement>()
  const tierMap = new Map<TierFilter, HTMLButtonElement>()

  function render(): void {
    for (const [id, button] of tabMap) {
      button.setAttribute('aria-selected', String(id === activeTab))
    }
    for (const [tierId, button] of tierMap) {
      button.setAttribute('aria-pressed', String(tierId === activeTier))
    }
    if (activeTab === 'overview') {
      bodyHost.replaceChildren(
        buildOverviewPanel(activeTier, activeMetric, (metric) => {
          activeMetric = metric
          render()
        }),
      )
      return
    }
    if (activeTab === 'matrix') {
      bodyHost.replaceChildren(
        buildMatrixPanel(activeTier, activeCell, (sel) => {
          activeCell = sel
          render()
        }),
      )
      return
    }
    bodyHost.replaceChildren(buildScorecardPanel(activeTier))
  }

  const onSelectTab = (id: LabTab): void => {
    activeTab = id
    render()
  }

  const onSelectTier = (tierId: TierFilter): void => {
    activeTier = tierId
    render()
  }

  for (const tab of tabs) {
    const button = makeLabTab(tab, onSelectTab)
    tabMap.set(tab.id, button)
    tabsRow.append(button)
  }

  for (const tierId of ['all', 'fast', 'smart', 'frontier'] as const) {
    const pill = btn('pk-pill', TIER_LABELS[tierId], () => onSelectTier(tierId))
    tierMap.set(tierId, pill)
    tierRow.append(pill)
  }

  shell.append(tabsRow, tierRow, bodyHost)
  root.replaceChildren(shell)
  render()
}
