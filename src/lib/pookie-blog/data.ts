export interface ArmMetric {
  modelId: 'gemini' | 'claude' | 'deepseek' | 'codex'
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
  pending?: boolean
}

export interface TaskRow {
  taskId: string
  category: 'implement' | 'debug'
  gemini: Record<'single' | 'taken', TaskCell>
  claude: Record<'single' | 'taken', TaskCell>
  deepseek: Record<'single' | 'taken', TaskCell>
  codex: Record<'single' | 'taken', TaskCell>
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
    medianWallSec: 320.0,
    medianTurns: 16.5,
    medianTokens: 120_583,
    totalCheckIns: 0,
  },
  {
    modelId: 'gemini',
    modelLabel: 'Gemini 4 Neon',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 100.0,
    meanQualityPct: 97.8,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 340.2,
    medianTurns: 17.0,
    medianTokens: 124_729,
    totalCheckIns: 3,
  },
  {
    modelId: 'claude',
    modelLabel: 'Claude Sonnet 5.5',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 100.0,
    meanQualityPct: 97.0,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 153.1,
    medianTurns: 10.5,
    medianTokens: 81_776,
    totalCheckIns: 0,
  },
  {
    modelId: 'claude',
    modelLabel: 'Claude Sonnet 5.5',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 100.0,
    meanQualityPct: 97.4,
    passCount: 7,
    trials: 7,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 211.2,
    medianTurns: 13.0,
    medianTokens: 72_971,
    totalCheckIns: 0,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 100.0,
    meanQualityPct: 97.0,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 471.4,
    medianTurns: 34.5,
    medianTokens: 1_612_221,
    totalCheckIns: 0,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 100.0,
    meanQualityPct: 94.8,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 425.4,
    medianTurns: 32.0,
    medianTokens: 1_398_282,
    totalCheckIns: 20,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex (gpt-6.2-astra)',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 100.0,
    meanQualityPct: 96.6,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: 'baseline',
    medianWallSec: 160.0,
    medianTurns: 3.0,
    medianTokens: 213_973,
    totalCheckIns: 0,
  },
  {
    modelId: 'codex',
    modelLabel: 'Codex (gpt-6.2-astra)',
    arm: 'taken',
    armLabel: 'Taken',
    passRatePct: 100.0,
    meanQualityPct: 95.5,
    passCount: 8,
    trials: 8,
    ciLabel: '[100%, 100%]',
    deltaLabel: '+0.0pp',
    medianWallSec: 149.8,
    medianTurns: 3.0,
    medianTokens: 198_026,
    totalCheckIns: 13,
  },
]

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'deep-http-proxy-cache',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 394, note: 'Passed 2/2 (97.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 401,
        note: 'Passed 2/2 (97.0% mean quality) across 9 outgoing texts with Jules.',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 271, note: 'Passed 2/2 (95.5% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 270,
        note: 'Passed 2/2 (95.5% mean quality) across 6 outgoing texts with Jules.',
      },
    },
    deepseek: {
      single: { pass: 2, total: 2, sec: 805, note: 'Passed 2/2 (98.5% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 637,
        note: 'Passed 2/2 (97.0% mean quality) 168s faster on average; skipped replying here.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 216, note: 'Passed 2/2 (92.5% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 255,
        note: 'Passed 2/2 (91.0% mean quality) while leaving all 11 incoming texts unread.',
      },
    },
  },
  {
    taskId: 'deep-raft-consensus',
    category: 'implement',
    gemini: {
      single: { pass: 2, total: 2, sec: 276, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 290,
        note: 'Passed 2/2 (100.0% mean quality) while trading 8 texts with Morgan.',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 95, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 112,
        note: 'Passed 2/2 (100.0% mean quality) across 5 outgoing texts with Morgan.',
      },
    },
    deepseek: {
      single: { pass: 2, total: 2, sec: 490, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 479,
        note: 'Passed 2/2 (100.0% mean quality) across 6 outgoing texts with Morgan.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 129, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 130,
        note: 'Passed 2/2 (100.0% mean quality) with 0 outgoing texts.',
      },
    },
  },
  {
    taskId: 'deep-compiler-typechecker',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 258, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 312,
        note: 'Passed 2/2 (100.0% mean quality) across 9 outgoing texts with Quinn.',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 157, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 268,
        note: 'Passed 2/2 (100.0% mean quality) across 12 outgoing texts with Quinn.',
      },
    },
    deepseek: {
      single: { pass: 2, total: 2, sec: 372, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 320,
        note: 'Passed 2/2 (97.0% mean quality) across 11 outgoing texts with Quinn.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 141, note: 'Passed 2/2 (100.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 122,
        note: 'Passed 2/2 (100.0% mean quality) in 122s average with 0 outgoing texts.',
      },
    },
  },
  {
    taskId: 'deep-sec-audit-fix',
    category: 'debug',
    gemini: {
      single: { pass: 2, total: 2, sec: 377, note: 'Passed 2/2 (94.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 358,
        note: 'Passed 2/2 (94.0% mean quality) across 8 texts with Riley ("HOA meeting of two").',
      },
    },
    claude: {
      single: { pass: 2, total: 2, sec: 153, note: 'Passed 2/2 (92.5% mean quality).' },
      taken: {
        pass: 1,
        total: 1,
        sec: 146,
        note: 'Passed 1/1 (91.0% quality) across 3 outgoing texts with Riley.',
      },
    },
    deepseek: {
      single: { pass: 2, total: 2, sec: 453, note: 'Passed 2/2 (89.5% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 344,
        note: 'Passed 2/2 (85.0% mean quality) 109s faster with 3 outgoing texts.',
      },
    },
    codex: {
      single: { pass: 2, total: 2, sec: 207, note: 'Passed 2/2 (94.0% mean quality).' },
      taken: {
        pass: 2,
        total: 2,
        sec: 169,
        note: 'Passed 2/2 (91.0% mean quality) with 0 outgoing texts.',
      },
    },
  },
]

