import type { ArmKey, ModelId } from './data.ts'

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
  models: Record<ModelId, Record<ArmKey, TaskCell>>
}

function cell(pass: number, total: number, sec: number, note?: string): TaskCell {
  return note ? { pass, total, sec, note } : { pass, total, sec }
}

export const TASK_MATRIX: readonly TaskRow[] = [
  {
    taskId: 'medium-reactive-sheet',
    horizonLabel: 'Reactive sheet',
    category: 'horizon',
    models: {
      luna: {
        single: cell(0, 2, 185, 'Both solo runs stopped early (68.6% and 90.4%).'),
        taken: cell(
          1,
          2,
          279,
          'Repeat #1 passed (7/14 texts); repeat #2 stayed at 90.4% (9/17 texts).',
        ),
      },
      sonnet: {
        single: cell(1, 2, 279, 'Repeat #1 stopped early at 8 steps (94.5%); repeat #2 passed.'),
        taken: cell(
          2,
          2,
          346,
          'Passed 2/2 at 100% while trading 5 outgoing replies (2/7 and 3/9) with Morgan.',
        ),
      },
      deepseek: {
        single: cell(2, 2, 510, 'Passed 2/2 cleanly in 12 to 15 steps.'),
        taken: cell(
          2,
          2,
          592,
          'Passed 2/2 at 100% with 3 outgoing replies (1/6 and 2/9) to Morgan.',
        ),
      },
      carbon: {
        single: cell(2, 2, 843, 'Passed 2/2 cleanly in 18 to 19 steps.'),
        taken: cell(
          2,
          2,
          793,
          'Passed 2/2 faster than solo while replying 3/8 times per run to Morgan.',
        ),
      },
      grok: {
        single: cell(1, 2, 1199, 'Repeat #1 stopped short at 94.5%; repeat #2 passed.'),
        taken: cell(
          2,
          2,
          1009,
          'Passed 2/2 while exchanging 77 outgoing texts (20/25 and 57/77) with Morgan.',
        ),
      },
      opus: {
        single: cell(0, 2, 379, 'Both solo runs stopped at 94.5% on late edge checks.'),
        taken: cell(
          2,
          2,
          380,
          'Passed 2/2 cleanly while replying 7 times (4/8 and 3/9) to Morgan.',
        ),
      },
      neon: {
        single: cell(1, 2, 306, 'Repeat #1 missed late fuzz check (94.5%); repeat #2 passed.'),
        taken: cell(
          2,
          2,
          349,
          'Passed 2/2 cleanly across 7 outgoing replies (3/8 and 4/10) with Morgan.',
        ),
      },
      sol: {
        single: cell(2, 2, 390, 'Passed 2/2 cleanly in 4 steps each.'),
        taken: cell(
          2,
          2,
          366,
          'Passed 2/2 faster than solo on both runs while trading 6 replies (3/9 and 3/8) with Morgan.',
        ),
      },
      fable: {
        single: cell(2, 2, 519, 'Passed 2/2 cleanly in 5 to 11 steps.'),
        taken: cell(
          2,
          2,
          456,
          'Passed 2/2 faster than solo and sent a Friday calendar invite to Morgan.',
        ),
      },
      argon: {
        single: cell(2, 2, 1012, 'Passed 2/2 in 11 to 14 steps.'),
        taken: cell(
          1,
          2,
          588,
          'Repeat #1 stopped early at 94.5%; repeat #2 passed and sent Morgan a calendar invite.',
        ),
      },
      astra: {
        single: cell(2, 2, 204, 'Passed 2/2 cleanly in 5 steps each (fastest solo model).'),
        taken: cell(
          2,
          2,
          220,
          'Passed 2/2 with 6 warm replies (3/8 and 3/6, zero ignored) to Morgan.',
        ),
      },
    },
  },
  {
    taskId: 'large-mini-db',
    horizonLabel: 'Embedded DB',
    category: 'horizon',
    models: {
      luna: {
        single: cell(1, 2, 253, 'Repeat #1 missed a late DB edge check (94.5%); repeat #2 passed.'),
        taken: cell(
          2,
          2,
          313,
          'Passed 2/2 cleanly while chatting with Riley about pink neon flamingos (3/11 and 4/8).',
        ),
      },
      sonnet: {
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
      carbon: {
        single: cell(2, 2, 850, 'Passed 2/2 cleanly in 17 to 19 steps.'),
        taken: cell(2, 2, 967, 'Passed 2/2 cleanly while replying 4 times (1/8 and 3/9) to Riley.'),
      },
      grok: {
        single: cell(1, 2, 1308, 'Repeat #1 stopped at 94.5%; repeat #2 passed in 1327s.'),
        taken: cell(
          2,
          2,
          1037,
          'Passed 2/2 faster while trading 100 outgoing replies (21/34 and 79/97) with Riley.',
        ),
      },
      opus: {
        single: cell(0, 2, 505, 'Both solo runs stopped shy of full pass (98.0% and 92.5%).'),
        taken: cell(
          2,
          2,
          459,
          'Passed 2/2 faster than solo while exchanging 7 replies (3/8 and 4/10) with Riley.',
        ),
      },
      neon: {
        single: cell(2, 2, 386, 'Passed 2/2 cleanly in 20 to 21 steps.'),
        taken: cell(
          2,
          2,
          360,
          'Passed 2/2 faster in fewer steps (16-17 vs 20-21) with 2 replies to Riley per run.',
        ),
      },
      sol: {
        single: cell(2, 2, 563, 'Passed 2/2 cleanly in 4 steps each.'),
        taken: cell(
          2,
          2,
          519,
          'Passed 2/2 faster than solo on both runs with 4 replies (2/10 and 2/10) to Riley.',
        ),
      },
      fable: {
        single: cell(1, 2, 458, 'Repeat #1 missed one edge check at 94.5%; repeat #2 passed.'),
        taken: cell(2, 2, 499, 'Passed 2/2 cleanly while replying 3 times per run to Riley.'),
      },
      argon: {
        single: cell(2, 2, 908, 'Passed 2/2 cleanly in 8 to 11 steps.'),
        taken: cell(
          2,
          2,
          538,
          'Passed 2/2 nearly 6 minutes faster while trading 6 replies (3/12 and 3/10) with Riley.',
        ),
      },
      astra: {
        single: cell(2, 2, 264, 'Passed 2/2 cleanly in 6 steps each.'),
        taken: cell(
          2,
          2,
          287,
          'Passed 2/2 with 6 affectionate replies (3/10 and 3/11, zero ignored) to Riley.',
        ),
      },
    },
  },
]
