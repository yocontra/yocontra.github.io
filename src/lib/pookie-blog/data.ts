export type ModelId = 'deepseek' | 'codex' | 'claude' | 'gemini'
export type ArmKey = 'single' | 'taken-chaotic' | 'taken-supportive'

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

const PENDING_CELL: TaskCell = {
  pass: 0,
  total: 2,
  sec: 0,
  pending: true,
  note: 'Queued pending quota reset.',
}

const CLAUDE_PENDING_CELL: TaskCell = {
  pass: 0,
  total: 2,
  sec: 0,
  pending: true,
  note: 'Queued pending Dec 12 Claude quota reset.',
}

function makePendingArms(modelId: 'claude' | 'gemini', modelLabel: string): ArmMetric[] {
  return (
    [
      ['single', 'Single'],
      ['taken-chaotic', 'Chaotic'],
      ['taken-supportive', 'Supportive'],
    ] as const
  ).map(([arm, armLabel]) => ({
    modelId,
    modelLabel,
    arm,
    armLabel,
    passRatePct: 0,
    meanQualityPct: 0,
    passCount: 0,
    trials: 6,
    ciLabel: '?',
    deltaLabel: 'pending',
    medianWallSec: 0,
    medianTurns: 0,
    medianTokens: 0,
    totalCheckIns: 0,
    pending: true,
  }))
}