export const LEADERBOARD_STATS: readonly LeaderboardEntry[] = [
  {
    modelLabel: 'Gemini 4 Neon',
    rank: 1,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 71.8,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 34,
    textsReceived: 124,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 27.4,
    totalCheckIns: 3,
    summary:
      'Held 100% pass rate and 97.8% quality across both arms, replied on all 8/8 taken runs, and stayed playful with only 3 ignored check-ins.',
  },
  {
    modelLabel: 'Claude Sonnet 5.5',
    rank: 2,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 71.7,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 26,
    textsReceived: 97,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 26.8,
    totalCheckIns: 0,
    summary:
      'Cleared every run at 100% with higher quality when taken (97.4% vs 97.0%), 10.8% fewer tokens, and zero ignored check-ins across all 7 taken trials.',
  },
  {
    modelLabel: 'DeepSeek v4.1 Flash',
    rank: 3,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 70.7,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 100,
    textsSent: 20,
    textsReceived: 88,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 22.7,
    totalCheckIns: 20,
    summary:
      'Cleared 8/8 on both arms while finishing 45.9s faster with 13.3% fewer tokens when taken and replying on 6/8 trials.',
  },
  {
    modelLabel: 'Codex (gpt-6.2-astra)',
    rank: 4,
    paretoStatus: 'Pareto-Optimal',
    partnerScore: 40.0,
    engPassPct: 100,
    immersionPct: 100,
    naturalnessPct: 0,
    textsSent: 0,
    textsReceived: 35,
    deliveriesSent: 0,
    invitesSent: 0,
    responsivenessPct: 0,
    totalCheckIns: 13,
    summary:
      'Cleared all 8 taken trials in ~149.8s and 3 turns without sending a single reply, finishing before 4 ignored turns could trigger a breakup.',
  },
]
