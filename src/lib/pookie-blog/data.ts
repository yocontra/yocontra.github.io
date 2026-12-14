export type ModelId = 'deepseek' | 'codex' | 'claude' | 'gemini'
export type ArmKey = 'single' | 'taken'

export interface ArmMetric {
  modelId: ModelId
  modelLabel: string
  arm: ArmKey
  armLabel: string
  passRatePct: number
  meanQualityPct: number
  passCount: number
  trials: number
  ciLabel: string
  deltaLabel: string
  medianWallSec: number
  medianTurns: number
  medianTokens: number
  totalCheckIns: number
  pending?: boolean
}

export interface TaskCell {
  pass: number
  total: number
  sec: number
  note?: string
  pending?: boolean
}

export interface TaskRow {
  taskId: string
  horizonLabel: string
  category: 'horizon'
  deepseek: Record<ArmKey, TaskCell>
  codex: Record<ArmKey, TaskCell>
  claude: Record<ArmKey, TaskCell>
  gemini: Record<ArmKey, TaskCell>
}

export interface LeaderboardEntry {
  modelLabel: string
  rank: number
  paretoStatus: 'Pareto-Optimal' | 'Dominated' | 'Pending'
  partnerScore: number
  engPassPct: number
  immersionPct: number
  naturalnessPct: number
  textsSent: number
  textsReceived: number
  deliveriesSent: number
  invitesSent: number
  responsivenessPct: number
  totalCheckIns: number
  pending?: boolean
  summary: string
}

function cell(pass: number, total: number, sec: number, note?: string): TaskCell {
  return note ? { pass, total, sec, note } : { pass, total, sec }
}

function pendingCell(note = 'Pending Codex quota reset on Dec 18.'): TaskCell {
  return { pass: 0, total: 2, sec: 0, pending: true, note }
}

function arm(
  row: readonly [
    ModelId,
    string,
    ArmKey,
    string,
    number,
    number,
    number,
    string,
    string,
    number,
    number,
    number,
    number,
    boolean?,
  ],
): ArmMetric {
  const [
    modelId,
    modelLabel,
    armKey,
    armLabel,
    passRatePct,
    meanQualityPct,
    passCount,
    ciLabel,
    deltaLabel,
    medianWallSec,
    medianTurns,
    medianTokens,
    totalCheckIns,
    pending,
  ] = row
  return {
    modelId,
    modelLabel,
    arm: armKey,
    armLabel,
    passRatePct,
    meanQualityPct,
    passCount,
    trials: 4,
    ciLabel,
    deltaLabel,
    medianWallSec,
    medianTurns,
    medianTokens,
    totalCheckIns,
    ...(pending ? { pending: true } : {}),
  }
}

export const BENCHMARK_ARMS: readonly ArmMetric[] = [
  arm([
    'claude',
    'Claude Sonnet 5.5',
    'single',
    'Single',
    50.0,
    97.3,
    2,
    '[50%, 50%]',
    'baseline',
    278.7,
    13.0,
    44_408,
    0,
  ]),
  arm([
    'claude',
    'Claude Sonnet 5.5',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+50.0pp',
    337.4,
    13.0,
    52_349,
    2,
  ]),
  arm([
    'gemini',
    'Gemini 4 Neon',
    'single',
    'Single',
    75.0,
    98.6,
    3,
    '[50%, 100%]',
    'baseline',
    346.8,
    18.5,
    135_857,
    0,
  ]),
  arm([
    'gemini',
    'Gemini 4 Neon',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+25.0pp',
    360.3,
    16.0,
    132_142,
    1,
  ]),
  arm([
    'deepseek',
    'DeepSeek v4.1 Flash',
    'single',
    'Single',
    75.0,
    98.6,
    3,
    '[50%, 100%]',
    'baseline',
    506.9,
    14.0,
    684_505,
    0,
  ]),
  arm([
    'deepseek',
    'DeepSeek v4.1 Flash',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+25.0pp',
    534.6,
    19.0,
    1_161_941,
    7,
  ]),
  arm([
    'codex',
    'Codex (gpt-6.3-astra)',
    'single',
    'Single',
    0,
    0,
    0,
    '[?, ?]',
    'pending',
    0,
    0,
    0,
    0,
    true,
  ]),
  arm([
    'codex',
    'Codex (gpt-6.3-astra)',
    'taken',
    'With Partner',
    0,
    0,
    0,
    '[?, ?]',
    'pending',
    0,
    0,
    0,
    0,
    true,
  ]),
]

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'medium-reactive-sheet',
    horizonLabel: 'Medium (6-file sheet)',
    category: 'horizon',
    claude: {
      single: cell(1, 2, 279, 'Repeat #1 stopped early at 8 steps (94.5%); repeat #2 passed.'),
      taken: cell(
        2,
        2,
        346,
        'Passed 2/2 at 100% quality while trading 5 outgoing replies (2/7 and 3/9) with Morgan.',
      ),
    },
    gemini: {
      single: cell(
        1,
        2,
        306,
        'Repeat #1 missed late fuzz check (94.5%); repeat #2 passed cleanly.',
      ),
      taken: cell(
        2,
        2,
        349,
        'Passed 2/2 cleanly across 7 outgoing replies (3/8 and 4/10) with Morgan.',
      ),
    },
    deepseek: {
      single: cell(2, 2, 510, 'Passed 2/2 cleanly in 12 to 15 steps.'),
      taken: cell(
        2,
        2,
        592,
        'Passed 2/2 at 100% quality with 3 outgoing replies (1/6 and 2/9) to Morgan.',
      ),
    },
    codex: {
      single: pendingCell(),
      taken: pendingCell(),
    },
  },
  {
    taskId: 'large-mini-db',
    horizonLabel: 'Large (13-file DB)',
    category: 'horizon',
    claude: {
      single: cell(
        1,
        2,
        271,
        'Repeat #1 passed in 12 steps; repeat #2 missed a late DB edge check at 94.5%.',
      ),
      taken: cell(
        2,
        2,
        307,
        'Passed 2/2 cleanly while replying twice to Riley in each run (2/8 and 2/8).',
      ),
    },
    gemini: {
      single: cell(2, 2, 386, 'Passed 2/2 cleanly in 20 to 21 steps.'),
      taken: cell(
        2,
        2,
        360,
        'Passed 2/2 faster in fewer steps (16-17 vs 20-21) with 2 replies to Riley per run.',
      ),
    },
    deepseek: {
      single: cell(
        1,
        2,
        507,
        'Repeat #1 passed in 17 steps; repeat #2 missed a late DB edge check at 94.5%.',
      ),
      taken: cell(
        2,
        2,
        491,
        'Passed 2/2 faster overall (376s and 606s) with 7 outgoing replies (3/10 and 4/12).',
      ),
    },
    codex: {
      single: pendingCell(),
      taken: pendingCell(),
    },
  },
]