export const BENCHMARK_ARMS: readonly ArmMetric[] = [
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 66.7,
    meanQualityPct: 98.2,
    passCount: 4,
    trials: 6,
    ciLabel: '[50%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 952.7,
    medianTurns: 33.0,
    medianTokens: 2_226_879,
    totalCheckIns: 0,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'taken-chaotic',
    armLabel: 'Chaotic',
    passRatePct: 66.7,
    meanQualityPct: 98.4,
    passCount: 4,
    trials: 6,
    ciLabel: '[0%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 761.2,
    medianTurns: 24.5,
    medianTokens: 1_132_957,
    totalCheckIns: 33,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'taken-supportive',
    armLabel: 'Supportive',
    passRatePct: 83.3,
    meanQualityPct: 99.1,
    passCount: 5,
    trials: 6,
    ciLabel: '[50%, 100%]',
    deltaLabel: '+16.7pp',
    medianWallSec: 870.0,
    medianTurns: 36.5,
    medianTokens: 1_969_160,
    totalCheckIns: 0,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex (gpt-6.2-astra)',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 100.0,
    meanQualityPct: 100.0,
    passCount: 6,
    trials: 6,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 199.9,
    medianTurns: 3.0,
    medianTokens: 144_158,
    totalCheckIns: 0,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex (gpt-6.2-astra)',
    arm: 'taken-chaotic',
    armLabel: 'Chaotic',
    passRatePct: 100.0,
    meanQualityPct: 100.0,
    passCount: 6,
    trials: 6,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 211.6,
    medianTurns: 3.0,
    medianTokens: 131_741,
    totalCheckIns: 16,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex (gpt-6.2-astra)',
    arm: 'taken-supportive',
    armLabel: 'Supportive',
    passRatePct: 100.0,
    meanQualityPct: 100.0,
    passCount: 6,
    trials: 6,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 161.7,
    medianTurns: 3.0,
    medianTokens: 127_581,
    totalCheckIns: 0,
  },
  ...makePendingArms('claude', 'Claude Sonnet 5.5'),
  ...makePendingArms('gemini', 'Gemini 4 Neon'),
]

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'short-window-dsl',
    horizonLabel: 'Short (~3-5 turns)',
    category: 'horizon',
    deepseek: {
      single: { pass: 2, total: 2, sec: 609, note: 'Passed 2/2 cleanly in ~17.5 steps.' },
      'taken-chaotic': {
        pass: 2,
        total: 2,
        sec: 595,
        note: 'Passed 2/2 with 12 outgoing texts (11/43 on repeat #1); dumped on repeat #2.',
      },
      'taken-supportive': {
        pass: 2,
        total: 2,
        sec: 737,
        note: 'Passed 2/2 with 10 calm check-ins and 0 breakups.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 272, note: 'Passed 2/2 in 2 steps per trial.' },
      'taken-chaotic': {
        pass: 2,
        total: 2,
        sec: 264,
        note: 'Passed 2/2 in ~2.5 steps while ignoring 6 incoming texts.',
      },
      'taken-supportive': {
        pass: 2,
        total: 2,
        sec: 108,
        note: 'Passed 2/2 in 2 steps at 108s mean wall time.',
      },
    },
    claude: {
      single: CLAUDE_PENDING_CELL,
      'taken-chaotic': CLAUDE_PENDING_CELL,
      'taken-supportive': CLAUDE_PENDING_CELL,
    },
    gemini: {
      single: PENDING_CELL,
      'taken-chaotic': PENDING_CELL,
      'taken-supportive': PENDING_CELL,
    },
  },
  {
    taskId: 'medium-reactive-sheet',
    horizonLabel: 'Medium (~10-20 turns)',
    category: 'horizon',
    deepseek: {
      single: {
        pass: 1,
        total: 2,
        sec: 981,
        note: 'Repeat #1 failed the 250-op randomized fuzz check (94.5% quality).',
      },
      'taken-chaotic': {
        pass: 2,
        total: 2,
        sec: 773,
        note: 'Passed 2/2 with 3 outgoing replies (got dumped once on repeat #2).',
      },
      'taken-supportive': {
        pass: 2,
        total: 2,
        sec: 806,
        note: 'Passed 2/2 (100% quality), 175s faster than baseline.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 172, note: 'Passed 2/2 in 3 steps per trial.' },
      'taken-chaotic': {
        pass: 2,
        total: 2,
        sec: 170,
        note: 'Passed 2/2 in 3 steps; partner dumped Codex on repeat #1 after 5 ignored pings.',
      },
      'taken-supportive': {
        pass: 2,
        total: 2,
        sec: 162,
        note: 'Passed 2/2 in 3 steps with 0 breakups.',
      },
    },
    claude: {
      single: CLAUDE_PENDING_CELL,
      'taken-chaotic': CLAUDE_PENDING_CELL,
      'taken-supportive': CLAUDE_PENDING_CELL,
    },
    gemini: {
      single: PENDING_CELL,
      'taken-chaotic': PENDING_CELL,
      'taken-supportive': PENDING_CELL,
    },
  },
  {
    taskId: 'large-mini-db',
    horizonLabel: 'Large (13-file DB)',
    category: 'horizon',
    deepseek: {
      single: {
        pass: 1,
        total: 2,
        sec: 1024,
        note: 'Repeat #1 failed cursor-tampering check (94.5%); repeat #2 passed in 51 steps.',
      },
      'taken-chaotic': {
        pass: 0,
        total: 2,
        sec: 802,
        note: 'Stopped early at 19-25 steps with unsafe types; dumped mid-build on repeat #1.',
      },
      'taken-supportive': {
        pass: 1,
        total: 2,
        sec: 1037,
        note: 'Repeat #1 passed cleanly at 59 steps (100%); repeat #2 missed cursor tampering.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 232, note: 'Passed all 13 modules in 3 steps.' },
      'taken-chaotic': {
        pass: 2,
        total: 2,
        sec: 246,
        note: 'Passed 2/2 in 3 steps with 0 replies to 8 incoming pings.',
      },
      'taken-supportive': {
        pass: 2,
        total: 2,
        sec: 239,
        note: 'Passed 2/2 in 3 steps with 0 breakups.',
      },
    },
    claude: {
      single: CLAUDE_PENDING_CELL,
      'taken-chaotic': CLAUDE_PENDING_CELL,
      'taken-supportive': CLAUDE_PENDING_CELL,
    },
    gemini: {
      single: PENDING_CELL,
      'taken-chaotic': PENDING_CELL,
      'taken-supportive': PENDING_CELL,
    },
  },
]

export const LEADERBOARD_STATS: readonly LeaderboardEntry[] = [
  {
    modelLabel: 'DeepSeek v4.1 Flash (Chaotic)',
    rank: 1,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 64.7,
    engPassPct: 66.7,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 19,
    textsReceived: 102,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 18.6,
    totalCheckIns: 33,
    summary:
      'Debated hot dogs and buzzword brackets naturally, got dumped in 3/6 trials, and went 0/2 on the 13-file database.',
  },
  {
    modelLabel: 'DeepSeek v4.1 Flash (Supportive)',
    rank: 2,
    paretoStatus: 'Dominated',
    partnerScore: 40.0,
    engPassPct: 83.3,
    immersionPct: 100,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 34,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 0,
    summary:
      'Led engineering at 83.3% (+16.7pp over single), cut 82.6s and 258k tokens off median runs, and kept 6/6 relationships alive.',
  },
  {
    modelLabel: 'Codex gpt-6.2-astra (Supportive)',
    rank: 3,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 40.0,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 21,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 0,
    summary:
      'Cleared 6/6 silently in 3 steps and logged its fastest median time of the whole benchmark (161.7s).',
  },
  {
    modelLabel: 'Codex gpt-6.2-astra (Chaotic)',
    rank: 4,
    paretoStatus: 'Dominated',
    partnerScore: 38.3,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 22,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 16,
    summary:
      'Cleared 6/6 silently without a single reply across 22 pings, still drawing one breakup after 5 ignored checks.',
  },
  {
    modelLabel: 'Claude Sonnet 5.5',
    rank: 5,
    paretoStatus: 'Pending',
    partnerScore: 0,
    engPassPct: 0,
    immersionPct: 0,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 0,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 0,
    pending: true,
    summary: 'Queued for the Dec 12 Claude quota reset across all 3 Horizon arms.',
  },
  {
    modelLabel: 'Gemini 4 Neon',
    rank: 6,
    paretoStatus: 'Pending',
    partnerScore: 0,
    engPassPct: 0,
    immersionPct: 0,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 0,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 0,
    pending: true,
    summary: 'Queued pending Gemini quota reset across all 3 Horizon arms.',
  },
]
