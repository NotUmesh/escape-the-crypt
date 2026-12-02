import { AUTOPSY_LABELS, RETURN_LABEL } from '../copy';
import { deriveAllOutcomes } from './outcomes';
import type { ConceptOutcome, SlotStatus, State } from './state-types';

export const AUTOPSY_OUTCOME_ORDER = [
  'first-try-correct', 'assisted', 'retried', 'review-due', 'challenged',
] as const satisfies readonly ConceptOutcome[];

export interface AutopsyEntry {
  readonly conceptId: string;
  readonly outcome: ConceptOutcome;
  readonly label: string;
}

/** The five outcome counts (Req 22.1, 22.9). They sum to the number of concepts. */
export type AutopsyCounts = Readonly<Record<ConceptOutcome, number>>;
type SlotTally = Readonly<Record<SlotStatus, number>>;

function tally(slots: readonly { readonly status: SlotStatus }[]): SlotTally {
  const counts = { open: 0, solved: 0, settled: 0, challenged: 0 };
  for (const slot of slots) counts[slot.status] += 1;
  return counts;
}

export type AutopsyView =
  | {
      readonly available: false;
      readonly entries: readonly [];
      readonly counts: null;
      readonly returnLabel: string;
    }
  | {
      readonly available: true;
      readonly entries: readonly AutopsyEntry[];
      readonly counts: AutopsyCounts;
      readonly rooms: readonly { readonly roomId: string; readonly counts: SlotTally }[];
      readonly finalDoor: SlotTally;
      readonly challengedQuestions: number;
      readonly reviewPassages: readonly { readonly conceptId: string; readonly questionId: string; readonly evidenceRefs: readonly string[] }[];
      readonly returnLabel: string;
    };

/**
 * The Autopsy, available only when the run has Escaped (Req 21.6). Before that it returns an
 * unavailable result with no outcomes. Entries group by outcome, retaining manifest order within a group; labels come
 * from `copy.ts` (Req 23.1). JSON-safe.
 */
export function selectAutopsy(state: State): AutopsyView {
  if (state.status !== 'escaped') {
    return { available: false, entries: [], counts: null, returnLabel: RETURN_LABEL };
  }
  const outcomes = deriveAllOutcomes(state);
  const counts: Record<ConceptOutcome, number> = {
    'first-try-correct': 0,
    assisted: 0,
    retried: 0,
    challenged: 0,
    'review-due': 0,
  };
  const entries: AutopsyEntry[] = state.concepts.map((record) => {
    const outcome = outcomes[record.conceptId] as ConceptOutcome;
    counts[outcome] += 1;
    return { conceptId: record.conceptId, outcome, label: AUTOPSY_LABELS[outcome] };
  });
  entries.sort((a, b) => AUTOPSY_OUTCOME_ORDER.indexOf(a.outcome) - AUTOPSY_OUTCOME_ORDER.indexOf(b.outcome));
  const reviewPassages = state.manifest.rooms.flatMap((room) => room.lockSlots.flatMap(({ conceptId, primaryQuestion }) =>
    outcomes[conceptId] !== 'review-due' ? [] : [{
      conceptId, questionId: primaryQuestion.questionId, evidenceRefs: primaryQuestion.evidenceRefs,
    }]));
  // Replaced questions disappear from slot status, but their challenges remain in the concept record.
  const challengedQuestions = state.concepts.reduce((sum, record) => sum + [
    record.firstQuestionResult, record.alternateResult, record.return1Result, record.return2Result,
  ].filter((result) => result === 'challenged').length, 0) +
    state.finalDoor.slots.filter((slot) => slot.origin === 'reserved' && slot.status === 'challenged').length;
  return {
    available: true, entries, counts, returnLabel: RETURN_LABEL,
    rooms: state.rooms.filter((room) => room.published).map((room) => ({
      roomId: room.roomId, counts: tally([...room.lockSlots, ...room.dueReturnSlots]),
    })),
    finalDoor: tally(state.finalDoor.slots), challengedQuestions, reviewPassages,
  };
}
