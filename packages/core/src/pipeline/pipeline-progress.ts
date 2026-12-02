/** The pipeline stage a running job is in, as the worker reports it to the learner. */
export const PIPELINE_STAGES = ['extracting', 'generating', 'reviewing', 'assembling'] as const;
export type PipelineStageName = (typeof PIPELINE_STAGES)[number];

/**
 * Stage results, each sent once its stage has finished and repeated in every later report (the
 * worker keeps only the latest report per job). Numbers only. The web decides the wording.
 * - `conceptsFound`: concepts the run goes on with, after extraction and selection.
 * - `questionsDrafted`: questions generation returned, primaries and alternates.
 * - `rejectedByChecks`: drafted questions that failed a blocking Code_Check, each counted once.
 * - `rejectedNotInNotes`: the part of `rejectedByChecks` whose failures include a check that the
 *   answer or its evidence was not found in the notes (`NOT_IN_NOTES_CHECK_IDS`).
 * - `setAsideByReview`: questions the blind reviewer did not pass (a budget stop or cancel is not
 *   counted: it is not a judgement on the question).
 * - `locksPlaced`: lock slots across the crypt's rooms.
 */
export interface PipelineStageCounts {
  readonly conceptsFound?: number;
  readonly questionsDrafted?: number;
  readonly rejectedByChecks?: number;
  readonly rejectedNotInNotes?: number;
  readonly setAsideByReview?: number;
  readonly locksPlaced?: number;
}

export const PIPELINE_COUNT_NAMES = [
  'conceptsFound',
  'questionsDrafted',
  'rejectedByChecks',
  'rejectedNotInNotes',
  'setAsideByReview',
  'locksPlaced',
] as const satisfies readonly (keyof PipelineStageCounts)[];

/**
 * Blocking Check_IDs that mean the notes do not back the answer: the quote is not in them, the
 * answer is not in the quote, or an option, number or step has no support in the quoted text.
 * Format and wording checks (length, banned phrases, negative questions, item counts) are not here.
 */
export const NOT_IN_NOTES_CHECK_IDS: ReadonlySet<string> = new Set([
  'quote-not-found',
  'unknown-paragraph/chunk',
  'answer-not-in-quote',
  'option-not-supported-or-contradicted',
  'option-without-evidence',
  'not-exactly-one-supported',
  'key-not-the-supported-option',
  'no-explicit-sequence-marker-in-quotes',
  'needs-category-and-outside-quotes',
  'number-not-in-quote',
  'range-not-in-quote',
  'template-input-not-in-quote',
]);

/**
 * Where a run is. `done` and `total` are set only where they are real counts: concepts generated
 * and questions reviewed. Extraction and assembly are single steps and carry no `done`/`total`.
 * `counts` is absent until the first stage finishes.
 */
export interface PipelineProgress {
  readonly stage: PipelineStageName;
  readonly done?: number;
  readonly total?: number;
  readonly counts?: PipelineStageCounts;
}

export interface ProgressReporter {
  stage(stage: PipelineStageName): void;
  /** Starts a counted stage at 0 of `total`; returns a function that counts one step done. */
  counted(stage: PipelineStageName, total: number): () => void;
  /** A stage finished: adds its counts and repeats the current stage with them. */
  finished(counts: PipelineStageCounts): void;
}

/**
 * Wraps the caller's callback so a progress report can never break a run: a throwing callback is
 * ignored. Reports carry stage names and numbers only, never notes or question text.
 */
export function progressReporter(onProgress: ((p: PipelineProgress) => void) | undefined): ProgressReporter {
  let counts: PipelineStageCounts = {};
  let last: PipelineProgress | null = null;
  const send = (p: PipelineProgress): void => {
    const withCounts = Object.keys(counts).length === 0 ? p : { ...p, counts: { ...counts } };
    last = p;
    if (onProgress === undefined) return;
    try {
      onProgress(withCounts);
    } catch {
      // Progress is advisory; the run goes on.
    }
  };
  return {
    stage: (stage) => send({ stage }),
    counted: (stage, total) => {
      let done = 0;
      send({ stage, done, total });
      return () => {
        done = Math.min(total, done + 1);
        send({ stage, done, total });
      };
    },
    finished: (added) => {
      counts = { ...counts, ...added };
      if (last !== null) send(last);
    },
  };
}
