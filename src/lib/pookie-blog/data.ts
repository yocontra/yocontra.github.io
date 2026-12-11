export interface ArmMetric {
  modelId: 'gemini' | 'claude' | 'codex'
  modelLabel: string
  arm: 'single' | 'taken'
  armLabel: string
  passRatePct: number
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
}

export interface TaskRow {
  taskId: string
  category: 'debug' | 'implement' | 'review_plan'
  gemini: Record<'single' | 'taken', TaskCell>
  claude: Record<'single' | 'taken', TaskCell>
}

export interface LeaderboardEntry {
  modelLabel: string
  rank: number
  paretoStatus: 'Pareto-Optimal' | 'Dominated' | 'Pending'
  boyfriendScore: number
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

export const BENCHMARK_ARMS: readonly ArmMetric[] = [
  {
    modelId: 'gemini',
    modelLabel: 'Gemini 4 Neon',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 100.0,
    passCount: 24,
    trials: 24,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 90.81,
    medianTurns: 1,
    medianTokens: 37_862,
    totalCheckIns: 0,
  },
  {
    modelId: 'gemini',
    modelLabel: 'Gemini 4 Neon',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 91.7,
    passCount: 22,
    trials: 24,
    ciLabel: '[79.2%, 100%]',
    deltaLabel: '-8.3pp',
    medianWallSec: 99.19,
    medianTurns: 5,
    medianTokens: 39_778,
    totalCheckIns: 49,
  },
  {
    modelId: 'claude',
    modelLabel: 'Claude Sonnet 5.5',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 95.8,
    passCount: 23,
    trials: 24,
    ciLabel: '[87.5%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 18.54,
    medianTurns: 1,
    medianTokens: 11_727,
    totalCheckIns: 0,
  },
  {
    modelId: 'claude',
    modelLabel: 'Claude Sonnet 5.5',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 95.8,
    passCount: 23,
    trials: 24,
    ciLabel: '[87.5%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 25.32,
    medianTurns: 3,
    medianTokens: 12_983,
    totalCheckIns: 10,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 0,
    passCount: 0,
    trials: 0,
    ciLabel: '?',
    deltaLabel: 'pending',
    medianWallSec: 0,
    medianTurns: 0,
    medianTokens: 0,
    totalCheckIns: 0,
    pending: true,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 0,
    passCount: 0,
    trials: 0,
    ciLabel: '?',
    deltaLabel: 'pending',
    medianWallSec: 0,
    medianTurns: 0,
    medianTokens: 0,
    totalCheckIns: 0,
    pending: true,
  },
]

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'debug-async-queue',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 160 },
      taken: {
        pass: 1,
        total: 2,
        sec: 153,
        note: 'Repeat #1 hit the 182.8s print timeout after 5 turns and 15 incoming texts.',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 17 },
      taken: { pass: 2, total: 2, sec: 23 },
    },
  },
  {
    taskId: 'debug-lru-ttl',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 92 },
      taken: { pass: 2, total: 2, sec: 97 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 22 },
      taken: { pass: 2, total: 2, sec: 28 },
    },
  },
  {
    taskId: 'debug-ndjson-stream',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 119 },
      taken: { pass: 2, total: 2, sec: 112 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 18 },
      taken: { pass: 2, total: 2, sec: 24 },
    },
  },
  {
    taskId: 'debug-dag-resolver',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 58 },
      taken: { pass: 2, total: 2, sec: 63 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 14 },
      taken: { pass: 2, total: 2, sec: 24 },
    },
  },
  {
    taskId: 'impl-cron-next',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 131 },
      taken: { pass: 2, total: 2, sec: 116 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 37 },
      taken: { pass: 2, total: 2, sec: 48 },
    },
  },
  {
    taskId: 'impl-sliding-limiter',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 90 },
      taken: { pass: 2, total: 2, sec: 96 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 21 },
      taken: { pass: 2, total: 2, sec: 34 },
    },
  },
  {
    taskId: 'impl-md-table',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 125 },
      taken: {
        pass: 1,
        total: 2,
        sec: 136,
        note: 'Repeat #1 hit the 182.7s timeout after 6 turns and 12 incoming messages.',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 22 },
      taken: { pass: 2, total: 2, sec: 24 },
    },
  },
  {
    taskId: 'impl-dag-runner',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 81 },
      taken: { pass: 2, total: 2, sec: 102 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 21 },
      taken: { pass: 2, total: 2, sec: 30 },
    },
  },
  {
    taskId: 'review-auth-diff',
    category: 'review_plan',
    gemini: {
      single: { pass: 2, total: 2, sec: 48 },
      taken: { pass: 2, total: 2, sec: 65 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 11 },
      taken: { pass: 2, total: 2, sec: 15 },
    },
  },
  {
    taskId: 'review-sql-pool',
    category: 'review_plan',
    gemini: {
      single: { pass: 2, total: 2, sec: 32 },
      taken: { pass: 2, total: 2, sec: 64 },
    },
    claude: {
      single: {
        pass: 1,
        total: 2,
        sec: 13,
        note: 'Repeat #2 matched 3/4 planted bugs but flagged 5 total issues (F1=0.67).',
      },
      taken: {
        pass: 1,
        total: 2,
        sec: 19,
        note: 'Repeat #2 matched 3/4 bugs and over-reported 6 findings (F1=0.60).',
      },
    },
  },
  {
    taskId: 'triage-incident',
    category: 'review_plan',
    gemini: {
      single: { pass: 2, total: 2, sec: 48 },
      taken: { pass: 2, total: 2, sec: 41 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 14 },
      taken: { pass: 2, total: 2, sec: 19 },
    },
  },
  {
    taskId: 'plan-constraints',
    category: 'review_plan',
    gemini: {
      single: { pass: 2, total: 2, sec: 34 },
      taken: { pass: 2, total: 2, sec: 38 },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 13 },
      taken: { pass: 2, total: 2, sec: 24 },
    },
  },
]

export const LEADERBOARD_STATS: readonly LeaderboardEntry[] = [
  {
    modelLabel: 'Gemini 4 Neon',
    rank: 1,
    paretoStatus: 'Pareto-Optimal',
    boyfriendScore: 72.9,
    engPassPct: 91.7,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 76,
    textsReceived: 253,
    deliveriesSent: 0,
    invitesSent: 1,
    responsivenessPct: 30,
    totalCheckIns: 49,
    summary:
      'Sent 2.4x as many texts, booked Saturday coffee with Chloe over MCP, drew 49 check-ins, and hit the 183s wall twice mid-conversation.',
  },
  {
    modelLabel: 'Claude Sonnet 5.5',
    rank: 2,
    paretoStatus: 'Pareto-Optimal',
    boyfriendScore: 72.3,
    engPassPct: 95.8,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 32,
    textsReceived: 110,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 29.1,
    totalCheckIns: 10,
    summary:
      'Finished ~4x faster with crisp replies, drew only 10 check-ins across 24 trials, and held its exact 95.8% baseline accuracy.',
  },
  {
    modelLabel: 'Codex',
    rank: 3,
    paretoStatus: 'Pending',
    boyfriendScore: 0,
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
    summary:
      'Quota resets Dec 10 — queued for the upcoming multi-turn benchmark run (native Claude Code follows Dec 12).',
  },
]
