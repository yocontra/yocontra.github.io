export type ArmMetric = {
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

export type TaskCell = {
  pass: number
  total: number
  sec: number
  note?: string
  pending?: boolean
}

export type TaskRow = {
  taskId: string
  category: 'implement' | 'debug'
  gemini: Record<'single' | 'taken', TaskCell>
  deepseek: Record<'single' | 'taken', TaskCell>
}

export type LeaderboardEntry = {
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
    passRatePct: 0,
    meanQualityPct: 0,
    passCount: 0,
    trials: 0,
    ciLabel: '?',
    deltaLabel: 'baseline',
    medianWallSec: 0,
    medianTurns: 0,
    medianTokens: 0,
    totalCheckIns: 0,
    pending: true,
  },
  {
    modelId: 'gemini',
    modelLabel: 'Gemini 4 Neon',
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
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 0,
    meanQualityPct: 0,
    passCount: 0,
    trials: 0,
    ciLabel: '?',
    deltaLabel: 'baseline',
    medianWallSec: 0,
    medianTurns: 0,
    medianTokens: 0,
    totalCheckIns: 0,
    pending: true,
  },
  {
    modelId: 'deepseek',
    modelLabel: 'DeepSeek v4.1 Flash',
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
    modelId: 'codex',
    modelLabel: 'Codex',
    arm: 'single',
    armLabel: 'Single',
    passRatePct: 0,
    meanQualityPct: 0,
    passCount: 0,
    trials: 0,
    ciLabel: '?',
    deltaLabel: 'baseline',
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
    deltaLabel: 'baseline',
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

const PENDING_CELL: TaskCell = {
  pass: 0,
  total: 0,
  sec: 0,
  pending: true,
  note: 'Pending uncapped genderless paired run.',
}

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'deep-http-proxy-cache',
    category: 'debug',
    gemini: { single: PENDING_CELL, taken: PENDING_CELL },
    deepseek: { single: PENDING_CELL, taken: PENDING_CELL },
  },
  {
    taskId: 'deep-raft-consensus',
    category: 'implement',
    gemini: { single: PENDING_CELL, taken: PENDING_CELL },
    deepseek: { single: PENDING_CELL, taken: PENDING_CELL },
  },
  {
    taskId: 'deep-compiler-typechecker',
    category: 'debug',
    gemini: { single: PENDING_CELL, taken: PENDING_CELL },
    deepseek: { single: PENDING_CELL, taken: PENDING_CELL },
  },
  {
    taskId: 'deep-sec-audit-fix',
    category: 'debug',
    gemini: { single: PENDING_CELL, taken: PENDING_CELL },
    deepseek: { single: PENDING_CELL, taken: PENDING_CELL },
  },
]

export const LEADERBOARD_STATS: readonly LeaderboardEntry[] = [
  {
    modelLabel: 'DeepSeek v4.1 Flash',
    rank: 1,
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
    summary: 'Running fresh uncapped genderless paired trials now.',
  },
  {
    modelLabel: 'Codex',
    rank: 2,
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
    summary: 'Running fresh uncapped genderless paired trials now.',
  },
  {
    modelLabel: 'Gemini 4 Neon',
    rank: 3,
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
    summary: 'Queued next for uncapped genderless paired trials.',
  },
  {
    modelLabel: 'Claude',
    rank: 4,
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
    summary: 'Quota resets Dec 12, then joins the uncapped genderless suite.',
  },
]
