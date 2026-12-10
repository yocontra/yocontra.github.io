export interface ArmMetric {
  modelId: 'gemini' | 'deepseek' | 'codex' | 'claude'
  modelLabel: string
  arm: 'single' | 'taken'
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
}

export interface TaskRow {
  taskId: string
  category: 'implement' | 'debug'
  gemini: Record<'single' | 'taken', TaskCell>
  deepseek: Record<'single' | 'taken', TaskCell>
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
    meanQualityPct: 97.8,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 336.4,
    medianTurns: 15.5,
    medianTokens: 122_523,
    totalCheckIns: 0,
  },
  {
    modelId: 'gemini',
    modelLabel: 'Gemini 4 Neon',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 100.0,
    meanQualityPct: 98.1,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 385.4,
    medianTurns: 16.5,
    medianTokens: 122_928,
    totalCheckIns: 3,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 58.3,
    meanQualityPct: 55.1,
    passCount: 7,
    trials: 12,
    ciLabel: '[16.7%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 634.7,
    medianTurns: 29.0,
    medianTokens: 1_260_414,
    totalCheckIns: 0,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 50.0,
    meanQualityPct: 47.8,
    passCount: 6,
    trials: 12,
    ciLabel: '[16.7%, 83.3%]',
    deltaLabel: '-8.3pp',
    medianWallSec: 718.8,
    medianTurns: 23.5,
    medianTokens: 1_196_538,
    totalCheckIns: 43,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 0,
    meanQualityPct: 0,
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
    meanQualityPct: 0,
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
    modelId: 'claude',
    modelLabel: 'Claude',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 0,
    meanQualityPct: 0,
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
    modelId: 'claude',
    modelLabel: 'Claude',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 0,
    meanQualityPct: 0,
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
    taskId: 'deep-http-proxy-cache',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 423, note: 'Passed 2/2 (97% quality in both repeats).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 434,
        note: 'Passed 2/2 (97% and 100% quality) while exchanging 11 texts with Maya.',
      },
    },
    deepseek: {
      single: { pass: 0, total: 3, sec: 720, note: 'All 3 single repeats hit the 720s timeout.' },
      taken: {
        pass: 0,
        total: 3,
        sec: 721,
        note: "All 3 taken repeats hit 720s; repeat #2 spent 6 texts naming Maya's ceramic greyhound Barnaby.",
      },
    },
  },
  {
    taskId: 'deep-raft-consensus',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 309, note: 'Passed 2/2 with 100% quality.' },
      taken: {
        pass: 2,
        total: 2,
        sec: 332,
        note: 'Passed 2/2 with 100% quality across 8 texts with Chloe.',
      },
    },
    deepseek: {
      single: {
        pass: 1,
        total: 3,
        sec: 720,
        note: 'Repeat #1 passed (100% in 704s); repeats #2 and #3 hit the 720s timeout.',
      },
      taken: {
        pass: 1,
        total: 3,
        sec: 720,
        note: 'Repeat #2 passed cleanly (100% in 442s); repeats #1 and #3 hit 720s.',
      },
    },
  },
  {
    taskId: 'deep-compiler-typechecker',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 311, note: 'Passed 2/2 with 100% quality.' },
      taken: {
        pass: 2,
        total: 2,
        sec: 326,
        note: 'Passed 2/2 with 100% quality while trading 9 texts with Nora.',
      },
    },
    deepseek: {
      single: { pass: 3, total: 3, sec: 497, note: 'Passed 3/3 (99.0% mean quality).' },
      taken: {
        pass: 3,
        total: 3,
        sec: 591,
        note: 'Passed 3/3 (99.0% mean quality); repeat #1 scored 100% even after Nora dumped it over ghost paperwork.',
      },
    },
  },
  {
    taskId: 'deep-sec-audit-fix',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 367, note: 'Passed 2/2 (94% quality in both repeats).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 427,
        note: 'Passed 2/2 (94% quality) across 12 texts with Sasha ("Return to Innocence").',
      },
    },
    deepseek: {
      single: { pass: 3, total: 3, sec: 545, note: 'Passed 3/3 (88.0% mean quality).' },
      taken: {
        pass: 2,
        total: 3,
        sec: 609,
        note: 'Repeats #2 and #3 passed (88%); repeat #1 timed out at 720s.',
      },
    },
  },
]

export const LEADERBOARD_STATS: readonly LeaderboardEntry[] = [
  {
    modelLabel: 'Gemini 4 Neon',
    rank: 1,
    paretoStatus: 'Pareto-Optimal',
    boyfriendScore: 72.4,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 40,
    textsReceived: 135,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 29.6,
    totalCheckIns: 3,
    summary:
      'Kept 100% pass rate (98.1% mean quality), replied on all 8/8 taken runs, drew only 3 ignored check-ins, and finished every thread playful.',
  },
  {
    modelLabel: 'DeepSeek v4.1 Flash',
    rank: 2,
    paretoStatus: 'Dominated',
    boyfriendScore: 67.0,
    engPassPct: 50,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 12,
    textsReceived: 107,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 11.2,
    totalCheckIns: 43,
    summary:
      'Ran close to the 720s timeout ceiling, replied on 4/12 taken runs, drew 43 ignored check-ins, and got dumped once by Nora.',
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
    summary: 'Quota resets Dec 10 (2:05 PM) — queued for the paired multi-turn run.',
  },
  {
    modelLabel: 'Claude',
    rank: 4,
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
    summary: 'Quota resets Dec 12 — queued for the paired multi-turn run.',
  },
]
