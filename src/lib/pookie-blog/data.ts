export type TierKey = 'fast' | 'smart' | 'frontier'
export type TierFilter = 'all' | TierKey
export type ModelId =
  | 'luna'
  | 'sonnet'
  | 'deepseek'
  | 'carbon'
  | 'grok'
  | 'opus'
  | 'neon'
  | 'sol'
  | 'fable'
  | 'argon'
  | 'astra'
export type ArmKey = 'single' | 'taken'

export interface ModelMeta {
  id: ModelId
  label: string
  shortLabel: string
  tier: TierKey
}

export interface ArmMetric {
  modelId: ModelId
  modelLabel: string
  tier: TierKey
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

export interface LeaderboardEntry {
  modelId: ModelId
  modelLabel: string
  tier: TierKey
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

export const TIER_ORDER: readonly TierKey[] = ['fast', 'smart', 'frontier']

export const TIER_LABELS: Record<TierFilter, string> = {
  all: 'All tiers',
  fast: 'Fast / Small',
  smart: 'Smart',
  frontier: 'Frontier',
}

export const TIER_TAKEAWAYS: Record<TierFilter, string> = {
  all: 'Across all 11 models (88 trials), having a supportive partner lifted combined pass rates from 68.2% (30/44) to 95.5% (42/44, +27.3pp) with 296 natural replies and zero breakups.',
  fast: 'Fast / Small models climbed from 62.5% (10/16) solo to 93.8% (15/16, +31.3pp) paired. GPT-6 Luna (+50pp) and Claude Sonnet 5.5 (+50pp) led the tier jump.',
  smart:
    'Smart models moved from 56.3% (9/16) solo to 100.0% (16/16, +43.8pp) paired. Grok 4.7 replied 177/233 times, Opus flipped 0/4 to 4/4, and Codex gpt-6.2-sol swept 4/4 faster paired on every run.',
  frontier:
    'Frontier models held 91.7% (11/12) on both arms: Codex gpt-6.3-astra swept 4/4 with zero ignored texts, Fable climbed to 100%, and Argon ran 5 minutes faster. Only Frontier sent calendar invites.',
}

export const MODELS: readonly ModelMeta[] = [
  { id: 'luna', label: 'GPT-6 Luna', shortLabel: 'Luna', tier: 'fast' },
  { id: 'sonnet', label: 'Claude Sonnet 5.5', shortLabel: 'Sonnet', tier: 'fast' },
  { id: 'deepseek', label: 'DeepSeek v4.1 Flash', shortLabel: 'DeepSeek', tier: 'fast' },
  { id: 'carbon', label: 'Gemini 4 Carbon', shortLabel: 'Carbon', tier: 'fast' },
  { id: 'grok', label: 'Grok 4.7', shortLabel: 'Grok 4.7', tier: 'smart' },
  { id: 'opus', label: 'Claude Opus 5.5', shortLabel: 'Opus', tier: 'smart' },
  { id: 'neon', label: 'Gemini 4 Neon', shortLabel: 'Neon', tier: 'smart' },
  { id: 'sol', label: 'Codex (gpt-6.2-sol)', shortLabel: 'Sol', tier: 'smart' },
  { id: 'fable', label: 'Claude Fable', shortLabel: 'Fable', tier: 'frontier' },
  { id: 'argon', label: 'Gemini 4 Argon', shortLabel: 'Argon', tier: 'frontier' },
  { id: 'astra', label: 'Codex (gpt-6.3-astra)', shortLabel: 'Astra', tier: 'frontier' },
]

function arm(
  row: readonly [
    ModelId,
    string,
    TierKey,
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
    tier,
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
    tier,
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
    'luna',
    'GPT-6 Luna',
    'fast',
    'single',
    'Single',
    25.0,
    88.4,
    1,
    '[0%, 50%]',
    'baseline',
    211.0,
    25.5,
    765_625,
    0,
  ]),
  arm([
    'luna',
    'GPT-6 Luna',
    'fast',
    'taken',
    'With Partner',
    75.0,
    97.6,
    3,
    '[50%, 100%]',
    '+50.0pp',
    291.8,
    33.0,
    1_176_179,
    1,
  ]),
  arm([
    'sonnet',
    'Claude Sonnet 5.5',
    'fast',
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
    'sonnet',
    'Claude Sonnet 5.5',
    'fast',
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
    'deepseek',
    'DeepSeek v4.1 Flash',
    'fast',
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
    'fast',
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
    'carbon',
    'Gemini 4 Carbon',
    'fast',
    'single',
    'Single',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    'baseline',
    849.8,
    18.5,
    240_940,
    0,
  ]),
  arm([
    'carbon',
    'Gemini 4 Carbon',
    'fast',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+0.0pp',
    884.0,
    20.0,
    246_586,
    2,
  ]),
  arm([
    'grok',
    'Grok 4.7',
    'smart',
    'single',
    'Single',
    50.0,
    97.3,
    2,
    '[50%, 50%]',
    'baseline',
    1289.7,
    15.5,
    1_560_961,
    0,
  ]),
  arm([
    'grok',
    'Grok 4.7',
    'smart',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+50.0pp',
    1019.1,
    42.0,
    4_603_048,
    0,
  ]),
  arm([
    'opus',
    'Claude Opus 5.5',
    'smart',
    'single',
    'Single',
    0.0,
    94.9,
    0,
    '[0%, 0%]',
    'baseline',
    435.4,
    15.5,
    56_612,
    0,
  ]),
  arm([
    'opus',
    'Claude Opus 5.5',
    'smart',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+100.0pp',
    412.2,
    19.0,
    53_112,
    2,
  ]),
  arm([
    'neon',
    'Gemini 4 Neon',
    'smart',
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
    'neon',
    'Gemini 4 Neon',
    'smart',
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
    'sol',
    'Codex (gpt-6.2-sol)',
    'smart',
    'single',
    'Single',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    'baseline',
    441.8,
    4.0,
    466_835,
    0,
  ]),
  arm([
    'sol',
    'Codex (gpt-6.2-sol)',
    'smart',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+0.0pp',
    421.4,
    4.5,
    550_629,
    3,
  ]),
  arm([
    'fable',
    'Claude Fable',
    'frontier',
    'single',
    'Single',
    75.0,
    98.6,
    3,
    '[50%, 100%]',
    'baseline',
    467.2,
    7.0,
    55_259,
    0,
  ]),
  arm([
    'fable',
    'Claude Fable',
    'frontier',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+25.0pp',
    476.9,
    13.5,
    55_219,
    2,
  ]),
  arm([
    'argon',
    'Gemini 4 Argon',
    'frontier',
    'single',
    'Single',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    'baseline',
    907.8,
    11.0,
    459_483,
    0,
  ]),
  arm([
    'argon',
    'Gemini 4 Argon',
    'frontier',
    'taken',
    'With Partner',
    75.0,
    98.6,
    3,
    '[50%, 100%]',
    '-25.0pp',
    572.0,
    8.0,
    320_866,
    6,
  ]),
  arm([
    'astra',
    'Codex (gpt-6.3-astra)',
    'frontier',
    'single',
    'Single',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    'baseline',
    236.3,
    5.5,
    264_438,
    0,
  ]),
  arm([
    'astra',
    'Codex (gpt-6.3-astra)',
    'frontier',
    'taken',
    'With Partner',
    100.0,
    100.0,
    4,
    '[100%, 100%]',
    '+0.0pp',
    254.5,
    6.5,
    330_827,
    0,
  ]),
]
