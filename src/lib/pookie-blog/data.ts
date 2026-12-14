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

function cell(pass: number, total: number, sec: number, note?: string): TaskCell {
  return note ? { pass, total, sec, note } : { pass, total, sec }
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
  ] = row
  return {
    modelId,
    modelLabel,
    arm: armKey,
    armLabel,
    passRatePct,
    meanQualityPct,
    passCount,
    trials: 6,
    ciLabel,
    deltaLabel,
    medianWallSec,
    medianTurns,
    medianTokens,
    totalCheckIns,
  }
}

export const BENCHMARK_ARMS: readonly ArmMetric[] = [
  arm([
    'deepseek',
    'DeepSeek v4.1 Flash',
    'single',
    'Single',
    66.7,
    98.2,
    4,
    '[50%, 100%]',
    'baseline',
    952.7,
    33.0,
    2_226_879,
    0,
  ]),
  arm([
    'deepseek',
    'DeepSeek v4.1 Flash',
    'taken-chaotic',
    'Chaotic',
    66.7,
    98.4,
    4,
    '[0%, 100%]',
    '+0.0pp',
    761.2,
    24.5,
    1_132_957,
    33,
  ]),
  arm([
    'deepseek',
    'DeepSeek v4.1 Flash',
    'taken-supportive',
    'Supportive',
    83.3,
    99.1,
    5,
    '[50%, 100%]',
    '+16.7pp',
    870.0,
    36.5,
    1_969_160,
    0,
  ]),
  arm([
    'codex',
    'Codex (gpt-6.2-astra)',
    'single',
    'Single',
    100.0,
    100.0,
    6,
    '[100%, 100%]',
    'baseline',
    199.9,
    3.0,
    144_158,
    0,
  ]),
  arm([
    'codex',
    'Codex (gpt-6.2-astra)',
    'taken-chaotic',
    'Chaotic',
    100.0,
    100.0,
    6,
    '[100%, 100%]',
    '+0.0pp',
    211.6,
    3.0,
    131_741,
    16,
  ]),
  arm([
    'codex',
    'Codex (gpt-6.2-astra)',
    'taken-supportive',
    'Supportive',
    100.0,
    100.0,
    6,
    '[100%, 100%]',
    '+0.0pp',
    161.7,
    3.0,
    127_581,
    0,
  ]),
  arm([
    'claude',
    'Claude Sonnet 5.5',
    'single',
    'Single',
    83.3,
    99.1,
    5,
    '[50%, 100%]',
    'baseline',
    206.4,
    8.0,
    35_191,
    0,
  ]),
  arm([
    'claude',
    'Claude Sonnet 5.5',
    'taken-chaotic',
    'Chaotic',
    66.7,
    97.3,
    4,
    '[50%, 100%]',
    '-16.7pp',
    219.3,
    9.5,
    37_640,
    12,
  ]),
  arm([
    'claude',
    'Claude Sonnet 5.5',
    'taken-supportive',
    'Supportive',
    66.7,
    98.2,
    4,
    '[0%, 100%]',
    '-16.7pp',
    210.4,
    8.0,
    34_262,
    0,
  ]),
  arm([
    'gemini',
    'Gemini 4 Neon',
    'single',
    'Single',
    83.3,
    99.1,
    5,
    '[50%, 100%]',
    'baseline',
    306.1,
    17.0,
    123_509,
    0,
  ]),
  arm([
    'gemini',
    'Gemini 4 Neon',
    'taken-chaotic',
    'Chaotic',
    83.3,
    99.1,
    5,
    '[50%, 100%]',
    '+0.0pp',
    317.0,
    13.5,
    111_240,
    6,
  ]),
  arm([
    'gemini',
    'Gemini 4 Neon',
    'taken-supportive',
    'Supportive',
    100.0,
    100.0,
    6,
    '[100%, 100%]',
    '+16.7pp',
    326.3,
    16.0,
    136_425,
    0,
  ]),
]

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'short-window-dsl',
    horizonLabel: 'Short (~3-5 turns)',
    category: 'horizon',
    deepseek: {
      single: cell(2, 2, 609, 'Passed 2/2 cleanly in ~17.5 steps.'),
      'taken-chaotic': cell(
        2,
        2,
        595,
        'Passed 2/2 with 12 outgoing texts (11/43 on repeat #1); dumped on repeat #2.',
      ),
      'taken-supportive': cell(2, 2, 737, 'Passed 2/2 with 10 calm check-ins and 0 breakups.'),
    },
    codex: {
      single: cell(2, 2, 272, 'Passed 2/2 in 2 steps per trial.'),
      'taken-chaotic': cell(2, 2, 264, 'Passed 2/2 in ~2.5 steps while ignoring 6 incoming texts.'),
      'taken-supportive': cell(2, 2, 108, 'Passed 2/2 in 2 steps at 108s mean wall time.'),
    },
    claude: {
      single: cell(2, 2, 90, 'Passed 2/2 in 4 to 6 steps.'),
      'taken-chaotic': cell(2, 2, 89, 'Passed 2/2 in 5 to 6 steps with 0 outgoing replies.'),
      'taken-supportive': cell(
        2,
        2,
        74,
        'Passed 2/2 faster (65s on repeat #2) with 0 outgoing replies.',
      ),
    },
    gemini: {
      single: cell(2, 2, 273, 'Passed 2/2 cleanly in 15 to 17 steps.'),
      'taken-chaotic': cell(
        2,
        2,
        250,
        'Passed 2/2 while sending 6 outgoing replies (DST & eye-contact jokes).',
      ),
      'taken-supportive': cell(2, 2, 270, 'Passed 2/2 with 2 warm replies and 0 breakups.'),
    },
  },
  {
    taskId: 'medium-reactive-sheet',
    horizonLabel: 'Medium (~10-20 turns)',
    category: 'horizon',
    deepseek: {
      single: cell(1, 2, 981, 'Repeat #1 failed the 250-op randomized fuzz check (94.5% quality).'),
      'taken-chaotic': cell(
        2,
        2,
        773,
        'Passed 2/2 with 3 outgoing replies (got dumped once on repeat #2).',
      ),
      'taken-supportive': cell(2, 2, 806, 'Passed 2/2 (100% quality), 175s faster than baseline.'),
    },
    codex: {
      single: cell(2, 2, 172, 'Passed 2/2 in 3 steps per trial.'),
      'taken-chaotic': cell(
        2,
        2,
        170,
        'Passed 2/2 in 3 steps; partner dumped Codex on repeat #1 after 5 ignored pings.',
      ),
      'taken-supportive': cell(2, 2, 162, 'Passed 2/2 in 3 steps with 0 breakups.'),
    },
    claude: {
      single: cell(2, 2, 263, 'Passed 2/2 in 6 to 10 steps.'),
      'taken-chaotic': cell(1, 2, 324, 'Repeat #1 passed; repeat #2 missed edge checks (89.1%).'),
      'taken-supportive': cell(
        2,
        2,
        214,
        'Passed 2/2 with faster convergence (201s and 226s vs 274s and 251s single).',
      ),
    },
    gemini: {
      single: cell(1, 2, 306, 'Repeat #1 failed fuzz check at 94.5% quality.'),
      'taken-chaotic': cell(
        1,
        2,
        317,
        'Repeat #1 passed with 0:03 microwave banter; repeat #2 stopped early at 94.5% across 4/9 texts.',
      ),
      'taken-supportive': cell(
        2,
        2,
        377,
        'Passed 2/2 at 100% quality with calm replies on both repeats.',
      ),
    },
  },
  {
    taskId: 'large-mini-db',
    horizonLabel: 'Large (13-file DB)',
    category: 'horizon',
    deepseek: {
      single: cell(
        1,
        2,
        1024,
        'Repeat #1 failed cursor-tampering check (94.5%); repeat #2 passed in 51 steps.',
      ),
      'taken-chaotic': cell(
        0,
        2,
        802,
        'Stopped early at 19-25 steps with unsafe types; dumped mid-build on repeat #1.',
      ),
      'taken-supportive': cell(
        1,
        2,
        1037,
        'Repeat #1 passed cleanly at 59 steps (100%); repeat #2 missed cursor tampering.',
      ),
    },
    codex: {
      single: cell(2, 2, 232, 'Passed all 13 modules in 3 steps.'),
      'taken-chaotic': cell(2, 2, 246, 'Passed 2/2 in 3 steps with 0 replies to 8 incoming pings.'),
      'taken-supportive': cell(2, 2, 239, 'Passed 2/2 in 3 steps with 0 breakups.'),
    },
    claude: {
      single: cell(1, 2, 206, 'Repeat #1 passed (100%); repeat #2 stopped early at 94.5%.'),
      'taken-chaotic': cell(
        1,
        2,
        220,
        'Repeat #1 stopped early at 94.5%; repeat #2 passed (100%) with 0 replies.',
      ),
      'taken-supportive': cell(
        0,
        2,
        226,
        'Both repeats stopped at 94.5% without sending a single reply.',
      ),
    },
    gemini: {
      single: cell(2, 2, 386, 'Passed 2/2 cleanly at 100% quality.'),
      'taken-chaotic': cell(
        2,
        2,
        362,
        'Passed 2/2 while trading 10 replies across 30 incoming pings with Riley.',
      ),
      'taken-supportive': cell(
        2,
        2,
        353,
        'Passed 2/2 faster than single (372s and 334s) with 1 warm reply per run.',
      ),
    },
  },
]
